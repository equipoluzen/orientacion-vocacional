import { describe, expect, it } from "vitest";
import { INTEREST_FACETS } from "../methodology/dimensions";
import { nextStep, LIMITS } from "../methodology/engine";
import { buildProfile } from "../methodology/profile";
import { ITEM_BY_ID, QUESTION_BANK } from "../methodology/question-bank";
import { ResponseSchema } from "../methodology/schemas";
import type { Answer, Item, Onboarding, ResponseRecord } from "../methodology/types";
import { buildReport } from "../report/build-report";
import { digest } from "../report/digest";
import { ReportSchema } from "../report/schema";
import { MAP_PLACES } from "../report/visuals";

const base: Onboarding = { edad: "17", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: false };
const rec = (itemId: string, answer: Answer): ResponseRecord => ({ itemId, itemVersion: ITEM_BY_ID.get(itemId)!.version, answer });

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
function randomAnswer(item: Item): Answer {
  if (rnd() < 0.05) return { kind: "skip" };
  if (item.format === "open") return { kind: "text", text: "Me gusta salir a andar en bici con mis amigos y sacar fotos" };
  if (item.format === "tokens") return { kind: "tokens", alloc: { a: 4, b: 6 } };
  if (item.format === "swipe") return { kind: "choice", optionIds: item.options.filter(() => rnd() < 0.4).map((o) => o.id) };
  if (item.format === "duel") return { kind: "choice", optionIds: item.options.filter((_, i) => i % 2 === 0).map((o, i) => (rnd() < 0.5 ? o : item.options[i * 2 + 1]).id) };
  if ("options" in item) return { kind: "choice", optionIds: [item.options[Math.floor(rnd() * item.options.length)].id] };
  return { kind: "skip" };
}

describe("juegos (v0.5)", () => {
  it("ya no hay escalas ni palabras de decisión en el banco", () => {
    expect(QUESTION_BANK.some((i) => i.format === "likert")).toBe(false);
    for (const i of QUESTION_BANK) expect(`${i.prompt} ${i.helper ?? ""}`).not.toMatch(/\b(eleg|elij|decid|decis)/i);
  });

  it("los duelos vienen de a pares y las escenas entran en el dibujo", () => {
    for (const i of QUESTION_BANK) {
      if ("options" in i) expect(new Set(i.options.map((o) => o.id)).size, i.id).toBe(i.options.length);
      if (i.format === "duel") expect(i.options.length % 2, i.id).toBe(0);
      if (i.format !== "place") continue;
      for (const { area: [x, y, w = 0, h = 0] } of i.options) expect(x + w <= 100 && y + h <= 100).toBe(true);
      if (i.scene === "casa") expect(i.options.reduce((s, o) => s + o.area[2] * o.area[3], 0)).toBe(10_000);
    }
  });

  it("dejar pasar una carta pesa mucho menos que engancharse", () => {
    const p = buildProfile([rec("op-horas", { kind: "choice", optionIds: ["b"] })], base);
    expect(p.facets["int.musica"].score).toBeGreaterThan(0.3);
    expect(p.facets["int.deporte"].score).toBeLessThan(0);
    expect(p.facets["int.deporte"].score).toBeGreaterThan(-0.15);
    expect(p.tensions).toEqual([]);
    const [line] = digest([rec("op-horas", { kind: "choice", optionIds: ["b"] })]);
    expect(line.short).toBe("Armar la playlist justa para cada momento");
    expect(line.answer).toContain("Paso: ");
  });

  it("las fichas pesan según cuántas se ponen, y se puede pasar de todas las cartas", () => {
    const r = rec("mot-energia", { kind: "tokens", alloc: { a: 1, e: 9 } });
    const p = buildProfile([r], base);
    expect(p.facets["mot.autonomia"].score).toBeGreaterThan(p.facets["mot.desafio"].score);
    expect(ResponseSchema.safeParse(r).success).toBe(true);
    expect(ResponseSchema.safeParse(rec("op-horas", { kind: "choice", optionIds: [] })).success).toBe(true);
  });

  it("el recorrido termina siempre, y el informe trae mapa, palabras y se puede guardar", () => {
    const largos: number[] = [];
    let lecturas = 0;
    for (let run = 0; run < 60; run++) {
      const rs: ResponseRecord[] = [];
      for (let g = 0; g < 60; g++) {
        const { step } = nextStep(rs, base, { allowOpen: true, canGenerate: false, requireOpen: false });
        if (step.type === "done") break;
        if (step.type === "plan") throw new Error("plan sin IA");
        if (step.item.late) expect(rs.length, step.item.id).toBeGreaterThanOrEqual(6);
        rs.push({ itemId: step.item.id, itemVersion: step.item.version, answer: randomAnswer(step.item) });
      }
      largos.push(rs.length);
      const report = buildReport(rs, { ...base, areasConocidas: ["int.salud"] });
      expect(report.map).toBeDefined();
      expect(report.words!.length).toBeLessThanOrEqual(7);
      expect(report.words!.map((w) => w.weight)).toEqual(report.words!.map((w) => w.weight).sort((a, b) => b - a));
      if (report.reading) lecturas++;
      const ok = ReportSchema.safeParse(report);
      expect(ok.success, JSON.stringify(ok.error?.issues.slice(0, 3))).toBe(true);
    }
    console.info(`recorrido: ${Math.min(...largos)}–${Math.max(...largos)} pasos, media ${largos.reduce((a, b) => a + b) / largos.length}; con lectura: ${lecturas}/60`);
    expect(Math.max(...largos)).toBeLessThanOrEqual(LIMITS.max);
    expect(lecturas).toBeGreaterThan(30);
  });
});

describe("calibración de los juegos", () => {
  it("contestar al azar no da casi todo 'muy marcada'", () => {
    let top = 0, all = 0;
    for (let run = 0; run < 60; run++) {
      const rs: ResponseRecord[] = [];
      for (let g = 0; g < 60; g++) {
        const { step } = nextStep(rs, base, { allowOpen: false, canGenerate: false });
        if (step.type !== "item") break;
        rs.push({ itemId: step.item.id, itemVersion: 1, answer: randomAnswer(step.item) });
      }
      for (const c of buildReport(rs, base).principal) { all++; if (c.level === "muy_marcada") top++; }
    }
    expect(top / all).toBeLessThan(0.35);
  });

  it("a alguien muy musical le aparece una carrera de música, no solo carreras puente", () => {
    const rs = [
      rec("op-casa", { kind: "choice", optionIds: ["b"] }),
      rec("op-horas", { kind: "choice", optionIds: ["b"] }),
      rec("op-sabado", { kind: "choice", optionIds: ["b"] }),
      rec("mot-energia", { kind: "tokens", alloc: { c: 7, e: 3 } }),
    ];
    expect(buildReport(rs, base).principal.some((c) => /^Música|Producción Musical/.test(c.name))).toBe(true);
  });
});

describe("mapa y palabras", () => {
  it("una palabra textual aparece solo si la escribió en dos respuestas", () => {
    const words = (second: string) => buildReport([
      rec("op-relato", { kind: "text", text: "Sacar fotos en la terraza" }),
      rec("frase-curiosidad", { kind: "text", text: second }),
    ], base).words!.map((w) => w.text);
    expect(words("Mirar fotos viejas")).toContain("fotos");
    expect(words("Mirar fotos viejas")).not.toContain("terraza");
    expect(words("Andar en bici")).not.toContain("fotos");
  });

  it("las cartas de la apertura dan lugar a las 18 áreas", () => {
    const seen = new Set(["op-horas", "int-raro"].flatMap((id) => {
      const i = ITEM_BY_ID.get(id)!;
      expect(i.kind).toBe("opening");
      return i.format === "swipe" ? i.options.flatMap((o) => Object.entries(o.signals ?? {}).filter(([, w]) => w! >= 1).map(([k]) => k)) : [];
    }));
    for (const k of INTEREST_FACETS) if (k !== "int.humanidades") expect(seen.has(k), k).toBe(true);
  });

  it("todas las áreas tienen lugar, y el punto va hacia lo que apareció", () => {
    for (const k of INTEREST_FACETS) expect(MAP_PLACES[k], k).toBeDefined();
    const r = [rec("int-isla", { kind: "choice", optionIds: ["c"] }), rec("op-horas", { kind: "choice", optionIds: ["e"] })];
    const { map } = buildReport(r, { ...base, areasConocidas: ["int.arte_diseno"] });
    expect(map!.near[0]).toBe("int.ingenieria");
    expect(map!.x).toBeGreaterThan(0.2);
    expect(map!.emerging).toContain("int.ingenieria");
    expect(buildReport([], base).map).toBeUndefined();
  });

  it("un texto que sugiere malestar no va a las palabras grandes", () => {
    const { words } = buildReport([rec("op-relato", { kind: "text", text: "tengo ganas de desaparecer del planeta" })], base);
    expect(words!.some((w) => w.text === "planeta")).toBe(false);
  });
});
