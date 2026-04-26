import { useAudioPlayer } from "expo-audio";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ensureAnonymousUser } from "../../lib/auth";
import { assessTranscriptForCrisis, isVeryLowSentiment } from "../../lib/safety";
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
  const [deleting, setDeleting] = useState(false);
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
      Alert.alert("Error", "No se pudo cargar la capsula");
      router.back();
      return;
    }

    setCapsule(data);
    setResponse(data.user_response || "");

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
      return;
    }

    player.play();
    setIsPlaying(true);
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

    Alert.alert("Guardado", "Tu reflexion fue guardada.");
    loadCapsule();
  }

  function callImmediateHelp() {
    Alert.alert(
      "Ayuda inmediata",
      "Si estas en peligro o sientes que podrias hacerte dano, conecta con apoyo humano ahora.",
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

  function confirmDeleteCapsule() {
    if (!capsule || deleting) return;

    Alert.alert(
      "Eliminar capsula",
      "Esta accion borrara esta capsula y su audio. No se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: deleteCapsule,
        },
      ],
    );
  }

  async function deleteCapsule() {
    if (!capsule) return;

    setDeleting(true);

    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
      }

      const { error: deleteError } = await supabase
        .from("capsules")
        .delete()
        .eq("id", capsule.id);

      if (deleteError) throw deleteError;

      const { error: storageError } = await supabase.storage
        .from("voice-capsules")
        .remove([capsule.audio_url]);

      if (storageError) {
        console.warn("No se pudo borrar el audio:", storageError);
      }

      router.replace("/(tabs)/capsulas" as any);
    } catch (err: any) {
      console.error("Error eliminando capsula:", err);
      Alert.alert("Error", err.message || "No se pudo eliminar la capsula");
    } finally {
      setDeleting(false);
    }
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
  const needsSupport =
    assessTranscriptForCrisis(capsule.transcript).isCrisis ||
    isVeryLowSentiment(capsule.sentiment_score);

  return (
    <>
      <Stack.Screen
        options={{
          title: "Tu Capsula",
          headerStyle: { backgroundColor: "#1A2238" },
          headerTintColor: "#FFFFFF",
        }}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.date}>{dateStr}</Text>

        <Pressable
          onPress={confirmDeleteCapsule}
          disabled={deleting}
          style={[styles.deleteButton, deleting && styles.deleteButtonDisabled]}
        >
          {deleting ? (
            <ActivityIndicator color="#FCA5A5" />
          ) : (
            <Text style={styles.deleteButtonText}>Eliminar capsula</Text>
          )}
        </Pressable>

        <Pressable onPress={togglePlay} style={styles.playerCard}>
          <Text style={styles.playerIcon}>{isPlaying ? "Pausa" : "Play"}</Text>
          <Text style={styles.playerLabel}>
            {isPlaying ? "Reproduciendo tu voz..." : "Escuchar tu voz"}
          </Text>
        </Pressable>

        {capsule.transcript && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Lo que dijiste</Text>
            <Text style={styles.transcript}>{`"${capsule.transcript}"`}</Text>
          </View>
        )}

        {(capsule.emotions || capsule.topics) && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Lo que detecte</Text>
            <View style={styles.tagsRow}>
              {capsule.emotions?.map((emotion, index) => (
                <View
                  key={`emotion-${index}`}
                  style={[styles.tag, styles.emotionTag]}
                >
                  <Text style={styles.tagText}>{emotion}</Text>
                </View>
              ))}
              {capsule.topics?.map((topic, index) => (
                <View key={`topic-${index}`} style={styles.tag}>
                  <Text style={styles.tagText}>{topic}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {needsSupport && (
          <View style={styles.supportCard}>
            <Text style={styles.supportTitle}>Antes de seguir</Text>
            <Text style={styles.supportText}>
              Esta capsula suena especialmente pesada. Si ahora mismo no estas
              a salvo, busca a alguien cercano y llama a una linea de apoyo.
            </Text>
            <Pressable onPress={callImmediateHelp} style={styles.supportButton}>
              <Text style={styles.supportButtonText}>Necesito ayuda ahora</Text>
            </Pressable>
          </View>
        )}

        {capsule.confrontation_summary && (
          <View style={styles.confrontationCard}>
            <Text style={styles.confrontationTitle}>Espejo cuidadoso</Text>
            <Text style={styles.confrontationText}>
              {capsule.confrontation_summary}
            </Text>

            {capsule.confrontation_questions &&
              capsule.confrontation_questions.length > 0 && (
                <View style={styles.questionsBlock}>
                  {capsule.confrontation_questions.map((question, index) => (
                    <View key={index} style={styles.questionRow}>
                      <Text style={styles.questionMark}>?</Text>
                      <Text style={styles.questionText}>{question}</Text>
                    </View>
                  ))}
                </View>
              )}

            {capsule.confrontation_suggestion && (
              <View style={styles.suggestionBlock}>
                <Text style={styles.suggestionLabel}>Sugerencia</Text>
                <Text style={styles.suggestionText}>
                  {capsule.confrontation_suggestion}
                </Text>
              </View>
            )}
          </View>
        )}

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
            placeholder="Como te sientes ahora al verte asi? Que responderias a las preguntas?"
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
                  ? "Actualizar reflexion"
                  : "Guardar reflexion"}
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
  deleteButton: {
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "#EF4444",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 16,
  },
  deleteButtonDisabled: {
    opacity: 0.55,
  },
  deleteButtonText: {
    color: "#FCA5A5",
    fontSize: 13,
    fontWeight: "800",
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
  playerIcon: {
    color: "#8B7FFF",
    fontSize: 14,
    fontWeight: "800",
    marginRight: 12,
  },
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
  supportCard: {
    backgroundColor: "#2A1720",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EF4444",
    padding: 16,
    marginBottom: 24,
  },
  supportTitle: {
    color: "#FCA5A5",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 8,
  },
  supportText: {
    color: "#F3F4F6",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  supportButton: {
    backgroundColor: "#EF4444",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  supportButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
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
