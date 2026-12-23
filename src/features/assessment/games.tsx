"use client";

/**
 * Juegos (v0.5, devolución del psicólogo): menos para leer, sin escalas para ponerse nota y
 * sin que se vea todo el conjunto, así se responde lo primero que sale. Todos se pueden usar
 * también con teclado y lector de pantalla.
 */
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Answer, DuelItem, Icon, PlaceItem, SwipeItem, TokensItem } from "@/domain/methodology/types";

type Props<T> = { item: T; busy: boolean; onAnswer: (a: Answer) => void };

function Dots({ total, at }: { total: number; at: number }) {
  return (
    <div className="flex justify-center gap-1.5" role="img" aria-label={`${Math.min(at + 1, total)} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === at ? "w-5 bg-mint" : i < at ? "w-1.5 bg-mint/60" : "w-1.5 bg-white/20"}`} />
      ))}
    </div>
  );
}

/* ── Cartas ── */

const CARD_BG = [
  "linear-gradient(155deg, var(--color-bluegrey), var(--color-petrol) 70%)",
  "linear-gradient(200deg, color-mix(in srgb, var(--color-lilac) 45%, var(--color-petrol)), var(--color-petrol) 75%)",
  "linear-gradient(135deg, var(--color-petrol), color-mix(in srgb, var(--color-sky) 38%, var(--color-petrol)))",
];
const SWIPE_AT = 80; // px que hay que arrastrar para que cuente

export function SwipeGame({ item, busy, onAnswer }: Props<SwipeItem>) {
  const [liked, setLiked] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<-1 | 0 | 1>(0);
  const start = useRef<number | null>(null);
  const cards = item.options;
  const card = cards[at];

  function go(yes: boolean) {
    if (busy || leaving || !card) return;
    setLeaving(yes ? 1 : -1);
    const next = yes ? [...liked, card.id] : liked;
    setTimeout(() => {
      setLiked(next);
      setDx(0);
      setLeaving(0);
      setAt(at + 1);
      if (at + 1 === cards.length) onAnswer({ kind: "choice", optionIds: next });
    }, 210);
  }
  function undo() {
    if (busy || leaving || at === 0) return;
    setLiked(liked.filter((id) => id !== cards[at - 1].id));
    setAt(at - 1);
  }
  const down = (e: PointerEvent) => {
    if (leaving || busy) return;
    start.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => start.current !== null && setDx(e.clientX - start.current);
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    if (Math.abs(dx) >= SWIPE_AT) go(dx > 0);
    else setDx(0);
  };
  const cancel = () => {
    start.current = null;
    setDx(0);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") go(true);
    if (e.key === "ArrowLeft") go(false);
  };

  const x = leaving ? leaving * 460 : dx;
  const dragging = dx !== 0 && !leaving;

  return (
    <div onKeyDown={keys} className="mx-auto w-full max-w-sm">
      <div className="relative h-[250px] sm:h-[280px]">
        {/* La de abajo, sin texto: se ve que hay más, no cuál es. */}
        {at + 1 < cards.length && (
          <div aria-hidden className="absolute inset-0 translate-y-3 scale-[0.94] rounded-[var(--radius-card)] border border-white/10 opacity-60" style={{ background: CARD_BG[(at + 1) % 3] }} />
        )}
        {card && (
          <div
            key={card.id}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            className="grain absolute inset-0 flex cursor-grab touch-pan-y select-none items-center justify-center overflow-hidden rounded-[var(--radius-card)] border border-white/15 p-7 text-center shadow-[0_24px_60px_-28px_rgb(0_0_0/0.7)] active:cursor-grabbing"
            style={{
              background: CARD_BG[at % 3],
              transform: `translateX(${x}px) rotate(${x / 22}deg)`,
              opacity: leaving ? 0 : 1,
              transition: dragging ? "none" : "transform 210ms var(--ease-soft), opacity 210ms",
            }}
          >
            <p aria-live="polite" className="display text-[25px] leading-[1.18] sm:text-[29px]">{card.label}</p>
            <Stamp side="left" on={-dx / SWIPE_AT}>{item.left}</Stamp>
            <Stamp side="right" on={dx / SWIPE_AT}>{item.right}</Stamp>
          </div>
        )}
      </div>
      <div className="mt-8"><Dots total={cards.length} at={at} /></div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={() => go(false)} className="rounded-full border border-white/20 bg-white/[0.06] px-4 py-3.5 text-[16px] font-semibold hover:bg-white/[0.12] active:scale-[0.97]">
          {item.left}
        </button>
        <button type="button" disabled={busy} onClick={() => go(true)} className="rounded-full border border-mint/60 bg-mint/25 px-4 py-3.5 text-[16px] font-semibold hover:bg-mint/35 active:scale-[0.97]">
          {item.right}
        </button>
      </div>
      <div className="mt-3 text-center">
        <Button variant="ghost" className={at === 0 ? "invisible" : ""} disabled={busy} onClick={undo}>Carta anterior</Button>
      </div>
    </div>
  );
}

function Stamp({ side, on, children }: { side: "left" | "right"; on: number; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={`absolute top-5 rounded-full border px-3 py-1 text-[13px] font-semibold ${side === "left" ? "right-5 border-white/50 bg-graphite/60" : "left-5 border-mint bg-graphite/60 text-mint"}`}
      style={{ opacity: Math.max(0, Math.min(1, on)) }}
    >
      {children}
    </span>
  );
}

/* ── Esto o aquello ── */

export function DuelGame({ item, busy, onAnswer }: Props<DuelItem>) {
  const rounds = item.options.length / 2;
  const [picked, setPicked] = useState<string[]>([]);
  const [now, setNow] = useState<string | null>(null);
  const at = Math.min(picked.length, rounds - 1);
  const pair = item.options.slice(at * 2, at * 2 + 2);

  function pick(id: string) {
    if (busy || now) return;
    setNow(id);
    setTimeout(() => {
      const next = [...picked, id];
      if (next.length === rounds) return onAnswer({ kind: "choice", optionIds: next });
      setPicked(next);
      setNow(null);
    }, 260);
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <div key={at} className="stagger relative grid gap-3 sm:grid-cols-2">
        {pair.map((op, i) => (
          <button
            key={op.id}
            type="button"
            disabled={busy}
            aria-pressed={now === op.id}
            onClick={() => pick(op.id)}
            className={`grid min-h-[136px] place-items-center rounded-[var(--radius-card)] border p-6 text-center sm:min-h-[230px] ${
              now === op.id ? "pop border-mint shadow-[0_0_50px_-12px_var(--glow-mint)]" : now ? "border-white/10 opacity-35" : "border-white/15 hover:border-white/35"
            }`}
            style={{ background: CARD_BG[i === 0 ? 0 : 1] }}
          >
            <span className="display text-[25px] leading-[1.15] sm:text-[28px]">{op.label}</span>
          </button>
        ))}
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-graphite text-[15px] font-semibold">o</span>
      </div>
      {rounds > 1 && <div className="mt-7"><Dots total={rounds} at={picked.length} /></div>}
    </div>
  );
}

/* ── Escenas para tocar ── */

export function PlaceGame({ item, busy, onAnswer }: Props<PlaceItem>) {
  const [sel, setSel] = useState<string | null>(null);
  const isla = item.scene === "isla";
  const chosen = item.options.find((op) => op.id === sel);

  return (
    <div className="mx-auto w-full max-w-md">
      <div
        className={`relative h-[400px] overflow-hidden rounded-[var(--radius-card)] border sm:h-[480px] ${isla ? "border-white/12" : "border-white/35"}`}
        style={{ background: isla ? "linear-gradient(180deg, color-mix(in srgb, var(--color-sky) 30%, var(--color-petrol)), var(--color-petrol))" : "var(--color-petrol)" }}
      >
        {isla && <Island />}
        {item.options.map((op, i) => {
          const [x, y, w, h] = op.area;
          const on = sel === op.id;
          const style: CSSProperties = isla ? { left: `${x}%`, top: `${y}%` } : { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` };
          return (
            <button
              key={op.id}
              type="button"
              disabled={busy}
              aria-pressed={on}
              aria-label={op.label}
              onClick={() => setSel(op.id)}
              style={isla ? style : { ...style, background: on ? undefined : CARD_BG[i % 3] }}
              className={`absolute flex flex-col items-center justify-center gap-1.5 text-center ${
                isla
                  ? "min-w-[84px] -translate-x-1/2 -translate-y-1/2 rounded-[16px] p-2"
                  : `border border-white/25 p-2 ${on ? "bg-mint text-ink" : "hover:brightness-125"}`
              }`}
            >
              <span className={isla ? `grid size-11 place-items-center rounded-full border ${on ? "border-mint bg-mint text-ink" : "border-white/35 bg-graphite/75"}` : ""}>
                <PlaceIcon name={op.icon} />
              </span>
              <span className={`text-[14px] font-semibold leading-tight ${isla ? "whitespace-nowrap rounded-full bg-graphite/75 px-2.5 py-1" : ""}`}>{op.name}</span>
            </button>
          );
        })}
      </div>
      <div className={`sticky bottom-4 z-10 mt-5 flex min-h-[64px] items-center justify-between gap-4 rounded-[var(--radius-panel)] border border-white/15 bg-graphite/90 py-2.5 pl-5 pr-3 transition-opacity duration-300 ${chosen ? "" : "pointer-events-none opacity-0"}`}>
        <p aria-live="polite" className="text-[16px] leading-snug">{chosen?.label}</p>
        <Button variant="liquid" className={chosen ? "shrink-0" : "invisible"} disabled={busy || !chosen} onClick={() => sel && onAnswer({ kind: "choice", optionIds: [sel] })}>
          Ahí
        </Button>
      </div>
    </div>
  );
}

function Island() {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <path d="M20 8C40 0 78 2 90 16c10 14 0 24 2 40s4 34-16 40-50 6-64-4S2 66 6 48 2 16 20 8Z" style={{ fill: "color-mix(in srgb, var(--color-mint) 26%, var(--color-petrol))" }} />
      <path d="M26 14c18-7 48-5 56 6 8 12-1 22 1 36s2 26-13 32-41 5-52-3-9-22-5-37-5-27 13-34Z" style={{ fill: "color-mix(in srgb, var(--color-bluegrey) 60%, var(--color-petrol))" }} />
    </svg>
  );
}

const ICONS: Record<Icon, string> = {
  olla: "M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6ZM2 12h2M20 12h2M9 6c0-1.5 1-1.5 1-3M14 6c0-1.5 1-1.5 1-3",
  nota: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  joystick: "M7 8h10a5 5 0 0 1 5 5v1a4 4 0 0 1-7 2.5h-6A4 4 0 0 1 2 14v-1a5 5 0 0 1 5-5ZM7 11v3M5.5 12.5h3M16 11.5v.01M18 13.5v.01",
  libro: "M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2ZM12 6v14",
  destornillador: "M14 4l6 6-4 1-3-3 1-4ZM13 11l-8 8M4 18l2 2",
  charla: "M3 5h12v8H8l-4 3v-3H3V5ZM18 9h3v8h-1v3l-4-3h-5v-1",
  arbol: "M12 21v-8M12 3a5 5 0 0 1 4.5 7A4 4 0 0 1 15 17H9a4 4 0 0 1-1.5-7A5 5 0 0 1 12 3Z",
  puerta: "M6 21V3h12v18M3 21h18M14.5 12v.01",
  faro: "M9 9h6l2 12H7L9 9ZM10 9V5h4v4M12 2v1M4 5l3 1M20 5l-3 1M8 15h8",
  brote: "M12 21v-9M12 12c0-4-3-6-8-6 0 5 3 7 8 6ZM12 10c0-4 3-6 8-6 0 5-3 7-8 6Z",
  martillo: "M4 8l4-4h7l3 3-3 3-2-2-2 2-3-3-1 1-3 0ZM11 10l8 9-2 2-8-9",
  fuego: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.5-7 2 1 3 2 3.5 4 1-2 1-5 0-8Z",
  barco: "M3 15h18l-3 5H6l-3-5ZM12 15V3l7 9h-7M12 6l-5 6h5",
  cruz: "M9 4h6v5h5v6h-5v5H9v-5H4V9h5V4Z",
  ronda: "M12 5.5v.01M18.5 9.5v.01M16.5 17v.01M7.5 17v.01M5.5 9.5v.01M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  radio: "M3 9h18v11H3V9ZM6 9l11-5M8 17a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM14 13h4M14 16h4",
};

function PlaceIcon({ name }: { name: Icon }) {
  return (
    <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "ronda" ? 3 : 1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

/* ── Fichas ── */

export function TokensGame({ item, busy, onAnswer }: Props<TokensItem>) {
  const [alloc, setAlloc] = useState<Record<string, number>>({});
  const left = item.total - Object.values(alloc).reduce((s, n) => s + n, 0);
  const add = (id: string, d: 1 | -1) =>
    setAlloc((a) => {
      const used = Object.values(a).reduce((s, n) => s + n, 0);
      const n = (a[id] ?? 0) + d;
      return n < 0 || used + d > item.total ? a : { ...a, [id]: n };
    });

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-5 flex h-8 items-center gap-1.5" role="status" aria-label={left ? `Te quedan ${left} fichas` : "Repartiste todas"}>
        {Array.from({ length: item.total }, (_, i) => (
          <span key={i} aria-hidden className={`size-5 rounded-full border transition-all duration-300 ${i < left ? "border-mint bg-mint shadow-[0_0_14px_var(--glow-mint)]" : "scale-75 border-white/20"}`} />
        ))}
      </div>
      <ul className="stagger grid gap-2.5">
        {item.options.map((op) => {
          const n = alloc[op.id] ?? 0;
          return (
            <li key={op.id} className="relative flex items-stretch overflow-hidden rounded-[var(--radius-control)] border border-white/14 bg-white/[0.05]">
              <span aria-hidden className="absolute inset-y-0 left-0 bg-mint/25 transition-[width] duration-300" style={{ width: `${(n / item.total) * 100}%` }} />
              <button type="button" disabled={busy || left === 0} onClick={() => add(op.id, 1)} aria-label={`Poner una ficha en: ${op.label}. Tiene ${n}`} className="relative flex min-h-[56px] flex-1 items-center justify-between gap-3 px-4 py-2.5 text-left text-[16px] leading-snug">
                <span>{op.label}</span>
                <span aria-hidden className={`min-w-5 text-right text-[19px] font-semibold ${n ? "text-mint" : "text-[var(--text-faint)]"}`}>{n || "+"}</span>
              </button>
              <button type="button" disabled={busy || n === 0} onClick={() => add(op.id, -1)} aria-label={`Sacar una ficha de: ${op.label}`} className="relative w-12 border-l border-white/10 text-[20px] disabled:opacity-25">−</button>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex items-center justify-between gap-4">
        <span className="text-[14px] text-[var(--text-muted)]">{left ? `Te ${left === 1 ? "queda 1" : `quedan ${left}`}` : "Listo, repartiste todas"}</span>
        <Button variant="liquid" disabled={busy || left > 0} onClick={() => onAnswer({ kind: "tokens", alloc: Object.fromEntries(Object.entries(alloc).filter(([, n]) => n > 0)) })}>
          Seguir
        </Button>
      </div>
    </div>
  );
}
