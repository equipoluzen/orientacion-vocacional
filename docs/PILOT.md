# Guía del piloto (20–30 estudiantes)

Objetivo: ver si la herramienta se entiende, se termina y sirve, antes de abrirla. Esta guía resume qué hacer antes, durante y después. Los pasos para dejarlo andando, en palabras simples, están en `PILOTO-PASO-A-PASO.md`; lo técnico completo, en `DEPLOY.md`.

En el piloto **no hay cuentas de estudiantes** (`STUDENT_ACCOUNTS=0`, ver D29): nadie deja su mail y cada informe se lleva en PDF.

## Antes

1. **Corridas internas (10–15)** con la IA activa: completar el test con perfiles distintos y leer los informes. Revisar que el orden de las preguntas tenga sentido, que las carreras sean razonables y que el informe tarde menos de ~60 s. Ajustar prompts si hace falta (`src/server/ai/prompts.ts`, subir la versión).
2. **Claves por grupo**: una por curso o colegio en `PILOT_CODES` (`colegio-a-5to:faro-23,…`). La cohorte permite comparar grupos en las métricas. Claves cortas y fáciles de dictar.
3. **Consentimiento**:
   - En la app: con clave de piloto, el último paso del onboarding avisa qué se mide y, para menores de 18, pide confirmar que un adulto responsable lo sabe.
   - Para las familias: compartir el link a `/piloto/adultos` (se abre sin clave) o imprimirlo.
   - Si la escuela pide nota firmada, usar el texto de `/piloto/adultos` como base. Es un borrador: la versión pública sale de la revisión legal obligatoria.
4. **Cuota de IA**: el plan gratis de Groq alcanza para ~15–25 informes por día (ver `AI_ARCHITECTURE.md`). Con más estudiantes, dividirlos en tandas (p. ej. un curso por día). Si la cuota se agota, el test sigue con reglas y lo avisa.
5. **Mail**: sin cuentas de estudiantes no hace falta un servicio de mail propio; el de Supabase alcanza para que el equipo entre al panel. Si más adelante se prenden las cuentas, sí hace falta SMTP propio.
6. Confirmar con fuente oficial las líneas de ayuda que muestra la app (0800-999-0091 y 135).

## Durante

- Cada estudiante, con su dispositivo: abrir el link, poner la clave, hacer el test (15–25 min).
- Nadie crea cuenta ni deja su mail. Al final, cada uno puede descargar su informe en PDF.
- Al final aparece la encuesta de cuatro preguntas (identificación, descubrimiento, utilidad, confianza) y un comentario opcional.
- Un adulto del equipo presente para dudas. No mirar las respuestas de nadie.

## Qué se mide (anónimo)

Eventos con un id aleatorio por recorrido, nunca contenido de respuestas: inicio (con IA o no, rango de edad), cada respuesta (número de pregunta e id de la pregunta), volver atrás, fin, informe visto (IA o reglas), guardado y encuesta.

En `/admin/piloto` (rol admin):

- **Embudo**: empezaron, terminaron, % de finalización, tiempo mediano y percentil 75, cuántos guardaron.
- **Dónde dejan el test**: última pregunta respondida de quienes abandonaron.
- **Segundos por pregunta**: los picos marcan preguntas que cuestan o confunden.
- **Encuesta**: promedios 1–5 y comentarios.
- **Por grupo, por modo (IA o reglas) y por edad**, para detectar diferencias o sesgos.

## Después

1. Mirar el panel: finalización menor a 70 % o picos de abandono en una pregunta → revisar esa pregunta.
2. Leer los comentarios.
3. Con consentimiento y cuenta: revisar los informes guardados que el equipo pueda ver **solo** si la persona lo habilita (hoy RLS no lo permite; si hace falta, se diseña aparte con la revisión legal).
4. Registrar conclusiones y cambios en `DECISIONS.md` y, si cambian ítems o pesos, subir la versión de metodología.
5. Retención: los eventos del piloto se purgan a los 180 días (purga diaria programada en 0003; requiere `pg_cron`).
