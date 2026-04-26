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
import { ensureAnonymousUser } from "../lib/auth";
import { supabase } from "../lib/supabase";

type PositiveCapsule = {
  id: string;
  audio_url: string;
  transcript: string | null;
  created_at: string;
};

export default function PositivasScreen() {
  const router = useRouter();
  const [capsules, setCapsules] = useState<PositiveCapsule[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadCapsules = useCallback(async () => {
    const user = await ensureAnonymousUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("capsules")
      .select("id, audio_url, transcript, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }

    setCapsules((data || []).filter((capsule) => isPositiveCapsule(capsule)));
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

  function isPositiveCapsule(capsule: PositiveCapsule) {
    return (
      capsule.audio_url.includes("/rescue/") ||
      capsule.audio_url.includes("/rescue-")
    );
  }

  function renderCapsule({ item }: { item: PositiveCapsule }) {
    const dateStr = new Date(item.created_at).toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    return (
      <Pressable
        onPress={() => router.push(`/capsula/${item.id}` as any)}
        style={styles.card}
      >
        <Text style={styles.cardLabel}>Positiva</Text>
        <View style={styles.cardInfo}>
          <Text style={styles.cardDate}>{dateStr}</Text>
          <Text style={styles.cardText} numberOfLines={1}>
            {item.transcript || "Audio para un dia dificil"}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Capsulas positivas</Text>
        <Text style={styles.subtitle}>
          Audios guardados aparte para acompanarte cuando un dia se ponga rojo.
        </Text>
      </View>

      <Pressable
        onPress={() => router.push("/rescate" as any)}
        style={styles.recordButton}
      >
        <Text style={styles.recordButtonText}>Grabar nueva</Text>
      </Pressable>

      {capsules.length === 0 ? (
        <Text style={styles.emptyText}>
          Aun no tienes capsulas positivas.{"\n"}Graba una para tu yo futuro.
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
              tintColor="#10B981"
              colors={["#10B981"]}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F1729" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 12,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 6,
  },
  subtitle: {
    color: "#9CA3AF",
    fontSize: 14,
    lineHeight: 20,
  },
  recordButton: {
    marginHorizontal: 20,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
  },
  recordButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  list: { padding: 16 },
  emptyText: {
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 90,
    fontSize: 16,
    lineHeight: 22,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#173326",
    borderWidth: 1,
    borderColor: "#10B981",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  cardLabel: {
    width: 78,
    color: "#A7F3D0",
    fontSize: 12,
    fontWeight: "800",
    marginRight: 12,
    textTransform: "uppercase",
  },
  cardInfo: { flex: 1 },
  cardDate: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  cardText: { color: "#D1FAE5", fontSize: 13, marginTop: 4 },
});
