import { describe, expect, it } from "vitest";
import { retryDelayMs, tooLarge } from "../llm";

// Mensajes reales de Groq (plan gratis) vistos en el piloto.
const TPM = "429 Rate limit reached for model `openai/gpt-oss-120b` ... Please try again in 554.999999ms. Need more tokens?";
const OTPM = "429 Rate limit reached for model `qwen/qwen3.8-27b` ... Please try again in 10.92s. Need more tokens?";
const LARGE =
  "429 Request too large for model `qwen/qwen3.8-27b` ... The request's expected output tokens exceed the enforced limit; reduce max_tokens";

describe("límites por minuto de Groq", () => {
  it("espera lo que dice el mensaje más un margen, entre 2 y 20 s", () => {
    expect(retryDelayMs(null, TPM)).toBe(2000);
    expect(retryDelayMs(null, OTPM)).toBeCloseTo(11_920);
    expect(retryDelayMs("90", "sin dato")).toBe(20_000);
    expect(retryDelayMs(null, "sin dato")).toBe(6000);
  });

  it("no reintenta un pedido más grande que el límite", () => {
    expect(tooLarge(LARGE)).toBe(true);
    expect(tooLarge(TPM)).toBe(false);
  });
});
