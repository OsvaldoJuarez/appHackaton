import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  journeyAreas,
  type JourneyArea,
  type JourneyAreaId,
} from "../../lib/journey";

const PALETTE = {
  bg: "#0A0E1F",
  bgAccent: "#1A1B3A",
  cardBg: "#161936",
  cardBorder: "#252958",
  primary: "#A78BFA",
  primaryDark: "#7C6AE0",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
};

const TERRITORY_COLORS: Record<JourneyAreaId, string> = {
  emociones: "#FCA5A5",
  vinculos: "#A78BFA",
  "mente-creencias": "#7DD3FC",
  "cuerpo-presente": "#86EFAC",
  expresion: "#FCD34D",
};

const TERRITORY_SYMBOLS: Record<JourneyAreaId, string> = {
  emociones: "♡",
  vinculos: "◈",
  "mente-creencias": "◉",
  "cuerpo-presente": "◐",
  expresion: "◊",
};

const nodePositions: Record<
  JourneyAreaId,
  { x: number; y: number; label: "left" | "right" }
> = {
  emociones: { x: 56, y: 12, label: "left" },
  vinculos: { x: 20, y: 34, label: "left" },
  "mente-creencias": { x: 82, y: 50, label: "right" },
  "cuerpo-presente": { x: 32, y: 68, label: "left" },
  expresion: { x: 75, y: 82, label: "right" },
};

const pathLines = [
  // emociones (56,12) → vinculos (20,34)
  { left: "56%", top: "12%", width: "42%", rotate: "139deg" },
  // vinculos (20,34) → mente-creencias (82,50)
  { left: "20%", top: "34%", width: "64%", rotate: "15deg" },
  // mente-creencias (82,50) → cuerpo-presente (32,68)
  { left: "82%", top: "50%", width: "53%", rotate: "3390deg" },
  // cuerpo-presente (32,68) → expresion (75,82)
  { left: "32%", top: "68%", width: "45%", rotate: "17deg" },
];

export default function ViajeScreen() {
  const { width } = useWindowDimensions();
  const [selectedArea, setSelectedArea] = useState<JourneyArea | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [loadingAnswer, setLoadingAnswer] = useState(false);
  const [visitedAreas, setVisitedAreas] = useState<Set<JourneyAreaId>>(
    new Set(),
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const questionFade = useRef(new Animated.Value(1)).current;

  const boardWidth = Math.min(width - 32, 390);
  const currentQuestion = selectedArea?.questions[questionIndex] ?? null;

  useEffect(() => {
    loadVisitedAreas();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start();
  }, []);

  useEffect(() => {
    questionFade.setValue(0);
    Animated.timing(questionFade, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  }, [questionIndex, selectedArea]);

  useEffect(() => {
    if (!currentQuestion) return;

    let active = true;
    setLoadingAnswer(true);
    AsyncStorage.getItem(getAnswerKey(currentQuestion.id))
      .then((storedAnswer) => {
        if (active) setAnswer(storedAnswer || "");
      })
      .finally(() => {
        if (active) setLoadingAnswer(false);
      });

    return () => {
      active = false;
    };
  }, [currentQuestion]);

  async function loadVisitedAreas() {
    const visited = new Set<JourneyAreaId>();
    for (const area of journeyAreas) {
      for (const question of area.questions) {
        const ans = await AsyncStorage.getItem(getAnswerKey(question.id));
        if (ans && ans.trim()) {
          visited.add(area.id);
          break;
        }
      }
    }
    setVisitedAreas(visited);
  }

  function openArea(area: JourneyArea) {
    setSelectedArea(area);
    setQuestionIndex(0);
  }

  async function goNext(shouldSave: boolean) {
    if (!selectedArea || !currentQuestion) return;

    if (shouldSave && answer.trim()) {
      await AsyncStorage.setItem(
        getAnswerKey(currentQuestion.id),
        answer.trim(),
      );
      setVisitedAreas((prev) => new Set(prev).add(selectedArea.id));
    }

    if (questionIndex >= selectedArea.questions.length - 1) {
      setSelectedArea(null);
      setQuestionIndex(0);
      setAnswer("");
      return;
    }

    setQuestionIndex((current) => current + 1);
  }

  // ============================================
  // MODO PREGUNTA
  // ============================================
  if (selectedArea && currentQuestion) {
    const territoryColor = TERRITORY_COLORS[selectedArea.id];
    const territorySymbol = TERRITORY_SYMBOLS[selectedArea.id];

    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.gradientOverlay} />

        <ScrollView
          contentContainerStyle={[
            styles.questionContent,
            { width: boardWidth },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.questionScroll}
        >
          <Animated.View
            style={[styles.questionHeader, { opacity: questionFade }]}
          >
            <View style={styles.territoryBadgeRow}>
              <View
                style={[
                  styles.territoryBadge,
                  {
                    backgroundColor: `${territoryColor}20`,
                    borderColor: territoryColor,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.territoryBadgeSymbol,
                    { color: territoryColor },
                  ]}
                >
                  {territorySymbol}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.questionTitle}>{selectedArea.title}</Text>
                <Text style={styles.questionSubtitle}>
                  {selectedArea.subtitle}
                </Text>
              </View>
            </View>

            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: `${
                        ((questionIndex + 1) / selectedArea.questions.length) *
                        100
                      }%`,
                      backgroundColor: territoryColor,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {questionIndex + 1}/{selectedArea.questions.length}
              </Text>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.questionCard,
              { borderLeftColor: territoryColor, opacity: questionFade },
            ]}
          >
            <View style={styles.questionPromptRow}>
              <View
                style={[
                  styles.questionBubble,
                  { backgroundColor: `${territoryColor}30` },
                ]}
              >
                <Text
                  style={[styles.questionBubbleText, { color: territoryColor }]}
                >
                  ?
                </Text>
              </View>
              <Text style={styles.questionPrompt}>
                {currentQuestion.prompt}
              </Text>
            </View>

            {loadingAnswer ? (
              <ActivityIndicator style={styles.loader} color={territoryColor} />
            ) : (
              <TextInput
                style={styles.answerInput}
                multiline
                placeholder={currentQuestion.hint}
                placeholderTextColor={PALETTE.textMuted}
                value={answer}
                onChangeText={setAnswer}
                textAlignVertical="top"
              />
            )}
          </Animated.View>
        </ScrollView>

        {/* Barra inferior fija con línea separada */}
        <View style={styles.bottomBar}>
          <View style={styles.bottomBarLine} />
          <View style={styles.actions}>
            <AnimatedPressable
              onPress={() => goNext(false)}
              style={[
                styles.skipButton,
                loadingAnswer && styles.disabledButton,
              ]}
              disabled={loadingAnswer}
            >
              <Text style={styles.skipButtonText}>Omitir</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => goNext(true)}
              style={[
                styles.nextButton,
                { backgroundColor: territoryColor },
                loadingAnswer && styles.disabledButton,
              ]}
              disabled={loadingAnswer}
            >
              <Text style={styles.nextButtonText}>
                {questionIndex >= selectedArea.questions.length - 1
                  ? "Finalizar"
                  : "Siguiente"}
              </Text>
            </AnimatedPressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ============================================
  // MODO MAPA
  // ============================================
  return (
    <View style={styles.container}>
      <View style={styles.gradientOverlay} />

      <Animated.View
        style={[styles.board, { width: boardWidth, opacity: fadeAnim }]}
      >
        <View style={styles.mapHeader}>
          <Text style={styles.title}>Tu mundo interior</Text>
          <Text style={styles.mapSubtitle}>
            Cinco territorios. Toca uno para explorarlo.
          </Text>
          <Text style={styles.mapProgress}>
            {visitedAreas.size === 0
              ? "Aún no has explorado ninguno"
              : `${visitedAreas.size} de ${journeyAreas.length} explorados`}
          </Text>
        </View>

        <View style={styles.map}>
          {pathLines.map((line, index) => (
            <View
              key={index}
              style={[
                styles.pathLine,
                {
                  left: line.left as any,
                  top: line.top as any,
                  width: line.width as any,
                  transform: [{ rotate: line.rotate }],
                },
              ]}
            />
          ))}

          {journeyAreas.map((area, index) => {
            const position = nodePositions[area.id];
            return (
              <TerritoryNode
                key={area.id}
                area={area}
                position={position}
                color={TERRITORY_COLORS[area.id]}
                symbol={TERRITORY_SYMBOLS[area.id]}
                visited={visitedAreas.has(area.id)}
                index={index}
                onPress={() => openArea(area)}
              />
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

// ============================================
// COMPONENTE: NODO DE TERRITORIO
// ============================================
function TerritoryNode({
  area,
  position,
  color,
  symbol,
  visited,
  index,
  onPress,
}: {
  area: JourneyArea;
  position: { x: number; y: number; label: "left" | "right" };
  color: string;
  symbol: string;
  visited: boolean;
  index: number;
  onPress: () => void;
}) {
  const fadeIn = useRef(new Animated.Value(0)).current;
  const scaleIn = useRef(new Animated.Value(0.5)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeIn, {
        toValue: 1,
        duration: 500,
        delay: 300 + index * 150,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.spring(scaleIn, {
        toValue: 1,
        delay: 300 + index * 150,
        friction: 6,
        tension: 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!visited) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [visited]);

  function onPressIn() {
    Animated.timing(pressScale, {
      toValue: 0.92,
      duration: 100,
      useNativeDriver: true,
    }).start();
  }

  function onPressOut() {
    Animated.timing(pressScale, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View
      style={[
        styles.nodeWrap,
        {
          left: `${position.x}%`,
          top: `${position.y}%`,
          opacity: fadeIn,
          transform: [{ scale: Animated.multiply(scaleIn, pulseAnim) }],
        },
      ]}
    >
      <Text
        style={[
          styles.nodeLabel,
          position.label === "right"
            ? styles.nodeLabelRight
            : styles.nodeLabelLeft,
        ]}
      >
        {area.title}
      </Text>
      <Animated.View style={{ transform: [{ scale: pressScale }] }}>
        <Pressable
          onPress={onPress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={[
            styles.node,
            {
              backgroundColor: visited ? color : `${color}40`,
              borderColor: color,
              shadowColor: color,
            },
          ]}
        >
          <Text
            style={[styles.nodeSymbol, { color: visited ? PALETTE.bg : color }]}
          >
            {visited ? "✓" : symbol}
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// ============================================
// COMPONENTE: PRESSABLE ANIMADO
// ============================================
function AnimatedPressable({
  onPress,
  style,
  disabled,
  children,
}: {
  onPress: () => void;
  style: any;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function onPressIn() {
    if (disabled) return;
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
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

function getAnswerKey(questionId: string) {
  return `journey-answer:${questionId}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    alignItems: "center",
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
  board: {
    flex: 1,
    paddingTop: 24,
  },
  mapHeader: {
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  title: {
    color: PALETTE.textPrimary,
    fontSize: 26,
    fontWeight: "300",
    letterSpacing: 0.5,
    textAlign: "center",
    marginBottom: 6,
  },
  mapSubtitle: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    textAlign: "center",
    marginBottom: 4,
  },
  mapProgress: {
    color: PALETTE.textMuted,
    fontSize: 12,
    textAlign: "center",
    fontWeight: "500",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  map: {
    flex: 1,
    minHeight: 540,
    position: "relative",
  },
  pathLine: {
    position: "absolute",
    height: 2,
    backgroundColor: PALETTE.cardBorder,
    borderRadius: 4,
    transformOrigin: "left center" as any,
    opacity: 0.6,
  },
  nodeWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    width: 118,
    height: 118,
    marginLeft: -59,
    marginTop: -59,
  },
  node: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 6,
  },
  nodeSymbol: {
    fontSize: 28,
    fontWeight: "300",
  },
  nodeLabel: {
    position: "absolute",
    color: PALETTE.textPrimary,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 16,
    maxWidth: 120,
    zIndex: 2,
  },
  nodeLabelLeft: {
    left: -8,
    top: -4,
    textAlign: "left",
  },
  nodeLabelRight: {
    right: -8,
    top: -4,
    textAlign: "right",
  },

  // ============= MODO PREGUNTA =============
  questionScroll: {
    flex: 1,
    width: "100%",
  },
  questionContent: {
    flexGrow: 1,
    paddingTop: 28,
    paddingBottom: 180,
    alignSelf: "center",
  },
  questionHeader: {
    marginBottom: 24,
  },
  territoryBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 18,
  },
  territoryBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  territoryBadgeSymbol: {
    fontSize: 22,
    fontWeight: "300",
  },
  questionTitle: {
    color: PALETTE.textPrimary,
    fontSize: 22,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  questionSubtitle: {
    color: PALETTE.textSecondary,
    fontSize: 13,
    fontWeight: "400",
    marginTop: 2,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: PALETTE.cardBorder,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressText: {
    color: PALETTE.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  questionCard: {
    minHeight: 320,
    backgroundColor: PALETTE.cardBg,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: PALETTE.cardBorder,
    borderLeftWidth: 4,
  },
  questionPromptRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 24,
  },
  questionBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  questionBubbleText: {
    fontSize: 16,
    fontWeight: "700",
  },
  questionPrompt: {
    color: PALETTE.textPrimary,
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 23,
  },
  loader: {
    marginTop: 80,
  },
  answerInput: {
    minHeight: 140,
    backgroundColor: PALETTE.bgAccent,
    borderRadius: 10,
    color: PALETTE.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.cardBorder,
  },

  // ============= BARRA INFERIOR =============
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: PALETTE.bg,
  },
  bottomBarLine: {
    height: 1,
    backgroundColor: PALETTE.cardBorder,
    width: "100%",
  },
  actions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 12,
  },
  skipButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: PALETTE.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  skipButtonText: {
    color: PALETTE.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  nextButton: {
    flex: 1.5,
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  nextButtonText: {
    color: PALETTE.bg,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  disabledButton: {
    opacity: 0.5,
  },
});
