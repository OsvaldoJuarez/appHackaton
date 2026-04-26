import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer } from "expo-audio";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ensureAnonymousUser } from "../lib/auth";
import { supabase } from "../lib/supabase";

type RescueCapsule = {
  id: string;
  audio_url: string;
  transcript: string | null;
  created_at: string;
};

export default function AlertaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ capsuleId: string }>();
  const [capsule, setCapsule] = useState<RescueCapsule | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const player = useAudioPlayer(signedUrl);

  const loadRescueCapsule = useCallback(async () => {
    setLoading(true);

    const user = await ensureAnonymousUser();
    if (!user || !params.capsuleId) {
      router.replace("/(tabs)");
      return;
    }

    const { data, error } = await supabase
      .from("capsules")
      .select("id, audio_url, transcript, created_at")
      .eq("id", params.capsuleId)
      .eq("user_id", user.id)
      .single();

    if (error || !data) {
      router.replace("/(tabs)");
      return;
    }

    setCapsule(data);

    const { data: urlData } = await supabase.storage
      .from("voice-capsules")
      .createSignedUrl(data.audio_url, 3600);

    if (urlData) setSignedUrl(urlData.signedUrl);
    setLoading(false);
  }, [params.capsuleId, router]);

  useEffect(() => {
    loadRescueCapsule();
  }, [loadRescueCapsule]);

  useEffect(() => {
    if (!signedUrl) return;

    player.play();
    setIsPlaying(true);
  }, [player, signedUrl]);

  function listenAdvice() {
    if (!signedUrl) return;

    player.play();
    setIsPlaying(true);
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

  function continueToApp() {
    router.replace("/(tabs)");
  }

  if (loading || !capsule) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#8B7FFF" />
      </View>
    );
  }

  const daysSince = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(capsule.created_at).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <Ionicons name="volume-high" size={30} color="#FFFFFF" />
          </View>

          <Text style={styles.title}>Una voz tuya puede acompanarte</Text>
          <Text style={styles.subtitle}>
            Notamos que estos dias han sido pesados. Hay una capsula tuya de un
            momento mas estable que podria ayudarte a respirar un poco.
          </Text>

          <View style={styles.pastCard}>
            <Text style={styles.pastLabel}>Voz del pasado</Text>
            <Text style={styles.pastText}>
              Grabada hace {daysSince} {daysSince === 1 ? "dia" : "dias"}
            </Text>
          </View>

          <Pressable
            onPress={listenAdvice}
            disabled={!signedUrl}
            style={[styles.listenButton, !signedUrl && styles.disabledButton]}
          >
            <Ionicons
              name={isPlaying ? "pause" : "play"}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.listenLabel}>
              {isPlaying ? "Reproduciendo consejo" : "Escuchar consejo"}
            </Text>
          </Pressable>

          {capsule.transcript && isPlaying && (
            <Text style={styles.transcript}>{`"${capsule.transcript}"`}</Text>
          )}
        </View>

        <View style={styles.actions}>
          <Pressable onPress={callSOS} style={styles.sosButton}>
            <Text style={styles.sosLabel}>Necesito ayuda ahora</Text>
            <Text style={styles.sosSubLabel}>
              Llamar a una linea de apoyo
            </Text>
          </Pressable>

          <Pressable onPress={continueToApp} style={styles.continueButton}>
            <Text style={styles.continueLabel}>Continuar a la app</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F1729",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 30,
  },
  center: { alignItems: "center", justifyContent: "center" },
  dialog: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: "#8B7FFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    shadowColor: "#8B7FFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 14,
    textAlign: "center",
  },
  subtitle: {
    color: "#D1D5DB",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 26,
  },
  pastCard: {
    width: "100%",
    backgroundColor: "#1A2238",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2D3748",
    padding: 16,
    marginBottom: 18,
  },
  pastLabel: {
    color: "#8B7FFF",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  pastText: {
    color: "#E5E7EB",
    fontSize: 15,
  },
  listenButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: "#8B7FFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 8,
    width: "100%",
  },
  listenLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  transcript: {
    color: "#9CA3AF",
    fontSize: 14,
    fontStyle: "italic",
    lineHeight: 20,
    marginTop: 20,
    textAlign: "center",
  },
  actions: { gap: 12 },
  sosButton: {
    backgroundColor: "#1A2238",
    borderWidth: 1,
    borderColor: "#EF4444",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  sosLabel: { color: "#EF4444", fontSize: 16, fontWeight: "700" },
  sosSubLabel: { color: "#9CA3AF", fontSize: 12, marginTop: 2 },
  continueButton: {
    paddingVertical: 14,
    alignItems: "center",
  },
  continueLabel: { color: "#9CA3AF", fontSize: 14 },
  disabledButton: {
    opacity: 0.55,
  },
});
