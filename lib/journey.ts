export type JourneyAreaId =
  | "emociones"
  | "vinculos"
  | "mente-creencias"
  | "cuerpo-presente"
  | "expresion";

export type JourneyQuestion = {
  id: string;
  prompt: string;
  hint: string;
};

export type JourneyArea = {
  id: JourneyAreaId;
  title: string;
  subtitle: string;
  questions: JourneyQuestion[];
};

export const journeyAreas: JourneyArea[] = [
  {
    id: "emociones",
    title: "Emociones",
    subtitle: "Quien soy cuando siento?",
    questions: [
      {
        id: "emociones-1",
        prompt: "¿Que emocion ha estado mas presente en ti ultimamente?",
        hint: "Escribe aqui lo que quieras agregar...",
      },
      {
        id: "emociones-2",
        prompt: "¿Que emocion sueles esconder aunque este ahi?",
        hint: "Piensa en una situacion reciente.",
      },
      {
        id: "emociones-3",
        prompt: "¿Que necesita esa emocion de ti hoy?",
        hint: "Puede ser descanso, accion, compania o claridad.",
      },
    ],
  },
  {
    id: "vinculos",
    title: "Vinculos",
    subtitle: "¿Como me relaciono?",
    questions: [
      {
        id: "vinculos-1",
        prompt: "¿Con quien te sientes mas autentico hoy?",
        hint: "Escribe aqui lo que quieras agregar...",
      },
      {
        id: "vinculos-2",
        prompt: "¿Que limite necesitas cuidar mejor?",
        hint: "Puede ser tiempo, energia o una conversacion.",
      },
      {
        id: "vinculos-3",
        prompt: "¿Que patron se repite en tus relaciones?",
        hint: "Observa si evitas, complaces, callas o exiges.",
      },
    ],
  },
  {
    id: "mente-creencias",
    title: "Mente y Creencias",
    subtitle: "Que historias me cuento?",
    questions: [
      {
        id: "mente-creencias-1",
        prompt: "¿Que idea sobre ti has dado por cierta?",
        hint: "Escribe aqui lo que quieras agregar...",
      },
      {
        id: "mente-creencias-2",
        prompt: "¿Que evidencia contradice esa creencia?",
        hint: "Busca un momento real donde actuaste distinto.",
      },
      {
        id: "mente-creencias-3",
        prompt: "¿Que pensamiento seria mas justo contigo?",
        hint: "No tiene que ser perfecto, solo mas amable y real.",
      },
    ],
  },
  {
    id: "cuerpo-presente",
    title: "Cuerpo y Presente",
    subtitle: "¿Que me dice mi cuerpo?",
    questions: [
      {
        id: "cuerpo-presente-1",
        prompt: "¿Que senal te esta dando tu cuerpo estos dias?",
        hint: "Escribe aqui lo que quieras agregar...",
      },
      {
        id: "cuerpo-presente-2",
        prompt: "¿En que momento del dia te sientes mas presente?",
        hint: "Describe donde estas y que lo hace posible.",
      },
      {
        id: "cuerpo-presente-3",
        prompt: "¿Que cuidado pequeno podrias darte hoy?",
        hint: "Elige algo realista para las proximas horas.",
      },
    ],
  },
  {
    id: "expresion",
    title: "Expresion",
    subtitle: "¿Que necesito decir?",
    questions: [
      {
        id: "expresion-1",
        prompt: "¿Que parte de ti quiere expresarse mas?",
        hint: "Escribe aqui lo que quieras agregar...",
      },
      {
        id: "expresion-2",
        prompt: "¿Que te detiene antes de decir lo que piensas?",
        hint: "Observa si aparece miedo, juicio o duda.",
      },
      {
        id: "expresion-3",
        prompt: "¿Como podrias expresarlo de forma segura esta semana?",
        hint: "Piensa en una accion concreta y pequena.",
      },
    ],
  },
];
