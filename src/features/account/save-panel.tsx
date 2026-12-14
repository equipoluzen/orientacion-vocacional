"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { isMinor, SAVE_CONSENT } from "@/domain/consent";
import type { Report } from "@/domain/report/types";
import { loadSession, patchSession } from "@/features/assessment/session";
import { track } from "@/features/pilot/track";
import { api, type Me } from "./use-me";

type Phase = "idle" | "consent" | "saving" | "saved" | "error";

/**
 * Guardar el informe en la cuenta. Sin cuenta: lleva a /ingresar y vuelve acá
 * con ?guardar=1 (el informe sigue en la pestaña, no se vuelve a generar).
 */
export function SavePanel({
  me,
  report,
  onSaved,
}: {
  me: Me | null;
  report: Report;
  onSaved?: () => Promise<void> | void;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(() => (loadSession()?.savedId ? "saved" : "idle"));
  const [accepted, setAccepted] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const edad = loadSession()?.onboarding.edad ?? "18";
  const minor = isMinor(edad);

  async function save(withConsent: boolean) {
    const s = loadSession();
    if (!s) return;
    setPhase("saving");
    setMessage(null);
    const res = await api<{ id: string }>("/api/me/assessments", {
      method: "POST",
      body: JSON.stringify({
        onboarding: s.onboarding,
        responses: s.responses,
        aiTrace: s.aiTrace ?? [],
        report,
        ...(withConsent ? { consent: { accepted, guardianAck: guardian } } : {}),
      }),
    });
    if (res.ok) {
      patchSession({ savedId: res.data.id });
      track("save");
      await onSaved?.();
      setPhase("saved");
      return;
    }
    if (res.status === 409) {
      setPhase("consent");
      if (withConsent) setMessage(res.body?.reason === "guardian" ? "Falta confirmar que un adulto responsable lo sabe." : "Falta aceptar para poder guardar.");
      return;
    }
    if (res.status === 401) {
      router.push(`/ingresar?next=${encodeURIComponent("/explorar/informe?guardar=1")}`);
      return;
    }
    setPhase("error");
    setMessage(res.status === 429 ? "Muchos intentos seguidos. Probá de nuevo en un rato." : "No pudimos guardar tu informe. Probá de nuevo.");
  }

  async function switchAccount() {
    await api("/api/auth/signout", { method: "POST" });
    router.push(`/ingresar?next=${encodeURIComponent("/explorar/informe?guardar=1")}`);
  }

  // Vuelta del login con ?guardar=1: retomamos el guardado. No se guarda solo: la persona
  // confirma con un clic viendo en qué cuenta (evita guardar en una cuenta que no es la suya).
  useEffect(() => {
    if (!me?.user || phase !== "idle") return;
    const url = new URL(location.href);
    if (url.searchParams.get("guardar") !== "1") return;
    url.searchParams.delete("guardar");
    history.replaceState(null, "", url.pathname + url.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se dispara una vez al volver del login
    if (!me.user.hasConsent) setPhase("consent");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  if (!me) return null;

  // Sin cuentas de estudiantes (p. ej. en el piloto) no se ofrece guardar: el informe se descarga en PDF.
  if (!me.accounts) return null;

  if (phase === "saved") {
    return (
      <Panel>
        <p className="text-[16px] font-semibold">Tu informe quedó guardado.</p>
        <p className="mt-1 text-[14.5px] text-[var(--text-muted)]">
          Lo encontrás en Mi recorrido, junto con tus carreras favoritas. Si volvés a explorar, vas a poder comparar.
        </p>
        <LinkButton href="/mi-recorrido" variant="glass" className="mt-4">Ir a Mi recorrido</LinkButton>
      </Panel>
    );
  }

  if (phase === "consent") {
    return (
      <Panel>
        <p className="text-[17px] font-semibold">{SAVE_CONSENT.title}</p>
        <ul className="mt-3 grid gap-1.5 text-[14.5px] leading-relaxed text-[var(--text-muted)]">
          {SAVE_CONSENT.points.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <label className="mt-5 flex cursor-pointer gap-4">
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-sky)]" />
          <span className="text-[15px] leading-relaxed">{SAVE_CONSENT.accept}</span>
        </label>
        {minor && (
          <label className="mt-3 flex cursor-pointer gap-4">
            <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-sky)]" />
            <span className="text-[15px] leading-relaxed">{SAVE_CONSENT.guardian}</span>
          </label>
        )}
        {message && <p role="alert" className="mt-3 text-[14px] text-sky">{message}</p>}
        {me.user && <AccountLine email={me.user.email} onSwitch={switchAccount} />}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="liquid" disabled={!accepted || (minor && !guardian)} onClick={() => save(true)}>
            Guardar mi informe
          </Button>
          <Link href="/privacidad" target="_blank" className="text-[14px] text-[var(--text-muted)] underline decoration-white/25 underline-offset-4">
            Cómo cuidamos tus datos
          </Link>
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <p className="text-[16px] font-semibold">¿Querés guardar este informe?</p>
      <p className="mt-1 max-w-[56ch] text-[14.5px] leading-relaxed text-[var(--text-muted)]">
        Con una cuenta podés volver a verlo, marcar carreras favoritas y comparar cómo cambian tus resultados si volvés a
        explorar. Es opcional.
      </p>
      {message && <p role="alert" className="mt-3 text-[14px] text-sky">{message}</p>}
      {me.user && <AccountLine email={me.user.email} onSwitch={switchAccount} />}
      <div className="mt-4">
        {me.user ? (
          <Button variant="liquid" disabled={phase === "saving"} onClick={() => (me.user!.hasConsent ? save(false) : setPhase("consent"))}>
            {phase === "saving" ? "Guardando…" : "Guardar en mi recorrido"}
          </Button>
        ) : (
          <LinkButton href={`/ingresar?next=${encodeURIComponent("/explorar/informe?guardar=1")}`} variant="liquid">
            Crear cuenta o entrar para guardar
          </LinkButton>
        )}
      </div>
    </Panel>
  );
}

function AccountLine({ email, onSwitch }: { email: string | null; onSwitch: () => void }) {
  return (
    <p className="mt-3 text-[14px] text-[var(--text-muted)]">
      Se guarda en la cuenta <span className="text-frost">{email ?? "sin mail"}</span>.{" "}
      <button type="button" onClick={onSwitch} className="underline decoration-white/25 underline-offset-4 hover:text-frost">
        ¿No es la tuya?
      </button>
    </p>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="glass no-print mt-16 rounded-[var(--radius-card)] p-6 sm:p-7">{children}</div>;
}
