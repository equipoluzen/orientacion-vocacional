/**
 * Respaldo opcional de la IA: Cloudflare Workers AI, plan gratis (D46). Se activa solo con las dos
 * variables cargadas. No importa "server-only" ni expone claves: también lo leen, en el servidor,
 * las páginas que dicen a qué servicios van las respuestas, para que el aviso y el uso no se separen.
 */
export function backupConfig(vars: Record<string, string | undefined> = process.env) {
  const account = vars.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const token = vars.CLOUDFLARE_API_TOKEN?.trim() ?? "";
  if (vars.NEXT_PUBLIC_STATIC_EXPORT === "1" || (!account && !token)) return null;
  // Mal cargado = apagado, sin voltear el sitio.
  if (!/^[0-9a-f]{32}$/i.test(account) || !token) {
    console.error("[ai] respaldo apagado: revisar CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN");
    return null;
  }
  return {
    apiKey: token,
    baseURL: `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1`,
    reasoning: "@cf/openai/gpt-oss-120b",
    fast: "@cf/openai/gpt-oss-20b",
  };
}

/** Para los avisos de privacidad: a quién se le envían las respuestas. */
export const aiServices = () => (backupConfig() ? "Groq o, si está ocupado, Cloudflare" : "Groq");
