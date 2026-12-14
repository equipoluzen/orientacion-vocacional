import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/features/theme/themes";

// "PROJECT" es un nombre provisorio. No definir marca hasta tener el nombre real.
export const metadata: Metadata = {
  title: { default: "PROJECT · Exploración vocacional", template: "%s · PROJECT" },
  description:
    "Una exploración vocacional que se adapta a vos y te explica por qué te muestra cada carrera.",
  robots: { index: false }, // MVP privado hasta la validación con estudiantes
};

export const viewport: Viewport = {
  themeColor: "#1C1733", // Atardecer, la paleta por defecto; el selector la actualiza
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de abajo pone data-theme antes de que React hidrate.
    <html lang="es-AR" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
