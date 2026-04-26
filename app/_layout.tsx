import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { checkForAlert, markAlertShown } from "../lib/alerts";
import { ensureAnonymousUser } from "../lib/auth";

export default function RootLayout() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  const checkStartup = useCallback(() => {
    (async () => {
      try {
        const user = await ensureAnonymousUser();
        if (!user) {
          setReady(true);
          return;
        }

        const alertResult = await checkForAlert(user.id);

        if (alertResult.shouldAlert && alertResult.kind === "underlying") {
          await markAlertShown(user.id);
          setTimeout(() => {
            router.replace("/debajo" as any);
          }, 100);
          return;
        }

        if (alertResult.shouldAlert && alertResult.rescueCapsule) {
          await markAlertShown(user.id);
          // Pequeno delay para que la navegacion este lista.
          setTimeout(() => {
            router.replace({
              pathname: "/alerta" as any,
              params: { capsuleId: alertResult.rescueCapsule!.id },
            });
          }, 100);
        }
      } catch (err) {
        console.error("Error en startup:", err);
      } finally {
        setReady(true);
      }
    })();
  }, [router]);

  useEffect(() => {
    checkStartup();
  }, [checkStartup]);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#0F1729",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color="#8B7FFF" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
    headerStyle: { backgroundColor: "#0A0E1F" },
    headerTintColor: "#F1F5F9",
    headerTitleStyle: { fontWeight: "500" },
    contentStyle: { backgroundColor: "#0A0E1F" },
  }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="alerta" options={{ headerShown: false }} />
      <Stack.Screen name="crisis" options={{ headerShown: false }} />
      <Stack.Screen name="debajo" options={{ headerShown: false }} />
      <Stack.Screen name="positivas" options={{ title: "Capsulas positivas" }} />
      <Stack.Screen name="rescate" options={{ title: "Capsula positiva" }} />
      <Stack.Screen name="capsula/[id]" options={{ title: "Tu Capsula" }} />
    </Stack>
  );
}
