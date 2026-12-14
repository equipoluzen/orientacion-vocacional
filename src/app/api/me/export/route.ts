import { NextResponse } from "next/server";
import { guarded, requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";
import { exportMyData } from "@/server/repositories/assessments";

/** Derecho de acceso: descarga de todo lo guardado sobre la cuenta. */
export async function GET(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  return guarded("me/export", async () => {
    const data = await exportMyData(auth.sb, auth.user);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="mis-datos-${data.exportedAt.slice(0, 10)}.json"`,
        "cache-control": "no-store",
      },
    });
  });
}
