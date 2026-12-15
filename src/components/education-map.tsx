/**
 * El mapa de lo que se puede estudiar (v0.4, devolución del psicólogo: abrir a pensar el
 * campo educativo, no solo resolver qué carrera). Va en la portada y al final del informe.
 * Solo afirmaciones generales y verificables; nada de datos de una institución en particular.
 */
const PATHS = [
  {
    t: "Hay más caminos que la universidad",
    d: "Institutos terciarios y profesorados, tecnicaturas de dos o tres años, formación profesional y oficios, cursos cortos. Ninguno vale menos: son formas distintas de aprender.",
  },
  {
    t: "Elegir no es para siempre",
    d: "Mucha gente cambia de carrera, hace dos cosas a la vez o vuelve a estudiar años después. Lo que aprendés en el camino no se pierde.",
  },
  {
    t: "Se puede probar antes de decidir",
    d: "Mirar el plan de estudios, ir a una charla informativa o a una clase abierta, hablar con alguien que lo estudia o trabaja de eso.",
  },
  {
    t: "Lo tuyo cuenta tanto como lo que se espera",
    d: "Lo que imaginan tu familia, tus amigos o el colegio es una parte. La otra es qué te da curiosidad a vos, y esa también vale.",
  },
];

export const EDUCATION_QUESTION = "¿Qué te gustaría que te dé estudiar, además de un título?";

export function EducationMap({ className = "" }: { className?: string }) {
  return (
    <ul className={`grid gap-x-10 sm:grid-cols-2 ${className}`}>
      {PATHS.map((p) => (
        <li key={p.t} className="border-t border-white/12 py-5">
          <h3 className="text-[17px] font-semibold">{p.t}</h3>
          <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--text-muted)]">{p.d}</p>
        </li>
      ))}
    </ul>
  );
}
