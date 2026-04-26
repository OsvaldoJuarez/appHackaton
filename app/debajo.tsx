import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  analyzeUnderlyingEmotion,
  type UnderlyingEmotionAnalysis,
} from "../lib/ai";

const questions = [
  {
    key: "whatHappened",
    prompt: "Que fue lo que paso exactamente?",
    hint: "Describe los hechos sin tener que acomodarlos perfecto.",
  },
  {
    key: "whatHurt",
    prompt: "Que fue lo que mas te dolio de eso?",
    hint: "Nombra la parte que se quedo contigo.",
  },
  {
    key: "unmetNeed",
    prompt: "Que necesitabas en ese momento que no recibiste?",
    hint: "Puede ser escucha, cuidado, respeto, descanso, claridad o compania.",
  },
] as const;

type AnswerKey = (typeof questions)[number]["key"];
type Answers = Record<AnswerKey, string>;

export default function DebajoScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<"choice" | "questions" | "result">(
    "choice",
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    whatHappened: "",
    whatHurt: "",
    unmetNeed: "",
  });
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<UnderlyingEmotionAnalysis | null>(
    null,
  );

  const currentQuestion = questions[questionIndex];
  const currentAnswer = answers[currentQuestion.key];

  function callLineaDeLaVida() {
    Alert.alert(
      "Linea de la Vida",
      "Puedes llamar a apoyo emocional gratuito en Mexico.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Llamar",
          onPress: () => Linking.openURL("tel:8009112000"),
        },
      ],
    );
  }

  async function goNext() {
    if (!currentAnswer.trim()) return;

    if (questionIndex < questions.length - 1) {
      setQuestionIndex((current) => current + 1);
      return;
    }

    setLoading(true);
    try {
      const result = await analyzeUnderlyingEmotion({
        whatHappened: answers.whatHappened.trim(),
        whatHurt: answers.whatHurt.trim(),
        unmetNeed: answers.unmetNeed.trim(),
      });
      setAnalysis(result);
      setMode("result");
    } catch (err: any) {
      console.error("Error analizando debajo:", err);
      Alert.alert(
        "No se pudo analizar",
        "Tus respuestas quedaron aqui. Intenta de nuevo en un momento.",
      );
    } finally {
      setLoading(false);
    }
  }

  function updateCurrentAnswer(value: string) {
    setAnswers((current) => ({
      ...current,
      [currentQuestion.key]: value,
    }));
  }

  if (mode === "choice") {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.container}>
          <View style={styles.iconCircle}>
            <Ionicons name="leaf" size={30} color="#FFFFFF" />
          </View>
          <Text style={styles.title}>Sabes que hay debajo?</Text>
          <Text style={styles.subtitle}>
            Parece que ultimamente has tenido dias o momentos dificiles. No
            tienes que resolverlo ahora, pero tal vez podemos mirar con cuidado
            que esta pidiendo esa emocion.
          </Text>

          <Pressable
            onPress={() => setMode("questions")}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryLabel}>
              Quiero grabar la emocion debajo
            </Text>
          </Pressable>

          <Pressable onPress={callLineaDeLaVida} style={styles.secondaryButton}>
            <Text style={styles.secondaryLabel}>Quiero hablar con alguien</Text>
          </Pressable>

          <Pressable
            onPress={() => router.replace("/(tabs)" as any)}
            style={styles.quietButton}
          >
            <Text style={styles.quietLabel}>Ahora no</Text>
          </Pressable>
        </View>
      </>
    );
  }

  if (mode === "result" && analysis) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.resultContent}
        >
          <Text style={styles.resultKicker}>Lo que podria haber debajo</Text>
          <Text style={styles.resultTitle}>{analysis.core_emotion}</Text>

          <View style={styles.resultCard}>
            <Text style={styles.cardLabel}>Necesidad no recibida</Text>
            <Text style={styles.cardText}>{analysis.unmet_need}</Text>
          </View>

          <View style={styles.resultCard}>
            <Text style={styles.cardLabel}>Patron posible</Text>
            <Text style={styles.cardText}>{analysis.pattern}</Text>
          </View>

          <Text style={styles.reflection}>{analysis.reflection}</Text>

          <View style={styles.resultCard}>
            <Text style={styles.cardLabel}>Para probar esta semana</Text>
            {analysis.suggestions.map((suggestion, index) => (
              <Text key={index} style={styles.suggestion}>
                {index + 1}. {suggestion}
              </Text>
            ))}
          </View>

          <Pressable
            onPress={() => router.replace("/(tabs)" as any)}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryLabel}>Volver a la app</Text>
          </Pressable>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.questionContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.progress}>
            {questionIndex + 1}/{questions.length}
          </Text>
          <Text style={styles.question}>{currentQuestion.prompt}</Text>
          <TextInput
            style={styles.input}
            multiline
            placeholder={currentQuestion.hint}
            placeholderTextColor="#7B8495"
            value={currentAnswer}
            onChangeText={updateCurrentAnswer}
            textAlignVertical="top"
          />
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={() =>
              questionIndex === 0
                ? setMode("choice")
                : setQuestionIndex((current) => current - 1)
            }
            style={styles.backButton}
            disabled={loading}
          >
            <Text style={styles.backLabel}>Atras</Text>
          </Pressable>
          <Pressable
            onPress={goNext}
            disabled={!currentAnswer.trim() || loading}
            style={[
              styles.nextButton,
              (!currentAnswer.trim() || loading) && styles.disabledButton,
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.nextLabel}>
                {questionIndex === questions.length - 1
                  ? "Analizar"
                  : "Siguiente"}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F1729",
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#3B7190",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginTop: 88,
    marginBottom: 24,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    lineHeight: 36,
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 14,
  },
  subtitle: {
    color: "#D1D5DB",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 34,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: "#8B7FFF",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 24,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  primaryLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  secondaryButton: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 24,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  secondaryLabel: {
    color: "#FCA5A5",
    fontSize: 16,
    fontWeight: "800",
  },
  quietButton: {
    alignSelf: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  quietLabel: {
    color: "#9CA3AF",
    fontSize: 14,
    fontWeight: "700",
  },
  questionContent: {
    flexGrow: 1,
    paddingTop: 74,
    paddingHorizontal: 24,
  },
  progress: {
    color: "#8B7FFF",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 14,
  },
  question: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 32,
    marginBottom: 20,
  },
  input: {
    minHeight: 210,
    backgroundColor: "#1A2238",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2D3748",
    color: "#FFFFFF",
    fontSize: 16,
    lineHeight: 22,
    padding: 16,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: "#243044",
  },
  backButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  backLabel: {
    color: "#9CA3AF",
    fontSize: 15,
    fontWeight: "700",
  },
  nextButton: {
    minWidth: 132,
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: "#8B7FFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  nextLabel: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.55,
  },
  resultContent: {
    paddingHorizontal: 24,
    paddingTop: 72,
    paddingBottom: 36,
  },
  resultKicker: {
    color: "#8B7FFF",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  resultTitle: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    lineHeight: 36,
    marginBottom: 22,
  },
  resultCard: {
    backgroundColor: "#1A2238",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2D3748",
    padding: 16,
    marginBottom: 14,
  },
  cardLabel: {
    color: "#8B7FFF",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  cardText: {
    color: "#E5E7EB",
    fontSize: 15,
    lineHeight: 21,
  },
  reflection: {
    color: "#F3F4F6",
    fontSize: 16,
    lineHeight: 24,
    marginVertical: 18,
  },
  suggestion: {
    color: "#E5E7EB",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
});
