import "server-only";
import { buildProfile } from "@/domain/methodology/profile";
import type { Onboarding, ResponseRecord } from "@/domain/methodology/types";
import { careerCore, selectCandidates } from "@/domain/matching/match";
import { buildReport, contextLabels } from "@/domain/report/build-report";
import { digest, digestText, facetSnapshot } from "@/domain/report/digest";
import type { AITrace, Report } from "@/domain/report/types";
import type { LLM } from "./llm";
import { synthesizeProfile } from "./profile-analyzer";
import { matchCareers } from "./career-matcher";
import { writeReportTexts } from "./report-writer";

/**
 * Orquesta A → C → D para el informe. Cada paso tiene respaldo determinístico:
 * si la IA falla en un paso, el informe se completa igual y lo indica.
 */
export async function buildAIReport(
  llm: LLM,
  responses: ResponseRecord[],
  onboarding: Onboarding,
  priorTrace: AITrace[] = [],
): Promise<Report> {
  const base = buildReport(responses, onboarding);
  const trace: AITrace[] = [...priorTrace];
  const profile = buildProfile(responses, onboarding);
  const lines = digest(responses);
  const itemIds = lines.map((l) => l.itemId) as [string, ...string[]];
  if (!itemIds.length) return { ...base, engine: { mode: "reglas", note: "Sin respuestas suficientes para la IA.", trace } };

  const startedAt = Date.now();

  // A · Perfil exploratorio
  const a = await synthesizeProfile(llm, { digest: digestText(lines), facets: facetSnapshot(profile), itemIds });
  trace.push(a.trace);
  const { betweenLines, ...synthesized } = a.data ?? { betweenLines: undefined, ...base.profile };
  const exploratory = synthesized;
  const reading = betweenLines && {
    text: betweenLines.text,
    from: betweenLines.itemIds.map((id) => lines.find((l) => l.itemId === id)).flatMap((l) => (l ? [(l.short ?? l.answer).slice(0, 160)] : [])),
  };

  // C · Recomendaciones sobre candidatas del catálogo
  const input = {
    profile: exploratory,
    digest: lines,
    candidates: selectCandidates(profile, 26), // acotado: entrada + salida tienen que entrar en los 8000 tokens por minuto del plan gratis
    context: profile.context,
    contextLabels: contextLabels(profile),
  };
  let c = await matchCareers(llm, input);
  trace.push(c.trace);
  // Es la parte que más importa que salga con IA: si falló y queda tiempo (tope de la ruta: 150 s), va otra vez.
  if (!c.data && Date.now() - startedAt < 45_000) {
    c = await matchCareers(llm, input);
    trace.push(c.trace);
  }

  let principal = c.data?.filter((r) => r.kind === "principal") ?? base.principal;
  // Si la IA eligió menos de tres, se completan con las de las reglas en lugar de tirar su elección.
  if (principal.length < 3) {
    const used = new Set(c.data?.map((r) => careerCore(r.name)));
    principal = [...principal, ...base.principal.filter((r) => !used.has(careerCore(r.name)))].slice(0, 4);
  }
  const discovery = c.data?.filter((r) => r.kind === "descubrimiento") ?? base.discovery;

  // D · Textos del informe
  const d = await writeReportTexts(llm, { profile: exploratory, principal, discovery });
  trace.push(d.trace);

  const allOk = a.data && c.data;
  return {
    ...base,
    profile: exploratory,
    principal,
    discovery,
    reading: reading ?? base.reading,
    narrative: d.data?.narrative,
    questions: d.data?.questions.length ? d.data.questions : base.questions,
    closing: d.data?.closing,
    engine: {
      mode: c.data ? "ia" : "reglas",
      note: allOk ? undefined : c.data ? "El perfil se completó con las reglas del sistema." : "Esta vez la IA no respondió a tiempo.",
      trace,
    },
  };
}
