import { layoutMap, MAP_SIZE as SIZE, type PlacedLabel } from "@/domain/report/map-layout";
import { MAP_PLACES, type CloudWord, type InterestMap } from "@/domain/report/visuals";
import type { FacetKey } from "@/domain/methodology/dimensions";

const name = (k: FacetKey) => MAP_PLACES[k]?.name ?? "";

/** Punto en un cuadrante: dónde caen hoy sus respuestas, entre áreas que siempre están en el mismo lugar. */
export function InterestMapView({ map }: { map: InterestMap }) {
  const { me, mine, dots, axes } = layoutMap(map);
  const [first, second] = map.near;
  const caption = [
    second ? `Hoy tu punto cae entre ${name(first)} y ${name(second)}.` : `Hoy tu punto cae cerca de ${name(first)}.`,
    map.far ? `Lo más lejos: ${name(map.far)}.` : "",
  ].join(" ");
  const text = (l: PlacedLabel, weight: number, opacity: number) => (
    <text key={l.text} x={l.x} y={l.y} textAnchor={l.anchor} fontSize={l.size} fontWeight={weight} fill="currentColor" fillOpacity={opacity}>{l.text}</text>
  );
  return (
    <figure className="print-break">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Mapa de intereses. ${caption}`} className="mx-auto block w-full max-w-[480px]">
        <rect x={1} y={1} width={SIZE - 2} height={SIZE - 2} rx={22} fill="none" stroke="currentColor" strokeOpacity={0.14} />
        <path d={`M${SIZE / 2} 24V${SIZE - 24}M14 ${SIZE / 2}H${SIZE - 14}`} stroke="currentColor" strokeOpacity={0.12} />
        {axes.map((l) => text(l, 600, 0.72))}
        {dots.filter((d) => d.on).map((d) => (
          <line key={d.key} x1={me.x} y1={me.y} x2={d.x} y2={d.y} style={{ stroke: "var(--color-mint)" }} strokeOpacity={0.35} strokeDasharray="3 4" />
        ))}
        {dots.map((d) => (
          <circle key={d.key} cx={d.x} cy={d.y} r={d.on ? 5 : 2.5} style={{ fill: d.on ? "var(--color-mint)" : "currentColor" }} fillOpacity={d.on ? 1 : 0.4} />
        ))}
        <circle cx={me.x} cy={me.y} r={14} style={{ fill: "var(--color-sky)" }} fillOpacity={0.22} />
        <circle cx={me.x} cy={me.y} r={8} style={{ fill: "var(--color-sky)", stroke: "var(--color-graphite)" }} strokeWidth={2} />
        {dots.map((d) => d.label && text(d.label, d.on ? 700 : 400, d.on ? 1 : 0.6))}
        {mine && text(mine, 700, 1)}
      </svg>
      <figcaption className="mx-auto mt-5 max-w-[46ch] text-center text-[16px] leading-relaxed">
        {caption}
        {map.emerging.length > 0 && (
          <span className="mt-1 block text-[var(--text-muted)]">
            Apareció sin que lo tuvieras en mente: {new Intl.ListFormat("es", { type: "conjunction" }).format(map.emerging.map(name))}.
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Todas del mismo tamaño, de más a menos. Las tres primeras, con fondo. */
export function WordCloud({ words }: { words: CloudWord[] }) {
  const top = [...words].sort((a, b) => b.weight - a.weight).slice(0, 7);
  return (
    <figure className="print-break">
      <ul className="mx-auto flex max-w-[560px] flex-wrap justify-center gap-2.5">
        {top.map((w, i) => (
          <li key={w.text} className={`rounded-xl px-4 py-2 text-[20px] font-medium sm:text-[22px] ${i < 3 ? "print-mark bg-mint/18 text-mint" : "text-frost/85"}`}>
            {w.own ? `“${w.text}”` : w.text}
          </li>
        ))}
      </ul>
      <figcaption className="mt-5 text-center text-[14px] text-[var(--text-muted)] print:hidden">Con fondo, lo que más se notó en tus respuestas.</figcaption>
    </figure>
  );
}
