import { describe, expect, it } from "vitest";
import { wellbeingHint } from "../wellbeing";

describe("wellbeingHint", () => {
  it("marca textos con malestar serio, con o sin tildes", () => {
    expect(wellbeingHint("A veces me quiero morir")).toBe(true);
    expect(wellbeingHint("No aguanto más")).toBe(true);
    expect(wellbeingHint("pienso en hacerme daño")).toBe(true);
    expect(wellbeingHint("En mi casa me pegan")).toBe(true);
  });
  it("no marca textos comunes", () => {
    expect(wellbeingHint("Últimamente me engancho mucho con editar videos")).toBe(false);
    expect(wellbeingHint("Me muero de ganas de viajar")).toBe(false);
    expect(wellbeingHint("Me enoja mucho cuando no escuchan")).toBe(false);
  });
});
