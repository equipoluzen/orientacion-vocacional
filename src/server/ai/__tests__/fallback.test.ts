import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const create = vi.hoisted(() => vi.fn());
vi.mock("openai", () => {
  class APIError extends Error {
    constructor(public status: number, message: string) { super(message); }
  }
  return { default: Object.assign(class { chat = { completions: { create } }; }, { APIError }) };
});
vi.mock("../../env", () => ({
  aiEnabled: true,
  env: { AI_PROVIDER: "groq", AI_API_KEY: "test", AI_BASE_URL: "http://localhost", AI_MODEL_REASONING: "grande", AI_MODEL_FAST: "rapido", AI_MODEL_PLANNER: "plan", AI_EFFORT_REASONING: "low", AI_EFFORT_FAST: "low" },
}));

import OpenAI from "openai";
import { providerLLM } from "../llm";

const ok = { choices: [{ message: { content: '{"a":"listo"}' } }] };
const limit = (m = "Rate limit reached") => new (OpenAI.APIError as unknown as new (s: number, m: string) => Error)(429, m);
const run = (tier: "reasoning" | "fast") => providerLLM.run({ id: "x", version: "1", tier, system: "" }, "", z.object({ a: z.string() }));
const models = () => create.mock.calls.map(([body]) => body.model);

describe("límite por minuto del plan gratis", () => {
  beforeEach(() => create.mockReset());

  it("una tarea de razonamiento sigue enseguida con el modelo rápido y lo registra", async () => {
    create.mockRejectedValueOnce(limit()).mockResolvedValueOnce(ok);
    const res = await run("reasoning");
    expect(models()).toEqual(["grande", "rapido"]);
    expect(res.trace).toMatchObject({ ok: true, model: "rapido" });
  });

  it("los textos de cierre también pueden usar el otro modelo", async () => {
    create.mockRejectedValueOnce(limit()).mockResolvedValueOnce(ok);
    expect((await run("fast")).trace).toMatchObject({ ok: true, model: "grande" });
  });

  it("si la respuesta llega cortada, prueba una vez con el otro", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    create.mockResolvedValueOnce({ choices: [{ message: { content: '{"a":"cort' }, finish_reason: "length" }] }).mockResolvedValueOnce(ok);
    expect((await run("reasoning")).trace).toMatchObject({ ok: true, model: "rapido" });
  });

  it("si el modelo no logra armar el JSON, prueba una vez con el otro y no insiste más", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = () => new (OpenAI.APIError as unknown as new (s: number, m: string) => Error)(400, "Failed to validate JSON");
    create.mockRejectedValueOnce(bad()).mockResolvedValueOnce(ok);
    expect((await run("reasoning")).data).toEqual({ a: "listo" });
    create.mockRejectedValueOnce(bad()).mockRejectedValueOnce(bad());
    expect((await run("reasoning")).data).toBeNull();
    expect(create).toHaveBeenCalledTimes(4);
    vi.mocked(console.error).mockRestore();
  });

  it("si el principal está ocupado y el otro falla, espera al principal en lugar de rendirse", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    create.mockRejectedValueOnce(limit()).mockResolvedValueOnce({ choices: [{ message: { content: "" } }] }).mockResolvedValueOnce(ok);
    const p = run("reasoning");
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await p).trace).toMatchObject({ ok: true, model: "grande" });
    expect(models()).toEqual(["grande", "rapido", "grande"]);
    vi.mocked(console.error).mockRestore();
    vi.useRealTimers();
  });

  it("no espera más que el tiempo de la tarea: devuelve vacío y sigue el respaldo", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    create.mockRejectedValueOnce(limit("Rate limit reached, try again in 15s"));
    const t0 = Date.now();
    const res = await providerLLM.run({ id: "x", version: "1", tier: "planner", system: "" }, "", z.object({ a: z.string() }), { budgetMs: 12_000 });
    expect(res.data).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1000);
  });

  it("si se agotó el cupo del día no hace esperar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    create.mockRejectedValueOnce(limit("Rate limit reached on tokens per day (TPD)")).mockRejectedValueOnce(limit("Rate limit reached on tokens per day (TPD)"));
    const t0 = Date.now();
    expect((await run("reasoning")).data).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(create).toHaveBeenCalledTimes(2);
    vi.mocked(console.error).mockRestore();
  });

  it("con tiempo de sobra sigue esperando hasta que haya lugar", async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 8; i++) create.mockRejectedValueOnce(limit("try again in 15s"));
    create.mockResolvedValueOnce(ok);
    const p = providerLLM.run({ id: "x", version: "1", tier: "reasoning", system: "" }, "", z.object({ a: z.string() }), { budgetMs: 150_000 });
    await vi.advanceTimersByTimeAsync(150_000);
    expect((await p).trace.ok).toBe(true);
    vi.useRealTimers();
  });

  it("si el pedido es más grande que el límite no insiste", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    create.mockRejectedValueOnce(limit("Request too large for model"));
    expect((await run("reasoning")).data).toBeNull();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("con todos los modelos ocupados espera y vuelve a empezar por el principal", async () => {
    vi.useFakeTimers();
    create.mockRejectedValueOnce(limit()).mockRejectedValueOnce(limit()).mockResolvedValueOnce(ok);
    const p = run("reasoning");
    await vi.advanceTimersByTimeAsync(1000);
    expect(create).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await p).trace.model).toBe("grande");
    vi.useRealTimers();
  });
});
