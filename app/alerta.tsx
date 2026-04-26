import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Linking, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { supabase } from '../lib/supabase';

export default function AlertaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ capsuleId: string }>();
  const [capsule, setCapsule] = useState<any>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const player = useAudioPlayer(signedUrl);

  useEffect(() => {
    loadRescueCapsule();
  }, [params.capsuleId]);

  async function loadRescueCapsule() {
    const { data, error } = await supabase
      .from('capsules')
      .select('*')
      .eq('id', params.capsuleId)
      .single();

    if (error || !data) {
      router.replace('/(tabs)');
      return;
    }

    setCapsule(data);

    const { data: urlData } = await supabase.storage
      .from('voice-capsules')
      .createSignedUrl(data.audio_url, 3600);

    if (urlData) setSignedUrl(urlData.signedUrl);
    setLoading(false);
  }

  function togglePlay() {
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }

  function callSOS() {
    Alert.alert(
      'Línea de la Vida',
      'Estás a punto de llamar a SAPTEL, una línea gratuita de apoyo emocional 24/7.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Llamar', onPress: () => Linking.openURL('tel:8002900024') },
      ]
    );
  }

  function continueToApp() {
    router.replace('/(tabs)');
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#8B7FFF" />
      </View>
    );
  }

  const daysSince = Math.floor(
    (Date.now() - new Date(capsule.created_at).getTime()) / (1000 * 60 * 60 * 24)
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.icon}>💜</Text>
          <Text style={styles.title}>He estado contigo</Text>
          <Text style={styles.subtitle}>
            Noté que estos últimos días han sido difíciles.{'\n\n'}
            Hace {daysSince} {daysSince === 1 ? 'día' : 'días'} grabaste una cápsula cuando te sentías bien.{'\n\n'}
            Tu voz de ese día quiere decirte algo.
          </Text>

          <Pressable onPress={togglePlay} style={styles.playButton}>
            <Text style={styles.playIcon}>{isPlaying ? '⏸' : '▶'}</Text>
            <Text style={styles.playLabel}>
              {isPlaying ? 'Escuchando tu voz...' : 'Escuchar tu cápsula'}
            </Text>
          </Pressable>

          {capsule.transcript && isPlaying && (
            <Text style={styles.transcript}>"{capsule.transcript}"</Text>
          )}
        </View>

        <View style={styles.actions}>
          <Pressable onPress={callSOS} style={styles.sosButton}>
            <Text style={styles.sosLabel}>Necesito ayuda ahora</Text>
            <Text style={styles.sosSubLabel}>Llamar a Línea de la Vida (gratis)</Text>
          </Pressable>

          <Pressable onPress={continueToApp} style={styles.continueButton}>
            <Text style={styles.continueLabel}>Continuar a la app</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1729',
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 30,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 64, marginBottom: 24 },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  subtitle: {
    color: '#D1D5DB',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 40,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B7FFF',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 16,
    shadowColor: '#8B7FFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  playIcon: { fontSize: 24, color: '#FFFFFF', marginRight: 12 },
  playLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  transcript: {
    color: '#9CA3AF',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  actions: { gap: 12 },
  sosButton: {
    backgroundColor: '#1A2238',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  sosLabel: { color: '#EF4444', fontSize: 16, fontWeight: '600' },
  sosSubLabel: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  continueButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  continueLabel: { color: '#9CA3AF', fontSize: 14 },
});