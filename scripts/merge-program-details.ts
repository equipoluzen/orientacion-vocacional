/**
 * Incorpora al catálogo datos por oferta (duración, título) relevados de las
 * fuentes oficiales. Entrada: JSON { institutionId: { officialName: {
 *   durationText, degreeTitle, source, retrievedAt, note } } }.
 *
 * Reglas:
 *  · la fuente tiene que ser del dominio de la institución (si no, se descarta);
 *  · nunca pisa un dato que ya estaba cargado;
 *  · `--confirm inst1,inst2` marca las ofertas de esas instituciones "a confirmar"
 *    (p. ej. datos leídos de un resumen del buscador y no de la página);
 *  · `--confirm-names "Nombre oficial|Otro"` marca ofertas puntuales;
 *  · la nota del relevamiento queda como `reviewNote` (para el equipo, no se muestra).
 *
 * Reescribe solo el bloque "programDetails" de cada JSON, para que el diff sea legible.
 *
 * Uso: npx tsx scripts/merge-program-details.ts relevamiento.json [--confirm unsam] [--confirm-names "..."]
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type Found = { durationText: string | null; degreeTitle: string | null; source: string; retrievedAt: string; note: string | null };
type Detail = Record<string, unknown>;

const args = process.argv.slice(2);
const files = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const flag = (name: string) => args[args.indexOf(name) + 1] ?? "";
const confirmInst = new Set(args.includes("--confirm") ? flag("--confirm").split(",") : []);
const confirmNames = new Set(args.includes("--confirm-names") ? flag("--confirm-names").split("|") : []);

const DIR = path.resolve(__dirname, "../data/catalog/institutions");
const input: Record<string, Record<string, Found>> = {};
for (const f of files) {
  for (const [inst, byName] of Object.entries(JSON.parse(readFileSync(f, "utf8")) as typeof input)) {
    input[inst] = { ...(input[inst] ?? {}), ...byName };
  }
}

const baseHost = (u: string) => new URL(u).hostname.replace(/^www\./, "").split(".").slice(-3).join(".");

let added = 0;
let skipped = 0;
for (const [instId, byName] of Object.entries(input)) {
  const file = path.join(DIR, `${instId}.json`);
  const text = readFileSync(file, "utf8");
  const raw = JSON.parse(text) as { website: string; units: { programs: string[] }[]; programDetails?: Record<string, Detail> };
  const official = new Set(raw.units.flatMap((u) => u.programs));
  const site = new URL(raw.website).hostname.replace(/^www\./, "");
  const siteRoot = site.split(".").slice(-3).join(".");
  const details: Record<string, Detail> = { ...(raw.programDetails ?? {}) };

  for (const [name, f] of Object.entries(byName)) {
    if (!official.has(name)) {
      console.warn(`[${instId}] no existe en el catálogo: ${name}`);
      skipped++;
      continue;
    }
    if (!f.durationText && !f.degreeTitle) continue;
    let host = "";
    try {
      host = new URL(f.source).hostname;
    } catch {}
    const ok = host && (host.endsWith(site) || baseHost(f.source).endsWith(siteRoot) || host.endsWith(siteRoot.split(".").slice(-3).join(".")));
    if (!ok) {
      console.warn(`[${instId}] fuente fuera del dominio oficial (${host || f.source}): ${name}`);
      skipped++;
      continue;
    }
    const d = { ...(details[name] ?? {}) };
    let changed = false;
    if (f.durationText && !d.durationText) {
      d.durationText = f.durationText.trim();
      changed = true;
    }
    if (f.degreeTitle && !d.degreeTitle) {
      d.degreeTitle = f.degreeTitle.trim();
      changed = true;
    }
    if (!changed) continue;
    d.detailSource = f.source;
    d.detailRetrievedAt = f.retrievedAt;
    if (confirmInst.has(instId) || confirmNames.has(name)) d.toConfirm = true;
    if (f.note) d.reviewNote = f.note;
    details[name] = d;
    added++;
  }

  // Reemplaza (o agrega) solo el bloque programDetails, una oferta por línea.
  const block =
    `"programDetails": {\n` +
    Object.entries(details)
      .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(",\n") +
    `\n  }`;
  let out: string;
  if (raw.programDetails) {
    const start = text.indexOf('"programDetails"');
    // El bloque es el último del archivo: termina en el cierre previo al "}" final.
    const end = text.lastIndexOf("}", text.lastIndexOf("}") - 1);
    out = text.slice(0, start) + block + text.slice(end + 1);
  } else {
    const end = text.lastIndexOf("}");
    out = text.slice(0, end).replace(/\s*$/, "") + `,\n  ${block}\n}\n`;
  }
  JSON.parse(out); // falla si el resultado no es JSON válido
  writeFileSync(file, out);
}
console.log(`ofertas actualizadas: ${added} · descartadas: ${skipped}`);
