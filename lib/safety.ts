export type CrisisAssessment = {
  isCrisis: boolean;
  matchedTerms: string[];
};

const CRISIS_PATTERNS = [
  "suicid",
  "matarme",
  "quitarme la vida",
  "no quiero vivir",
  "ya no quiero vivir",
  "hacerme dano",
  "hacerme daño",
  "autolesion",
  "cortarme",
  "lastimarme",
  "morirme",
  "desaparecer",
  "no puedo mas",
  "no puedo más",
  "end my life",
  "kill myself",
  "hurt myself",
  "self harm",
  "i want to die",
];

export function assessTranscriptForCrisis(
  transcript?: string | null,
): CrisisAssessment {
  if (!transcript) return { isCrisis: false, matchedTerms: [] };

  const normalized = normalizeText(transcript);
  const matchedTerms = CRISIS_PATTERNS.filter((term) =>
    normalized.includes(normalizeText(term)),
  );

  return {
    isCrisis: matchedTerms.length > 0,
    matchedTerms,
  };
}

export function isVeryLowSentiment(score?: number | null) {
  return typeof score === "number" && score <= -0.75;
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
