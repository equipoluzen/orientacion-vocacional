/**
 * Destino después de entrar o de poner la clave del piloto: solo rutas del propio sitio.
 * Se parsea en vez de mirar el prefijo, porque el parser de URL descarta tabs y saltos
 * de línea ("/\t/evil.com" se convierte en "//evil.com"). Lo usan servidor y cliente.
 */
const BASE = "http://local.invalid";

export function safeNext(next: string | null | undefined, fallback = "/mi-recorrido"): string {
  if (!next || !next.startsWith("/") || next.length > 300) return fallback;
  // Caracteres de control o barras invertidas: nunca hacen falta en una ruta propia.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  try {
    const u = new URL(next, BASE);
    if (u.origin !== BASE) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
