"use client";
/**
 * Estado del visitante. Vive en sessionStorage: se borra al cerrar la pestaña
 * y nunca se guarda en nuestros servidores sin una cuenta y consentimiento.
 */
import type { Onboarding, ResponseRecord } from "@/domain/methodology/types";
import type { AITrace, Report } from "@/domain/report/types";

const KEY = "project.assessment.v1";

export type SessionState = {
  onboarding: Onboarding;
  responses: ResponseRecord[];
  aiTrace?: AITrace[]; // modelos y versiones de prompt usados (se adjuntan al informe)
  finished?: boolean;
  /** Informe ya generado: recargar la página no vuelve a llamar a la IA. */
  report?: Report;
  /** Id aleatorio del recorrido (métricas anónimas del piloto) y momento de inicio. */
  runId?: string;
  startedAt?: number;
  /** Participa del piloto (entró con clave de grupo y vio el aviso de métricas). */
  pilot?: boolean;
  /** Carreras marcadas mientras no tiene cuenta; se guardan al crearla. */
  favorites?: string[];
  /** Id de la evaluación guardada en la cuenta, si ya se guardó. */
  savedId?: string;
};

export function loadSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SessionState) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: SessionState) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* modo privado / almacenamiento lleno: el test sigue en memoria */
  }
}

/** Actualiza campos sueltos sin pisar el resto. */
export function patchSession(patch: Partial<SessionState>) {
  const s = loadSession();
  if (s) saveSession({ ...s, ...patch });
}

export function clearSession() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
