import { NextResponse } from "next/server";
import { z } from "zod";
import { cohortForCode, PILOT_COOKIE } from "@/server/pilot-codes";
import { charge, check, clientIp, tooMany } from "@/server/rate-limit";

const Body = z.object({ code: z.string().trim().min(1).max(60) });

/** Canjea la clave del grupo por una cookie de acceso (30 días). */
export async function POST(req: Request) {
  // Solo los intentos fallidos consumen cupo: un aula entera entrando bien no se bloquea,
  // y adivinar claves queda limitado.
  const ip = clientIp(req);
  const gate = check("access", ip);
  if (!gate.ok) return tooMany(gate.retryAfter);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const cohort = parsed.success ? cohortForCode(parsed.data.code) : null;
  if (!parsed.success || !cohort) {
    charge("access", ip);
    return NextResponse.json({ error: "wrong_code" }, { status: 400 });
  }
  const res = NextResponse.json({ ok: true, cohort });
  res.cookies.set(PILOT_COOKIE, parsed.data.code.toLowerCase(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 86400,
  });
  return res;
}
