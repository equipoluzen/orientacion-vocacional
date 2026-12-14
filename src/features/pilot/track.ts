"use client";
/**
 * Métricas anónimas del piloto. Solo se envían si el recorrido es parte del
 * piloto (entró con clave de grupo y vio el aviso). Nunca contenido de respuestas.
 */
import type { PilotEvent, PilotEventType } from "@/domain/pilot";
import { STATIC_MODE } from "@/features/assessment/engine-client";
import { loadSession } from "@/features/assessment/session";

export function track(type: PilotEventType, data: Omit<PilotEvent, "runId" | "type" | "ms"> = {}) {
  if (STATIC_MODE) return;
  const s = loadSession();
  if (!s?.pilot || !s.runId) return;
  const ev: PilotEvent = {
    runId: s.runId,
    type,
    ms: s.startedAt ? Math.max(0, Math.min(86_400_000, Date.now() - s.startedAt)) : undefined,
    ...data,
  };
  const body = JSON.stringify(ev);
  try {
    if (navigator.sendBeacon?.("/api/pilot/event", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  void fetch("/api/pilot/event", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

export function newRunId() {
  return crypto.randomUUID();
}
