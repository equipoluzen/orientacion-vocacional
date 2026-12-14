import "server-only";
import { NextResponse } from "next/server";

/**
 * Límite de pedidos en memoria (ventana deslizante), en dos niveles:
 *
 *  · por recorrido (IP + id del recorrido, header x-run-id): ajustado, frena
 *    bucles y abusos de una sola persona;
 *  · por IP: techo amplio, porque en una escuela todo el curso suele salir a
 *    internet con la MISMA IP (NAT). Un límite solo por IP bloquearía al aula.
 *
 * Alcance honesto: en Vercel cada instancia tiene su propia memoria, así que el
 * límite es por instancia, no global. Alcanza para el piloto; para el
 * lanzamiento, un almacén compartido (p. ej. Upstash o una tabla en Supabase).
 */
type Rule = { perKey: number; perIp: number; windowMs: number };

export const LIMITS = {
  next: { perKey: 40, perIp: 1200, windowMs: 60_000 }, // ~1 pregunta cada 1,5 s por persona
  report: { perKey: 4, perIp: 120, windowMs: 10 * 60_000 }, // tres llamadas a la IA cada informe
  auth: { perKey: 5, perIp: 500, windowMs: 10 * 60_000 }, // por mail; un aula entera pide y verifica códigos
  access: { perKey: 0, perIp: 60, windowMs: 10 * 60_000 }, // clave del piloto: solo cuentan los intentos fallidos
  pilot: { perKey: 120, perIp: 3000, windowMs: 60_000 },
  account: { perKey: 60, perIp: 1500, windowMs: 60_000 },
} satisfies Record<string, Rule>;

export type Bucket = keyof typeof LIMITS;

const hits = new Map<string, number[]>();
let lastSweep = Date.now();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}

/** Segundos de espera si la clave está llena; 0 si hay lugar. No consume. */
function wait(id: string, limit: number, windowMs: number, now: number) {
  const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  hits.set(id, recent);
  return recent.length >= limit ? Math.ceil((windowMs - (now - recent[0])) / 1000) : 0;
}

function keys(bucket: Bucket, ip: string, subKey?: string) {
  return { ipId: `${bucket}:ip:${ip}`, keyId: subKey ? `${bucket}:k:${ip}:${subKey.slice(0, 120)}` : null };
}

/** Consulta sin consumir. */
export function check(bucket: Bucket, ip: string, subKey?: string, now = Date.now()) {
  const { perKey, perIp, windowMs } = LIMITS[bucket];
  if (now - lastSweep > 5 * 60_000) sweep(now);
  const { ipId, keyId } = keys(bucket, ip, subKey);
  const retryAfter = Math.max(wait(ipId, perIp, windowMs, now), keyId ? wait(keyId, perKey, windowMs, now) : 0);
  return { ok: retryAfter === 0, retryAfter };
}

/** Registra un pedido en ambos niveles. */
export function charge(bucket: Bucket, ip: string, subKey?: string, now = Date.now()) {
  const { ipId, keyId } = keys(bucket, ip, subKey);
  for (const id of keyId ? [ipId, keyId] : [ipId]) hits.set(id, [...(hits.get(id) ?? []), now]);
}

/**
 * true si el pedido entra en ambos límites. `subKey` identifica a la persona
 * dentro de la IP (id del recorrido, mail); sin él, solo aplica el techo por IP.
 */
export function allow(bucket: Bucket, ip: string, subKey?: string, now = Date.now()): { ok: boolean; retryAfter: number } {
  // Se consume solo si entra en ambos niveles: los pedidos rechazados por persona
  // no gastan el cupo compartido de la IP (el del aula).
  const r = check(bucket, ip, subKey, now);
  if (r.ok) charge(bucket, ip, subKey, now);
  return r;
}

function sweep(now: number) {
  lastSweep = now;
  for (const [id, ts] of hits) if (!ts.some((t) => now - t < 10 * 60_000)) hits.delete(id);
}

/**
 * Atajo para route handlers: devuelve la respuesta 429 o null si se puede seguir.
 * Por defecto la clave por persona es el header x-run-id (lo manda el test).
 */
export function limited(bucket: Bucket, req: Request, subKey?: string): NextResponse | null {
  const key = subKey ?? req.headers.get("x-run-id") ?? undefined;
  const r = allow(bucket, clientIp(req), key);
  return r.ok ? null : tooMany(r.retryAfter);
}

export function tooMany(retryAfter: number) {
  return NextResponse.json(
    { error: "rate_limited", retryAfter },
    { status: 429, headers: { "retry-after": String(retryAfter) } },
  );
}

/** Solo para tests. */
export function _resetRateLimits() {
  hits.clear();
}
