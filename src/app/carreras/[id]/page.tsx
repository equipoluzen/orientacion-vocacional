import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import { CATALOG, CAREER_BY_ID, INSTITUTION_BY_ID, programsOf } from "@/domain/catalog/catalog";
import { STUDY_FIELDS } from "@/domain/catalog/study-fields";
import { pendingFor } from "@/domain/matching/match";
import { CareerFavorite } from "@/features/account/career-favorite";
import { ThemePicker } from "@/features/theme/theme-picker";

/** Ficha de carrera: todas sus ofertas del catálogo verificado, con fuente y fecha. */
export function generateStaticParams() {
  return CATALOG.careers.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: PageProps<"/carreras/[id]">): Promise<Metadata> {
  const c = CAREER_BY_ID.get((await params).id);
  return { title: c?.name ?? "Carrera" };
}

const SHOW_JOURNEY =
  process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1" && process.env.STUDENT_ACCOUNTS === "1" && Boolean(process.env.SUPABASE_URL);

const MODALITY: Record<string, string> = { presencial: "Presencial", virtual: "A distancia", mixta: "Semipresencial" };
const ZONE: Record<string, string> = { caba: "CABA", gba_norte: "GBA Norte", gba_oeste: "GBA Oeste", gba_sur: "GBA Sur", otra: "Otra zona" };

function fmt(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Next 16: leer `params` fuera de un <Suspense> bloquea la navegación instantánea.
 * El esqueleto (horizonte) se muestra al toque; la ficha, en cuanto resuelve.
 */
export default function Page({ params }: PageProps<"/carreras/[id]">) {
  return (
    <Suspense fallback={<main className="relative min-h-[100svh]"><Horizon intensity={0.7} /></main>}>
      <CareerContent params={params} />
    </Suspense>
  );
}

async function CareerContent({ params }: { params: PageProps<"/carreras/[id]">["params"] }) {
  const career = CAREER_BY_ID.get((await params).id);
  if (!career) notFound();

  const programs = programsOf(career.id);
  const byInst = new Map<string, typeof programs>();
  for (const p of programs) byInst.set(p.institutionId, [...(byInst.get(p.institutionId) ?? []), p]);
  const fields = STUDY_FIELDS.filter((f) => career.fields.includes(f.id));
  const isProf = career.levels.includes("profesorado");
  const related = CATALOG.careers
    .filter((c) => c.id !== career.id && c.fields.some((f) => career.fields.includes(f)) && c.levels.includes("profesorado") === isProf)
    .sort((a, b) => b.institutionIds.length - a.institutionIds.length)
    .slice(0, 6);
  const pending = pendingFor(career.id);

  return (
    <main className="relative">
      <section className="relative overflow-hidden px-5 pb-28 pt-6 sm:px-8 sm:pb-36">
        <Horizon intensity={0.7} />
        <header className="relative z-10 mx-auto flex max-w-4xl items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-5">
            <ThemePicker />
            {SHOW_JOURNEY && <Link href="/mi-recorrido" className="text-[14px] text-[var(--text-muted)] hover:text-frost">Mi recorrido</Link>}
          </div>
        </header>
        <div className="relative z-10 mx-auto max-w-4xl pt-14 sm:pt-20">
          <p className="text-[14px] text-[var(--text-muted)]">Ficha de carrera</p>
          <h1 className="display mt-2 text-[38px] sm:text-[56px]">{career.name}</h1>
          <p className="mt-4 text-[15.5px] text-[var(--text-muted)]">
            Se dicta en {byInst.size} {byInst.size === 1 ? "institución" : "instituciones"} del catálogo de CABA y GBA.
          </p>
          <div className="mt-6"><CareerFavorite careerId={career.id} name={career.name} /></div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-5 pb-24 sm:px-8">
        {fields.length > 0 && (
          <section>
            <h2 className="text-[14px] text-[var(--text-muted)]">De qué se trata el área</h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2">
              {fields.map((f) => (
                <li key={f.id} className="border-t border-white/12 pt-4">
                  <p className="text-[17px] font-semibold">{f.name}</p>
                  <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--text-muted)]">{f.summary}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-[var(--text-faint)]">
              Descripción general del área (clasificación editorial), no de un plan de estudios concreto.
            </p>
          </section>
        )}

        <section className="mt-14">
          <h2 className="display text-[26px] sm:text-[32px]">Dónde estudiarla</h2>
          <ul className="mt-6 grid gap-4">
            {[...byInst].map(([instId, progs]) => {
              const inst = INSTITUTION_BY_ID.get(instId)!;
              const sedes = inst.campuses.filter((c) => c.role === "sede");
              return (
                <li key={instId} className="glass rounded-[var(--radius-card)] p-6">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="text-[18px] font-semibold">{inst.shortName}</p>
                    <p className="text-[13.5px] text-[var(--text-faint)]">{inst.name}</p>
                    <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[12.5px] text-frost/80">
                      {inst.sector === "publica" ? "Pública" : "Privada"}
                    </span>
                  </div>
                  {progs.map((p) => (
                    <div key={p.id} className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-[15.5px]">{p.displayName}</p>
                      <dl className="mt-2 grid gap-x-6 gap-y-1 text-[13.5px] sm:grid-cols-2">
                        <Field k="Título" v={p.degreeTitle} />
                        <Field k="Duración" v={p.durationText} />
                        <Field k="Modalidad" v={p.modality && MODALITY[p.modality]} />
                        <Field k="Unidad académica" v={p.units.map((u) => u.name).join(" · ")} />
                        {p.orientations.length > 0 && <Field k="Orientaciones" v={p.orientations.join(", ")} />}
                        {p.startNote && <Field k="Nota" v={p.startNote} />}
                      </dl>
                      <p className="mt-2 text-[12.5px]">
                        <a href={p.source} target="_blank" rel="noreferrer" className="text-sky underline decoration-sky/30 underline-offset-4">
                          Fuente oficial, consultada el {fmt(p.verifiedAt)}
                        </a>
                        {p.toConfirm && <span className="ml-2 text-[var(--text-faint)]">· Duración y título a confirmar en la fuente</span>}
                      </p>
                    </div>
                  ))}
                  {sedes.length > 0 && (
                    <p className="mt-4 text-[12.5px] leading-relaxed text-[var(--text-faint)]">
                      Sedes de la institución: {sedes.map((c) => `${c.address} (${ZONE[c.zone] ?? c.zone})`).join(" · ")}. Todavía no verificamos en cuál se dicta esta carrera.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {pending.length > 0 && (
            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-faint)]">
              Pendiente de verificar en la mayoría de las ofertas: {pending.join(", ")}. Antes de decidir, consultá la fuente oficial.
            </p>
          )}
        </section>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="text-[17px] font-semibold">Carreras del mismo campo</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {related.map((c) => (
                <li key={c.id}>
                  <Link href={`/carreras/${c.id}`} className="inline-block rounded-full border border-white/14 px-4 py-2 text-[14px] hover:bg-white/[0.08]">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-16 flex flex-wrap gap-3">
          <LinkButton href="/explorar" variant="liquid">Hacer el test</LinkButton>
        </div>
      </div>
    </main>
  );
}

function Field({ k, v }: { k: string; v?: string | false }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-[var(--text-faint)]">{k}:</dt>
      <dd className={v ? "text-frost/90" : "text-[var(--text-faint)]"}>{v || "pendiente"}</dd>
    </div>
  );
}
