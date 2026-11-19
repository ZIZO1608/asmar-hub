import { Link } from "@tanstack/react-router";

export function AsmarLogo({ variant = "dark", className = "" }: { variant?: "light" | "dark"; className?: string }) {
  const v = variant === "dark" ? "dark" : "light";
  return (
    <svg viewBox="0 0 320 120" role="img" aria-label="Asmar Rover & Jaguar Parts" className={className} style={{ direction: "ltr" }}>
      <path d="M58 40 C90 22 120 14 165 14 C205 14 235 24 262 40" fill="none" stroke={`var(--logo-${v}-main)`} strokeWidth="3" strokeLinecap="round" />
      <path d="M92 32 C120 22 200 20 236 34" fill="none" stroke={`var(--logo-${v}-accent)`} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
      <text x="160" y="82" textAnchor="middle" fontFamily="Tajawal, system-ui, sans-serif" fontSize="56" fontWeight="800" fontStyle="italic" letterSpacing="-1">
        <tspan fill={`var(--logo-${v}-accent)`}>a</tspan><tspan fill={`var(--logo-${v}-main)`}>smar</tspan>
      </text>
      <line x1="30" y1="104" x2="70" y2="104" stroke={`var(--logo-${v}-sub)`} strokeWidth="1" />
      <line x1="250" y1="104" x2="290" y2="104" stroke={`var(--logo-${v}-sub)`} strokeWidth="1" />
      <text x="160" y="108" textAnchor="middle" fontFamily="Tajawal, system-ui, sans-serif" fontSize="12" fontWeight="700" letterSpacing="3.5" fill={`var(--logo-${v}-sub)`}>ROVER &amp; JAGUAR PARTS</text>
    </svg>
  );
}

export function ShopLogo({ size = "lg" }: { size?: "sm" | "lg" }) {
  return <AsmarLogo variant="dark" className={`mx-auto block w-auto ${size === "lg" ? "h-24 md:h-28" : "h-16"}`} />;
}

export function HeroBanner() {
  return (
    <section className="bg-hero bg-mesh no-print">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 pb-14 pt-6 md:min-h-[210px]">
        <Link to="/" search={{ brand: undefined }}><ShopLogo /></Link>
        <p className="mt-1 text-center text-sm text-primary-foreground/80">إدارة كتالوج ومخزون قطع غيار لاند روفر وجاغوار</p>
      </div>
    </section>
  );
}
