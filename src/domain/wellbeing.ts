/**
 * Red de seguridad sin IA (v0.4): si un texto libre sugiere malestar serio, se muestran
 * las líneas de ayuda (features/assessment/care-resources.ts). Con IA, la IA también lo marca;
 * esto se suma, nunca la reemplaza. Prefiere mostrar ayuda de más antes que de menos.
 * Corre en el navegador o en el servidor y no guarda nada.
 */
const PATTERNS: RegExp[] = [
  /suicid/,
  /\bmatarme\b/,
  /\bme quiero matar\b/,
  /\b(me )?quiero morir(me)?\b/,
  /\bno quiero (seguir )?vivir\b/,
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
