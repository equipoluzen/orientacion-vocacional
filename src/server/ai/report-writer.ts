import "server-only";
import { z } from "zod";
import type { Report } from "@/domain/report/types";
import type { LLM, LLMResult } from "./llm";
import { capWords } from "./clean";
import { PROMPTS } from "./prompts";

/** D · REPORT GENERATOR (IA): solo redacta a partir del informe estructurado. */
const Schema = z.object({ narrative: z.string(), questions: z.array(z.string()), closing: z.string() });
export type ReportTexts = { narrative: string; questions: string[]; closing: string };

export async function writeReportTexts(
  llm: LLM,
  report: Pick<Report, "profile" | "principal" | "discovery">,
  budgetMs?: number,
): Promise<LLMResult<ReportTexts>> {
  const facts = {
    perfil: report.profile,
    carreras: [...report.principal, ...report.discovery].map((r) => ({
      carrera: r.name,
      tipo: r.kind,
      por_que: r.why,
    })),
  };
  const res = await llm.run(PROMPTS.report, JSON.stringify(facts), Schema, { budgetMs });
  if (!res.data) return res;
  return {
    data: {
      narrative: capWords(res.data.narrative, 85).slice(0, 1200),
      questions: res.data.questions.map((q) => q.trim().slice(0, 200)).filter(Boolean).slice(0, 4),
      closing: res.data.closing.slice(0, 400),
    },
    trace: res.trace,
  };
}
