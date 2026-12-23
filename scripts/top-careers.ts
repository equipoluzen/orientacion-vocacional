/**
 * Simula recorridos con respuestas al azar (motor de reglas) y cuenta qué
 * carreras aparecen más en los informes. Sirve para priorizar qué datos del
 * catálogo completar primero (título, duración).
 *
 * Uso: npx tsx scripts/top-careers.ts [corridas=400] [top=30]
 */
import { nextStep } from "../src/domain/methodology/engine";
import type { Answer, Item, Onboarding, ResponseRecord } from "../src/domain/methodology/types";
import { buildReport } from "../src/domain/report/build-report";
import { CAREER_BY_ID, programsOf } from "../src/domain/catalog/catalog";

const runs = Number(process.argv[2] ?? 400);
const top = Number(process.argv[3] ?? 30);

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];

function answerFor(item: Item): Answer {
  switch (item.format) {
    case "likert":
      return { kind: "scale", value: 1 + Math.floor(rnd() * 5) };
    case "duel":
      return { kind: "choice", optionIds: Array.from({ length: item.options.length / 2 }, (_, i) => item.options[i * 2 + (rnd() < 0.5 ? 0 : 1)].id) };
    case "swipe":
      return { kind: "choice", optionIds: item.options.filter(() => rnd() < 0.4).map((o) => o.id) };
    case "tokens": {
      const alloc: Record<string, number> = {};
      for (let i = 0; i < item.total; i++) { const id = pick(item.options).id; alloc[id] = (alloc[id] ?? 0) + 1; }
      return { kind: "tokens", alloc };
    }
    case "open":
      return { kind: "skip" };
    case "multi": {
      const n = 1 + Math.floor(rnd() * Math.min(item.max, item.options.length));
      const ids = [...item.options].sort(() => rnd() - 0.5).slice(0, n).map((o) => o.id);
      return { kind: "choice", optionIds: ids };
    }
    default:
      return { kind: "choice", optionIds: [pick(item.options).id] };
  }
}

const counts = new Map<string, { principal: number; discovery: number }>();
for (let i = 0; i < runs; i++) {
  const onboarding: Onboarding = {
    edad: pick(["15", "16", "17", "18"] as const),
    anio: pick(["4", "5", "6"] as const),
    zona: pick(["caba", "gba_norte", "gba_oeste", "gba_sur"] as const),
    areasConocidas: [],
    aceptaIA: false,
  };
  const responses: ResponseRecord[] = [];
  for (let guard = 0; guard < 60; guard++) {
    const { step } = nextStep(responses, onboarding, { allowOpen: false, canGenerate: false });
    if (step.type === "done") break;
    const item = step.type === "item" ? step.item : step.fallback.item;
    responses.push({ itemId: item.id, itemVersion: item.version, answer: answerFor(item) });
  }
  const report = buildReport(responses, onboarding);
  for (const r of report.principal) {
    const c = counts.get(r.careerId) ?? { principal: 0, discovery: 0 };
    c.principal++;
    counts.set(r.careerId, c);
  }
  for (const r of report.discovery) {
    const c = counts.get(r.careerId) ?? { principal: 0, discovery: 0 };
    c.discovery++;
    counts.set(r.careerId, c);
  }
}

const rows = [...counts.entries()]
  .map(([id, c]) => ({ id, ...c, total: c.principal + c.discovery }))
  .sort((a, b) => b.total - a.total)
  .slice(0, top);

const asJson = process.argv.includes("--json");
if (asJson) {
  console.log(
    JSON.stringify(
      rows.map((r) => ({
        careerId: r.id,
        name: CAREER_BY_ID.get(r.id)?.name,
        appearances: r.total,
        programs: programsOf(r.id).map((p) => ({
          institutionId: p.institutionId,
          officialName: p.officialName,
          source: p.source,
          durationText: p.durationText ?? null,
        })),
      })),
      null,
      2,
    ),
  );
} else {
  console.log(`${runs} recorridos simulados · top ${top}`);
  for (const r of rows) {
    const progs = programsOf(r.id);
    const withDuration = progs.filter((p) => p.durationText).length;
    console.log(
      `${String(r.total).padStart(4)}  ${(CAREER_BY_ID.get(r.id)?.name ?? r.id).padEnd(48)} ofertas ${progs.length} (con duración ${withDuration})`,
    );
  }
}
