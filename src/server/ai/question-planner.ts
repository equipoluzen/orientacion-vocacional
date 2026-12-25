import "server-only";
import { z } from "zod";
import { FACETS, type DimensionId, type FacetKey } from "@/domain/methodology/dimensions";
import type { Candidate } from "@/domain/methodology/engine";
import type { Item } from "@/domain/methodology/types";
import { itemText } from "@/domain/methodology/profile";
import type { DigestLine } from "@/domain/report/digest";
import type { LLM, LLMResult } from "./llm";
import { PROMPTS } from "./prompts";

/**
 * B · ADAPTIVE QUESTION ENGINE (IA). En cada punto de control elige cuál de las
 * preguntas del banco conviene ahora. No escribe preguntas (D41): el esquema solo
 * admite ids de las candidatas, y si la respuesta no es válida se usa el respaldo.
 */
export function plannerSchema(bankIds: [string, ...string[]]) {
  return z.object({ rationale: z.string(), item_id: z.enum(bankIds) });
}

export type PlanInput = {
  candidates: Candidate[];
  focus: FacetKey[];
  gaps: DimensionId[];
  recent: DigestLine[];
  askedPrompts: string[];
  facets: string;
};

export async function planNextQuestion(llm: LLM, input: PlanInput): Promise<LLMResult<{ item: Item; reason: string }>> {
  const bankIds = input.candidates.map((c) => c.item.id) as [string, ...string[]];
  const res = await llm.run(
    PROMPTS.planner,
    [
      `Faltan dimensiones: ${input.gaps.join(", ") || "ninguna"}`,
      `Intereses más marcados: ${input.focus.map((k) => FACETS[k].label).join(", ") || "todavía no claros"}`,
      `\nSeñales actuales:\n${input.facets}`,
      `\n<respuestas>\nÚltimas respuestas:\n${input.recent.map((l) => `- ${l.prompt} → ${l.answer}`).join("\n")}\n</respuestas>`,
      `\nYa preguntado:\n${input.askedPrompts.map((p) => `- ${p}`).join("\n")}`,
      `\nPreguntas disponibles, de más a menos sugerida (id · dimensión · formato · motivo sugerido · pregunta):\n${input.candidates
        .map((c) => `${c.item.id} · ${c.item.dimension} · ${c.item.format} · ${c.reason} · ${itemText(c.item)}`)
        .join("\n")}`,
    ].join("\n"),
    plannerSchema(bankIds),
    { timeoutMs: 15_000 },
  );
  const picked = res.data && input.candidates.find((c) => c.item.id === res.data!.item_id);
  if (!picked) return { data: null, trace: { ...res.trace, ok: false } };
  return { data: { item: picked.item, reason: picked.reason }, trace: res.trace };
}
