# Arquitectura de IA

La IA es el núcleo de la experiencia: interpreta respuestas, decide preguntas, construye el perfil, elige carreras y redacta el informe. Las reglas determinísticas quedan como **base trazable** y **respaldo**: si la IA no está configurada, la persona no dio consentimiento o una llamada falla, el producto sigue funcionando y lo dice.

## Proveedor y modelos: costo cero

Decisión del 10/11/2026: **no pagar por la IA**. OpenAI no tiene plan gratis (la ficha de `gpt-6.1-sol` dice "Free: not supported"), así que se usa **Groq**, que tiene plan gratis y una API compatible con la de OpenAI.

| Opción gratis | Datos | Salida estructurada | Decisión |
|---|---|---|---|
| **Groq (plan gratis)** | No retiene datos de inferencia por defecto; retención cero activable por cualquier cliente ([Your data](https://console.groq.com/docs/your-data)) | `json_schema` estricto en `gpt-oss-20b`, `gpt-oss-120b` y `qwen3.8-27b` ([Structured outputs](https://console.groq.com/docs/structured-outputs)) | **Elegida** |
| Gemini API (plan gratis) | El plan gratis indica "Content used to improve our products" ([precios](https://aistudio.google.com/docs/pricing)) | Sí | Descartada: no es aceptable con respuestas de menores |
| Modelos locales (Ollama, etc.) | No salen de la máquina | Varía | Descartada para el MVP: necesitan una computadora encendida y potente; no corren en Vercel |

### Respaldo: Cloudflare Workers AI (opcional, D46)

Con `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` cargadas, el informe suma un tercer lugar cuando los dos modelos de Groq están ocupados, sin cupo o fallan. Mismos modelos (`gpt-oss-120b` y `gpt-oss-20b`). Sin las variables, o mal cargadas, queda apagado. No se usa durante las preguntas, para cuidar el cupo.

- Cupo gratis: 10.000 neuronas por día, se renueva a las 21 h de Argentina ([precios](https://developers.cloudflare.com/workers-ai/platform/pricing/)). Al agotarse da error 429; en el plan gratis no cobra.
- Datos: no entrena con el contenido ni lo retiene después de procesarlo ([data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)).
- No garantiza cumplir el esquema JSON y estos modelos no figuran en su lista de JSON Mode: el esquema va también en las instrucciones, y Zod valida igual. **Falta probarlo con una clave real.**
- Su política de IA no prohíbe usuarios menores, pero pide avisar que hay una IA, y evaluación de riesgos y supervisión humana si apoya decisiones importantes sobre personas en educación. También prohíbe inferir emociones en educación, salvo por salud o seguridad: revisar el aviso de malestar ([política](https://www.cloudflare.com/service-specific-terms-other-terms/)). Queda para la revisión legal.

### Modelos en Groq

| Tarea | Modelo | Por qué |
|---|---|---|
| A.2 perfil exploratorio · C recomendaciones | `openai/gpt-oss-120b` (esfuerzo `low`) | El más capaz del plan gratis con salida estricta |
| A.1 respuestas abiertas · D textos del informe | `openai/gpt-oss-20b` (esfuerzo `low`) | Rápido, tareas acotadas |
| B preguntas adaptativas | `qwen/qwen3.8-27b` (sin razonamiento, `none`) | Usa una cuota distinta; es la tarea que más se repite |

**Cuota gratuita** (tabla de [rate limits](https://console.groq.com/docs/rate-limits), por modelo): 10 pedidos/min, 100 pedidos/día, 8.000 tokens/min y 200.000 tokens/día (leído el 26/12/2026). Groq aclara que los valores exactos de cada cuenta se ven en *Settings → Limits*.

Cómo se cuida la cuota:
- Las tareas se reparten entre tres modelos, cada uno con su propia cuota.
- El planificador consulta a la IA solo después de una respuesta escrita (hasta 5 veces por recorrido), y recibe solo 10 candidatas y las últimas preguntas.
- El motor de recomendaciones recibe 30 carreras candidatas (junto con el perfil tiene que entrar en los 8000 tokens por minuto de gpt-oss-120b).
- Cada tarea fija su tope de salida (Groq corta en 1024 si no se indica): planificador 900 y sin razonar (qwen3.8-27b admite 1000 tokens de salida por minuto), textos 2048, perfil y recomendaciones 3500 con esfuerzo `low`.
- Ante un 429 se espera lo que diga Groq más 1 s (entre 2 y 20 s) y se reintenta mientras quede tiempo de la tarea (D44, D45): 6 a 8 s durante las preguntas, hasta 180 s en total para el informe. Un pedido más grande que el límite no se reintenta, y si se agotó el cupo del día no se espera.

- Si la cuota del día se agota, el test y el informe siguen funcionando con reglas y el informe lo indica.

Estimación (a medir con la cuenta real): **unas 15 evaluaciones completas por día** sin costo, y unas 10 más con el respaldo de Cloudflare. Alcanza para pruebas con 20–30 estudiantes organizadas en tandas.

**Configuración** (`.env.local`):

```
AI_API_KEY=            # clave gratis de console.groq.com
# Opcionales:
AI_PROVIDER=groq       # o openai, si algún día se paga
AI_MODEL_REASONING=openai/gpt-oss-120b
AI_MODEL_FAST=openai/gpt-oss-20b
AI_MODEL_PLANNER=qwen/qwen3.8-27b
```

Pasos para la cuenta: crear la clave en console.groq.com y activar **Zero Data Retention** en *Settings → Data Controls*.

Pasar a un proveedor pago (por ejemplo, OpenAI con `gpt-6.1-sol`) es cambiar `AI_PROVIDER` y la clave: el código no cambia.

## Los cuatro módulos

```
 durante el test                                  al terminar
 ───────────────                                  ───────────
 respuesta abierta ─► A.1 open_answer_analysis    A.2 profile_synthesis  ── perfil exploratorio
                      (gpt-oss-20b)                     (gpt-oss-120b)          │
                                                                                ▼
 tras un texto     ─► B  question_planner          C  career_matching  ◄── candidatas del
 o tras una abierta    (qwen3.8-27b) elige              (gpt-oss-120b)       catálogo verificado
                       del banco                        │
                                                        ▼
                                                   D  report_writer (gpt-oss-20b) ── síntesis y cierre
```

| Módulo | Archivo | Entrada | Salida (validada) | Respaldo |
|---|---|---|---|---|
| A.1 Análisis de abiertas | `server/ai/profile-analyzer.ts` | pregunta + texto | señales sobre facetas conocidas (máx. 5, ±1,5), temas, pista de pasatiempo, alerta de bienestar | la abierta no suma evidencia |
| A.2 Perfil exploratorio | `server/ai/profile-analyzer.ts` | resumen de respuestas + señales | intereses principales y secundarios, combinaciones, pasatiempos, tensiones, qué falta explorar, cada uno con IDs de respuestas | perfil por reglas |
| B Preguntas adaptativas | `server/ai/question-planner.ts` | dimensiones faltantes, intereses, últimas respuestas, preguntas ya hechas, banco disponible | el id de una de las candidatas del banco (`enum`); no escribe preguntas (D41) | ítem mejor puntuado por reglas |
| C Recomendaciones | `server/ai/career-matcher.ts` | perfil + respuestas + ~55 carreras candidatas del catálogo | 4–6 principales y 1–3 descubrimientos, con nivel, por qué, respaldo, actividades, qué no encaja, qué falta saber y relacionadas | recomendaciones por reglas |
| D Informe | `server/ai/report-writer.ts` | perfil + carreras elegidas | síntesis y próximos pasos | sin síntesis redactada |

`server/ai/pipeline.ts` orquesta A.2 → C → D.

## Garantías

- **No inventa datos académicos.** C recibe solo carreras del catálogo y el esquema de salida (JSON Schema estricto) declara sus IDs como `enum`: un ID inexistente no pasa la validación. Instituciones, nombres oficiales, unidades académicas y fuentes se agregan *después*, desde el catálogo. Las "actividades" son orientativas y el prompt prohíbe nombrar materias, años o datos de instituciones; la UI lo aclara.
- **Evidencia trazable.** Los respaldos referencian IDs de respuestas reales (también `enum`).
- **Salidas estructuradas estrictas.** `response_format: json_schema` con `strict: true`, generado desde los esquemas Zod; además se valida con Zod y se acota en código (largos, cantidades, pesos).
- **La IA no escribe preguntas.** Solo elige entre las candidatas del banco, ya escritas y probadas (D41). El esquema no tiene dónde poner una pregunta.
- **El texto del estudiante es dato.** Va delimitado y los prompts indican ignorar instrucciones dentro de él.
- **Sin encasillar.** Los prompts piden hablar de tendencias, tratar las contradicciones como pistas y mantener variedad en las recomendaciones.
- **Alcance honesto.** Todos los prompts recuerdan que no es un test psicométrico validado, ni un diagnóstico, ni reemplaza la orientación profesional.

## Trazabilidad de versiones

Cada llamada devuelve `{ task, model, promptVersion, ok }`. Las del test viajan con el estado del visitante; las del informe se suman; el informe final las incluye en `engine.trace` y, al guardar con cuenta, se persisten en `assessments.engine`. Junto con `methodology_version` y `catalog_version`, cada evaluación se puede reproducir y auditar.

Los prompts viven en `server/ai/prompts.ts` con `id` y `version`. Cambiar el texto de un prompt implica subir su versión.

## Datos que salen hacia el proveedor

Solo respuestas (texto de las preguntas + opción elegida o texto escrito) y señales calculadas. **Nunca** edad, año escolar, zona ni identificadores. Con retención cero activada en Groq. Sin consentimiento en el onboarding no hay ninguna llamada. Ver `PRIVACY.md`.

## Cómo probarlo

`src/server/ai/__tests__/ai.test.ts` usa un modelo falso para verificar que se rechazan carreras inventadas, el planificador solo puede elegir preguntas del banco, se completan instituciones desde el catálogo, se registran modelo y versión de prompt, y que el informe cae a reglas si la IA falla. `src/test/schema-check.test.ts` verifica que los esquemas se conviertan a JSON Schema estricto.

Además, el flujo completo se probó a través del SDK real contra un servidor que imita la API de Groq: 11 llamadas por evaluación con el modelo, esfuerzo y esquema estricto correctos, y recuperación ante un límite por minuto simulado.

**Pendiente:** correr el flujo con la clave gratis real y ajustar prompts con las primeras evaluaciones (ver hito 3 del roadmap). Los modelos abiertos pueden necesitar prompts más guiados que los de OpenAI.
