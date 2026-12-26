"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import { EDUCATION_QUESTION, EducationMap } from "@/components/education-map";
import { AFFINITY, type ProfileTheme, type Recommendation, type Report } from "@/domain/report/types";
import { InterestMapView, WordCloud } from "./report-visuals";
import { ThemePicker } from "@/features/theme/theme-picker";

/** Favoritos: quién los guarda lo decide quien usa el documento (sesión o cuenta). */
export type FavoritesCtl = { has: (careerId: string) => boolean; toggle: (careerId: string) => void };

/**
 * El informe como documento: se usa para el informe recién generado y para los
 * guardados en Mi recorrido. Las acciones (guardar, encuesta, navegación) van en `footer`.
 */
export function ReportDocument({
  report,
  footer,
  eyebrow = "Tu exploración",
  favorites,
  careerLinks = true,
  journeyLink = false,
}: {
  report: Report;
  footer?: ReactNode;
  eyebrow?: string;
  favorites?: FavoritesCtl;
  careerLinks?: boolean;
  /** Link a Mi recorrido en el encabezado (solo con cuentas de estudiantes). */
  journeyLink?: boolean;
}) {
  const p = report.profile;
  // El PDF lleva todo desplegado.
  useEffect(() => {
    const open = () => document.querySelectorAll("details").forEach((d) => (d.open = true));
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);
  const models = [...new Set(report.engine.trace.filter((t) => t.ok).map((t) => t.model))];
  const card = (r: Recommendation, open = false) => (
    <CareerCard key={r.careerId} r={r} open={open} favorites={favorites} link={careerLinks} />
  );

  return (
    <main className="relative">
      {/* ─────────── Encabezado ─────────── */}
      <section className="print-plain relative overflow-hidden px-5 pb-44 pt-6 sm:px-8 sm:pb-56 print:p-0">
        <Horizon intensity={1} className="no-print" />
        <header className="no-print relative z-10 mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Wordmark />
          <div className="flex items-center gap-5">
            <ThemePicker />
            {journeyLink && <Link href="/mi-recorrido" className="text-[15px] text-[var(--text-muted)] hover:text-frost">Mi recorrido</Link>}
            <Button variant="ghost" className="px-0" onClick={() => window.print()} aria-label="Descargar PDF"><span className="hidden sm:inline">Descargar&nbsp;</span>PDF</Button>
          </div>
        </header>
        <div className="relative z-10 mx-auto max-w-4xl pt-16 sm:pt-24 print:pt-0">
          <p className="mb-8 hidden justify-between border-b border-white/12 pb-3 text-[14px] print:flex">
            <span className="font-semibold">Luzen</span>
            <span>{new Date(report.generatedAt).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}</span>
          </p>
          <p className="text-[14px] text-[var(--text-muted)]">{eyebrow}</p>
          <h1 className="display mt-2 text-[40px] sm:text-[64px]">Lo que fuiste contando</h1>
          <p className="voice mt-8 max-w-[34ch] text-[25px] leading-[1.3] sm:text-[30px]">{p.summary}</p>
        </div>
      </section>
      <div className="print-plain mx-auto max-w-4xl px-5 pb-24 sm:px-8 print:p-0 print:pt-10">
        {/* ─────────── Lo primero se mira (v0.5): mapa, palabras y una lectura ─────────── */}
        {report.map && (
          <section className="print-break mb-20" aria-label="Dónde estás hoy">
            <h2 className="display mb-6 text-center text-[28px] sm:text-[36px]">Dónde estás hoy</h2>
            <InterestMapView map={report.map} />
          </section>
        )}
        {report.words && report.words.length >= 3 && (
          <section className="print-break mb-20" aria-label="Lo que más apareció">
            <h2 className="display mb-7 text-center text-[28px] sm:text-[36px]">Lo que más apareció</h2>
            <WordCloud words={report.words} />
          </section>
        )}
        {report.reading && (
          <section className="pop-card print-break mb-20 rounded-[var(--radius-card)] p-7 sm:p-10">
            <h2 className="text-[15px] font-bold">Entre líneas</h2>
            <p className="mt-3 max-w-[44ch] text-[20px] font-medium leading-[1.6] sm:text-[24px]">{report.reading.text}</p>
            {report.reading.from.length > 0 && (
              <details className="mt-5 text-[14.5px]">
                <summary className="cursor-pointer underline decoration-black/40 underline-offset-4">De dónde sale</summary>
                <ul className="mt-3 grid gap-1.5">{report.reading.from.map((f) => <li key={f}>{f}</li>)}</ul>
              </details>
            )}
          </section>
        )}

        {/* ─────────── Con sus palabras (v0.3) ─────────── */}
        {report.echoes && report.echoes.length > 0 && (
          <section className="print-break mb-16">
            <h2 className="text-[17px] font-semibold">Con tus palabras</h2>
            <div className="mt-5 grid gap-6">
              {report.echoes.map((e) => (
                <figure key={e.prompt}>
                  <figcaption className="text-[13.5px] text-[var(--text-faint)]">{e.prompt}</figcaption>
                  <blockquote className="voice mt-1.5 max-w-[48ch] text-[21px] sm:text-[23px]">“{e.text}”</blockquote>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* ─────────── Perfil ─────────── */}
        <section className="print-break grid gap-x-10 gap-y-8 sm:grid-cols-2">
          <Themes title="Lo que más te atrae" items={p.primary} strong />
          <Themes title="También aparece" items={p.secondary} />
          {p.combinations.length > 0 && <Themes title="Combinaciones interesantes" items={p.combinations} />}
          {p.hobbies.length > 0 && <Themes title="Más pasatiempo que vocación" items={p.hobbies} />}
        </section>

        {(p.tensions.length > 0 || p.unexplored.length > 0) && (
          <section className="mt-12 grid gap-4 sm:grid-cols-2">
            {p.tensions.length > 0 && (
              <div className="glass print-break rounded-[var(--radius-card)] p-6">
                <h3 className="text-[17px] font-semibold">Para seguir pensando</h3>
                <ul className="mt-3 grid gap-3">
                  {p.tensions.map((t) => (
                    <li key={t.label} className="text-[15px] leading-relaxed text-[var(--text-muted)]">
                      <span className="font-semibold text-frost">{cap(t.label)}.</span> {t.detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {p.unexplored.length > 0 && (
              <div className="print-break rounded-[var(--radius-card)] border border-white/12 p-6">
                <h3 className="text-[17px] font-semibold">Todavía no sabemos</h3>
                <ul className="mt-3 grid gap-2 text-[15px] leading-relaxed text-[var(--text-muted)]">
                  {p.unexplored.map((u) => <li key={u}>{u}</li>)}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* ─────────── Carreras ─────────── */}
        <section className="mt-20">
          <h2 className="display text-[28px] sm:text-[36px]">Puertas para mirar</h2>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)]">
            Lugares donde lo que te mueve se estudia. Mirá varias: ninguna es la respuesta.
          </p>
          <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-[var(--text-faint)]">
            Todas existen en CABA y GBA, según sus sitios oficiales. El nivel muestra cuánto se relacionan con lo que
            contaste: no es una probabilidad de éxito.
          </p>
          <LevelsLegend />
          <div className="mt-6 grid gap-4">
            {report.principal.map((r) => card(r))}
          </div>
        </section>

        {report.discovery.length > 0 && (
          <section className="mt-20">
            <h2 className="display text-[28px] sm:text-[36px]">Alternativas que quizás no considerabas</h2>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)]">
              No salen de tus intereses más obvios, sino de cómo te gusta trabajar y de lo que te mueve.
            </p>
            <div className="mt-8 grid gap-4">
              {report.discovery.map((r) => card(r))}
            </div>
          </section>
        )}

        {/* ─────────── Cierre ─────────── */}
        {report.narrative && (
          <section className="print-break mt-20">
            <h2 className="display text-[28px] sm:text-[36px]">Una lectura de conjunto</h2>
            <p className="voice mt-6 max-w-[40ch] text-[22px] leading-[1.4] sm:text-[24px]">{report.narrative}</p>
            {report.closing && <p className="mt-6 max-w-[60ch] text-[15.5px] leading-relaxed text-[var(--text-muted)]">{report.closing}</p>}
          </section>
        )}

        {/* ─────────── Preguntas para llevarse (v0.3): abrir más que resolver ─────────── */}
        {report.questions && report.questions.length > 0 && (
          <section className="print-break mt-20">
            <h2 className="display text-[28px] sm:text-[36px]">Preguntas para llevarte</h2>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)]">
              No hace falta contestarlas ahora.
            </p>
            <ol className="mt-8 grid gap-5">
              {report.questions.map((q, i) => (
                <li key={q} className="grid grid-cols-[2rem_1fr] items-baseline gap-x-3">
                  <span className="voice text-[22px] text-mint">{i + 1}</span>
                  <p className="text-[19px] font-medium leading-[1.4] sm:text-[21px]">{q}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* ─────────── El mapa (v0.4): abrir el campo educativo, más allá de estas carreras ─────────── */}
        <section className="print-break mt-20">
          <h2 className="display text-[28px] sm:text-[36px]">El mapa es más grande</h2>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)]">
            Estas puertas salen de lo que contaste hoy, pero no son las únicas.
          </p>
          <details className="mt-5">
            <summary className="cursor-pointer text-[15px] text-frost/80 underline decoration-white/25 underline-offset-4">Cuatro cosas para tener en cuenta</summary>
            <EducationMap className="mt-4" />
          </details>
          <p className="mt-6 max-w-[40ch] text-[19px] font-medium leading-[1.4] sm:text-[21px]">{EDUCATION_QUESTION}</p>
        </section>

        <section className="mt-20 grid gap-4 sm:grid-cols-2">
          <div className="print-break rounded-[var(--radius-card)] border border-white/12 p-6">
            <h3 className="text-[17px] font-semibold">Tu punto de partida</h3>
            <ul className="mt-3 grid gap-1.5 text-[15px] text-[var(--text-muted)]">
              {Object.values(report.context).map((c) => <li key={c}>{c}</li>)}
            </ul>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-faint)]">
              Lo usamos para ordenar opciones, nunca para descartarlas.
            </p>
          </div>
          <div className="print-break rounded-[var(--radius-card)] border border-white/12 p-6">
            <h3 className="text-[17px] font-semibold">Cómo se hizo este informe</h3>
            <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--text-muted)]">
              {report.engine.mode === "ia"
                ? "La IA interpretó tus respuestas y buscó carreras solo entre las del catálogo verificado."
                : "Las carreras salieron de las reglas del sistema."}{" "}
              {report.engine.note}{" "}
              Es una herramienta de exploración: no es un test psicométrico validado, ni un diagnóstico, ni reemplaza una
              orientación profesional.
            </p>
            <p className="mt-3 text-[12.5px] text-[var(--text-faint)]">
              {report.answeredCount} respuestas · metodología {report.methodologyVersion} · catálogo al{" "}
              {fmtDate(report.catalogVersion)}
              {models.length > 0 && ` · ${models.join(", ")}`}
            </p>
          </div>
        </section>


        {footer}
      </div>
    </main>
  );
}

function Themes({ title, items, strong = false }: { title: string; items: ProfileTheme[]; strong?: boolean }) {
  if (!items.length) return null;
  return (
    <div className="border-t border-white/12 pt-5">
      <h2 className="text-[14px] text-[var(--text-muted)]">{title}</h2>
      <ul className="mt-3 grid gap-3">
        {items.map((t) => (
          <li key={t.label}>
            <p className={strong ? "text-[20px] font-semibold leading-[1.45] tracking-[-0.01em]" : "text-[16.5px] font-semibold"}>
              {cap(t.label)}
            </p>
            {t.detail && <p className="mt-0.5 text-[14.5px] leading-relaxed text-[var(--text-muted)]">{t.detail}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function LevelsLegend() {
  return (
    <details className="no-print mt-4 text-[14px] text-[var(--text-muted)]">
      <summary className="cursor-pointer text-frost/80 underline decoration-white/25 underline-offset-4">
        Qué significa cada nivel
      </summary>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {Object.values(AFFINITY).map((a) => (
          <div key={a.label}>
            <dt className="font-semibold text-frost">{a.label}</dt>
            <dd>{a.meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function CareerCard({
  r,
  open = false,
  favorites,
  link,
}: {
  r: Recommendation;
  open?: boolean;
  favorites?: FavoritesCtl;
  link: boolean;
}) {
  const fav = favorites?.has(r.careerId) ?? false;
  return (
    <details open={open} className="glass print-card group rounded-[var(--radius-card)] p-6 sm:p-7">
      <summary className="print-keep flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <div>
          <p className="text-[13.5px] font-medium text-mint">{AFFINITY[r.level].label}</p>
          <h3 className="mt-1 text-[21px] font-semibold tracking-[-0.015em] sm:text-[24px]">{r.name}</h3>
          <p className="mt-1.5 max-w-[62ch] text-[15px] leading-relaxed text-[var(--text-muted)]">{r.why}</p>
        </div>
        <div className="no-print mt-1 flex shrink-0 items-center gap-3">
          {favorites && (
            <button
              type="button"
              aria-pressed={fav}
              aria-label={fav ? `Quitar ${r.name} de favoritas` : `Guardar ${r.name} como favorita`}
              title={fav ? "Quitar de favoritas" : "Guardar como favorita"}
              onClick={(e) => {
                e.preventDefault();
                favorites.toggle(r.careerId);
              }}
              className={`grid h-9 w-9 place-items-center rounded-full border transition-colors ${fav ? "border-mint/60 bg-mint/20 text-mint" : "border-white/15 text-[var(--text-faint)] hover:text-frost"}`}
            >
              <Star filled={fav} />
            </button>
          )}
          <span aria-hidden className="text-[22px] leading-none text-[var(--text-faint)] transition-transform group-open:rotate-45">+</span>
        </div>
      </summary>

      <div className="mt-6 grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-2">
        {r.matchingInterests.length > 0 && (
          <Block title="Lo que coincide con vos">
            <div className="flex flex-wrap gap-1.5">
              {r.matchingInterests.map((t) => (
                <span key={t} className="rounded-full bg-mint/15 px-3 py-1.5 text-[14px] text-mint">{t}</span>
              ))}
            </div>
          </Block>
        )}

        {r.evidence.length > 0 && (
          <Block title="Respuestas que lo respaldan">
            <ul className="grid gap-3">
              {r.evidence.map((e) => (
                <li key={e.itemId}>
                  <p className="text-[13px] leading-snug text-[var(--text-faint)]">{e.prompt}</p>
                  <p className="voice mt-0.5 text-[19px]">{e.answer}</p>
                  {e.note && <p className="mt-0.5 text-[13.5px] text-[var(--text-muted)]">{e.note}</p>}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {r.activities.length > 0 && (
          <Block title="Actividades que podrían atraerte">
            <List items={r.activities} />
            <p className="mt-2 text-[12.5px] text-[var(--text-faint)]">Orientativo. Las materias concretas dependen del plan de cada institución.</p>
          </Block>
        )}

        {r.misfits.length > 0 && <Block title="Lo que podría no encajar"><List items={r.misfits} /></Block>}
        {r.unknowns.length > 0 && <Block title="Qué conviene averiguar"><List items={r.unknowns} /></Block>}
        {r.related.length > 0 && (
          <Block title="Carreras relacionadas">
            <p className="text-[15px] text-[var(--text-muted)]">{r.related.map((x) => x.name).join(" · ")}</p>
          </Block>
        )}
      </div>

      <div className="mt-6 border-t border-white/10 pt-6">
        <h4 className="print-keep text-[14px] font-semibold text-frost/90">Dónde estudiarla</h4>
        <ul className="mt-3 grid gap-3">
          {r.institutions.map((inst) => (
            <li key={inst.institutionId} className="print-break rounded-[var(--radius-panel)] border border-white/10 bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="text-[16px] font-semibold">{inst.shortName}</p>
                <p className="text-[13px] text-[var(--text-faint)]">{inst.name}</p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[12.5px]">
                <Badge>{inst.sector === "publica" ? "Pública" : "Privada"}</Badge>
                {inst.matchesSector && <Badge tone="mint">Coincide con tu preferencia</Badge>}
                {inst.campusInZone && <Badge tone="mint">Tiene sede en tu zona</Badge>}
              </div>
              {inst.programs.map((pr) => (
                <div key={pr.officialName} className="mt-3">
                  <p className="text-[14.5px]">{pr.officialName}</p>
                  <p className="text-[12.5px] text-[var(--text-faint)]">
                    {[pr.degreeTitle && `Título: ${pr.degreeTitle}`, pr.durationText && `Duración: ${pr.durationText}`, ...pr.units, pr.modality && MODALITY[pr.modality]].filter(Boolean).join(" · ")}
                    {pr.startNote && ` · ${pr.startNote}`}
                    {pr.orientations.length > 0 && ` · Orientaciones: ${pr.orientations.join(", ")}`}
                  </p>
                  <a href={pr.source} target="_blank" rel="noreferrer" className="text-[12.5px] text-sky underline decoration-sky/30 underline-offset-4">
                    Fuente oficial, consultada el {fmtDate(pr.verifiedAt)}
                  </a>
                  {pr.toConfirm && (
                    <span className="ml-2 text-[12px] text-[var(--text-faint)]">· Duración y título a confirmar en la fuente</span>
                  )}
                </div>
              ))}
              {inst.campuses.length > 0 && (
                <p className="no-print mt-3 text-[12.5px] text-[var(--text-faint)]">
                  Sedes de la institución: {inst.campuses.map((c) => c.address).join(" · ")}. Todavía no verificamos en cuál se dicta esta carrera.
                </p>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--text-faint)]">
          {r.pendingData.length > 0 && <>Pendiente de verificar en la mayoría de las instituciones: {r.pendingData.join(", ")}. </>}
          Consultá siempre la fuente oficial.
        </p>
        {link && (
          <Link href={`/carreras/${r.careerId}`} className="no-print mt-4 inline-block text-[14px] text-sky underline decoration-sky/30 underline-offset-4">
            Ver la ficha completa de la carrera
          </Link>
        )}
      </div>
    </details>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="print-break">
      <h4 className="mb-2 text-[14px] font-semibold text-frost/90">{title}</h4>
      {children}
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-1.5 text-[15px] leading-relaxed text-[var(--text-muted)]">
      {items.map((x) => <li key={x}>{x}</li>)}
    </ul>
  );
}

function Badge({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "mint" }) {
  return (
    <span className={`rounded-full px-2.5 py-1 ${tone === "mint" ? "bg-mint/15 text-mint" : "bg-white/[0.08] text-frost/80"}`}>
      {children}
    </span>
  );
}

const MODALITY: Record<string, string> = { presencial: "Presencial", virtual: "A distancia", mixta: "Semipresencial" };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function fmtDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function Star({ filled }: { filled: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
    </svg>
  );
}
