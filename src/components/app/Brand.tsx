import { Link } from "@tanstack/react-router";
import logoAsset from "@/assets/asmar-logo-3d.png.asset.json";

export function ShopLogo({ size = "lg" }: { size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <img
      src={logoAsset.url}
      alt="Asmar Rover & Jaguar Parts"
      width={772}
      height={295}
      className={`mx-auto block w-auto ${big ? "h-20 md:h-28" : "h-14"}`}
    />
  );
}

export function HeroBanner() {
  return (
    <section className="bg-hero no-print">
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-8 md:py-12">
        <Link to="/" search={{ brand: undefined }}><ShopLogo /></Link>
      </div>
    </section>
  );
}
