import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import { FACET_KEYS } from "@/domain/methodology/dimensions";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = `(?:gen-\\d+|${[...QUESTION_BANK.map((i) => i.id), ...FACET_KEYS].sort((a, b) => b.length - a.length).map(esc).join("|")})`;
const LOOSE = new RegExp(`\\s*[,;·]\\s*${CODE}(?=\\s*[)\\],;])`, "g");
const REFS = new RegExp(`\\s*[(\\[]\\s*${CODE}(?:\\s*(?:,|;|y|e)\\s*${CODE})*\\s*[)\\]]`, "g");

/** Verbos en -ar regulares: "explicas" → "explicás". */
const AR = `acercar acompañar adaptar ajustar alejar amar analizar anotar apoyar apreciar aprovechar aportar armar asegurar ayudar bailar buscar calmar cambiar cantar captar charlar chequear cocinar combinar compaginar completar concentrar conectar considerar controlar coordinar cuidar dedicar dejar desear desarmar desarrollar destacar dibujar disfrutar diseñar distribuir* editar enganchar enfocar enseñar entrenar escuchar esperar estudiar evitar explicar explorar expresar filmar formular ganar gastar grabar gustar hablar imaginar inclinar indicar integrar intentar interesar inventar investigar levantar llamar llegar llevar lograr manejar mencionar mezclar mirar mostrar* motivar necesitar notar observar ocupar organizar participar pasar plantear planear practicar preguntar preocupar preparar priorizar programar quedar reaccionar reflejar relacionar reparar respetar retomar sacar sumar terminar tocar tomar trabajar transformar tratar usar utilizar arreglar regular ordenar inspirar resaltar valorar viajar visualizar`
  .split(/\s+/).filter((v) => !v.endsWith("*")).map((v) => v.slice(0, -2));

/** Formas de "tú" que se le escapan a la IA → voseo. */
const VOSEO: Record<string, string> = {
  ...Object.fromEntries(AR.map((stem) => [`${stem}as`, `${stem}ás`])),
  tienes: "tenés", tenes: "tenés", puedes: "podés", podes: "podés", quieres: "querés", queres: "querés", sueles: "solés", sientes: "sentís",
  prefieres: "preferís", eres: "sos", haces: "hacés", dices: "decís", sabes: "sabés", crees: "creés", piensas: "pensás",
  encuentras: "encontrás", muestras: "mostrás", cuentas: "contás", sueñas: "soñás", juegas: "jugás", comienzas: "comenzás", empiezas: "empezás",
  pruebas: "probás", recuerdas: "recordás", detienes: "detenés", mantienes: "mantenés", obtienes: "obtenés", entiendes: "entendés", aprendes: "aprendés",
  resuelves: "resolvés", vuelves: "volvés", mueves: "movés", pones: "ponés", propones: "proponés", lees: "leés", escribes: "escribís",
  describes: "describís", descubres: "descubrís", compartes: "compartís", vives: "vivís", eliges: "elegís", sigues: "seguís", consigues: "conseguís",
  distribuyes: "distribuís", construyes: "construís", conviertes: "convertís", inviertes: "invertís", decides: "decidís", asumes: "asumís",
  veás: "veas", tiendes: "tendés", repartes: "repartís", vendes: "vendés", ofreces: "ofrecés", resistes: "resistís", reconoces: "reconocés", conoces: "conocés", actúas: "actuás", evalúas: "evaluás", tú: "vos", contigo: "con vos",
};
/** También son sustantivos ("las cuentas", "tus preguntas"): solo se tocan al empezar la frase o después de algo que pide verbo. */
const AMBIGUOUS = new Set(["armas", "charlas", "cocinas", "cuentas", "ganas", "llamas", "miras", "muestras", "notas", "pasas", "preguntas", "programas", "pruebas", "tomas", "ayudas", "sumas", "calmas"]);
const VERB_BEFORE = /(?:^|[.!?¿¡:;]\s*|(?<![\p{L}])(?:que|cuando|si|te|no|donde|dónde|cómo|mientras|siempre|vos)\s+)$/iu;
// "tú", "veás" y demás van con límites Unicode: \b corta en las tildes.
const TUTEO = new RegExp(`(?<![\\p{L}])(${Object.keys(VOSEO).join("|")})(?![\\p{L}])`, "giu");

/** Giros que suponen el género o que el modelo acentúa mal. El sentido no cambia. */
const PHRASES: [RegExp, string][] = [
  [/(?<![\p{L}])(te (?:fascin|encant|atrap|apasion|gust|interes|enganch|emocion|motiv))á(?![\p{L}])/giu, "$1a"],
  [/(?<![\p{L}])estás dispuest[oa](?:\/[oa]|\([oa]\))? a(?![\p{L}])/giu, "tenés ganas de"],
  [/(?<![\p{L}])estarías dispuest[oa](?:\/[oa]|\([oa]\))? a(?![\p{L}])/giu, "tendrías ganas de"],
  [/(?<![\p{L}])((?:te )?(?:sentís|sentirías|sentirte|sentirse|estás|estarías)(?: más| muy)?) cómod[oa](?:\/[oa]|\([oa]\))?(?![\p{L}])/giu, "$1 a gusto"],
  [/(?<![\p{L}])(?:estás|te sentís|te mostrás) (?:muy )?interesad[oa](?:\/[oa]|\([oa]\))? (?:en|por)(?![\p{L}])/giu, "te interesa"],
  [/(?<![\p{L}])(te sentís|te hace sentir|te sentirías)( más| muy)? satisfech[oa](?:\/[oa])?(?![\p{L}])/giu, "$1 bien"],
  [/(?<![\p{L}])(?:a )?vos (te|les?) (?=\p{L}+(?:a|an)(?![\p{L}]))/giu, "$1 "],
  [/(?<![\p{L}])sos (?:muy )?buen[oa](?:\/[oa])? (\p{L}+)ando(?![\p{L}])/giu, "se te da bien $1ar"],
  [/(?<![\p{L}])te sentís (?:muy )?(?:motivad|impulsad)[oa](?:\/[oa])? (?:al|a|por)(?![\p{L}])/giu, "te motiva"],
  [/(?<![\p{L}])te hace sentir viv[oa](?:\/[oa])?(?![\p{L}])/giu, "te da energía"],
  [/(?<![\p{L}])te excita(?![\p{L}])/giu, "te entusiasma"],
  [/(?<![\p{L}])te sentís (?:muy )?atraíd[oa](?:\/[oa]|\([oa]\))? (?:por|hacia)(?![\p{L}])/giu, "te atrae"],
];
const sameCase = (from: string, to: string) => (from[0] !== from[0].toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to);

/** Voseo y sin suponer género en los textos que lee la persona. Lo que va entre comillas son sus palabras: no se toca. */
export function toVoseo(text: string): string {
  return text.split(/(«[^»]*»|“[^”]*”|"[^"]*")/).map((part, i) => {
    if (i % 2) return part;
    let out = part.replace(TUTEO, (m, _w, at: number) => {
      const w = m.toLowerCase();
      if (AMBIGUOUS.has(w) && !(i === 0 || at > 0 ? VERB_BEFORE.test(part.slice(0, at)) : false)) return m;
      return sameCase(m, VOSEO[w]);
    });
    for (const [re, to] of PHRASES) out = out.replace(re, (...a: unknown[]) => sameCase(String(a[0]), to.replace(/\$(\d)/g, (_, n) => (typeof a[+n] === "string" ? String(a[+n]) : ""))));
    return out;
  }).join("");
}

/** Los campos *_id y *_ids son códigos del catálogo o del banco: si se corrigen ("practicas-…" → "practicás-…"), dejan de existir. */
export function deepVoseo<T>(value: T): T {
  if (typeof value === "string") return toVoseo(value) as T;
  if (Array.isArray(value)) return value.map(deepVoseo) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /_ids?$/.test(k) ? v : deepVoseo(v)])) as T;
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
