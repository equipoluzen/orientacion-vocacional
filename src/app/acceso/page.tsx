import type { Metadata } from "next";
import { Suspense } from "react";
import { AccessGate } from "@/features/pilot/access-gate";

export const metadata: Metadata = { title: "Acceso al piloto" };

export default function Page() {
  return (
    <Suspense>
      <AccessGate />
    </Suspense>
  );
}
