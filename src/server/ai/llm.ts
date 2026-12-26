import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import type { AITrace } from "@/domain/report/types";
import { aiEnabled, env } from "../env";
import { backupConfig } from "./backup";
import { deepVoseo, stripRefs } from "./clean";
import type { Prompt } from "./prompts";

/**
 * Única puerta al proveedor de IA.
 *
 * Por defecto usa Groq (plan gratis) a través de su API compatible con OpenAI:
 * Chat Completions + `response_format: json_schema` en modo estricto. El mismo
 * código sirve para OpenAI u otro proveedor compatible cambiando variables de
 * entorno (ver env.ts). La lógica del producto no conoce el proveedor.
 *
 * - Toda salida se valida con Zod.
 * - Cada llamada devuelve una traza (tarea, modelo, versión de prompt).
 * - Si se alcanza el límite por minuto del plan gratuito (HTTP 429) se espera lo
 *   que indique el proveedor y se reintenta. Los límites de Groq son por modelo: se
 *   sigue primero con el otro modelo (razonamiento ↔ rápido), y recién después se espera.
 *   Con Cloudflare configurado (backup.ts, D46) hay un tercer lugar: se usa cuando los de Groq
 *   están ocupados o fallan, antes de hacer esperar.
 *   Si el pedido es más grande que el límite, no se reintenta. Si falla, devuelve data = null y el
 *   llamador usa su respaldo.
 */
export type Tier = "reasoning" | "fast" | "planner";

export type LLMResult<T> = { data: T | null; trace: AITrace };

/** budgetMs: tope total de la tarea, con esperas y reintentos. Si no alcanza, data = null y sigue el respaldo. */
export type RunOpts = {
  budgetMs?: number;
  /** No recurrir al otro modelo: lo deja libre para tareas más importantes. */
  onlyMain?: boolean;
};

export interface LLM {
  run<T>(prompt: Prompt, input: string, schema: z.ZodType<T>, opts?: RunOpts): Promise<LLMResult<T>>;
}

let client: OpenAI | null = null;
let backupClient: OpenAI | null = null;
const backup = backupConfig();

function modelFor(tier: Tier) {
  if (tier === "reasoning") return { model: env.AI_MODEL_REASONING, effort: env.AI_EFFORT_REASONING };
  if (tier === "planner") return { model: env.AI_MODEL_PLANNER, effort: env.AI_EFFORT_FAST };
  return { model: env.AI_MODEL_FAST, effort: env.AI_EFFORT_FAST };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Freno de seguridad: el límite real de espera es el tiempo de cada tarea (budgetMs). */
const MAX_CALLS = 15;
/**
 * Tope de salida por tarea. Groq corta en 1024 tokens si no se indica nada, y eso
 * dejaba incompleta la elección de carreras. A la vez, el tope cuenta para el límite
 * por minuto del plan gratis: qwen3.8-27b admite 1000 tokens de salida por minuto
 * (por eso el planificador responde sin razonar) y gpt-oss-120b, 8000 tokens por
 * minuto entre entrada y salida.
 */
const MAX_TOKENS: Record<Tier, number> = { planner: 900, fast: 2048, reasoning: 3500 };

/** Cuánto esperar ante un 429: lo que indique Groq (encabezado o mensaje) más un margen, entre 2 y 20 s. */
export function retryDelayMs(retryAfterHeader: string | null | undefined, message: string): number {
  const header = Number(retryAfterHeader);
  const m = /try again in ([\d.]+)(ms|s)/i.exec(message);
  const fromMsg = m ? Number(m[1]) * (m[2].toLowerCase() === "ms" ? 1 : 1000) : NaN;
  const base = Number.isFinite(fromMsg) ? fromMsg : Number.isFinite(header) && header > 0 ? header * 1000 : 5000;
  return Math.min(Math.max(base + 1000, 2000), 20_000);
}

/** Un pedido más grande que el límite por minuto nunca va a entrar: no tiene sentido reintentar. */
export function tooLarge(message: string): boolean {
  return /request too large|exceed the enforced limit/i.test(message);
}

/** El cupo del día se agotó: esperar unos segundos no sirve. */
export function dailyLimit(retryAfterHeader: string | null | undefined, message: string): boolean {
  return /per day|daily free allocation|\b[TR]PD\b/i.test(message) || Number(retryAfterHeader) > 120;
}

/**
 * Pedido a Cloudflare: el esquema va directo en `json_schema` y el tope se llama `max_tokens` (si falta, corta en 256).
 * No garantiza cumplir el esquema, así que también va escrito en las instrucciones; Zod valida igual.
 */
function spareBody(model: string, prompt: Prompt, input: string, schema: unknown, effort: string, plain: boolean) {
  return {
    model,
    max_tokens: MAX_TOKENS[prompt.tier],
    messages: [
      { role: "system", content: `${prompt.system}\n\nRespondé solo con un objeto JSON que cumpla este esquema, sin texto antes ni después:\n${JSON.stringify(schema)}` },
      { role: "user", content: input },
    ],
    ...(plain ? {} : { reasoning_effort: effort, response_format: { type: "json_schema", json_schema: schema } }),
  } as unknown as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming;
}

function parseJson(raw: string | null | undefined): unknown {
  try {
    // El respaldo no garantiza el formato: puede venir envuelto en un bloque de código.
    return raw ? JSON.parse(raw.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) : null;
  } catch {
    return null;
  }
}

export const providerLLM: LLM = {
  async run<T>(prompt: Prompt, input: string, schema: z.ZodType<T>, opts: RunOpts = {}): Promise<LLMResult<T>> {
    const { model: main, effort } = modelFor(prompt.tier);
    const other = prompt.tier === "reasoning" ? env.AI_MODEL_FAST : env.AI_MODEL_REASONING;
    const models = prompt.tier !== "planner" && !opts.onlyMain && other !== main ? [main, other] : [main];
    // Solo para el informe: las consultas durante las preguntas tienen su propio respaldo por reglas.
    const spare = backup && prompt.tier !== "planner" && !opts.onlyMain ? backup[prompt.tier] : null;
    if (spare) models.push(spare);
    let plain = false; // el respaldo rechazó las opciones: se pide de nuevo sin ellas
    let model = main;
    const trace: AITrace = { task: prompt.id, model, promptVersion: prompt.version, ok: false };
    if (!aiEnabled) return { data: null, trace };
    client ??= new OpenAI({ apiKey: env.AI_API_KEY, baseURL: env.AI_BASE_URL, maxRetries: 0 });

    // El helper genera un JSON Schema estricto (sin propiedades extra, todo requerido).
    const format = zodTextFormat(schema, prompt.id.replace(/[^a-z_]/gi, "_"));

    // Respuesta vacía, cortada o que no cumple el esquema: ese modelo queda afuera y sigue el otro,
    // aunque haya que esperar a que se libere.
    const discarded = new Set<string>();
    const busyUntil = new Map<string, number>();
    const tryOther = (why: string) => {
      console.error(`[ai] ${prompt.id} ${model}: ${why}`);
      discarded.add(model);
      return discarded.size < models.length;
    };

    const deadline = Date.now() + (opts.budgetMs ?? 45_000);
    const left = () => deadline - Date.now();

    for (let attempt = 0; attempt < MAX_CALLS; attempt++) {
      const wait = (m: string) => Math.max(0, (busyUntil.get(m) ?? 0) - Date.now());
      // El que esté libre (primero el principal); si están todos ocupados, el que se libere antes.
      model = models.filter((m) => !discarded.has(m)).reduce((best, m) => (wait(m) < wait(best) ? m : best));
      if (wait(model) + 1000 > left()) {
        console.error(`[ai] ${prompt.id}: sin tiempo para esperar a la IA`);
        return { data: null, trace };
      }
      if (wait(model)) await sleep(wait(model));
      trace.model = model;
      try {
        if (model === spare) backupClient ??= new OpenAI({ apiKey: backup!.apiKey, baseURL: backup!.baseURL, maxRetries: 0 });
        const res = await (model === spare ? backupClient! : client).chat.completions.create(
          model === spare ? spareBody(spare, prompt, input, format.schema, effort, plain) : {
            model,
            // qwen admite "none": responde sin razonar y así entra en su tope de salida.
            reasoning_effort: prompt.tier === "planner" && env.AI_PROVIDER === "groq" ? "none" : effort,
            max_completion_tokens: MAX_TOKENS[prompt.tier],
            messages: [
              { role: "system", content: prompt.system },
              { role: "user", content: input },
            ],
            response_format: {
              type: "json_schema",
              json_schema: { name: format.name, schema: format.schema, strict: true },
            },
            // Groq: no incluir el razonamiento en la respuesta (menos tokens).
            ...(env.AI_PROVIDER === "groq" ? { include_reasoning: false } : {}),
          } as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming,
          { timeout: left() },
        );
        const raw = res.choices[0]?.message?.content;
        const parsed = schema.safeParse(parseJson(raw));
        if (!parsed.success) {
          if (tryOther(`respuesta inválida (${res.choices[0]?.finish_reason ?? "vacía"})`)) continue;
          return { data: null, trace };
        }
        return { data: deepVoseo(stripRefs(parsed.data)), trace: { ...trace, ok: true } };
      } catch (err) {
        const apiErr = err instanceof OpenAI.APIError ? err : null;
        const status = apiErr?.status;
        const message = err instanceof Error ? err.message : String(err);
        const oversized = status === 413 || tooLarge(message);
        const retryAfter = apiErr?.headers?.get?.("retry-after");
        if (status === 429 && !oversized) {
          if (dailyLimit(retryAfter, message)) {
            if (tryOther("cupo del día agotado")) continue;
            return { data: null, trace };
          }
          busyUntil.set(model, Date.now() + retryDelayMs(retryAfter, message));
          continue;
        }
        // Groq avisa con 400 cuando el modelo no logró armar el JSON; un 5xx es del servicio.
        if (model === spare && status === 400 && !plain) {
          console.error(`[ai] ${prompt.id} ${model}: sin opciones de formato (${message.slice(0, 200)})`);
          plain = true;
          continue;
        }
        // Con respaldo configurado, ningún error de un proveedor corta la tarea: sigue el que quede.
        const failedOutput = Boolean(spare) || (status === 400 && /json|schema/i.test(message)) || (status !== undefined && status >= 500) || (oversized && model !== main);
        if (failedOutput && tryOther(`${status} ${message.slice(0, 200)}`)) continue;
        console.error(`[ai] ${prompt.id} failed:`, status ?? "", message);
        return { data: null, trace };
      }
    }
    return { data: null, trace };
  },
};
