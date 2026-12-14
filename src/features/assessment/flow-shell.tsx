import Link from "next/link";
import type { ReactNode } from "react";
import { Horizon } from "@/components/ui/horizon";
import { Wordmark } from "@/components/ui/wordmark";
import { ThemePicker } from "@/features/theme/theme-picker";

export function FlowShell({
  intensity = 0.35,
  children,
  aside,
}: {
  intensity?: number;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <main className="relative flex min-h-[100svh] flex-col">
      <div className="fixed inset-0">
        <Horizon intensity={intensity} />
      </div>
      <header className="no-print relative z-10 mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-5 sm:pt-7">
        <Wordmark />
        <div className="flex items-center gap-4">
          <ThemePicker />
          {aside ?? (
            <Link href="/" className="text-[14px] text-[var(--text-muted)] hover:text-frost">
              Salir
            </Link>
          )}
        </div>
      </header>
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-10 pt-8 sm:pt-14">
        {children}
      </div>
    </main>
  );
}

export function ChoiceChip({
  selected,
  onClick,
  children,
  className = "",
  mark = true,
}: {
  mark?: boolean;
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`group flex items-center ${mark ? "justify-between" : "justify-center"} gap-4 rounded-[var(--radius-control)] border px-4 py-3 text-left text-[15px] leading-snug duration-300 active:scale-[0.985] active:duration-100 ${
        selected
          ? "pop border-mint/70 bg-mint/20 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_8px_30px_-14px_var(--glow-mint)]"
          : "border-white/14 bg-white/[0.05] text-frost/90 hover:-translate-y-px hover:border-white/25 hover:bg-white/[0.09]"
      } ${className}`}
    >
      <span>{children}</span>
      {mark && <span
        aria-hidden
        className={`grid size-5 shrink-0 place-items-center rounded-full border duration-300 ${
          selected ? "border-mint bg-mint/90" : "border-white/25 group-hover:border-white/45"
        }`}
      >
        <span className={`size-1.5 rounded-full bg-ink transition-transform duration-300 ${selected ? "scale-100" : "scale-0"}`} />
      </span>}
    </button>
  );
}
