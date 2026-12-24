import type { DimensionId, FacetKey } from "./dimensions";

/** Peso de evidencia: -2 (fuerte en contra) … +2 (fuerte a favor). */
export type Signals = Partial<Record<FacetKey, number>>;

export type ItemFormat =
  | "single" // opción múltiple, una respuesta
  | "multi" // opción múltiple, varias respuestas
  | "scenario" // situación concreta, una respuesta
  | "swipe" // juego: cartas que enganchan o se dejan pasar, de a una
  | "duel" // juego: rondas rápidas de "esto o aquello"
  | "place" // juego: tocar un lugar de una escena dibujada
  | "tokens" // juego: repartir fichas
  | "likert" // histórico (hasta v0.4): ya no se pregunta, solo se interpreta
  | "open" // respuesta abierta (analizada por IA)
  | "context"; // datos de contexto (no puntúan afinidad)

export type Option = { id: string; label: string; signals?: Signals; context?: ContextPatch };

export type ContextPatch = Partial<Context>;

export type Context = {
  zona: "caba" | "gba_norte" | "gba_oeste" | "gba_sur" | "otra";
  gestion: "publica" | "privada" | "indistinto" | "no_se";
  trabajo: "si" | "quizas" | "no";
  modalidad: "presencial" | "virtual" | "mixta" | "indistinto";
};

/** Condición para que un ítem esté disponible (adaptatividad). */
export type Requirement =
  | { facetAtLeast: [FacetKey, number] } // puntaje normalizado (-1..1)
  | { anyFacetAtLeast: [FacetKey[], number] };

export type ItemKind =
  | "opening" // secuencia inicial amplia
  | "core" // cobertura de dimensiones
  | "deep" // profundiza en un área ya detectada
  | "probe"; // aclara tensiones / contradicciones

type BaseItem = {
  id: string;
  version: number;
  dimension: DimensionId;
  kind: ItemKind;
  prompt: string;
  helper?: string;
  /** Facetas que este ítem ayuda a aclarar (para profundizar o resolver tensiones). */
  probes?: FacetKey[];
  /** Nombra estudios o trabajo: se deja para cuando la persona ya habló bastante. */
  late?: boolean;
  requires?: Requirement;
  /** Si es un ítem generado por IA, no pertenece al banco versionado. */
  generated?: boolean;
};

export type ChoiceItem = BaseItem & {
  format: "single" | "scenario" | "context";
  options: Option[];
};
export type MultiItem = BaseItem & { format: "multi"; options: Option[]; max: number };
export type LikertItem = BaseItem & { format: "likert"; signals: Signals };
/** Cartas de a una. Lo que se deja pasar suma apenas en contra (ver PASS_WEIGHT). */
export type SwipeItem = BaseItem & { format: "swipe"; options: Option[]; left: string; right: string };
/** Rondas de a dos: options[0] contra options[1], options[2] contra options[3]… */
export type DuelItem = BaseItem & { format: "duel"; options: Option[] };
export type Icon =
  | "olla" | "nota" | "joystick" | "libro" | "destornillador" | "charla" | "arbol" | "puerta"
  | "faro" | "brote" | "martillo" | "fuego" | "barco" | "cruz" | "ronda" | "radio";
export type PlaceOption = Option & { name: string; icon: Icon; area: number[] };
export type PlaceItem = BaseItem & { format: "place"; scene: "casa" | "isla"; options: PlaceOption[] };
export type TokensItem = BaseItem & { format: "tokens"; options: Option[]; total: number };
/**
 * Abierta. Con `stem`, es una frase para completar ("Me enoja mucho cuando…"):
 * se siente menos como una pregunta de test y deja hablar a la persona.
 */
export type OpenItem = BaseItem & { format: "open"; placeholder?: string; stem?: string };

export type Item = ChoiceItem | MultiItem | SwipeItem | DuelItem | PlaceItem | TokensItem | LikertItem | OpenItem;

/** Respuesta tal como la guarda el cliente. */
export type Answer =
  | { kind: "choice"; optionIds: string[] }
  | { kind: "tokens"; alloc: Record<string, number> } // fichas por opción
  | { kind: "scale"; value: number } // likert 1..5 (histórico)
  | { kind: "text"; text: string }
  | { kind: "skip" };

export type ResponseRecord = {
  itemId: string;
  itemVersion: number;
  answer: Answer;
  /** Señales extraídas por IA de una respuesta abierta (validadas en servidor). */
  derived?: { signals: Signals; themes: string[]; wellbeing?: boolean };
  /** Ítems generados por IA viajan con su definición para poder interpretarse luego. */
  generatedItem?: Item;
};

export type Onboarding = {
  edad: "15" | "16" | "17" | "18" | "otra";
  anio: "3" | "4" | "5" | "6" | "egresado" | "otro";
  zona: Context["zona"];
  areasConocidas: FacetKey[]; // áreas que ya tiene en mente (opcional)
  aceptaIA: boolean; // consentimiento para que la IA analice las respuestas y arme las recomendaciones
};
