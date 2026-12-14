"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SURVEY, type Feedback } from "@/domain/pilot";
import { loadSession } from "@/features/assessment/session";
import { track } from "./track";

type Scores = Partial<Record<(typeof SURVEY)[number]["key"], number>>;

/** Encuesta breve del piloto, al final del informe. Todo opcional. */
export function PilotSurvey() {
  const [scores, setScores] = useState<Scores>({});
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const s = loadSession();
  if (!s?.pilot || !s.runId) return null;

  async function send() {
    setState("sending");
    const body: Feedback = { runId: s!.runId!, ...scores, ...(comment.trim() ? { comment: comment.trim().slice(0, 600) } : {}) };
    const res = await fetch("/api/pilot/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) {
      track("feedback");
      setState("done");
    } else setState("error");
  }

  if (state === "done") {
    return (
      <section className="glass no-print mt-16 rounded-[var(--radius-card)] p-6 sm:p-7">
        <p className="text-[17px] font-semibold">¡Gracias! Tu opinión nos ayuda a mejorar la herramienta.</p>
      </section>
    );
  }

  return (
    <section className="glass no-print mt-16 rounded-[var(--radius-card)] p-6 sm:p-7" aria-labelledby="survey-title">
      <h2 id="survey-title" className="text-[19px] font-semibold">Cuatro preguntas sobre tu experiencia</h2>
      <p className="mt-1 text-[14px] text-[var(--text-muted)]">Son anónimas y opcionales. Nos sirven para mejorar la prueba.</p>
      <div className="mt-6 grid gap-6">
        {SURVEY.map((q) => (
          <fieldset key={q.key}>
            <legend className="text-[15.5px] leading-snug">{q.q}</legend>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="w-16 text-right text-[12.5px] text-[var(--text-faint)]">{q.low}</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={scores[q.key] === n}
                  aria-label={`${n} de 5`}
                  onClick={() => setScores((x) => ({ ...x, [q.key]: n }))}
                  className={`h-10 w-10 rounded-full border text-[15px] transition-colors ${
                    scores[q.key] === n ? "border-mint/70 bg-mint/25 text-white" : "border-white/15 bg-white/[0.04] text-frost/80 hover:bg-white/10"
                  }`}
                >
                  {n}
                </button>
              ))}
              <span className="w-16 text-[12.5px] text-[var(--text-faint)]">{q.high}</span>
            </div>
          </fieldset>
        ))}
        <label className="grid gap-2">
          <span className="text-[15.5px]">¿Algo que quieras contarnos? <span className="text-[var(--text-faint)]">(opcional)</span></span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={600}
            rows={3}
            placeholder="Sin datos personales, por favor."
            className="rounded-[var(--radius-control)] border border-white/14 bg-white/[0.05] px-4 py-3 text-[15px] placeholder:text-[var(--text-faint)] focus:border-sky/60 focus:outline-none"
          />
        </label>
      </div>
      {state === "error" && <p role="alert" className="mt-3 text-[14px] text-sky">No se pudo enviar. Probá de nuevo.</p>}
      <Button variant="glass" className="mt-5" disabled={state === "sending" || (Object.keys(scores).length === 0 && !comment.trim())} onClick={send}>
        {state === "sending" ? "Enviando…" : "Enviar respuestas"}
      </Button>
    </section>
  );
}
