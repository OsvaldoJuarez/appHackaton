const OPENAI_KEY = process.env.EXPO_PUBLIC_OPENAI_KEY!;
const ANTHROPIC_KEY = process.env.EXPO_PUBLIC_ANTHROPIC_KEY!;

// ============================================
// 1. TRANSCRIPCIÓN CON WHISPER
// ============================================
export async function transcribeAudio(audioUri: string): Promise<string> {
  console.log('🎙️ Transcribiendo audio...');
  
  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    type: 'audio/m4a',
    name: 'audio.m4a',
  } as any);
  formData.append('model', 'whisper-1');
  formData.append('language', 'es');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('❌ Whisper error:', error);
    throw new Error(`Whisper falló: ${response.status}`);
  }

  const data = await response.json();
  console.log('✅ Transcripción:', data.text);
  return data.text;
}

// ============================================
// 2. ANÁLISIS COMPLETO CON CLAUDE
// ============================================
export type FullAnalysis = {
  sentiment_score: number;
  emotions: string[];
  topics: string[];
  summary: string;
  confrontation_summary: string;
  confrontation_questions: string[];
  confrontation_suggestion: string;
};

export async function analyzeAndConfront(transcript: string): Promise<FullAnalysis> {
  console.log('🧠 Generando análisis + autoconfrontación...');
  
  const prompt = `Eres un asistente de salud mental especializado en autoconfrontación terapéutica (basado en métodos de Hubert Hermans y Yves Clot). Un usuario grabó esta nota de voz como diario emocional.

Transcripción:
"""
${transcript}
"""

Tu tarea es analizar el audio Y generar una autoconfrontación útil. La autoconfrontación NO es juicio ni regaño: es ayudar al usuario a verse desde fuera, notar patrones que no nota desde dentro, y hacer preguntas que abran reflexión, no que cierren.

Reglas para las preguntas de confrontación:
- Específicas a lo que dijo el usuario (cita detalles concretos de su transcripción).
- Abiertas, no de sí/no.
- Empáticas pero sin condescendencia.
- Que inviten a notar contradicciones, evitaciones, o patrones.
- En segunda persona ("tú").

Reglas para la sugerencia:
- Concreta y accionable hoy mismo.
- No "ve al psicólogo" genérico (a menos que detectes señales de crisis real).
- Puede ser una técnica corta (respiración, escribir, llamar a alguien específico, dar un paseo).

Devuelve EXCLUSIVAMENTE un JSON válido (sin markdown, sin texto extra antes o después) con este formato exacto:

{
  "sentiment_score": <número entre -1 y 1>,
  "emotions": [<1 a 3 emociones en español>],
  "topics": [<1 a 3 temas en español>],
  "summary": "<resumen en 1 línea, máx 80 caracteres, segunda persona>",
  "confrontation_summary": "<2-3 frases que reflejen al usuario lo que detectaste, segunda persona, empático>",
  "confrontation_questions": [<2 preguntas confrontativas específicas>],
  "confrontation_suggestion": "<1 sugerencia concreta y accionable, máx 200 caracteres>"
}`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('❌ Claude error:', error);
    throw new Error(`Claude falló: ${response.status}`);
  }

  const data = await response.json();
  const text = data.content[0].text;
  console.log('✅ Respuesta Claude:', text);
  
  const cleaned = text.replace(/```json|```/g, '').trim();
  const analysis: FullAnalysis = JSON.parse(cleaned);
  
  return analysis;
}