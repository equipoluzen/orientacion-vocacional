# Deploy: Supabase + Vercel (plan gratis)

> Para el piloto sin cuentas de estudiantes alcanza con la versión corta: [PILOTO-PASO-A-PASO.md](PILOTO-PASO-A-PASO.md). Esta guía es la completa (con cuentas, mail propio y Google).

Pasos para dejar la versión con cuentas, IA y piloto andando. Todo entra en planes gratuitos. Lo que hay que crear a mano son cuentas propias del equipo (Supabase, Vercel, Groq, un servicio de mail): la app no las crea.

## 1. Supabase (base de datos y cuentas)

1. Crear un proyecto en supabase.com (región: São Paulo, la más cercana).
2. **Database → Extensions**: activar `pg_cron` (la migración 0003 programa con él las purgas de retención; si no está activa, las saltea).
3. **SQL Editor** → ejecutar en orden:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_catalog_ai.sql`
   - `supabase/migrations/0003_accounts_pilot.sql`
   - `supabase/seed/catalog.sql` (catálogo; se regenera con `npm run catalog:sql`)
4. **Authentication → Sign In / Providers → Email**: activado, *Confirm email* activado. Largo del código (OTP): 6.
5. **Authentication → Emails → Templates → Magic Link**: que el mail muestre el **código**, no solo el link. Ejemplo:

   ```html
   <h2>Tu código para entrar</h2>
   <p style="font-size:28px;letter-spacing:6px"><strong>{{ .Token }}</strong></p>
   <p>Escribilo en la pantalla donde lo pediste. Vence en una hora.</p>
   <p>Si no lo pediste, ignorá este mail.</p>
   ```

   Hacer lo mismo en la plantilla **Confirm signup** (es la que recibe quien entra por primera vez).
   El código permite entrar sin salir de la pestaña, y así no se pierde el informe del visitante.
   Si además se incluye un link, que sea `{{ .ConfirmationURL }}` (flujo PKCE). La app **no acepta** links con `token_hash`: permitirían dejar a otra persona dentro de una cuenta ajena.
6. **SMTP propio (obligatorio para el piloto)**: el mail incluido en Supabase manda muy pocos mensajes por hora y se bloquea con un curso entero. Configurar en *Authentication → Emails → SMTP Settings* un servicio con plan gratis (p. ej. Resend o Brevo) con un remitente del dominio del proyecto.
   En *Authentication → Rate Limits*, subir los límites de envío y verificación: todos los pedidos de login salen desde el servidor de la app, así que Supabase los ve como una sola IP.
7. **Authentication → URL Configuration**:
   - Site URL: `https://<tu-app>.vercel.app`
   - Redirect URLs: `https://<tu-app>.vercel.app/auth/callback` (y `http://localhost:3000/auth/callback` para desarrollo). Sin comodines del tipo `*.vercel.app`.
8. **Google (opcional, ver decisión D21)**: en Google Cloud crear un OAuth Client (Web) con redirect `https://<proyecto>.supabase.co/auth/v1/callback`; cargar Client ID y Secret en *Providers → Google*. Después, `AUTH_GOOGLE=1` en Vercel.
9. **Rol admin** para ver `/admin/piloto`: la persona del equipo entra una vez a la app (`/ingresar`, con su mail) y después, en el SQL Editor:

   ```sql
   insert into public.users (id, consent_version, role)
   select id, 'equipo', 'admin' from auth.users where email = 'mail-del-equipo@ejemplo.com'
   on conflict (id) do update set role = 'admin';
   ```

   (Un usuario no puede darse el rol a sí mismo desde la app: lo impide RLS. El SQL Editor sí puede.)
10. **Retención**: si `pg_cron` se activó después de correr 0003, volver a ejecutar el bloque `do $do$ … $do$` del final de esa migración. Programa tres purgas diarias: evaluaciones vencidas (365 días), métricas del piloto (180 días) y cuentas que pidieron un código y nunca entraron (7 días). Verificar con `select * from cron.job`.

Datos para Vercel: *Project Settings → API* → `Project URL` y la clave `anon public`. **Nunca** la `service_role`.

## 2. Groq (IA, gratis)

1. Crear cuenta en console.groq.com y una API key.
2. *Settings → Data Controls*: activar **Zero Data Retention**.

## 3. Vercel

1. Importar el repo de GitHub. Framework: Next.js (detectado solo).
2. Variables de entorno (*Settings → Environment Variables*):

| Variable | Valor |
|---|---|
| `AI_API_KEY` | clave de Groq |
| `SUPABASE_URL` | Project URL de Supabase |
| `SUPABASE_ANON_KEY` | clave `anon public` |
| `PILOT_CODES` | `grupo-a:clave-a,grupo-b:clave-b` (una clave por curso o colegio; ver PILOT.md) |
| `SITE_URL` | `https://<tu-app>.vercel.app` (links de vuelta del login; no se toman del pedido) |
| `STUDENT_ACCOUNTS` | `0` (por defecto) en el piloto: nadie crea cuenta ni deja su mail. `1` para habilitar guardar informes, Mi recorrido y favoritas. |
| `AUTH_GOOGLE` | `1` solo si se configuró Google |

3. Deploy. El sitio no se indexa (`robots.txt`, `X-Robots-Tag` y `noindex`) y con `PILOT_CODES` pide la clave del grupo para entrar.
4. El límite de pedidos usa la IP de `x-forwarded-for`, que Vercel reescribe. En otro hosting, verificar que el proxy haga lo mismo.
5. Plan gratis: las funciones tienen un tope de 60 s, menos que los 150 s que declara `/api/assessment/report`. Con Groq el informe tarda bastante menos, pero hay que medirlo en las corridas internas. Si se pasa, bajar `AI_EFFORT_REASONING` a `low`.

## 4. Verificación rápida después del deploy

- [ ] `/` redirige a `/acceso`; con la clave entra.
- [ ] Test completo → informe con IA (dice "La IA interpretó tus respuestas…").
- [ ] "Crear cuenta o entrar para guardar" → llega el mail con código → entra → vuelve al informe y pide el consentimiento → queda en Mi recorrido.
- [ ] Estrella en una carrera → aparece en Mi recorrido → Favoritas.
- [ ] Descargar mis datos baja un JSON; Eliminar mi cuenta borra todo (probar con una cuenta de prueba).
- [ ] Con la cuenta admin, `/admin/piloto` muestra el recorrido de prueba.

## Versión estática (GitHub Pages)

Sigue existiendo, sin IA, sin cuentas y sin métricas: `PAGES_BASE_PATH=/orientacion-vocacional npm run build:pages`. En Git Bash (Windows) anteponer `MSYS_NO_PATHCONV=1`.
