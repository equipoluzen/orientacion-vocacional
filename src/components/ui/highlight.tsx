import type { ReactNode } from "react";

/** Resaltador. Uno por página como mucho: si se resalta todo, no se destaca nada. */
export function Hl({ children }: { children: ReactNode }) {
  return <mark className="hl">{children}</mark>;
}
