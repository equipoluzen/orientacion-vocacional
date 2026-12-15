# Roadmap, hitos y riesgos

Actualizado el 14/12/2026: hito 8 y preparación del piloto implementados (ver `DECISIONS.md`, D21–D27).

**Ya no son bloqueos del MVP:** la contratación de psicólogos para la metodología y la de abogados para seguir desarrollando. La revisión profesional queda como posibilidad futura. La revisión legal es **obligatoria antes del lanzamiento público**.

## Hitos (en el orden de prioridad acordado)

| # | Hito | Estado |
|---|---|---|
| 1 | Arquitectura y estructura técnica | ✅ Hecho. Next.js 16 + TS, dominio puro testeado, Supabase con RLS (migraciones 0001–0002 probadas contra Postgres). |
| 2 | Sistema de diseño y experiencia visual | ✅ Base hecha (tokens, horizonte, vidrio, tipografía). Pendiente: fotografía cinematográfica propia. |
| 3 | Metodología exploratoria del test | ✅ v0.4.0: conversación en vez de cuestionario, también sin IA, y el campo educativo como tema (devolución del psicólogo, D28 y D32). **Siguiente:** correr 10–15 evaluaciones internas con clave real y ajustar prompts. |
| 4 | Motor de preguntas adaptativas | ✅ Reglas + planificador con IA (elige del banco o genera), pasatiempo vs. vocación, tensiones. |
| 5 | Catálogo académico verificado | ✅ Primera tanda completa: las 11 instituciones (498 ofertas, 311 carreras). Título y duración cargados en 162 ofertas de las carreras más frecuentes (algunas marcadas *a confirmar*). **Siguiente:** revisar las *a confirmar*, ingreso y sedes; segunda tanda de instituciones. |
| 6 | Motor de recomendaciones | ✅ IA sobre catálogo verificado, con respaldo por reglas. **Siguiente:** compatibilidad práctica completa cuando haya sedes y modalidad por carrera. |
| 7 | Informe personalizado | ✅ Web + PDF por impresión + ficha de carrera (`/carreras/[id]`) con la oferta por institución. **Siguiente:** PDF generado en servidor. |
| 8 | Registro, historial y seguimiento | ✅ Implementado: entrar con código por mail (Google opcional), guardar el informe con consentimiento, Mi recorrido (historial, comparación entre informes, favoritas), descarga de datos y eliminación de cuenta. **Falta:** crear el proyecto de Supabase y confirmar las decisiones abiertas (D21). |

### Antes de las pruebas controladas (20–30 estudiantes)

Guía operativa en `PILOT.md`; pasos de deploy en `DEPLOY.md`.

- ⏳ Crear las cuentas gratis de Groq (con retención cero), Supabase, Vercel y un SMTP; hacer 10–15 corridas internas para calibrar. **Requiere al equipo.**
- ✅ Catálogo: título y duración de las carreras que más aparecen (`scripts/top-careers.ts`). Pendiente: revisar las marcadas *a confirmar*.
- Cuota gratuita de IA: alcanza para ~15–25 evaluaciones completas por día (ver `AI_ARCHITECTURE.md`); organizar las pruebas en tandas.
- ✅ Encuesta breve al final del informe (identificación, descubrimiento, utilidad, confianza).
- ✅ Métricas anónimas: finalización, tiempo, abandono y segundos por pregunta, por grupo, modo y edad (`/admin/piloto`).
- ✅ Rate limiting en todas las rutas de API (D23).
- ✅ Acceso restringido: clave por grupo, sin indexar (D25).
- ✅ Consentimiento del piloto en el onboarding, con aviso a un adulto responsable para menores, y página informativa para familias (`/piloto/adultos`, borrador). La validación legal llega en el hito obligatorio previo al lanzamiento.

### Hito obligatorio antes del lanzamiento público

**Revisión legal con asesoramiento especializado en Argentina.** Debe cubrir:

- Ley 25.326 y normativa complementaria.
- Consentimiento según edad.
- Intervención de responsables parentales cuando corresponda.
- Protección de datos de menores.
- Uso de inteligencia artificial.
- Transferencias internacionales de datos (Groq, Supabase, Vercel).
- Política de privacidad y términos y condiciones.
- Derechos de acceso, rectificación y eliminación.

No se asumen requisitos legales definitivos sin ese asesoramiento.

### Posibilidad futura (no requisito)

Revisión de la metodología por un psicólogo especializado en orientación vocacional.

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Que la herramienta se lea como diagnóstico o test científico | Alto | Avisos en landing, onboarding e informe; niveles cualitativos; prompts con alcance explícito |
| Datos académicos desactualizados o incompletos | Alto | Fuente y fecha por dato, pendientes visibles, revisión periódica |
| Datos de menores | Alto | Minimización, visitantes sin persistencia, nada identificable hacia la IA, RLS, borrado; revisión legal antes del lanzamiento |
| IA que inventa carreras o datos | Alto | IDs como `enum` en el esquema; datos institucionales agregados desde el catálogo; tests |
| Calidad de las preguntas generadas | Medio | Validación estricta, tope de 8, respaldo del banco; revisar transcripts del piloto |
| Sesgos (género, nivel socioeconómico) | Medio | Contexto nunca descarta; prompts sin estereotipos; métricas por segmento en el piloto |
| Latencia del informe (3 llamadas, una con razonamiento) | Medio | Pantalla de análisis por etapas; modelo rápido para tareas simples; medir y ajustar esfuerzo |
| Cuota gratuita de IA agotada | Medio | Tres modelos con cuotas separadas, reintento ante límite por minuto, respaldo por reglas si se agota; pruebas en tandas |
| Sitios oficiales que bloquean el relevamiento automático | Medio | Consultarlos con un navegador real (así se cargaron UNSAM y UNLaM) |
| Catálogo sesgado a las instituciones cargadas | Medio | Segunda tanda de 10 instituciones; mostrar qué falta |

## Decisiones abiertas (te consulto cuando lleguemos)

- Login: se implementó código por mail (por defecto) y Google (opcional, `AUTH_GOOGLE=1`). Falta confirmar cuál queda y si pedimos mail a menores (D21).
- Cómo se recluta el piloto (colegios o contactos), porque cambia el diseño del consentimiento.
- Fotografía: producción propia o banco con licencia.
