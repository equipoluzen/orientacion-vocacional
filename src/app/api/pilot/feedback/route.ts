import { NextResponse } from "next/server";
import { FeedbackSchema } from "@/domain/pilot";
import { currentCohort } from "@/server/account";
import { getSupabase } from "@/server/supabase";
import { limited } from "@/server/rate-limit";

/** Encuesta breve al final del informe (anónima, opcional). */
export async function POST(req: Request) {
  const block = limited("pilot", req);
  if (block) return block;
  const parsed = FeedbackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_feedback" }, { status: 400 });
  const cohort = await currentCohort();
  const sb = cohort ? await getSupabase() : null;
  if (!sb) return NextResponse.json({ ok: true, stored: false });
  const f = parsed.data;
  const { error } = await sb.from("pilot_feedback").insert({
    run_id: f.runId,
    cohort,
    identification: f.identification ?? null,
    discovery: f.discovery ?? null,
    usefulness: f.usefulness ?? null,
    trust: f.trust ?? null,
    comment: f.comment?.trim() || null,
  });
  // 23505: ya respondió esta encuesta en este recorrido.
  if (error && error.code !== "23505") {
    console.error("[pilot/feedback]", error.message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, stored: true });
}
