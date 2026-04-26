import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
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

const PALETTE = {
  bg: "#0A0E1F",
  bgAccent: "#1A1B3A",
  cardBg: "#161936",
  cardBorder: "#252958",
  primary: "#A78BFA",
  primaryDark: "#7C6AE0",
  positive: "#86EFAC",
  positiveDark: "#10B981",
  positiveBg: "#0F2A1F",
  neutral: "#FCD34D",
  negative: "#FCA5A5",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
};

export default function CapsulasScreen() {
  const router = useRouter();
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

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

  function getMoodColor(score: number | null): string {
    if (score === null) return PALETTE.textMuted;
    if (score > 0.3) return PALETTE.positive;
    if (score < -0.3) return PALETTE.negative;
    return PALETTE.neutral;
  }

  function isRescueCapsule(capsule: Capsule) {
    return (
      capsule.audio_url.includes("/rescue/") ||
      capsule.audio_url.includes("/rescue-")
    );
  }

  function renderCapsule({ item, index }: { item: Capsule; index: number }) {
    const dateStr = new Date(item.created_at).toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    const moodColor = getMoodColor(item.sentiment_score);
    const moodLabel = getMoodLabel(item.sentiment_score);

    return (
      <CapsuleCard
        item={item}
        index={index}
        dateStr={dateStr}
        moodColor={moodColor}
        moodLabel={moodLabel}
        onPress={() => router.push(`/capsula/${item.id}` as any)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.gradientOverlay} />

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Mis Cápsulas</Text>
          <Text style={styles.subtitle}>
            {capsules.length === 0
              ? "Tu archivo emocional"
              : `${capsules.length} ${capsules.length === 1 ? "cápsula guardada" : "cápsulas guardadas"}`}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <AnimatedPressable
            onPress={() => router.push("/rescate" as any)}
            style={styles.rescueButton}
          >
            <View style={styles.rescueDot} />
            <Text style={styles.rescueButtonText}>Grabar positiva</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => router.push("/positivas" as any)}
            style={styles.positiveSectionButton}
          >
            <Text style={styles.positiveSectionButtonText}>Ver positivas</Text>
          </AnimatedPressable>
        </View>

        {capsules.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>○</Text>
            <Text style={styles.emptyTitle}>Aún no hay cápsulas</Text>
            <Text style={styles.emptyText}>
              Graba la primera cuando estés listo.{"\n"}
              Aquí guardaremos lo que sientes.
            </Text>
          </View>
        ) : (
          <FlatList
            data={capsules}
            keyExtractor={(item) => item.id}
            renderItem={renderCapsule}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={PALETTE.primary}
                colors={[PALETTE.primary]}
              />
            }
          />
        )}
      </Animated.View>
    </View>
  );
}

// ============================================
// COMPONENTE: TARJETA DE CÁPSULA CON ANIMACIÓN
// ============================================
function CapsuleCard({
  item,
  index,
  dateStr,
  moodColor,
  moodLabel,
  onPress,
}: {
  item: Capsule;
  index: number;
  dateStr: string;
  moodColor: string;
  moodLabel: string;
  onPress: () => void;
}) {
  const itemFade = useRef(new Animated.Value(0)).current;
  const itemTranslate = useRef(new Animated.Value(20)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(itemFade, {
        toValue: 1,
        duration: 400,
        delay: index * 60,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(itemTranslate, {
        toValue: 0,
        duration: 400,
        delay: index * 60,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  function onPressIn() {
    Animated.timing(scale, {
      toValue: 0.97,
      duration: 100,
      useNativeDriver: true,
    }).start();
  }

  function onPressOut() {
    Animated.timing(scale, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View
      style={{
        opacity: itemFade,
        transform: [{ translateY: itemTranslate }, { scale }],
      }}
    >
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={styles.capsuleCard}
      >
        <View style={[styles.moodIndicator, { backgroundColor: moodColor }]} />

        <View style={styles.capsuleContent}>
          <View style={styles.capsuleTopRow}>
            <Text style={[styles.moodLabel, { color: moodColor }]}>
              {moodLabel}
            </Text>
            {item.user_response && (
              <View style={styles.respondedBadge}>
                <Text style={styles.respondedBadgeText}>✓ Respondida</Text>
              </View>
            )}
          </View>

          <Text style={styles.capsuleDate}>{dateStr}</Text>

          {item.emotions && item.emotions.length > 0 ? (
            <View style={styles.tagsRow}>
              {item.emotions.slice(0, 3).map((emotion, i) => (
                <View key={i} style={styles.tag}>
                  <Text style={styles.tagText}>{emotion}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.processingText}>Procesando...</Text>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ============================================
// COMPONENTE: PRESSABLE ANIMADO (para los botones de arriba)
// ============================================
function AnimatedPressable({
  onPress,
  style,
  children,
}: {
  onPress: () => void;
  style: any;
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function onPressIn() {
    Animated.timing(scale, {
      toValue: 0.95,
      duration: 100,
      useNativeDriver: true,
    }).start();
  }

  function onPressOut() {
    Animated.timing(scale, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View style={{ transform: [{ scale }], flex: style.flex || 0 }}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  gradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: PALETTE.bgAccent,
    opacity: 0.3,
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    color: PALETTE.textPrimary,
    fontSize: 28,
    fontWeight: "300",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  subtitle: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    fontWeight: "500",
  },
  actionsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
  },
  rescueButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: PALETTE.positiveBg,
    borderWidth: 1,
    borderColor: PALETTE.positiveDark,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    paddingHorizontal: 14,
    gap: 8,
  },
  rescueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PALETTE.positive,
  },
  rescueButtonText: {
    color: PALETTE.positive,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  positiveSectionButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: PALETTE.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  positiveSectionButtonText: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 46,
    paddingBottom: 100,
  },
  capsuleCard: {
    flexDirection: "row",
    backgroundColor: PALETTE.cardBg,
    borderRadius: 14,
    marginBottom: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: PALETTE.cardBorder,
  },
  moodIndicator: {
    width: 4,
    alignSelf: "stretch",
  },
  capsuleContent: {
    flex: 1,
    padding: 16,
  },
  capsuleTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  moodLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  respondedBadge: {
    backgroundColor: PALETTE.positiveBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  respondedBadgeText: {
    color: PALETTE.positive,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  capsuleDate: {
    color: PALETTE.textPrimary,
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 10,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    backgroundColor: PALETTE.bgAccent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  tagText: {
    color: PALETTE.textSecondary,
    fontSize: 12,
    fontWeight: "500",
  },
  processingText: {
    color: PALETTE.textMuted,
    fontSize: 12,
    fontStyle: "italic",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyIcon: {
    fontSize: 56,
    color: PALETTE.textMuted,
    fontWeight: "200",
    marginBottom: 16,
  },
  emptyTitle: {
    color: PALETTE.textPrimary,
    fontSize: 18,
    fontWeight: "500",
    marginBottom: 8,
  },
  emptyText: {
    color: PALETTE.textSecondary,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 22,
  },
});
