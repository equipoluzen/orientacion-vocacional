"use client";

import Link from "next/link";
import { safeNext } from "@/domain/safe-next";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FlowShell } from "@/features/assessment/flow-shell";
import { fetchMe } from "@/features/account/use-me";

/** Pantalla de clave del piloto: cada grupo (colegio, curso) tiene la suya. */
export function AccessGate() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    const res = await fetch("/api/pilot/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (res?.ok) {
      await fetchMe(true);
      location.href = next;
      return;
    }
    setBusy(false);
    setError(true);
  }

  return (
    <FlowShell intensity={0.25} aside={<span />}>
      <div className="rise max-w-[44ch]">
        <p className="text-[14px] text-[var(--text-muted)]">Prueba piloto</p>
        <h1 className="display mt-2 text-[34px] sm:text-[46px]">Ingresá la clave de tu grupo.</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-muted)]">
          Por ahora la herramienta está abierta solo para los grupos que participan de la prueba. La clave te la da quien
          organiza la actividad.
        </p>
        <form onSubmit={submit} className="mt-8 grid gap-3">
          <label htmlFor="code" className="text-[15px] font-semibold">Clave</label>
          <input
            id="code"
            autoComplete="off"
            autoCapitalize="none"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-white/14 bg-white/[0.05] px-4 py-3.5 text-[17px] focus:border-sky/60 focus:outline-none"
          />
          <Button variant="liquid" type="submit" disabled={busy || !code.trim()} className="mt-2">
            {busy ? "Verificando…" : "Entrar"}
          </Button>
        </form>
        {error && <p role="alert" className="mt-4 text-[14.5px] text-sky">Esa clave no es válida. Revisala con quien organiza la prueba.</p>}
        <p className="mt-10 text-[14px] text-[var(--text-faint)]">
          ¿Sos madre, padre o tutor?{" "}
          <Link href="/piloto/adultos" className="underline decoration-white/25 underline-offset-4">Información para adultos responsables</Link>
        </p>
      </div>
    </FlowShell>
  );
}
