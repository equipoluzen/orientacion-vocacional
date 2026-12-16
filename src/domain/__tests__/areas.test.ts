import { describe, expect, it } from "vitest";
import { CATALOG } from "@/domain/catalog/catalog";
import { STUDY_FIELDS } from "@/domain/catalog/study-fields";
import { INTEREST_FACETS, type FacetKey } from "@/domain/methodology/dimensions";
import { buildProfile } from "@/domain/methodology/profile";
import { selectCandidates } from "@/domain/matching/match";
import type { Onboarding, ResponseRecord } from "@/domain/methodology/types";
import { OnboardingSchema, ResponseSchema } from "@/domain/methodology/schemas";
import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import { buildReport } from "@/domain/report/build-report";

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: false };

/** Campos de estudio que representan fuerte a cada área. */
const fieldsFor = (k: FacetKey) => STUDY_FIELDS.filter((f) => (f.profile[k] ?? 0) >= 0.8).map((f) => f.id);

describe("áreas para marcar al empezar", () => {
  it.each(INTEREST_FACETS)("%s tiene carreras reales del catálogo", (k) => {
    const fields = fieldsFor(k);
    expect(fields.length).toBeGreaterThan(0);
    expect(CATALOG.careers.some((c) => c.fields.some((f) => fields.includes(f)))).toBe(true);
  });

  const NUEVAS: FacetKey[] = ["int.datos_ia", "int.videojuegos", "int.musica", "int.deporte", "int.idiomas", "int.turismo_gastronomia"];
  it.each(NUEVAS)("marcar solo %s trae esas carreras entre las primeras", (k) => {
    const profile = buildProfile([], { ...base, areasConocidas: [k] });
    const top = selectCandidates(profile, 30).slice(0, 10);
    const fields = fieldsFor(k);
    expect(top.some((s) => s.career.fields.some((f) => fields.includes(f)))).toBe(true);
  });
});

describe("elegir hasta 5", () => {
  const cinco: FacetKey[] = ["int.datos_ia", "int.musica", "int.deporte", "int.idiomas", "int.videojuegos"];

  it("acepta 5 áreas al empezar y rechaza 6", () => {
    expect(OnboardingSchema.safeParse({ ...base, areasConocidas: cinco }).success).toBe(true);
    expect(OnboardingSchema.safeParse({ ...base, areasConocidas: [...cinco, "int.salud"] }).success).toBe(false);
  });

  it("acepta 5 opciones en '¿Qué cosas podrías hacer durante horas…?' y el informe se arma", () => {
    const item = QUESTION_BANK.find((i) => i.id === "op-horas");
    expect(item && "max" in item ? item.max : 0).toBe(5);
    const record = { itemId: "op-horas", itemVersion: item?.version ?? 1, answer: { kind: "choice" as const, optionIds: ["a", "b", "f", "h", "j"] } };
    expect(ResponseSchema.safeParse(record).success).toBe(true);
    const report = buildReport([record as ResponseRecord], { ...base, areasConocidas: cinco });
    expect(report.principal.length + report.discovery.length).toBeGreaterThan(0);
  });
});
