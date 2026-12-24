/** Muestra qué informe (sin IA) recibe cada perfil inventado. Uso: npx tsx scripts/personas.ts */
import { PERSONAS, walkAs } from "../src/domain/__tests__/personas";
import { buildReport } from "../src/domain/report/build-report";

for (const p of PERSONAS) {
  const { responses, onboarding } = walkAs(p);
  const r = buildReport(responses, onboarding);
  const ok = r.principal.slice(0, 3).some((c) => p.expect.test(c.name));
  console.log(`${ok ? "OK " : "MAL"} ${p.name} (${responses.length}) · mapa: ${r.map?.near.join(", ")}`);
  for (const c of r.principal) console.log(`      ${c.level.padEnd(12)} ${c.name}`);
  console.log(`      + ${r.discovery.map((c) => c.name).join(" · ")}`);
}
