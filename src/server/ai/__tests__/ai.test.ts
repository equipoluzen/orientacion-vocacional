import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { nextStep } from "@/domain/methodology/engine";
import { QUESTION_BANK } from "@/domain/methodology/question-bank";
import type { Answer, Item, Onboarding, ResponseRecord } from "@/domain/methodology/types";
import { buildProfile } from "@/domain/methodology/profile";
import { selectCandidates } from "@/domain/matching/match";
import { CAREER_BY_ID } from "@/domain/catalog/catalog";
import { digest } from "@/domain/report/digest";
import type { LLM, LLMResult } from "../llm";
import type { Prompt } from "../prompts";
import { buildAIReport } from "../pipeline";
import { ReportSchema } from "@/domain/report/schema";
import { matcherSchema, toRecommendations } from "../career-matcher";
import { planNextQuestion, plannerSchema } from "../question-planner";
import { capWords, deepVoseo, stripRefs, toVoseo } from "../clean";

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: true };

/** Recorrido de prueba: elige siempre la primera opción / valor alto. */
function walk(n = 24): ResponseRecord[] {
  const out: ResponseRecord[] = [];
  for (let i = 0; i < n; i++) {
    const { step } = nextStep(out, base, { allowOpen: false, aiPicks: false });
    if (step.type !== "item") break;
    const it: Item = step.item;
    const answer: Answer =
      it.format === "tokens" ? { kind: "tokens", alloc: { [it.options[0].id]: it.total } }
      : it.format === "duel" ? { kind: "choice", optionIds: it.options.filter((_, i) => i % 2 === 0).map((o) => o.id) }
      : "options" in it ? { kind: "choice", optionIds: [it.options[0].id] }
      : it.format === "likert" ? { kind: "scale", value: 5 }
      : { kind: "skip" };
    out.push({ itemId: it.id, itemVersion: 1, answer });
  }
  return out;
}

/** LLM falso: responde según la tarea con lo que el test le indique. */
function fakeLLM(handlers: Record<string, (schema: z.ZodType<unknown>) => unknown>): LLM {
  return {
    async run<T>(prompt: Prompt, _input: string, schema: z.ZodType<T>): Promise<LLMResult<T>> {
      const h = handlers[prompt.id];
      const trace = { task: prompt.id, model: "fake", promptVersion: prompt.version, ok: false };
      if (!h) return { data: null, trace };
      const parsed = schema.safeParse(h(schema as z.ZodType<unknown>));
      return parsed.success ? { data: parsed.data, trace: { ...trace, ok: true } } : { data: null, trace };
    },
  };
}

describe("textos de la IA", () => {
  it("pasa a voseo sin tocar citas ni sustantivos", () => {
    expect(toVoseo("Tú puedes armar algo; si armas bandas, sueles cantar.")).toBe("Vos podés armar algo; si armás bandas, solés cantar.");
    expect(toVoseo("Cocinas para muchos y observas el detalle. Cuando cuentas algo, dedicas tiempo.")).toBe("Cocinás para muchos y observás el detalle. Cuando contás algo, dedicás tiempo.");
    expect(toVoseo("Las cuentas, tus preguntas y las cocinas. Quizás creas que no.")).toBe("Las cuentas, tus preguntas y las cocinas. Quizás creas que no.");
    expect(toVoseo("Te fasciná descubrir lo que veás.")).toBe("Te fascina descubrir lo que veas.");
    expect(toVoseo("Contaste «tienes que venir» y hablaste de las armas.")).toBe("Contaste «tienes que venir» y hablaste de las armas.");
  });
  it("no toca los códigos de carreras ni de preguntas", () => {
    const ids = [...CAREER_BY_ID.keys()];
    const data = { career_id: "practicas-artisticas-contemporaneas", related_career_ids: ids, evidence_item_ids: QUESTION_BANK.map((i) => i.id) };
    expect(deepVoseo(stripRefs(data))).toEqual(data);
    expect(deepVoseo({ why: "Practicas mucho." })).toEqual({ why: "Practicás mucho." });
  });
  it("saca los giros que suponen el género", () => {
    expect(toVoseo("¿Estás dispuesto/a a viajar?")).toBe("¿Tenés ganas de viajar?");
    expect(toVoseo("¿Te sentís cómodo con la carga? Te sentís atraído por la mezcla.")).toBe("¿Te sentís a gusto con la carga? Te atrae la mezcla.");
  });
  it("arregla frases mal armadas que se repiten", () => {
    expect(toVoseo("Vos te gusta inventar y a vos te gustan los juegos.")).toBe("Te gusta inventar y te gustan los juegos.");
    expect(toVoseo("Sos buena organizando gente. ¿Te sentís motivada al aprender algo nuevo?")).toBe("Se te da bien organizar gente. ¿Te motiva aprender algo nuevo?");
    expect(toVoseo("Manejás aparatos y reparas celulares.")).toBe("Manejás aparatos y reparás celulares.");
  });
  it("acorta por oración completa", () => {
    expect(capWords("Uno dos tres.\n\nCuatro cinco. Seis siete ocho.", 5)).toBe("Uno dos tres. Cuatro cinco.");
    expect(capWords("Una sola oración larga que pasa el máximo.", 3)).toBe("Una sola oración larga que pasa el máximo.");
  });
});

describe("C · matching con IA", () => {
  const responses = walk();
  const profile = buildProfile(responses, base);
  const candidates = selectCandidates(profile);
  const ids = candidates.map((c) => c.career.id) as [string, ...string[]];
  const items = digest(responses).map((d) => d.itemId) as [string, ...string[]];

  it("el esquema rechaza carreras que no están entre las candidatas", () => {
    const schema = matcherSchema(ids, items);
    const bad = schema.safeParse({
      recommendations: [{
        career_id: "carrera-inventada", kind: "principal", level: "clara", why: "x", evidence: [],
        matching_interests: [], activities: [], misfits: [], unknowns: [], related_career_ids: [],
      }],
    });
    expect(bad.success).toBe(false);
  });

  it("completa instituciones desde el catálogo y deduplica", () => {
    const rec = {
      career_id: ids[0], kind: "principal" as const, level: "clara" as const, why: "Porque sí.",
      evidence: [{ item_id: items[0], note: "cuidas gatos, lo que indica interés por la biología." }], matching_interests: ["crear"],
      activities: ["proyectos"], misfits: ["No siempre hay trabajo inmediato al terminar.", "Mucha matemática."], unknowns: [], related_career_ids: [ids[1]],
    };
    const out = toRecommendations({ recommendations: [rec, rec] }, { digest: digest(responses), context: profile.context });
    expect(out).toHaveLength(1);
    expect(out[0].institutions.length).toBeGreaterThan(0);
    expect(out[0].name).toBe(CAREER_BY_ID.get(ids[0])!.name);
    expect(out[0].misfits).toEqual(["Mucha matemática."]);
    expect(out[0].evidence[0].note).toBe("Cuidas gatos.");
    expect(out[0].evidence[0].prompt.length).toBeGreaterThan(0);
  });
});

describe("B · planificador de preguntas", () => {
  const candidates = QUESTION_BANK.slice(5, 10).map((item) => ({ item, score: 1, reason: "test" }));
  const input = { candidates, focus: [], gaps: [], recent: [], askedPrompts: [], facets: "" };
  const plan = (out: unknown) => planNextQuestion(fakeLLM({ question_planner: () => out }), input);

  it("devuelve la pregunta del banco tal cual, sin la nota interna de la IA", async () => {
    const res = await plan({ rationale: "El estudiante mencionó algo", item_id: candidates[2].item.id });
    expect(res.data?.item).toBe(candidates[2].item);
    expect(res.data?.reason).toBe("test");
  });

  it("la IA no puede escribir preguntas ni elegir una que no se le ofreció", async () => {
    const schema = plannerSchema(candidates.map((c) => c.item.id) as [string, ...string[]]);
    expect(Object.keys(schema.shape)).toEqual(["rationale", "item_id"]);
    expect((await plan({ rationale: "", item_id: "gen-1" })).data).toBeNull();
    expect((await plan({ rationale: "", item_id: QUESTION_BANK[0].id })).data).toBeNull();
    expect((await plan({ rationale: "", item_id: null, question: { prompt: "¿Algo de la puntuable?" } })).data).toBeNull();
  });

  it("un recorrido con IA eligiendo cualquier candidata termina, sin repetir y solo con preguntas del banco", () => {
    for (let pick = 0; pick < 10; pick++) {
      const rs: ResponseRecord[] = [];
      let plans = 0;
      for (;;) {
        const { step } = nextStep(rs, base, { allowOpen: true, aiPicks: true });
        if (step.type === "done") break;
        if (step.type === "plan") plans++;
        const it = step.type === "plan" ? step.candidates[Math.min(pick, step.candidates.length - 1)].item : step.item;
        expect(it.generated).toBeFalsy();
        const answer: Answer = it.format === "open" ? { kind: "text", text: "Me gusta armar cosas" }
          : it.format === "tokens" ? { kind: "tokens", alloc: { [it.options[0].id]: it.total } }
          : "options" in it ? { kind: "choice", optionIds: [it.options[0].id] } : { kind: "skip" };
        rs.push({ itemId: it.id, itemVersion: it.version, answer });
      }
      expect(new Set(rs.map((r) => r.itemId)).size).toBe(rs.length);
      expect(rs.length).toBeGreaterThanOrEqual(14);
      expect(rs.length).toBeLessThanOrEqual(26);
      expect(plans).toBeGreaterThan(0);
      expect(plans).toBeLessThanOrEqual(12);
    }
  });
});

describe("códigos internos en los textos", () => {
  it("los quita de las frases y respeta los campos que son un código", () => {
    expect(stripRefs({ detail: "Te engancha filmar (op-relato) y contar (op-casa, gen-2).", evidence_item_ids: ["op-relato"], n: null }))
      .toEqual({ detail: "Te engancha filmar y contar.", evidence_item_ids: ["op-relato"], n: null });
    expect(stripRefs("Te gusta el fogón (int\u2011isla) y filmar («Filmar a mis amigos», op-relato).")).toBe("Te gusta el fogón y filmar («Filmar a mis amigos»).");
    expect(stripRefs("Trabajo en equipo (por ejemplo, en el colegio)")).toBe("Trabajo en equipo (por ejemplo, en el colegio)");
  });
});

describe("pipeline del informe", () => {
  it("si la IA falla, el informe se completa con reglas y lo indica", async () => {
    const report = await buildAIReport(fakeLLM({}), walk(), base);
    expect(report.engine.mode).toBe("reglas");
    expect(report.engine.note).toBeTruthy();
    expect(report.principal.length).toBeGreaterThanOrEqual(3);
    expect(report.engine.trace.map((t) => t.task)).toEqual(["profile_synthesis", "career_matching", "career_matching", "report_writer"]);
  });

  it("con IA usa sus elecciones y registra modelo y versión de prompt", async () => {
    const responses = walk();
    const profile = buildProfile(responses, base);
    const ids = selectCandidates(profile, 26).map((c) => c.career.id);
    const items = digest(responses).map((d) => d.itemId);
    const pick = (id: string, kind: "principal" | "descubrimiento") => ({
      career_id: id, kind, level: kind === "principal" ? "clara" : "exploratoria", why: "Se conecta con lo que contaste.",
      evidence: [{ item_id: items[0], note: "Respaldo." }], matching_interests: ["crear"], activities: ["proyectos"],
      misfits: ["Mucha matemática"], unknowns: ["Si te gusta leer mucho"], related_career_ids: [],
    });
    const llm = fakeLLM({
      profile_synthesis: () => ({
        summary: "Te atrae crear.", primary: [{ label: "crear", detail: "d", evidence_item_ids: [items[0]] }],
        secondary: [], combinations: [], hobbies: [], tensions: [], unexplored: [],
        between_lines: { text: "Puede ser que te guste estar donde pasan las cosas. ¿Te suena?", evidence_item_ids: [items[0], items[1]] },
      }),
      career_matching: () => ({
        recommendations: [pick(ids[3], "principal"), pick(ids[1], "principal"), pick(ids[2], "principal"), pick(ids[20], "descubrimiento")],
      }),
      report_writer: () => ({ narrative: "Texto.", questions: ["¿Qué te atrae de armar cosas?"], closing: "Seguí explorando." }),
    });
    const report = await buildAIReport(llm, responses, base);
    expect(report.engine.mode).toBe("ia");
    expect(report.principal[0].careerId).toBe(ids[3]);
    expect(report.discovery[0].careerId).toBe(ids[20]);
    expect(report.profile.summary).toBe("Te atrae crear.");
    expect(report.questions).toEqual(["¿Qué te atrae de armar cosas?"]);
    expect(report.reading?.text).toContain("donde pasan las cosas");
    expect(report.reading?.from).toHaveLength(2);
    expect(report.profile).not.toHaveProperty("betweenLines");
    expect(report.engine.trace.every((t) => t.ok && t.model === "fake" && t.promptVersion)).toBe(true);
    // El informe con IA también tiene que poder guardarse en la cuenta.
    expect(ReportSchema.safeParse(report).success).toBe(true);
  });
});
