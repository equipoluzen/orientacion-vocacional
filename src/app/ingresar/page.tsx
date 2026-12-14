import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@/features/account/sign-in";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
