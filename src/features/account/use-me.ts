"use client";
import { useEffect, useState } from "react";
import { STATIC_MODE } from "@/features/assessment/engine-client";

export type Me = {
  persistence: boolean;
  /** Cuentas de estudiantes habilitadas (guardar, Mi recorrido, favoritas en la cuenta). */
  accounts: boolean;
  google: boolean;
  pilot: { cohort: string | null } | null;
  user: { email: string | null; hasConsent: boolean; isAdmin: boolean } | null;
};

const STATIC_ME: Me = { persistence: false, accounts: false, google: false, pilot: null, user: null };

let cache: Promise<Me> | null = null;

export function fetchMe(fresh = false): Promise<Me> {
  if (STATIC_MODE) return Promise.resolve(STATIC_ME);
  if (!cache || fresh) {
    cache = fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : STATIC_ME))
      .catch(() => STATIC_ME);
  }
  return cache;
}

/** Estado de la cuenta. `null` mientras carga. */
export function useMe(): [Me | null, () => Promise<Me>] {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    fetchMe().then((m) => alive && setMe(m));
    return () => {
      alive = false;
    };
  }, []);
  const refresh = async () => {
    const m = await fetchMe(true);
    setMe(m);
    return m;
  };
  return [me, refresh];
}

/** JSON con manejo de errores uniforme para las rutas /api/me/*. */
export async function api<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; body?: Record<string, unknown> }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: String(body?.error ?? res.status), body };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, status: 0, error: "network" };
  }
}
