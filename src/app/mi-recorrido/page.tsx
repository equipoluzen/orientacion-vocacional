import type { Metadata } from "next";
import { MyJourney } from "@/features/account/my-journey";

export const metadata: Metadata = { title: "Mi recorrido" };

export default function Page() {
  return <MyJourney />;
}
