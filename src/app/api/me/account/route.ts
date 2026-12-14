import { NextResponse } from "next/server";
import { requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";

/** Baja completa: borra la cuenta (auth.users) y, en cascada, todo lo del usuario. */
export async function DELETE(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser({ student: true });
  if ("error" in auth) return auth.error;
  const { error } = await auth.sb.rpc("delete_my_account");
  if (error) {
    console.error("[me/account] delete", error);
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }
  await auth.sb.auth.signOut();
  return NextResponse.json({ ok: true });
}
