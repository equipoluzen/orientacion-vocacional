/**
 * Informe base (sin IA). Es el respaldo cuando la IA no está disponible y la
 * estructura sobre la que la IA trabaja cuando sí lo está.
 */
import { CATALOG_VERSION } from "../catalog/catalog";
import { DIMENSIONS, FACETS, METHODOLOGY_VERSION } from "../methodology/dimensions";
import { emergingInterests } from "../methodology/engine";
import { buildProfile, resolveItem, topFacets, type Profile } from "../methodology/profile";
import type { Onboarding, ResponseRecord } from "../methodology/types";
import { deterministicRecommendations } from "../matching/match";
import type { ExploratoryProfile, Report } from "./types";

const CONTEXT_LABELS: Record<string, Record<string, string>> = {
  zona: { caba: "CABA", gba_norte: "GBA Norte", gba_oeste: "GBA Oeste", gba_sur: "GBA Sur", otra: "Otra zona" },
  gestion: { publica: "Preferís una institución pública", privada: "Preferís una institución privada", indistinto: "Pública o privada, te da igual", no_se: "Todavía no sabés si pública o privada" },
  trabajo: { si: "Pensás trabajar mientras estudiás", quizas: "Quizás trabajes mientras estudiás", no: "No pensás trabajar mientras estudiás" },
  modalidad: { presencial: "Preferís modalidad presencial", virtual: "Preferís modalidad virtual", mixta: "Preferís modalidad mixta", indistinto: "La modalidad te da igual" },
};

export function contextLabels(p: Profile): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.context)) {
    const label = CONTEXT_LABELS[k]?.[v as string];
    if (label) out[k] = label;
  }
  return out;
}

export function highlightsOf(p: Profile) {
  return DIMENSIONS.filter((d) => d.id !== "contexto")
    .map((d) => ({ dimension: d.id, label: d.short, items: topFacets(p, d.id, 3).map((f) => FACETS[f.key].label) }))
    .filter((h) => h.items.length > 0);
}

/** Une dos frases que ya pueden contener "y" sin que se lea "x y y". */
function pair(xs: string[], prep = "") {
  return xs.length === 2 ? `${xs[0]}, y también ${prep}${xs[1]}` : xs.join("");
}

export function deterministicProfile(p: Profile, onboarding: Onboarding): ExploratoryProfile {
  const interests = topFacets(p, "intereses", 5);
  const modes = topFacets(p, "personalidad", 2).map((f) => FACETS[f.key].label);
  const mot = topFacets(p, "motivaciones", 1).map((f) => FACETS[f.key].label);
  const parts: string[] = [];
  if (interests.length) parts.push(`Te atraen temas de ${pair(interests.slice(0, 2).map((f) => FACETS[f.key].label), "de ")}.`);
  if (modes.length) parts.push(`Disfrutás ${pair(modes)}.`);
  if (mot.length) parts.push(`Y te mueve ${mot[0]}.`);
  return {
    summary: parts.join(" ") || "Contaste poco todavía, y está bien: esto es un primer mapa para empezar a mirar.",
    primary: interests.slice(0, 2).map((f) => ({ label: FACETS[f.key].label, detail: "" })),
    secondary: interests.slice(2).map((f) => ({ label: FACETS[f.key].label, detail: "" })),
    combinations: [],
    hobbies: [],
    tensions: p.tensions.map((k) => ({
      label: FACETS[k].label,
      detail: "Respondiste en direcciones distintas. Puede depender del contexto.",
    })),
    unexplored: [
      ...emergingInterests(p, onboarding).map((k) => `Apareció sin que lo marcaras: ${FACETS[k].label}`),
      ...DIMENSIONS.filter((d) => p.coverage[d.id].ratio < 1).map((d) => `Quedó menos información sobre: ${d.label.toLowerCase()}`),
    ],
  };
}

/**
 * Sus propias palabras (v0.3): hasta 3 respuestas escritas, textuales. Lo singular de cada
 * persona aparece en el informe sin pasar por una interpretación.
 */
export function echoesOf(responses: ResponseRecord[]): { prompt: string; text: string }[] {
  const out: { prompt: string; text: string }[] = [];
  for (const r of responses) {
    if (r.answer.kind !== "text" || r.answer.text.trim().length < 12) continue;
    const item = resolveItem(r);
    if (!item) continue;
    const prompt = item.format === "open" && item.stem ? item.stem : item.prompt;
    const text = r.answer.text.trim();
    out.push({ prompt: prompt.slice(0, 300), text: text.length > 280 ? `${text.slice(0, 277).trimEnd()}…` : text });
    if (out.length === 3) break;
  }
  return out;
}

/** Preguntas para llevarse, sin IA: salen de lo que más apareció y de sus tensiones. */
export function questionsOf(p: Profile): string[] {
  const interests = topFacets(p, "intereses", 2).map((f) => FACETS[f.key].label.toLowerCase());
  const q: string[] = [];
  if (interests[0]) q.push(`¿Qué es lo que más te atrae de ${interests[0]}: el tema, lo que se hace o con quién se hace?`);
  if (interests.length === 2) q.push(`¿Te imaginás algo que junte ${interests[0]} con ${interests[1]}? ¿Cómo sería?`);
  if (p.tensions[0]) q.push(`Respondiste distinto sobre ${FACETS[p.tensions[0]].label.toLowerCase()} según la situación. ¿De qué depende para vos?`);
  q.push("¿Qué te gustaría seguir aprendiendo aunque nadie te lo pida?");
  return q.slice(0, 4);
}

export function buildReport(responses: ResponseRecord[], onboarding: Onboarding): Report {
  const profile = buildProfile(responses, onboarding);
  const { principal, discovery } = deterministicRecommendations(profile, responses, onboarding);
  return {
    methodologyVersion: METHODOLOGY_VERSION,
    catalogVersion: CATALOG_VERSION,
    generatedAt: new Date().toISOString(),
    answeredCount: profile.answeredCount,
    engine: { mode: "reglas", trace: [] },
    profile: deterministicProfile(profile, onboarding),
    highlights: highlightsOf(profile),
    context: contextLabels(profile),
    principal,
    discovery,
    echoes: echoesOf(responses),
    questions: questionsOf(profile),
  };
}
