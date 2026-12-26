import type { Metadata } from "next";
import { FlowShell } from "@/features/assessment/flow-shell";
import { aiServices } from "@/server/ai/backup";

export const metadata: Metadata = { title: "Información para adultos responsables" };

// Constante de build: el texto dice lo que hace esta instalación (ver D29: en el piloto no hay cuentas).
const ACCOUNTS =
  process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1" &&
  process.env.STUDENT_ACCOUNTS === "1" &&
  Boolean(process.env.SUPABASE_URL);

// BORRADOR para la prueba controlada. La versión pública sale de la revisión legal obligatoria (docs/ROADMAP.md).
export default function Page() {
  return (
    <FlowShell intensity={0.25}>
      <article className="max-w-[64ch]">
        <p className="text-[14px] text-[var(--text-muted)]">Prueba piloto · Información para madres, padres y tutores</p>
        <h1 className="display mt-2 text-[34px] sm:text-[46px]">Qué es y cómo cuidamos los datos</h1>
        <div className="mt-8 grid gap-7 text-[16px] leading-relaxed text-[var(--text-muted)]">
          <Section title="Qué es">
            Una herramienta web de exploración vocacional para jóvenes de 15 a 18 años de CABA y GBA. Hace preguntas sobre
            intereses, formas de trabajar y valores, y devuelve un informe con carreras reales de universidades de la zona y
            las razones de cada sugerencia. <strong className="text-frost">No es un test psicológico ni un diagnóstico</strong>{" "}
            y no reemplaza una orientación profesional.
          </Section>
          <Section title="En qué consiste la prueba">
            Un grupo de entre 20 y 30 estudiantes la usa una vez (unos 15 a 25 minutos) y, al final, responde cuatro
            preguntas opcionales sobre su experiencia. Sirve para mejorar la herramienta antes de abrirla al público.
          </Section>
          <Section title="Qué datos se usan">
            <ul className="mt-2 grid list-disc gap-1.5 pl-5">
              <li>No se piden nombre, documento, fecha de nacimiento ni domicilio. Solo rango de edad, año del secundario y zona aproximada.</li>
              <li>
                Las respuestas quedan en el navegador y se borran al cerrar la pestaña
                {ACCOUNTS ? ", salvo que la persona elija crear una cuenta para guardarlas." : ". El informe se puede descargar en PDF, que queda solo en el dispositivo."}
              </li>
              <li>Para mejorar la herramienta se registra, de forma anónima, el tiempo y el avance (por ejemplo, en qué pregunta se dejó el test). Nunca el contenido de las respuestas.</li>
              <li>Las respuestas las analiza una IA: se envían a un servicio ({aiServices()}) sin la edad ni la zona, configurado para no guardarlas.</li>
              <li>Nada se usa para publicidad ni se vende.</li>
            </ul>
          </Section>
          {ACCOUNTS ? (
            <Section title="Cuenta (opcional)">
              Si la persona quiere guardar su informe, crea una cuenta con su mail (sin contraseña). Puede descargar todo lo
              guardado o eliminar la cuenta cuando quiera desde “Mi recorrido”. Las evaluaciones se borran solas al año.
            </Section>
          ) : (
            <Section title="Sin cuentas">
              En esta prueba nadie crea una cuenta ni deja su mail, y no se guardan los informes. Lo único que queda registrado
              es el uso anónimo y la encuesta final, que se borran a los 180 días.
            </Section>
          )}
          <Section title="Si algo preocupa">
            Si en una respuesta abierta aparece un malestar serio, la herramienta muestra líneas de ayuda gratuitas (0800-999-0091,
            salud mental, 24 h; 135 en CABA y GBA). Puede retirarse de la prueba en cualquier momento, sin dar explicaciones.
          </Section>
          <p className="text-[14px] text-[var(--text-faint)]">
            Para consultas o para pedir el borrado de datos, escribinos a{" "}
            <a href="mailto:equipo.luzen@gmail.com" className="text-frost underline underline-offset-4">equipo.luzen@gmail.com</a>{" "}
            o usá el canal que te indicó la escuela o el grupo.
          </p>
        </div>
      </article>
    </FlowShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[18px] font-semibold text-frost">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
