"use client";

import Link from "next/link";
import { safeNext } from "@/domain/safe-next";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FlowShell } from "@/features/assessment/flow-shell";
import { STATIC_MODE } from "@/features/assessment/engine-client";
import { api, fetchMe, useMe } from "./use-me";

const ERRORS: Record<string, string> = {
  invalid_email: "Revisá el mail: parece que tiene un error.",
  send_failed: "No pudimos mandar el código. Revisá el mail o probá en un rato.",
  rate_limited: "Pediste varios códigos seguidos. Esperá unos minutos y probá de nuevo.",
  invalid_code: "El código tiene que ser de 6 números.",
  wrong_or_expired_code: "Ese código no es válido o ya venció. Pedí uno nuevo.",
  network: "Parece que no hay conexión. Probá de nuevo.",
  link: "El link del mail no funcionó o ya se usó. Pedí un código nuevo.",
  google: "No se pudo entrar con Google. Probá con tu mail.",
};

/** Entrar o crear cuenta: código de un solo uso por mail (sin contraseña) o Google. */
export function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [me] = useMe();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const res = await api("/api/auth/code", { method: "POST", body: JSON.stringify({ email, next }) });
    setBusy(false);
    if (res.ok) setStep("code");
    else setError(res.error);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await api("/api/auth/verify", { method: "POST", body: JSON.stringify({ email, code: code.replace(/\D/g, "") }) });
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    await fetchMe(true);
    router.replace(next);
  }

  if (STATIC_MODE || (me && !me.persistence)) {
    return (
      <FlowShell intensity={0.3}>
        <h1 className="display text-[34px] sm:text-[46px]">Cuentas: próximamente</h1>
        <p className="mt-4 max-w-[50ch] text-[16px] leading-relaxed text-[var(--text-muted)]">
          Esta versión no guarda resultados. Podés hacer el test completo y descargar tu informe en PDF.
        </p>
        <Link href="/explorar" className="mt-8 text-sky underline underline-offset-4">Empezar a explorar</Link>
      </FlowShell>
    );
  }

  if (me?.user) {
    return (
      <FlowShell intensity={0.3}>
        <h1 className="display text-[34px] sm:text-[46px]">Ya entraste.</h1>
        <p className="mt-3 text-[16px] text-[var(--text-muted)]">Con {me.user.email}.</p>
        <Button variant="liquid" className="mt-8 self-start" onClick={() => router.replace(next)}>Seguir</Button>
      </FlowShell>
    );
  }

  const field =
    "w-full rounded-[var(--radius-control)] border border-white/14 bg-white/[0.05] px-4 py-3.5 text-[17px] placeholder:text-[var(--text-faint)] focus:border-sky/60 focus:outline-none";

  return (
    <FlowShell intensity={0.3}>
      <div className="rise max-w-[46ch]">
        <h1 className="display text-[34px] sm:text-[46px]">{step === "email" ? "Entrá o creá tu cuenta." : "Revisá tu mail."}</h1>

        {step === "email" ? (
          <>
            <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-muted)]">
              Sin contraseña: te mandamos un código de 6 números. Si es la primera vez, la cuenta se crea sola. Tu mail solo
              se usa para entrar.
            </p>
            <form onSubmit={sendCode} className="mt-8 grid gap-3">
              <label htmlFor="email" className="text-[15px] font-semibold">Tu mail</label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@mail.com"
                className={field}
              />
              <Button variant="liquid" type="submit" disabled={busy || !email.includes("@")} className="mt-2">
                {busy ? "Enviando…" : "Mandarme el código"}
              </Button>
            </form>
            {me?.google && (
              <>
                <div className="my-6 flex items-center gap-3 text-[13px] text-[var(--text-faint)]">
                  <span className="h-px flex-1 bg-white/20" /> o <span className="h-px flex-1 bg-white/20" />
                </div>
                <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="glass inline-flex w-full items-center justify-center gap-3 rounded-full px-6 py-3 text-[15px] hover:bg-white/10">
                  <GoogleMark /> Seguir con Google
                </a>
              </>
            )}
          </>
        ) : (
          <>
            <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-muted)]">
              Te mandamos un código a <span className="text-frost">{email}</span>. Puede tardar un minuto; mirá también en
              spam o promociones.
            </p>
            <form onSubmit={verify} className="mt-8 grid gap-3">
              <label htmlFor="code" className="text-[15px] font-semibold">Código</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]*"
                maxLength={12}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className={`${field} tracking-[0.3em]`}
              />
              <Button variant="liquid" type="submit" disabled={busy || code.replace(/\D/g, "").length < 6} className="mt-2">
                {busy ? "Verificando…" : "Entrar"}
              </Button>
            </form>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
              <button type="button" className="text-[var(--text-muted)] underline decoration-white/25 underline-offset-4" disabled={busy} onClick={() => sendCode()}>
                Mandar otro código
              </button>
              <button type="button" className="text-[var(--text-muted)] underline decoration-white/25 underline-offset-4" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
                Usar otro mail
              </button>
            </div>
          </>
        )}

        {error && <p role="alert" className="mt-5 text-[14.5px] text-sky">{ERRORS[error] ?? "Algo salió mal. Probá de nuevo."}</p>}

        <p className="mt-10 text-[13.5px] leading-relaxed text-[var(--text-faint)]">
          Crear una cuenta es opcional: el test y el informe funcionan sin ella.{" "}
          <Link href="/privacidad" className="underline decoration-white/25 underline-offset-4">Cómo cuidamos tus datos</Link>
        </p>
      </div>
    </FlowShell>
  );
}



function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
