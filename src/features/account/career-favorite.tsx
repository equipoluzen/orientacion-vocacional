"use client";

import { STATIC_MODE } from "@/features/assessment/engine-client";
import { useFavorites } from "./favorites";
import { useMe } from "./use-me";

/** Estrella de favorita para la ficha de carrera (con cuenta o en la sesión de la pestaña). */
export function CareerFavorite({ careerId, name }: { careerId: string; name: string }) {
  const [me] = useMe();
  const fav = useFavorites(me);
  if (STATIC_MODE || !me) return null;
  const on = fav.has(careerId);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => fav.toggle(careerId)}
      className={`glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[14.5px] ${on ? "text-mint" : "text-frost"} hover:bg-white/10`}
      aria-label={on ? `Quitar ${name} de favoritas` : `Guardar ${name} como favorita`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
      </svg>
      {on ? "En tus favoritas" : "Guardar como favorita"}
    </button>
  );
}
