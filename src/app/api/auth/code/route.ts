import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabase } from "@/server/supabase";
import { limited } from "@/server/rate-limit";
import { safeNext, siteOrigin } from "@/server/account";

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(200), next: z.string().max(300).optional() });

/**
 * Envía un código de un solo uso al mail (y un link equivalente, según la plantilla).
 * El código permite entrar sin salir de la pestaña: así no se pierde el informe del visitante.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const block = limited("auth", req, parsed.success ? parsed.data.email : undefined);
  if (block) return block;
  if (!parsed.success) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  const sb = await getSupabase();
  if (!sb) return NextResponse.json({ error: "persistence_disabled" }, { status: 503 });

  const origin = siteOrigin(req);
  const next = safeNext(parsed.data.next);
  const { error } = await sb.auth.signInWithOtp({
    email: parsed.data.email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    const status = error.status === 429 ? 429 : 400;
    return NextResponse.json({ error: status === 429 ? "rate_limited" : "send_failed" }, { status });
  }
  return NextResponse.json({ ok: true });
}
