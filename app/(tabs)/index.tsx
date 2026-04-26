import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import {
  analyzeAndConfront,
  transcribeAudio,
  type FullAnalysis,
} from "../../lib/ai";
import {
  checkForAlert,
  findRescueCapsule,
  isRedSentiment,
  markAlertShown,
} from "../../lib/alerts";
import { ensureAnonymousUser } from "../../lib/auth";
import { assessTranscriptForCrisis } from "../../lib/safety";
import { supabase } from "../../lib/supabase";

export default function GrabarScreen() {
  const router = useRouter();
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // ============================================
  // ANIMACIONES
  // ============================================
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recordWave1 = useRef(new Animated.Value(0)).current;
  const recordWave2 = useRef(new Animated.Value(0)).current;
  const colorAnim = useRef(new Animated.Value(0)).current;

  // Fade-in al cargar la pantalla
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  // Pulso suave del botón cuando NO está grabando
  useEffect(() => {
    if (!isRecording && !isUploading) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isRecording, isUploading]);

  // Ondas expansivas cuando ESTÁ grabando
  useEffect(() => {
    if (isRecording) {
      const wave1 = Animated.loop(
        Animated.timing(recordWave1, {
          toValue: 1,
          duration: 2000,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      );
      const wave2 = Animated.loop(
        Animated.sequence([
          Animated.delay(1000),
          Animated.timing(recordWave2, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      wave1.start();
      wave2.start();
      return () => {
        wave1.stop();
        wave2.stop();
        recordWave1.setValue(0);
        recordWave2.setValue(0);
      };
    }
  }, [isRecording]);

  // Transición de color del botón al cambiar de estado
  useEffect(() => {
    Animated.timing(colorAnim, {
      toValue: isRecording ? 1 : 0,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [isRecording]);

  const buttonBackgroundColor = colorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#A78BFA", "#F87171"],
  });

  // ============================================
  // SETUP (sin cambios)
  // ============================================
  useEffect(() => {
    (async () => {
      try {
        const status = await AudioModule.requestRecordingPermissionsAsync();
        if (!status.granted) {
          Alert.alert("Permiso requerido", "Necesitamos acceso al microfono.");
          return;
        }

        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });

        const user = await ensureAnonymousUser();
        if (user) setUserId(user.id);
      } catch (err: any) {
        console.error("Error en setup:", err);
        Alert.alert("Error", err.message || "No se pudo iniciar");
      }
    })();
  }, []);

  function showToast(msg: string) {
    if (Platform.OS === "android") {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert("", msg, [{ text: "OK" }], { cancelable: true });
    }
  }

  async function startRecording() {
    try {
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch (err) {
      console.error("Error al grabar:", err);
      Alert.alert("Error", "No se pudo iniciar la grabacion");
    }
  }

  async function stopAndUpload() {
    try {
      setIsRecording(false);
      setIsUploading(true);

      await audioRecorder.stop();
      const uri = audioRecorder.uri;

      if (!uri || !userId) {
        throw new Error("Falta uri o userId");
      }

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: "base64",
      });
      const arrayBuffer = decode(base64);
      const fileName = `${userId}/${Date.now()}.m4a`;

      const { error: uploadError } = await supabase.storage
        .from("voice-capsules")
        .upload(fileName, arrayBuffer, {
          contentType: "audio/m4a",
        });

      if (uploadError) throw uploadError;

      let transcript = "";
      let analysis: FullAnalysis | null = null;

      try {
        transcript = await transcribeAudio(uri);
      } catch (err) {
        console.warn("Transcripcion fallo:", err);
      }

      if (transcript) {
        try {
          analysis = await analyzeAndConfront(transcript);
        } catch (err) {
          console.warn("Analisis fallo:", err);
        }
      }

      const crisisAssessment = assessTranscriptForCrisis(transcript);

      const { data: savedCapsule, error: insertError } = await supabase
        .from("capsules")
        .insert({
          user_id: userId,
          audio_url: fileName,
          transcript: transcript || null,
          sentiment_score: analysis?.sentiment_score ?? null,
          emotions: analysis?.emotions ?? null,
          topics: analysis?.topics ?? null,
          confrontation_summary: analysis?.confrontation_summary ?? null,
          confrontation_questions: analysis?.confrontation_questions ?? null,
          confrontation_suggestion: analysis?.confrontation_suggestion ?? null,
        })
        .select("id")
        .single();

      if (insertError) throw insertError;

      if (crisisAssessment.isCrisis) {
        router.push({
          pathname: "/crisis" as any,
          params: { capsuleId: savedCapsule?.id },
        });
        return;
      }

      const currentAudioIsRed = isRedSentiment(analysis?.sentiment_score);

      if (currentAudioIsRed) {
        const alertResult = await checkForAlert(userId);

        if (alertResult.shouldAlert && alertResult.kind === "underlying") {
          await markAlertShown(userId);
          router.push("/debajo" as any);
          return;
        }

        const rescueCapsule =
          alertResult.rescueCapsule ?? (await findRescueCapsule(userId));

        if (rescueCapsule) {
          if (alertResult.shouldAlert) {
            await markAlertShown(userId);
          }
          router.push({
            pathname: "/alerta" as any,
            params: { capsuleId: rescueCapsule.id },
          });
          return;
        }
      }

      const alertResult = await checkForAlert(userId);
      if (alertResult.shouldAlert && alertResult.kind === "underlying") {
        await markAlertShown(userId);
        router.push("/debajo" as any);
        return;
      }

      showToast("Capsula guardada en tus Capsulas");
    } catch (err: any) {
      console.error("Error completo:", err);
      Alert.alert("Error", err.message || "No se pudo guardar");
    } finally {
      setIsUploading(false);
    }
  }

  // ============================================
  // RENDER
  // ============================================
  return (
    <View style={styles.container}>
      {/* Capa de gradiente sutil de fondo */}
      <View style={styles.gradientOverlay} />

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <Text style={styles.heading}>
          {isRecording
            ? "Te escucho"
            : isUploading
              ? "Procesando..."
              : "¿Cómo estás hoy?"}
        </Text>

        <Text style={styles.subtitle}>
          {isRecording
            ? "Toma tu tiempo. No tienes que ordenarlo antes de decirlo."
            : isUploading
              ? "Estoy guardando tu cápsula con cuidado"
              : "Graba lo que sientes. Sin filtros."}
        </Text>

        {/* Contenedor del botón con ondas */}
        <View style={styles.buttonWrapper}>
          {/* Ondas expansivas cuando graba */}
          {isRecording && (
            <>
              <Animated.View
                style={[
                  styles.wave,
                  {
                    opacity: recordWave1.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 0],
                    }),
                    transform: [
                      {
                        scale: recordWave1.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 2.2],
                        }),
                      },
                    ],
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.wave,
                  {
                    opacity: recordWave2.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 0],
                    }),
                    transform: [
                      {
                        scale: recordWave2.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 2.2],
                        }),
                      },
                    ],
                  },
                ]}
              />
            </>
          )}

          {/* Botón principal con pulso y color animado */}
          <Animated.View
            style={[
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <Pressable
              onPress={isRecording ? stopAndUpload : startRecording}
              disabled={isUploading}
            >
              <Animated.View
                style={[
                  styles.button,
                  { backgroundColor: buttonBackgroundColor },
                ]}
              >
                {isUploading ? (
                  <ActivityIndicator size="large" color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>
                    {isRecording ? "■" : "●"}
                  </Text>
                )}
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>

        <Text style={styles.hint}>
          {isUploading
            ? ""
            : isRecording
              ? "Toca para detener"
              : "Toca para empezar"}
        </Text>
      </Animated.View>
    </View>
  );
}

function decode(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

const PALETTE = {
  bg: "#0A0E1F",
  bgAccent: "#1A1B3A",
  primary: "#A78BFA",
  primaryDark: "#7C6AE0",
  recording: "#F87171",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  gradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: PALETTE.bgAccent,
    opacity: 0.4,
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    width: "100%",
  },
  heading: {
    color: PALETTE.textPrimary,
    fontSize: 28,
    fontWeight: "300",
    letterSpacing: 0.5,
    textAlign: "center",
    marginBottom: 12,
  },
  subtitle: {
    color: PALETTE.textSecondary,
    fontSize: 15,
    textAlign: "center",
    marginBottom: 70,
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  buttonWrapper: {
    width: 260,
    height: 260,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
  },
  wave: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 2,
    borderColor: PALETTE.recording,
  },
  button: {
    width: 220,
    height: 220,
    borderRadius: 110,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PALETTE.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 68,
    fontWeight: "300",
    lineHeight: 76,
  },
  hint: {
    color: PALETTE.textMuted,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontWeight: "500",
  },
});
