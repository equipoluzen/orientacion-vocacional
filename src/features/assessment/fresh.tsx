"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";

/**
 * Next conserva el estado de una página al salir de ella (guía "preserving-ui-state"). En una compu compartida
 * eso le mostraría a la persona siguiente la edad, las casillas o hasta el informe de la anterior: al ocultarse
 * la página, su contenido empieza de cero. Lo que tiene que durar está en sessionStorage (session.ts).
 */
export function Fresh({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((v) => v + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
