"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import { SURVEY, type PilotSummary } from "@/domain/pilot";
import { api, useMe } from "@/features/account/use-me";

/** Panel del equipo: embudo, abandono por pregunta, tiempos y encuesta del piloto. */
export function PilotDashboard() {
  const [me] = useMe();
  const [data, setData] = useState<PilotSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me?.user) return;
    api<PilotSummary>("/api/admin/metrics").then((r) => (r.ok ? setData(r.data) : setError(r.error)));
  }, [me]);

  const blocked = me && (!me.user || error === "forbidden");

  return (
    <main className="relative min-h-[100svh]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[40svh]"><Horizon intensity={0.3} /></div>
      <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <Wordmark />
        <Link href="/mi-recorrido" className="text-[14px] text-[var(--text-muted)] hover:text-frost">Mi recorrido</Link>
      </header>
      <div className="relative z-10 mx-auto max-w-5xl px-5 pb-24 pt-12 sm:px-8">
        <p className="text-[14px] text-[var(--text-muted)]">Equipo</p>
        <h1 className="display mt-1 text-[36px] sm:text-[48px]">Métricas del piloto</h1>

        {blocked && <p className="mt-6 text-[16px] text-[var(--text-muted)]">Esta sección es solo para el equipo (rol admin).</p>}
        {error && error !== "forbidden" && <p role="alert" className="mt-6 text-sky">No se pudieron cargar las métricas ({error}).</p>}
        {!data && !blocked && !error && <p className="voice mt-10 text-[24px] text-[var(--text-muted)]">Cargando…</p>}

        {data && (
          <>
            <p className="mt-2 text-[13px] text-[var(--text-faint)]">
              Datos anónimos: sin contenido de respuestas ni identificadores. Actualizado {new Date(data.generatedAt).toLocaleString("es-AR")}.
            </p>

            <section className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Empezaron" value={data.overall.started} />
              <Stat label="Terminaron" value={data.overall.finished} sub={pct(data.overall.completionRate)} />
              <Stat label="Tiempo mediano" value={min(data.overall.medianMinutes)} sub={data.overall.p75Minutes ? `75 % en menos de ${min(data.overall.p75Minutes)}` : undefined} />
              <Stat label="Guardaron su informe" value={data.overall.saved} />
            </section>

            <section className="mt-12 grid gap-10 lg:grid-cols-2">
              <Bars
                title="Dónde dejan el test"
                caption="Cantidad de recorridos sin terminar, según la última pregunta respondida."
                rows={data.dropoff.map((d) => ({ x: d.position, y: d.abandoned, tip: `${d.abandoned} dejaron después de la pregunta ${d.position}` }))}
                xLabel="Pregunta"
                empty="Nadie abandonó todavía (o no hay datos)."
              />
              <Bars
                title="Segundos por pregunta (mediana)"
                caption="Tiempo entre una respuesta y la siguiente. Picos = preguntas que cuestan."
                rows={data.secondsPerQuestion.map((d) => ({ x: d.position, y: d.median, tip: `Pregunta ${d.position}: ${d.median} s (n = ${d.n})` }))}
                xLabel="Pregunta"
                empty="Sin datos todavía."
              />
            </section>

            <section className="mt-12">
              <h2 className="text-[19px] font-semibold">Encuesta final <span className="text-[14px] font-normal text-[var(--text-faint)]">· {data.feedback.n} respuestas · escala 1 a 5</span></h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {SURVEY.map((q) => {
                  const v = data.feedback.averages[q.key];
                  return (
                    <div key={q.key} className="rounded-[var(--radius-panel)] border border-white/12 p-4">
                      <p className="text-[14px] text-[var(--text-muted)]">{q.q}</p>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full bg-mint" style={{ width: `${v ? ((v - 1) / 4) * 100 : 0}%` }} />
                        </div>
                        <span className="w-10 text-right text-[18px] font-semibold tabular-nums">{v ?? "–"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {data.feedback.comments.length > 0 && (
                <details className="mt-5">
                  <summary className="cursor-pointer text-[14.5px] text-frost/85 underline decoration-white/25 underline-offset-4">
                    Comentarios ({data.feedback.comments.length})
                  </summary>
                  <ul className="mt-3 grid gap-2">
                    {data.feedback.comments.map((c, i) => (
                      <li key={i} className="rounded-[var(--radius-panel)] bg-white/[0.04] p-4 text-[14.5px] leading-relaxed">
                        <p className="voice text-[18px]">{c.text}</p>
                        <p className="mt-1 text-[12px] text-[var(--text-faint)]">{c.cohort ?? "sin grupo"} · {new Date(c.at).toLocaleDateString("es-AR")}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

            <section className="mt-12 grid gap-8">
              <Table title="Por grupo" head="Grupo" rows={data.byCohort.map((r) => ({ k: r.cohort, ...r }))} />
              <Table title="Con IA y sin IA" head="Modo" rows={data.byMode.map((r) => ({ k: r.mode, ...r }))} />
              <Table title="Por edad (para detectar sesgos)" head="Edad" rows={data.byAge.map((r) => ({ k: r.age, ...r }))} />
            </section>
          </>
        )}
      </div>
    </main>
  );
}

const pct = (x: number | null) => (x === null ? undefined : `${x} %`);
const min = (x: number | null) => (x === null ? "–" : `${x} min`);

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="glass rounded-[var(--radius-panel)] p-5">
      <p className="text-[13px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-[32px] font-semibold tabular-nums tracking-[-0.02em]">{value}</p>
      {sub && <p className="text-[12.5px] text-[var(--text-faint)]">{sub}</p>}
    </div>
  );
}

/** Barras verticales de una sola serie, con tooltip propio y tabla accesible. */
function Bars({ title, caption, rows, xLabel, empty }: { title: string; caption: string; rows: { x: number; y: number; tip: string }[]; xLabel: string; empty: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.y));
  return (
    <figure>
      <figcaption>
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">{caption}</p>
      </figcaption>
      {rows.length === 0 ? (
        <p className="mt-6 text-[14px] text-[var(--text-faint)]">{empty}</p>
      ) : (
        <>
          <div className="relative mt-5 h-48 border-b border-white/15" onMouseLeave={() => setHover(null)}>
            <div className="flex h-full items-end gap-[2px]">
              {rows.map((r, i) => (
                <div key={r.x} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={r.tip}>
                  <div
                    className={`w-full rounded-t-[4px] transition-opacity ${hover === null || hover === i ? "opacity-100" : "opacity-50"} bg-mint`}
                    style={{ height: `${(r.y / max) * 100}%`, minHeight: r.y > 0 ? 2 : 0 }}
                  />
                </div>
              ))}
            </div>
            {hover !== null && (
              <div
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[10px] border border-white/15 bg-graphite px-3 py-1.5 text-[12.5px] shadow-lg"
                style={{ left: `${((hover + 0.5) / rows.length) * 100}%` }}
              >
                {rows[hover].tip}
              </div>
            )}
          </div>
          <div className="mt-1.5 flex justify-between text-[11.5px] text-[var(--text-faint)]">
            <span>{xLabel} {rows[0].x}</span>
            <span>{xLabel} {rows.at(-1)!.x}</span>
          </div>
          <details className="mt-2 text-[13px] text-[var(--text-muted)]">
            <summary className="cursor-pointer">Ver como tabla</summary>
            <table className="mt-2 w-full text-left tabular-nums">
              <tbody>{rows.map((r) => <tr key={r.x} className="border-t border-white/8"><td className="py-1">{xLabel} {r.x}</td><td className="py-1 text-right">{r.y}</td></tr>)}</tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}

type FunnelRow = { k: string; started: number; finished: number; completionRate: number | null; medianMinutes: number | null; saved: number };

function Table({ title, head, rows }: { title: string; head: string; rows: FunnelRow[] }) {
  return (
    <div>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-[14px] tabular-nums">
          <thead className="text-[12.5px] text-[var(--text-faint)]">
            <tr>
              <th className="py-2 font-normal">{head}</th>
              <th className="py-2 text-right font-normal">Empezaron</th>
              <th className="py-2 text-right font-normal">Terminaron</th>
              <th className="py-2 text-right font-normal">% fin</th>
              <th className="py-2 text-right font-normal">Mediana</th>
              <th className="py-2 text-right font-normal">Guardaron</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k} className="border-t border-white/10">
                <td className="py-2">{r.k}</td>
                <td className="py-2 text-right">{r.started}</td>
                <td className="py-2 text-right">{r.finished}</td>
                <td className="py-2 text-right">{r.completionRate ?? "–"}</td>
                <td className="py-2 text-right">{min(r.medianMinutes)}</td>
                <td className="py-2 text-right">{r.saved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
