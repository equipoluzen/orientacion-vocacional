# Metodología del test — v0.5.0

> Herramienta de **exploración y orientación vocacional asistida por IA**. No es un test psicométrico validado, ni un diagnóstico psicológico, ni reemplaza una orientación profesional. Así se presenta en la landing, el onboarding y el informe.
>
> Decisión del 10/11/2026: la metodología inicial se desarrolla con IA, sin especialistas externos. Incorporar más adelante a un psicólogo especializado en orientación vocacional queda como posibilidad, no como requisito del MVP.

## v0.5 · Juegos, preguntas de costado y un informe para mirar (23/12/2026)

| Lo que dijo el psicólogo | Ahora |
|---|---|
| No arrancar con "decidir"; orientar, más que hacer elegir. | Portada "Hablemos de vos, de lo que te mueve". Sin "elegir" ni "decidir" en preguntas ni en los textos de la IA. |
| Que no te des cuenta de qué estás contestando; si se nota, se maneja. | Escenas de costado (una fiesta, una isla, un ascensor, una caja en el altillo). Cartas de a una, sin ver el conjunto. Las áreas se nombran recién al final. |
| Hay preguntas muy obvias. | Salen materias favoritas, documental, "en qué sos bueno", ofertas de trabajo y todas las frases tipo "me interesa…". Las que nombran estudiar o trabajar aparecen desde la mitad. |
| "Muy bueno, bueno, no tan bueno: nunca sé qué contestar." | No queda ninguna escala. La IA tampoco puede generarlas. |
| Un punto en un cuadrante; las palabras más grandes; menos texto. | Mapa, palabras y textos del informe más cortos; lo secundario queda plegado. |
| Que la IA no recopile datos: que lea y escriba lo que no notaste. | "Entre líneas" (`between_lines`): un hilo entre dos o más respuestas, citado y devuelto como pregunta. |

Juegos: **cartas** (`swipe`), **esto o aquello** (`duel`), **escenas para tocar** (`place`) y **fichas** (`tokens`). El recorrido baja a 14–26 pasos (antes 18–40), con hasta 5 momentos para escribir. Pesos y calibración: D38.

A mirar en el piloto: si baja el abandono, si se entiende el mapa y si "Entre líneas" se siente propio o genérico.

## v0.4.1 · Más áreas para marcar al empezar (15/12/2026)

- Seis áreas de interés nuevas: inteligencia artificial y datos, videojuegos y mundos digitales, música y sonido, deporte y actividad física, idiomas y otras culturas, turismo, gastronomía y eventos (18 en total).
- Cada una pesa fuerte en su campo de estudio (datos e IA, videojuegos, música, kinesiología y deporte, idiomas, turismo y gastronomía) y suma desde preguntas que ya existían; se agregó "Inglés u otros idiomas" a la pregunta de materias.
- Se corrigió que "Deportes electrónicos" contara como carrera de deporte.

## v0.4 · Lo que faltaba de la devolución (15/12/2026)

Revisando v0.3 contra los cuatro puntos del psicólogo, quedaban tres huecos. Lo que cambió:

| Hueco | Ahora |
|---|---|
| **Sin IA** (demo pública y quien no activa la IA) seguía siendo solo opciones para marcar: un cuestionario con ramas. | Las abiertas y las frases para completar aparecen también sin IA, empezando por el relato libre. Sin IA no suman señales (no hay quien las interprete), pero vuelven textuales en "Con tus palabras". Solo con IA son obligatorias (`requireOpen`). En la demo estática el texto no sale del dispositivo. |
| La portada explicaba la mecánica ("lo que respondés define qué te preguntamos después", "Ocho miradas sobre vos" con las dimensiones). | Sin dimensiones a la vista. Las tarjetas hablan de contar con palabras propias y de que nadie es una sola cosa. |
| Nada abría el **campo educativo**: todo terminaba en carreras. | Bloque "El mapa es más grande" en la portada y al final del informe: más caminos que la universidad, elegir no es para siempre, se puede probar antes, lo propio cuenta tanto como lo que se espera (`components/education-map.tsx`). Dos frases nuevas: "Lo que otros esperan que estudie es… y lo que yo pienso es…" y "Si pudiera estudiar algo solo por curiosidad… sería…". El motor prefiere frases para completar antes que preguntas abiertas largas. Prompt del informe 1.2.0: si la persona habló de lo que otros esperan, una pregunta lo retoma sin tomar partido. |

Seguridad: como ahora se puede escribir sin IA, se sumó una red por palabras clave (`domain/wellbeing.ts`) que muestra las líneas de ayuda si un texto sugiere malestar serio. Con IA se suma a la marca de la IA, no la reemplaza.

## v0.3 · Conversación en vez de cuestionario (14/12/2026)

Cambios a partir de la devolución de un psicólogo que probó la app. Sus puntos, resumidos:

- se nota demasiado que es un cuestionario con ramas según las respuestas;
- tendría que ser más libre e interpretar sin que la persona lo note, apelando a lo singular y lo subjetivo;
- está pensado desde el adulto (resolver qué va a estudiar el hijo) más que desde el chico;
- tendría que abrir a pensar el campo educativo más que resolver.

Lo que cambió, sin romper el motor ni el modo sin IA:

| Antes | Ahora |
|---|---|
| Barras de avance por dimensión durante el test | Solo el horizonte que se ilumina y una línea tranquila ("Sin apuro…"). Las dimensiones siguen existiendo por dentro. |
| Rótulos que delatan la mecánica ("¿Cuánto te identifica esta frase?", "Pregunta formulada a partir de tus respuestas") | Sin rótulos; las frases se presentan como algo que la persona podría decir ("¿Te pasa?"). |
| Apertura con una lista para marcar | Con IA, se abre con un relato libre ("Últimamente me engancho mucho con…"). Sin IA, sigue la apertura de opciones. |
| Abiertas como preguntas largas | **Frases para completar** (`stem`): "Me enoja mucho cuando…", "Alguien que admiro es… porque…", "Podría pasarme horas hablando de…", entre otras. Con IA se piden al menos 3 respuestas con palabras propias (antes 2). |
| Solo se podía elegir entre opciones | Con IA, en cualquier pregunta: **"Ninguna me representa: lo digo a mi manera"**. El texto lo interpreta la IA (las mismas señales que una abierta). |
| Planificador enfocado en cubrir dimensiones | Prompt 1.2.0: retomar lo que la persona dijo con sus palabras y preguntar por lo singular; escenas y recuerdos antes que escalas; nunca preguntar qué carrera quiere ni en clave de resolver; interpretar en silencio, sin anunciarlo. |
| Informe "Lo que vimos en tus respuestas" y "Carreras para explorar" | "Lo que fuiste contando", **"Con tus palabras"** (sus frases textuales), "Puertas para mirar" (ninguna es la respuesta) y **"Preguntas para llevarte"** (con IA, específicas a lo que respondió; sin IA, armadas desde su perfil). |
| Landing "Antes de elegir qué estudiar" | "Antes de decidir nada, conocé lo que te mueve": una charla para abrir el mapa, no para que te digan qué estudiar. |

Pendiente para validar en el piloto: si la apertura libre baja la finalización (se mide), si las frases para completar se responden o se saltean, y si "Preguntas para llevarte" sube la puntuación de "descubrimiento" en la encuesta.

## Dimensiones y facetas

Ocho dimensiones: intereses, personalidad y preferencias, habilidades percibidas, motivaciones, valores, estilo de vida deseado, preferencias académicas, y contexto y posibilidades. Las siete primeras se descomponen en **54 facetas** (18 de intereses) (`src/domain/methodology/dimensions.ts`). "Contexto" no puntúa afinidad: solo ordena opciones.

Las facetas no son etiquetas: una persona puede puntuar alto en muchas. Sirven como lenguaje común entre las reglas y la IA.

## Cómo se arma el test

| Capa | Qué aporta |
|---|---|
| Banco versionado (~50 ítems) | 8 formatos: cartas, esto o aquello, escenas para tocar, fichas, opción única o situación, múltiple, abierta, contexto. Cada opción declara señales (±2) sobre facetas. |
| Profundización | Ítems que solo aparecen cuando un interés supera un umbral (p. ej. tecnología ≥ 0,35). |
| Pasatiempo o vocación | Para los dos intereses más fuertes: "¿lo disfrutás como pasatiempo o te imaginás trabajando de eso?". La respuesta ajusta el peso vocacional de ese interés. |
| Tensiones | Si una faceta tiene evidencia fuerte a favor y en contra, se buscan ítems que la aclaren. |
| **IA (planificador)** | Cada 4 respuestas, y después de cada abierta, decide si conviene una pregunta del banco o **formular una nueva** (opción única, escenario, escala o abierta) para profundizar, aclarar una contradicción o explorar un interés no considerado. |
| **IA (análisis de abiertas)** | Convierte texto libre en señales sobre facetas, temas y pistas de pasatiempo. |

**Duración variable.** El test termina cuando hay al menos 18 respuestas, todas las dimensiones alcanzaron su cobertura mínima, se profundizó en los intereses principales, se preguntó por pasatiempo o vocación, no quedan tensiones aclarables y (con IA) hay al menos 2 respuestas abiertas. Tope: 40.

## Perfil

1. **Por reglas** (trazable): por faceta, `score = tanh(Σ evidencia / 3)` en −1..1 y `confianza = n / (n + 2)`. Cada evidencia guarda qué respuesta la aportó.
2. **Por IA** (interpretativo): intereses principales y secundarios, combinaciones, pasatiempos, tensiones y qué falta explorar, cada punto con las respuestas que lo respaldan.

## Recomendaciones

Ver `RECOMMENDATIONS.md`. Resumen: la IA elige y explica carreras **solo entre las del catálogo verificado**, con niveles cualitativos de afinidad.

## Principios que la IA debe respetar (en los prompts)

- Hablar de tendencias, no de identidades. No encasillar.
- Las contradicciones son pistas, no errores.
- No inducir respuestas; opciones equilibradas.
- No repetir ni parafrasear preguntas ya hechas.
- No inventar información académica.
- Recordar el alcance: exploración, no diagnóstico.

## Versionado

- `METHODOLOGY_VERSION` (hoy `0.3.0`) se guarda en cada evaluación.
- Cada ítem del banco tiene `version`; las preguntas generadas viajan con su definición completa.
- Cada prompt tiene `id` y `version`; cada evaluación registra modelo y versión de prompt de cada llamada.

## Mejoras posibles a futuro (no bloquean el MVP)

- Revisión por un profesional de orientación vocacional.
- Ajustar pesos y perfiles de campos con datos del piloto (identificación con resultados, descubrimientos).
- Revisar sesgos de género y socioeconómicos en ítems y recomendaciones con métricas por segmento.
