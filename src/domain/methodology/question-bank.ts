/**
 * Banco de preguntas (metodología 0.5: juegos y escenas indirectas, sin escalas).
 *
 * Cada ítem lleva `version`. Si se cambia el texto o los pesos de un ítem,
 * se sube la versión: las evaluaciones guardan item + versión respondida.
 *
 * Los pesos (signals) son hipótesis de trabajo del equipo de producto, NO
 * parámetros validados. Están pensados para ser revisados por profesionales.
 */
import type { DimensionId } from "./dimensions";
import type {
  ChoiceItem,
  DuelItem,
  Icon,
  Item,
  MultiItem,
  OpenItem,
  Option,
  PlaceItem,
  Signals,
  SwipeItem,
  TokensItem,
} from "./types";

const choice = (
  id: string,
  dimension: DimensionId,
  prompt: string,
  options: Option[],
  extra: Partial<ChoiceItem> = {},
): ChoiceItem => ({ id, version: 1, dimension, kind: "core", format: "single", prompt, options, ...extra });

const scenario = (
  id: string,
  dimension: DimensionId,
  prompt: string,
  options: Option[],
  extra: Partial<ChoiceItem> = {},
): ChoiceItem => choice(id, dimension, prompt, options, { format: "scenario", ...extra });

const multi = (
  id: string,
  dimension: DimensionId,
  prompt: string,
  max: number,
  options: Option[],
  extra: Partial<MultiItem> = {},
): MultiItem => ({ id, version: 1, dimension, kind: "core", format: "multi", prompt, options, max, ...extra });

const open = (
  id: string,
  dimension: DimensionId,
  prompt: string,
  extra: Partial<OpenItem> = {},
): OpenItem => ({ id, version: 1, dimension, kind: "core", format: "open", prompt, ...extra });

const o = (id: string, label: string, signals: Signals): Option => ({ id, label, signals });

/** Un lugar para tocar en una escena: [x, y] es un punto; [x, y, ancho, alto], un ambiente (en %). */
const at = (id: string, label: string, name: string, icon: Icon, area: number[], signals: Signals): PlaceItem["options"][number] => ({
  id, label, signals, name, icon, area,
});

// ── Juegos (v0.5): menos texto, sin escalas y sin que se vea el conjunto ──
const swipe = (id: string, dimension: DimensionId, prompt: string, options: Option[], extra: Partial<SwipeItem> = {}): SwipeItem => ({
  id, version: 1, dimension, kind: "core", format: "swipe", prompt, options, left: "Paso", right: "Me engancha", ...extra,
});
const duel = (id: string, dimension: DimensionId, prompt: string, rounds: [Option, Option][], extra: Partial<DuelItem> = {}): DuelItem => ({
  id, version: 1, dimension, kind: "core", format: "duel", prompt, options: rounds.flat(), ...extra,
});
const place = (id: string, dimension: DimensionId, prompt: string, scene: PlaceItem["scene"], options: PlaceItem["options"], extra: Partial<PlaceItem> = {}): PlaceItem => ({
  id, version: 1, dimension, kind: "core", format: "place", prompt, scene, options, ...extra,
});
const tokens = (id: string, dimension: DimensionId, prompt: string, total: number, options: Option[], extra: Partial<TokensItem> = {}): TokensItem => ({
  id, version: 1, dimension, kind: "core", format: "tokens", prompt, total, options, ...extra,
});

export const QUESTION_BANK: Item[] = [
  // ───────────────────────── Apertura ─────────────────────────
  // v0.5: se entra jugando. Ninguna de estas escenas nombra un área ni una carrera.
  place("op-casa", "intereses", "Llegás a una fiesta en una casa donde casi no conocés a nadie. Al rato, ¿en qué andás?", "casa", [
    at("a", "En la cocina, armando algo para picar", "Picando algo en la cocina", "olla", [0, 0, 38, 27], { "int.turismo_gastronomia": 0.8, "mod.construir": 0.3, "mod.ayudar": 0.4 }),
    at("b", "Eligiendo el próximo tema", "Eligiendo la música", "nota", [38, 0, 62, 27], { "int.musica": 1, "vida.publico": 0.4, "mod.persuadir": 0.3 }),
    at("c", "Jugando con los que están en la pieza", "Jugando a la play", "joystick", [0, 27, 50, 23], { "int.videojuegos": 0.9, "pref.equipo": 0.4 }),
    at("d", "Mirando qué libros hay en la casa", "Mirando qué libros hay", "libro", [50, 27, 50, 23], { "int.humanidades": 0.9, "mod.analizar": 0.5 }),
    at("e", "Arreglando el parlante que no anda", "Arreglando el parlante", "destornillador", [0, 50, 42, 23], { "int.tecnologia": 0.6, "int.ingenieria": 0.6, "mod.construir": 0.8 }),
    at("f", "En una charla larga con una sola persona", "Charlando largo con una persona", "charla", [42, 50, 58, 23], { "hab.interpersonal": 1, "int.sociales": 0.5, "mod.ayudar": 0.5, "vida.publico": -0.4 }),
    at("g", "Afuera, en el pasto", "Afuera, en el pasto", "arbol", [0, 73, 60, 27], { "vida.aire_libre": 1, "int.ciencias_naturales": 0.4, "int.deporte": 0.3 }),
    at("h", "Recibiendo y presentando gente", "Recibiendo a los que llegan", "puerta", [60, 73, 40, 27], { "vida.publico": 1, "mod.persuadir": 0.8, "int.comunicacion": 0.5 }),
  ], { kind: "opening", helper: "Tocá lo que más se parezca a vos." }),
  // Después del primer juego, una frase libre para completar (v0.3, devolución del psicólogo).
  open("op-relato", "intereses", "Ahora contanos algo tuyo.", {
    kind: "opening",
    stem: "Últimamente me engancho mucho con…",
    placeholder: "Una serie, un juego, un tema, algo que hacés con amigos… lo que sea.",
    helper: "Escribí como le contarías a alguien.",
  }),
  // v2: cartas en vez de lista con tope: se responde una por una, sin límite y sin ver el conjunto.
  swipe("op-horas", "intereses", "¿Te engancha o la dejás pasar?", [
    o("a", "Quedarte hasta tarde para que algo en la compu por fin funcione", { "int.tecnologia": 1.2, "hab.digital": 0.8, "mot.desafio": 0.5 }),
    o("b", "Armar la playlist justa para cada momento", { "int.musica": 1.3, "mot.expresion": 0.4 }),
    o("c", "Ver un video de 40 minutos sobre por qué pasó algo", { "int.humanidades": 0.8, "int.sociales": 0.6, "mod.analizar": 0.6 }),
    o("d", "Que alguien te cuente su drama completo", { "int.sociales": 0.6, "mod.ayudar": 1, "hab.interpersonal": 1 }),
    o("e", "Desarmar algo roto, aunque después sobren tornillos", { "int.ingenieria": 1.2, "mod.construir": 1, "hab.manual": 1 }),
    o("f", "Comprar algo barato y revenderlo mejor", { "int.negocios": 1.3, "mod.persuadir": 0.6 }),
    o("g", "Moverte hasta quedar sin aire", { "int.deporte": 1.3, "vida.aire_libre": 0.6, "int.salud": 0.3 }),
    o("h", "Frenar en la calle a mirar un bicho, una planta o un perro", { "int.ciencias_naturales": 1.3, "val.sustentabilidad": 0.4 }),
    o("i", "Cambiar tu pieza de lugar por enésima vez", { "int.arte_diseno": 1.2, "hab.visual": 0.8, "mod.crear": 0.4 }),
    o("j", "Cocinar para un montón de gente", { "int.turismo_gastronomia": 1.3, "mod.organizar": 0.3, "mod.ayudar": 0.3 }),
    o("k", "Discutir hasta que algo injusto se arregle", { "int.leyes_politica": 1.2, "val.equidad": 0.5, "mod.persuadir": 0.5 }),
    o("l", "Buscar qué quiere decir una canción en otro idioma", { "int.idiomas": 1.3, "int.humanidades": 0.2 }),
  ], { kind: "opening", version: 2, helper: "Sin pensarlo mucho: lo primero que te salga." }),

  duel("op-duelos", "personalidad", "Rápido, sin pensar. ¿Esto o aquello?", [
    [o("a1", "Ir con mapa", { "pref.estructura": 1, "vida.rutina": 0.3 }), o("a2", "Perderse", { "pref.estructura": -1, "mot.autonomia": 0.6 })],
    [o("b1", "Tocar todos los botones", { "acad.practica": 0.8, "mod.construir": 0.5 }), o("b2", "Leer las instrucciones", { "acad.teorica": 0.6, "mod.analizar": 0.6 })],
    [o("c1", "Mesa para dos", { "vida.publico": -0.6, "hab.interpersonal": 0.4 }), o("c2", "Mesa para veinte", { "vida.publico": 1, "pref.equipo": 0.5 })],
    [o("d1", "Inventar la receta", { "mod.crear": 1 }), o("d2", "Que salga perfecta", { "mod.organizar": 0.8, "pref.estructura": 0.4 })],
    [o("e1", "¿Por qué?", { "val.conocimiento": 0.8, "acad.teorica": 0.4, "int.humanidades": 0.3 }), o("e2", "¿Cómo?", { "mod.construir": 0.5, "int.ingenieria": 0.4, "acad.practica": 0.4 })],
    [o("f1", "Hablar", { "hab.verbal": 0.8, "mod.persuadir": 0.6 }), o("f2", "Escuchar", { "hab.interpersonal": 0.8, "mod.ayudar": 0.6 })],
  ], { kind: "opening" }),

  scenario("op-sabado", "intereses", "Te dan un sábado libre y recursos para un proyecto propio. ¿Qué armás?", [
    o("a", "Una app, una web o un videojuego", { "int.tecnologia": 1.5, "int.videojuegos": 0.8, "mod.crear": 1 }),
    o("b", "Un corto, una canción o un proyecto artístico", { "int.arte_diseno": 1.5, "int.musica": 0.6, "int.comunicacion": 0.8, "mot.expresion": 1 }),
    o("c", "Una campaña solidaria en mi barrio", { "mod.ayudar": 1.5, "mot.impacto": 1.5, "int.sociales": 0.5 }),
    o("d", "Un microemprendimiento", { "int.negocios": 1.5, "mod.persuadir": 1, "mot.autonomia": 1 }),
    o("e", "Un experimento o una investigación", { "mod.analizar": 1.5, "int.ciencias_naturales": 0.7, "int.ciencias_exactas": 0.7, "mot.desafio": 1 }),
    o("f", "Una huerta, o restaurar un mueble o una bici", { "mod.construir": 1.5, "val.sustentabilidad": 1, "int.ciencias_naturales": 0.5 }),
  ]),

  // ───────────────────────── Intereses (core) ─────────────────────────
  // Va en la apertura: entre las dos tandas de cartas, las 18 áreas tienen su oportunidad.
  swipe("int-raro", "intereses", "¿Te pasó alguna vez?", [
    o("a", "Explicarle algo a alguien hasta que hace “ahhh”", { "int.educacion": 1.4, "hab.verbal": 0.5 }),
    o("b", "Encontrarle la trampa a un acertijo", { "int.ciencias_exactas": 1.3, "hab.numerica": 0.8 }),
    o("c", "Quedarte pensando cómo hicieron el mundo de un juego", { "int.videojuegos": 1.4, "mod.crear": 0.3 }),
    o("d", "Querer saber por qué se duerme una pierna", { "int.salud": 1.3, "int.ciencias_naturales": 0.4 }),
    o("e", "Hacerle preguntas cada vez más raras a una IA", { "int.datos_ia": 1.4, "mod.analizar": 0.3 }),
    o("f", "Grabar algo, editarlo y volver a empezar", { "int.comunicacion": 1, "int.arte_diseno": 0.8, "hab.digital": 0.5 }),
    o("g", "Quedarte mirando una obra en construcción", { "int.ingenieria": 1.2, "hab.visual": 0.3 }),
    o("h", "Leer los comentarios de una noticia para entender a la gente", { "int.sociales": 1.1, "int.leyes_politica": 0.5 }),
  ], { kind: "opening", left: "Nunca", right: "Me pasó" }),
  place("int-isla", "intereses", "Vas a pasar un año en una isla con poca gente. ¿De qué lugar te hacés cargo?", "isla", [
    at("a", "El faro: mirar lejos y anotar todo", "El faro", "faro", [70, 13], { "mod.analizar": 1, "int.ciencias_exactas": 0.7, "val.conocimiento": 0.8 }),
    at("b", "La huerta", "La huerta", "brote", [32, 20], { "int.ciencias_naturales": 1, "val.sustentabilidad": 0.8, "vida.aire_libre": 0.6 }),
    at("c", "El taller, con las herramientas", "El taller", "martillo", [66, 38], { "mod.construir": 1.2, "int.ingenieria": 1 }),
    at("d", "El fogón, donde se cuentan historias", "El fogón", "fuego", [27, 44], { "int.humanidades": 0.7, "int.comunicacion": 0.8, "mot.expresion": 0.5 }),
    at("e", "El muelle, negociando con los barcos que pasan", "El muelle", "barco", [77, 63], { "int.negocios": 1, "mod.persuadir": 0.8, "int.idiomas": 0.5, "vida.viajes": 0.5 }),
    at("f", "La enfermería, por si alguien se lastima", "La enfermería", "cruz", [42, 66], { "int.salud": 1.2, "val.cuidado": 1 }),
    at("g", "La asamblea, donde se acuerdan las reglas", "La asamblea", "ronda", [24, 86], { "int.leyes_politica": 1, "mod.organizar": 0.6, "val.equidad": 0.5 }),
    at("h", "La radio vieja: hacerla andar y ver quién contesta", "La radio", "radio", [64, 88], { "int.tecnologia": 1, "mot.desafio": 0.6 }),
  ], { kind: "opening", helper: "Tocá un lugar de la isla." }),
  scenario("int-caja", "intereses", "Encontrás una caja vieja en un altillo. ¿Qué agarrás primero?", [
    o("a", "Un paquete de cartas atadas con hilo", { "int.humanidades": 1, "int.sociales": 0.4 }),
    o("b", "Una radio que no prende", { "int.ingenieria": 0.8, "mod.construir": 0.8, "int.musica": 0.2 }),
    o("c", "Una cámara con un rollo adentro", { "int.arte_diseno": 1, "int.comunicacion": 0.4 }),
    o("d", "Frascos con etiquetas borrosas", { "int.ciencias_naturales": 0.7, "int.salud": 0.6, "mod.analizar": 0.4 }),
    o("e", "Monedas y boletas de otra época", { "int.negocios": 1 }),
    o("f", "Un mapa con lugares marcados", { "int.turismo_gastronomia": 0.6, "int.idiomas": 0.5, "vida.viajes": 0.6 }),
    o("g", "Un cuaderno lleno de cuentas raras", { "int.ciencias_exactas": 1.2, "mot.desafio": 0.6 }),
    o("h", "El expediente de un juicio", { "int.leyes_politica": 1.2 }),
  ]),
  multi("int-redes", "intereses", "¿Qué tipo de contenido seguís en redes?", 3, [
    o("a", "Tecnología o gaming", { "int.tecnologia": 1, "int.videojuegos": 0.8, "int.arte_diseno": 0.3 }),
    o("b", "Diseño, arte, moda o fotografía", { "int.arte_diseno": 1.2 }),
    o("c", "Noticias, política o debates", { "int.leyes_politica": 1, "int.sociales": 0.5 }),
    o("d", "Finanzas o emprendimientos", { "int.negocios": 1.2 }),
    o("e", "Ciencia y curiosidades", { "int.ciencias_exactas": 0.6, "int.ciencias_naturales": 0.6, "mod.analizar": 0.5 }),
    o("f", "Salud, deporte o nutrición", { "int.salud": 1, "int.deporte": 0.6 }),
    o("g", "Streamers, humor o creadores de contenido", { "int.comunicacion": 1 }),
    o("h", "Libros, historia o filosofía", { "int.humanidades": 1.2 }),
  ], { helper: "Marcá hasta 3." }),

  // ───────────────────────── Intereses (profundización) ─────────────────────────
  scenario("deep-tec-parte", "intereses", "En un proyecto de tecnología, ¿qué parte te tienta más?", [
    o("a", "Que funcione por dentro: el código, la lógica", { "mod.analizar": 1, "hab.numerica": 1, "acad.matematica": 0.5 }),
    o("b", "Cómo se ve y cómo lo usa la gente", { "int.arte_diseno": 1, "mod.crear": 0.5, "hab.visual": 1 }),
    o("c", "Los datos, los patrones, la inteligencia artificial", { "int.datos_ia": 1.5, "int.ciencias_exactas": 0.6, "mod.analizar": 1, "mot.desafio": 0.5 }),
    o("d", "El hardware: robots, circuitos, dispositivos", { "int.ingenieria": 1.5, "mod.construir": 1 }),
    o("e", "Convertirlo en un producto o un negocio", { "int.negocios": 1.5, "mod.persuadir": 0.5 }),
    o("f", "Los mundos, personajes y mecánicas de un videojuego", { "int.videojuegos": 1.5, "int.arte_diseno": 0.6, "mod.crear": 1 }),
  ], { kind: "deep", probes: ["int.tecnologia"], requires: { facetAtLeast: ["int.tecnologia", 0.35] } }),

  scenario("deep-arte-pieza", "intereses", "Si te encargan una pieza visual o sonora, ¿qué disfrutás más?", [
    o("a", "Pensar la idea y el concepto", { "mod.crear": 1.5, "int.comunicacion": 0.5 }),
    o("b", "Dominar la herramienta y el detalle técnico", { "hab.digital": 1, "hab.manual": 0.5, "mod.construir": 0.5 }),
    o("c", "Que transmita un mensaje a mucha gente", { "int.comunicacion": 1.5, "mod.persuadir": 0.5 }),
    o("d", "Que resuelva un problema concreto de alguien", { "mod.organizar": 0.5, "int.ingenieria": 0.5, "mod.ayudar": 0.5 }),
    o("e", "Expresarme sin que nadie me diga cómo", { "mot.expresion": 1.5, "mot.autonomia": 1 }),
    o("f", "Trabajar con el espacio: objetos, escenografía, edificios", { "hab.visual": 1, "int.ingenieria": 1, "mod.construir": 0.5 }),
  ], { kind: "deep", probes: ["int.arte_diseno"], requires: { facetAtLeast: ["int.arte_diseno", 0.35] } }),
  duel("deep-arte-proposito", "intereses", "Hiciste algo que te encanta. ¿Qué te gustaría más?", [
    [o("a", "Que se note que lo hice yo", { "mot.expresion": 1.5, "mot.autonomia": 0.5 }), o("b", "Que a alguien le sirva", { "mod.organizar": 0.5, "int.negocios": 0.3, "int.comunicacion": 0.5, "mot.impacto": 0.6 })],
  ], { kind: "deep", version: 2, probes: ["int.arte_diseno"], requires: { facetAtLeast: ["int.arte_diseno", 0.35] } }),

  scenario("deep-salud-lugar", "intereses", "Dentro del mundo de la salud, ¿dónde te imaginás?", [
    o("a", "Atendiendo pacientes", { "mod.ayudar": 1.5, "vida.publico": 1, "val.cuidado": 1 }),
    o("b", "En un laboratorio, investigando", { "mod.analizar": 1.5, "int.ciencias_naturales": 1, "val.conocimiento": 1 }),
    o("c", "Acompañando a personas en lo emocional", { "int.sociales": 1, "mod.ayudar": 1, "hab.interpersonal": 1 }),
    o("d", "En rehabilitación o en el deporte", { "vida.aire_libre": 0.5, "mod.construir": 0.5, "acad.practica": 1 }),
    o("e", "En prevención o salud pública", { "int.leyes_politica": 0.5, "mot.impacto": 1, "val.equidad": 0.5 }),
    o("f", "Con la alimentación y los hábitos", { "int.educacion": 0.5, "mod.ayudar": 0.5 }),
  ], { kind: "deep", probes: ["int.salud"], requires: { facetAtLeast: ["int.salud", 0.35] } }),

  scenario("deep-social-barrio", "intereses", "Te preocupa un problema de tu barrio, por ejemplo chicos que dejan la escuela. ¿Qué hacés?", [
    o("a", "Investigo las causas y busco datos", { "mod.analizar": 1.5, "int.sociales": 1 }),
    o("b", "Armo un proyecto con la comunidad", { "mod.ayudar": 1, "mod.organizar": 1, "mot.impacto": 1, "pref.equipo": 1 }),
    o("c", "Escribo o cuento la historia para que se conozca", { "int.comunicacion": 1.5, "hab.verbal": 1 }),
    o("d", "Presento una propuesta al municipio", { "int.leyes_politica": 1.5, "mod.persuadir": 1 }),
    o("e", "Doy clases de apoyo", { "int.educacion": 1.5, "mod.ayudar": 1 }),
  ], { kind: "deep", probes: ["int.sociales", "int.humanidades", "int.leyes_politica"], requires: { anyFacetAtLeast: [["int.sociales", "int.humanidades", "int.leyes_politica"], 0.35] } }),

  scenario("deep-neg-rol", "intereses", "En un emprendimiento, ¿qué rol te sale natural?", [
    o("a", "Los números: costos, precios, ganancias", { "hab.numerica": 1.5, "mod.organizar": 1 }),
    o("b", "La marca y las redes", { "int.comunicacion": 1.2, "int.arte_diseno": 0.8, "mod.persuadir": 0.5 }),
    o("c", "Vender y negociar", { "mod.persuadir": 1.5, "vida.publico": 1 }),
    o("d", "Coordinar al equipo", { "mod.organizar": 1, "mod.persuadir": 1, "pref.equipo": 1 }),
    o("e", "La idea y el producto", { "mod.crear": 1.5, "val.innovacion": 1 }),
  ], { kind: "deep", probes: ["int.negocios"], requires: { facetAtLeast: ["int.negocios", 0.35] } }),

  scenario("deep-ciencia-pregunta", "intereses", "¿Qué pregunta te parece más fascinante?", [
    o("a", "¿Por qué el universo se puede describir con matemática?", { "int.ciencias_exactas": 1.5, "val.conocimiento": 1 }),
    o("b", "¿Cómo evoluciona la vida?", { "int.ciencias_naturales": 1.5, "val.conocimiento": 0.5 }),
    o("c", "¿Podemos frenar el cambio climático?", { "int.ciencias_naturales": 1, "val.sustentabilidad": 1.5, "mot.impacto": 0.5 }),
    o("d", "¿Cómo se desarrolla un medicamento?", { "int.salud": 1, "int.ciencias_naturales": 1 }),
    o("e", "¿Cómo hacen las máquinas para aprender?", { "int.tecnologia": 1, "int.ciencias_exactas": 1, "val.innovacion": 0.5 }),
  ], { kind: "deep", probes: ["int.ciencias_exactas", "int.ciencias_naturales"], requires: { anyFacetAtLeast: [["int.ciencias_exactas", "int.ciencias_naturales"], 0.35] } }),

  scenario("deep-ing-ciudad", "intereses", "Si pudieras mejorar algo de tu ciudad, ¿por dónde empezarías?", [
    o("a", "El transporte y el tránsito", { "mod.organizar": 1, "mod.analizar": 0.5 }),
    o("b", "La energía: que sea más limpia", { "val.sustentabilidad": 1.5, "int.ciencias_exactas": 0.3 }),
    o("c", "Los espacios públicos: plazas, edificios", { "hab.visual": 1, "int.arte_diseno": 0.5 }),
    o("d", "Que las fábricas y procesos sean más eficientes", { "mod.organizar": 1, "int.negocios": 0.5 }),
    o("e", "Automatizar cosas con robots o sensores", { "int.tecnologia": 1, "mod.construir": 1 }),
  ], { kind: "deep", probes: ["int.ingenieria"], requires: { facetAtLeast: ["int.ingenieria", 0.35] } }),

  scenario("deep-com-historia", "intereses", "¿Cómo te gusta contar una historia?", [
    o("a", "Escribiendo", { "acad.escritura": 1, "hab.verbal": 1.5 }),
    o("b", "Con fotos o video", { "hab.visual": 1.3, "int.arte_diseno": 0.9 }),
    o("c", "Hablando frente a cámara o a un público", { "vida.publico": 1, "mod.persuadir": 1 }),
    o("d", "Investigando para que sea verdad", { "mod.analizar": 1, "int.sociales": 0.5 }),
    o("e", "Diseñando una campaña", { "mod.persuadir": 1, "int.negocios": 0.7 }),
  ], { kind: "deep", probes: ["int.comunicacion"], requires: { facetAtLeast: ["int.comunicacion", 0.35] } }),

  scenario("deep-edu-primo", "intereses", "Un primo más chico no entiende algo de la escuela y te pide ayuda. ¿Qué hacés?", [
    o("a", "Busco otra manera de explicárselo", { "int.educacion": 1.2, "mod.crear": 0.4 }),
    o("b", "Primero lo escucho: está frustrado", { "mod.ayudar": 1, "int.sociales": 0.6, "hab.interpersonal": 0.6 }),
    o("c", "Lo convierto en un juego", { "int.educacion": 0.9, "mod.crear": 0.9 }),
    o("d", "Le busco un video que lo explique bien", { "hab.digital": 0.6, "int.comunicacion": 0.4 }),
    o("e", "Se lo hago y listo", { "int.educacion": -0.6, "acad.practica": 0.3 }),
  ], { kind: "deep", probes: ["int.educacion"], requires: { facetAtLeast: ["int.educacion", 0.3] } }),

  // ───────────────────────── Personalidad y preferencias ─────────────────────────
  scenario("per-ascensor", "personalidad", "Quedás veinte minutos en un ascensor con cuatro desconocidos. ¿Qué hacés?", [
    o("a", "Tiro un chiste para aflojar", { "vida.publico": 0.8, "mod.persuadir": 0.6, "int.comunicacion": 0.4 }),
    o("b", "Miro el panel a ver cómo funciona", { "mod.construir": 1, "int.ingenieria": 0.5 }),
    o("c", "Me acerco a quien se puso mal", { "mod.ayudar": 1.2, "hab.interpersonal": 0.6 }),
    o("d", "Organizo quién llama y quién avisa", { "mod.organizar": 1.2, "mod.persuadir": 0.4 }),
    o("e", "Los observo y les invento una historia", { "mod.crear": 0.9, "mod.analizar": 0.5, "int.humanidades": 0.4 }),
    o("f", "Me pongo los auriculares: ya van a venir", { "pref.equipo": -0.9, "mot.autonomia": 0.5 }),
  ]),
  scenario("per-grupal", "personalidad", "Trabajo en grupo para el colegio. ¿Qué rol terminás tomando casi siempre?", [
    o("a", "Organizo y reparto las tareas", { "mod.organizar": 1.5, "mod.persuadir": 0.5 }),
    o("b", "Pienso la idea", { "mod.crear": 1.5 }),
    o("c", "Investigo y chequeo que esté bien", { "mod.analizar": 1.5 }),
    o("d", "Presento y defiendo el trabajo", { "mod.persuadir": 1.5, "hab.verbal": 0.5, "vida.publico": 0.5 }),
    o("e", "Hago que el grupo se lleve bien", { "mod.ayudar": 1, "hab.interpersonal": 1.5 }),
    o("f", "Prefiero hacer mi parte por mi cuenta", { "pref.equipo": -1.5, "mot.autonomia": 1 }),
  ]),
  scenario("probe-gente", "personalidad", "Pensá en un día de trabajo ideal. ¿Cuánta gente hay alrededor tuyo?", [
    o("a", "Casi nadie: me concentro mejor", { "pref.equipo": -1.5, "vida.publico": -1 }),
    o("b", "Un equipo chico con el que me llevo bien", { "pref.equipo": 1, "vida.publico": -0.3 }),
    o("c", "Mucha gente distinta todo el tiempo", { "pref.equipo": 0.8, "vida.publico": 1.5 }),
    o("d", "Depende del día", { "vida.flexible": 0.5, "pref.equipo": 0.3 }),
  ], { kind: "probe", probes: ["pref.equipo", "vida.publico", "mod.ayudar"] }),
  duel("probe-crear-orden", "personalidad", "Te dan una habitación. ¿Cómo la querés?", [
    [o("a", "Vacía, para inventar todo", { "mod.crear": 1.5, "pref.estructura": -0.5 }), o("b", "Hecha un lío, para dejarla perfecta", { "mod.organizar": 1.5, "pref.estructura": 0.5 })],
  ], { kind: "probe", version: 2, probes: ["mod.crear", "mod.organizar", "pref.estructura"] }),

  // ───────────────────────── Habilidades percibidas ─────────────────────────
  // Lo que otros te piden dice más que ponerse nota.
  swipe("hab-piden", "habilidades", "Cuando hay que hacer esto, ¿te lo piden a vos?", [
    o("a", "Arreglar el wifi o el celu de alguien", { "hab.digital": 1.3 }),
    o("b", "Escribir ese mensaje difícil", { "hab.verbal": 1.3, "acad.escritura": 0.5 }),
    o("c", "Dividir la cuenta", { "hab.numerica": 1.3, "acad.matematica": 0.4 }),
    o("d", "Cortar una pelea", { "hab.interpersonal": 1.3 }),
    o("e", "Que la foto quede bien", { "hab.visual": 1.2, "int.arte_diseno": 0.6 }),
    o("f", "Colgar, armar o pegar algo", { "hab.manual": 1.3 }),
    o("g", "Acordarse de todo lo que hay que llevar", { "mod.organizar": 1.2 }),
    o("h", "Convencer a los padres de alguien", { "mod.persuadir": 1.2, "hab.verbal": 0.4 }),
  ], { left: "A otro", right: "A mí" }),
  scenario("hab-apagon", "habilidades", "Se corta la luz en medio de un cumpleaños. ¿Qué hacés sin que nadie te lo pida?", [
    o("a", "Voy a mirar el tablero de la luz", { "hab.manual": 1.2, "mod.construir": 0.6 }),
    o("b", "Me pongo a contar algo para entretener", { "hab.verbal": 1.2, "vida.publico": 0.5 }),
    o("c", "Me fijo quién se asustó", { "hab.interpersonal": 1.2, "mod.ayudar": 0.6 }),
    o("d", "Hago sombras con la linterna", { "hab.visual": 1.2, "mod.crear": 0.6 }),
    o("e", "Averiguo si es toda la cuadra y cuánto falta", { "hab.numerica": 0.8, "hab.digital": 0.6, "mod.analizar": 0.8 }),
    o("f", "Reparto tareas", { "mod.organizar": 1, "mod.persuadir": 0.5 }),
  ], { probes: ["hab.numerica", "hab.interpersonal"] }),

  // ───────────────────────── Motivaciones ─────────────────────────
  tokens("mot-energia", "motivaciones", "Tenés 10 fichas de energía para esta semana. ¿En qué se te van?", 10, [
    o("a", "Aprender algo difícil porque sí", { "mot.desafio": 1, "val.conocimiento": 0.6 }),
    o("b", "Estar para alguien", { "mot.impacto": 1, "val.cuidado": 0.5, "mod.ayudar": 0.4 }),
    o("c", "Hacer algo mío", { "mot.expresion": 1, "mod.crear": 0.4 }),
    o("d", "Juntar plata", { "mot.reconocimiento": 1, "int.negocios": 0.3 }),
    o("e", "Que nadie me mande", { "mot.autonomia": 1 }),
    o("f", "Dejar todo en orden y descansar", { "mot.estabilidad": 1, "vida.rutina": 0.4 }),
  ]),
  duel("mot-duelos", "motivaciones", "Seguimos rápido. ¿Con cuál te quedás?", [
    [o("a1", "Que salga bien", { "mot.estabilidad": 0.9 }), o("a2", "Que salga distinto", { "mot.expresion": 0.8, "mot.autonomia": 0.5 })],
    [o("b1", "Aplausos", { "mot.reconocimiento": 1 }), o("b2", "Un gracias al oído", { "mot.impacto": 1, "val.cuidado": 0.5 })],
    [o("c1", "Algo difícil", { "mot.desafio": 1 }), o("c2", "Algo lindo", { "mot.expresion": 0.7, "hab.visual": 0.2 })],
    [o("d1", "Guardar para después", { "mot.estabilidad": 0.7, "vida.rutina": 0.2 }), o("d2", "Jugársela ahora", { "mot.autonomia": 0.8, "mot.estabilidad": -0.7 })],
  ]),

  // ───────────────────────── Valores ─────────────────────────
  tokens("val-barrio", "valores", "Te dan 10 fichas para tu barrio. ¿Dónde las ponés?", 10, [
    o("a", "Que nadie se quede afuera", { "val.equidad": 1, "int.sociales": 0.3 }),
    o("b", "Más verde y menos basura", { "val.sustentabilidad": 1, "int.ciencias_naturales": 0.2 }),
    o("c", "Un lugar donde te cuiden", { "val.cuidado": 1, "int.salud": 0.3 }),
    o("d", "Un galpón para probar inventos", { "val.innovacion": 1, "int.tecnologia": 0.3 }),
    o("e", "Una biblioteca abierta toda la noche", { "val.conocimiento": 1, "int.humanidades": 0.2 }),
    o("f", "Un escenario en la plaza", { "mot.expresion": 0.7, "int.arte_diseno": 0.3, "int.musica": 0.3 }),
  ]),

  // ───────────────────────── Estilo de vida ─────────────────────────
  multi("vida-30", "estilo_vida", "¿Cómo te imaginás tu día a día a los 30?", 3, [
    o("a", "En una oficina o un estudio", { "vida.rutina": 0.5, "vida.aire_libre": -0.5 }),
    o("b", "Al aire libre o en movimiento", { "vida.aire_libre": 1.5 }),
    o("c", "Desde casa o desde cualquier lugar", { "vida.flexible": 1.5 }),
    o("d", "Viajando", { "vida.viajes": 1.5, "int.turismo_gastronomia": 0.3 }),
    o("e", "Rodeado/a de mucha gente", { "vida.publico": 1.5 }),
    o("f", "Con horarios fijos y fines de semana libres", { "vida.rutina": 1.5, "vida.flexible": -0.5 }),
    o("g", "Con horarios raros, pero haciendo lo que me gusta", { "vida.flexible": 0.8, "vida.rutina": -1, "mot.expresion": 0.3 }),
  ], { late: true, helper: "Marcá hasta 3." }),
  duel("vida-duelos", "estilo_vida", "Un día cualquiera. ¿Esto o aquello?", [
    [o("a1", "El mismo bar de siempre", { "vida.rutina": 0.9, "vida.viajes": -0.6 }), o("a2", "Un lugar nuevo cada vez", { "vida.viajes": 1, "vida.rutina": -0.6 })],
    [o("b1", "Adentro, con mate", { "vida.aire_libre": -0.5, "vida.flexible": 0.3 }), o("b2", "Afuera, aunque haga frío", { "vida.aire_libre": 1 })],
    [o("c1", "Madrugar y terminar temprano", { "vida.rutina": 0.8 }), o("c2", "Arrancar cuando me despierto", { "vida.flexible": 1 })],
    [o("d1", "Auriculares", { "vida.publico": -0.8, "pref.equipo": -0.5 }), o("d2", "Ruido de gente", { "vida.publico": 1, "pref.equipo": 0.5 })],
  ]),

  // ───────────────────────── Preferencias académicas ─────────────────────────
  duel("acad-duelos", "academicas", "Otra ronda rápida.", [
    [o("a1", "Ensuciarme las manos", { "acad.practica": 1.2 }), o("a2", "Perderme en un libro", { "acad.teorica": 1.2 })],
    [o("b1", "Un viaje corto y llegar", { "acad.corta": 1 }), o("b2", "Un viaje largo con desvíos", { "acad.corta": -1, "acad.teorica": 0.2 })],
    [o("c1", "Llenar una hoja con palabras", { "acad.escritura": 1.2, "hab.verbal": 0.4 }), o("c2", "Llenar una hoja con números", { "acad.matematica": 1.2, "hab.numerica": 0.6 })],
  ], { probes: ["acad.matematica", "hab.numerica"] }),

  // ───────────────────────── Contexto ─────────────────────────
  {
    id: "ctx-gestion", version: 1, dimension: "contexto", kind: "core", format: "context",
    prompt: "¿Qué tipo de institución te imaginás?",
    helper: "Esto no descarta opciones: sirve para mostrarte alternativas.",
    options: [
      { id: "publica", label: "Pública", context: { gestion: "publica" } },
      { id: "privada", label: "Privada", context: { gestion: "privada" } },
      { id: "indistinto", label: "Me da igual", context: { gestion: "indistinto" } },
      { id: "no_se", label: "Todavía no sé", context: { gestion: "no_se" } },
    ],
  },
  {
    id: "ctx-trabajo", version: 1, dimension: "contexto", kind: "core", format: "context",
    prompt: "¿Pensás trabajar mientras estudiás?",
    options: [
      { id: "si", label: "Sí", context: { trabajo: "si" } },
      { id: "quizas", label: "Quizás", context: { trabajo: "quizas" } },
      { id: "no", label: "No", context: { trabajo: "no" } },
    ],
  },
  {
    id: "ctx-modalidad", version: 1, dimension: "contexto", kind: "core", format: "context",
    prompt: "¿Qué modalidad te gustaría?",
    options: [
      { id: "presencial", label: "Presencial", context: { modalidad: "presencial" } },
      { id: "virtual", label: "Virtual", context: { modalidad: "virtual" } },
      { id: "mixta", label: "Mixta", context: { modalidad: "mixta" } },
      { id: "indistinto", label: "Me da igual", context: { modalidad: "indistinto" } },
    ],
  },

  // ───────────────────────── Abiertas ─────────────────────────
  // v0.4: también sin IA. Sin IA no suman señales, pero vuelven textuales en el informe ("Con tus palabras").
  open("open-orgullo", "intereses", "Contanos algo que hayas hecho (en el cole, en casa o con amigos) que te haya hecho sentir orgullo. ¿Qué parte disfrutaste más?", { placeholder: "Puede ser algo chico. Lo importante es qué disfrutaste." }),
  // v2: sin "ya terminaste de estudiar y te va bien" (encuadre de resultado, más del adulto que de la persona).
  open("open-martes", "estilo_vida", "Pensá en un martes cualquiera dentro de unos años. Uno que te guste.", { version: 2, stem: "Me imagino…", placeholder: "Dónde estás, con quién, qué hacés, cómo te sentís…" }),
  open("open-imposible", "intereses", "¿Hay alguna carrera o trabajo que te llame la atención pero te parezca poco realista? ¿Por qué?", { late: true, placeholder: "Si no hay ninguna, podés saltearla." }),
  open("open-problema", "valores", "¿Qué problema del mundo o de tu entorno te gustaría ayudar a resolver?"),

  // Frases para completar (v0.3): lo singular y lo subjetivo, sin que parezca un cuestionario.
  open("frase-enoja", "valores", "Completá la frase como te salga.", { stem: "Me enoja mucho cuando…", placeholder: "Algo que veas en tu barrio, en el cole, en el mundo…" }),
  open("frase-admiro", "motivaciones", "Completá la frase como te salga.", { stem: "Alguien que admiro es… porque…", placeholder: "Puede ser alguien conocido, de tu familia, de internet…" }),
  open("frase-horas", "intereses", "Completá la frase como te salga.", { stem: "Podría pasarme horas hablando de…", placeholder: "Aunque a los demás les parezca raro." }),
  open("frase-sale", "habilidades", "Completá la frase como te salga.", { stem: "Algo que me sale bien y casi nadie sabe es…", placeholder: "Puede ser algo chico o que no tenga que ver con el colegio." }),
  // v0.4: pensar el campo educativo desde la persona, no desde lo que se espera de ella.
  open("frase-esperan", "motivaciones", "Completá la frase como te salga.", { late: true, stem: "Lo que otros esperan que estudie es… y lo que yo pienso es…", placeholder: "Si nadie espera nada en particular, también vale contarlo." }),
  open("frase-curiosidad", "academicas", "Completá la frase como te salga.", { late: true, stem: "Si pudiera estudiar algo solo por curiosidad, sin que cuente para nada, sería…", placeholder: "Aunque no sea una carrera, aunque no exista." }),
  open("frase-cambiaria", "academicas", "Completá la frase como te salga.", { stem: "Si pudiera cambiar algo de cómo se aprende en el colegio…", placeholder: "Lo que te aburre, lo que te gustaría probar…" }),
];

export const ITEM_BY_ID = new Map(QUESTION_BANK.map((i) => [i.id, i]));
export const OPENING_SEQUENCE = QUESTION_BANK.filter((i) => i.kind === "opening").map((i) => i.id);
