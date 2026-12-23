"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { FacetKey } from "@/domain/methodology/dimensions";
import type { Answer, Item, ResponseRecord } from "@/domain/methodology/types";
import { requestNext } from "./engine-client";
import { CARE_RESOURCES } from "./care-resources";
import { AreasStep } from "./areas-step";
import { FlowShell } from "./flow-shell";
import { QuestionView } from "./question-view";
import { loadSession, saveSession, type SessionState } from "./session";
import { track } from "@/features/pilot/track";

type Progress = { overall: number; dimensions: { id: string; label: string; ratio: number }[] };

/** Una línea tranquila en lugar de una barra de progreso. */
function mood(overall: number) {
  if (overall < 0.25) return "Sin apuro. Esto no tiene respuestas correctas.";
  if (overall < 0.6) return "Vamos bien. Seguí contando como te salga.";
  if (overall < 0.9) return "Ya tenemos bastante. Un poco más y armamos tu mapa.";
  return "Casi listo.";
}

export function Runner() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [care, setCare] = useState(false);
  const [ownWords, setOwnWords] = useState(false);
  const [closing, setClosing] = useState(false); // ya no hay preguntas: falta "¿ya tenías algo en mente?"

  const advance = useCallback(
    async (s: SessionState) => {
      try {
        const data = await requestNext(s);
        const next: SessionState = {
          ...s,
          responses: data.responses,
          aiTrace: [...(s.aiTrace ?? []), ...data.trace].slice(-80),
        };
        if (data.wellbeing) setCare(true);
        setOwnWords(Boolean(data.aiActive));
        setProgress(data.progress);
        if (data.step.type === "done") {
          saveSession(next);
          setSession(next);
          setItem(null);
          setClosing(true);
          setBusy(false);
          return;
        }
        saveSession(next);
        setSession(next);
        setClosing(false);
        setItem(data.step.item);
        setBusy(false);
      } catch (e) {
        setSession(s);
        setError(
          e instanceof Error && e.message === "429"
            ? "Vamos un poco rápido. Esperá unos segundos y tocá Reintentar."
            : "No pudimos cargar la siguiente pregunta. Revisá tu conexión e intentá de nuevo.",
        );
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    const s = loadSession();
    if (!s) {
      router.replace("/explorar");
      return;
    }
    if (s.finished) {
      router.replace("/explorar/informe");
      return;
    }
    // advance solo actualiza estado después del fetch (asíncrono); falso positivo de la regla.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void advance(s);
  }, [advance, router]);

  /** Acciones del usuario: marcan "ocupado" y piden el siguiente paso. */
  function go(s: SessionState) {
    setBusy(true);
    setError(null);
    void advance(s);
  }

  function answer(a: Answer) {
    if (!session || !item) return;
    const rec: ResponseRecord = {
      itemId: item.id,
      itemVersion: item.version,
      answer: a,
      ...(item.generated ? { generatedItem: item } : {}),
    };
    track("answer", { position: session.responses.length + 1, itemId: item.id });
    go({ ...session, responses: [...session.responses, rec] });
  }

  function finish(areasConocidas: FacetKey[]) {
    if (!session) return;
    saveSession({ ...session, onboarding: { ...session.onboarding, areasConocidas }, finished: true });
    track("finish", { position: session.responses.length, meta: { answered: session.responses.length } });
    router.push("/explorar/informe");
  }

  function back() {
    if (!session || session.responses.length === 0) return;
    track("back", { position: session.responses.length - 1 });
    go({ ...session, responses: session.responses.slice(0, -1) });
  }

  const intensity = 0.12 + (progress?.overall ?? 0) * 0.88;

  return (
    <FlowShell
      intensity={intensity}
      aside={
        <Button variant="ghost" className="px-0" disabled={busy || !session?.responses.length} onClick={back}>
          Volver
        </Button>
      }
    >
      {/* Sin barras por dimensión (v0.3): no tiene que sentirse como un cuestionario que se completa.
          El avance se ve en el horizonte, que se ilumina a medida que la persona cuenta más. */}
      {progress && !closing && (
        <p className="mb-8 text-[13px] text-[var(--text-faint)]" aria-live="polite">
          {mood(progress.overall)}
        </p>
      )}

      {care && (
        <div role="status" className="glass rise mb-8 rounded-[var(--radius-panel)] p-5">
          <p className="text-[15px] leading-relaxed">
            Gracias por contarnos. Si estás pasando un momento difícil, no tenés que atravesarlo solo o sola: hablalo con un
            adulto de confianza o llamá gratis a estas líneas.
          </p>
          <ul className="mt-3 grid gap-1 text-[15px]">
            {CARE_RESOURCES.map((r) => (
              <li key={r.phone}>
                <a href={`tel:${r.phone.replace(/\D/g, "")}`} className="font-semibold text-mint underline underline-offset-4">{r.phone}</a>{" "}
                <span className="text-[var(--text-muted)]">{r.label}</span>
              </li>
            ))}
          </ul>
          <Button variant="ghost" className="mt-2 px-0" onClick={() => setCare(false)}>Seguir</Button>
        </div>
      )}

      {error && (
        <div role="alert" className="glass mb-6 rounded-[var(--radius-panel)] p-5">
          <p className="text-[15px]">{error}</p>
          <Button variant="liquid" className="mt-4" onClick={() => session && go(session)}>Reintentar</Button>
        </div>
      )}

      {closing && !error ? (
        <div className={busy ? "pointer-events-none opacity-60" : ""}>
          <AreasStep initial={session?.onboarding.areasConocidas ?? []} onDone={finish} />
        </div>
      ) : item ? (
        <div className={busy ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"}>
          <QuestionView
            key={`${item.id}-${session?.responses.length}`}
            item={item}
            busy={busy}
            ownWords={ownWords}
            onAnswer={answer}
          />
        </div>
      ) : (
        !error && <p className="voice mt-20 text-center text-[28px] text-[var(--text-muted)]">Un segundo…</p>
      )}
    </FlowShell>
  );
}
