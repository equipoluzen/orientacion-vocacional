import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import { ThemePicker } from "@/features/theme/theme-picker";

export const metadata = { title: "No encontramos esta página" };

export default function NotFound() {
  return (
    <main className="relative flex min-h-[100svh] flex-col overflow-hidden px-5 pt-6 sm:px-8">
      <Horizon intensity={0.45} />
      <header className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between">
        <Wordmark />
        <ThemePicker className="ml-auto mr-5" />
        <Link href="/privacidad" className="text-[14px] text-[var(--text-muted)] hover:text-frost">Tus datos</Link>
      </header>
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center pb-24">
        <p className="text-[14px] text-[var(--text-muted)]">Error 404</p>
        <h1 className="display mt-2 text-[38px] sm:text-[56px]">Esta página no existe.</h1>
        <p className="voice mt-4 max-w-[30ch] text-[24px] leading-snug text-[var(--text-muted)]">
          Capaz el link está mal escrito, o la página se movió.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <LinkButton href="/" variant="liquid">Ir al inicio</LinkButton>
          <LinkButton href="/explorar" variant="glass">Empezar a explorar</LinkButton>
        </div>
      </div>
    </main>
  );
}
