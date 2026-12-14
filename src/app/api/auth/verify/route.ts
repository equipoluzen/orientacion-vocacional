import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabase } from "@/server/supabase";
import { limited } from "@/server/rate-limit";

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  code: z.string().trim().regex(/^\d{6,10}$/),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const block = limited("auth", req, parsed.success ? parsed.data.email : undefined);
  if (block) return block;
  if (!parsed.success) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  const sb = await getSupabase();
  if (!sb) return NextResponse.json({ error: "persistence_disabled" }, { status: 503 });

  const { error } = await sb.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error) return NextResponse.json({ error: "wrong_or_expired_code" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
