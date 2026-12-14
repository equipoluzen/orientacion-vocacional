import type { Metadata } from "next";
import { PilotDashboard } from "@/features/pilot/dashboard";

export const metadata: Metadata = { title: "Métricas del piloto" };

export default function Page() {
  return <PilotDashboard />;
}
