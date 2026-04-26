const OPENAI_KEY = process.env.EXPO_PUBLIC_OPENAI_KEY!;
const ANTHROPIC_KEY = process.env.EXPO_PUBLIC_ANTHROPIC_KEY!;

export async function transcribeAudio(audioUri: string): Promise<string> {
  console.log("Transcribiendo audio...");

  const formData = new FormData();
  formData.append("file", {
    uri: audioUri,
    type: "audio/m4a",
    name: "audio.m4a",
  } as any);
  formData.append("model", "whisper-1");
  formData.append("language", "es");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Whisper error:", error);
    throw new Error(`Whisper fallo: ${response.status}`);
  }

  const data = await response.json();
  console.log("Transcripcion completada");
  return data.text;
}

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
  console.log("Generando analisis y autoconfrontacion...");

  const prompt = `Eres un asistente de salud mental especializado en autoconfrontacion terapeutica (basado en metodos de Hubert Hermans y Yves Clot). Un usuario grabo esta nota de voz como diario emocional.

Transcripcion:
"""
${transcript}
"""

Tu tarea es analizar el audio Y generar una autoconfrontacion util. La autoconfrontacion NO es juicio ni regano: es ayudar al usuario a verse desde fuera, notar patrones que no nota desde dentro, y hacer preguntas que abran reflexion, no que cierren.

Reglas para las preguntas de confrontacion:
- Especificas a lo que dijo el usuario (cita detalles concretos de su transcripcion).
- Abiertas, no de si/no.
- Empaticas pero sin condescendencia.
- Que inviten a notar contradicciones, evitaciones, o patrones.
- En segunda persona ("tu").

Reglas para la sugerencia:
- Concreta y accionable hoy mismo.
- No "ve al psicologo" generico (a menos que detectes senales de crisis real).
- Puede ser una tecnica corta (respiracion, escribir, llamar a alguien especifico, dar un paseo).

Devuelve EXCLUSIVAMENTE un JSON valido (sin markdown, sin texto extra antes o despues) con este formato exacto:

{
  "sentiment_score": <numero entre -1 y 1>,
  "emotions": [<1 a 3 emociones en espanol>],
  "topics": [<1 a 3 temas en espanol>],
  "summary": "<resumen en 1 linea, max 80 caracteres, segunda persona>",
  "confrontation_summary": "<2-3 frases que reflejen al usuario lo que detectaste, segunda persona, empatico>",
  "confrontation_questions": [<2 preguntas confrontativas especificas>],
  "confrontation_suggestion": "<1 sugerencia concreta y accionable, max 200 caracteres>"
}`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Claude error:", error);
    throw new Error(`Claude fallo: ${response.status}`);
  }

  const data = await response.json();
  const text = data.content[0].text;
  console.log("Analisis completado");

  const cleaned = text.replace(/```json|```/g, "").trim();
  const analysis: FullAnalysis = JSON.parse(cleaned);

  return analysis;
}
