import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import { FACET_KEYS } from "@/domain/methodology/dimensions";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = `(?:gen-\\d+|${[...QUESTION_BANK.map((i) => i.id), ...FACET_KEYS].sort((a, b) => b.length - a.length).map(esc).join("|")})`;
const LOOSE = new RegExp(`\\s*[,;·]\\s*${CODE}(?=\\s*[)\\],;])`, "g");
const REFS = new RegExp(`\\s*[(\\[]\\s*${CODE}(?:\\s*(?:,|;|y|e)\\s*${CODE})*\\s*[)\\]]`, "g");

/** Formas de "tú" que se le escapan a la IA, sin ambigüedad con otra persona del verbo o con un sustantivo. */
const VOSEO: Record<string, string> = {
  tienes: "tenés", puedes: "podés", quieres: "querés", sueles: "solés", sientes: "sentís", prefieres: "preferís",
  eres: "sos", haces: "hacés", dices: "decís", sabes: "sabés", crees: "creés", piensas: "pensás", disfrutas: "disfrutás",
  buscas: "buscás", imaginas: "imaginás", encuentras: "encontrás", logras: "lográs", organizas: "organizás", armas: "armás",
  tú: "vos", contigo: "con vos",
};
const TUTEO = new RegExp(`(?<![\\p{L}])(${Object.keys(VOSEO).join("|")})(?![\\p{L}])`, "giu");
// "las armas" es un sustantivo: con artículo o preposición delante no se toca.
const NOUN = /(?:^|[^\p{L}])(las|unas|de|sus|tus|con|en)\s+$/iu;

/** Pasa a voseo los textos que lee la persona. Lo que va entre comillas son sus palabras: no se toca. */
export function toVoseo(text: string): string {
  return text.split(/(«[^»]*»|“[^”]*”|"[^"]*")/).map((part, i) => i % 2 ? part : part.replace(TUTEO, (m, _w, at: number) => {
    if (m.toLowerCase() === "armas" && NOUN.test(part.slice(0, at))) return m;
    const v = VOSEO[m.toLowerCase()];
    return m[0] === m[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
  })).join("");
}

export function deepVoseo<T>(value: T): T {
  if (typeof value === "string") return toVoseo(value) as T;
  if (Array.isArray(value)) return value.map(deepVoseo) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepVoseo(v)])) as T;
  return value;
}

/** Corta en el final de oración más cercano por debajo del máximo de palabras (siempre deja al menos la primera). */
export function capWords(text: string, max: number): string {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?…]+(?:[.!?…]+["”»)]*|$)/g) ?? [];
  let out = "";
  for (const s of sentences) {
    if (out && (out + s).trim().split(" ").length > max) break;
    out += s;
  }
  return out.trim();
}

/**
 * La IA a veces cita entre paréntesis el código interno de una respuesta ("(op-relato)").
 * Se quita de todos los textos; los campos que son solo un código quedan intactos.
 */
export function stripRefs<T>(value: T): T {
  if (typeof value === "string") {
    // Algunos modelos escriben el código con guion no separable (‑): se normaliza antes de buscar.
    return value.replace(/[\u2010\u2011]/g, "-").replace(REFS, "").replace(LOOSE, "") as T;
  }
  if (Array.isArray(value)) return value.map(stripRefs) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stripRefs(v)])) as T;
  }
  return value;
}
