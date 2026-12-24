import { describe, expect, it } from "vitest";
import { careerCore } from "../matching/match";
import { buildReport } from "../report/build-report";
import { PERSONAS, walkAs } from "./personas";

/** El informe sin IA tiene que servir solo: es lo que ve cualquiera cuando el plan gratis de IA llega a su límite. */
describe("perfiles inventados (sin IA)", () => {
  const reports = PERSONAS.map((p) => {
    const { responses, onboarding } = walkAs(p);
    return { p, r: buildReport(responses, onboarding) };
  });

  it.each(reports.map(({ p, r }) => [p.name, p, r] as const))("%s: lo esperable está entre las tres primeras", (_n, p, r) => {
    expect(r.principal.slice(0, 3).map((c) => c.name).filter((n) => p.expect.test(n)), r.principal.map((c) => c.name).join(", ")).not.toHaveLength(0);
  });

  it("los niveles diferencian: como mucho dos muy marcadas y dos claras", () => {
    for (const { r } of reports) for (const level of ["muy_marcada", "clara"]) {
      expect(r.principal.filter((c) => c.level === level).length).toBeLessThanOrEqual(2);
    }
  });

  it("no repite la misma carrera con otro nombre de título", () => {
    for (const { r } of reports) {
      const cores = r.principal.map((c) => careerCore(c.name));
      expect(new Set(cores).size, r.principal.map((c) => c.name).join(", ")).toBe(cores.length);
    }
  });

  it("los profesorados aparecen solo si le interesa enseñar", () => {
    for (const { p, r } of reports) if (p.name !== "docencia") {
      expect(r.principal.filter((c) => c.name.startsWith("Profesorado")), p.name).toHaveLength(0);
    }
  });
});
