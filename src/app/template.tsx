import type { ReactNode } from "react";

/**
 * Se vuelve a montar en cada navegación: cada página entra con un fundido suave.
 * Solo opacidad: un transform acá rompería los fondos con position: fixed.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-in">{children}</div>;
}
