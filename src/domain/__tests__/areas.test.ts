import { describe, expect, it } from "vitest";
import { CATALOG } from "@/domain/catalog/catalog";
import { STUDY_FIELDS } from "@/domain/catalog/study-fields";
import { INTEREST_FACETS, type FacetKey } from "@/domain/methodology/dimensions";
import { buildProfile } from "@/domain/methodology/profile";
import { selectCandidates } from "@/domain/matching/match";
import type { Onboarding } from "@/domain/methodology/types";
import { OnboardingSchema } from "@/domain/methodology/schemas";

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: false };

/** Campos de estudio que representan fuerte a cada área. */
const fieldsFor = (k: FacetKey) => STUDY_FIELDS.filter((f) => (f.profile[k] ?? 0) >= 0.8).map((f) => f.id);

describe("áreas para marcar", () => {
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

describe("hasta 5 áreas", () => {
  const cinco: FacetKey[] = ["int.datos_ia", "int.musica", "int.deporte", "int.idiomas", "int.videojuegos"];

  it("acepta 5 áreas y rechaza 6", () => {
    expect(OnboardingSchema.safeParse({ ...base, areasConocidas: cinco }).success).toBe(true);
    expect(OnboardingSchema.safeParse({ ...base, areasConocidas: [...cinco, "int.salud"] }).success).toBe(false);
  });
});
