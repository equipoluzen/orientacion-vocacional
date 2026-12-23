"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Answer, Item } from "@/domain/methodology/types";
import { ChoiceChip } from "./flow-shell";
import { DuelGame, PlaceGame, SwipeGame, TokensGame } from "./games";

type Props = { item: Item; busy: boolean; onAnswer: (a: Answer) => void; ownWords?: boolean };

/**
 * Una pregunta, presentada como parte de una conversación (v0.3): sin rótulos que
 * delaten la mecánica del test, con frases para completar y, si la IA está activa,
 * la opción de contestar cualquier cosa con palabras propias.
 */
export function QuestionView({ item, busy, onAnswer, ownWords = false }: Props) {
  // Preguntas, frases y cuadros de texto van en la letra común: la serif itálica no se leía bien en el celu.
  const isSentence = item.format === "open" && Boolean(item.stem);
  const canSayIt = ownWords && ["single", "scenario", "multi", "place"].includes(item.format);
  const [sayingIt, setSayingIt] = useState(false);

  return (
    <section key={item.id} className="rise flex flex-1 flex-col" aria-busy={busy}>
      {item.format === "scenario" && <p className="mb-3 text-[14px] text-sky">Imaginá esto</p>}
      {isSentence ? (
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

/** Responder con palabras propias en lugar de tocar una opción (lo interpreta la IA). */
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

    case "swipe":
      return <SwipeGame item={item} busy={busy} onAnswer={onAnswer} />;
    case "duel":
      return <DuelGame item={item} busy={busy} onAnswer={onAnswer} />;
    case "place":
      return <PlaceGame item={item} busy={busy} onAnswer={onAnswer} />;
    case "tokens":
      return <TokensGame item={item} busy={busy} onAnswer={onAnswer} />;

    case "likert":
      return null; // histórico: ya no se pregunta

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
