import type { ResponseRecord } from "../methodology/types";
import { isSensitive } from "../wellbeing";

/**
 * Carreras que tienen que ver con lo que la persona escribió (D47). Solo garantizan un lugar entre las
 * candidatas que ve la IA: nombrar algo no es quererlo ("mi viejo quiere que sea abogado"), y eso lo
 * decide la IA leyendo la frase. Sin IA se usa `statedCareers`, más estricta.
 */
const WORDS: [RegExp, string[]][] = [
  [/\b(veterinari|animal|perr[oa]s?\b|gat[oa]s?\b|caballo)/, ["Veterinaria"]],
  [/\b(abogad|juicio|leyes\b)/, ["Abogacía"]],
  [/\b(arquitect|edificio|planos\b)/, ["Arquitectura"]],
  [/\b(psicolog|terapeuta)/, ["Psicología"]],
  [/\b(medic[oa]s?\b|medicina|doctora?\b|hospital|cirujan)/, ["Medicina", "Enfermería"]],
  [/\benfermer/, ["Enfermería"]],
  [/\b(cocin|chef|restaurante|pasteler)/, ["Gastronomía"]],
  [/\b(actuar|actuando|actriz|actor\b|teatro|obra del cole)/, ["Artes Escénicas"]],
  [/\b(pelicula|cine\b|filma|cortos\b)/, ["Dirección Cinematográfica", "Diseño de Imagen y Sonido"]],
  [/\b(cantar|cancion|musica|guitarra|bateria|piano|grabo bases|recital)/, ["Música", "Producción Musical"]],
  [/\b(videojuego|jueguito)/, ["Desarrollo de Videojuegos"]],
  [/\b(dibuj|ilustra)/, ["Diseño Gráfico", "Artes"]],
  [/\b(ropa\b|moda\b|coser|costura)/, ["Diseño de Indumentaria"]],
  [/\b(motos?\b|motor|mecanic)/, ["Ingeniería Mecánica"]],
  [/\b(programar|programando|programador|software)/, ["Desarrollo de Software"]],
  [/\b(robot|electronic)/, ["Ingeniería Electrónica"]],
  [/\b(futbol|deporte|entrenador|entrenar|gimnasi)/, ["Educación Física", "Kinesiología y Fisiatría"]],
  [/\b(periodis|noticias)/, ["Ciencias de la Comunicación"]],
  [/\b(idiomas|traduc)/, ["Traductorado Público"]],
  [/\b(huerta|sembrar|cultiv)/, ["Agronomía"]],
  [/\b(escribir|cuentos|novela|poesia)/, ["Letras"]],
  [/\b(ensenar|maestr[oa]|docente)/, ["Ciencias de la Educación"]],
];

export const MENTION_CAREERS = [...new Set(WORDS.flatMap(([, names]) => names))];

const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Nombres de carreras del catálogo, sin repetir y como mucho cinco; primero las que aparecen en más respuestas. */
export function mentionedCareers(responses: ResponseRecord[]): string[] {
  const count = new Map<string, number>();
  for (const r of responses) {
    if (r.answer.kind !== "text" || isSensitive(r)) continue;
    const text = plain(r.answer.text);
    for (const name of new Set(WORDS.filter(([re]) => re.test(text)).flatMap(([, names]) => names))) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => name);
}

/* ── Informe por reglas: nadie lee la frase, así que solo cuenta lo que se escribió con ganas ── */

/** Preguntas que invitan a contar algo que gusta. Quedan afuera las de enojo, admiración o lo que esperan otros. */
const LIKED = new Set(["op-relato", "open-orgullo", "open-martes", "frase-horas", "frase-sale", "frase-curiosidad"]);
const DOUBT = /\b(no (me|quiero|quisiera|soporto|sirvo)|ni loc[oa]|nunca|odi[oa]|aburr|obliga|insiste|quieren? que|esperan? que|en vez de|dejar de|dejado|miedo|asco)/;

/** Carreras que se desprenden de lo que contó, con las respuestas donde aparece. Como mucho dos. */
export function statedCareers(responses: ResponseRecord[]): { name: string; itemIds: string[] }[] {
  const found = new Map<string, string[]>();
  for (const r of responses) {
    if (r.answer.kind !== "text" || !LIKED.has(r.itemId) || isSensitive(r)) continue;
    const text = plain(r.answer.text);
    if (DOUBT.test(text)) continue;
    // Solo la primera de cada tema: las otras son más bien ideas para que evalúe la IA.
    for (const name of new Set(WORDS.filter(([re]) => re.test(text)).map(([, names]) => names[0]))) found.set(name, [...(found.get(name) ?? []), r.itemId]);
  }
  return [...found].map(([name, itemIds]) => ({ name, itemIds })).sort((a, b) => b.itemIds.length - a.itemIds.length).slice(0, 2);
}
