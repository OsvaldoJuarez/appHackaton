import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";

export default function CrisisScreen() {
  const router = useRouter();

  function callSupport() {
    Alert.alert(
      "Elige una linea de apoyo",
      "988 atiende en Estados Unidos. Linea de la Vida atiende en Mexico.",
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

  function continueToApp() {
    router.replace("/(tabs)");
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <Ionicons name="heart" size={32} color="#FFFFFF" />
        </View>

        <Text style={styles.title}>No tienes que sostener esto a solas</Text>
        <Text style={styles.body}>
          En tu audio aparecieron senales de mucho riesgo o dolor. Si estas en
          peligro ahora, llama a emergencias o conecta con una linea de crisis.
        </Text>

        <View style={styles.steps}>
          <Text style={styles.step}>1. Alejate de cualquier cosa con la que puedas hacerte dano.</Text>
          <Text style={styles.step}>
            2. Busca a una persona cercana y dile que necesitas que este
            contigo.
          </Text>
          <Text style={styles.step}>3. Si puedes, llama o escribe a una linea de apoyo ahora.</Text>
        </View>

        <Pressable onPress={callSupport} style={styles.primaryButton}>
          <Ionicons name="call" size={19} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Conectar con ayuda ahora</Text>
        </Pressable>

        <Pressable onPress={continueToApp} style={styles.secondaryButton}>
          <Text style={styles.secondaryLabel}>Ya estoy a salvo, continuar</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F1729",
    paddingHorizontal: 24,
    paddingTop: 76,
    paddingBottom: 32,
    alignItems: "center",
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 34,
    textAlign: "center",
    marginBottom: 14,
  },
  body: {
    color: "#D1D5DB",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 24,
  },
  steps: {
    width: "100%",
    backgroundColor: "#1A2238",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EF4444",
    padding: 16,
    gap: 10,
    marginBottom: 24,
  },
  step: {
    color: "#F3F4F6",
    fontSize: 15,
    lineHeight: 21,
  },
  primaryButton: {
    width: "100%",
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: "#EF4444",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  secondaryButton: {
    paddingVertical: 18,
  },
  secondaryLabel: {
    color: "#9CA3AF",
    fontSize: 14,
    fontWeight: "600",
  },
});
