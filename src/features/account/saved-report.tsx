"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import type { Report } from "@/domain/report/types";
import { fmtDate, ReportDocument } from "@/features/report/report-document";
import { useFavorites } from "./favorites";
import { api, useMe } from "./use-me";

/** Un informe guardado, tal como se vio el día que se generó. */
export function SavedReport() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const [me] = useMe();
  const favorites = useFavorites(me);
  const [data, setData] = useState<{ finishedAt: string; report: Report } | null>(null);
  const [status, setStatus] = useState<"loading" | "missing" | "auth">("loading");

  useEffect(() => {
    if (!me) return;
    if (!me.user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- depende de la sesión recién cargada
      setStatus("auth");
      return;
    }
    api<{ finishedAt: string; report: Report }>(`/api/me/assessments/${encodeURIComponent(id)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setStatus(r.status === 401 ? "auth" : "missing");
    });
  }, [me, id]);

  if (!data) {
    return (
      <main className="relative grid min-h-[100svh] place-items-center px-5 text-center">
        <Horizon intensity={0.6} />
        <div className="relative z-10">
          {status === "loading" && <p className="voice text-[30px]">Abriendo tu informe…</p>}
          {status === "missing" && (
            <>
              <p className="text-[17px]">No encontramos ese informe. Puede que lo hayas borrado.</p>
              <Link href="/mi-recorrido" className="mt-6 inline-block text-sky underline underline-offset-4">Volver a Mi recorrido</Link>
            </>
          )}
          {status === "auth" && (
            <>
              <p className="text-[17px]">Entrá a tu cuenta para ver tus informes.</p>
              <Link href={`/ingresar?next=${encodeURIComponent(`/mi-recorrido/informe?id=${id}`)}`} className="mt-6 inline-block text-sky underline underline-offset-4">Entrar</Link>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <ReportDocument
      journeyLink
      report={data.report}
      eyebrow={`Informe guardado · ${fmtDate(data.finishedAt)}`}
      favorites={favorites}
      footer={
        <nav className="no-print mt-16 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <Button variant="liquid" onClick={() => window.print()}>Descargar PDF</Button>
          <Button variant="glass" onClick={() => router.push("/mi-recorrido")}>Volver a Mi recorrido</Button>
        </nav>
      }
    />
  );
}
