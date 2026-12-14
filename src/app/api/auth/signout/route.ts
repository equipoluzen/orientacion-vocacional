import { NextResponse } from "next/server";
import { getSupabase } from "@/server/supabase";

export async function POST() {
  const sb = await getSupabase();
  if (sb) await sb.auth.signOut();
  return NextResponse.json({ ok: true });
}
