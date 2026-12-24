import type { ReactNode } from "react";
import { CARE_RESOURCES } from "./care-resources";

/** Líneas de ayuda: durante el recorrido y también en el informe. No sale en el PDF, que puede leer otra persona. */
export function CarePanel({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <div role="status" className={`no-print glass rise rounded-[var(--radius-panel)] p-5 ${className}`}>
      <p className="text-[15px] leading-relaxed">
        Gracias por contarnos. Si estás pasando un momento difícil, no tenés que atravesarlo solo o sola: hablalo con un
        adulto de confianza o llamá gratis a estas líneas.
      </p>
      <ul className="mt-3 grid gap-1 text-[15px]">
        {CARE_RESOURCES.map((r) => (
          <li key={r.phone}>
            <a href={`tel:${r.phone.replace(/\D/g, "")}`} className="font-semibold text-mint underline underline-offset-4">{r.phone}</a>{" "}
            <span className="text-[var(--text-muted)]">{r.label}</span>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
