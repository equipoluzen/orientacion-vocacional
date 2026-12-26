/**
 * CAREER MATCHING — capa determinística.
 *
 * 1. Afinidad por campo de estudio (personal + académica) a partir de las facetas.
 * 2. Preselección de carreras CANDIDATAS del catálogo verificado (las más afines
 *    + algunas de campos poco obvios para habilitar descubrimientos).
 * 3. Recomendaciones de respaldo cuando la IA no está disponible.
 * 4. Información práctica (instituciones, sector, sedes) — solo datos verificados.
 *
 * La IA (server/ai/career-matcher.ts) elige y explica sobre las candidatas;
 * nunca puede recomendar algo fuera del catálogo.
 */
import { FACETS, type DimensionId, type FacetKey } from "../methodology/dimensions";
import { itemText, type Profile } from "../methodology/profile";
import type { Context, Onboarding, ResponseRecord } from "../methodology/types";
import { CATALOG, CAREER_BY_ID, INSTITUTION_BY_ID, programsOf, type Career } from "../catalog/catalog";
import { STUDY_FIELDS, type StudyField } from "../catalog/study-fields";
import type { AffinityLevel, EvidenceRef, InstitutionOffer, Recommendation } from "../report/types";
import { statedCareers } from "./mentions";
import { resolveItemById } from "./resolve";

const PERSONAL: DimensionId[] = ["intereses", "personalidad", "motivaciones", "valores", "estilo_vida"];
const ACADEMIC: DimensionId[] = ["habilidades", "academicas"];

export type Contribution = { facet: FacetKey; label: string; weight: number };

export type FieldAffinity = {
  field: StudyField;
  personal: number;
  academic: number;
  combined: number;
  contributions: Contribution[];
};

function affinity(field: StudyField, p: Profile, dims: DimensionId[]) {
  let num = 0;
  let den = 0;
  const contrib: Contribution[] = [];
  for (const [k, w] of Object.entries(field.profile) as [FacetKey, number][]) {
    if (!dims.includes(FACETS[k].dimension)) continue;
    const f = p.facets[k];
    const c = w * f.score * (0.5 + 0.5 * f.confidence);
    num += c;
    // Lo que todavía no se preguntó pesa la mitad: no saber algo no es lo mismo que no encajar.
    den += Math.abs(w) * (f.evidence.length ? 1 : 0.5);
    contrib.push({ facet: k, label: FACETS[k].label, weight: c });
  }
  return { value: den ? num / den : 0, contrib };
}

export function fieldAffinities(p: Profile): Map<string, FieldAffinity> {
  const out = new Map<string, FieldAffinity>();
  for (const field of STUDY_FIELDS) {
    const per = affinity(field, p, PERSONAL);
    const aca = affinity(field, p, ACADEMIC);
    // El interés central del campo pesa aparte: compartir habilidades no alcanza para que un campo sea afín.
    const interests = (Object.entries(field.profile) as [FacetKey, number][])
      .filter(([k]) => FACETS[k].dimension === "intereses").sort((a, b) => b[1] - a[1]);
    const cores = interests.filter(([, w], i) => i === 0 || w >= 0.75);
    const core = cores.reduce((s, [k]) => s + p.facets[k].score, 0) / cores.length;
    // Un campo que reúne dos intereses fuertes a la vez (contar + imagen → audiovisual) es más específico que uno solo.
    const joined = cores.length > 1 && cores.every(([k]) => p.facets[k].score >= 0.35) ? 0.08 : 0;
    out.set(field.id, {
      field,
      personal: per.value,
      academic: aca.value,
      combined: 0.8 * (0.65 * per.value + 0.35 * aca.value) + 0.2 * core + joined,
      contributions: [...per.contrib, ...aca.contrib],
    });
  }
  return out;
}

/**
 * Dentro de un área todas las carreras puntúan igual. Para desempatar, primero las más representativas
 * (criterio editorial, no de calidad): así Veterinaria o Abogacía no quedan detrás de una opción muy puntual.
 */
const REPRESENTATIVE = /^(Abogacía|Administración de Empresas|Agronomía|Arquitectura|Artes|Artes Escénicas|Ciencia Política|Ciencias Ambientales|Ciencias Biológicas|Ciencias de la Comunicación|Ciencias de la Educación|Ciencias Físicas|Ciencias Matemáticas|Ciencias de Datos|Comercialización|Comunicación Audiovisual|Contador Público|Desarrollo de Software|Desarrollo de Videojuegos|Dirección Cinematográfica|Diseño Gráfico|Diseño de Imagen y Sonido|Diseño de Indumentaria|Diseño Industrial|Economía|Educación Física|Enfermería|Gastronomía|Historia|Ingeniería (Civil|Electrónica|Industrial|Mecánica|Química|en Informática|en Sistemas de Información)|Inteligencia Artificial|Kinesiología y Fisiatría|Letras|Medicina|Música|Nutrición|Obstetricia|Producción Musical|Psicología|Publicidad|Relaciones Internacionales|Sociología|Terapia Ocupacional|Trabajo Social|Traductorado Público|Turismo|Veterinaria)$/;

/** Opciones muy puntuales: están en el catálogo y pueden ser un descubrimiento, no una principal del informe sin IA. */
const NICHE = /^(Calígrafo|Martillero|Carrera corta|.*(Ceremonial|Óptica|Podología|Cosmetología|Geológicas|Geologógicas|Florihortícola|Gestión Universitaria|Hemoterapia))/;

/** Lo que distingue a una carrera, sin el tipo de título: "Tecnicatura en Artes Escénicas" y "Artes Escénicas" son la misma puerta. */
export function careerCore(name: string): string {
  const words = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{4,}/g) ?? [];
  const core = [...new Set(words)].filter((w) => !/^(licenciatura|tecnicatura|universitari[ao]|integral|management|carrera|corta)$/.test(w));
  return core.sort().join(" ") || name;
}

export type ScoredCareer = { career: Career; score: number; bestField: FieldAffinity; /** Tiene que ver con algo que escribió. */ mentioned?: boolean };

export function scoreCareers(p: Profile): ScoredCareer[] {
  const fa = fieldAffinities(p);
  return CATALOG.careers
    .map((career) => {
      const fields = career.fields.map((f) => fa.get(f)).filter(Boolean) as FieldAffinity[];
      const bestField = fields.sort((a, b) => b.combined - a.combined)[0];
      // Una carrera "puente" vale por todas sus áreas: si solo una es afín, queda detrás de la que es de esa área.
      const mean = fields.reduce((s, f) => s + f.combined, 0) / (fields.length || 1);
      // A igual afinidad, primero las representativas y las que se ofrecen en más lugares.
      const offers = Math.min(5, programsOf(career.id).length) * 0.002 + (REPRESENTATIVE.test(career.name) ? 0.03 : 0);
      const score = bestField ? 0.8 * bestField.combined + 0.2 * mean + offers : -1;
      return { career, score, bestField };
    })
    .filter((s) => s.bestField)
    .sort((a, b) => b.score - a.score);
}

/**
 * Candidatas para la IA: las más afines + la mejor carrera de cada campo
 * que quedó afuera (para que la IA pueda proponer relaciones no obvias).
 * Las relacionadas con lo que escribió (`mentioned`, por nombre) entran siempre, en lugar de las últimas.
 */
export function selectCandidates(p: Profile, limit = 55, mentioned: string[] = []): ScoredCareer[] {
  const ranked = scoreCareers(p);
  const out = ranked.slice(0, Math.round(limit * 0.7));
  const seenFields = new Set(out.flatMap((s) => s.career.fields));
  for (const s of ranked.slice(out.length)) {
    if (out.length >= limit) break;
    if (s.career.fields.some((f) => !seenFields.has(f))) {
      out.push(s);
      s.career.fields.forEach((f) => seenFields.add(f));
    }
  }
  for (const s of ranked.slice(out.length)) {
    if (out.length >= limit) break;
    if (!out.includes(s)) out.push(s);
  }
  const named = ranked.filter((s) => mentioned.includes(s.career.name));
  const rest = out.filter((s) => !named.includes(s)).slice(0, limit - named.length);
  return [...named.map((s) => ({ ...s, mentioned: true })), ...rest];
}

export function levelOf(x: number): AffinityLevel {
  if (x >= 0.4) return "muy_marcada";
  if (x >= 0.25) return "clara";
  if (x >= 0.12) return "posible";
  return "exploratoria";
}

const LEVELS: AffinityLevel[] = ["muy_marcada", "clara", "posible", "exploratoria"];

/** El nivel sirve para comparar: como mucho dos "muy marcadas" y dos "claras"; el resto baja un escalón. */
export function capLevels(recs: Recommendation[]): Recommendation[] {
  const used = new Map<AffinityLevel, number>();
  return recs.map((r) => {
    let level = r.level;
    while ((level === "muy_marcada" || level === "clara") && (used.get(level) ?? 0) >= 2) level = LEVELS[LEVELS.indexOf(level) + 1];
    used.set(level, (used.get(level) ?? 0) + 1);
    return { ...r, level };
  });
}

/** Instituciones verificadas donde se ofrece la carrera + compatibilidad práctica (nunca excluye). */
export function institutionsFor(careerId: string, context: Partial<Context>): InstitutionOffer[] {
  const byInst = new Map<string, InstitutionOffer>();
  for (const prog of programsOf(careerId)) {
    const inst = INSTITUTION_BY_ID.get(prog.institutionId)!;
    const campuses = inst.campuses.filter((c) => c.role === "sede");
    const offer = byInst.get(inst.id) ?? {
      institutionId: inst.id,
      shortName: inst.shortName,
      name: inst.name,
      sector: inst.sector,
      website: inst.website,
      programs: [],
      campuses: campuses.map((c) => ({ name: c.name, address: c.address, zone: c.zone })),
      matchesSector:
        context.gestion === "publica" || context.gestion === "privada" ? context.gestion === inst.sector : null,
      campusInZone: campuses.length && context.zona ? campuses.some((c) => c.zone === context.zona) : null,
    };
    offer.programs.push({
      officialName: prog.displayName,
      units: prog.units.map((u) => u.name),
      level: prog.level,
      orientations: prog.orientations,
      startNote: prog.startNote,
      modality: prog.modality,
      durationText: prog.durationText,
      degreeTitle: prog.degreeTitle,
      toConfirm: prog.toConfirm,
      source: prog.source,
      verifiedAt: prog.verifiedAt,
    });
    byInst.set(inst.id, offer);
  }
  // Primero las que coinciden con la preferencia de sector; el resto se muestra igual.
  return [...byInst.values()].sort((a, b) => Number(b.matchesSector ?? 0) - Number(a.matchesSector ?? 0));
}

export const PENDING_DATA = ["duración", "título", "sedes de dictado", "modalidad", "ingreso", "aranceles y becas", "plan de estudios"];

/** Datos que siguen pendientes en la mayoría de las ofertas de una carrera. */
export function pendingFor(careerId: string): string[] {
  const progs = programsOf(careerId);
  if (!progs.length) return PENDING_DATA;
  const LABEL: Record<string, string> = { "requisitos de ingreso": "ingreso" };
  const counts = new Map<string, number>();
  for (const p of progs) for (const f of p.pending) counts.set(LABEL[f] ?? f, (counts.get(LABEL[f] ?? f) ?? 0) + 1);
  return PENDING_DATA.filter((f) => (counts.get(f) ?? 0) * 2 > progs.length);
}

export function relatedCareers(careerId: string, pool: ScoredCareer[], n = 3) {
  const c = CAREER_BY_ID.get(careerId);
  if (!c) return [];
  const isProf = (x: Career) => x.levels.includes("profesorado");
  return pool
    .filter((s) => s.career.id !== careerId && s.career.fields.some((f) => c.fields.includes(f)))
    .filter((s) => isProf(s.career) === isProf(c)) // no mezclar profesorados con carreras de grado
    .slice(0, n)
    .map((s) => ({ careerId: s.career.id, name: s.career.name }));
}

function evidenceFor(contribs: Contribution[], p: Profile, responses: ResponseRecord[]): EvidenceRef[] {
  const seen = new Set<string>();
  const out: EvidenceRef[] = [];
  for (const r of contribs) {
    const ev = [...p.facets[r.facet].evidence].sort((a, b) => b.delta - a.delta);
    for (const e of ev) {
      if (e.delta <= 0 || seen.has(e.itemId)) continue;
      seen.add(e.itemId);
      const prompt =
        e.itemId === "onboarding"
          ? "Lo que ya tenías en mente"
          : (() => { const it = resolveItemById(e.itemId, responses); return it ? itemText(it) : ""; })();
      out.push({ itemId: e.itemId, prompt, answer: e.answerLabel, note: `Se relaciona con ${r.label}.` });
      break;
    }
    if (out.length >= 3) break;
  }
  return out;
}

/** Recomendaciones sin IA: transparentes, basadas en las reglas. */
export function deterministicRecommendations(
  p: Profile,
  responses: ResponseRecord[],
  onboarding: Onboarding,
): { principal: Recommendation[]; discovery: Recommendation[] } {
  // Los profesorados son para quien se engancha con enseñar: si no, repiten la disciplina y tapan otras opciones.
  const teaches = p.facets["int.educacion"].score > 0.3;
  const all = scoreCareers(p);
  const ranked = teaches ? all : all.filter((s) => !s.career.levels.includes("profesorado"));
  const fieldCount = new Map<string, number>();
  const principal: ScoredCareer[] = [];
  for (const s of ranked) {
    if (principal.length >= 6) break;
    if (NICHE.test(s.career.name) || principal.some((x) => careerCore(x.career.name) === careerCore(s.career.name))) continue;
    const f = s.bestField.field.id;
    // Variedad: hasta 2 por campo.
    if ((fieldCount.get(f) ?? 0) >= 2) continue;
    fieldCount.set(f, (fieldCount.get(f) ?? 0) + 1);
    principal.push(s);
  }

  // Lo que escribió con sus palabras no se pierde por puntaje (D48): si lo contó dos veces va primero; si no, entre las tres primeras.
  const stated = new Map<string, string[]>();
  for (const { name, itemIds } of statedCareers(responses).reverse()) {
    const s = all.find((x) => x.career.name === name);
    if (!s) continue;
    stated.set(s.career.id, itemIds);
    const at = principal.findIndex((x) => careerCore(x.career.name) === careerCore(name));
    const to = itemIds.length > 1 ? 0 : 2;
    if (at >= 0 && at <= to) continue;
    if (at >= 0) principal.splice(at, 1);
    principal.splice(to, 0, s);
  }
  principal.splice(6);

  const topInterests = new Set(
    Object.values(p.facets)
      .filter((f) => FACETS[f.key].dimension === "intereses")
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((f) => f.key),
  );
  const known = new Set(onboarding.areasConocidas);
  const discoveryFields = new Set<string>();
  const discovery = ranked
    .filter((s) => !principal.includes(s) && !principal.some((x) => x.bestField.field.id === s.bestField.field.id))
    .filter((s) => {
      const dom = (Object.entries(s.bestField.field.profile) as [FacetKey, number][])
        .filter(([k]) => FACETS[k].dimension === "intereses")
        .sort((a, b) => b[1] - a[1])[0]?.[0];
      if (dom && (topInterests.has(dom) || known.has(dom))) return false;
      return s.bestField.contributions.filter((c) => c.weight > 0.05 && FACETS[c.facet].dimension !== "intereses").length >= 2;
    })
    .filter((s) => !discoveryFields.has(s.bestField.field.id) && discoveryFields.add(s.bestField.field.id))
    .slice(0, 2);

  const toRec = (s: ScoredCareer, kind: Recommendation["kind"]): Recommendation => {
    const c = s.bestField.contributions;
    const reasons = c.filter((r) => r.weight > 0.05).sort((a, b) => b.weight - a.weight).slice(0, 4);
    const misfits = c.filter((r) => r.weight < -0.05).sort((a, b) => a.weight - b.weight).slice(0, 3);
    const wrote = stated.get(s.career.id);
    const quotes: EvidenceRef[] = (wrote ?? []).slice(0, 2).flatMap((itemId) => {
      const answer = responses.find((r) => r.itemId === itemId)?.answer;
      const it = resolveItemById(itemId, responses);
      return answer?.kind === "text" && it ? [{ itemId, prompt: itemText(it), answer: answer.text, note: "Lo contaste con tus palabras." }] : [];
    });
    const unexplored = (Object.entries(s.bestField.field.profile) as [FacetKey, number][])
      .filter(([k, w]) => w >= 0.6 && p.facets[k].evidence.length === 0)
      .map(([k]) => FACETS[k].label);
    return {
      careerId: s.career.id,
      name: s.career.name,
      kind,
      level: kind === "descubrimiento" ? "exploratoria" : levelOf(s.score),
      why:
        kind === "descubrimiento"
          ? `No está entre tus intereses más marcados, pero se conecta con ${reasons.map((r) => r.label).slice(0, 2).join(" y ")}.`
          : [wrote && "Tiene que ver con algo que escribiste.", reasons.length && `Se relaciona con ${reasons.map((r) => r.label).slice(0, 3).join(", ")}.`].filter(Boolean).join(" "),
      evidence: [...quotes, ...evidenceFor(reasons, p, responses).filter((e) => !wrote?.includes(e.itemId))].slice(0, 3),
      matchingInterests: reasons.map((r) => r.label),
      activities: [],
      misfits: misfits.map((r) => `Suele ir de la mano de ${r.label}, y tus respuestas fueron por otro lado.`),
      unknowns: unexplored.map((u) => `Cómo te llevás con ${u}.`),
      related: relatedCareers(s.career.id, ranked),
      institutions: institutionsFor(s.career.id, p.context),
      pendingData: pendingFor(s.career.id),
    };
  };

  const recs = principal.map((s) => toRec(s, "principal"));
  // Una que subió por lo que escribió no puede mostrar menos afinidad que la que le sigue.
  for (let i = recs.length - 2; i >= 0; i--) {
    if (stated.has(recs[i].careerId) && LEVELS.indexOf(recs[i].level) > LEVELS.indexOf(recs[i + 1].level)) recs[i].level = recs[i + 1].level;
  }
  return { principal: capLevels(recs), discovery: discovery.map((s) => toRec(s, "descubrimiento")) };
}
