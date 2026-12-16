import "server-only";
import { z } from "zod";

/**
 * Variables de entorno del servidor. Nunca usar prefijo NEXT_PUBLIC_ para
 * claves: no deben llegar al navegador.
 *
 * Proveedor de IA por defecto: Groq, plan GRATIS. Decisión del
 * 10/11/2026: costo cero. Ver docs/AI_ARCHITECTURE.md.
 */
const effort = z.enum(["low", "medium", "high"]);

const PRESETS = {
  // Cada modelo tiene su propia cuota gratuita: repartir las tareas multiplica las evaluaciones por día.
  groq: {
    baseURL: "https://api.groq.com/openai/v1",
    reasoning: "openai/gpt-oss-120b", // perfil + recomendaciones
    fast: "openai/gpt-oss-20b", // respuestas abiertas + textos del informe
    planner: "qwen/qwen3.8-27b", // preguntas adaptativas
  },
  openai: { baseURL: undefined, reasoning: "gpt-6.1-sol", fast: "gpt-6-luna", planner: "gpt-6-luna" },
} as const;

const schema = z.object({
  AI_PROVIDER: z.enum(["groq", "openai"]).default("groq"),
  AI_API_KEY: z.string().min(1).optional(),
  AI_MODEL_REASONING: z.string().min(1).optional(),
  AI_MODEL_FAST: z.string().min(1).optional(),
  AI_MODEL_PLANNER: z.string().min(1).optional(),
  AI_EFFORT_REASONING: effort.default("low"), // "medium" no entra en los topes del plan gratis de Groq
  AI_EFFORT_FAST: effort.default("low"),
  AI_BASE_URL: z.string().url().optional(), // para pruebas o un endpoint compatible
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  // Login con Google además del código por mail. Requiere configurar el proveedor en Supabase.
  AUTH_GOOGLE: z.enum(["0", "1"]).default("0"),
  // Cuentas de estudiantes (guardar informes, Mi recorrido, favoritas). Apagadas por defecto:
  // el piloto usa Supabase solo para métricas anónimas y encuesta, sin pedir mail a nadie.
  // El equipo igual puede entrar para ver el panel del piloto.
  STUDENT_ACCOUNTS: z.enum(["0", "1"]).default("0"),
  // URL pública del sitio (https://...). Se usa para los links de vuelta del login.
  SITE_URL: z.string().url().optional(),
});

const blank = (v?: string) => (v && v.trim() ? v : undefined);

const raw = schema.parse({
  AI_PROVIDER: blank(process.env.AI_PROVIDER),
  AI_API_KEY: blank(process.env.AI_API_KEY),
  AI_MODEL_REASONING: blank(process.env.AI_MODEL_REASONING),
  AI_MODEL_FAST: blank(process.env.AI_MODEL_FAST),
  AI_MODEL_PLANNER: blank(process.env.AI_MODEL_PLANNER),
  AI_EFFORT_REASONING: blank(process.env.AI_EFFORT_REASONING),
  AI_EFFORT_FAST: blank(process.env.AI_EFFORT_FAST),
  AI_BASE_URL: blank(process.env.AI_BASE_URL),
  SUPABASE_URL: blank(process.env.SUPABASE_URL),
  SUPABASE_ANON_KEY: blank(process.env.SUPABASE_ANON_KEY),
  AUTH_GOOGLE: blank(process.env.AUTH_GOOGLE),
  SITE_URL: blank(process.env.SITE_URL),
  STUDENT_ACCOUNTS: blank(process.env.STUDENT_ACCOUNTS),
});
// PILOT_CODES se lee en pilot-codes.ts (lo usa también proxy.ts).

const preset = PRESETS[raw.AI_PROVIDER];

export const env = {
  ...raw,
  AI_BASE_URL: raw.AI_BASE_URL ?? preset.baseURL,
  AI_MODEL_REASONING: raw.AI_MODEL_REASONING ?? preset.reasoning,
  AI_MODEL_FAST: raw.AI_MODEL_FAST ?? preset.fast,
  AI_MODEL_PLANNER: raw.AI_MODEL_PLANNER ?? preset.planner,
};

export const aiEnabled = Boolean(env.AI_API_KEY);
export const persistenceEnabled = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
export const googleEnabled = persistenceEnabled && env.AUTH_GOOGLE === "1";
export const studentAccounts = persistenceEnabled && env.STUDENT_ACCOUNTS === "1";
