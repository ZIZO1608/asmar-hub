import type { ReactNode } from "react";

export const LOGO_SRC = "/brand/asmar-logo.png";
export const LOGO_TRANSPARENT_SRC = "/brand/asmar-logo-transparent.png";

export function ShopLogo({ size = "lg", shine = false }: { size?: "sm" | "nav" | "lg" | "xl"; shine?: boolean }) {
  const h = size === "xl" ? "h-28 md:h-40" : size === "lg" ? "h-20 md:h-28" : size === "nav" ? "h-10 md:h-12" : "h-14";
  return (
    <span className={`inline-block ${shine ? "logo-shine rounded-lg" : ""}`}>
      <img src={LOGO_TRANSPARENT_SRC} alt="asmar — Rover & Jaguar Parts" width={544} height={230} className={`block w-auto object-contain ${h}`} />
    </span>
  );
}

/** Black banner with the logo and the green speed lines from the brand image. */
export function HeroBanner({ children }: { children?: ReactNode }) {
  return (
    <section className="no-print relative border-b-4 border-brand-lime bg-header bg-speed-lines">
      <div className="pointer-events-none absolute inset-0 bg-header-glow" />
      <div className="relative mx-auto flex max-w-6xl flex-col items-center justify-center px-4 pb-14 pt-6">
        <ShopLogo size="lg" shine />
        {children}
      </div>
    </section>
  );
}
