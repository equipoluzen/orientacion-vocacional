-- Luzen · 0005 — Registro de la metodología 0.4.1 (15/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.4.1', 'aprobada', 'Seis áreas de interés nuevas para marcar al empezar (inteligencia artificial y datos, videojuegos, música y sonido, deporte, idiomas, turismo y gastronomía), con sus carreras y señales en preguntas existentes. Sin validación psicométrica.')
on conflict do nothing;
