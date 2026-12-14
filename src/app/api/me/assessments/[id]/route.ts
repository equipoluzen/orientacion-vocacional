import { NextResponse } from "next/server";
import { z } from "zod";
import { guarded, requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";
import { deleteAssessment, getAssessmentReport } from "@/server/repositories/assessments";

const Id = z.string().uuid();

export async function GET(req: Request, ctx: RouteContext<"/api/me/assessments/[id]">) {
  const block = limited("account", req);
  if (block) return block;
  const id = Id.safeParse((await ctx.params).id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  return guarded("me/assessment", async () => {
    const found = await getAssessmentReport(auth.sb, id.data);
    if (!found) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(found, { headers: { "cache-control": "no-store" } });
  });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/me/assessments/[id]">) {
  const block = limited("account", req);
  if (block) return block;
  const id = Id.safeParse((await ctx.params).id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  return guarded("me/assessment", async () => {
    const ok = await deleteAssessment(auth.sb, id.data);
    return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "not_found" }, { status: 404 });
  });
}
