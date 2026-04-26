import { supabase } from './supabase';

export type AlertResult = {
  shouldAlert: boolean;
  rescueCapsule?: {
    id: string;
    audio_url: string;
    transcript: string | null;
    created_at: string;
    sentiment_score: number | null;
  };
};

export async function checkForAlert(userId: string): Promise<AlertResult> {
  // 1. Verificar si ya alertamos hoy (anti-spam)
  const { data: state } = await supabase
    .from('user_state')
    .select('last_alert_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (state?.last_alert_at) {
    const lastAlert = new Date(state.last_alert_at);
    const hoursSince = (Date.now() - lastAlert.getTime()) / (1000 * 60 * 60);
    if (hoursSince < 12) {
      console.log('⏭️ Alerta ya mostrada en últimas 12h');
      return { shouldAlert: false };
    }
  }

  // 2. Traer últimas 3 cápsulas con sentiment
  const { data: recent } = await supabase
    .from('capsules')
    .select('sentiment_score')
    .eq('user_id', userId)
    .not('sentiment_score', 'is', null)
    .order('created_at', { ascending: false })
    .limit(3);

  if (!recent || recent.length < 3) {
    console.log('⏭️ Menos de 3 cápsulas, sin alerta');
    return { shouldAlert: false };
  }

  // 3. Calcular promedio
  const avgSentiment = recent.reduce((sum, c) => sum + (c.sentiment_score || 0), 0) / recent.length;
  console.log('📊 Sentiment promedio últimas 3:', avgSentiment);

  if (avgSentiment > -0.3) {
    console.log('⏭️ Promedio no es suficientemente negativo');
    return { shouldAlert: false };
  }

  // 4. Buscar cápsula de rescate (la más positiva en últimos 30 días)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: rescue } = await supabase
    .from('capsules')
    .select('id, audio_url, transcript, created_at, sentiment_score')
    .eq('user_id', userId)
    .gte('created_at', thirtyDaysAgo.toISOString())
    .gt('sentiment_score', 0.3)
    .order('sentiment_score', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!rescue) {
    console.log('⏭️ No hay cápsula positiva de rescate');
    return { shouldAlert: false };
  }

  console.log('🚨 ALERTA DISPARADA, cápsula de rescate:', rescue.id);
  return {
    shouldAlert: true,
    rescueCapsule: rescue,
  };
}

export async function markAlertShown(userId: string) {
  await supabase
    .from('user_state')
    .upsert({
      user_id: userId,
      last_alert_at: new Date().toISOString(),
    });
}