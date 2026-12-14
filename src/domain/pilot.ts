/**
 * Piloto: eventos anónimos, encuesta final y cálculo de métricas.
 * Lógica pura (se testea sin base de datos).
 */
import { z } from "zod";

export const PILOT_EVENT_TYPES = ["start", "answer", "back", "finish", "report", "report_error", "save", "feedback"] as const;
export type PilotEventType = (typeof PILOT_EVENT_TYPES)[number];

export const PilotEventSchema = z.object({
  runId: z.string().uuid(),
  type: z.enum(PILOT_EVENT_TYPES),
  position: z.number().int().min(0).max(80).optional(),
  itemId: z.string().max(40).optional(),
  ms: z.number().int().min(0).max(86_400_000).optional(),
  // Solo metadatos gruesos, nunca contenido de respuestas.
  meta: z
    .object({
      ai: z.boolean().optional(),
      age: z.enum(["15", "16", "17", "18", "otra"]).optional(),
      mode: z.enum(["ia", "reglas"]).optional(),
      answered: z.number().int().min(0).max(80).optional(),
    })
    .strict()
    .optional(),
});
export type PilotEvent = z.infer<typeof PilotEventSchema>;

const score = z.number().int().min(1).max(5).optional();
export const FeedbackSchema = z.object({
  runId: z.string().uuid(),
  identification: score,
  discovery: score,
  usefulness: score,
  trust: score,
  comment: z.string().max(600).optional(),
});
export type Feedback = z.infer<typeof FeedbackSchema>;

/** Las cuatro preguntas de la encuesta (ROADMAP: identificación, descubrimiento, utilidad, confianza). */
export const SURVEY = [
  { key: "identification", q: "¿Cuánto te sentiste identificado o identificada con el informe?", low: "Nada", high: "Mucho" },
  { key: "discovery", q: "¿Descubriste alguna carrera u opción que no tenías en cuenta?", low: "Ninguna", high: "Varias" },
  { key: "usefulness", q: "¿Qué tan útil te resultó para pensar por dónde seguir?", low: "Nada útil", high: "Muy útil" },
  { key: "trust", q: "¿Cuánto confiás en las explicaciones que te dio?", low: "Nada", high: "Mucho" },
] as const satisfies readonly { key: keyof Omit<Feedback, "runId" | "comment">; q: string; low: string; high: string }[];

// ─────────────── Métricas ───────────────
export type PilotRunRow = {
  run_id: string;
  cohort: string | null;
  started_at: string;
  finished: boolean;
  saw_report: boolean;
  saved: boolean;
  last_position: number | null;
  finish_ms: number | null;
  ai: boolean | null;
  age_band: string | null;
  report_mode: string | null;
};
export type FeedbackRow = {
  cohort: string | null;
  identification: number | null;
  discovery: number | null;
  usefulness: number | null;
  trust: number | null;
  comment: string | null;
  created_at: string;
};

type Funnel = {
  started: number;
  finished: number;
  sawReport: number;
  saved: number;
  completionRate: number | null;
  medianMinutes: number | null;
  p75Minutes: number | null;
};

export type PilotSummary = {
  generatedAt: string;
  overall: Funnel;
  byCohort: ({ cohort: string } & Funnel)[];
  byAge: ({ age: string } & Funnel)[];
  byMode: ({ mode: "con IA" | "sin IA" } & Funnel)[];
  dropoff: { position: number; abandoned: number }[]; // última pregunta respondida de quienes no terminaron
  secondsPerQuestion: { position: number; median: number; n: number }[];
  feedback: {
    n: number;
    averages: Record<(typeof SURVEY)[number]["key"], number | null>;
    comments: { cohort: string | null; text: string; at: string }[];
  };
};

export function quantile(xs: number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);

function funnel(runs: PilotRunRow[]): Funnel {
  const finished = runs.filter((r) => r.finished);
  const mins = finished.map((r) => (r.finish_ms ?? 0) / 60000).filter((m) => m > 0);
  return {
    started: runs.length,
    finished: finished.length,
    sawReport: runs.filter((r) => r.saw_report).length,
    saved: runs.filter((r) => r.saved).length,
    completionRate: runs.length ? Math.round((finished.length / runs.length) * 1000) / 10 : null,
    medianMinutes: round1(quantile(mins, 0.5)),
    p75Minutes: round1(quantile(mins, 0.75)),
  };
}

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

export function summarizePilot(
  runs: PilotRunRow[],
  feedback: FeedbackRow[],
  answers: { run_id: string; position: number; ms: number }[],
  now = new Date(),
): PilotSummary {
  const dropMap = new Map<number, number>();
  for (const r of runs) if (!r.finished) dropMap.set(r.last_position ?? 0, (dropMap.get(r.last_position ?? 0) ?? 0) + 1);

  // Tiempo por pregunta: diferencia entre respuestas consecutivas del mismo recorrido.
  const perPos = new Map<number, number[]>();
  for (const evs of groupBy(answers, (a) => a.run_id).values()) {
    const sorted = [...evs].sort((a, b) => a.ms - b.ms);
    for (let i = 1; i < sorted.length; i++) {
      const dt = (sorted[i].ms - sorted[i - 1].ms) / 1000;
      if (dt > 0 && dt < 30 * 60) perPos.set(sorted[i].position, [...(perPos.get(sorted[i].position) ?? []), dt]);
    }
  }

  const avg = (k: (typeof SURVEY)[number]["key"]) => {
    const xs = feedback.map((f) => f[k]).filter((x): x is number => typeof x === "number");
    return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  };

  return {
    generatedAt: now.toISOString(),
    overall: funnel(runs),
    byCohort: [...groupBy(runs, (r) => r.cohort ?? "sin grupo")].map(([cohort, rs]) => ({ cohort, ...funnel(rs) })),
    byAge: [...groupBy(runs, (r) => r.age_band ?? "s/d")].sort().map(([age, rs]) => ({ age, ...funnel(rs) })),
    byMode: [...groupBy(runs, (r) => (r.ai ? "con IA" : "sin IA"))].map(([mode, rs]) => ({
      mode: mode as "con IA" | "sin IA",
      ...funnel(rs),
    })),
    dropoff: [...dropMap].sort((a, b) => a[0] - b[0]).map(([position, abandoned]) => ({ position, abandoned })),
    secondsPerQuestion: [...perPos]
      .sort((a, b) => a[0] - b[0])
      .map(([position, xs]) => ({ position, median: Math.round(quantile(xs, 0.5) ?? 0), n: xs.length })),
    feedback: {
      n: feedback.length,
      averages: Object.fromEntries(SURVEY.map((s) => [s.key, avg(s.key)])) as PilotSummary["feedback"]["averages"],
      comments: feedback
        .filter((f) => f.comment)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 100)
        .map((f) => ({ cohort: f.cohort, text: f.comment!, at: f.created_at })),
    },
  };
}
