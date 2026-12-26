# Registro de decisiones

## Decisiones del equipo (10/11/2026)

**D10 · La metodología se desarrolla con IA, sin especialistas externos por ahora.** La IA analiza respuestas, identifica patrones, profundiza intereses y recomienda carreras. El producto se presenta como herramienta de exploración y orientación vocacional asistida por IA: no es un test psicométrico validado, ni un diagnóstico, ni reemplaza la orientación profesional. Un psicólogo especializado podría sumarse después; no bloquea el MVP. *Reemplaza la exigencia anterior de revisión profesional.*

**D11 · IA a costo cero: Groq (plan gratis).** *(Reemplaza la elección de OpenAI, que no tiene plan gratis.)* Modelos abiertos en Groq: `openai/gpt-oss-120b` (perfil y recomendaciones), `openai/gpt-oss-20b` (respuestas abiertas y textos) y `qwen/qwen3.8-27b` (preguntas adaptativas); repartir tareas entre modelos aprovecha cuotas gratuitas separadas. Se descartó el plan gratis de Gemini porque usa el contenido para mejorar los productos de Google, inaceptable con datos de menores. El proveedor es configurable (`AI_PROVIDER=groq|openai`): pasar a un plan pago no exige tocar código. Detalle en `AI_ARCHITECTURE.md`.

**D12 · Arquitectura de cuatro módulos de IA** (A analizador de perfil, B preguntas adaptativas, C recomendaciones, D informe) con salidas estructuradas estrictas y respaldo determinístico en cada uno.

**D13 · Registro de modelo y versión de prompt por evaluación.** Junto con la versión de metodología y la del catálogo.

**D14 · Catálogo: 11 instituciones prioritarias, pequeño y preciso.** Fuentes oficiales únicamente; lo no verificable queda pendiente. UNSAM y UNLaM, cuyos sitios bloquean el relevamiento automatizado, quedan pendientes de carga manual. Segunda tanda: UCA, Austral, UNQ, UNGS, UNDAV, UNLa, UNAHUR, UNLZ, UNPAZ, UNaB.

**D15 · Privacidad desde el diseño, revisión legal antes del lanzamiento público.** Los requisitos técnicos (minimización, RLS, secretos en backend, borrado, retención, sin publicidad) se implementan ya. La revisión legal es un hito obligatorio antes de publicar, no un bloqueo del desarrollo.

**D16 · Orden de trabajo.** Arquitectura → diseño → metodología → preguntas adaptativas → catálogo → recomendaciones → informe → registro e historial.

## Decisiones técnicas

**D1 · Híbrido IA + reglas.** *(Actualizada por D10–D12.)* La IA es el núcleo y decide; las reglas aportan la base trazable (facetas con evidencia), preseleccionan candidatas del catálogo y sirven de respaldo. Sin clave, sin consentimiento o ante una falla, el producto funciona igual y lo indica.

**D2 · Servidor sin estado para visitantes.** El cliente envía el estado completo en cada paso; no se guardan respuestas de menores sin cuenta. Las preguntas generadas por IA viajan con su definición.

**D3 · Carreras solo del catálogo.** *(Actualizada.)* Antes el motor recomendaba áreas genéricas; ahora recomienda carreras reales. Los IDs de carrera son un `enum` en el esquema de la IA y los datos institucionales se agregan desde el catálogo.

**D4 · Niveles cualitativos de afinidad, con su significado explicado.** Nunca porcentajes.

**D5 · Modelo normalizado.** Institución → unidad académica → oferta (nombre oficial) → sedes; "carrera" como agrupación editorial entre instituciones. Ver `ACADEMIC_CATALOG.md`.

**D6 · Versionado** de metodología, ítems, prompts y catálogo.

**D7 · PDF por impresión del navegador** en el MVP; generación en servidor más adelante.

**D8 · Fuentes tipográficas autoalojadas.**

**D9 · Stack:** Next.js 16, TypeScript, Tailwind 4, Supabase/PostgreSQL, Zod 4, SDK de OpenAI como cliente de la API compatible de Groq (Chat Completions + json_schema estricto), Vercel.

**D17 · El catálogo vive en JSON versionado en git durante el MVP.** Se revisa en diffs, cada dato con URL y fecha, y se carga a la base con `npm run catalog:sql`. Cuando exista el panel de administración, la base pasa a ser la fuente de verdad.

**D20 · Sitios que bloquean consultas automáticas se relevan con un navegador real** (UNSAM, UNLaM, UTN.BA), siempre desde la página oficial.

**D18 · Clasificación editorial explícita.** El tipo de formación, los campos de estudio y la agrupación en carreras se derivan del nombre oficial con reglas (`classify.ts`) y se documentan como editoriales, no como datos de la institución. Los ciclos de complementación se excluyen de las recomendaciones.

**D19 · Nada identificable en los prompts** (sin edad, año ni zona) y retención cero activada en el proveedor.

**D21 · Login con código por mail; Google opcional.** *(Provisoria, pendiente de confirmación del equipo.)* El mail trae un código de 6 dígitos que se escribe en la misma pestaña. Así no se pierde el informe del visitante: un link mágico abre otra pestaña, y `sessionStorage` no se comparte entre pestañas. También funciona si el mail se abre en otro dispositivo. Google queda implementado detrás de `AUTH_GOOGLE=1`. **Abierto:** si se pide mail a menores. Hoy la cuenta es opcional, el test completo no la necesita, y guardar pide consentimiento con aviso a un adulto responsable para 15–17.

**D22 · Guardar = foto del informe.** Al guardar se almacena el informe tal como se vio (`assessments.report`, validado con `ReportSchema`) más las tablas normalizadas. Mi recorrido muestra exactamente lo que la persona leyó, aunque cambien el catálogo o los prompts, y permite comparar informes entre sí.

**D23 · Rate limiting en dos niveles.** Un curso entero comparte una IP (NAT del colegio), así que limitar solo por IP bloquearía el piloto. Hay un límite por recorrido (`x-run-id`) o por mail y un techo alto por IP. Es en memoria y por instancia: alcanza para el piloto; para el lanzamiento conviene un almacén compartido.

**D24 · Métricas del piloto anónimas y solo con clave de grupo.** Un id aleatorio por recorrido, sin contenido de respuestas ni identificadores. Fuera del piloto no se registra nada. Las métricas se leen solo con rol admin (RLS) y se purgan a los 180 días.

**D25 · Acceso al piloto por clave de grupo.** `PILOT_CODES` define una clave por cohorte; `proxy.ts` pide la clave antes de cualquier página o API. Todo el sitio va con `noindex`. La cohorte se guarda en los informes guardados y en las métricas para comparar grupos.

**D26 · Consentimiento versionado.** `CONSENT_VERSION` se guarda en `users`. Si cambia el texto, se vuelve a pedir antes de guardar.

**D27 · Detalles por oferta con procedencia propia.** Título y duración se agregan con `scripts/merge-program-details.ts`: verifica el dominio de la fuente, nunca pisa datos existentes y marca *a confirmar* lo que viene de fuentes viejas o indirectas. La ficha y el informe muestran esa marca.

**D28 · Conversación en vez de cuestionario (metodología 0.3.0).** A partir de la devolución de un psicólogo: el test no muestra su mecánica (sin barras por dimensión ni rótulos), abre con un relato libre, usa frases para completar y permite responder cualquier pregunta con palabras propias cuando la IA está activa. El informe le devuelve a la persona sus propias frases, le deja preguntas para pensar y presenta las carreras como puertas, no como la respuesta. Está pensado para el chico o la chica, no para resolverle la pregunta al adulto. El motor por reglas y el modo sin IA siguen funcionando igual. Detalle en `METHODOLOGY.md`.

**D29 · Piloto sin cuentas de estudiantes.** `STUDENT_ACCOUNTS=0` (valor por defecto) apaga guardar informes, Mi recorrido y favoritas sincronizadas: las rutas devuelven 404 y la interfaz no las muestra. Supabase queda solo para las métricas anónimas, la encuesta y el ingreso del equipo a `/admin/piloto`. Así no se pide mail a menores ni hace falta un servicio de mail propio. Las cuentas se retoman después del piloto, con la revisión legal; se prenden con `STUDENT_ACCOUNTS=1`.

**D30 · Paletas a elección.** Tres paletas más vivas (Atardecer, Aurora, Eléctrica), elegidas con capturas en `docs/paletas/`. Cada persona cambia la suya con tres círculos en el encabezado; se guarda solo en su navegador (`localStorage`, clave `luzen-tema`) y no se envía a ningún lado. Atardecer es la de por defecto. Los colores son variables CSS por tema (`globals.css`), incluido el horizonte; todos los textos superan contraste 4.5:1. Un script corto en `<head>` aplica la elección antes de pintar, para que no parpadee.

**D31 · Nombre: Luzen (15/12/2026).** Reemplaza los provisorios PROJECT y OVO en la página, los textos y los documentos. Contacto del equipo: equipo.luzen@gmail.com (pie de la portada, "Tus datos" y la página para adultos). La clave local de la paleta pasa a `luzen-tema`.

**D32 · Metodología 0.4.0 (15/12/2026).** Completa la devolución del psicólogo: escritura libre también sin IA, portada sin la mecánica a la vista, el campo educativo como tema propio ("El mapa es más grande") y red de seguridad por palabras clave. Detalle en `METHODOLOGY.md`.

**D33 · Seis áreas de interés más (metodología 0.4.1, 15/12/2026).** Probando en el celu faltaban opciones en "¿Ya tenés algo en mente?". Se suman: inteligencia artificial y datos, videojuegos y mundos digitales, música y sonido, deporte y actividad física, idiomas y otras culturas, turismo, gastronomía y eventos. Antes estaban escondidas dentro de áreas más grandes (tecnología, arte y diseño, salud). Cada una tiene campos de estudio con carreras reales del catálogo y suma desde preguntas que ya existían (más una opción "Inglés u otros idiomas" en materias). En pantalla se ordenan al lado de sus parientes. Una prueba (`areas.test.ts`) verifica que toda área tenga carreras y que marcar solo una nueva traiga sus carreras entre las primeras. "Deportes electrónicos" deja de contarse como deporte.

**D34 · Letra común en preguntas y cuadros de texto (15/12/2026).** La serif itálica no se leía bien en el celu. Preguntas, frases para completar, afirmaciones entre comillas, cuadros de texto y sus ejemplos pasan a la letra común (Manrope), y el texto de ejemplo gana contraste. También las "Preguntas para llevarte" del informe. La itálica queda solo como acento en títulos de la portada y en la voz del informe.

**D35 · Elegir hasta 5 (16/12/2026).** Al probarlo, 3 o 4 opciones resultaban poco. "¿Ya tenés algo en mente?" y "¿Qué cosas podrías hacer durante horas sin darte cuenta?" admiten hasta 5; el servidor valida hasta 5 áreas y hasta 5 opciones por respuesta. Cada opción elegida suma su evidencia como antes.

**D36 · Juegos en lugar de escalas (metodología 0.5.0, 23/12/2026).** Segunda devolución del psicólogo: le gustó el rumbo, y pidió sacar "decidir" y "elegir" de la entrada, que no se note por dónde viene cada pregunta, evitar las valoraciones y un informe con menos texto. Se reemplazan todas las escalas por cuatro juegos (cartas, esto o aquello, escenas para tocar, fichas). Las áreas dejan de preguntarse al empezar, porque delataban el juego: van al final, y el informe compara lo que ya tenía en mente con lo que apareció. El consentimiento y "qué es y qué no es" no cambian: las preguntas son indirectas, el propósito de la herramienta no se oculta.

**D37 · Informe para mirar (23/12/2026).** Empieza con un punto en un cuadrante (personas–cosas, imaginar–resolver), las palabras que más aparecieron (las propias, entre comillas) y "Entre líneas": con IA, una lectura que une al menos dos respuestas y termina en pregunta; sin IA, algo que se repitió en tres momentos o más. La ubicación de las áreas en el mapa es editorial, no una medida. Un texto que sugiere malestar nunca pasa a las palabras grandes.

**D38 · Peso de los juegos (23/12/2026).** Un juego junta muchas respuestas en un gesto. Con el peso de una pregunta entera, contestar al azar daba "afinidad muy marcada" en 1110 de 1200 carreras simuladas (423 en la 0.4). Calibrado: 0,8 por carta que engancha, −0,25 por carta que se deja pasar, 0,5 por duelo, y las fichas según cuántas se ponen: 219 de 1200.

**D39 · Un solo acento y sin textos internos (23/12/2026).** En el primer recorrido publicado, la IA escribió su nota interna como título de una pregunta y citó códigos en el informe. La pregunta generada ya no tiene campo de aclaración, se descarta si trae lenguaje interno o no termina preguntando, y los códigos se quitan de todos los textos. Con Santi: el informe usa un solo color de acento y un solo bloque pleno ("Entre líneas"); las palabras van todas del mismo tamaño, de más a menos, hasta 7, con fondo en las tres primeras (reemplaza el tamaño variable de D37). Los nombres del mapa se ubican buscando lugar libre, probado en 2448 combinaciones.

**D40 · Pruebas con perfiles inventados (24/12/2026).** Diez recorridos con IA en el piloto y doce sin IA en local. Cambios:
- *Carreras sin IA.* Las carreras "puente" tapaban a las propias del área (a alguien de matemática le salía Profesorado en Biología y Química). Pesa más el interés central, lo no preguntado cuenta la mitad, a igual afinidad va primero una lista editorial de carreras representativas, los profesorados aparecen si interesa enseñar, no se repite una carrera con otro título y hay como mucho dos "muy marcadas" y dos "claras". `src/domain/__tests__/personas.ts` lo prueba en cada corrida.
- *Límite del plan gratis.* La elección de carreras con IA fallaba seguido. El pedido es más chico y, si un modelo llegó a su límite por minuto, sigue el otro.
- *Malestar.* El informe citaba en grande una frase de malestar y la leía como interés. Ese texto ya no vuelve a la IA ni al informe, la IA no formula más preguntas en ese recorrido, las reglas reconocen más frases y las líneas de ayuda quedan en el informe (no en el PDF).
- *Compu compartida.* Next conserva las pantallas al salir: la persona siguiente podía ver casillas o el informe de la anterior. Las tres pantallas del recorrido arrancan de cero (`fresh.tsx`).
- *Textos.* Voseo corregido fuera de las citas, narrativa de hasta 85 palabras, códigos internos con guion raro y preguntas de IA que copiaban una del banco.
- Se ajustaron cuatro opciones audiovisuales del banco sin subir la versión de la metodología (no cambia la estructura ni pide migración).

**D41 · La IA elige preguntas, no las escribe (24/12/2026).** En el piloto, la IA armó preguntas que no se entendían, aun con los filtros de D39 y D40. Ahora solo elige cuál del banco conviene en cada punto de control. Se pierde que cite algo que la persona contó dentro de una pregunta; a cambio, todo lo que se lee está escrito y revisado. Los recorridos viejos con preguntas generadas se siguen pudiendo abrir.

**D42 · Siempre con IA (25/12/2026).** Pedido de Santi: no tiene sentido ofrecer el recorrido sin IA. Se saca la casilla de la entrada. En su lugar hay un aviso que se lee antes de empezar (qué hace, a qué servicio van las respuestas, que no escriban nombres ni teléfonos) y la casilla de siempre dice "Entiendo que una IA va a leer mis respuestas". Las reglas quedan solo como red si la IA no responde. Si una respuesta de la IA llega cortada o mal armada se prueba con el otro modelo, y la elección de carreras se intenta otra vez si queda tiempo. La demo estática sigue sin IA porque no tiene servidor.

**D43 · PDF y textos del informe (25/12/2026).** Diez perfiles nuevos con IA real y el PDF revisado hoja por hoja.
- *PDF.* Cada carrera ocupaba una hoja y quedaban títulos sueltos: 17 páginas. Ahora las tarjetas se parten entre bloques, con nombre y fecha arriba; la lista de sedes no se imprime (no sabemos en cuál se dicta cada carrera).
- *Textos.* Más formas de "tú" pasan a voseo ("explicas", "dedicas"), se sacan giros que suponen el género ("dispuesto/a", "cómodo"), las notas le hablan a la persona, y no se dice nada de sueldos ni horarios.
- *Niveles.* También con IA, como mucho dos "muy marcadas" y dos "claras".
- *Banco.* "Voy a mirar el tablero" pasa a "el tablero de la luz": la IA lo leía como un juego de mesa.

**D44 · Tope de tiempo por tarea de IA (25/12/2026).** Probando con IA real, una pregunta tardó más de 45 s (la IA gratis estaba ocupada y se la esperaba) y el servidor cortó. Ahora cada tarea tiene un tope total, con esperas y reintentos incluidos: 12 s para leer una respuesta o elegir la próxima pregunta, 45 s para el perfil, 60 s para las carreras y 25 s para los textos de cierre. Si no alcanza, sigue el respaldo por reglas y el recorrido no se corta.

**D45 · La IA, primero para el informe (25/12/2026).** Con dos recorridos rápidos a la vez, la IA gratis contestó 3 de 9 consultas durante las preguntas y un informe eligió las carreras por reglas. El límite es por minuto y compartido.
- *Informe.* Hasta 3 minutos en total; si la IA está ocupada, se la espera. A los 15 segundos la pantalla avisa por qué tarda. Si se agotó el cupo del día, no se espera y sale por reglas.
- *Preguntas.* La IA elige la próxima solo después de una respuesta escrita (antes, también cada 4). Leer una respuesta usa solo el modelo rápido, para dejar libre el del informe. Tope: 8 s para leer y 6 s para elegir (reemplaza los 12 s de D44).
- *Textos.* Se corrigen giros que se repetían ("vos te gusta", "sos buena organizando") y se descarta lo que hable de sueldos o salida laboral.

**D46 · Cloudflare de respaldo (26/12/2026).** El plan gratis de Groq alcanza para unos 15 informes por día. Se suma Cloudflare Workers AI, también gratis y con los mismos modelos, solo para el informe y solo cuando Groq está ocupado o falla. Queda apagado hasta cargar sus dos variables, y los avisos de privacidad lo nombran solo si está activo. Se descartaron Gemini (no admite apps para menores) y Mistral gratis (entrena con los datos). Para clases enteras a la vez, la opción es Groq pago.

**D47 · Lo que escribió no se pierde (26/12/2026).** Un perfil que escribió "en una veterinaria del campo, revisando animales" recibió carreras de informática: la lectura de sus textos había fallado y Veterinaria no llegó a las 26 candidatas que ve la IA. Ahora las carreras relacionadas con palabras que escribió (`mentions.ts`) entran siempre en esa lista, marcadas, y la IA decide leyendo la frase. No suman puntaje.

**D48 · También sin IA (26/12/2026).** Si el informe sale por reglas, las carreras que se desprenden de lo que escribió también aparecen: primeras si lo contó dos veces, entre las tres primeras si fue una, con su frase citada. Como nadie lee la frase, el criterio es más estricto: solo las preguntas que invitan a contar algo que gusta, y se descartan las frases con "no me gusta", "quieren que" o parecidas. Como mucho dos. Los textos que sugieren malestar no se usan.
