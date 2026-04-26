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

        if (alertResult.shouldAlert && alertResult.rescueCapsule) {
          await markAlertShown(user.id);
          // Pequeño delay para que la nav esté lista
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
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="alerta" options={{ headerShown: false }} />
      <Stack.Screen name="capsula/[id]" options={{ title: "Tu Cápsula" }} />
    </Stack>
  );
}
