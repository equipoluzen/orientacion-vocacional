import { describe, expect, it } from "vitest";
import type { FacetKey } from "../methodology/dimensions";
import { layoutMap, type Box } from "../report/map-layout";
import { MAP_PLACES } from "../report/visuals";

const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const keys = Object.keys(MAP_PLACES) as FacetKey[];

describe("nombres del mapa", () => {
  it("nunca se pisan, y sus áreas y su punto siempre tienen nombre", () => {
    let hidden = 0, maps = 0;
    const problems: string[] = [];
    // Todas las ternas de áreas, con el punto en el promedio (pesos distintos), como en el informe.
    for (let a = 0; a < keys.length; a++) for (let b = 0; b < keys.length; b++) for (let c = b + 1; c < keys.length; c++) {
      if (a === b || a === c) continue;
      const near = [keys[a], keys[b], keys[c]];
      const w = [0.5, 0.3, 0.2];
      const avg = (f: "x" | "y") => near.reduce((s, k, i) => s + MAP_PLACES[k]![f] * w[i], 0);
      const l = layoutMap({ x: avg("x"), y: avg("y"), near, emerging: [] });
      maps++;
      const labels = [...l.dots.map((d) => d.label), l.mine, ...l.axes].filter((x) => x !== null);
      for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
        if (hit(labels[i].box, labels[j].box)) problems.push(`${labels[i].text} / ${labels[j].text}`);
      }
      if (!l.mine || l.dots.some((d) => d.on && !d.label)) problems.push(`sin nombre: ${near.join()}`);
      hidden += l.dots.filter((d) => !d.label).length;
    }
    console.log(`mapas: ${maps}; nombres secundarios ocultos por mapa: ${(hidden / maps).toFixed(2)}; problemas: ${problems.length}`);
    expect(problems.slice(0, 5)).toEqual([]);
  });
});
