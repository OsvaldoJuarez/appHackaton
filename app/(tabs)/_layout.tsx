import { Tabs } from 'expo-router';
import { Text } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#8B7FFF',
        tabBarInactiveTintColor: '#6B7280',
        tabBarStyle: {
          backgroundColor: '#1A2238',
          borderTopColor: '#2D3748',
          height: 65,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: '#1A2238',
        },
        headerTitleStyle: {
          color: '#FFFFFF',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Grabar',
          tabBarLabel: 'Grabar',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.6 }}>🎤</Text>
          ),
        }}
      />
      <Tabs.Screen
        name="capsulas"
        options={{
          title: 'Mis Cápsulas',
          tabBarLabel: 'Cápsulas',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.6 }}>📦</Text>
          ),
        }}
      />
      <Tabs.Screen
        name="viaje"
        options={{
          title: 'Mi Viaje',
          tabBarLabel: 'Viaje',
          tabBarIcon: ({ color, focused }) => (
            <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.6 }}>🗺️</Text>
          ),
        }}
      />
    </Tabs>
  );
}