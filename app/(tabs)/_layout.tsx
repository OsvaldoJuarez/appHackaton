<<<<<<< HEAD
import { Tabs } from 'expo-router';
=======
import { Tabs } from "expo-router";
>>>>>>> origin/osva

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
<<<<<<< HEAD
        tabBarActiveTintColor: '#8B7FFF',
        tabBarInactiveTintColor: '#6B7280',
        tabBarStyle: {
          backgroundColor: '#1A2238',
          borderTopColor: '#2D3748',
        },
        headerStyle: {
          backgroundColor: '#1A2238',
        },
        headerTitleStyle: {
          color: '#FFFFFF',
=======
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
>>>>>>> origin/osva
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
<<<<<<< HEAD
          title: 'Grabar',
          tabBarLabel: 'Grabar',
=======
          title: "Grabar",
          tabBarLabel: "Grabar",
>>>>>>> origin/osva
        }}
      />
      <Tabs.Screen
        name="capsulas"
        options={{
<<<<<<< HEAD
          title: 'Mis Cápsulas',
          tabBarLabel: 'Cápsulas',
=======
          title: "Mis Cápsulas",
          tabBarLabel: "Cápsulas",
>>>>>>> origin/osva
        }}
      />
      <Tabs.Screen
        name="viaje"
        options={{
<<<<<<< HEAD
          title: 'Mi Viaje',
          tabBarLabel: 'Viaje',
=======
          title: "Mi Viaje",
          tabBarLabel: "Viaje",
>>>>>>> origin/osva
        }}
      />
    </Tabs>
  );
}