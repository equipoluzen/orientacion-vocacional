import { NextResponse, type NextRequest } from "next/server";
import { getSupabase } from "@/server/supabase";
import { googleEnabled } from "@/server/env";
import { safeNext, siteOrigin } from "@/server/account";

/** Inicia el login con Google (OAuth con PKCE; el verificador queda en una cookie). */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const back = new URL(`/ingresar?next=${encodeURIComponent(next)}`, req.url);
  const sb = googleEnabled ? await getSupabase() : null;
  if (!sb) return NextResponse.redirect(back);

  const { data, error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteOrigin(req)}/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    back.searchParams.set("error", "google");
    return NextResponse.redirect(back);
  }
  return NextResponse.redirect(data.url);
}
