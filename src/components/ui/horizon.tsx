/**
 * Horizonte luminoso: el elemento firma del sistema visual.
 * En la landing es atmósfera; durante el test, `intensity` (0..1) refleja
 * cuánto conocemos a la persona: el horizonte se ilumina a medida que explora.
 *
 * Es una composición CSS (sin fotos). Cuando haya fotografía cinematográfica
 * propia, se coloca como capa `photo` debajo del brillo (ver docs/DESIGN.md).
 */
type Props = { intensity?: number; photo?: string; className?: string };

export function Horizon({ intensity = 0.6, photo, className = "" }: Props) {
  const i = Math.max(0, Math.min(1, intensity));
  return (
    <div aria-hidden className={`grain pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {/* cielo: los colores salen del tema elegido (globals.css), nunca negro */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, var(--hz-sky))",
        }}
      />
      {photo && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-70 mix-blend-luminosity"
          style={{ backgroundImage: `url(${photo})` }}
        />
      )}
      {/* luz del horizonte */}
      <div
        className="absolute left-1/2 top-[73%] h-[50%] w-[150%] rounded-[50%] transition-all duration-[1600ms]"
        style={{
          background:
            "radial-gradient(closest-side, var(--hz-glow))",
          opacity: 0.2 + i * 0.8,
          transform: `translate(-50%, -50%) scale(${0.7 + i * 0.4})`,
          filter: "blur(14px)",
        }}
      />
      {/* bruma */}
      <div
        className="absolute left-[-10%] top-[60%] h-[26%] w-[120%] opacity-50"
        style={{
          background:
            "radial-gradient(40% 60% at 30% 50%, color-mix(in srgb, var(--color-sky) 30%, transparent), transparent), radial-gradient(35% 50% at 72% 45%, color-mix(in srgb, var(--color-mint) 28%, transparent), transparent)",
          filter: "blur(30px)",
          animation: "drift 18s ease-in-out infinite alternate",
          // Capa propia en la GPU: el desenfoque se dibuja una vez y solo se desplaza.
          willChange: "transform",
        }}
      />
      {/* tierra: silueta suave en petróleo profundo */}
      <svg className="absolute bottom-0 left-0 h-[36%] w-full" viewBox="0 0 1440 400" preserveAspectRatio="none">
        <defs>
          <linearGradient id="hz-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--hz-ground)" }} />
            <stop offset="1" style={{ stopColor: "var(--color-graphite)" }} />
          </linearGradient>
        </defs>
        <path
          d="M0 170 C 180 120 300 150 460 135 S 760 95 920 128 S 1200 160 1440 118 L1440 400 L0 400 Z"
          fill="url(#hz-ground)"
        />
        <path
          d="M0 240 C 220 200 420 230 640 212 S 1040 190 1440 226 L1440 400 L0 400 Z"
          style={{ fill: "var(--color-graphite)" }}
          opacity="0.9"
        />
      </svg>
      {/* brillo rasante sobre la línea */}
      <div
        className="absolute left-1/2 top-[74.5%] hidden h-px w-[70%] sm:block -translate-x-1/2 transition-opacity duration-[1600ms]"
        style={{
          background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-frost) 90%, transparent), transparent)",
          opacity: 0.2 + i * 0.6,
          boxShadow: "0 0 24px 4px color-mix(in srgb, var(--color-mint) 60%, transparent)",
        }}
      />
    </div>
  );
}
