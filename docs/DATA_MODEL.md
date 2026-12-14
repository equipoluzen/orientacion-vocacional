# Modelo de datos (v0.2)

SQL: `supabase/migrations/0001_init.sql`, `0002_catalog_ai.sql` y `0003_accounts_pilot.sql`; datos del catálogo: `supabase/seed/catalog.sql` (generado). RLS activado en todas las tablas. Migraciones, seed y políticas RLS se prueban en cada `npm test` contra PostgreSQL embebido (PGlite) con un esquema `auth` simulado (`src/test/db.test.ts`).

## Tres zonas

```
EVALUACIÓN (privada, por usuario)      CATÁLOGO (público, solo verificado)        METODOLOGÍA (versionada)
users                                   sources ◄────────────────┐                methodology_versions
 └─ assessments ── onboarding (jsonb)   institutions ── campuses  │                 └─ question_versions
     ├─ responses (item + versión)       │                        │                      └─ questions
     ├─ profiles                         programs ◄── careers ── career_attributes   study_fields (perfiles)
     │   └─ profile_dimensions           │  ├─ program_campuses (sede + modalidad)
     └─ recommendations                  │  └─ study_plans (materias)
         └─ recommendation_reasons       └─ todo con source_id + status + verified_at
saved_careers · comparisons
```

## Decisiones clave

**Carrera ≠ oferta.** `careers` es la carrera conceptual ("Licenciatura en Psicología"); `programs` es esa carrera en una institución concreta, con su nombre oficial, título, duración, ingreso y aranceles. Una carrera se vincula con muchas instituciones; cada `program` se dicta en una o varias sedes (`program_campuses`) y la modalidad puede variar por sede. Así no asumimos que todas las sedes dictan todo.

**Todo dato académico tiene fuente.** `programs.source_id` es obligatorio; instituciones, sedes y planes también apuntan a `sources` (URL, editor, fecha de consulta). `status` (`pendiente`/`verificado`/`desactualizado`/`descartado`) + `verified_at`. RLS solo expone filas `verificado` al público.

**Duración tal como se publica.** `duration_text` guarda el texto oficial; `duration_years` es un número derivado para filtrar. Aranceles en texto con fecha, porque cambian seguido.

**Metodología versionada.** Cada `assessment` guarda `methodology_version`; cada `response` guarda `question_id` + `question_version`. Si se cambia el texto o los pesos de una pregunta, se crea una versión nueva y las evaluaciones viejas siguen siendo interpretables. Las preguntas generadas por IA guardan su texto exacto en `generated_definition`.

**Trazabilidad de recomendaciones.** `recommendation_reasons.type` ∈ razón · respaldo · no_encaja · falta_explorar · relacionada. Los respaldos referencian la pregunta que los originó. `recommendations.level` es cualitativo; no se guarda ni muestra porcentaje.

**Unidades académicas.** `academic_units` (facultad, facultad regional, escuela, departamento, instituto, o "área"/"listado" cuando el sitio no habla de facultades) y `program_units` (N:M: una oferta puede figurar en dos facultades).

**Campos de estudio vs. carreras.** `study_fields` (39) son perfiles de facetas que usa el motor para preseleccionar. Cada oferta se clasifica en uno o más campos (`programs.field_ids`) y cada carrera hereda los de sus ofertas (`careers.field_ids`). Es clasificación editorial, no dato institucional. `careers.career_key` agrupa ofertas equivalentes entre instituciones.

**Trazabilidad de IA.** `assessments.engine` guarda modo (IA o reglas), modelos y versiones de prompt de cada llamada; `assessments.catalog_version` la versión del catálogo; `profiles.exploratory` el perfil interpretado por IA; `recommendations.why` la explicación.

**Eliminación.** `delete_my_data()` borra los datos del usuario; `delete_my_account()` (0003) borra además su fila de `auth.users`. Ambas son `security definer` y solo para `authenticated`.

**Informe guardado (0003).** `assessments.report` guarda la foto del informe tal como se vio (D22) y `assessments.cohort` el grupo del piloto. `saved_careers.career_key` permite marcar como favorita una carrera del catálogo en JSON; un `check` exige exactamente un destino.

**Piloto (0003).** `pilot_events` (inicio, respuesta, atrás, fin, informe, guardado, encuesta; con `run_id` aleatorio, posición, id de pregunta, milisegundos y `meta` acotada) y `pilot_feedback` (cuatro puntajes 1–5 y comentario). Cualquiera puede insertar con límites de tamaño; solo `admin` lee. La vista `pilot_runs` (`security_invoker`) resume cada recorrido.

**Datos mínimos del usuario.** Sin nombre, DNI ni fecha de nacimiento: rango de edad, año escolar, zona aproximada, versión de consentimiento aceptada. El mail vive solo en `auth.users` (Supabase Auth).

**Retención.** `assessments.expires_at` + purgas diarias con `pg_cron`, programadas al final de 0003 si la extensión está activa (también métricas del piloto a 180 días y cuentas nunca usadas a 7). El plazo final se confirma en la revisión legal previa al lanzamiento.

## Roles

`estudiante` (default), `editor` (catálogo y preguntas), `admin`. La función `has_role()` es `security definer` y las políticas de escritura del catálogo la usan. Un usuario no puede auto-asignarse rol (la política de `users` fuerza `role = 'estudiante'`).

## Entidades del brief

Todas incluidas: users, assessments, questions, question_versions, responses, profiles, profile_dimensions, careers, career_attributes, institutions, campuses, programs, study_plans, recommendations, recommendation_reasons, saved_careers, comparisons. Agregadas: `sources`, `methodology_versions`, `catalog_versions`, `study_fields`, `academic_units`, `program_units`, `program_campuses`.
