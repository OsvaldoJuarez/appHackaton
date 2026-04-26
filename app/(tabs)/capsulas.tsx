import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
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
  user_response: string | null;
  created_at: string;
};

export default function CapsulasScreen() {
  const router = useRouter();
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadCapsules = useCallback(async () => {
    const user = await ensureAnonymousUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("capsules")
      .select(
        "id, audio_url, transcript, sentiment_score, emotions, user_response, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }
    setCapsules((data || []).filter((capsule) => !isRescueCapsule(capsule)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCapsules();
    }, [loadCapsules]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadCapsules();
    setRefreshing(false);
  }

  function getMoodLabel(score: number | null): string {
    if (score === null) return "Sin analizar";
    if (score > 0.3) return "Ligera";
    if (score < -0.3) return "Pesada";
    return "Neutral";
  }

  function isRescueCapsule(capsule: Capsule) {
    return (
      capsule.audio_url.includes("/rescue/") ||
      capsule.audio_url.includes("/rescue-")
    );
  }

  function renderCapsule({ item }: { item: Capsule }) {
    const dateStr = new Date(item.created_at).toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    return (
      <Pressable
        onPress={() => router.push(`/capsula/${item.id}` as any)}
        style={styles.capsuleCard}
      >
        <Text style={styles.moodLabel}>
          {getMoodLabel(item.sentiment_score)}
        </Text>
        <View style={styles.capsuleInfo}>
          <Text style={styles.capsuleDate}>{dateStr}</Text>
          <Text style={styles.capsuleStatus} numberOfLines={1}>
            {item.emotions?.join(" - ") || "Procesando..."}
          </Text>
        </View>
        {item.user_response && <Text style={styles.respondedDot}>OK</Text>}
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => router.push("/rescate" as any)}
        style={styles.rescueButton}
      >
        <Text style={styles.rescueButtonText}>Grabar capsula positiva</Text>
      </Pressable>

      <Pressable
        onPress={() => router.push("/positivas" as any)}
        style={styles.positiveSectionButton}
      >
        <Text style={styles.positiveSectionButtonText}>
          Ver capsulas positivas
        </Text>
      </Pressable>

      {capsules.length === 0 ? (
        <Text style={styles.emptyText}>
          Aun no tienes capsulas.{"\n"}Graba la primera cuando estes listo.
        </Text>
      ) : (
        <FlatList
          data={capsules}
          keyExtractor={(item) => item.id}
          renderItem={renderCapsule}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#8B7FFF"
              colors={["#8B7FFF"]}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F1729" },
  list: { padding: 16 },
  rescueButton: {
    marginHorizontal: 16,
    marginTop: 16,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  rescueButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  positiveSectionButton: {
    marginHorizontal: 16,
    marginTop: 10,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  positiveSectionButtonText: {
    color: "#A7F3D0",
    fontSize: 14,
    fontWeight: "800",
  },
  emptyText: {
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 100,
    fontSize: 16,
  },
  capsuleCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A2238",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  moodLabel: {
    width: 78,
    color: "#E5E7EB",
    fontSize: 12,
    fontWeight: "800",
    marginRight: 12,
    textTransform: "uppercase",
  },
  capsuleInfo: { flex: 1 },
  capsuleDate: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  capsuleStatus: { color: "#9CA3AF", fontSize: 13, marginTop: 4 },
  respondedDot: {
    color: "#10B981",
    fontSize: 12,
    fontWeight: "bold",
    marginLeft: 12,
  },
});
