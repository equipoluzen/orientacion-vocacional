import { describe, expect, it } from "vitest";
import { CATALOG } from "../catalog/catalog";
import { selectCandidates } from "../matching/match";
import { MENTION_CAREERS, mentionedCareers } from "../matching/mentions";
import { buildProfile } from "../methodology/profile";
import type { Onboarding, ResponseRecord } from "../methodology/types";

const onboarding: Onboarding = { edad: "18", anio: "5", zona: "gba_norte", areasConocidas: [], aceptaIA: true };
const text = (itemId: string, t: string) => ({ itemId, itemVersion: 1, answer: { kind: "text", text: t } }) as ResponseRecord;
const pick = (itemId: string, itemVersion: number, ...optionIds: string[]) => ({ itemId, itemVersion, answer: { kind: "choice", optionIds } }) as ResponseRecord;
const tokens = (itemId: string, alloc: Record<string, number>) => ({ itemId, itemVersion: 1, answer: { kind: "tokens", alloc } }) as ResponseRecord;

// Recorrido real del 26/12: sin la lectura de la IA, el puntaje se iba para informática.
const real = [
  pick("op-casa", 1, "a"),
  text("op-relato", "Cuido a los perros del barrio y me quedo leyendo por qué se enferman"),
  pick("op-horas", 2, "h"),
  pick("op-duelos", 1, "a1", "b1", "c1", "d1", "e1", "f2"),
  pick("int-raro", 1),
  pick("int-isla", 1, "h"),
  text("open-martes", "En una veterinaria del campo, revisando animales"),
  pick("hab-piden", 1),
  text("frase-enoja", "Que se muera un animal y no poder hacer nada"),
  tokens("mot-energia", { a: 7, b: 3 }),
  tokens("val-barrio", { c: 7, a: 3 }),
  pick("vida-30", 1, "f"),
  pick("acad-duelos", 1, "a1", "b1", "c1"),
  pick("per-ascensor", 1, "d"),
  pick("mot-duelos", 1, "a1", "b1", "c1", "d1"),
  pick("ctx-gestion", 1, "privada"),
  pick("probe-crear-orden", 2, "a"),
  pick("hab-apagon", 1, "d"),
  pick("op-sabado", 1, "a"),
  pick("hob-int.tecnologia", 1, "ambas"),
  pick("deep-tec-parte", 1, "a"),
  pick("ctx-trabajo", 1, "si"),
];

describe("carreras relacionadas con lo que escribió", () => {
  it("todas existen en el catálogo", () => {
    const names = new Set(CATALOG.careers.map((c) => c.name));
    expect(MENTION_CAREERS.filter((n) => !names.has(n))).toEqual([]);
  });

  it("Veterinaria llega a las candidatas sin agrandar la lista", () => {
    const profile = buildProfile(real, onboarding);
    expect(selectCandidates(profile, 26).some((s) => s.career.name === "Veterinaria")).toBe(false);
    const out = selectCandidates(profile, 26, mentionedCareers(real));
    expect(out).toHaveLength(26);
    expect(out[0]).toMatchObject({ mentioned: true, career: { name: "Veterinaria" } });
    expect(new Set(out.map((s) => s.career.id)).size).toBe(26);
  });

  it("no confunde palabras parecidas y no inventa con textos vacíos", () => {
    expect(mentionedCareers([text("a", "me pongo las remeras y me gusta el motivo"), text("b", "nose"), text("c", "perro")])).toEqual(["Veterinaria"]);
    expect(mentionedCareers([])).toEqual([]);
  });
});
