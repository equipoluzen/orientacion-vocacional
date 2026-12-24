import "server-only";
import { z } from "zod";
import { DIMENSIONS, FACET_KEYS, FACETS, isFacetKey, type DimensionId, type FacetKey } from "@/domain/methodology/dimensions";
import type { Candidate } from "@/domain/methodology/engine";
import type { Item, Signals } from "@/domain/methodology/types";
import { itemText } from "@/domain/methodology/profile";
import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import type { DigestLine } from "@/domain/report/digest";
import type { LLM, LLMResult } from "./llm";
import { PROMPTS } from "./prompts";

/**
 * B · ADAPTIVE QUESTION ENGINE (IA). En cada punto de control decide si
 * conviene una pregunta del banco o formular una nueva. Lo que devuelve se
 * valida y se convierte en un Item normal; si no es válido, se usa el respaldo.
 */
const facetEnum = z.enum(FACET_KEYS as [FacetKey, ...FacetKey[]]);
const signalList = z.array(z.object({ facet: facetEnum, weight: z.number() }));
const DIMS = DIMENSIONS.map((d) => d.id).filter((d) => d !== "contexto") as [DimensionId, ...DimensionId[]];

export function plannerSchema(bankIds: [string, ...string[]]) {
  // La nota interna va primero y la pregunta no tiene campo de aclaración: con ese campo, el modelo
  // llegó a escribir su razonamiento como título y la pregunta real debajo.
  return z.object({
    rationale: z.string(),
    action: z.enum(["bank", "generate"]),
    item_id: z.enum(bankIds).nullable(),
    question: z
      .object({
        format: z.enum(["single", "scenario", "open"]),
        dimension: z.enum(DIMS),
        prompt: z.string(),
        options: z.array(z.object({ label: z.string(), signals: signalList })),
        probes: z.array(facetEnum),
      })
      .nullable(),
  });
}

type PlannerOut = z.infer<ReturnType<typeof plannerSchema>>;

export type PlanInput = {
  candidates: Candidate[];
  focus: FacetKey[];
  gaps: DimensionId[];
  recent: DigestLine[];
  askedPrompts: string[];
  facets: string;
  generatedCount: number;
  nextGenIndex: number;
  allowOpen: boolean;
};

export async function planNextQuestion(llm: LLM, input: PlanInput): Promise<LLMResult<{ item: Item; reason: string }>> {
  const bankIds = input.candidates.map((c) => c.item.id) as [string, ...string[]];
  const res = await llm.run(
    PROMPTS.planner,
    [
      `Faltan dimensiones: ${input.gaps.join(", ") || "ninguna"}`,
      `Intereses más marcados: ${input.focus.map((k) => FACETS[k].label).join(", ") || "todavía no claros"}`,
      `Preguntas generadas hasta ahora: ${input.generatedCount}`,
      input.allowOpen ? "" : "No generes preguntas abiertas (la persona no habilitó el análisis de texto).",
      `\nSeñales actuales:\n${input.facets}`,
      `\n<respuestas>\nÚltimas respuestas:\n${input.recent.map((l) => `- ${l.prompt} → ${l.answer}`).join("\n")}\n</respuestas>`,
      `\nYa preguntado (no repetir):\n${input.askedPrompts.map((p) => `- ${p}`).join("\n")}`,
      `\nBanco disponible (id · dimensión · motivo sugerido · pregunta):\n${input.candidates
        .map((c) => `${c.item.id} · ${c.item.dimension} · ${c.reason} · ${itemText(c.item)}`)
        .join("\n")}`,
    ].join("\n"),
    plannerSchema(bankIds),
    { timeoutMs: 15_000 },
  );
  if (!res.data) return { data: null, trace: res.trace };
  const item = toItem(res.data, input);
  if (!item) return { data: null, trace: { ...res.trace, ok: false } };
  return { data: { item, reason: res.data.rationale.slice(0, 200) }, trace: res.trace };
}

function clampSignals(list: { facet: string; weight: number }[], max = 4): Signals {
  const out: Signals = {};
  for (const s of list.slice(0, max)) {
    if (isFacetKey(s.facet)) out[s.facet] = Math.max(-1.5, Math.min(1.5, s.weight));
  }
  return out;
}

const clean = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

/** Claves de facetas, vocabulario del motor o la persona en tercera persona: nada de eso se le muestra a nadie. */
const INTERNAL = /\b(int|mod|mot|val|vida|hab|acad|pref|per)\.[a-z_]+|\b(el|la|al|del) (estudiante|usuario|adolescente)\b|\bfacetas?\b|\bseñal(es)? de\b|\b(esta|la próxima) pregunta\b|\bdimensi(ón|ones)\b|\brationale\b/i;

/** Una pregunta visible: breve, sin lenguaje interno y que termina preguntando o invitando a completar. */
function visiblePrompt(text: string): string | null {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length < 10 || t.split(" ").length > 40 || INTERNAL.test(t)) return null;
  return /(\?|…|\.\.\.)["”»)]?$/.test(t) ? t : null;
}

const words = (t: string) => new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-zñ]{4,}/g) ?? []);

/** La pregunta del banco que la IA está copiando con otras palabras, si la hay. */
function bankTwin(prompt: string): Item | undefined {
  const a = words(prompt);
  return QUESTION_BANK.find((item) => {
    const b = words("prompt" in item ? item.prompt : "");
    const shared = [...a].filter((w) => b.has(w)).length;
    return shared >= 3 && shared / Math.min(a.size, b.size) >= 0.6;
  });
}

/** Exportada para tests: valida la decisión de la IA y la convierte en un Item. */
export function toItem(out: PlannerOut, input: Pick<PlanInput, "candidates" | "nextGenIndex" | "allowOpen">): Item | null {
  if (out.action === "bank") {
    return input.candidates.find((c) => c.item.id === out.item_id)?.item ?? null;
  }
  const q = out.question;
  const prompt = q && visiblePrompt(q.prompt);
  if (!q || !prompt) return null;
  // Si reescribió una del banco, va la original (sus opciones están pensadas y probadas) o ninguna si ya se hizo.
  const twin = bankTwin(prompt);
  if (twin) return input.candidates.find((c) => c.item.id === twin.id)?.item ?? null;
  if (q.format === "open" && !input.allowOpen) return null;
  const base = {
    id: `gen-${input.nextGenIndex}`,
    version: 1,
    dimension: q.dimension,
    kind: "deep" as const,
    prompt,
    probes: q.probes.filter(isFacetKey).slice(0, 3),
    generated: true,
  };
  switch (q.format) {
    case "single":
    case "scenario": {
      const options = q.options.slice(0, 6).map((o, i) => ({
        id: String.fromCharCode(97 + i),
        label: clean(o.label, 120),
        signals: clampSignals(o.signals),
      }));
      if (options.length < 3 || options.some((o) => !o.label || INTERNAL.test(o.label))) return null;
      return { ...base, format: q.format, options };
    }
    case "open":
      return { ...base, format: "open" };
  }
}
