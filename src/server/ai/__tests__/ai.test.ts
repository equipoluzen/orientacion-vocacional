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
import { plannerSchema, toItem } from "../question-planner";
import { capWords, stripRefs, toVoseo } from "../clean";

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: true };

/** Recorrido de prueba: elige siempre la primera opción / valor alto. */
function walk(n = 24): ResponseRecord[] {
  const out: ResponseRecord[] = [];
  for (let i = 0; i < n; i++) {
    const { step } = nextStep(out, base, { allowOpen: false, canGenerate: false });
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
    expect(toVoseo("Contaste «tienes que venir» y hablaste de las armas.")).toBe("Contaste «tienes que venir» y hablaste de las armas.");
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
      evidence: [{ item_id: items[0], note: "Lo dijiste." }], matching_interests: ["crear"],
      activities: ["proyectos"], misfits: [], unknowns: [], related_career_ids: [ids[1]],
    };
    const out = toRecommendations({ recommendations: [rec, rec] }, { digest: digest(responses), context: profile.context });
    expect(out).toHaveLength(1);
    expect(out[0].institutions.length).toBeGreaterThan(0);
    expect(out[0].name).toBe(CAREER_BY_ID.get(ids[0])!.name);
    expect(out[0].evidence[0].prompt.length).toBeGreaterThan(0);
  });
});

describe("B · planificador de preguntas", () => {
  const candidates = QUESTION_BANK.slice(5, 10).map((item) => ({ item, score: 1, reason: "test" }));
  const schema = plannerSchema(candidates.map((c) => c.item.id) as [string, ...string[]]);

  it("convierte una pregunta generada válida en un ítem con señales acotadas", () => {
    const out = schema.parse({
      action: "generate", item_id: null, rationale: "profundizar",
      question: {
        format: "scenario", dimension: "intereses", prompt: "Te invitan a un hackatón de una semana. ¿Qué rol tomás?",
        probes: ["int.tecnologia"],
        options: [
          { label: "Programo", signals: [{ facet: "int.tecnologia", weight: 9 }] },
          { label: "Diseño la experiencia", signals: [{ facet: "int.arte_diseno", weight: 1 }] },
          { label: "Presento el proyecto", signals: [{ facet: "mod.persuadir", weight: 1 }] },
        ],
      },
    });
    const item = toItem(out, { candidates, nextGenIndex: 1, allowOpen: true });
    expect(item?.id).toBe("gen-1");
    expect(item && "options" in item && item.options[0].signals?.["int.tecnologia"]).toBe(1.5);
  });

  it("nunca muestra el razonamiento interno de la IA como pregunta", () => {
    const ask = (prompt: string) => toItem(schema.parse({
      action: "generate", item_id: null, rationale: "nota",
      question: { format: "open", dimension: "valores", prompt, probes: [], options: [] },
    }), { candidates, nextGenIndex: 1, allowOpen: true });
    // Caso real del piloto (23/12/2026).
    expect(ask("Reforzando la señal de int.sociales y val.equidad. El estudiante mencionó 'una biblioteca'. ¿Qué hacés?")).toBeNull();
    expect(ask("Esta pregunta profundiza en cómo reacciona ante problemas concretos")).toBeNull();
    expect(ask("Exploro si prefiere la acción directa o acompañar")).toBeNull();
    expect(ask("Dijiste «editarlo hasta que quede». ¿Cómo sabés que ya está?")?.prompt).toContain("¿Cómo sabés");
    expect(ask("Lo que más me cuesta soltar es…")).not.toBeNull();
  });

  it("descarta preguntas mal formadas y abiertas sin consentimiento", () => {
    const tooFew = schema.parse({
      action: "generate", item_id: null, rationale: "",
      question: { format: "single", dimension: "valores", prompt: "¿Qué preferís hacer los fines de semana?", probes: [], options: [{ label: "A", signals: [] }] },
    });
    expect(toItem(tooFew, { candidates, nextGenIndex: 1, allowOpen: true })).toBeNull();
    const open = schema.parse({
      action: "generate", item_id: null, rationale: "",
      question: { format: "open", dimension: "valores", prompt: "¿Qué problema te gustaría resolver?", probes: [], options: [] },
    });
    expect(toItem(open, { candidates, nextGenIndex: 1, allowOpen: false })).toBeNull();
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
    expect(report.engine.trace.map((t) => t.task)).toEqual(["profile_synthesis", "career_matching", "report_writer"]);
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
