"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FACETS, INTEREST_FACETS, type FacetKey } from "@/domain/methodology/dimensions";
import { MAP_PLACES } from "@/domain/report/visuals";
import { ChoiceChip } from "./flow-shell";

/** Orden en pantalla: cada área al lado de sus parientes, para recorrerlas fácil en el celu. */
const AREA_ORDER: FacetKey[] = [
  "int.tecnologia", "int.datos_ia", "int.videojuegos", "int.ciencias_exactas", "int.ingenieria",
  "int.ciencias_naturales", "int.salud", "int.deporte", "int.arte_diseno", "int.musica", "int.comunicacion",
  "int.negocios", "int.turismo_gastronomia", "int.sociales", "int.leyes_politica", "int.humanidades",
  "int.idiomas", "int.educacion",
];
/** Cuántas áreas se pueden marcar (3 o 4 resultaba poco al probarlo, 16/12/2026). */
const MAX_AREAS = 5;
const AREAS = [...AREA_ORDER, ...INTEREST_FACETS.filter((k) => !AREA_ORDER.includes(k))];

/**
 * Las áreas se nombran recién acá, al final (v0.5): puestas al principio delataban para dónde
 * iba cada pregunta. El informe compara lo que ya tenía en mente con lo que apareció.
 */
export function AreasStep({ initial, onDone }: { initial: FacetKey[]; onDone: (areas: FacetKey[]) => void }) {
  const [areas, setAreas] = useState<FacetKey[]>(initial);
  const toggle = (k: FacetKey) =>
    setAreas((a) => (a.includes(k) ? a.filter((x) => x !== k) : a.length < MAX_AREAS ? [...a, k] : a));

  return (
    <section className="rise flex flex-1 flex-col">
      <h1 className="display text-[32px] sm:text-[46px]">Antes de mostrarte tu mapa: ¿ya tenías algo en mente?</h1>
      <p className="mt-3 max-w-[48ch] text-[16px] text-[var(--text-muted)]">
        Marcá hasta {MAX_AREAS}, o ninguna. Sirve para ver qué coincide y qué apareció sin que lo buscaras.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        {AREAS.map((k) => (
          <ChoiceChip key={k} selected={areas.includes(k)} onClick={() => toggle(k)} mark={false}>{MAP_PLACES[k]?.name ?? FACETS[k].label}</ChoiceChip>
        ))}
      </div>
      <div className="mt-9 flex justify-end">
        <Button variant="liquid" onClick={() => onDone(areas)}>{areas.length ? "Ver mi mapa" : "Nada en especial, ver mi mapa"}</Button>
      </div>
    </section>
  );
}
