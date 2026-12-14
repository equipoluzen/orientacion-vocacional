import { NextResponse, type NextRequest } from "next/server";
import { cohortForCode, PILOT_COOKIE, pilotGateEnabled } from "./server/pilot-codes";

/**
 * Corre antes de cada pedido (Next 16: `proxy` reemplaza a `middleware`).
 *
 * 1. Nada se indexa mientras dure el MVP.
 * 2. Piloto con acceso restringido: si hay PILOT_CODES, hace falta la clave del
 *    grupo (cookie) para entrar. Es un control optimista: las rutas de la API
 *    vuelven a leer la cohorte de la cookie.
 *
 * La sesión de Supabase no se refresca acá: todo lo de cuentas pasa por route
 * handlers, que pueden escribir cookies por su cuenta.
 */
const OPEN = ["/acceso", "/api/pilot/access", "/piloto/adultos", "/privacidad", "/auth/callback"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/") && req.method !== "GET" && req.method !== "HEAD") {
    const refused = crossSite(req);
    if (refused) return refused;
  }
  const open = OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (pilotGateEnabled && !open && !cohortForCode(req.cookies.get(PILOT_COOKIE)?.value)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "pilot_access_required" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/acceso";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return noindex(NextResponse.redirect(url));
  }
  return noindex(NextResponse.next());
}

/**
 * Las escrituras a la API solo desde el propio sitio y en JSON. Corta formularios de
 * otros sitios (p. ej. un form text/plain que intente iniciar sesión a nombre de otro).
 */
function crossSite(req: NextRequest): NextResponse | null {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const foreign = site ? site !== "same-origin" && site !== "none" : origin ? safeHost(origin) !== host : false;
  if (foreign) return NextResponse.json({ error: "cross_site" }, { status: 403 });
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "json_required" }, { status: 415 });
  }
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  return null;
}

/** Tope del cuerpo de cualquier pedido a la API (el estado del test más el informe entran holgados). */
const MAX_BODY = 512 * 1024;

function safeHost(origin: string) {
  try {
    return new URL(origin).host;
  } catch {
    return "";
  }
}

function noindex(res: NextResponse) {
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:png|jpg|svg|webp|woff2?)$).*)"],
};
