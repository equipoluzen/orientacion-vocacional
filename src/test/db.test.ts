/**
 * Migraciones + RLS contra Postgres real (PGlite, Postgres compilado a WASM),
 * con un esquema `auth` que imita el de Supabase: auth.users, auth.uid() y los
 * roles anon / authenticated.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const MIG = path.resolve(__dirname, "../../supabase/migrations");
// pgcrypto no existe en PGlite; gen_random_uuid() es nativa desde Postgres 13.
const sql = (f: string) =>
  readFileSync(path.join(MIG, f), "utf8").replace(/create extension if not exists "pgcrypto";/, "");

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const ADMIN = "00000000-0000-0000-0000-0000000000ad";

let db: PGlite;

/** Ejecuta como un rol de Supabase (anon / authenticated con un usuario). */
async function as<T>(role: "anon" | "authenticated", uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false); set role ${role};`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const f of ["0001_init.sql", "0002_catalog_ai.sql", "0003_accounts_pilot.sql", "0004_methodology_0_4.sql", "0005_methodology_0_4_1.sql", "0006_methodology_0_5_0.sql"]) await db.exec(sql(f));
  await db.exec(`
    grant usage on schema public to anon, authenticated;
    grant all on all tables in schema public to anon, authenticated;
    grant all on all sequences in schema public to anon, authenticated;
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x'), ('${ADMIN}', 'ad@x');
    insert into public.users (id, consent_version) values ('${A}', 't'), ('${B}', 't');
    insert into public.users (id, consent_version, role) values ('${ADMIN}', 't', 'admin');
  `);
}, 60_000);

describe("migraciones", () => {
  it("el catálogo generado se carga y el público ve solo lo verificado", async () => {
    await db.exec(readFileSync(path.resolve(__dirname, "../../supabase/seed/catalog.sql"), "utf8"));
    const pub = await as("anon", null, () =>
      db.query<{ n: number; d: number; t: number }>(
        "select count(*)::int as n, count(duration_text)::int as d, count(degree_title)::int as t from public.programs",
      ),
    );
    expect(pub.rows[0].n).toBeGreaterThan(400);
    expect(pub.rows[0].d).toBeGreaterThan(150);
    expect(pub.rows[0].t).toBeGreaterThan(130);
  });

  it("aplican completas", async () => {
    const { rows } = await db.query<{ n: number }>(
      "select count(*)::int as n from information_schema.tables where table_schema = 'public'",
    );
    expect(rows[0].n).toBeGreaterThan(20);
  });
});

describe("RLS · evaluaciones y favoritos", () => {
  it("cada estudiante ve solo lo suyo", async () => {
    await as("authenticated", A, () =>
      db.query(
        `insert into public.assessments (user_id, methodology_version, onboarding, report, status)
         values ($1, '0.2.0', '{}', '{"principal":[]}', 'finalizada')`,
        [A],
      ),
    );
    const mine = await as("authenticated", A, () => db.query("select id from public.assessments"));
    const theirs = await as("authenticated", B, () => db.query("select id from public.assessments"));
    const anon = await as("anon", null, () => db.query("select id from public.assessments"));
    expect(mine.rows).toHaveLength(1);
    expect(theirs.rows).toHaveLength(0);
    expect(anon.rows).toHaveLength(0);
  });

  it("no se puede escribir a nombre de otro", async () => {
    await expect(
      as("authenticated", B, () =>
        db.query(`insert into public.assessments (user_id, methodology_version, onboarding) values ($1, '0.2.0', '{}')`, [A]),
      ),
    ).rejects.toThrow();
  });

  it("nadie se asigna un rol", async () => {
    await expect(
      as("authenticated", B, () => db.query(`update public.users set role = 'admin' where id = $1`, [B])),
    ).rejects.toThrow();
  });

  it("favoritos por career_key, sin duplicados", async () => {
    await as("authenticated", A, () =>
      db.query(`insert into public.saved_careers (user_id, career_key) values ($1, 'psicologia')`, [A]),
    );
    await expect(
      as("authenticated", A, () =>
        db.query(`insert into public.saved_careers (user_id, career_key) values ($1, 'psicologia')`, [A]),
      ),
    ).rejects.toThrow();
    const other = await as("authenticated", B, () => db.query("select * from public.saved_careers"));
    expect(other.rows).toHaveLength(0);
  });

  it("guardar escribe perfil, dimensiones, recomendaciones y razones propias", async () => {
    await as("authenticated", B, async () => {
      const { rows } = await db.query<{ id: string }>(
        `insert into public.assessments (user_id, methodology_version, onboarding, status) values ($1, '0.2.0', '{}', 'finalizada') returning id`,
        [B],
      );
      const id = rows[0].id;
      await db.query(`insert into public.profiles (assessment_id, coverage, context, exploratory) values ($1, '{}', '{}', '{}')`, [id]);
      await db.query(
        `insert into public.profile_dimensions (assessment_id, facet, dimension, score, confidence, evidence) values ($1, 'f', 'd', 0.5, 0.5, '[]')`,
        [id],
      );
      const rec = await db.query<{ id: string }>(
        `insert into public.recommendations (assessment_id, career_key, kind, level, rank, why) values ($1, 'psicologia', 'principal', 'alta', 0, 'x') returning id`,
        [id],
      );
      await db.query(`insert into public.recommendation_reasons (recommendation_id, type, text) values ($1, 'actividad', 'x')`, [rec.rows[0].id]);
    });
    const reasons = await as("authenticated", B, () => db.query("select * from public.recommendation_reasons"));
    expect(reasons.rows).toHaveLength(1);
    const foreign = await as("authenticated", A, () => db.query("select * from public.recommendations"));
    expect(foreign.rows).toHaveLength(0);
  });

  it("no se escriben recomendaciones en evaluaciones ajenas", async () => {
    const { rows } = await db.query<{ id: string }>(`select id from public.assessments where user_id = $1`, [B]);
    await expect(
      as("authenticated", A, () =>
        db.query(`insert into public.recommendations (assessment_id, career_key, kind, level, rank) values ($1, 'x', 'principal', 'alta', 9)`, [rows[0].id]),
      ),
    ).rejects.toThrow();
  });

  it("un admin actualiza su fila sin perder ni cambiar el rol", async () => {
    await as("authenticated", ADMIN, () => db.query(`update public.users set consent_version = 'v2' where id = $1`, [ADMIN]));
    const { rows } = await db.query<{ role: string; consent_version: string }>(`select role, consent_version from public.users where id = $1`, [ADMIN]);
    expect(rows[0]).toEqual({ role: "admin", consent_version: "v2" });
    await expect(
      as("authenticated", ADMIN, () => db.query(`update public.users set role = 'editor' where id = $1`, [ADMIN])),
    ).rejects.toThrow();
  });
});

describe("RLS · piloto", () => {
  const run = "11111111-1111-1111-1111-111111111111";

  it("anónimos insertan eventos y encuesta, pero no los leen", async () => {
    await as("anon", null, async () => {
      await db.query(
        `insert into public.pilot_events (run_id, cohort, type, position, ms, meta) values
         ($1, 'c1', 'start', 0, 0, '{"ai":true,"age":"16"}'),
         ($1, 'c1', 'answer', 1, 9000, null),
         ($1, 'c1', 'answer', 2, 20000, null),
         ($1, 'c1', 'finish', 2, 61000, null),
         ($1, 'c1', 'report', null, 70000, '{"mode":"ia"}')`,
        [run],
      );
      await db.query(
        `insert into public.pilot_feedback (run_id, cohort, identification, discovery, usefulness, trust) values ($1, 'c1', 4, 5, 4, 3)`,
        [run],
      );
    });
    const ev = await as("anon", null, () => db.query("select * from public.pilot_events"));
    const fb = await as("authenticated", A, () => db.query("select * from public.pilot_feedback"));
    expect(ev.rows).toHaveLength(0);
    expect(fb.rows).toHaveLength(0);
  });

  it("solo un admin ve el resumen por recorrido", async () => {
    const student = await as("authenticated", A, () => db.query("select * from public.pilot_runs"));
    expect(student.rows).toHaveLength(0);
    const admin = await as("authenticated", ADMIN, () =>
      db.query<{ finished: boolean; finish_ms: number; last_position: number; ai: boolean; age_band: string; report_mode: string }>(
        "select * from public.pilot_runs",
      ),
    );
    expect(admin.rows).toHaveLength(1);
    expect(admin.rows[0]).toMatchObject({ finished: true, finish_ms: 61000, last_position: 2, ai: true, age_band: "16", report_mode: "ia" });
  });

  it("valida tipos de evento", async () => {
    await expect(
      as("anon", null, () => db.query(`insert into public.pilot_events (run_id, cohort, type) values ($1, 'c1', 'hack')`, [run])),
    ).rejects.toThrow();
  });

  it("exige cohorte, fecha del servidor y claves de meta conocidas", async () => {
    const bad = [
      `insert into public.pilot_events (run_id, type) values ($1, 'start')`,
      `insert into public.pilot_events (run_id, cohort, type, meta) values ($1, 'c1', 'start', '{"email":"x"}')`,
      `insert into public.pilot_events (run_id, cohort, type, created_at) values ($1, 'c1', 'start', now() - interval '2 days')`,
    ];
    for (const q of bad) await expect(as("anon", null, () => db.query(q, [run]))).rejects.toThrow();
  });
});

describe("baja de cuenta", () => {
  it("borra auth.users y todo lo del usuario, y nada más", async () => {
    await as("authenticated", A, () => db.query("select public.delete_my_account()"));
    const left = await db.query("select id from auth.users order by id");
    expect((left.rows as { id: string }[]).map((r) => r.id)).toEqual([B, ADMIN]);
    const assessments = await db.query(`select * from public.assessments where user_id = '${A}'`);
    const saved = await db.query(`select * from public.saved_careers where user_id = '${A}'`);
    expect(assessments.rows).toHaveLength(0);
    expect(saved.rows).toHaveLength(0);
  });

  it("anónimos no pueden ejecutarla", async () => {
    await expect(as("anon", null, () => db.query("select public.delete_my_account()"))).rejects.toThrow();
  });
});
