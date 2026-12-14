import type { Metadata } from "next";
import { Suspense } from "react";
import { SavedReport } from "@/features/account/saved-report";

export const metadata: Metadata = { title: "Informe guardado" };

export default function Page() {
  return (
    <Suspense>
      <SavedReport />
    </Suspense>
  );
}
