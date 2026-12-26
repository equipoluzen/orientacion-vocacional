import type { Metadata } from "next";
import { Onboarding } from "@/features/assessment/onboarding";
import { aiServices } from "@/server/ai/backup";

export const metadata: Metadata = { title: "Empezar" };

export default function Page() {
  return <Onboarding aiServices={aiServices()} />;
}
