/**
 * Acceso restringido del piloto. Sin "server-only" porque también lo usa proxy.ts,
 * pero nunca se importa desde el cliente.
 *
 * PILOT_CODES="colegio-a:sol-42,colegio-b:rio-17" → cada clave abre el sitio y
 * etiqueta los recorridos con su cohorte (para comparar grupos en las métricas).
 */
export const PILOT_COOKIE = "pilot_access";

export function parsePilotCodes(raw: string | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of (raw ?? "").split(",")) {
    const [cohort, code] = pair.split(":").map((s) => s?.trim());
    if (cohort && code) map.set(code.toLowerCase(), cohort);
  }
  return map;
}

const CODES = parsePilotCodes(process.env.PILOT_CODES);

export const pilotGateEnabled = CODES.size > 0;

/** Cohorte de una clave (o de la cookie que la guarda); null si no es válida. */
export function cohortForCode(code: string | undefined | null): string | null {
  if (!code) return null;
  return CODES.get(code.trim().toLowerCase()) ?? null;
}
