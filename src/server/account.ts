import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import { env, studentAccounts } from "./env";
import { cohortForCode, PILOT_COOKIE } from "./pilot-codes";

type SB = NonNullable<Awaited<ReturnType<typeof getSupabase>>>;

/**
 * Para route handlers que requieren sesión. Devuelve el cliente con la sesión
 * del usuario (RLS decide qué puede leer y escribir) o la respuesta de error.
 */
export async function requireUser(opts: { student?: boolean } = {}): Promise<{ sb: SB; user: User } | { error: NextResponse }> {
  // Funciones de cuenta de estudiantes (guardar, favoritas, exportar, borrar): solo con STUDENT_ACCOUNTS=1.
  if (opts.student && !studentAccounts) return { error: NextResponse.json({ error: "accounts_disabled" }, { status: 404 }) };
  const sb = await getSupabase();
  if (!sb) return { error: NextResponse.json({ error: "persistence_disabled" }, { status: 503 }) };
  const { data } = await sb.auth.getUser();
  if (!data.user) return { error: NextResponse.json({ error: "unauthenticated" }, { status: 401 }) };
  return { sb, user: data.user };
}

/** Cohorte del piloto según la cookie de acceso (nunca según lo que diga el cliente). */
export async function currentCohort(): Promise<string | null> {
  const store = await cookies();
  return cohortForCode(store.get(PILOT_COOKIE)?.value);
}

export { safeNext } from "@/domain/safe-next";

/**
 * Origen para los links de vuelta (mail y Google). Con SITE_URL no depende del
 * encabezado Host del pedido; sin ella (desarrollo), usa el del pedido.
 */
export function siteOrigin(req: Request): string {
  return env.SITE_URL ? new URL(env.SITE_URL).origin : new URL(req.url).origin;
}

/** Ejecuta un handler y convierte cualquier error inesperado en un 500 con JSON (nunca HTML). */
export async function guarded(tag: string, fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[${tag}]`, e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

/** Mail enmascarado para mostrar en pantalla (no hace falta exponerlo entero). */
export function maskEmail(email: string | undefined): string | null {
  if (!email) return null;
  const [u, d] = email.split("@");
  if (!d) return null;
  return `${u.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d}`;
}
