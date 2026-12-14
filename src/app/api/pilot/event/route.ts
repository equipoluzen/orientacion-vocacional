import { NextResponse } from "next/server";
import { PilotEventSchema } from "@/domain/pilot";
import { currentCohort } from "@/server/account";
import { getSupabase } from "@/server/supabase";
import { limited } from "@/server/rate-limit";

/**
 * Métricas anónimas del piloto. Solo se registran si la persona entró con la
 * clave de un grupo del piloto (donde se le informa). Nunca contenido de respuestas.
 */
export async function POST(req: Request) {
  const block = limited("pilot", req);
  if (block) return block;
  const parsed = PilotEventSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  const cohort = await currentCohort();
  const sb = cohort ? await getSupabase() : null;
  if (!sb) return new NextResponse(null, { status: 204 });
  const e = parsed.data;
  const { error } = await sb.from("pilot_events").insert({
    run_id: e.runId,
    cohort,
    type: e.type,
    position: e.position ?? null,
    item_id: e.itemId ?? null,
    ms: e.ms ?? null,
    meta: e.meta ?? null,
  });
  if (error) console.error("[pilot/event]", error.message);
  return new NextResponse(null, { status: 204 });
}
