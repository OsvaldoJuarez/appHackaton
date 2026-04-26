import { useAudioPlayer } from "expo-audio";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { ensureAnonymousUser } from "../../lib/auth";
import { supabase } from "../../lib/supabase";

type Capsule = {
  id: string;
  audio_url: string;
  transcript: string | null;
  sentiment_score: number | null;
  emotions: string[] | null;
  topics: string[] | null;
  confrontation_summary: string | null;
  confrontation_questions: string[] | null;
  confrontation_suggestion: string | null;
  user_response: string | null;
  user_response_at: string | null;
  created_at: string;
};

export default function CapsulaDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [response, setResponse] = useState("");
  const [saving, setSaving] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const player = useAudioPlayer(signedUrl);

  const loadCapsule = useCallback(async () => {
    setLoading(true);

    const user = await ensureAnonymousUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("capsules")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error || !data) {
      Alert.alert("Error", "No se pudo cargar la cápsula");
      router.back();
      return;
    }

    setCapsule(data);
    setResponse(data.user_response || "");

    // Generar signed URL para el audio
    const { data: urlData } = await supabase.storage
      .from("voice-capsules")
      .createSignedUrl(data.audio_url, 3600);

    if (urlData) setSignedUrl(urlData.signedUrl);

    setLoading(false);
  }, [id, router]);

  useEffect(() => {
    loadCapsule();
  }, [loadCapsule]);

  function togglePlay() {
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }

  async function saveResponse() {
    if (!response.trim() || !capsule) return;

    setSaving(true);
    const { error } = await supabase
      .from("capsules")
      .update({
        user_response: response.trim(),
        user_response_at: new Date().toISOString(),
      })
      .eq("id", capsule.id);

    setSaving(false);

    if (error) {
      Alert.alert("Error", "No se pudo guardar tu respuesta");
      return;
    }

    Alert.alert("Guardado", "Tu reflexión fue guardada.");
    loadCapsule(); // recargar para reflejar el estado
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#8B7FFF" />
      </View>
    );
  }

  if (!capsule) return null;

  const dateStr = new Date(capsule.created_at).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      <Stack.Screen
        options={{
          title: "Tu Cápsula",
          headerStyle: { backgroundColor: "#1A2238" },
          headerTintColor: "#FFFFFF",
        }}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.date}>{dateStr}</Text>

        {/* AUDIO PLAYER */}
        <Pressable onPress={togglePlay} style={styles.playerCard}>
          <Text style={styles.playerIcon}>{isPlaying ? "⏸" : "▶"}</Text>
          <Text style={styles.playerLabel}>
            {isPlaying ? "Reproduciendo tu voz..." : "Escuchar tu voz"}
          </Text>
        </Pressable>

        {/* TRANSCRIPCIÓN */}
        {capsule.transcript && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Lo que dijiste</Text>
            <Text style={styles.transcript}>{`"${capsule.transcript}"`}</Text>
          </View>
        )}

        {/* EMOCIONES + TEMAS */}
        {(capsule.emotions || capsule.topics) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Lo que detecté</Text>
            <View style={styles.tagsRow}>
              {capsule.emotions?.map((e, i) => (
                <View key={`e-${i}`} style={[styles.tag, styles.emotionTag]}>
                  <Text style={styles.tagText}>{e}</Text>
                </View>
              ))}
              {capsule.topics?.map((t, i) => (
                <View key={`t-${i}`} style={styles.tag}>
                  <Text style={styles.tagText}>{t}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* AUTOCONFRONTACIÓN */}
        {capsule.confrontation_summary && (
          <View style={styles.confrontationCard}>
            <Text style={styles.confrontationTitle}>Espejo</Text>
            <Text style={styles.confrontationText}>
              {capsule.confrontation_summary}
            </Text>

            {capsule.confrontation_questions &&
              capsule.confrontation_questions.length > 0 && (
                <View style={styles.questionsBlock}>
                  {capsule.confrontation_questions.map((q, i) => (
                    <View key={i} style={styles.questionRow}>
                      <Text style={styles.questionMark}>?</Text>
                      <Text style={styles.questionText}>{q}</Text>
                    </View>
                  ))}
                </View>
              )}

            {capsule.confrontation_suggestion && (
              <View style={styles.suggestionBlock}>
                <Text style={styles.suggestionLabel}>💡 Sugerencia</Text>
                <Text style={styles.suggestionText}>
                  {capsule.confrontation_suggestion}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* RESPUESTA DEL USUARIO */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Tu respuesta</Text>
          {capsule.user_response_at ? (
            <Text style={styles.savedNote}>
              Guardada el{" "}
              {new Date(capsule.user_response_at).toLocaleDateString("es-MX")}
            </Text>
          ) : null}
          <TextInput
            style={styles.responseInput}
            multiline
            placeholder="¿Cómo te sientes ahora al verte así? ¿Qué responderías a las preguntas?"
            placeholderTextColor="#6B7280"
            value={response}
            onChangeText={setResponse}
          />
          <Pressable
            onPress={saveResponse}
            disabled={saving || !response.trim()}
            style={[
              styles.saveButton,
              (!response.trim() || saving) && styles.saveButtonDisabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>
                {capsule.user_response
                  ? "Actualizar reflexión"
                  : "Guardar reflexión"}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F1729" },
  center: { alignItems: "center", justifyContent: "center" },
  content: { padding: 16, paddingBottom: 40 },
  date: {
    color: "#9CA3AF",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 20,
    textTransform: "capitalize",
  },
  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A2238",
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#8B7FFF",
  },
  playerIcon: { fontSize: 28, color: "#8B7FFF", marginRight: 12 },
  playerLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
  section: { marginBottom: 24 },
  sectionLabel: {
    color: "#8B7FFF",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  transcript: {
    color: "#E5E7EB",
    fontSize: 15,
    fontStyle: "italic",
    lineHeight: 22,
    backgroundColor: "#1A2238",
    padding: 14,
    borderRadius: 10,
  },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    backgroundColor: "#2D3748",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  emotionTag: { backgroundColor: "#3B2A5C" },
  tagText: { color: "#E5E7EB", fontSize: 13 },
  confrontationCard: {
    backgroundColor: "#1E1B3A",
    borderRadius: 14,
    padding: 18,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: "#8B7FFF",
  },
  confrontationTitle: {
    color: "#8B7FFF",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 10,
  },
  confrontationText: {
    color: "#F3F4F6",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  questionsBlock: { marginTop: 8, marginBottom: 16 },
  questionRow: {
    flexDirection: "row",
    marginBottom: 12,
    paddingLeft: 4,
  },
  questionMark: {
    color: "#8B7FFF",
    fontSize: 20,
    fontWeight: "bold",
    marginRight: 10,
    marginTop: -2,
  },
  questionText: {
    color: "#E5E7EB",
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  suggestionBlock: {
    backgroundColor: "#0F1729",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  suggestionLabel: {
    color: "#FBBF24",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 4,
  },
  suggestionText: {
    color: "#E5E7EB",
    fontSize: 14,
    lineHeight: 20,
  },
  savedNote: {
    color: "#10B981",
    fontSize: 12,
    marginBottom: 8,
  },
  responseInput: {
    backgroundColor: "#1A2238",
    borderRadius: 10,
    padding: 14,
    color: "#FFFFFF",
    fontSize: 15,
    minHeight: 120,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: "#2D3748",
  },
  saveButton: {
    backgroundColor: "#8B7FFF",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },
  saveButtonDisabled: {
    backgroundColor: "#4B5563",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
