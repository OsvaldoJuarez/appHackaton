import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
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

const nodePositions: Record<JourneyAreaId, { x: number; y: number; label: "left" | "right" }> = {
  emociones: { x: 56, y: 12, label: "left" },
  vinculos: { x: 20, y: 34, label: "left" },
  "mente-creencias": { x: 82, y: 50, label: "right" },
  "cuerpo-presente": { x: 32, y: 68, label: "left" },
  expresion: { x: 75, y: 82, label: "right" },
};

const pathLines = [
  { left: "28%", top: "25%", width: "34%", rotate: "-38deg" },
  { left: "30%", top: "43%", width: "54%", rotate: "22deg" },
  { left: "43%", top: "62%", width: "43%", rotate: "-35deg" },
  { left: "39%", top: "78%", width: "37%", rotate: "35deg" },
];

export default function ViajeScreen() {
  const { width } = useWindowDimensions();
  const [selectedArea, setSelectedArea] = useState<JourneyArea | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [loadingAnswer, setLoadingAnswer] = useState(false);
  const boardWidth = Math.min(width - 32, 390);

  const currentQuestion = selectedArea?.questions[questionIndex] ?? null;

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

  function openArea(area: JourneyArea) {
    setSelectedArea(area);
    setQuestionIndex(0);
  }

  async function goNext(shouldSave: boolean) {
    if (!selectedArea || !currentQuestion) return;

    if (shouldSave && answer.trim()) {
      await AsyncStorage.setItem(getAnswerKey(currentQuestion.id), answer.trim());
    }

    if (questionIndex >= selectedArea.questions.length - 1) {
      setSelectedArea(null);
      setQuestionIndex(0);
      setAnswer("");
      return;
    }

    setQuestionIndex((current) => current + 1);
  }

  if (selectedArea && currentQuestion) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.questionContent, { width: boardWidth }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.questionHeader}>
            <Text style={styles.questionTitle}>{selectedArea.title.toUpperCase()}</Text>
            <Text style={styles.questionSubtitle}>{selectedArea.subtitle}</Text>
            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${
                        ((questionIndex + 1) / selectedArea.questions.length) * 100
                      }%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {questionIndex + 1}/{selectedArea.questions.length}
              </Text>
            </View>
          </View>

          <View style={styles.questionCard}>
            <View style={styles.questionPromptRow}>
              <View style={styles.questionBubble}>
                <Text style={styles.questionBubbleText}>?</Text>
              </View>
              <Text style={styles.questionPrompt}>{currentQuestion.prompt}</Text>
            </View>

            {loadingAnswer ? (
              <ActivityIndicator style={styles.loader} color="#FFFFFF" />
            ) : (
              <TextInput
                style={styles.answerInput}
                multiline
                placeholder={currentQuestion.hint}
                placeholderTextColor="#777777"
                value={answer}
                onChangeText={setAnswer}
                textAlignVertical="top"
              />
            )}
          </View>
        </ScrollView>

        <View style={styles.actions}>
          <Pressable
            onPress={() => goNext(false)}
            style={[styles.skipButton, loadingAnswer && styles.disabledButton]}
            disabled={loadingAnswer}
          >
            <Text style={styles.skipButtonText}>Omitir</Text>
          </Pressable>
          <Pressable
            onPress={() => goNext(true)}
            style={[styles.nextButton, loadingAnswer && styles.disabledButton]}
            disabled={loadingAnswer}
          >
            <Text style={styles.nextButtonText}>
              {questionIndex >= selectedArea.questions.length - 1
                ? "Finalizar"
                : "Siguiente"}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.board, { width: boardWidth }]}>
        <Text style={styles.title}>AUTODESCUBRIMIENTO</Text>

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

          {journeyAreas.map((area) => {
            const position = nodePositions[area.id];
            return (
              <Pressable
                key={area.id}
                onPress={() => openArea(area)}
                style={[
                  styles.nodeWrap,
                  {
                    left: `${position.x}%`,
                    top: `${position.y}%`,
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
                <View style={styles.node} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function getAnswerKey(questionId: string) {
  return `journey-answer:${questionId}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F1729",
    alignItems: "center",
  },
  board: {
    flex: 1,
    paddingTop: 28,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: 14,
    textAlign: "center",
  },
  map: {
    flex: 1,
    minHeight: 540,
    position: "relative",
  },
  pathLine: {
    position: "absolute",
    height: 8,
    backgroundColor: "#D8D8D8",
    borderRadius: 8,
    transformOrigin: "left center" as any,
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
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#D9D9D9",
    borderWidth: 1,
    borderColor: "#E9E9E9",
  },
  nodeLabel: {
    position: "absolute",
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 15,
    maxWidth: 120,
    zIndex: 2,
  },
  nodeLabelLeft: {
    left: 0,
    top: 0,
    textAlign: "left",
  },
  nodeLabelRight: {
    right: -16,
    top: 0,
    textAlign: "left",
  },
  questionContent: {
    flexGrow: 1,
    paddingTop: 28,
    paddingBottom: 24,
  },
  questionHeader: {
    marginBottom: 34,
  },
  questionTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 0,
  },
  questionSubtitle: {
    color: "#E5E7EB",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    backgroundColor: "#D8D8D8",
    borderRadius: 8,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#3B7190",
    borderRadius: 8,
  },
  progressText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
  },
  questionCard: {
    minHeight: 330,
    backgroundColor: "#356D8D",
    borderRadius: 14,
    padding: 16,
  },
  questionPromptRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  questionBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#D9D9D9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  questionBubbleText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  questionPrompt: {
    color: "#E9F2F7",
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 21,
  },
  loader: {
    marginTop: 90,
  },
  answerInput: {
    minHeight: 136,
    backgroundColor: "#D9D9D9",
    borderRadius: 8,
    color: "#111827",
    fontSize: 14,
    lineHeight: 19,
    padding: 12,
    marginTop: 110,
  },
  actions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 40,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: "#385267",
    backgroundColor: "#0F1729",
  },
  skipButton: {
    minWidth: 84,
    minHeight: 36,
    borderRadius: 6,
    backgroundColor: "#D9D9D9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  skipButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  nextButton: {
    minWidth: 112,
    minHeight: 38,
    borderRadius: 6,
    backgroundColor: "#2E6D94",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  nextButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.6,
  },
});
