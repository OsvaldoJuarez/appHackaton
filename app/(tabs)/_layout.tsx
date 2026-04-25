import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#8B7FFF",
        tabBarInactiveTintColor: "#6B7280",
        tabBarStyle: {
          backgroundColor: "#1A2238",
          borderTopColor: "#2D3748",
        },
        headerStyle: {
          backgroundColor: "#1A2238",
        },
        headerTitleStyle: {
          color: "#FFFFFF",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Grabar",
          tabBarLabel: "Grabar",
        }}
      />
      <Tabs.Screen
        name="capsulas"
        options={{
          title: "Mis Cápsulas",
          tabBarLabel: "Cápsulas",
        }}
      />
      <Tabs.Screen
        name="viaje"
        options={{
          title: "Mi Viaje",
          tabBarLabel: "Viaje",
        }}
      />
    </Tabs>
  );
}
