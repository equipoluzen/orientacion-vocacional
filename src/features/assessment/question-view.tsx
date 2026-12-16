"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LIKERT_LABELS } from "@/domain/methodology/profile";
import type { Answer, Item } from "@/domain/methodology/types";
import { ChoiceChip } from "./flow-shell";

type Props = { item: Item; busy: boolean; onAnswer: (a: Answer) => void; ownWords?: boolean };

/**
 * Una pregunta, presentada como parte de una conversación (v0.3): sin rótulos que
 * delaten la mecánica del test, con frases para completar y, si la IA está activa,
 * la opción de contestar cualquier cosa con palabras propias.
 */
export function QuestionView({ item, busy, onAnswer, ownWords = false }: Props) {
  // Las afirmaciones en primera persona son la voz del estudiante (entre comillas).
  // Preguntas, frases y cuadros de texto van en la letra común: la serif itálica no se leía bien en el celu.
  const isStatement = item.format === "likert";
  const isSentence = item.format === "open" && Boolean(item.stem);
  const canSayIt = ownWords && item.format !== "open" && item.format !== "context";
  const [sayingIt, setSayingIt] = useState(false);

  return (
    <section key={item.id} className="rise flex flex-1 flex-col" aria-busy={busy}>
      {item.format === "scenario" && <p className="mb-3 text-[14px] text-sky">Imaginá esto</p>}
      {isStatement ? (
        <>
          <p className="mb-3 text-[14px] text-[var(--text-muted)]">¿Te pasa?</p>
          <h1 className="display text-[26px] leading-tight sm:text-[38px]">“{item.prompt}”</h1>
        </>
      ) : isSentence ? (
        <p className="text-[16px] text-[var(--text-muted)]">{item.prompt}</p>
      ) : (
        <h1 className="display text-[28px] sm:text-[40px]">{item.prompt}</h1>
      )}
      {item.helper && <p className="mt-3 text-[15px] text-[var(--text-muted)]">{item.helper}</p>}

      <div className="mt-8 flex-1">
        {sayingIt ? (
          <OwnWords busy={busy} onAnswer={onAnswer} onCancel={() => setSayingIt(false)} />
        ) : (
          <Body item={item} busy={busy} onAnswer={onAnswer} />
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        {canSayIt && !sayingIt && (
          <Button variant="ghost" disabled={busy} onClick={() => setSayingIt(true)}>
            Ninguna me representa: lo digo a mi manera
          </Button>
        )}
        <Button variant="ghost" disabled={busy} onClick={() => onAnswer({ kind: "skip" })}>
          Pasar a otra
        </Button>
      </div>
    </section>
  );
}

/** Responder con palabras propias en lugar de elegir una opción (lo interpreta la IA). */
function OwnWords({ busy, onAnswer, onCancel }: { busy: boolean; onAnswer: (a: Answer) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  return (
    <div>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 800))}
        placeholder="Contalo como te salga…"
        rows={4}
        aria-label="Tu respuesta con tus palabras"
        className="glass w-full resize-none rounded-[var(--radius-panel)] p-5 text-[18px] leading-relaxed text-white placeholder:text-white/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
      />
      <div className="mt-4 flex items-center justify-between gap-4">
        <Button variant="ghost" className="px-0" disabled={busy} onClick={onCancel}>
          Volver a las opciones
        </Button>
        <Button variant="liquid" disabled={busy || text.trim().length < 3} onClick={() => onAnswer({ kind: "text", text: text.trim() })}>
          Seguir
        </Button>
      </div>
    </div>
  );
}

function Body({ item, busy, onAnswer }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");

  switch (item.format) {
    case "single":
    case "scenario":
    case "context":
      return (
        <div className="stagger grid gap-2.5">
          {item.options.map((o) => (
            <ChoiceChip
              key={o.id}
              selected={picked.includes(o.id)}
              onClick={() => {
                if (busy) return;
                setPicked([o.id]);
                setTimeout(() => onAnswer({ kind: "choice", optionIds: [o.id] }), 180);
              }}
              className="py-4"
            >
              {o.label}
            </ChoiceChip>
          ))}
        </div>
      );

    case "multi":
      return (
        <>
          <div className="stagger grid gap-2.5 sm:grid-cols-2">
            {item.options.map((o) => (
              <ChoiceChip
                key={o.id}
                selected={picked.includes(o.id)}
                onClick={() =>
                  setPicked((p) =>
                    p.includes(o.id) ? p.filter((x) => x !== o.id) : p.length < item.max ? [...p, o.id] : p,
                  )
                }
              >
                {o.label}
              </ChoiceChip>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <span className="text-[14px] text-[var(--text-faint)]">{picked.length} de {item.max}</span>
            <Button variant="liquid" disabled={busy || picked.length === 0} onClick={() => onAnswer({ kind: "choice", optionIds: picked })}>
              Seguir
            </Button>
          </div>
        </>
      );

    case "likert":
      return (
        <div role="radiogroup" className="stagger grid grid-cols-5 gap-2">
          {LIKERT_LABELS.map((l, i) => (
            <button
              key={l}
              role="radio"
              aria-checked={picked[0] === String(i + 1)}
              disabled={busy}
              onClick={() => {
                setPicked([String(i + 1)]);
                setTimeout(() => onAnswer({ kind: "scale", value: i + 1 }), 180);
              }}
              className={`flex flex-col items-center gap-2.5 rounded-[var(--radius-control)] border px-1 py-4 text-[12.5px] leading-tight duration-300 active:scale-[0.96] active:duration-100 sm:text-[14px] ${
                picked[0] === String(i + 1) ? "pop border-mint/70 bg-mint/20 shadow-[0_8px_30px_-14px_var(--glow-mint)]" : "border-white/12 bg-white/[0.05] hover:-translate-y-px hover:border-white/25 hover:bg-white/[0.09]"
              }`}
            >
              <span
                aria-hidden
                className="rounded-full bg-gradient-to-b from-mint to-sky"
                style={{ width: 8 + i * 4, height: 8 + i * 4, opacity: 0.35 + i * 0.16 }}
              />
              {l}
            </button>
          ))}
        </div>
      );

    case "bipolar": {
      const values = [-2, -1, 0, 1, 2];
      return (
        <div>
          <div className="grid grid-cols-2 gap-3 text-[15px] font-medium leading-snug">
            <p>{item.left.label}</p>
            <p className="text-right">{item.right.label}</p>
          </div>
          <div role="radiogroup" className="mt-5 flex items-center justify-between gap-2">
            {values.map((v) => {
              const size = 22 + Math.abs(v) * 10;
              const sel = picked[0] === String(v);
              return (
                <button
                  key={v}
                  role="radio"
                  aria-checked={sel}
                  aria-label={v === 0 ? "En el medio" : `${Math.abs(v) === 2 ? "Mucho más" : "Un poco más"}: ${v < 0 ? item.left.label : item.right.label}`}
                  disabled={busy}
                  onClick={() => {
                    setPicked([String(v)]);
                    setTimeout(() => onAnswer({ kind: "scale", value: v }), 180);
                  }}
                  className="grid h-16 flex-1 place-items-center"
                >
                  <span
                    className={`block rounded-full border transition-all duration-300 ${sel ? "border-mint bg-mint/80 shadow-[0_0_20px_var(--glow-mint)]" : "border-white/30 bg-white/[0.06] hover:bg-white/15"}`}
                    style={{ width: size, height: size }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    case "open":
      return (
        <div>
          {item.stem && <p className="display mb-4 text-[26px] leading-tight sm:text-[36px]">{item.stem}</p>}
          <textarea
            aria-label={item.stem ?? item.prompt}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 800))}
            placeholder={item.placeholder ?? "Escribí con tus palabras…"}
            rows={5}
            className="glass w-full resize-none rounded-[var(--radius-panel)] p-5 text-[18px] leading-relaxed text-white placeholder:text-white/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
          />
          <div className="mt-4 flex items-center justify-between">
            <span className="text-[13px] text-[var(--text-faint)]">{text.length}/800</span>
            <Button variant="liquid" disabled={busy || text.trim().length < 3} onClick={() => onAnswer({ kind: "text", text: text.trim() })}>
              Seguir
            </Button>
          </div>
        </div>
      );
  }
}
