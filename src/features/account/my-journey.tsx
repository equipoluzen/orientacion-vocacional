"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import type { AffinityLevel } from "@/domain/report/types";
import { STATIC_MODE } from "@/features/assessment/engine-client";
import { fmtDate } from "@/features/report/report-document";
import { api, fetchMe, useMe } from "./use-me";
import { ThemePicker } from "@/features/theme/theme-picker";

type Summary = {
  id: string;
  finishedAt: string;
  mode: "ia" | "reglas";
  top: { careerId: string; name: string; level: AffinityLevel }[];
  discovery: { careerId: string; name: string }[];
  summary: string;
};
type Favorite = { careerKey: string; name: string; institutions: number; savedAt: string };

/** Mi recorrido: historial de informes, comparación, favoritas y control de los datos. */
export function MyJourney() {
  const router = useRouter();
  const [me] = useMe();
  const [items, setItems] = useState<Summary[] | null>(null);
  const [favs, setFavs] = useState<Favorite[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!me?.user) return;
    (async () => {
      const [a, f] = await Promise.all([
        api<{ assessments: Summary[] }>("/api/me/assessments"),
        api<{ favorites: Favorite[] }>("/api/me/favorites"),
      ]);
      if (!a.ok || !f.ok) return setFailed(true);
      setItems(a.data.assessments);
      setFavs(f.data.favorites);
    })();
  }, [me]);

  async function signOut() {
    await api("/api/auth/signout", { method: "POST" });
    await fetchMe(true);
    router.replace("/");
  }

  async function removeAssessment(id: string) {
    if (!confirm("¿Borrar este informe? No se puede deshacer.")) return;
    const r = await api(`/api/me/assessments/${id}`, { method: "DELETE" });
    if (r.ok) setItems((xs) => xs?.filter((x) => x.id !== id) ?? null);
  }

  async function removeFavorite(key: string) {
    const r = await api("/api/me/favorites", { method: "DELETE", body: JSON.stringify({ careerKey: key }) });
    if (r.ok) setFavs((xs) => xs?.filter((x) => x.careerKey !== key) ?? null);
  }

  if (STATIC_MODE || (me && !me.accounts)) {
    return (
      <Shell>
        <h1 className="display text-[40px] sm:text-[56px]">Mi recorrido</h1>
        <p className="mt-4 max-w-[52ch] text-[16px] text-[var(--text-muted)]">
          Esta versión no guarda resultados. Hacé el test y descargá tu informe en PDF.
        </p>
        <LinkButton href="/explorar" variant="liquid" className="mt-8">Empezar a explorar</LinkButton>
        {me?.persistence && (
          <p className="mt-10 text-[14px] text-[var(--text-faint)]">
            ¿Sos del equipo?{" "}
            <Link href={me.user?.isAdmin ? "/admin/piloto" : "/ingresar?next=/admin/piloto"} className="underline underline-offset-4 hover:text-frost">
              {me.user?.isAdmin ? "Ver métricas del piloto" : "Entrar al panel"}
            </Link>
          </p>
        )}
      </Shell>
    );
  }

  if (me && !me.user) {
    return (
      <Shell>
        <h1 className="display text-[40px] sm:text-[56px]">Mi recorrido</h1>
        <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-[var(--text-muted)]">
          Acá vas a ver tus informes guardados, tus carreras favoritas y cómo cambian tus resultados con el tiempo.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <LinkButton href="/ingresar?next=/mi-recorrido" variant="liquid">Entrar</LinkButton>
          <LinkButton href="/explorar" variant="glass">Hacer el test sin cuenta</LinkButton>
        </div>
      </Shell>
    );
  }

  return (
    <Shell
      right={
        me?.user && (
          <div className="flex items-center gap-4 text-[14px]">
            {me.user.isAdmin && <Link href="/admin/piloto" className="text-[var(--text-muted)] hover:text-frost">Métricas</Link>}
            <span className="hidden text-[var(--text-faint)] sm:inline">{me.user.email}</span>
            <button type="button" onClick={signOut} className="text-[var(--text-muted)] hover:text-frost">Salir</button>
          </div>
        )
      }
    >
      <h1 className="display text-[40px] sm:text-[56px]">Mi recorrido</h1>
      {failed && <p role="alert" className="mt-6 text-sky">No pudimos cargar tus datos. Recargá la página.</p>}
      {!items && !failed && <p className="voice mt-10 text-[24px] text-[var(--text-muted)]">Cargando…</p>}

      {items && (
        <>
          {items.length >= 2 && <Compare items={items} />}

          <section className="mt-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="display text-[26px] sm:text-[32px]">Tus exploraciones</h2>
              <LinkButton href="/explorar" variant="glass">Explorar de nuevo</LinkButton>
            </div>
            {items.length === 0 ? (
              <div className="mt-6 rounded-[var(--radius-card)] border border-white/12 p-6">
                <p className="text-[16px]">Todavía no guardaste ningún informe.</p>
                <p className="mt-1 text-[14.5px] text-[var(--text-muted)]">Hacé el test y, al final, tocá “Guardar en mi recorrido”.</p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-4">
                {items.map((a, i) => (
                  <li key={a.id} className="glass rounded-[var(--radius-card)] p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[14px] text-[var(--text-muted)]">
                        {fmtDate(a.finishedAt)} {i === 0 && <span className="ml-2 rounded-full bg-mint/15 px-2.5 py-0.5 text-[12.5px] text-mint">La más reciente</span>}
                      </p>
                      <p className="text-[12.5px] text-[var(--text-faint)]">{a.mode === "ia" ? "Con IA" : "Con reglas"}</p>
                    </div>
                    <p className="voice mt-3 line-clamp-2 max-w-[56ch] text-[21px] leading-snug">{a.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {a.top.map((c) => (
                        <span key={c.careerId} className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[13.5px] text-frost/90">{c.name}</span>
                      ))}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center gap-4">
                      <LinkButton href={`/mi-recorrido/informe?id=${a.id}`} variant="glass">Ver informe</LinkButton>
                      <button type="button" onClick={() => removeAssessment(a.id)} className="text-[14px] text-[var(--text-faint)] hover:text-frost">
                        Borrar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-16">
            <h2 className="display text-[26px] sm:text-[32px]">Carreras favoritas</h2>
            {!favs?.length ? (
              <p className="mt-4 text-[15px] text-[var(--text-muted)]">
                Marcá con la estrella las carreras de tu informe que quieras seguir mirando.
              </p>
            ) : (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {favs.map((f) => (
                  <li key={f.careerKey} className="flex items-start justify-between gap-3 rounded-[var(--radius-panel)] border border-white/12 p-5">
                    <div>
                      <Link href={`/carreras/${f.careerKey}`} className="text-[16.5px] font-semibold hover:text-sky">{f.name}</Link>
                      <p className="mt-1 text-[13px] text-[var(--text-faint)]">
                        En {f.institutions} {f.institutions === 1 ? "institución" : "instituciones"} del catálogo
                      </p>
                    </div>
                    <button type="button" onClick={() => removeFavorite(f.careerKey)} className="text-[13.5px] text-[var(--text-faint)] hover:text-frost" aria-label={`Quitar ${f.name}`}>
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MyData />
        </>
      )}
    </Shell>
  );
}

/** Compara dos informes guardados: qué se mantiene, qué aparece y qué deja de aparecer. */
function Compare({ items }: { items: Summary[] }) {
  const [newer, setNewer] = useState(items[0].id);
  const [older, setOlder] = useState(items[1].id);
  const a = items.find((x) => x.id === older)!;
  const b = items.find((x) => x.id === newer)!;

  const diff = useMemo(() => {
    const names = (s: Summary) => new Map([...s.top, ...s.discovery].map((c) => [c.careerId, c.name]));
    const na = names(a);
    const nb = names(b);
    return {
      both: [...nb].filter(([k]) => na.has(k)).map(([, n]) => n),
      added: [...nb].filter(([k]) => !na.has(k)).map(([, n]) => n),
      gone: [...na].filter(([k]) => !nb.has(k)).map(([, n]) => n),
    };
  }, [a, b]);

  const select =
    "rounded-[var(--radius-control)] border border-white/14 bg-graphite px-3 py-2 text-[14px] text-frost focus:border-sky/60 focus:outline-none";

  return (
    <section className="glass mt-10 rounded-[var(--radius-card)] p-6 sm:p-7" aria-labelledby="cmp">
      <h2 id="cmp" className="text-[19px] font-semibold">Cómo cambiaron tus resultados</h2>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-[14px] text-[var(--text-muted)]">
        <span>Del</span>
        <select className={select} value={older} onChange={(e) => setOlder(e.target.value)} aria-label="Informe anterior">
          {items.filter((x) => x.id !== newer).map((x) => <option key={x.id} value={x.id}>{fmtDate(x.finishedAt)}</option>)}
        </select>
        <span>al</span>
        <select className={select} value={newer} onChange={(e) => setNewer(e.target.value)} aria-label="Informe posterior">
          {items.filter((x) => x.id !== older).map((x) => <option key={x.id} value={x.id}>{fmtDate(x.finishedAt)}</option>)}
        </select>
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <DiffCol title="Se mantienen" tone="mint" items={diff.both} empty="Ninguna se repite." />
        <DiffCol title="Aparecen" tone="sky" items={diff.added} empty="No aparecen nuevas." />
        <DiffCol title="Dejan de aparecer" tone="faint" items={diff.gone} empty="No se fue ninguna." />
      </div>
      {diff.both.length > 0 && (
        <p className="mt-5 text-[13.5px] leading-relaxed text-[var(--text-faint)]">
          Las que se mantienen en distintos momentos suelen ser las que más vale la pena investigar.
        </p>
      )}
    </section>
  );
}

function DiffCol({ title, items, empty, tone }: { title: string; items: string[]; empty: string; tone: "mint" | "sky" | "faint" }) {
  const color = { mint: "text-mint", sky: "text-sky", faint: "text-[var(--text-faint)]" }[tone];
  return (
    <div>
      <h3 className={`text-[14px] font-semibold ${color}`}>{title}</h3>
      {items.length ? (
        <ul className="mt-2 grid gap-1.5 text-[15px]">{items.map((n) => <li key={n}>{n}</li>)}</ul>
      ) : (
        <p className="mt-2 text-[14px] text-[var(--text-faint)]">{empty}</p>
      )}
    </div>
  );
}

function MyData() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  async function deleteAccount() {
    setBusy(true);
    const r = await api("/api/me/account", { method: "DELETE" });
    setBusy(false);
    if (!r.ok) return setErr(true);
    await fetchMe(true);
    router.replace("/?cuenta=eliminada");
  }

  return (
    <section className="mt-16 rounded-[var(--radius-card)] border border-white/12 p-6 sm:p-7">
      <h2 className="text-[19px] font-semibold">Tus datos</h2>
      <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-[var(--text-muted)]">
        Guardamos tus informes, tus respuestas y tus favoritas, asociados a tu mail. Nada se usa para publicidad. Las
        evaluaciones se borran solas al año.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href="/api/me/export" className="glass inline-flex items-center rounded-full px-6 py-3 text-[15px] hover:bg-white/10" download>
          Descargar mis datos
        </a>
        {!confirming && (
          <Button variant="ghost" onClick={() => setConfirming(true)}>Eliminar mi cuenta</Button>
        )}
      </div>
      {confirming && (
        <div className="mt-5 rounded-[var(--radius-panel)] border border-sky/30 bg-sky/[0.06] p-5">
          <p className="text-[15px] leading-relaxed">
            Se borran tu cuenta, todos tus informes, respuestas y favoritas. <strong>No se puede deshacer.</strong> Para
            confirmar, escribí <span className="font-semibold">ELIMINAR</span>.
          </p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Escribí ELIMINAR para confirmar"
            className="mt-3 w-full max-w-xs rounded-[var(--radius-control)] border border-white/14 bg-white/[0.05] px-4 py-2.5 text-[15px] focus:border-sky/60 focus:outline-none"
          />
          {err && <p role="alert" className="mt-2 text-[14px] text-sky">No se pudo eliminar. Probá de nuevo.</p>}
          <div className="mt-4 flex gap-3">
            <Button variant="liquid" disabled={typed.trim().toUpperCase() !== "ELIMINAR" || busy} onClick={deleteAccount}>
              {busy ? "Eliminando…" : "Eliminar definitivamente"}
            </Button>
            <Button variant="ghost" onClick={() => { setConfirming(false); setTyped(""); }}>Cancelar</Button>
          </div>
        </div>
      )}
    </section>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <main className="relative min-h-[100svh]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[60svh]">
        <Horizon intensity={0.45} />
      </div>
      <header className="relative z-10 mx-auto flex max-w-4xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <Wordmark />
        <div className="flex items-center gap-5">
          <ThemePicker />
          {right}
        </div>
      </header>
      <div className="relative z-10 mx-auto max-w-4xl px-5 pb-24 pt-14 sm:px-8 sm:pt-20">{children}</div>
    </main>
  );
}

