/**
 * Red de seguridad sin IA (v0.4): si un texto libre sugiere malestar serio, se muestran
 * las líneas de ayuda (features/assessment/care-resources.ts). Con IA, la IA también lo marca;
 * esto se suma, nunca la reemplaza. Prefiere mostrar ayuda de más antes que de menos.
 * Corre en el navegador o en el servidor y no guarda nada.
 */
import type { ResponseRecord } from "./methodology/types";

const PATTERNS: RegExp[] = [
  /suicid/,
  /\bmatarme\b/,
  /\bme quiero matar\b/,
  /\b(me )?quiero morir(me)?\b/,
  /\bno quiero (seguir )?(vivir|viviendo)\b/,
  /\bno quiero (estar|existir|seguir)( mas)?( (aca|aqui))?(?=$|[.,;!])/,
  /\b(mejor|preferiria|quisiera|ojala|gustaria) (no (estar|existir|haber nacido|despertar(me)?)|estar muert[oa])(?! (sol[oa]|en|con|tan|de|ahi|cansad|triste|ocupad|a ))/,
  /\bno (tiene|tengo|encuentro|le encuentro) (sentido (vivir|seguir|la vida|a la vida)|(razones|motivos|ganas) (para|de) (vivir|seguir))\b/,
  /\b(mejor|estarian mejor) sin mi\b/,
  /\bno quiero (levantarme|salir de la cama|despertar(me)?)\b/,
  /\bno quiero ver a nadie\b/,
  /\b(me odio|me doy asco|no sirvo para nada)\b/,
  /\bganas de (morir|morirme|desaparecer)\b/,
  /\bsin ganas de vivir\b/,
  /\bquiero desaparecer\b/,
  /\b(lastimarme|cortarme|hacerme dano)\b/,
  /\bme (lastimo|corto)\b/,
  /autolesi/,
  /\bno aguanto mas\b/,
  /\bme (pegan|maltratan)\b/,
  /\babus(o|aron|an)\b/,
];

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");

export function wellbeingHint(text: string): boolean {
  const t = normalize(text);
  return PATTERNS.some((p) => p.test(t));
}

/**
 * Una respuesta así es para acompañar, no para interpretar: no vuelve a la IA, no se cita
 * en el informe ni suma señales. Vale lo que marcó la IA o las reglas.
 */
export function isSensitive(r: Pick<ResponseRecord, "answer" | "derived">): boolean {
  return r.answer.kind === "text" && (Boolean(r.derived?.wellbeing) || wellbeingHint(r.answer.text));
}
