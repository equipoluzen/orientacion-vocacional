import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { METHODOLOGY_VERSION, FACETS } from "@/domain/methodology/dimensions";
import { buildProfile } from "@/domain/methodology/profile";
import type { AssessmentState } from "@/domain/methodology/schemas";
import type { ResponseRecord } from "@/domain/methodology/types";
import type { Report } from "@/domain/report/types";
import { CONSENT_VERSION, isMinor } from "@/domain/consent";

/** Días que se conserva una evaluación guardada (a confirmar en la revisión legal previa al lanzamiento). */
export const RETENTION_DAYS = 365;

export type SaveConsent = { accepted: boolean; guardianAck: boolean };

export class ConsentRequired extends Error {
  constructor(public reason: "consent" | "guardian") {
    super(`consent_required:${reason}`);
  }
}

/**
 * Fila mínima del estudiante (public.users). Se crea la primera vez que guarda,
 * con el consentimiento explícito; si es menor, también el aviso a un adulto.
 */
export async function ensureProfile(
  sb: SupabaseClient,
  user: User,
  onboarding: AssessmentState["onboarding"],
  consent: SaveConsent | undefined,
  cohort: string | null,
) {
  const { data: existing, error: readError } = await sb
    .from("users")
    .select("id, consent_version, guardian_ack")
    .eq("id", user.id)
    .maybeSingle();
  if (readError) throw readError;
  if (existing && existing.consent_version === CONSENT_VERSION) {
    // El aviso al adulto se exige por cada informe de 15–17, aunque la cuenta ya tenga consentimiento
    // (p. ej. si el primer guardado declaró 18).
    if (!isMinor(onboarding.edad) || existing.guardian_ack) return;
    if (!consent?.guardianAck) throw new ConsentRequired("guardian");
    const { error } = await sb.from("users").update({ guardian_ack: true }).eq("id", user.id);
    if (error) throw error;
    return;
  }
  if (!consent?.accepted) throw new ConsentRequired("consent");
  if (isMinor(onboarding.edad) && !consent.guardianAck) throw new ConsentRequired("guardian");

  const row = {
    id: user.id,
    age_band: onboarding.edad,
    school_year: onboarding.anio,
    zone: onboarding.zona,
    consent_version: CONSENT_VERSION,
    consent_at: new Date().toISOString(),
    guardian_ack: consent.guardianAck,
    cohort,
  };
  const { error } = existing
    ? await sb.from("users").update(row).eq("id", user.id)
    : await sb.from("users").insert(row);
  if (error) throw error;
}

/**
 * Persiste una evaluación finalizada: el informe tal como se mostró (snapshot)
 * y, para análisis, respuestas, perfil y recomendaciones normalizadas.
 * RLS garantiza que solo pueda escribir sus propias filas.
 */
export async function saveFinishedAssessment(
  sb: SupabaseClient,
  user: User,
  state: AssessmentState,
  report: Report,
  cohort: string | null,
): Promise<string> {
  const responses = state.responses as ResponseRecord[];
  const profile = buildProfile(responses, state.onboarding);
  const expires = new Date(Date.now() + RETENTION_DAYS * 864e5).toISOString();

  const { data: a, error } = await sb
    .from("assessments")
    .insert({
      user_id: user.id,
      methodology_version: METHODOLOGY_VERSION,
      catalog_version: report.catalogVersion,
      engine: report.engine, // modo, modelos y versiones de prompt usados
      report,
      cohort,
      status: "finalizada",
      onboarding: state.onboarding,
      ai_consent: state.onboarding.aceptaIA,
      finished_at: new Date().toISOString(),
      expires_at: expires,
    })
    .select("id")
    .single();
  if (error || !a) throw error ?? new Error("insert_failed");

  // Lo normalizado es para análisis: si falla, el informe igual queda guardado.
  try {
    await must(
      sb.from("responses").insert(
        responses.map((r, i) => ({
          assessment_id: a.id,
          position: i,
          question_id: r.itemId,
          question_version: r.itemVersion,
          generated_definition: r.generatedItem ?? null,
          answer: r.answer,
          // La marca de malestar no se guarda en la cuenta: solo sirve durante el recorrido.
          derived: r.derived ? { signals: r.derived.signals, themes: r.derived.themes } : null,
        })),
      ),
    );
    await must(
      sb.from("profiles").insert({
        assessment_id: a.id,
        coverage: profile.coverage,
        context: profile.context,
        tensions: profile.tensions,
        exploratory: report.profile,
      }),
    );
    await must(
      sb.from("profile_dimensions").insert(
        Object.values(profile.facets).map((f) => ({
          assessment_id: a.id,
          facet: f.key,
          dimension: FACETS[f.key].dimension,
          score: f.score,
          confidence: f.confidence,
          evidence: f.evidence,
        })),
      ),
    );
    for (const [rank, m] of [...report.principal, ...report.discovery].entries()) {
      const { data: rec } = await sb
        .from("recommendations")
        .insert({ assessment_id: a.id, career_key: m.careerId, kind: m.kind, level: m.level, rank, why: m.why })
        .select("id")
        .single();
      if (!rec) continue;
      await must(
        sb.from("recommendation_reasons").insert([
          ...m.matchingInterests.map((t) => ({ recommendation_id: rec.id, type: "razon", text: t })),
          ...m.evidence.map((e) => ({ recommendation_id: rec.id, type: "respaldo", text: e.note, response_question_id: e.itemId })),
          ...m.activities.map((t) => ({ recommendation_id: rec.id, type: "actividad", text: t })),
          ...m.misfits.map((t) => ({ recommendation_id: rec.id, type: "no_encaja", text: t })),
          ...m.unknowns.map((t) => ({ recommendation_id: rec.id, type: "falta_explorar", text: t })),
          ...m.related.map((x) => ({ recommendation_id: rec.id, type: "relacionada", text: x.careerId })),
        ]),
      );
    }
  } catch (e) {
    console.error("[assessments] guardado parcial de datos normalizados", a.id, e);
  }
  return a.id as string;
}

async function must(q: PromiseLike<{ error: unknown }>) {
  const { error } = await q;
  if (error) throw error;
}

export type AssessmentSummary = {
  id: string;
  finishedAt: string;
  mode: "ia" | "reglas";
  top: { careerId: string; name: string; level: string }[];
  discovery: { careerId: string; name: string }[];
  summary: string;
};

export async function listAssessments(sb: SupabaseClient): Promise<AssessmentSummary[]> {
  const { data, error } = await sb
    .from("assessments")
    .select("id, finished_at, report")
    .eq("status", "finalizada")
    .not("report", "is", null)
    .order("finished_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row.report as Report;
    return {
      id: row.id,
      finishedAt: row.finished_at,
      mode: r.engine.mode,
      top: r.principal.slice(0, 4).map((m) => ({ careerId: m.careerId, name: m.name, level: m.level })),
      discovery: r.discovery.slice(0, 3).map((m) => ({ careerId: m.careerId, name: m.name })),
      summary: r.profile.summary,
    };
  });
}

export async function getAssessmentReport(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.from("assessments").select("id, finished_at, report").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? { id: data.id as string, finishedAt: data.finished_at as string, report: data.report as Report } : null;
}

export async function deleteAssessment(sb: SupabaseClient, id: string) {
  const { error, count } = await sb.from("assessments").delete({ count: "exact" }).eq("id", id);
  if (error) throw error;
  return (count ?? 0) > 0;
}

// ─────────────── Favoritos ───────────────
export async function listFavorites(sb: SupabaseClient): Promise<{ careerKey: string; createdAt: string }[]> {
  const { data, error } = await sb
    .from("saved_careers")
    .select("career_key, created_at")
    .not("career_key", "is", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({ careerKey: r.career_key as string, createdAt: r.created_at as string }));
}

/** La cuenta todavía no tiene su fila (se crea al guardar el primer informe, con consentimiento). */
export class NoProfile extends Error {}

export async function addFavorite(sb: SupabaseClient, user: User, careerKey: string) {
  const { error } = await sb.from("saved_careers").insert({ user_id: user.id, career_key: careerKey });
  const code = (error as { code?: string } | null)?.code;
  // 23505 = ya estaba guardada: la operación es idempotente.
  if (!error || code === "23505") return;
  if (code === "23503") throw new NoProfile("no_profile");
  throw error;
}

export async function removeFavorite(sb: SupabaseClient, careerKey: string) {
  const { error } = await sb.from("saved_careers").delete().eq("career_key", careerKey);
  if (error) throw error;
}

// ─────────────── Derecho de acceso ───────────────
/** Todo lo que la plataforma guarda de la persona, en un JSON legible. */
export async function exportMyData(sb: SupabaseClient, user: User) {
  const [profile, assessments, favorites] = await Promise.all([
    sb.from("users").select("age_band, school_year, zone, consent_version, consent_at, guardian_ack, cohort, created_at").eq("id", user.id).maybeSingle(),
    sb
      .from("assessments")
      .select(
        "id, started_at, finished_at, expires_at, methodology_version, catalog_version, onboarding, ai_consent, engine, cohort, report, " +
          "responses(position, question_id, question_version, answer, generated_definition, derived), " +
          "profiles(coverage, context, tensions, exploratory, profile_dimensions(facet, dimension, score, confidence, evidence)), " +
          "recommendations(career_key, kind, level, rank, why, recommendation_reasons(type, text, response_question_id))",
      )
      .order("finished_at", { ascending: false }),
    sb.from("saved_careers").select("career_key, created_at"),
  ]);
  const failed = [profile, assessments, favorites].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    exportedAt: new Date().toISOString(),
    account: { email: user.email ?? null, createdAt: user.created_at, provider: user.app_metadata?.provider ?? null },
    profile: profile.data ?? null,
    assessments: assessments.data ?? [],
    favorites: favorites.data ?? [],
    note: "Datos que guarda la plataforma sobre tu cuenta. Podés borrarlos desde Mi recorrido.",
  };
}
