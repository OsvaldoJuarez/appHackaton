import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ActivityIndicator, ToastAndroid, Platform } from 'react-native';
import { useAudioRecorder, RecordingPresets, AudioModule, setAudioModeAsync } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../lib/supabase';
import { ensureAnonymousUser } from '../../lib/auth';
import { transcribeAudio, analyzeAndConfront } from '../../lib/ai';

export default function GrabarScreen() {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        Alert.alert('Permiso requerido', 'Necesitamos acceso al micrófono.');
        return;
      }
      
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      
      const user = await ensureAnonymousUser();
      if (user) setUserId(user.id);
    })();
  }, []);

  function showToast(msg: string) {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      // iOS no tiene toast nativo, usamos alert sin botón visible
      Alert.alert('', msg, [{ text: 'OK' }], { cancelable: true });
    }
  }

  async function startRecording() {
    try {
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch (err) {
      console.error('Error al grabar:', err);
      Alert.alert('Error', 'No se pudo iniciar la grabación');
    }
  }

  async function stopAndUpload() {
    try {
      setIsRecording(false);
      setIsUploading(true);
      
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      
      if (!uri || !userId) {
        throw new Error('Falta uri o userId');
      }

      // 1. Subir audio a Supabase Storage
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: 'base64',
      });
      const arrayBuffer = decode(base64);
      const fileName = `${userId}/${Date.now()}.m4a`;

      const { error: uploadError } = await supabase.storage
        .from('voice-capsules')
        .upload(fileName, arrayBuffer, {
          contentType: 'audio/m4a',
        });

      if (uploadError) throw uploadError;

      // 2. Transcribir con Whisper
      let transcript = '';
      let analysis = null;
      
      try {
        transcript = await transcribeAudio(uri);
      } catch (err) {
        console.warn('⚠️ Transcripción falló:', err);
      }

      // 3. Análisis + autoconfrontación con Claude
      if (transcript) {
        try {
          analysis = await analyzeAndConfront(transcript);
        } catch (err) {
          console.warn('⚠️ Análisis falló:', err);
        }
      }

      // 4. Guardar todo en la tabla
      const { error: insertError } = await supabase
        .from('capsules')
        .insert({
          user_id: userId,
          audio_url: fileName,
          transcript: transcript || null,
          sentiment_score: analysis?.sentiment_score ?? null,
          emotions: analysis?.emotions ?? null,
          topics: analysis?.topics ?? null,
          confrontation_summary: analysis?.confrontation_summary ?? null,
          confrontation_questions: analysis?.confrontation_questions ?? null,
          confrontation_suggestion: analysis?.confrontation_suggestion ?? null,
        });

      if (insertError) throw insertError;

      showToast('Cápsula guardada en tus Cápsulas');
    } catch (err: any) {
      console.error('Error completo:', err);
      Alert.alert('Error', err.message || 'No se pudo guardar');
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>Graba lo que sientes hoy.{'\n'}Encuéntralo en tus Cápsulas.</Text>

      <Pressable
        onPress={isRecording ? stopAndUpload : startRecording}
        disabled={isUploading}
        style={[styles.button, isRecording && styles.buttonRecording]}
      >
        {isUploading ? (
          <ActivityIndicator size="large" color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>{isRecording ? '⏹' : '🎤'}</Text>
        )}
      </Pressable>

      <Text style={styles.status}>
        {isUploading 
          ? 'Procesando tu cápsula...' 
          : isRecording 
            ? 'Grabando... toca para detener' 
            : 'Toca el micrófono para empezar'}
      </Text>
    </View>
  );
}

function decode(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1729',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 60,
  },
  button: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#8B7FFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B7FFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
  },
  buttonRecording: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    fontSize: 64,
  },
  status: {
    color: '#9CA3AF',
    marginTop: 30,
    fontSize: 14,
    textAlign: 'center',
  },
});