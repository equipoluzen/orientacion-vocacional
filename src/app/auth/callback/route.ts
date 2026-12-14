import { NextResponse, type NextRequest } from "next/server";
import { getSupabase } from "@/server/supabase";
import { safeNext } from "@/server/account";

/**
 * Vuelta del login (Google o link del mail), siempre con PKCE: el `code` solo se canjea
 * en el navegador que pidió el login (el verificador está en su cookie). No se aceptan
 * token_hash sueltos: con uno, cualquiera podría dejar a otra persona dentro de SU cuenta.
 * Si algo falla, vuelve a /ingresar con un aviso.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const sb = await getSupabase();
  let ok = false;
  if (sb) {
    const code = q.get("code");
    if (code) ok = !(await sb.auth.exchangeCodeForSession(code)).error;
  }
  const dest = ok ? next : `/ingresar?error=link&next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(dest, req.url));
}
