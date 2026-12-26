import type { Metadata } from "next";
import { FlowShell } from "@/features/assessment/flow-shell";
import { aiServices } from "@/server/ai/backup";

export const metadata: Metadata = { title: "Cómo cuidamos tus datos" };

// Constantes de build: el texto dice lo que hace esta instalación (ver D29: en el piloto no hay cuentas).
const ACCOUNTS =
  process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1" &&
  process.env.STUDENT_ACCOUNTS === "1" &&
  Boolean(process.env.SUPABASE_URL);

// BORRADOR de producto para pruebas controladas. Antes del lanzamiento público debe
// reemplazarse por la política revisada por asesoría legal (hito obligatorio, ver docs/ROADMAP.md).
export default function Page() {
  return (
    <FlowShell intensity={0.25}>
      <article className="max-w-[62ch]">
        <h1 className="display text-[34px] sm:text-[46px]">Cómo cuidamos tus datos</h1>
        <p className="mt-3 text-[14px] text-[var(--text-faint)]">Versión de prueba. Se revisará con asesoría legal antes de abrir la plataforma al público.</p>
        <div className="mt-8 grid gap-6 text-[16px] leading-relaxed text-[var(--text-muted)]">
          <p>No te pedimos nombre, mail, documento ni fecha de nacimiento para hacer el test. Solo un rango de edad, el año del secundario y una zona aproximada.</p>
          <p>
            {ACCOUNTS ? "Mientras no tengas cuenta, tus" : "Tus"} respuestas quedan en tu navegador y se borran cuando cerrás la pestaña. Para calcular tu siguiente pregunta y tu informe las procesamos en nuestro servidor, sin guardarlas.
          </p>
          <p>Tus respuestas las analiza una IA: se envían (sin tu edad ni tu zona) a un servicio de IA ({aiServices()}) únicamente para elegir las próximas preguntas y armar tus recomendaciones. Lo configuramos para que no las guarde. No las usamos para publicidad ni las vendemos.</p>
          {ACCOUNTS ? (
            <p>La cuenta es opcional. Si creás una para guardar tus resultados, guardamos tu mail (para mandarte el código de acceso) y los informes que elijas guardar. Desde Mi recorrido podés descargar todos tus datos, borrar un informe o eliminar tu cuenta cuando quieras. Si tenés menos de 18, te pedimos que un adulto responsable sepa que la creás.</p>
          ) : (
            <p>En esta versión no hay cuentas: no te pedimos mail ni guardamos tus informes. Si querés conservar el tuyo, descargalo en PDF al final; ese archivo queda solo en tu dispositivo.</p>
          )}
          <p>Si entrás con una clave de prueba piloto, registramos de forma anónima cómo se usa la herramienta (en qué pregunta vas, cuánto tarda, si llegás al final) y la encuesta del final. No registramos tus respuestas ni nada que te identifique. Solo el equipo puede verlo y se borra a los 180 días.</p>
          <p>Los colores que elijas quedan guardados solo en tu navegador, para que la próxima vez se vea igual. No se envían a ningún lado.</p>
          <p>No usamos cookies de publicidad ni de terceros. Solo usamos las necesarias para que funcione {ACCOUNTS ? "la sesión y el acceso a la prueba" : "el acceso a la prueba"}.</p>
          <p>Esta herramienta no es un diagnóstico psicológico. Los resultados son un punto de partida para explorar.</p>
          <p>
            ¿Dudas, o querés que borremos algo? Escribinos a{" "}
            <a href="mailto:equipo.luzen@gmail.com" className="text-frost underline underline-offset-4">equipo.luzen@gmail.com</a>.
          </p>
        </div>
      </article>
    </FlowShell>
  );
}
