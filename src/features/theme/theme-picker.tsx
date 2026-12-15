"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEME_KEY, THEMES, isTheme, type ThemeId } from "./themes";

const EVENT = "luzen-tema";

function current(): ThemeId {
  const t = document.documentElement.dataset.theme;
  return isTheme(t) ? t : DEFAULT_THEME;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function choose(id: ThemeId) {
  const root = document.documentElement;
  root.dataset.theme = id;
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    // Navegación privada sin almacenamiento: el cambio vale para esta visita.
  }
  const bar = THEMES.find((t) => t.id === id)?.bar;
  if (bar) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
  window.dispatchEvent(new Event(EVENT));
}

/** Tres muestras redondas para elegir la paleta. Se recuerda en este navegador. */
function useTheme() {
  return useSyncExternalStore(subscribe, current, () => DEFAULT_THEME);
}

/**
 * Pastilla del encabezado: "Colores" + tres muestras. Visible a propósito:
 * que se note que la página se puede personalizar.
 */
export function ThemePicker({ className = "" }: { className?: string }) {
  const active = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Elegí tus colores"
      className={`glass no-print flex items-center gap-1 rounded-full py-1 pl-3 pr-1 ${className}`}
    >
      <span aria-hidden className="mr-0.5 text-[12.5px] font-medium text-[var(--text-muted)]">Colores</span>
      {THEMES.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t.label}
            title={t.label}
            onClick={() => choose(t.id)}
            className="grid size-8 place-items-center rounded-full"
          >
            <span
              aria-hidden
              className={`block size-5 rounded-full ring-offset-2 ring-offset-graphite transition-all duration-300 ${
                on ? "scale-105 ring-2 ring-frost" : "opacity-80 hover:scale-110 hover:opacity-100"
              }`}
              style={{ background: t.swatch }}
            />
          </button>
        );
      })}
    </div>
  );
}

/** Versión grande, con el nombre de cada paleta: para el arranque del test. */
export function ThemeChoices({ className = "" }: { className?: string }) {
  const active = useTheme();
  return (
    <div role="radiogroup" aria-label="Elegí tus colores" className={`grid grid-cols-3 gap-2 ${className}`}>
      {THEMES.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => choose(t.id)}
            className={`flex flex-col items-center gap-2.5 rounded-[var(--radius-control)] border px-2 py-4 text-[14px] font-medium duration-300 active:scale-[0.97] active:duration-100 ${
              on
                ? "pop border-mint/70 bg-mint/15 text-white shadow-[0_8px_30px_-14px_var(--glow-mint)]"
                : "border-white/14 bg-white/[0.05] text-frost/85 hover:-translate-y-px hover:border-white/25 hover:bg-white/[0.09]"
            }`}
          >
            <span
              aria-hidden
              className={`block size-10 rounded-full ring-offset-2 ring-offset-graphite transition-all duration-300 ${on ? "ring-2 ring-frost" : ""}`}
              style={{ background: t.swatch }}
            />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
