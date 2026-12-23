import { describe, expect, it, beforeEach } from "vitest";
import { nextStep } from "@/domain/methodology/engine";
import type { Answer, Item, Onboarding, ResponseRecord } from "@/domain/methodology/types";
import { buildReport } from "@/domain/report/build-report";
import { ReportSchema } from "@/domain/report/schema";
import { PilotEventSchema, summarizePilot, quantile, type PilotRunRow } from "@/domain/pilot";
import { CONSENT_VERSION, isMinor } from "@/domain/consent";
import { CATALOG, CAREER_BY_ID } from "@/domain/catalog/catalog";
import { pendingFor } from "@/domain/matching/match";
import { parsePilotCodes } from "@/server/pilot-codes";
import { allow, LIMITS, _resetRateLimits } from "@/server/rate-limit";
import { maskEmail, safeNext } from "@/server/account";

const onboarding: Onboarding = { edad: "16", anio: "5", zona: "gba_sur", areasConocidas: [], aceptaIA: false };

function answer(item: Item): Answer {
  if (item.format === "likert") return { kind: "scale", value: 4 };
  if (item.format === "tokens") return { kind: "tokens", alloc: { [item.options[0].id]: item.total } };
  if (item.format === "duel") return { kind: "choice", optionIds: item.options.filter((_, i) => i % 2 === 0).map((o) => o.id) };
  if (item.format === "open") return { kind: "skip" };
  return { kind: "choice", optionIds: [item.options[0].id] };
}

function fullRun(): ResponseRecord[] {
  const rs: ResponseRecord[] = [];
  for (let i = 0; i < 60; i++) {
    const { step } = nextStep(rs, onboarding, { allowOpen: false, canGenerate: false });
    if (step.type === "done") break;
    const item = step.type === "item" ? step.item : step.fallback.item;
    rs.push({ itemId: item.id, itemVersion: item.version, answer: answer(item) });
  }
  return rs;
}

describe("informe guardado", () => {
  it("un informe real del motor pasa la validación para guardarse", () => {
    const report = buildReport(fullRun(), onboarding);
    const parsed = ReportSchema.safeParse(report);
    if (!parsed.success) console.error(parsed.error.issues.slice(0, 5));
    expect(parsed.success).toBe(true);
  });

  it("rechaza informes manipulados", () => {
    const report = buildReport(fullRun(), onboarding);
    expect(ReportSchema.safeParse({ ...report, engine: { ...report.engine, mode: "magia" } }).success).toBe(false);
    expect(ReportSchema.safeParse({ ...report, profile: { ...report.profile, summary: "x".repeat(5000) } }).success).toBe(false);
  });
});

describe("catálogo: duración y título", () => {
  it("las carreras con datos completos dejan de marcarlos como pendientes", () => {
    const withAll = CATALOG.careers.find((c) =>
      c.programIds.every((id) => {
        const p = CATALOG.programs.find((x) => x.id === id)!;
        return p.durationText && p.degreeTitle;
      }),
    );
    if (withAll) {
      expect(pendingFor(withAll.id)).not.toContain("duración");
      expect(pendingFor(withAll.id)).not.toContain("título");
    }
    expect(pendingFor("no-existe")).toContain("duración");
  });

  it("todo dato de duración o título tiene fuente con fecha", () => {
    for (const p of CATALOG.programs) {
      if (!p.durationText && !p.degreeTitle) continue;
      expect(p.source).toMatch(/^https?:\/\//);
      expect(p.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    }
  });

  it("los favoritos solo aceptan carreras del catálogo", () => {
    expect(CAREER_BY_ID.size).toBeGreaterThan(100);
  });
});

describe("consentimiento", () => {
  it("menores: 15 a 17", () => {
    expect(["15", "16", "17"].every(isMinor)).toBe(true);
    expect(["18", "otra"].some(isMinor)).toBe(false);
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}/);
  });
});

describe("piloto", () => {
  it("parsea las claves por grupo", () => {
    const m = parsePilotCodes(" colegio-a:Sol-42 , colegio-b:rio17,roto, :x");
    expect([...m]).toEqual([
      ["sol-42", "colegio-a"],
      ["rio17", "colegio-b"],
    ]);
  });

  it("los eventos no aceptan contenido extra", () => {
    const runId = "11111111-1111-4111-8111-111111111111";
    expect(PilotEventSchema.safeParse({ runId, type: "answer", position: 3 }).success).toBe(true);
    expect(PilotEventSchema.safeParse({ runId, type: "answer", meta: { texto: "mi respuesta" } }).success).toBe(false);
    expect(PilotEventSchema.safeParse({ runId: "x", type: "answer" }).success).toBe(false);
  });

  it("calcula embudo, abandono y tiempos", () => {
    const base = { cohort: "c1", started_at: "2026-12-01", saw_report: false, saved: false, ai: true, age_band: "16", report_mode: null };
    const runs: PilotRunRow[] = [
      { ...base, run_id: "a", finished: true, saw_report: true, saved: true, last_position: 20, finish_ms: 600_000 },
      { ...base, run_id: "b", finished: true, saw_report: true, last_position: 18, finish_ms: 1_200_000 },
      { ...base, run_id: "c", finished: false, last_position: 5, finish_ms: null },
      { ...base, run_id: "d", finished: false, last_position: 5, finish_ms: null, cohort: "c2", ai: false },
    ];
    const answers = [
      { run_id: "a", position: 1, ms: 5_000 },
      { run_id: "a", position: 2, ms: 15_000 },
      { run_id: "b", position: 1, ms: 4_000 },
      { run_id: "b", position: 2, ms: 34_000 },
    ];
    const s = summarizePilot(runs, [{ cohort: "c1", identification: 4, discovery: 5, usefulness: null, trust: 3, comment: "bueno", created_at: "2026-12-01" }], answers);
    expect(s.overall).toMatchObject({ started: 4, finished: 2, saved: 1, completionRate: 50, medianMinutes: 15 });
    expect(s.dropoff).toEqual([{ position: 5, abandoned: 2 }]);
    expect(s.secondsPerQuestion).toEqual([{ position: 2, median: 20, n: 2 }]);
    expect(s.byCohort.map((c) => c.cohort).sort()).toEqual(["c1", "c2"]);
    expect(s.feedback.averages).toMatchObject({ identification: 4, usefulness: null });
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe("límite de pedidos", () => {
  beforeEach(() => _resetRateLimits());

  it("frena a una persona sin bloquear al resto del curso (misma IP)", () => {
    const { perKey } = LIMITS.report;
    for (let i = 0; i < perKey; i++) expect(allow("report", "1.2.3.4", "run-a", 1000).ok).toBe(true);
    expect(allow("report", "1.2.3.4", "run-a", 1000).ok).toBe(false);
    for (let k = 0; k < 25; k++) expect(allow("report", "1.2.3.4", `run-${k + 100}`, 1000).ok).toBe(true);
  });

  it("los pedidos rechazados por persona no gastan el cupo de la IP", () => {
    const { perKey, perIp } = LIMITS.auth;
    for (let i = 0; i < perIp * 2; i++) allow("auth", "aula", "insistente@x.y", 0);
    let ok = 0;
    for (let k = 0; k < perIp - perKey; k++) if (allow("auth", "aula", `a${k}@x.y`, 0).ok) ok++;
    expect(ok).toBe(perIp - perKey);
  });

  it("libera al pasar la ventana", () => {
    const { perKey, windowMs } = LIMITS.auth;
    for (let i = 0; i < perKey; i++) allow("auth", "ip", "a@b.c", 0);
    expect(allow("auth", "ip", "a@b.c", 1).ok).toBe(false);
    expect(allow("auth", "ip", "a@b.c", windowMs + 1).ok).toBe(true);
  });
});

describe("helpers de cuenta", () => {
  it("solo redirige dentro del sitio", () => {
    expect(safeNext("/explorar/informe?guardar=1")).toBe("/explorar/informe?guardar=1");
    expect(safeNext("https://malo.com")).toBe("/mi-recorrido");
    expect(safeNext("//malo.com")).toBe("/mi-recorrido");
    expect(safeNext("/\\malo.com")).toBe("/mi-recorrido");
    // El parser de URL descarta tabs y saltos: "/\t/malo.com" sería "//malo.com".
    expect(safeNext("/\t/malo.com")).toBe("/mi-recorrido");
    expect(safeNext("/\n/malo.com")).toBe("/mi-recorrido");
    expect(safeNext("/%09/malo.com")).toBe("/%09/malo.com");
    expect(new URL(safeNext("/%09/malo.com"), "https://app.test").host).toBe("app.test");
  });

  it("enmascara el mail", () => {
    expect(maskEmail("santiago@mail.com")).toBe("sa••••••@mail.com");
    expect(maskEmail(undefined)).toBeNull();
  });
});
