import { NextResponse } from "next/server";
import { z } from "zod";
import { CAREER_BY_ID } from "@/domain/catalog/catalog";
import { guarded, requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";
import { addFavorite, listFavorites, NoProfile, removeFavorite } from "@/server/repositories/assessments";

// Solo carreras que existen en el catálogo verificado.
const Body = z.object({ careerKey: z.string().max(120).refine((k) => CAREER_BY_ID.has(k), "unknown_career") });

export async function GET(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  return guarded("me/favorites", async () => {
    const favorites = (await listFavorites(auth.sb))
      .map((f) => {
        const c = CAREER_BY_ID.get(f.careerKey);
        return c ? { careerKey: f.careerKey, name: c.name, institutions: c.institutionIds.length, savedAt: f.createdAt } : null;
      })
      .filter(Boolean);
    return NextResponse.json({ favorites }, { headers: { "cache-control": "no-store" } });
  });
}

async function mutate(req: Request, op: "add" | "remove") {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_career" }, { status: 400 });
  return guarded("me/favorites", async () => {
    try {
      if (op === "add") await addFavorite(auth.sb, auth.user, parsed.data.careerKey);
      else await removeFavorite(auth.sb, parsed.data.careerKey);
    } catch (e) {
      // Sin informe guardado todavía: el cliente la deja en la pestaña y se sube al guardar.
      if (e instanceof NoProfile) return NextResponse.json({ error: "no_profile" }, { status: 409 });
      throw e;
    }
    return NextResponse.json({ ok: true });
  });
}

export const POST = (req: Request) => mutate(req, "add");
export const DELETE = (req: Request) => mutate(req, "remove");
