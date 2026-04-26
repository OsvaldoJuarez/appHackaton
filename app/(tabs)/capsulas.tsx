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

  useFocusEffect(
    useCallback(() => {
      loadCapsules();
    }, []),
  );

  async function loadCapsules() {
    const user = await ensureAnonymousUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("capsules")
      .select(
        "id, transcript, sentiment_score, emotions, user_response, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }
    setCapsules(data || []);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadCapsules();
    setRefreshing(false);
  }

  function getMoodEmoji(score: number | null): string {
    if (score === null) return "⚪";
    if (score > 0.3) return "🟢";
    if (score < -0.3) return "🔴";
    return "🟡";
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
        <Text style={styles.moodEmoji}>
          {getMoodEmoji(item.sentiment_score)}
        </Text>
        <View style={styles.capsuleInfo}>
          <Text style={styles.capsuleDate}>{dateStr}</Text>
          <Text style={styles.capsuleStatus} numberOfLines={1}>
            {item.emotions?.join(" · ") || "Procesando..."}
          </Text>
        </View>
        {item.user_response && <Text style={styles.respondedDot}>✓</Text>}
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      {capsules.length === 0 ? (
        <Text style={styles.emptyText}>
          Aún no tienes cápsulas.{"\n"}Graba la primera.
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
  moodEmoji: { fontSize: 28, marginRight: 16 },
  capsuleInfo: { flex: 1 },
  capsuleDate: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  capsuleStatus: { color: "#9CA3AF", fontSize: 13, marginTop: 4 },
  respondedDot: {
    color: "#10B981",
    fontSize: 20,
    fontWeight: "bold",
    marginLeft: 12,
  },
});
