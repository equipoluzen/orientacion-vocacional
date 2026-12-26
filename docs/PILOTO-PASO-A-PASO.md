# Piloto: qué hace falta y cómo dejarlo andando

Guía en palabras simples, sin programar. Lleva una tarde tranquila (1–2 horas). La versión técnica completa está en `DEPLOY.md`.

## La idea en una frase

Los chicos abren un link en el celular, ponen la clave de su grupo, hacen la exploración (15–25 min), ven su informe y lo pueden bajar en PDF. Nadie crea cuenta ni deja su mail. El equipo ve, aparte, números anónimos: cuántos empezaron, cuántos terminaron, cuánto tardaron y qué contestaron en la encuesta final.

## Qué hace falta (y por qué)

Son tres servicios, los tres gratis. Cada uno necesita una cuenta a nombre del equipo.

| Servicio | Para qué | ¿Es obligatorio? |
|---|---|---|
| **Vercel** | Pone la página en internet, con un link que se abre desde cualquier celular. | Sí. Sin esto no hay link. |
| **Supabase** | Guarda los números anónimos y la encuesta. También deja entrar al equipo al panel de resultados. | Sí. Sin esto el piloto funciona, pero no queda registrado nada y no se aprende nada. |
| **Groq** | Es la IA. Permite que los chicos contesten con sus palabras, que las preguntas se adapten a lo que cuentan y que el informe les devuelva sus propias frases (lo que pidió el psicólogo). | Muy recomendable. Sin IA la app funciona, pero queda más parecida a un cuestionario. |

**Lo que NO hace falta ahora:** un servicio de mail, login con Google, ni cuentas para los chicos. Eso queda para después del piloto.

## Paso a paso

Regla de oro: **las claves no se mandan por chat ni por mail**, ni a mí. Se copian de un sitio y se pegan en el otro.

### 1. Supabase (unos 20 min)

1. Entrar a supabase.com, crear cuenta y un proyecto nuevo. Región: **São Paulo**. Anotar la contraseña de la base en un lugar seguro (no se usa en la app).
2. Menú **Database → Extensions**: buscar `pg_cron` y activarlo. (Sirve para borrar datos viejos solos.)
3. Menú **SQL Editor**: abrir el archivo `supabase/piloto-todo-en-uno.sql` del proyecto, copiar **todo** el texto, pegarlo en el editor y tocar **Run**. Tiene que decir *Success*. (Es la base completa en un solo paso: junta las migraciones 0001, 0002 y 0003.)

   (El archivo `supabase/seed/catalog.sql` no hace falta para el piloto.)
4. Menú **Authentication → URL Configuration**: en *Site URL* poner el link de Vercel (lo tenés al terminar el paso 3; podés volver acá después). En *Redirect URLs* agregar ese mismo link terminado en `/auth/callback`.
5. Menú **Project Settings → API**: ahí están el *Project URL* y la clave **anon public**. Son las dos que vas a pegar en Vercel. La clave **service_role** no se usa nunca.

### 2. Groq (5 min)

1. Entrar a console.groq.com, crear cuenta y una **API key**.
2. En *Settings → Data Controls*, activar **Zero Data Retention** (así Groq no guarda lo que escriben los chicos).

### 2 bis. Cloudflare, respaldo de la IA (opcional, 10 min)

1. Entrar a dash.cloudflare.com y crear la cuenta con el mail de Luzen. **Si pide tarjeta, no seguir.**
2. Buscar **Workers AI → Use REST API** y tocar **Create a Workers AI API Token**.
3. Copiar el **Account ID** y el **token**, y pegarlos en Vercel como `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN`. Después, *Redeploy*.

### 3. Vercel (15 min)

1. Entrar a vercel.com con la cuenta de GitHub e importar el repositorio `orientacion-vocacional`.
2. Antes de publicar, en **Environment Variables** cargar estas (nombre a la izquierda, valor a la derecha):

| Nombre | Qué poner |
|---|---|
| `SUPABASE_URL` | el *Project URL* de Supabase |
| `SUPABASE_ANON_KEY` | la clave *anon public* de Supabase |
| `AI_API_KEY` | la API key de Groq |
| `PILOT_CODES` | una clave por grupo, así: `colegio-a-5to:faro23,colegio-b-4to:luna58` (lo de la izquierda es el nombre del grupo, lo de la derecha la clave que se dicta en clase) |
| `SITE_URL` | el link que te da Vercel, por ejemplo `https://luzen-piloto.vercel.app` |
| `STUDENT_ACCOUNTS` | `0` |

3. Tocar **Deploy**. Al terminar, Vercel muestra el link. Si `SITE_URL` no coincidía, corregirla y volver a publicar (*Deployments → Redeploy*). Completar también el paso 1.4 de Supabase con ese link.

### 4. Darte acceso al panel del equipo (5 min)

1. En el celular o la compu, abrir el link, poner una clave de grupo, ir a `/ingresar` y entrar con tu mail. Llega un mail de Supabase: abrí el link **en el mismo navegador**.
2. En Supabase, **SQL Editor**, pegar esto cambiando el mail por el tuyo, y tocar **Run**:

   ```sql
   insert into public.users (id, consent_version, role)
   select id, 'equipo', 'admin' from auth.users where email = 'tu-mail@ejemplo.com'
   on conflict (id) do update set role = 'admin';
   ```

3. Abrir `/admin/piloto`: tiene que mostrar el panel (al principio, vacío).

El mail gratis de Supabase manda pocos mensajes por hora y solo a los miembros del proyecto en Supabase. Para 1–3 personas del equipo alcanza; si alguien no recibe el mail, sumalo como miembro en *Organization → Team*.

### 5. Probarlo vos antes que los chicos (30 min)

Hacer 2 o 3 recorridos completos, contestando como lo haría alguien distinto cada vez. Fijarse:

- [ ] Que arranque con el juego de la fiesta y después pida que cuentes algo tuyo. La señal de que la IA está activa es el botón "Ninguna me representa: lo digo a mi manera".
- [ ] Que el informe diga "La IA interpretó tus respuestas…" y muestre la sección **Con tus palabras**.
- [ ] Cuánto tarda el informe en aparecer. Si pasa de un minuto o da error, avisame: hay un límite del plan gratis de Vercel que quizás haya que ajustar.
- [ ] Que el PDF se baje bien desde el celular.
- [ ] Que `/admin/piloto` muestre tus recorridos de prueba.

## El día del piloto

- [ ] Link y clave del grupo escritos en el pizarrón (o un QR).
- [ ] Mandar antes a las familias el link `/piloto/adultos` (se abre sin clave y explica todo).
- [ ] Un adulto del equipo presente para dudas, sin mirar las respuestas de nadie.
- [ ] La IA gratis alcanza para unos 15–25 informes por día. Con más chicos, hacerlo en tandas (un curso por día). Si se agota, la app sigue sin IA y lo avisa.

## Después

Entrar a `/admin/piloto` y mirar por grupo: cuántos empezaron y terminaron, cuánto tardaron y qué respondieron en la encuesta (útil, se sintió identificado, descubrió algo, confía). También aparecen los comentarios libres de la encuesta, sin nombre. Las respuestas del test de cada chico no se ven en ningún lado.
