import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  analyzeAndConfront,
  transcribeAudio,
  type FullAnalysis,
} from "../lib/ai";
import { ensureAnonymousUser } from "../lib/auth";
import { assessTranscriptForCrisis } from "../lib/safety";
import { supabase } from "../lib/supabase";

export default function RescateScreen() {
  const router = useRouter();
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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
        Alert.alert("Error", err.message || "No se pudo iniciar");
      }
    })();
  }, []);

  async function startRecording() {
    try {
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch (err) {
      console.error("Error al grabar rescate:", err);
      Alert.alert("Error", "No se pudo iniciar la grabacion");
    }
  }

  async function stopAndSave() {
    try {
      setIsRecording(false);
      setIsSaving(true);

      await audioRecorder.stop();
      const uri = audioRecorder.uri;

      if (!uri || !userId) {
        throw new Error("Falta uri o userId");
      }

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: "base64",
      });
      const fileName = `${userId}/rescue/${Date.now()}.m4a`;

      const { error: uploadError } = await supabase.storage
        .from("voice-capsules")
        .upload(fileName, decode(base64), {
          contentType: "audio/m4a",
        });

      if (uploadError) throw uploadError;

      let transcript = "";
      let analysis: FullAnalysis | null = null;

      try {
        transcript = await transcribeAudio(uri);
      } catch (err) {
        console.warn("Transcripcion rescate fallo:", err);
      }

      const crisisAssessment = assessTranscriptForCrisis(transcript);

      if (transcript) {
        try {
          analysis = await analyzeAndConfront(transcript);
        } catch (err) {
          console.warn("Analisis rescate fallo:", err);
        }
      }

      const score = analysis?.sentiment_score ?? null;
      const rescueScore = crisisAssessment.isCrisis
        ? score
        : score && score > 0.25
          ? score
          : 0.35;

      const { error: insertError } = await supabase.from("capsules").insert({
        user_id: userId,
        audio_url: fileName,
        transcript: transcript || null,
        sentiment_score: rescueScore,
        emotions: analysis?.emotions ?? ["calma"],
        topics: analysis?.topics ?? ["rescate"],
        confrontation_summary:
          analysis?.confrontation_summary ??
          "Esta es una capsula para volver a escucharte cuando un dia pese mas.",
        confrontation_questions: analysis?.confrontation_questions ?? null,
        confrontation_suggestion:
          analysis?.confrontation_suggestion ??
          "Escucha esta voz antes de decidir que estas solo con lo que sientes.",
      });

      if (insertError) throw insertError;

      if (crisisAssessment.isCrisis) {
        router.replace("/crisis" as any);
        return;
      }

      Alert.alert(
        "Capsula positiva lista",
        "La usaremos para acompanarte cuando detectemos un audio en rojo.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (err: any) {
      console.error("Error guardando rescate:", err);
      Alert.alert("Error", err.message || "No se pudo guardar la capsula");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Capsula positiva",
          headerStyle: { backgroundColor: "#1A2238" },
          headerTintColor: "#FFFFFF",
        }}
      />
      <View style={styles.container}>
        <Text style={styles.title}>Graba una voz para un dia dificil</Text>
        <Text style={styles.subtitle}>
          Dile a tu yo futuro que suele ayudarte, que no debe olvidar y a quien
          puede acercarse cuando todo se sienta pesado.
        </Text>

        <Pressable
          onPress={isRecording ? stopAndSave : startRecording}
          disabled={isSaving}
          style={[styles.button, isRecording && styles.recordingButton]}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {isRecording ? "Guardar" : "Grabar"}
            </Text>
          )}
        </Pressable>

        <Text style={styles.status}>
          {isSaving
            ? "Preparando tu capsula positiva..."
            : isRecording
              ? "Habla con calma. Toca para guardar."
              : "Un minuto honesto puede ayudar despues."}
        </Text>
      </View>
    </>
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
    paddingHorizontal: 24,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 34,
    textAlign: "center",
    marginBottom: 14,
  },
  subtitle: {
    color: "#D1D5DB",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 42,
  },
  button: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
  },
  recordingButton: {
    backgroundColor: "#8B7FFF",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  status: {
    color: "#9CA3AF",
    marginTop: 28,
    fontSize: 14,
    textAlign: "center",
  },
});
