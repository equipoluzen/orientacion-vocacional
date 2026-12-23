import { describe, expect, it } from "vitest";
import { nextStep, LIMITS } from "../methodology/engine";
import { QUESTION_BANK } from "../methodology/question-bank";
import { FACET_KEYS, isFacetKey } from "../methodology/dimensions";
import { buildReport } from "../report/build-report";
import { STUDY_FIELDS } from "../catalog/study-fields";
import { CAREER_BY_ID } from "../catalog/catalog";
import type { Answer, Item, Onboarding, ResponseRecord } from "../methodology/types";

/** Persona simulada: elige siempre la opción que más suma a sus facetas favoritas. */
function simulate(prefs: Record<string, number>, onboarding: Onboarding) {
  const responses: ResponseRecord[] = [];
  const affinity = (s?: Record<string, number | undefined>) =>
    Object.entries(s ?? {}).reduce((a, [k, w]) => a + (w ?? 0) * (prefs[k] ?? -0.2), 0);

  for (let guard = 0; guard < 80; guard++) {
    const { step } = nextStep(responses, onboarding, { allowOpen: false, canGenerate: false });
    if (step.type === "done") break;
    if (step.type === "plan") throw new Error("plan sin IA");
    responses.push({ itemId: step.item.id, itemVersion: 1, answer: answerFor(step.item, affinity) });
  }
  return responses;
}

function answerFor(item: Item, aff: (s?: Record<string, number | undefined>) => number): Answer {
  switch (item.format) {
    case "single": case "scenario": case "context": case "place": {
      const best = [...item.options].sort((a, b) => aff(b.signals) - aff(a.signals))[0];
      return { kind: "choice", optionIds: [best.id] };
    }
    case "multi": {
      const best = [...item.options].sort((a, b) => aff(b.signals) - aff(a.signals)).slice(0, item.max);
      return { kind: "choice", optionIds: best.map((o) => o.id) };
    }
    case "likert": {
      const a = aff(item.signals);
      return { kind: "scale", value: a > 1 ? 5 : a > 0.3 ? 4 : a > -0.3 ? 3 : a > -1 ? 2 : 1 };
    }
    case "swipe":
      return { kind: "choice", optionIds: item.options.filter((o) => aff(o.signals) > 0.2).map((o) => o.id) };
    case "duel": {
      const ids: string[] = [];
      for (let i = 0; i < item.options.length; i += 2) {
        const [a, b] = item.options.slice(i, i + 2);
        ids.push(aff(b.signals) > aff(a.signals) ? b.id : a.id);
      }
      return { kind: "choice", optionIds: ids };
    }
    case "tokens": {
      const [a, b] = [...item.options].sort((x, y) => aff(y.signals) - aff(x.signals));
      return { kind: "tokens", alloc: { [a.id]: item.total - 3, [b.id]: 3 } };
    }
    default: return { kind: "skip" };
  }
}

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: false };

describe("banco de preguntas", () => {
  it("usa solo facetas conocidas e ids únicos", () => {
    const ids = new Set<string>();
    for (const item of QUESTION_BANK) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      const sigs = "options" in item ? item.options.map((o) => o.signals ?? {})
        : item.format === "likert" ? [item.signals] : [];
      for (const s of sigs) for (const k of Object.keys(s)) expect(isFacetKey(k), `${item.id}:${k}`).toBe(true);
    }
    for (const f of STUDY_FIELDS) for (const k of Object.keys(f.profile)) expect(FACET_KEYS).toContain(k);
  });
});

describe("motor adaptativo", () => {
  it("termina entre los límites y cubre todas las dimensiones", () => {
    const r = simulate({ "int.tecnologia": 1, "mod.analizar": 1, "hab.numerica": 1, "acad.matematica": 0.8 }, base);
    expect(r.length).toBeGreaterThanOrEqual(LIMITS.min);
    expect(r.length).toBeLessThanOrEqual(LIMITS.max);
    // profundizó en tecnología
    expect(r.some((x) => x.itemId.startsWith("deep-tec"))).toBe(true);
  });

  it("personas distintas reciben recorridos distintos", () => {
    const a = simulate({ "int.tecnologia": 1, "mod.analizar": 1 }, base).map((r) => r.itemId);
    const b = simulate({ "int.salud": 1, "mod.ayudar": 1, "val.cuidado": 1 }, base).map((r) => r.itemId);
    expect(a.join()).not.toEqual(b.join());
    expect(b.some((id) => id === "deep-salud-lugar")).toBe(true);
  });

  it("pregunta si un interés fuerte es pasatiempo o vocación", () => {
    const r = simulate({ "int.arte_diseno": 1, "mod.crear": 1, "mot.expresion": 1 }, base);
    expect(r.some((x) => x.itemId === "hob-int.arte_diseno")).toBe(true);
  });

  it("sin IA recomienda carreras reales del catálogo, coherentes y explicadas", () => {
    const r = simulate({ "int.salud": 1, "mod.ayudar": 1, "val.cuidado": 1, "hab.interpersonal": 0.8 }, base);
    const report = buildReport(r, base);
    const names = report.principal.map((m) => m.careerId);
    expect(names.some((id) => ["medicina", "enfermeria", "psicologia"].includes(id))).toBe(true);
    expect(report.principal.length).toBeGreaterThanOrEqual(4);
    for (const m of report.principal) {
      expect(CAREER_BY_ID.has(m.careerId)).toBe(true);
      expect(m.institutions.length).toBeGreaterThan(0);
      expect(m.matchingInterests.length).toBeGreaterThan(0);
      expect(m.institutions.every((i) => i.programs.every((p) => p.source.startsWith("https://")))).toBe(true);
    }
  });
});

describe("validación del estado", () => {
  it("acepta respuestas a preguntas generadas y señales parciales", async () => {
    const { AssessmentStateSchema } = await import("../methodology/schemas");
    const ok = AssessmentStateSchema.safeParse({
      onboarding: base,
      responses: [{
        itemId: "gen-1", itemVersion: 1, answer: { kind: "choice", optionIds: ["a"] },
        derived: { signals: { "int.tecnologia": 1 }, themes: ["videojuegos"] },
        generatedItem: {
          id: "gen-1", version: 1, dimension: "intereses", kind: "deep", format: "scenario", generated: true,
          prompt: "Te invitan a un hackatón. ¿Qué rol tomás?",
          options: [
            { id: "a", label: "Programo", signals: { "int.tecnologia": 1 } },
            { id: "b", label: "Diseño", signals: {} },
            { id: "c", label: "Presento", signals: { "mod.persuadir": 1 } },
          ],
        },
      }],
    });
    expect(ok.success).toBe(true);
  });
});

describe("conversación en vez de cuestionario (v0.3)", () => {
  const ob: Onboarding = { edad: "16", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: true };

  it("arranca jugando y sigue con un relato libre", () => {
    const first = nextStep([], ob, { allowOpen: true, canGenerate: true }).step;
    expect(first.type === "item" && first.item.format).toBe("place");
    const juego: ResponseRecord = { itemId: "op-casa", itemVersion: 1, answer: { kind: "choice", optionIds: ["b"] } };
    const withAI = nextStep([juego], ob, { allowOpen: true, canGenerate: true }).step;
    const withoutAI = nextStep([], { ...ob, aceptaIA: false }, { allowOpen: false, canGenerate: false }).step;
    expect(withAI.type === "item" && withAI.item.id).toBe("op-relato");
    expect(withoutAI.type === "item" && withoutAI.item.format).not.toBe("open");
  });

  it("una respuesta con palabras propias en una pregunta de opciones suma lo que extrajo la IA", async () => {
    const { buildProfile, interpret, itemText } = await import("../methodology/profile");
    const item = QUESTION_BANK.find((i) => i.id === "op-sabado")!;
    const r: ResponseRecord = {
      itemId: item.id,
      itemVersion: item.version,
      answer: { kind: "text", text: "Armaría una radio online con mis amigos" },
      derived: { signals: { "int.comunicacion": 1.2 }, themes: ["radio"] },
    };
    expect(interpret(item, r)[0].signals).toEqual({ "int.comunicacion": 1.2 });
    expect(buildProfile([r], ob).facets["int.comunicacion"].score).toBeGreaterThan(0);
    const frase = QUESTION_BANK.find((i) => i.id === "frase-enoja")!;
    expect(itemText(frase)).toContain("Me enoja mucho cuando");
  });

  it("el informe devuelve sus propias palabras y preguntas para llevarse", () => {
    const responses: ResponseRecord[] = [
      { itemId: "frase-enoja", itemVersion: 1, answer: { kind: "text", text: "cuando tratan mal a los animales en la calle" } },
      { itemId: "op-relato", itemVersion: 1, answer: { kind: "text", text: "ok" } },
    ];
    const report = buildReport(responses, ob);
    expect(report.echoes).toEqual([{ prompt: "Me enoja mucho cuando…", text: "cuando tratan mal a los animales en la calle" }]);
    expect(report.questions!.length).toBeGreaterThan(0);
    expect(report.questions!.every((q) => q.endsWith("?"))).toBe(true);
  });
});

describe("sin IA, con palabras propias (v0.4)", () => {
  const opts = { allowOpen: true, canGenerate: false, requireOpen: false };

  it("termina y devuelve sus frases en el informe", () => {
    const responses: ResponseRecord[] = [];
    for (let guard = 0; guard < 80; guard++) {
      const { step } = nextStep(responses, base, opts);
      if (step.type === "done") break;
      if (step.type === "plan") throw new Error("plan sin IA");
      // Contesta las abiertas con texto; en el resto elige la primera opción o el medio de la escala.
      const it = step.item;
      const answer: Answer =
        it.format === "open" ? { kind: "text", text: "Me gusta editar videos con mis amigos y que quede perfecto" }
        : it.format === "tokens" ? { kind: "tokens", alloc: { a: it.total } }
        : "options" in it ? { kind: "choice", optionIds: [it.options[0].id] }
        : { kind: "scale", value: 3 };
      responses.push({ itemId: it.id, itemVersion: it.version, answer });
    }
    expect(responses.length).toBeLessThanOrEqual(LIMITS.max);
    expect(nextStep(responses, base, opts).step.type).toBe("done");
    // Las frases escritas vuelven textuales en el informe por reglas.
    const report = buildReport(responses, base);
    expect(report.echoes?.length).toBeGreaterThan(0);
  });
});
