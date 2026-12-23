-- Luzen · 0006 — Registro de la metodología 0.5.0 (23/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.5.0', 'aprobada', 'Juegos en lugar de escalas (cartas, esto o aquello, escenas para tocar, fichas), preguntas indirectas, áreas al final del recorrido e informe con mapa, palabras y una lectura entre líneas. Sin validación psicométrica.')
on conflict do nothing;
