/**
 * Validación del informe que el cliente pide guardar. El informe es del propio
 * estudiante (RLS: solo lo ve él), pero igual se valida forma y tamaño para no
 * guardar cualquier cosa en la base.
 */
import { z } from "zod";
import { FACET_KEYS, type FacetKey } from "../methodology/dimensions";

const s = (max: number) => z.string().max(max);
const theme = z.object({ label: s(160), detail: s(800) });
const level = z.enum(["muy_marcada", "clara", "posible", "exploratoria"]);

const facet = z.enum(FACET_KEYS as [FacetKey, ...FacetKey[]]);
const unit = z.number().min(-1).max(1);

const institution = z.object({
  institutionId: s(40),
  shortName: s(80),
  name: s(200),
  sector: z.enum(["publica", "privada"]),
  website: s(300),
  programs: z
    .array(
      z.object({
        officialName: s(300),
        units: z.array(s(200)).max(6),
        level: s(40),
        orientations: z.array(s(200)).max(20),
        startNote: s(300).optional(),
        modality: s(40).optional(),
        durationText: s(120).optional(),
        degreeTitle: s(200).optional(),
        toConfirm: z.boolean().optional(),
        source: s(500),
        verifiedAt: s(40),
      }),
    )
    .max(12),
  campuses: z.array(z.object({ name: s(200), address: s(300), zone: s(40) })).max(20),
  matchesSector: z.boolean().nullable(),
  campusInZone: z.boolean().nullable(),
});

const recommendation = z.object({
  careerId: s(120),
  name: s(200),
  kind: z.enum(["principal", "descubrimiento"]),
  level,
  why: s(1500),
  evidence: z.array(z.object({ itemId: s(40), prompt: s(400), answer: s(900), note: s(400) })).max(10),
  matchingInterests: z.array(s(160)).max(12),
  activities: z.array(s(300)).max(12),
  misfits: z.array(s(400)).max(8),
  unknowns: z.array(s(400)).max(8),
  related: z.array(z.object({ careerId: s(120), name: s(200) })).max(10),
  institutions: z.array(institution).max(12),
  pendingData: z.array(s(80)).max(12),
});

export const ReportSchema = z.object({
  methodologyVersion: s(20),
  catalogVersion: s(20),
  generatedAt: s(40),
  answeredCount: z.number().int().min(0).max(80),
  engine: z.object({
    mode: z.enum(["ia", "reglas"]),
    note: s(400).optional(),
    trace: z.array(z.object({ task: s(40), model: s(60), promptVersion: s(20), ok: z.boolean() })).max(80),
  }),
  profile: z.object({
    summary: s(1500),
    primary: z.array(theme).max(8),
    secondary: z.array(theme).max(8),
    combinations: z.array(theme).max(8),
    hobbies: z.array(theme).max(8),
    tensions: z.array(theme).max(8),
    unexplored: z.array(s(400)).max(10),
  }),
  highlights: z.array(z.object({ dimension: s(40), label: s(80), items: z.array(s(300)).max(10) })).max(12),
  context: z.record(z.string().max(40), s(200)).refine((r) => Object.keys(r).length <= 20, "demasiadas entradas"),
  principal: z.array(recommendation).max(8),
  discovery: z.array(recommendation).max(6),
  narrative: s(3000).optional(),
  echoes: z.array(z.object({ prompt: s(300), text: s(400) })).max(4).optional(),
  questions: z.array(s(240)).max(6).optional(),
  map: z.object({ x: unit, y: unit, near: z.array(facet).max(3), far: facet.optional(), emerging: z.array(facet).max(3) }).optional(),
  words: z.array(z.object({ text: s(40), weight: z.number().min(0).max(1), own: z.boolean() })).max(30).optional(),
  reading: z.object({ text: s(700), from: z.array(s(300)).max(4) }).optional(),
  closing: s(1500).optional(),
});
