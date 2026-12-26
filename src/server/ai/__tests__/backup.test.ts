import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const create = vi.hoisted(() => vi.fn());
vi.mock("openai", () => {
  class APIError extends Error {
    constructor(public status: number, message: string) { super(message); }
  }
  return {
    default: Object.assign(
      class {
        chat: unknown;
        constructor(o: { baseURL: string }) {
          this.chat = { completions: { create: (body: object) => create(o.baseURL.includes("cloudflare") ? "cf" : "groq", body) } };
        }
      },
      { APIError },
    ),
  };
});
vi.mock("../../env", () => ({
  aiEnabled: true,
  env: { AI_PROVIDER: "groq", AI_API_KEY: "test", AI_BASE_URL: "http://localhost", AI_MODEL_REASONING: "grande", AI_MODEL_FAST: "rapido", AI_MODEL_PLANNER: "plan", AI_EFFORT_REASONING: "low", AI_EFFORT_FAST: "low" },
}));
vi.hoisted(() => {
  process.env.CLOUDFLARE_ACCOUNT_ID = "a".repeat(32);
  process.env.CLOUDFLARE_API_TOKEN = "prueba";
});

import OpenAI from "openai";
import { backupConfig } from "../backup";
import { providerLLM, type RunOpts } from "../llm";

const reply = (content: string) => ({ choices: [{ message: { content } }] });
const fail = (s: number, m = "Rate limit reached") => new (OpenAI.APIError as unknown as new (s: number, m: string) => Error)(s, m);
const run = (tier: "reasoning" | "fast" | "planner", opts?: RunOpts) => providerLLM.run({ id: "x", version: "1", tier, system: "hola" }, "", z.object({ a: z.string() }), opts);
const sent = () => create.mock.calls.map(([where, body]) => `${where}:${body.model}`);

describe("respaldo en Cloudflare", () => {
  beforeEach(() => {
    create.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("si Groq está libre, no se usa", async () => {
    create.mockResolvedValueOnce(reply('{"a":"listo"}'));
    expect((await run("reasoning")).trace.model).toBe("grande");
    expect(sent()).toEqual(["groq:grande"]);
  });

  it("con Groq ocupado sigue sin hacer esperar, con el pedido como lo entiende Cloudflare", async () => {
    create.mockRejectedValueOnce(fail(429)).mockRejectedValueOnce(fail(429)).mockResolvedValueOnce(reply('```json\n{"a":"listo"}\n```'));
    const res = await run("reasoning");
    expect(res.data).toEqual({ a: "listo" });
    expect(sent()).toEqual(["groq:grande", "groq:rapido", "cf:@cf/openai/gpt-oss-120b"]);
    const body = create.mock.calls[2][1];
    expect(body.max_tokens).toBe(3500);
    expect(body.response_format.json_schema).toMatchObject({ type: "object" });
    expect(body.messages[0].content).toContain('"a"');
    expect(body).not.toHaveProperty("include_reasoning");
  });

  it("si Cloudflare no acepta las opciones, pide una vez más sin ellas", async () => {
    create.mockRejectedValueOnce(fail(429)).mockRejectedValueOnce(fail(429)).mockRejectedValueOnce(fail(400, "bad input")).mockResolvedValueOnce(reply('{"a":"listo"}'));
    expect((await run("fast")).trace.ok).toBe(true);
    expect(create.mock.calls[3][1]).not.toHaveProperty("response_format");
  });

  it("si la clave de Groq falla, también entra el respaldo", async () => {
    create.mockRejectedValueOnce(fail(401, "x")).mockRejectedValueOnce(fail(401, "x")).mockResolvedValueOnce(reply('{"a":"listo"}'));
    expect((await run("reasoning")).trace.ok).toBe(true);
  });

  it("sin cupo del día en ninguno, termina enseguida", async () => {
    create.mockRejectedValueOnce(fail(429, "tokens per day")).mockRejectedValueOnce(fail(429, "tokens per day"))
      .mockRejectedValueOnce(fail(429, "You have used up your daily free allocation of 10,000 neurons."));
    expect((await run("reasoning")).data).toBeNull();
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("si la clave de Cloudflare está mal, vuelve a esperar a Groq", async () => {
    vi.useFakeTimers();
    create.mockRejectedValueOnce(fail(429)).mockRejectedValueOnce(fail(429)).mockRejectedValueOnce(fail(403, "x")).mockResolvedValueOnce(reply('{"a":"listo"}'));
    const p = run("reasoning");
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await p).trace).toMatchObject({ ok: true, model: "grande" });
    vi.useRealTimers();
  });

  it("no se gasta durante las preguntas", async () => {
    create.mockRejectedValue(fail(401, "x"));
    await run("planner");
    await run("fast", { onlyMain: true });
    expect(sent()).toEqual(["groq:plan", "groq:rapido"]);
  });

  it("incompleto o mal cargado queda apagado", () => {
    expect(backupConfig({})).toBeNull();
    expect(backupConfig({ CLOUDFLARE_API_TOKEN: "x" })).toBeNull();
    expect(backupConfig({ CLOUDFLARE_ACCOUNT_ID: "mi cuenta", CLOUDFLARE_API_TOKEN: "x" })).toBeNull();
    expect(backupConfig({ CLOUDFLARE_ACCOUNT_ID: ` ${"b".repeat(32)} `, CLOUDFLARE_API_TOKEN: " x " })?.apiKey).toBe("x");
  });
});
