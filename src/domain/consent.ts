/**
 * Versión y textos del consentimiento. Si cambia el texto, cambia la versión:
 * quien ya aceptaba una versión vieja vuelve a ver el pedido al guardar.
 *
 * BORRADOR para pruebas controladas: la versión pública sale de la revisión
 * legal obligatoria previa al lanzamiento (docs/ROADMAP.md).
 */
export const CONSENT_VERSION = "2026-12-piloto-1";

export const isMinor = (edad: string) => edad === "15" || edad === "16" || edad === "17";

export const SAVE_CONSENT = {
  title: "Guardar en tu recorrido",
  points: [
    "Guardamos este informe y tus respuestas asociados a tu cuenta, para que puedas volver a verlos.",
    "Tu mail solo se usa para entrar. No lo compartimos ni te mandamos publicidad.",
    "No guardamos nombre, documento ni fecha de nacimiento: solo tu rango de edad, año, zona aproximada y, si entraste con una clave de prueba piloto, el grupo de esa prueba.",
    "Podés descargar todo o borrar tu cuenta cuando quieras desde Mi recorrido.",
    "Se conserva hasta un año y después se borra solo.",
  ],
  accept: "Quiero guardar mi informe en mi cuenta.",
  guardian: "Un adulto responsable (madre, padre o tutor) sabe que uso esta herramienta y que guardo mis resultados.",
} as const;

export const PILOT_CONSENT = {
  title: "Estás en una prueba piloto",
  points: [
    "Para mejorar la herramienta registramos, sin tu nombre ni tus respuestas, cuánto tardás, en qué pregunta vas y si llegás al informe.",
    "Al final te vamos a hacer cuatro preguntas cortas sobre tu experiencia. Son opcionales.",
    "Podés dejar la prueba en cualquier momento.",
  ],
  guardian: "Un adulto responsable (madre, padre o tutor) sabe que participo en esta prueba.",
} as const;
