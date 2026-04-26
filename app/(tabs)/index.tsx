import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import { useRouter } from "expo-router";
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

        // Solo usamos la capsula positiva cuando hay un audio rojo aislado.
        // Cuando ya hay patron de mas de cuatro rojos, checkForAlert manda a /debajo.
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

  function callSOS() {
    Alert.alert(
      "Ayuda inmediata",
      "Si estas en peligro o sientes que podrias hacerte dano, conecta ahora con apoyo humano.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "988 US", onPress: () => Linking.openURL("tel:988") },
        {
          text: "Linea de la Vida MX",
          onPress: () => Linking.openURL("tel:8009112000"),
        },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        Graba lo que sientes hoy.{"\n"}No tienes que ordenarlo antes de decirlo.
      </Text>

      <Pressable
        onPress={isRecording ? stopAndUpload : startRecording}
        disabled={isUploading}
        style={[styles.button, isRecording && styles.buttonRecording]}
      >
        {isUploading ? (
          <ActivityIndicator size="large" color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>{isRecording ? "Stop" : "Mic"}</Text>
        )}
      </Pressable>

      <Text style={styles.status}>
        {isUploading
          ? "Guardando tu capsula con cuidado..."
          : isRecording
            ? "Grabando... toca para detener"
            : "Toca el microfono para empezar"}
      </Text>

      <Pressable onPress={callSOS} style={styles.sosFloat}>
        <Text style={styles.sosFloatText}>SOS</Text>
      </Pressable>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F1729",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  subtitle: {
    color: "#9CA3AF",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 60,
  },
  button: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "#8B7FFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#8B7FFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
  },
  buttonRecording: {
    backgroundColor: "#EF4444",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "700",
  },
  status: {
    color: "#9CA3AF",
    marginTop: 30,
    fontSize: 14,
    textAlign: "center",
  },
  sosFloat: {
    position: "absolute",
    bottom: 30,
    right: 24,
    backgroundColor: "#EF4444",
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  sosFloatText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
});
