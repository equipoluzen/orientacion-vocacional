"use client";
import { useCallback, useEffect, useState } from "react";
import type { FavoritesCtl } from "@/features/report/report-document";
import { loadSession, patchSession } from "@/features/assessment/session";
import { api, type Me } from "./use-me";

/**
 * Favoritos: con cuenta se guardan en la base; sin cuenta, en la sesión de la
 * pestaña (y se suben a la cuenta cuando la persona guarda su informe).
 */
export function useFavorites(me: Me | null): FavoritesCtl & { keys: string[]; syncSessionToAccount: () => Promise<void> } {
  const [keys, setKeys] = useState<string[]>([]);
  const signedIn = Boolean(me?.accounts && me?.user);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    (async () => {
      const local = loadSession()?.favorites ?? [];
      if (!me.accounts || !me.user) {
        if (alive) setKeys(local);
        return;
      }
      const res = await api<{ favorites: { careerKey: string }[] }>("/api/me/favorites");
      if (alive && res.ok) setKeys([...new Set([...res.data.favorites.map((f) => f.careerKey), ...local])]);
    })();
    return () => {
      alive = false;
    };
  }, [me]);

  const toggle = useCallback(
    (careerId: string) => {
      const on = !keys.includes(careerId);
      const next = on ? [...keys, careerId] : keys.filter((k) => k !== careerId);
      setKeys(next);
      if (signedIn) {
        void api("/api/me/favorites", { method: on ? "POST" : "DELETE", body: JSON.stringify({ careerKey: careerId }) }).then(
          (r) => {
            // Todavía sin informe guardado: queda en la pestaña y se sube al guardar.
            if (!r.ok && r.status === 409 && on) {
              patchSession({ favorites: [...new Set([...(loadSession()?.favorites ?? []), careerId])] });
              return;
            }
            if (!r.ok) setKeys(keys); // deshace si falló
          },
        );
        const local = loadSession()?.favorites;
        if (local && !on) patchSession({ favorites: local.filter((k) => k !== careerId) });
      } else {
        patchSession({ favorites: next });
      }
    },
    [keys, signedIn],
  );

  const syncSessionToAccount = useCallback(async () => {
    const local = loadSession()?.favorites ?? [];
    for (const k of local) await api("/api/me/favorites", { method: "POST", body: JSON.stringify({ careerKey: k }) });
    patchSession({ favorites: [] });
  }, []);

  return { keys, has: (id) => keys.includes(id), toggle, syncSessionToAccount };
}
