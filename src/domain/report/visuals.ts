/**
 * Lo que se mira más que lo que se lee (v0.5): un punto en un mapa, las palabras que más
 * aparecieron y algo que se repitió sin que se preguntara. Todo sale de las respuestas,
 * con reglas a la vista; no son medidas ni puntajes.
 */
import { FACETS, INTEREST_FACETS, type FacetKey } from "../methodology/dimensions";
import { interpret, resolveItem, topFacets, type Profile } from "../methodology/profile";
import type { Onboarding, ResponseRecord } from "../methodology/types";
import { wellbeingHint } from "../wellbeing";

/** Eje x: personas (-1) … cosas y sistemas (1). Eje y: resolver y ordenar (-1) … imaginar (1). Ubicación editorial. */
export const MAP_PLACES: Partial<Record<FacetKey, { x: number; y: number; name: string }>> = {
  "int.musica": { x: -0.32, y: 0.86, name: "Música" },
  "int.arte_diseno": { x: 0.28, y: 0.74, name: "Arte y diseño" },
  "int.humanidades": { x: -0.72, y: 0.62, name: "Historia y letras" },
  "int.videojuegos": { x: 0.72, y: 0.54, name: "Videojuegos" },
  "int.comunicacion": { x: -0.3, y: 0.44, name: "Comunicación" },
  "int.idiomas": { x: -0.76, y: 0.28, name: "Idiomas" },
  "int.ciencias_naturales": { x: 0.3, y: 0.34, name: "Naturaleza" },
  "int.tecnologia": { x: 0.7, y: 0.24, name: "Tecnología" },
  "int.deporte": { x: -0.3, y: 0.14, name: "Deporte" },
  "int.sociales": { x: -0.72, y: -0.14, name: "Sociedad" },
  "int.datos_ia": { x: 0.5, y: -0.22, name: "Datos e IA" },
  "int.turismo_gastronomia": { x: -0.3, y: -0.3, name: "Turismo y cocina" },
  "int.educacion": { x: -0.76, y: -0.48, name: "Enseñar" },
  "int.ciencias_exactas": { x: 0.74, y: -0.54, name: "Matemática" },
  "int.salud": { x: -0.24, y: -0.56, name: "Salud" },
  "int.leyes_politica": { x: -0.62, y: -0.82, name: "Leyes" },
  "int.ingenieria": { x: 0.6, y: -0.84, name: "Ingeniería" },
  "int.negocios": { x: 0.2, y: -0.68, name: "Negocios" },
};

export type InterestMap = { x: number; y: number; near: FacetKey[]; far?: FacetKey; emerging: FacetKey[] };

export function interestMap(p: Profile, onboarding: Onboarding): InterestMap | undefined {
  const seen = INTEREST_FACETS.map((k) => ({ k, w: Math.max(0, p.facets[k].score - 0.1) ** 2.5 })).filter((f) => f.w > 0);
  const total = seen.reduce((s, f) => s + f.w, 0);
  if (!total) return undefined;
  const mean = (axis: "x" | "y") => seen.reduce((s, f) => s + f.w * MAP_PLACES[f.k]![axis], 0) / total;
  const x = round(mean("x"));
  const y = round(mean("y"));
  const near = topFacets(p, "intereses", 3).map((f) => f.key);
  const dist = (k: FacetKey) => Math.hypot(MAP_PLACES[k]!.x - x, MAP_PLACES[k]!.y - y);
  // Lo más lejano solo entre lo que casi no apareció: el promedio puede quedar lejos de algo que sí gusta.
  const far = INTEREST_FACETS.filter((k) => p.facets[k].score < 0.15).sort((a, b) => dist(b) - dist(a))[0];
  const emerging = onboarding.areasConocidas.length ? near.filter((k) => !onboarding.areasConocidas.includes(k)) : [];
  return { x, y, near, far, emerging };
}

const round = (n: number) => Math.round(n * 100) / 100;

/* ── Palabras ── */

/** Una o dos palabras por faceta, para que se lean de un vistazo. */
const SHORT: Partial<Record<FacetKey, string>> = {
  ...(Object.fromEntries(Object.entries(MAP_PLACES).map(([k, v]) => [k, v!.name.toLowerCase()])) as Record<FacetKey, string>),
  "int.datos_ia": "datos", "mod.crear": "crear", "mod.analizar": "entender", "mod.ayudar": "acompañar", "mod.organizar": "ordenar",
  "mod.construir": "manos", "mod.persuadir": "convencer", "pref.equipo": "equipo",
  "hab.numerica": "números", "hab.verbal": "palabras", "hab.visual": "imágenes", "hab.interpersonal": "escuchar",
  "hab.digital": "pantallas", "mot.impacto": "ser útil", "mot.expresion": "expresar", "mot.estabilidad": "calma",
  "mot.desafio": "desafío", "mot.reconocimiento": "reconocimiento", "mot.autonomia": "libertad",
  "val.cuidado": "cuidar", "val.conocimiento": "saber", "val.equidad": "justicia", "val.innovacion": "inventar",
  "val.sustentabilidad": "ambiente", "vida.aire_libre": "aire libre", "vida.flexible": "a mi ritmo",
  "vida.publico": "gente", "vida.viajes": "moverse", "vida.rutina": "rutina",
};

const STOP = new Set(
  `a al algo alguien algun alguna algunas algunos ante antes aunque asi aca ahi ahora bien bueno cada casi como con contra cosa cosas creo cual cuando cuanto da dar de del desde despues dia dias donde dos el ella ellas ellos en entonces entre era eran eres es esa esas ese eso esos esta estaba estan estar estas este esto estos estoy fue fui gente gusta gustan gustaria ha hace hacen hacer haces haciendo hago hasta hay he hoy igual ir la las le les lo los mas me menos mi mis mientras mismo mucha muchas mucho muchos muy nada nadie ni ninguna ninguno no nos nosotros nunca o otra otras otro otros para parece pero poco poder podria por porque pues puede puedo que quien quiero se sea sean ser si siempre siento sin sobre solo son soy su sus tal tambien tan tanto te tener tengo tiene tienen todo toda todas todos trata tu tus un una unas uno unos va vamos van veces ver vez voy y ya yo onda tipo re capaz medio siendo hacia elegir elijo decidir decision ayuda estudiar trabajar carrera`.split(" "),
);
const plain = (w: string) => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export type CloudWord = { text: string; weight: number; own: boolean };

/**
 * Lo que más se repitió, de más a menos y sin las áreas (esas ya están en el mapa). Una palabra textual
 * entra solo si la escribió en dos respuestas o más: suelta y una sola vez no dice nada.
 * Nunca palabras de un texto que sugiere malestar.
 */
export function wordCloud(p: Profile, responses: ResponseRecord[]): CloudWord[] {
  const own = new Map<string, { text: string; n: number }>();
  for (const r of responses) {
    if (r.answer.kind !== "text" || wellbeingHint(r.answer.text)) continue;
    for (const w of new Set(r.answer.text.toLowerCase().match(/\p{L}{4,18}/gu) ?? [])) {
      const key = plain(w);
      if (STOP.has(key)) continue;
      const cur = own.get(key) ?? { text: w, n: 0 };
      cur.n += 1;
      own.set(key, cur);
    }
  }
  const mine = [...own.values()]
    .filter((w) => w.n >= 2)
    .sort((a, b) => b.n - a.n || b.text.length - a.text.length)
    .slice(0, 2)
    .map((w) => ({ text: w.text, weight: Math.min(1, 0.4 + (w.n - 1) * 0.2), own: true }));
  const taken = new Set(mine.map((w) => plain(w.text)));
  const found = Object.values(p.facets)
    .filter((f) => f.score > 0.25 && FACETS[f.key].dimension !== "intereses" && SHORT[f.key] && !taken.has(plain(SHORT[f.key]!)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 7 - mine.length)
    .map((f) => ({ text: SHORT[f.key]!, weight: round(Math.min(1, f.score)), own: false }));
  return [...found, ...mine].sort((a, b) => b.weight - a.weight);
}

/* ── Lo que se repitió ── */

export type Reading = { text: string; from: string[] };

const quote = (s: string) => `“${s.charAt(0).toLowerCase()}${s.slice(1)}”`;

/**
 * Algo que no es un tema (eso se nota solo) y que apareció en momentos distintos.
 * Sin IA no interpreta: muestra la repetición y deja la pregunta abierta.
 */
export function repeatedThread(p: Profile, responses: ResponseRecord[]): Reading | undefined {
  const label = new Map<string, string>();
  for (const r of responses) {
    const item = resolveItem(r);
    if (!item || r.answer.kind === "skip" || r.answer.kind === "text") continue;
    for (const x of interpret(item, r)) label.set(`${r.itemId}|${x.label}`, x.label);
  }
  const best = Object.values(p.facets)
    .filter((f) => FACETS[f.key].dimension !== "intereses" && FACETS[f.key].dimension !== "academicas" && !f.tension && f.score > 0.3)
    .map((f) => {
      const byItem = new Map<string, { label: string; delta: number }>();
      for (const e of f.evidence) {
        if (e.delta < 0.3 || !label.has(`${e.itemId}|${e.answerLabel}`)) continue;
        if ((byItem.get(e.itemId)?.delta ?? 0) < e.delta) byItem.set(e.itemId, { label: e.answerLabel, delta: e.delta });
      }
      return { f, items: [...byItem.values()].sort((a, b) => b.delta - a.delta) };
    })
    .filter((x) => x.items.length >= 3)
    .sort((a, b) => b.items.length - a.items.length || b.f.score - a.f.score)[0];
  if (!best) return undefined;
  const from = best.items.slice(0, 3).map((i) => i.label.replace(/ \(\d+ fichas?\)$/, ""));
  return {
    text: `No te lo preguntamos de frente, pero en ${best.items.length} momentos distintos apareció lo mismo: ${FACETS[best.f.key].label}. Estaba en ${from.slice(0, 2).map(quote).join(" y en ")}. ¿Te suena?`,
    from,
  };
}
