"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import type { Report } from "@/domain/report/types";
import { isSensitive } from "@/domain/wellbeing";
import { CarePanel } from "@/features/assessment/care-panel";
import { Fresh } from "@/features/assessment/fresh";
import { clearSession, loadSession, patchSession } from "@/features/assessment/session";
import { requestReport, STATIC_MODE } from "@/features/assessment/engine-client";
import { useFavorites } from "@/features/account/favorites";
import { SavePanel } from "@/features/account/save-panel";
import { useMe } from "@/features/account/use-me";
import { PilotSurvey } from "@/features/pilot/survey";
import { track } from "@/features/pilot/track";
import { ReportDocument } from "./report-document";

const STAGES = [
  "Leyendo tus respuestas",
  "Buscando patrones y combinaciones",
  "Cruzándolos con carreras reales",
  "Escribiendo tu informe",
];

/**
 * Un solo pedido de informe por recorrido aunque el efecto corra dos veces
 * (modo estricto de React en desarrollo, remontajes): cuesta tres llamadas a la IA.
 */
let inflight: { runKey: string; promise: Promise<Report> } | null = null;

function reportOnce(s: Parameters<typeof requestReport>[0] & { runId?: string; startedAt?: number }) {
  const runKey = s.runId ?? String(s.startedAt ?? "");
  if (!inflight || inflight.runKey !== runKey) {
    const promise = requestReport(s).then((data) => {
      // Si mientras tanto arrancó otra persona en esta pestaña, el informe no es suyo.
      const now = loadSession();
      if ((now?.runId ?? String(now?.startedAt ?? "")) === runKey) patchSession({ report: data });
      track("report", { meta: { mode: data.engine.mode } });
      return data;
    });
    promise.catch(() => {
      track("report_error");
      if (inflight?.promise === promise) inflight = null; // permite reintentar
    });
    inflight = { runKey, promise };
  }
  return inflight.promise;
}

/** Informe recién generado (visitante o con cuenta). */
export function ReportView() {
  return <Fresh><SessionReport /></Fresh>;
}

function SessionReport() {
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [stage, setStage] = useState(0);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState(false);
  const [care, setCare] = useState(false);
  const [me] = useMe();
  const favorites = useFavorites(me);

  useEffect(() => {
    const s = loadSession();
    if (!s?.finished) {
      router.replace(s ? "/explorar/test" : "/explorar");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dato leído de sessionStorage al montar
    setCare(s.responses.some(isSensitive));
    // Ya generado en esta pestaña (recarga, vuelta del login): no se vuelve a llamar a la IA.
    if (s.report) {
      setReport(s.report);
      return;
    }
    const tick = setInterval(() => setStage((x) => Math.min(x + 1, STAGES.length - 1)), 2600);
    const slowTimer = setTimeout(() => setSlow(true), 15_000);
    const minDelay = new Promise((r) => setTimeout(r, 2400));
    let alive = true;
    reportOnce(s)
      .then(async (data: Report) => {
        await minDelay;
        if (alive) setReport(data);
      })
      .catch(() => alive && setError(true))
      .finally(() => clearInterval(tick));
    return () => {
      alive = false;
      clearInterval(tick);
      clearTimeout(slowTimer);
    };
  }, [router]);

  if (!report) {
    return (
      <main className="relative grid min-h-[100svh] place-items-center px-5 text-center">
        <Horizon intensity={0.55 + stage * 0.12} />
        <div className="relative z-10">
          {error ? (
            <>
              <p className="text-[17px]">No pudimos armar tu informe. Tus respuestas siguen guardadas en esta pestaña.</p>
              <Button variant="liquid" className="mt-6" onClick={() => location.reload()}>Reintentar</Button>
            </>
          ) : (
            <div aria-live="polite">
              <p key={stage} className="rise voice text-[32px] sm:text-[44px]">{STAGES[stage]}…</p>
              {slow && (
                <p className="rise mx-auto mt-6 max-w-[34ch] text-[17px]">
                  La IA está tardando más de lo normal. Puede tardar hasta tres minutos: dejá esta pantalla abierta.
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <ReportDocument
      journeyLink={Boolean(me?.accounts)}
      report={report}
      favorites={STATIC_MODE ? undefined : favorites}
      footer={
        <>
          {care && <CarePanel className="mb-12" />}
          {!STATIC_MODE && <SavePanel me={me} report={report} onSaved={favorites.syncSessionToAccount} />}
          {!STATIC_MODE && <PilotSurvey />}
          <nav className="no-print mt-16 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <Button variant="liquid" onClick={() => window.print()}>Descargar PDF</Button>
            <Button
              variant="glass"
              onClick={() => {
                clearSession();
                router.push("/explorar");
              }}
            >
              Volver a explorar
            </Button>
          </nav>
        </>
      }
    />
  );
}
