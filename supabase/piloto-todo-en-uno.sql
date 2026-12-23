-- Luzen · base de datos completa para el piloto (migraciones 0001 a 0005).
-- Pegar TODO en Supabase > SQL Editor y tocar Run. Generado desde supabase/migrations/.


-- ════════ 0001_init.sql ════════
-- ════════════════════════════════════════════════════════════════════
-- Luzen · Migración inicial
-- Principios:
--   · Minimización de datos: sin nombre, sin DNI, sin fecha de nacimiento,
--     sin ubicación exacta. Edad por rango y zona aproximada.
--   · Catálogo académico solo con datos verificados (fuente + fecha).
--   · Cada evaluación guarda la versión de metodología y de cada pregunta.
--   · RLS activado en TODAS las tablas. El cliente nunca usa service_role.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ─────────────── Tipos ───────────────
create type verification_status as enum ('pendiente', 'verificado', 'desactualizado', 'descartado');
create type institution_kind    as enum ('universidad', 'instituto_universitario', 'instituto_terciario', 'otro');
create type institution_sector  as enum ('publica', 'privada');
create type program_level       as enum ('grado', 'pregrado', 'tecnicatura', 'terciario', 'profesorado', 'ciclo');
create type study_modality      as enum ('presencial', 'virtual', 'mixta');
create type assessment_status   as enum ('en_curso', 'finalizada', 'abandonada');
create type app_role            as enum ('estudiante', 'editor', 'admin');

-- ─────────────── Usuarios ───────────────
-- auth.users lo gestiona Supabase Auth. Acá solo datos mínimos de la app.
create table public.users (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          app_role not null default 'estudiante',
  age_band      text check (age_band in ('15','16','17','18','otra')),
  school_year   text,
  zone          text check (zone in ('caba','gba_norte','gba_oeste','gba_sur','otra')),
  consent_version text not null,          -- versión del texto de consentimiento aceptado
  consent_at    timestamptz not null default now(),
  guardian_ack  boolean not null default false, -- aviso a adulto responsable (ver docs/PRIVACY.md)
  created_at    timestamptz not null default now()
);

-- ─────────────── Metodología versionada ───────────────
create table public.methodology_versions (
  version      text primary key,               -- ej. '0.1.0-draft'
  status       text not null check (status in ('borrador','en_revision','aprobada','retirada')),
  notes        text,
  reviewed_by  text,                            -- profesionales que la revisaron
  created_at   timestamptz not null default now()
);

create table public.questions (
  id          text primary key,                 -- ej. 'op-horas'
  dimension   text not null,
  kind        text not null check (kind in ('opening','core','deep','probe')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.question_versions (
  question_id text not null references public.questions(id),
  version     int  not null,
  methodology_version text not null references public.methodology_versions(version),
  format      text not null,
  definition  jsonb not null,                   -- prompt, opciones y señales (pesos)
  created_at  timestamptz not null default now(),
  primary key (question_id, version)
);

-- ─────────────── Evaluaciones ───────────────
create table public.assessments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.users(id) on delete cascade, -- null = visitante (no se persiste por defecto)
  methodology_version text not null references public.methodology_versions(version),
  status        assessment_status not null default 'en_curso',
  onboarding    jsonb not null,                 -- rango de edad, año, zona, áreas, consentimiento IA
  ai_consent    boolean not null default false,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  expires_at    timestamptz                     -- retención (ver política)
);
create index on public.assessments (user_id);

create table public.responses (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  position      int  not null,
  question_id   text not null,                  -- puede ser 'gen-n' (pregunta generada)
  question_version int not null,
  generated_definition jsonb,                   -- si fue generada por IA, su texto exacto
  answer        jsonb not null,
  derived       jsonb,                          -- señales extraídas por IA (recalculadas en servidor)
  created_at    timestamptz not null default now(),
  unique (assessment_id, position)
);

create table public.profiles (
  assessment_id uuid primary key references public.assessments(id) on delete cascade,
  coverage      jsonb not null,
  context       jsonb not null,
  tensions      text[] not null default '{}',
  created_at    timestamptz not null default now()
);

create table public.profile_dimensions (
  assessment_id uuid not null references public.profiles(assessment_id) on delete cascade,
  facet         text not null,
  dimension     text not null,
  score         numeric(5,4) not null,
  confidence    numeric(5,4) not null,
  evidence      jsonb not null,                 -- [{itemId, delta, answerLabel}]
  primary key (assessment_id, facet)
);

-- ─────────────── Catálogo académico (solo datos verificados) ───────────────
create table public.sources (
  id           uuid primary key default gen_random_uuid(),
  url          text not null,
  title        text,
  publisher    text,                            -- ej. institución o Ministerio
  retrieved_at timestamptz not null,
  snapshot_path text                            -- copia archivada (Storage), opcional
);

create table public.study_fields (               -- áreas metodológicas (no datos institucionales)
  id        text primary key,
  name      text not null,
  summary   text not null,
  profile   jsonb not null,                     -- pesos por faceta
  methodology_version text not null references public.methodology_versions(version)
);

create table public.institutions (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  short_name  text,
  kind        institution_kind not null,
  sector      institution_sector not null,
  website     text,
  source_id   uuid references public.sources(id),
  status      verification_status not null default 'pendiente',
  verified_at timestamptz,
  created_at  timestamptz not null default now()
);

create table public.campuses (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name           text not null,
  locality       text,                          -- localidad / partido
  zone           text check (zone in ('caba','gba_norte','gba_oeste','gba_sur','otra')),
  address        text,
  source_id      uuid references public.sources(id),
  status         verification_status not null default 'pendiente',
  verified_at    timestamptz
);

-- Carrera "conceptual" (ej. Licenciatura en Psicología) independiente de dónde se dicta.
create table public.careers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  knowledge_area text not null,
  field_id      text references public.study_fields(id),
  description   text,
  career_outcomes text[],
  status        verification_status not null default 'pendiente',
  created_at    timestamptz not null default now()
);

create table public.career_attributes (
  career_id uuid not null references public.careers(id) on delete cascade,
  facet     text not null,
  weight    numeric(4,3) not null check (weight between -1 and 1),
  primary key (career_id, facet)
);

-- Oferta concreta: una carrera en una institución (N:M entre careers e institutions).
create table public.programs (
  id               uuid primary key default gen_random_uuid(),
  career_id        uuid not null references public.careers(id) on delete cascade,
  institution_id   uuid not null references public.institutions(id) on delete cascade,
  official_name    text not null,
  level            program_level not null,
  degree_title     text,                         -- título otorgado
  duration_text    text,                         -- tal como lo publica la institución
  duration_years   numeric(3,1),
  admission        text,                         -- requisitos de ingreso
  fees_info        text,                         -- aranceles (texto + fecha, cambian seguido)
  scholarships     text,
  orientations     text[],
  source_id        uuid not null references public.sources(id),
  status           verification_status not null default 'pendiente',
  verified_at      timestamptz,
  unique (institution_id, official_name)
);

-- Una oferta puede dictarse en varias sedes y con distinta modalidad en cada una.
create table public.program_campuses (
  program_id uuid not null references public.programs(id) on delete cascade,
  campus_id  uuid not null references public.campuses(id) on delete cascade,
  modality   study_modality not null,
  shifts     text[],                            -- turnos, si se publican
  source_id  uuid references public.sources(id),
  primary key (program_id, campus_id, modality)
);

create table public.study_plans (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid not null references public.programs(id) on delete cascade,
  plan_code   text,                             -- ej. resolución / año del plan
  subjects    jsonb not null,                   -- [{name, year, term}]
  source_id   uuid not null references public.sources(id),
  verified_at timestamptz
);

-- ─────────────── Recomendaciones ───────────────
create table public.recommendations (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  field_id      text not null references public.study_fields(id),
  career_id     uuid references public.careers(id),
  kind          text not null check (kind in ('principal','descubrimiento')),
  level         text not null,                  -- nivel cualitativo, nunca porcentaje
  personal      numeric(5,4) not null,
  academic      numeric(5,4) not null,
  rank          int not null,
  created_at    timestamptz not null default now()
);

create table public.recommendation_reasons (
  id                uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations(id) on delete cascade,
  type   text not null check (type in ('razon','respaldo','no_encaja','falta_explorar','relacionada')),
  facet  text,
  text   text not null,
  response_question_id text                     -- trazabilidad a la respuesta que lo respalda
);

-- ─────────────── Espacio personal ───────────────
create table public.saved_careers (
  user_id    uuid not null references public.users(id) on delete cascade,
  career_id  uuid references public.careers(id) on delete cascade,
  program_id uuid references public.programs(id) on delete cascade,
  field_id   text references public.study_fields(id),
  created_at timestamptz not null default now(),
  check (num_nonnulls(career_id, program_id, field_id) = 1)
);
create unique index saved_unique on public.saved_careers (user_id, coalesce(career_id::text, program_id::text, field_id));

create table public.comparisons (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  program_ids uuid[] not null check (array_length(program_ids, 1) between 2 and 4),
  created_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════
-- RLS
-- ════════════════════════════════════════════════════════════════════
create or replace function public.has_role(r app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users u where u.id = auth.uid() and u.role = r);
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'users','methodology_versions','questions','question_versions','assessments','responses',
    'profiles','profile_dimensions','sources','study_fields','institutions','campuses','careers',
    'career_attributes','programs','program_campuses','study_plans','recommendations',
    'recommendation_reasons','saved_careers','comparisons'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Datos propios del estudiante
create policy "own user row" on public.users
  for all using (id = auth.uid()) with check (id = auth.uid() and role = 'estudiante');

create policy "own assessments" on public.assessments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own responses" on public.responses
  for all using (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));

create policy "own profiles" on public.profiles
  for select using (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own profile dims" on public.profile_dimensions
  for select using (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own recommendations" on public.recommendations
  for select using (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own reasons" on public.recommendation_reasons
  for select using (exists (
    select 1 from public.recommendations r join public.assessments a on a.id = r.assessment_id
    where r.id = recommendation_id and a.user_id = auth.uid()));

create policy "own saved" on public.saved_careers
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own comparisons" on public.comparisons
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Catálogo: lectura pública SOLO de lo verificado; escritura solo editores/admins.
create policy "public read verified institutions" on public.institutions for select using (status = 'verificado');
create policy "public read verified campuses"     on public.campuses     for select using (status = 'verificado');
create policy "public read verified careers"      on public.careers      for select using (status = 'verificado');
create policy "public read verified programs"     on public.programs     for select using (status = 'verificado');
create policy "public read career attrs"   on public.career_attributes for select using (true);
create policy "public read program campuses" on public.program_campuses for select using (true);
create policy "public read study plans"    on public.study_plans for select using (true);
create policy "public read sources"        on public.sources     for select using (true);
create policy "public read fields"         on public.study_fields for select using (true);
create policy "public read questions"      on public.questions for select using (is_active);
create policy "public read question versions" on public.question_versions for select using (true);
create policy "public read methodology"    on public.methodology_versions for select using (true);

do $$
declare t text;
begin
  foreach t in array array[
    'sources','study_fields','institutions','campuses','careers','career_attributes','programs',
    'program_campuses','study_plans','questions','question_versions','methodology_versions'
  ] loop
    execute format(
      'create policy "editors write %1$s" on public.%1$I for all using (public.has_role(''editor'') or public.has_role(''admin'')) with check (public.has_role(''editor'') or public.has_role(''admin''))', t);
  end loop;
end $$;

-- Retención: evaluaciones sin cuenta o vencidas se eliminan (job programado con pg_cron).
-- select cron.schedule('purge-expired', '0 4 * * *', $$delete from public.assessments where expires_at < now()$$);

insert into public.methodology_versions (version, status, notes)
values ('0.1.0-draft', 'borrador', 'Primera versión interna. Pendiente de revisión profesional.');


-- ════════ 0002_catalog_ai.sql ════════
-- ════════════════════════════════════════════════════════════════════
-- Luzen · 0002 — Catálogo normalizado + trazabilidad de IA + borrado de datos
-- ════════════════════════════════════════════════════════════════════

-- ─────────────── Unidades académicas (no confundir con institución ni sede) ───────────────
create type unit_kind as enum ('facultad', 'facultad_regional', 'escuela', 'departamento', 'instituto', 'area', 'listado');

create table public.academic_units (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name           text not null,                 -- tal como lo publica la fuente
  kind           unit_kind not null,            -- 'area'/'listado' cuando el sitio no habla de facultades
  source_id      uuid references public.sources(id),
  unique (institution_id, name)
);

-- Una oferta puede figurar en más de una unidad (p. ej. UP lista carreras en dos facultades).
create table public.program_units (
  program_id uuid not null references public.programs(id) on delete cascade,
  unit_id    uuid not null references public.academic_units(id) on delete cascade,
  primary key (program_id, unit_id)
);

-- Estado por campo: qué está verificado y qué no (duración, título, sedes, etc.).
alter table public.programs
  add column institution_slug text,            -- id estable del catálogo (ej. 'uba')
  add column level_inferred text,              -- clasificación editorial a partir del nombre oficial
  add column field_ids text[] not null default '{}',
  add column pending_fields text[] not null default '{}',
  add column start_note text,
  -- Los ciclos de complementación (requieren título previo) no se agrupan en una carrera.
  alter column career_id drop not null;
alter type program_level add value if not exists 'programa_conjunto';

-- Carrera = agrupación editorial de ofertas equivalentes entre instituciones.
alter table public.careers
  add column career_key text unique,
  add column field_ids text[] not null default '{}';

alter table public.institutions
  add column slug text unique,
  add column notes text[] not null default '{}';

alter table public.campuses
  add column role text check (role in ('sede', 'rectorado', 'posgrado', 'futura'));

-- Versión del catálogo con la que se generó cada informe.
create table public.catalog_versions (
  version    text primary key,                  -- ej. '2026-11-10'
  notes      text,
  created_at timestamptz not null default now()
);

-- ─────────────── Trazabilidad de IA ───────────────
alter table public.assessments
  add column catalog_version text references public.catalog_versions(version),
  add column engine jsonb;                      -- { mode, note, trace: [{task, model, promptVersion, ok}] }

alter table public.profiles
  add column exploratory jsonb;                 -- perfil exploratorio interpretado por IA

alter table public.recommendations
  add column career_key text,
  add column why text,
  alter column field_id drop not null,
  drop column personal,
  drop column academic;

alter table public.recommendation_reasons drop constraint recommendation_reasons_type_check;
alter table public.recommendation_reasons add constraint recommendation_reasons_type_check
  check (type in ('razon','respaldo','actividad','no_encaja','falta_explorar','relacionada'));

-- ─────────────── RLS de tablas nuevas ───────────────
alter table public.academic_units enable row level security;
alter table public.program_units enable row level security;
alter table public.catalog_versions enable row level security;

create policy "public read units" on public.academic_units for select using (true);
create policy "public read program units" on public.program_units for select using (true);
create policy "public read catalog versions" on public.catalog_versions for select using (true);
create policy "editors write units" on public.academic_units for all
  using (public.has_role('editor') or public.has_role('admin')) with check (public.has_role('editor') or public.has_role('admin'));
create policy "editors write program units" on public.program_units for all
  using (public.has_role('editor') or public.has_role('admin')) with check (public.has_role('editor') or public.has_role('admin'));
create policy "editors write catalog versions" on public.catalog_versions for all
  using (public.has_role('editor') or public.has_role('admin')) with check (public.has_role('editor') or public.has_role('admin'));

-- ─────────────── Eliminación de datos a pedido del usuario ───────────────
-- Borra todo lo del usuario autenticado (evaluaciones, respuestas, perfiles,
-- recomendaciones, guardados) por cascada. La baja de auth.users la completa
-- una función de servidor con privilegios (pendiente, ver docs/PRIVACY.md).
create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from public.users where id = auth.uid();
$$;
revoke all on function public.delete_my_data() from public;
grant execute on function public.delete_my_data() to authenticated;

insert into public.methodology_versions (version, status, notes)
values ('0.2.0', 'aprobada', 'Metodología exploratoria asistida por IA. Sin validación psicométrica. Revisión profesional opcional a futuro.');
insert into public.catalog_versions (version, notes)
values ('2026-11-10', 'Primera tanda: 11 instituciones prioritarias.');


-- ════════ 0003_accounts_pilot.sql ════════
-- ════════════════════════════════════════════════════════════════════
-- Luzen · 0003 — Cuentas (hito 8) + instrumentación del piloto
--   · Informe guardado tal como se mostró (snapshot), para no volver a llamar a la IA.
--   · Favoritos por carrera del catálogo (career_key, el id estable del JSON).
--   · Baja completa de la cuenta (auth.users) sin service_role en la app.
--   · Piloto: eventos anónimos (sin contenido de respuestas) y encuesta final.
--     Solo se pueden INSERTAR; leerlos requiere rol admin.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────── Evaluaciones guardadas ───────────────
alter table public.assessments
  add column report jsonb,                       -- informe tal como lo vio el estudiante
  add column cohort text;                        -- grupo del piloto (si vino con código de acceso)

create index if not exists assessments_user_finished on public.assessments (user_id, finished_at desc);

alter table public.users
  add column cohort text;

-- El estudiante escribe su propio perfil y recomendaciones al guardar (0001 solo permitía leerlas).
create policy "own profiles insert" on public.profiles
  for insert with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own profile dims insert" on public.profile_dimensions
  for insert with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own recommendations insert" on public.recommendations
  for insert with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid()));
create policy "own reasons insert" on public.recommendation_reasons
  for insert with check (exists (
    select 1 from public.recommendations r join public.assessments a on a.id = r.assessment_id
    where r.id = recommendation_id and a.user_id = auth.uid()));

-- ─────────────── Fila propia: nadie cambia su rol, pero un admin/editor puede actualizar su fila ───────────────
-- 0001 exigía role = 'estudiante' en toda escritura, así que un admin no podía guardar.
create or replace function public.my_role() returns app_role
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.users where id = auth.uid()), 'estudiante'::app_role)
$$;
revoke all on function public.my_role() from public;
grant execute on function public.my_role() to authenticated;

drop policy if exists "own user row" on public.users;
create policy "own user row" on public.users
  for all using (id = auth.uid()) with check (id = auth.uid() and role = public.my_role());

-- ─────────────── Favoritos por carrera del catálogo ───────────────
alter table public.saved_careers add column career_key text;
alter table public.saved_careers drop constraint if exists saved_careers_check;
alter table public.saved_careers add constraint saved_careers_one_target
  check (num_nonnulls(career_id, program_id, field_id, career_key) = 1);
drop index if exists public.saved_unique;
create unique index saved_unique on public.saved_careers
  (user_id, coalesce(career_id::text, program_id::text, field_id, career_key));

-- ─────────────── Baja completa de la cuenta ───────────────
-- Borra auth.users del usuario autenticado; por cascada se va public.users y todo lo suyo.
-- security definer: corre con los permisos del dueño de la función (postgres en Supabase).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  delete from public.users where id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- ─────────────── Piloto: eventos anónimos ───────────────
-- run_id es un id aleatorio por recorrido, generado en el navegador. No se guarda
-- ningún contenido de respuestas, ni IP, ni identificadores de dispositivo.
create table public.pilot_events (
  id         bigint generated always as identity primary key,
  run_id     uuid not null,
  cohort     text,
  type       text not null check (type in ('start','answer','back','finish','report','report_error','save','feedback')),
  position   int check (position between 0 and 80),
  item_id    text check (char_length(item_id) <= 40),
  ms         int check (ms between 0 and 86400000),    -- ms desde el inicio del recorrido
  meta       jsonb check (meta is null or pg_column_size(meta) < 600),
  created_at timestamptz not null default now()
);
create index on public.pilot_events (run_id);
create index on public.pilot_events (cohort, created_at);

create table public.pilot_feedback (
  id             bigint generated always as identity primary key,
  run_id         uuid not null,
  cohort         text,
  identification smallint check (identification between 1 and 5),
  discovery      smallint check (discovery between 1 and 5),
  usefulness     smallint check (usefulness between 1 and 5),
  trust          smallint check (trust between 1 and 5),
  comment        text check (char_length(comment) <= 600),
  created_at     timestamptz not null default now(),
  unique (run_id)
);

alter table public.pilot_events enable row level security;
alter table public.pilot_feedback enable row level security;

-- Defensa en profundidad (la anon key solo vive en el servidor): cohorte obligatoria,
-- fecha del servidor y solo las claves de meta conocidas.
create policy "anyone inserts pilot events" on public.pilot_events
  for insert to anon, authenticated with check (
    cohort is not null
    and created_at between now() - interval '1 minute' and now() + interval '1 minute'
    and (meta is null or (meta - array['ai','age','mode','answered']) = '{}'::jsonb));
create policy "admins read pilot events" on public.pilot_events
  for select using (public.has_role('admin'));
create policy "anyone inserts feedback" on public.pilot_feedback
  for insert to anon, authenticated with check (
    cohort is not null
    and created_at between now() - interval '1 minute' and now() + interval '1 minute');
create policy "admins read feedback" on public.pilot_feedback
  for select using (public.has_role('admin'));

-- Resumen por recorrido. security_invoker: respeta el RLS de quien consulta (solo admins ven filas).
create view public.pilot_runs with (security_invoker = true) as
select
  run_id,
  max(cohort)                                                     as cohort,
  min(created_at)                                                 as started_at,
  bool_or(type = 'finish')                                        as finished,
  bool_or(type = 'report')                                        as saw_report,
  bool_or(type = 'save')                                          as saved,
  max(position) filter (where type = 'answer')                    as last_position,
  max(ms) filter (where type = 'finish')                          as finish_ms,
  bool_or((meta ->> 'ai')::boolean) filter (where type = 'start') as ai,
  max(meta ->> 'age') filter (where type = 'start')               as age_band,
  max(meta ->> 'mode') filter (where type = 'report')             as report_mode
from public.pilot_events
group by run_id;

-- ─────────────── Retención (plazos a confirmar en la revisión legal) ───────────────
-- Requiere la extensión pg_cron (Database → Extensions). Si no está activa, este bloque no hace nada:
-- activarla y volver a ejecutar el bloque.
--   · evaluaciones guardadas: al vencer expires_at (365 días)
--   · métricas y encuesta del piloto: 180 días
--   · cuentas que pidieron un código y nunca entraron: 7 días
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-expired-assessments', '0 4 * * *',
      $$delete from public.assessments where expires_at < now()$$);
    perform cron.schedule('purge-pilot', '10 4 * * *',
      $$delete from public.pilot_events where created_at < now() - interval '180 days';
        delete from public.pilot_feedback where created_at < now() - interval '180 days'$$);
    perform cron.schedule('purge-unconfirmed-accounts', '20 4 * * *',
      $$delete from auth.users where last_sign_in_at is null and created_at < now() - interval '7 days'$$);
  end if;
end
$do$;

insert into public.methodology_versions (version, status, notes)
values ('0.3.0', 'aprobada', 'Conversación en vez de cuestionario: apertura libre, frases para completar, respuestas con palabras propias e informe que abre preguntas. Sin validación psicométrica.')
on conflict do nothing;

insert into public.catalog_versions (version, notes)
values ('2026-12-14', 'Duración y título de 162 ofertas (carreras más frecuentes en los informes), con fuente oficial y fecha.')
on conflict do nothing;


-- ════════ 0004_methodology_0_4.sql ════════
-- Luzen · 0004 — Registro de la metodología 0.4.0 (15/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.4.0', 'aprobada', 'Escritura libre también sin IA, portada sin la mecánica a la vista, campo educativo ("El mapa es más grande") y red de seguridad por palabras clave. Sin validación psicométrica.')
on conflict do nothing;


-- ════════ 0005_methodology_0_4_1.sql ════════
-- Luzen · 0005 — Registro de la metodología 0.4.1 (15/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.4.1', 'aprobada', 'Seis áreas de interés nuevas para marcar al empezar (inteligencia artificial y datos, videojuegos, música y sonido, deporte, idiomas, turismo y gastronomía), con sus carreras y señales en preguntas existentes. Sin validación psicométrica.')
on conflict do nothing;


-- ════════ 0006_methodology_0_5_0.sql ════════
-- Luzen · 0006 — Registro de la metodología 0.5.0 (23/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.5.0', 'aprobada', 'Juegos en lugar de escalas (cartas, esto o aquello, escenas para tocar, fichas), preguntas indirectas, áreas al final del recorrido e informe con mapa, palabras y una lectura entre líneas. Sin validación psicométrica.')
on conflict do nothing;
