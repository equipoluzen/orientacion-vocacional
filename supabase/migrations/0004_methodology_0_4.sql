-- Luzen · 0004 — Registro de la metodología 0.4.0 (15/12/2026).
-- Las evaluaciones guardan su versión de metodología con clave foránea: sin esta fila, guardar falla.
insert into public.methodology_versions (version, status, notes)
values ('0.4.0', 'aprobada', 'Escritura libre también sin IA, portada sin la mecánica a la vista, campo educativo ("El mapa es más grande") y red de seguridad por palabras clave. Sin validación psicométrica.')
on conflict do nothing;
