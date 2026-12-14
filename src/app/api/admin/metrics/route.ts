import { NextResponse } from "next/server";
import { summarizePilot, type PilotRunRow, type FeedbackRow } from "@/domain/pilot";
import { guarded, requireUser } from "@/server/account";
import { limited } from "@/server/rate-limit";

/**
 * Métricas del piloto para el equipo. La autorización la hace RLS: solo un
 * usuario con rol admin recibe filas de pilot_runs / pilot_feedback.
 */
export async function GET(req: Request) {
  const block = limited("account", req);
  if (block) return block;
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { data: me } = await auth.sb.from("users").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  return guarded("admin/metrics", async () => {
    const sb = auth.sb;
    const [runs, feedback, answers] = await Promise.all([
      fetchAll<PilotRunRow>((a, b) => sb.from("pilot_runs").select("*").order("run_id").range(a, b)),
      fetchAll<FeedbackRow>((a, b) =>
        sb.from("pilot_feedback").select("cohort, identification, discovery, usefulness, trust, comment, created_at").order("id").range(a, b),
      ),
      fetchAll<{ run_id: string; position: number; ms: number }>((a, b) =>
        sb.from("pilot_events").select("run_id, position, ms").eq("type", "answer").order("id").range(a, b),
      ),
    ]);
    return NextResponse.json(summarizePilot(runs, feedback, answers), { headers: { "cache-control": "no-store" } });
  });
}

/**
 * Supabase corta cada respuesta en max_rows (1000 por defecto) sin avisar: se pide por páginas
 * hasta agotar. Con un piloto de 20–30 estudiantes son pocas páginas.
 */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>) {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; from < 500_000; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < size) break;
  }
  return out;
}
