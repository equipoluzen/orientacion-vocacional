import { NextResponse } from "next/server";
import { z } from "zod";
import { AssessmentStateSchema } from "@/domain/methodology/schemas";
import { ReportSchema } from "@/domain/report/schema";
import type { Report } from "@/domain/report/types";
import { currentCohort, guarded, requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";
import { ConsentRequired, ensureProfile, listAssessments, saveFinishedAssessment } from "@/server/repositories/assessments";

export async function GET(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  return guarded("me/assessments", async () =>
    NextResponse.json({ assessments: await listAssessments(auth.sb) }, { headers: { "cache-control": "no-store" } }),
  );
}

const Body = AssessmentStateSchema.extend({
  report: ReportSchema,
  consent: z.object({ accepted: z.boolean(), guardianAck: z.boolean() }).optional(),
});

export async function POST(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const { report, consent, ...state } = parsed.data;
  const cohort = await currentCohort();
  try {
    await ensureProfile(auth.sb, auth.user, state.onboarding, consent, cohort);
    const id = await saveFinishedAssessment(auth.sb, auth.user, state, report as Report, cohort);
    return NextResponse.json({ id });
  } catch (e) {
    if (e instanceof ConsentRequired) return NextResponse.json({ error: "consent_required", reason: e.reason }, { status: 409 });
    console.error("[me/assessments] save", e);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
