-- ════════════════════════════════════════════════════════════════════
-- PROJECT · 0003 — Cuentas (hito 8) + instrumentación del piloto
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
