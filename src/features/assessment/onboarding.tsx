"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FACETS, INTEREST_FACETS, type FacetKey } from "@/domain/methodology/dimensions";

/** Orden en pantalla: cada área al lado de sus parientes, para recorrerlas fácil en el celu. */
const AREA_ORDER: FacetKey[] = [
  "int.tecnologia", "int.datos_ia", "int.videojuegos", "int.ciencias_exactas", "int.ingenieria",
  "int.ciencias_naturales", "int.salud", "int.deporte", "int.arte_diseno", "int.musica", "int.comunicacion",
  "int.negocios", "int.turismo_gastronomia", "int.sociales", "int.leyes_politica", "int.humanidades",
  "int.idiomas", "int.educacion",
];
/** Cuántas áreas se pueden marcar (3 o 4 resultaba poco al probarlo, 16/12/2026). */
const MAX_AREAS = 5;
const AREAS = [...AREA_ORDER.filter((k) => INTEREST_FACETS.includes(k)), ...INTEREST_FACETS.filter((k) => !AREA_ORDER.includes(k))];
import type { Onboarding as OnboardingData } from "@/domain/methodology/types";
import { ChoiceChip, FlowShell } from "./flow-shell";
import { saveSession } from "./session";
import { STATIC_MODE } from "./engine-client";
import { isMinor, PILOT_CONSENT } from "@/domain/consent";
import { useMe } from "@/features/account/use-me";
import { newRunId, track } from "@/features/pilot/track";
import { ThemeChoices } from "@/features/theme/theme-picker";

const EDADES = [["15", "15"], ["16", "16"], ["17", "17"], ["18", "18"], ["otra", "Otra edad"]] as const;
const ANIOS = [["3", "3.º"], ["4", "4.º"], ["5", "5.º"], ["6", "6.º"], ["egresado", "Ya terminé"], ["otro", "Otro"]] as const;
const ZONAS = [["caba", "CABA"], ["gba_norte", "GBA Norte"], ["gba_oeste", "GBA Oeste"], ["gba_sur", "GBA Sur"], ["otra", "Otra zona"]] as const;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [edad, setEdad] = useState<OnboardingData["edad"]>();
  const [anio, setAnio] = useState<OnboardingData["anio"]>();
  const [zona, setZona] = useState<OnboardingData["zona"]>();
  const [areas, setAreas] = useState<FacetKey[]>([]);
  const [aceptaIA, setAceptaIA] = useState(true);
  const [entiende, setEntiende] = useState(false);
  const [adultoSabe, setAdultoSabe] = useState(false);
  const [me] = useMe();
  const inPilot = Boolean(me?.pilot?.cohort);
  const needsGuardian = inPilot && Boolean(edad && isMinor(edad));

  const toggleArea = (k: FacetKey) =>
    setAreas((a) => (a.includes(k) ? a.filter((x) => x !== k) : a.length < MAX_AREAS ? [...a, k] : a));

  const canNext = [Boolean(edad && anio), Boolean(zona), true, entiende && (!needsGuardian || adultoSabe)][step];

  function start() {
    const ia = STATIC_MODE ? false : aceptaIA;
    saveSession({
      onboarding: { edad: edad!, anio: anio!, zona: zona!, areasConocidas: areas, aceptaIA: ia },
      responses: [],
      runId: newRunId(),
      startedAt: Date.now(),
      pilot: inPilot,
    });
    track("start", { meta: { ai: ia, age: edad! } });
    router.push("/explorar/test");
  }

  return (
    <FlowShell intensity={0.2 + step * 0.06}>
      <div className="mb-8 flex gap-1.5" aria-label={`Paso ${step + 1} de 4`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-mint" : "bg-white/15"}`} />
        ))}
      </div>

      <div key={step} className="rise flex flex-1 flex-col">
        {step === 0 && (
          <>
            <h1 className="display text-[34px] sm:text-[46px]">Primero, un poco de contexto.</h1>
            <p className="mt-3 text-[16px] text-[var(--text-muted)]">No te pedimos nombre, mail ni documento.</p>
            <fieldset className="mt-9">
              <legend className="text-[15px] font-semibold">¿Cuántos años tenés?</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {EDADES.map(([v, l]) => (
                  <ChoiceChip key={v} selected={edad === v} onClick={() => setEdad(v)} mark={false} className="min-w-16 text-center">{l}</ChoiceChip>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-8">
              <legend className="text-[15px] font-semibold">¿En qué año del secundario estás?</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {ANIOS.map(([v, l]) => (
                  <ChoiceChip key={v} selected={anio === v} onClick={() => setAnio(v)} mark={false} className="min-w-16 text-center">{l}</ChoiceChip>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-8">
              <legend className="text-[15px] font-semibold">¿Con qué colores querés explorar?</legend>
              <p className="mt-1 text-[14px] text-[var(--text-muted)]">Elegí el que más te guste. Lo podés cambiar cuando quieras desde arriba.</p>
              <ThemeChoices className="mt-3 max-w-md" />
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="display text-[34px] sm:text-[46px]">¿Por dónde vivís?</h1>
            <p className="mt-3 max-w-[46ch] text-[16px] text-[var(--text-muted)]">
              Solo la zona. Sirve para mostrarte opciones cercanas, nunca para descartar otras.
            </p>
            <div className="mt-9 grid gap-2 sm:grid-cols-2">
              {ZONAS.map(([v, l]) => (
                <ChoiceChip key={v} selected={zona === v} onClick={() => setZona(v)}>{l}</ChoiceChip>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="display text-[34px] sm:text-[46px]">¿Ya tenés algo en mente?</h1>
            <p className="mt-3 max-w-[48ch] text-[16px] text-[var(--text-muted)]">
              Marcá hasta {MAX_AREAS} áreas que hoy te llamen la atención. Si no tenés ninguna, está perfecto: para eso estamos.
            </p>
            <div className="mt-9 flex flex-wrap gap-2">
              {AREAS.map((k) => (
                <ChoiceChip key={k} selected={areas.includes(k)} onClick={() => toggleArea(k)}>
                  {cap(FACETS[k].label)}
                </ChoiceChip>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="display text-[34px] sm:text-[46px]">Antes de empezar.</h1>
            <ul className="mt-7 grid gap-3 text-[15.5px] leading-relaxed text-[var(--text-muted)]">
              <li>Tus respuestas quedan en este navegador y se borran al cerrar la pestaña. No guardamos nada en nuestros servidores.</li>
              <li>No hay respuestas correctas. Podés saltear cualquier pregunta.</li>
              <li>Si tenés menos de 18, te recomendamos contarle a un adulto de confianza que lo vas a hacer.</li>
            </ul>

            {STATIC_MODE ? (
              <p className="glass mt-7 rounded-[var(--radius-panel)] p-5 text-[14px] leading-relaxed text-[var(--text-muted)]">
                Esta es una versión de demostración: funciona sin IA y todo se calcula en tu navegador. Nada sale de tu
                dispositivo.
              </p>
            ) : (
            <label className="glass mt-7 flex cursor-pointer gap-4 rounded-[var(--radius-panel)] p-5">
                <input type="checkbox" checked={aceptaIA} onChange={(e) => setAceptaIA(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-sky)]" />
                <span>
                  <span className="block text-[15.5px] font-semibold">Usar IA para analizar mis respuestas</span>
                  <span className="mt-1 block text-[14px] leading-relaxed text-[var(--text-muted)]">
                    La IA adapta las preguntas a lo que vas contando y arma tus recomendaciones eligiendo solo entre carreras
                    reales. Tus respuestas se envían a un servicio de IA (Groq) sin tu edad, tu zona ni nada que te identifique, solo para este
                    análisis y nunca para publicidad. Si no lo activás, el test funciona igual con reglas fijas.
                  </span>
                </span>
              </label>
            )}

            {inPilot && (
              <div className="mt-3 rounded-[var(--radius-panel)] border border-sky/30 bg-sky/[0.06] p-5">
                <p className="text-[15.5px] font-semibold">{PILOT_CONSENT.title}</p>
                <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed text-[var(--text-muted)]">
                  {PILOT_CONSENT.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
                {needsGuardian && (
                  <label className="mt-4 flex cursor-pointer gap-4">
                    <input type="checkbox" checked={adultoSabe} onChange={(e) => setAdultoSabe(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-sky)]" />
                    <span className="text-[15px] leading-relaxed">{PILOT_CONSENT.guardian}</span>
                  </label>
                )}
              </div>
            )}

            <label className="mt-3 flex cursor-pointer gap-4 rounded-[var(--radius-panel)] border border-white/12 p-5">
              <input type="checkbox" checked={entiende} onChange={(e) => setEntiende(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-sky)]" />
              <span className="text-[15px] leading-relaxed">
                Entiendo que es una herramienta para explorar, no un diagnóstico psicológico ni una decisión.{" "}
                <Link href="/privacidad" target="_blank" className="underline decoration-white/30 underline-offset-4">
                  Cómo cuidamos tus datos
                </Link>
              </span>
            </label>
          </>
        )}
      </div>

      <nav className="mt-10 flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(step - 1)}>Volver</Button>
        ) : <span />}
        {step < 3 ? (
          <Button variant="liquid" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === 2 && areas.length === 0 ? "Todavía no, sigamos" : "Seguir"}
          </Button>
        ) : (
          <Button variant="liquid" disabled={!canNext} onClick={start}>Empezar a explorar</Button>
        )}
      </nav>
    </FlowShell>
  );
}
