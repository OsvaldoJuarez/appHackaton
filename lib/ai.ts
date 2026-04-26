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

export type UnderlyingEmotionAnalysis = {
  core_emotion: string;
  unmet_need: string;
  pattern: string;
  reflection: string;
  suggestions: string[];
};

export async function analyzeAndConfront(transcript: string): Promise<FullAnalysis> {
  console.log("Generando analisis y acompanamiento...");

  const prompt = `Eres un asistente de acompanamiento emocional para una app de diario por voz. Tu tono es calido, cuidadoso, directo y no clinico. Un usuario grabo esta nota de voz como diario emocional.

Transcripcion:
"""
${transcript}
"""

Tu tarea es analizar el audio Y generar un reflejo util. El reflejo NO es juicio, diagnostico ni regano: primero valida lo que la persona vive, despues ayuda a verse desde fuera, notar patrones, y hacer preguntas que abran reflexion sin empujar demasiado.

Reglas de seguridad:
- Si detectas riesgo suicida, autolesion, violencia, abuso, panico intenso o peligro inmediato, evita confrontar. Prioriza contencion breve, seguridad inmediata y sugerir contactar a una persona de confianza o una linea de crisis.
- No digas que eres terapeuta ni que puedes reemplazar ayuda profesional.
- No minimices: evita "todo estara bien" si no esta sustentado.
- No des instrucciones peligrosas ni detalles sobre autolesion.

Reglas para las preguntas:
- Especificas a lo que dijo el usuario (cita detalles concretos de su transcripcion).
- Abiertas, no de si/no.
- Empaticas pero sin condescendencia.
- Que inviten a notar necesidades, contradicciones, evitaciones, o patrones.
- En segunda persona ("tu").
- Si el audio suena fragil o en crisis, haz preguntas mas suaves y orientadas a seguridad.

Reglas para la sugerencia:
- Concreta y accionable hoy mismo.
- No "ve al psicologo" generico (a menos que detectes senales de crisis real).
- Puede ser una tecnica corta (respiracion, escribir, llamar a alguien especifico, dar un paseo).
- Si hay crisis, la sugerencia debe priorizar no estar a solas, llamar a emergencias/linea de crisis, o contactar a alguien cercano.

Devuelve EXCLUSIVAMENTE un JSON valido (sin markdown, sin texto extra antes o despues) con este formato exacto:

{
  "sentiment_score": <numero entre -1 y 1>,
  "emotions": [<1 a 3 emociones en espanol>],
  "topics": [<1 a 3 temas en espanol>],
  "summary": "<resumen en 1 linea, max 80 caracteres, segunda persona>",
  "confrontation_summary": "<2-3 frases que reflejen al usuario lo que detectaste, segunda persona, empatico y cuidadoso>",
  "confrontation_questions": [<2 preguntas especificas y cuidadosas>],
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

export async function analyzeUnderlyingEmotion(answers: {
  whatHappened: string;
  whatHurt: string;
  unmetNeed: string;
}): Promise<UnderlyingEmotionAnalysis> {
  console.log("Analizando emocion debajo...");

  const prompt = `Eres un acompanante emocional cuidadoso. Una persona respondio tres preguntas para entender que hay debajo de una emocion repetida.

Respuestas:
1. Que fue lo que paso exactamente?
${answers.whatHappened}

2. Que fue lo que mas le dolio de eso?
${answers.whatHurt}

3. Que necesitaba en ese momento que no recibio?
${answers.unmetNeed}

Tu tarea:
- Ayudarle a evaluar por que aparecio esa emocion.
- Nombrar una emocion central probable sin diagnosticar.
- Nombrar una necesidad no atendida.
- Reflejar un patron posible con cuidado, sin acusar.
- Dar consejos concretos para mejorar algo pequeno y realista.

Reglas:
- Tono calido, directo y respetuoso.
- No uses lenguaje clinico pesado.
- No culpes a la persona.
- No digas que todo se arreglara.
- Si detectas riesgo de autolesion o peligro, prioriza pedir ayuda humana inmediata.

Devuelve EXCLUSIVAMENTE JSON valido con este formato:
{
  "core_emotion": "<emocion central probable en 1-3 palabras>",
  "unmet_need": "<necesidad no recibida en 1 frase>",
  "pattern": "<patron posible en 1 frase>",
  "reflection": "<retroalimentacion cuidadosa de 3-5 frases en segunda persona>",
  "suggestions": [<3 consejos concretos, accionables y breves>]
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
      max_tokens: 900,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("Claude underlying error:", error);
    throw new Error(`Claude fallo: ${response.status}`);
  }

  const data = await response.json();
  const text = data.content[0].text;
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}
