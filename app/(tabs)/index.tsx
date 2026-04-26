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
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ensureAnonymousUser } from "../../lib/auth";
import { supabase } from "../../lib/supabase";

export default function GrabarScreen() {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [unlockDays, setUnlockDays] = useState(1);
  const [userId, setUserId] = useState<string | null>(null);

  // Inicializar usuario anónimo y permisos al cargar
  useEffect(() => {
    (async () => {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        Alert.alert("Permiso requerido", "Necesitamos acceso al micrófono.");
        return;
      }

      // ESTO es lo que faltaba: habilitar grabación en iOS
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      const user = await ensureAnonymousUser();
      if (user) setUserId(user.id);
    })();
  }, []);

  async function startRecording() {
    try {
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch (err) {
      console.error("Error al grabar:", err);
      Alert.alert("Error", "No se pudo iniciar la grabación");
    }
  }

  async function stopAndUpload() {
    try {
      console.log("🛑 Deteniendo grabación...");
      setIsRecording(false);
      setIsUploading(true);

      await audioRecorder.stop();
      const uri = audioRecorder.uri;

      console.log("📁 URI del audio:", uri);
      console.log("👤 User ID:", userId);

      if (!uri) {
        console.error("❌ URI viene null/undefined");
        throw new Error("Falta URI del audio");
      }

      if (!userId) {
        console.error("❌ userId viene null - problema de auth");
        throw new Error("Falta userId");
      }

      console.log("📖 Leyendo archivo como base64...");
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: "base64",
      });
      console.log("✅ Base64 leído, tamaño:", base64.length);

      const arrayBuffer = decode(base64);
      const fileName = `${userId}/${Date.now()}.m4a`;
      console.log("☁️ Subiendo a Supabase como:", fileName);

      const { error: uploadError } = await supabase.storage
        .from("voice-capsules")
        .upload(fileName, arrayBuffer, {
          contentType: "audio/m4a",
        });

      if (uploadError) {
        console.error("❌ Error de upload:", uploadError);
        throw uploadError;
      }
      console.log("✅ Audio subido correctamente");

      const unlockDate = new Date();
      unlockDate.setDate(unlockDate.getDate() + unlockDays);

      const { error: insertError } = await supabase.from("capsules").insert({
        user_id: userId,
        audio_url: fileName,
        unlock_date: unlockDate.toISOString(),
      });

      if (insertError) {
        console.error("❌ Error al insertar en tabla:", insertError);
        throw insertError;
      }
      console.log("✅ Cápsula registrada en BD");

      Alert.alert("¡Listo!", "Tu cápsula fue guardada.");
    } catch (err: any) {
      console.error("❌ Error completo:", err);
      Alert.alert("Error", err.message || "No se pudo guardar");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        Graba lo que sientes hoy.{"\n"}Escúchalo cuando estés listo.
      </Text>

      <Pressable
        onPress={isRecording ? stopAndUpload : startRecording}
        disabled={isUploading}
        style={[styles.button, isRecording && styles.buttonRecording]}
      >
        {isUploading ? (
          <ActivityIndicator size="large" color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>{isRecording ? "⏹" : "🎤"}</Text>
        )}
      </Pressable>

      <Text style={styles.status}>
        {isUploading
          ? "Subiendo..."
          : isRecording
            ? "Grabando... (toca para detener)"
            : "Toca para empezar"}
      </Text>

      <View style={styles.lockSelector}>
        <Text style={styles.lockLabel}>
          ¿En cuántos días se abrirá el candado?
        </Text>
        <View style={styles.lockOptions}>
          {[1, 3, 7, 14].map((days) => (
            <Pressable
              key={days}
              onPress={() => setUnlockDays(days)}
              style={[
                styles.lockOption,
                unlockDays === days && styles.lockOptionActive,
              ]}
            >
              <Text style={styles.lockOptionText}>
                {days} {days === 1 ? "día" : "días"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

// Helper para convertir base64 a ArrayBuffer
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
    paddingTop: 40,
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
    fontSize: 64,
  },
  status: {
    color: "#9CA3AF",
    marginTop: 20,
    fontSize: 14,
  },
  lockSelector: {
    marginTop: 60,
    width: "100%",
  },
  lockLabel: {
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 12,
  },
  lockOptions: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  lockOption: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#1A2238",
    borderWidth: 1,
    borderColor: "#2D3748",
  },
  lockOptionActive: {
    backgroundColor: "#8B7FFF",
    borderColor: "#8B7FFF",
  },
  lockOptionText: {
    color: "#FFFFFF",
    fontSize: 14,
  },
});
