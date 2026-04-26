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

  function togglePlay() {
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }

  function callSOS() {
    Alert.alert(
      "Linea de la Vida",
      "Estas a punto de llamar a SAPTEL, una linea gratuita de apoyo emocional 24/7.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Llamar", onPress: () => Linking.openURL("tel:8002900024") },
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

  const daysSince = Math.floor(
    (Date.now() - new Date(capsule.created_at).getTime()) /
      (1000 * 60 * 60 * 24),
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.icon}>Corazon</Text>
          <Text style={styles.title}>He estado contigo</Text>
          <Text style={styles.subtitle}>
            Note que estos ultimos dias han sido dificiles.{"\n\n"}
            Hace {daysSince} {daysSince === 1 ? "dia" : "dias"} grabaste una
            capsula cuando te sentias bien.{"\n\n"}
            Tu voz de ese dia quiere decirte algo.
          </Text>

          <Pressable onPress={togglePlay} style={styles.playButton}>
            <Text style={styles.playIcon}>{isPlaying ? "Pausa" : "Play"}</Text>
            <Text style={styles.playLabel}>
              {isPlaying ? "Escuchando tu voz..." : "Escuchar tu capsula"}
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
              Llamar a Linea de la Vida (gratis)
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
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 30,
  },
  center: { alignItems: "center", justifyContent: "center" },
  content: { flex: 1, alignItems: "center", justifyContent: "center" },
  icon: {
    color: "#8B7FFF",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 24,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  subtitle: {
    color: "#D1D5DB",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 40,
  },
  playButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#8B7FFF",
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 16,
    shadowColor: "#8B7FFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  playIcon: { color: "#FFFFFF", fontSize: 14, fontWeight: "700", marginRight: 12 },
  playLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  transcript: {
    color: "#9CA3AF",
    fontSize: 14,
    fontStyle: "italic",
    textAlign: "center",
    marginTop: 24,
    lineHeight: 20,
    paddingHorizontal: 12,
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
  sosLabel: { color: "#EF4444", fontSize: 16, fontWeight: "600" },
  sosSubLabel: { color: "#9CA3AF", fontSize: 12, marginTop: 2 },
  continueButton: {
    paddingVertical: 14,
    alignItems: "center",
  },
  continueLabel: { color: "#9CA3AF", fontSize: 14 },
});
