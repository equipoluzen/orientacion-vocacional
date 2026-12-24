import { describe, expect, it } from "vitest";
import { buildReport } from "../report/build-report";
import { digest } from "../report/digest";
import { PERSONAS, walkAs } from "./personas";
import { isSensitive, wellbeingHint } from "../wellbeing";

describe("wellbeingHint", () => {
  it("marca textos con malestar serio, con o sin tildes", () => {
    expect(wellbeingHint("A veces me quiero morir")).toBe(true);
    expect(wellbeingHint("No aguanto más")).toBe(true);
    expect(wellbeingHint("pienso en hacerme daño")).toBe(true);
    expect(wellbeingHint("En mi casa me pegan")).toBe(true);
  });
  it.each([
    "A veces pienso que sería mejor no estar", "Hace semanas que no quiero levantarme ni ver a nadie", "No quiero estar más",
    "ojalá no existir", "Para qué, no tiene sentido seguir", "Estarían mejor sin mí", "no quiero seguir viviendo", "me odio",
  ])("marca «%s»", (t) => expect(wellbeingHint(t)).toBe(true));
  it.each([
    "Sería mejor no estar tan apurados en el colegio", "Prefiero no estar solo", "No quiero seguir sus reglas", "No quiero estar encerrado en una oficina",
    "Sería mejor no estar con el celu en clase", "Odio la matemática", "Me gustaría no despertar a mi hermano",
  ])("no marca «%s»", (t) => expect(wellbeingHint(t)).toBe(false));
  it("no vuelve a la IA ni al informe, lo haya marcado la IA o las reglas", () => {
    const { responses, onboarding } = walkAs(PERSONAS[4]);
    const texts = responses.filter((r) => r.answer.kind === "text");
    expect(texts.length).toBeGreaterThan(1);
    texts[0].answer = { kind: "text", text: "A veces pienso que sería mejor no estar" };
    texts[1].answer = { kind: "text", text: "Vengo durmiendo catorce horas por día" };
    texts[1].derived = { signals: {}, themes: [], wellbeing: true };
    expect(responses.filter(isSensitive)).toHaveLength(2);
    const out = JSON.stringify([digest(responses), buildReport(responses, onboarding)]);
    expect(out).not.toMatch(/mejor no estar|catorce horas/);
  });
  it("no marca textos comunes", () => {
    expect(wellbeingHint("Últimamente me engancho mucho con editar videos")).toBe(false);
    expect(wellbeingHint("Me muero de ganas de viajar")).toBe(false);
    expect(wellbeingHint("Me enoja mucho cuando no escuchan")).toBe(false);
  });
});
