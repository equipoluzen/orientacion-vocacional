import { MAP_PLACES, type CloudWord, type InterestMap } from "@/domain/report/visuals";
import type { FacetKey } from "@/domain/methodology/dimensions";

/** Punto en un cuadrante: dónde caen hoy sus respuestas, entre áreas que siempre están en el mismo lugar. */
const SIZE = 360;
const PAD = 30;
const px = (x: number) => PAD + ((x + 1) / 2) * (SIZE - PAD * 2);
const py = (y: number) => PAD + ((1 - y) / 2) * (SIZE - PAD * 2);
const name = (k: FacetKey) => MAP_PLACES[k]?.name ?? "";

export function InterestMapView({ map }: { map: InterestMap }) {
  const me = { x: px(map.x), y: py(map.y) };
  // La etiqueta del punto va hacia el lado con más aire.
  const label = [
    { x: me.x, y: me.y - 21, anchor: "middle" as const, cx: me.x, cy: me.y - 25 },
    { x: me.x, y: me.y + 32, anchor: "middle" as const, cx: me.x, cy: me.y + 28 },
    { x: me.x - 22, y: me.y + 4, anchor: "end" as const, cx: me.x - 48, cy: me.y },
    { x: me.x + 22, y: me.y + 4, anchor: "start" as const, cx: me.x + 48, cy: me.y },
  ]
    .map((c) => ({ ...c, air: Math.min(...Object.values(MAP_PLACES).map((p) => Math.hypot((px(p.x) - c.cx) * 0.6, (py(p.y) + 9 - c.cy) * 1.6))) }))
    .sort((a, b) => b.air - a.air)[0];
  const [first, second] = map.near;
  const caption = [
    second ? `Hoy tu punto cae entre ${name(first)} y ${name(second)}.` : `Hoy tu punto cae cerca de ${name(first)}.`,
    map.far ? `Lo más lejos: ${name(map.far)}.` : "",
  ].join(" ");
  return (
    <figure className="print-break">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Mapa de intereses. ${caption}`} className="mx-auto block w-full max-w-[480px]">
        <rect x={1} y={1} width={SIZE - 2} height={SIZE - 2} rx={22} fill="none" stroke="currentColor" strokeOpacity={0.14} />
        <path d={`M${SIZE / 2} 24V${SIZE - 24}M14 ${SIZE / 2}H${SIZE - 14}`} stroke="currentColor" strokeOpacity={0.18} />
        <g fontSize={11} fontWeight={600} fill="currentColor" fillOpacity={0.72}>
          <text x={SIZE / 2} y={16} textAnchor="middle">Imaginar</text>
          <text x={SIZE / 2} y={SIZE - 9} textAnchor="middle">Resolver</text>
          <text x={12} y={SIZE / 2 - 6}>Personas</text>
          <text x={SIZE - 12} y={SIZE / 2 - 6} textAnchor="end">Cosas</text>
        </g>
        {map.near.map((k) => (
          <line key={k} x1={me.x} y1={me.y} x2={px(MAP_PLACES[k]!.x)} y2={py(MAP_PLACES[k]!.y)} style={{ stroke: "var(--color-mint)" }} strokeOpacity={0.5} strokeDasharray="3 4" />
        ))}
        {(Object.keys(MAP_PLACES) as FacetKey[]).map((k) => {
          const on = map.near.includes(k);
          const p = MAP_PLACES[k]!;
          return (
            <g key={k}>
              <circle cx={px(p.x)} cy={py(p.y)} r={on ? 5 : 2.5} style={{ fill: on ? "var(--color-mint)" : "currentColor" }} fillOpacity={on ? 1 : 0.5} />
              <text x={px(p.x)} y={py(p.y) + 15} textAnchor="middle" fontSize={on ? 12.5 : 10.5} fontWeight={on ? 700 : 400} fill="currentColor" fillOpacity={on ? 1 : 0.62}>{p.name}</text>
            </g>
          );
        })}
        <circle cx={me.x} cy={me.y} r={17} style={{ fill: "var(--color-sky)" }} fillOpacity={0.22} />
        <circle cx={me.x} cy={me.y} r={8} style={{ fill: "var(--color-sky)", stroke: "var(--color-graphite)" }} strokeWidth={2} />
        <text x={label.x} y={label.y} textAnchor={label.anchor} fontSize={13} fontWeight={700} fill="currentColor" style={{ paintOrder: "stroke", stroke: "var(--color-graphite)" }} strokeWidth={4}>Vos, hoy</text>
      </svg>
      <figcaption className="mx-auto mt-5 max-w-[46ch] text-center text-[16px] leading-relaxed">
        {caption}
        {map.emerging.length > 0 && (
          <span className="mt-1 block text-[var(--text-muted)]">
            Apareció sin que lo tuvieras en mente: {map.emerging.map(name).join(" y ").replace(/ y (?=.* y )/, ", ")}.
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Más grande, más veces apareció. Las suyas van entre comillas y en color. */
export function WordCloud({ words }: { words: CloudWord[] }) {
  return (
    <figure className="print-break">
      <ul className="mx-auto flex max-w-[620px] flex-wrap items-baseline justify-center gap-x-5 gap-y-2">
        {words.map((w) => (
          <li key={w.text} className={`display break-words ${w.own ? "text-mint" : ""}`} style={{ fontSize: `${Math.round(15 + w.weight ** 1.4 * 35)}px`, lineHeight: 1.12, opacity: w.own ? 1 : 0.6 + w.weight * 0.4 }}>
            {w.own ? `“${w.text}”` : w.text}
          </li>
        ))}
      </ul>
      {words.some((w) => w.own) && (
        <figcaption className="mt-5 text-center text-[14px] text-[var(--text-muted)]">Entre comillas, palabras que escribiste vos.</figcaption>
      )}
    </figure>
  );
}
