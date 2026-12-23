import type { FacetKey } from "../methodology/dimensions";
import { MAP_PLACES, type InterestMap } from "./visuals";

/** Ubica los nombres del mapa sin que se pisen entre sí ni con los puntos. Unidades del SVG. */
export const MAP_SIZE = 360;
const PAD = 30;
const px = (x: number) => PAD + ((x + 1) / 2) * (MAP_SIZE - PAD * 2);
const py = (y: number) => PAD + ((1 - y) / 2) * (MAP_SIZE - PAD * 2);

export type Box = { x0: number; y0: number; x1: number; y1: number };
export type PlacedLabel = { text: string; x: number; y: number; anchor: "start" | "middle" | "end"; size: number; box: Box };
export type MapDot = { key: FacetKey; x: number; y: number; on: boolean; label: PlacedLabel | null };

const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const around = (x: number, y: number, r: number): Box => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });

function label(text: string, x: number, y: number, anchor: PlacedLabel["anchor"], size: number, bold: boolean): PlacedLabel {
  const w = text.length * size * (bold ? 0.6 : 0.56);
  const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
  return { text, x, y, anchor, size, box: { x0, y0: y - size * 0.85, x1: x0 + w, y1: y + size * 0.3 } };
}

/** Debajo, arriba, a la derecha, a la izquierda y las cuatro diagonales, a distancia `r` del punto. */
function options(text: string, x: number, y: number, r: number, size: number, bold: boolean): PlacedLabel[] {
  const at = (dx: number, dy: number, a: PlacedLabel["anchor"]) => label(text, x + dx, y + dy, a, size, bold);
  const down = r + size * 0.9, up = -r - size * 0.35, mid = size * 0.33;
  return [
    at(0, down, "middle"), at(0, up, "middle"), at(r + 3, mid, "start"), at(-r - 3, mid, "end"),
    at(r * 0.7, down - 2, "start"), at(-r * 0.7, down - 2, "end"), at(r * 0.7, up + 2, "start"), at(-r * 0.7, up + 2, "end"),
  ];
}

export function layoutMap(map: InterestMap) {
  const me = { x: px(map.x), y: py(map.y) };
  const dots: MapDot[] = (Object.keys(MAP_PLACES) as FacetKey[]).map((key) => ({
    key, x: px(MAP_PLACES[key]!.x), y: py(MAP_PLACES[key]!.y), on: map.near.includes(key), label: null,
  }));
  const axes = [
    label("Imaginar", MAP_SIZE / 2, 16, "middle", 11, true),
    label("Resolver", MAP_SIZE / 2, MAP_SIZE - 9, "middle", 11, true),
    label("Personas", 12, MAP_SIZE / 2 - 6, "start", 11, true),
    label("Cosas", MAP_SIZE - 12, MAP_SIZE / 2 - 6, "end", 11, true),
  ];
  const taken: Box[] = [around(me.x, me.y, 10), ...axes.map((a) => a.box)];
  const inside = (b: Box) => b.x0 > 4 && b.x1 < MAP_SIZE - 4 && b.y0 > 4 && b.y1 < MAP_SIZE - 4;
  const fits = (b: Box, others: Box[]) => inside(b) && !others.some((t) => hit(b, t));
  const name = (d: MapDot) => MAP_PLACES[d.key]!.name;
  const minor = dots.filter((d) => !d.on);
  const near = dots.filter((d) => d.on);

  // Lo importante (sus áreas y su punto) se ubica en conjunto: la combinación con cada nombre más cerca de lo suyo.
  type Option = { label: PlacedLabel; cost: number };
  const choices = (rs: number[], make: (r: number) => PlacedLabel[], own?: MapDot): Option[] =>
    rs.flatMap((r, i) => make(r).map((l, j) => ({
      label: l,
      // Alejarse cuesta; tapar un puntito secundario también, pero se admite. Otro nombre o área propia, nunca.
      cost: i * 12 + j * 0.5 + minor.filter((d) => hit(l.box, around(d.x, d.y, 3))).length * 5,
    })))
      .filter((o) => fits(o.label.box, taken) && !near.some((d) => d !== own && hit(o.label.box, around(d.x, d.y, 6))))
      .sort((x, y) => x.cost - y.cost);
  const slots = [
    ...near.map((d) => choices([6, 11, 17, 24], (r) => options(name(d), d.x, d.y, r, 12.5, true), d)),
    choices([16, 22, 30, 40], (r) => options("Vos, hoy", me.x, me.y, r, 13, true)),
  ];
  let best: { cost: number; labels: PlacedLabel[] } = { cost: Infinity, labels: [] };
  const search = (i: number, cost: number, labels: PlacedLabel[]) => {
    if (i === slots.length) { best = { cost, labels }; return; }
    for (const o of slots[i]) {
      if (cost + o.cost >= best.cost) break;
      if (!labels.some((l) => hit(l.box, o.label.box))) search(i + 1, cost + o.cost, [...labels, o.label]);
    }
  };
  search(0, 0, []);
  near.forEach((d, i) => { d.label = best.labels[i] ?? null; });
  const mine = best.labels[near.length] ?? null;
  taken.push(...best.labels.map((l) => l.box));

  // El resto va donde quede libre; sin lugar, queda el punto sin nombre.
  for (const d of minor) {
    d.label = options(name(d), d.x, d.y, 4, 10.5, false).find((o) =>
      fits(o.box, taken) && !dots.some((x) => x !== d && hit(o.box, around(x.x, x.y, x.on ? 6 : 3)))) ?? null;
    if (d.label) taken.push(d.label.box);
  }
  return { me, mine, dots, axes };
}
