# Privacidad, seguridad y tratamiento de datos

> Diseño técnico, no asesoramiento legal. El producto **no está publicado**: se usa en un prototipo y en pruebas controladas. Antes del lanzamiento público hay un **hito obligatorio de revisión legal** (ver `ROADMAP.md`). No se asumen requisitos legales definitivos sin ese asesoramiento.

## Qué datos se tratan

| Dato | Dónde vive | ¿Sale a terceros? |
|---|---|---|
| Rango de edad, año del secundario, zona aproximada | Navegador (visitante) · `users`/`assessments` (con cuenta) | No |
| Respuestas del test | Navegador (visitante) · `responses` (con cuenta) | Al proveedor de IA (Groq; Cloudflare como respaldo si está activado), con aviso previo y aceptación, sin edad ni zona |
| Perfil y recomendaciones | Navegador · `profiles`, `recommendations` (con cuenta) | No |
| Mail (solo si crea cuenta) | `auth.users` de Supabase | Al servicio de mail (SMTP) que manda el código |
| Informe guardado (foto) | `assessments.report` (con cuenta) | No |
| Métricas del piloto (sin contenido ni identificadores) | `pilot_events`, `pilot_feedback` | No |

No se piden nombre, DNI, fecha de nacimiento ni domicilio.

## Implementado

- **Visitantes sin persistencia.** Estado en `sessionStorage`; se borra al cerrar la pestaña. El servidor procesa cada paso y no guarda nada.
- **IA con consentimiento.** El recorrido siempre usa IA (D42). Antes de empezar se explica qué hace y a qué servicio van las respuestas, y para arrancar hay que marcar "Entiendo que una IA va a leer mis respuestas". Quien no quiere, no empieza. **A revisar con asesoría legal** antes de abrir al público.
- **Lo mínimo hacia la IA.** Solo preguntas y respuestas; nunca edad, año, zona ni identificadores.
- **Proveedor gratis elegido por privacidad.** Groq no retiene por defecto los datos de inferencia y permite activar retención cero (Zero Data Retention) en *Data Controls*: **activarla al crear la cuenta**. Se descartó el plan gratis de Gemini porque usa el contenido para mejorar los productos de Google.
- **Respaldo de IA (D46).** Cloudflare Workers AI, apagado por defecto. Al activarlo, los avisos lo nombran solos (misma configuración).
- **Respuestas como datos** en los prompts (defensa contra inyección); salidas validadas.
- **Secretos solo en el servidor.** `server-only` impide importar esos módulos desde el cliente; no hay variables `NEXT_PUBLIC_` con claves.
- **RLS en todas las tablas** (probado contra Postgres 16): cada estudiante ve solo lo suyo; no puede asignarse roles; el catálogo solo lo editan editores y administradores; el público ve solo lo verificado.
- **Eliminación.** Desde Mi recorrido: borrar un informe, o eliminar la cuenta (`delete_my_account()` borra `auth.users` y todo lo asociado en cascada; hay que escribir ELIMINAR para confirmar).
- **Acceso (exportación).** "Descargar mis datos" en Mi recorrido baja un JSON con la cuenta, los informes y las favoritas.
- **Cuenta opcional y con consentimiento propio.** Guardar pide aceptar un texto versionado (`CONSENT_VERSION`); para 15–17, además, confirmar que un adulto responsable lo sabe. Se entra con un código por mail; no hay contraseñas.
- **Rate limiting** en todas las rutas de API, por recorrido o mail y por IP (D23).
- **Métricas del piloto anónimas.** Solo con clave de grupo; id aleatorio por recorrido, sin respuestas ni identificadores; lectura solo para admin; purga a 180 días.
- **Sitio no indexado** (`robots.txt` y `X-Robots-Tag`) y, en el piloto, con clave de acceso.
- **Retención.** Purgas diarias con `pg_cron` (programadas en 0003): evaluaciones al vencer `expires_at` (365 días), métricas del piloto a los 180 días y cuentas que pidieron un código y nunca entraron a los 7 días. Plazos a confirmar en la revisión legal.
- **Sesión.** Cookies `httpOnly`, `Secure` en producción y `SameSite=Lax`; el link del mail usa PKCE y solo vale en el navegador que lo pidió; escrituras a la API solo desde el propio sitio y en JSON.
- **Sin publicidad.** Las respuestas no se usan para publicidad personalizada; no hay cookies de terceros ni trackers.
- **Bienestar.** Si el análisis de una respuesta abierta sugiere malestar serio, se muestran líneas de ayuda (0800-999-0091 salud mental 24 h; 135 CABA y GBA). Confirmar con fuente oficial antes de las pruebas.

## Pendiente técnico

- Con persistencia: recalcular en servidor las señales de respuestas abiertas en vez de confiar en las que envía el cliente.
- Rate limiting con almacén compartido para el lanzamiento (hoy en memoria por instancia).
- Rectificación: hoy se corrige borrando y volviendo a hacer el test.
- Decidir si se pide mail a menores (D21).
- Elegir el SMTP y revisar su política de datos (procesa el mail).
- Confirmar en la cuenta de Groq que la retención cero quedó activa y documentar la región de procesamiento.

## Para la revisión legal (antes del lanzamiento público)

Ley 25.326 y normativa complementaria · consentimiento según edad · intervención de responsables parentales · datos de menores · uso de IA · transferencias internacionales (Groq, Cloudflare, Supabase, Vercel) · políticas de los proveedores sobre menores y educación · política de privacidad · términos y condiciones · derechos de acceso, rectificación y eliminación.
