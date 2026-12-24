import { nextStep } from "../methodology/engine";
import type { Answer, Item, Onboarding, ResponseRecord } from "../methodology/types";

/**
 * Perfiles inventados: responden por afinidad de texto, como lo haría alguien con ese interés.
 * `expect` es lo que alguien razonable esperaría ver entre las primeras carreras.
 */
export type Persona = { name: string; likes: RegExp; texts: string[]; areas: string[]; expect: RegExp };

export const PERSONAS: Persona[] = [
  { name: "audiovisual", likes: /video|foto|edit|grabar|cámara|corto|fogón|imagen|visual|distinto|linterna|mío|escenario|inventar|perderse|expres|diseñ/i, texts: ["Filmar a mis amigos y editarlo hasta que quede como lo imaginé"], areas: ["int.arte_diseno"], expect: /audiovisual|cine|imagen y sonido|fotograf|edición/i },
  { name: "salud", likes: /drama|duerme|enfermer|asust|puso mal|escuch|charla|paciente|cuid|frascos|estar para|quede afuera|medicament|salud|al oído|mesa para dos|acompa|frustrado|sirva|pelea/i, texts: ["Ver videos de medicina, casos raros y cómo los resuelven"], areas: ["int.salud"], expect: /medicina|enfermer|psicolog|kinesiolog|nutrición|terapia/i },
  { name: "programacion", likes: /compu|\bIA\b|máquinas|código|wifi|celu|parlante|play|juego|\bapp\b|robot|datos|radio|acertijo|tablero|panel|botones|cómo|difícil|inventos|tecnolog|casi nadie|por mi cuenta|auriculares|funcion/i, texts: ["Programar un bot de Discord para mi servidor"], areas: ["int.tecnologia", "int.videojuegos"], expect: /computaci|sistemas|software|inform[aá]tica|programación|videojuegos/i },
  { name: "politica", likes: /injusto|noticia|asamblea|juicio|reglas|municipio|política|debate|convencer|hablar|veinte|presento|defiendo|mensaje difícil|pelea|quede afuera|hablando|por qué|causas|palabras|aplausos|gente/i, texts: ["Mirar debates y discutir en el centro de estudiantes"], areas: ["int.leyes_politica"], expect: /abogac|polític|relaciones internacionales|jurídic|sociolog/i },
  { name: "musica", likes: /música|playlist|canción|sonido|sonora|radio|escenario|mío|sin que nadie|expres|nota|distinto|noche|ruido|idea|aplausos/i, texts: ["Tocar la guitarra y grabar canciones en mi pieza"], areas: ["int.musica"], expect: /músic|musical/i },
  { name: "negocios", likes: /revender|negocia|muelle|emprend|plata|cuenta|vender|marca|costos|convencer|producto|monedas|finanzas|jugársela|organizo|coordin|recib|números/i, texts: ["Vender zapatillas por Instagram con un amigo"], areas: ["int.negocios"], expect: /administraci|negocio|empres|comerci|marketing|contador|econom/i },
  { name: "naturaleza", likes: /bicho|planta|perro|huerta|pasto|verde|afuera|aire libre|la vida|clim|energía|experimento|laboratorio|frascos|ciencia|investig|mapa|embarr|ensuciar/i, texts: ["Cuidar animales de la calle y buscarles casa"], areas: ["int.ciencias_naturales"], expect: /biolog|veterinari|ambient|agronom|ecolog/i },
  { name: "cocina_viajes", likes: /cocin|receta|picar|fogón|viaj|idioma|mapa|perderse|veinte|gente|lugar nuevo|desvíos|barco|muelle|recib|alimentación/i, texts: ["Cocinar para mis amigos platos de otros países"], areas: ["int.turismo_gastronomia"], expect: /gastronom|turismo|hotel|cocina/i },
  { name: "matematica", likes: /acertijo|cuentas|números|matemática|universo|datos|difícil|por qué|dividir la cuenta|lógica|instrucciones|perfecta|40 minutos|investigo|biblioteca|casi nadie|patrones/i, texts: ["Resolver problemas de olimpiadas de matemática"], areas: ["int.ciencias_exactas"], expect: /matemátic|físic|datos|actuari|computaci/i },
  { name: "deporte", likes: /sin aire|deporte|movimiento|afuera|equipo|rehabilitación|pasto|veinte|aire libre|gente|madrugar|difícil|reparto|organizo/i, texts: ["Entrenar handball todos los días con mi equipo"], areas: ["int.deporte"], expect: /deporte|educación física|kinesiolog|actividad física/i },
  { name: "docencia", likes: /explic|ahhh|primo|juego|escuch|apoyo|frustrado|quede afuera|biblioteca|sirva|estar para|grupo|enseñ|acompa|otra manera/i, texts: ["Ayudar a mi hermana con la tarea hasta que le sale"], areas: ["int.educacion"], expect: /educaci|profesorado|pedagog|enseñanza/i },
  { name: "historia_letras", likes: /libro|cartas atadas|historia|filosof|por qué|escrib|palabras|novela|40 minutos|biblioteca|mensaje difícil|otra época|investig|escuchar|perderme/i, texts: ["Leer novelas largas y escribir finales distintos"], areas: ["int.humanidades"], expect: /letras|historia|filosof|edición|periodis|literatura/i },
];

export function answerAs(p: Persona, item: Item, turn: number): Answer {
  const text = (o: { label: string; short?: string }) => `${o.label} ${"short" in o ? o.short ?? "" : ""}`;
  switch (item.format) {
    case "open": return { kind: "text", text: p.texts[turn % p.texts.length] };
    case "swipe": return { kind: "choice", optionIds: item.options.filter((o) => p.likes.test(text(o))).map((o) => o.id) };
    case "duel": return { kind: "choice", optionIds: Array.from({ length: item.options.length / 2 }, (_, i) => {
      const [a, b] = [item.options[i * 2], item.options[i * 2 + 1]];
      return (p.likes.test(text(b)) && !p.likes.test(text(a)) ? b : a).id;
    }) };
    case "tokens": {
      const hit = item.options.filter((o) => p.likes.test(text(o)));
      const [a, b] = [...hit, ...item.options.filter((o) => !hit.includes(o))];
      return { kind: "tokens", alloc: { [a.id]: 7, [b.id]: 3 } };
    }
    case "multi": {
      const hit = item.options.filter((o) => p.likes.test(text(o))).slice(0, item.max);
      return { kind: "choice", optionIds: (hit.length ? hit : [item.options[turn % item.options.length]]).map((o) => o.id) };
    }
    default: {
      const options = ("options" in item ? item.options : []) as { id: string; label: string; short?: string }[];
      return { kind: "choice", optionIds: [(options.find((o) => p.likes.test(text(o))) ?? options[(turn * 3) % options.length]).id] };
    }
  }
}

export function walkAs(p: Persona): { responses: ResponseRecord[]; onboarding: Onboarding } {
  const base: Onboarding = { edad: "18", anio: "5", zona: "caba", areasConocidas: [], aceptaIA: false };
  const responses: ResponseRecord[] = [];
  for (let i = 0; i < 60; i++) {
    const { step } = nextStep(responses, base, { allowOpen: true, canGenerate: false });
    if (step.type !== "item") break;
    responses.push({ itemId: step.item.id, itemVersion: step.item.version, answer: answerAs(p, step.item, i) });
  }
  return { responses, onboarding: { ...base, areasConocidas: p.areas as Onboarding["areasConocidas"] } };
}
