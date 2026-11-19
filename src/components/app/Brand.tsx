import { Link } from "@tanstack/react-router";
import logoAsset from "@/assets/asmar-official-logo.png.asset.json";

export function ShopLogo({ size = "lg" }: { size?: "sm" | "nav" | "lg" }) {
  const h = size === "lg" ? "h-24 md:h-32" : size === "nav" ? "h-11" : "h-16";
  return (
    <img src={logoAsset.url} alt="asmar — Rover & Jaguar Parts" width={772} height={295}
      className={`mx-auto block w-auto object-contain ${h}`} />
  );
}

export function HeroBanner() {
  return (
    <section className="bg-header bg-header-glow no-print border-b-2 border-brand-green">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 pb-12 pt-6 md:min-h-[220px]">
        <Link to="/" search={{ brand: undefined }}><ShopLogo /></Link>
        <p className="mt-2 text-center text-sm text-header-muted">إدارة كتالوج ومخزون قطع غيار لاند روفر وجاغوار</p>
      </div>
    </section>
  );
}
