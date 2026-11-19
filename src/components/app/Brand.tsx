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

export function LandRoverBadge() {
  return (
    <div className="flex h-12 w-24 items-center justify-center rounded-[50%] border-2 border-gold bg-primary md:h-16 md:w-32">
      <span className="font-display text-[10px] font-bold tracking-widest text-primary-foreground md:text-sm">LAND ROVER</span>
    </div>
  );
}

export function JaguarBadge() {
  return (
    <div className="flex h-12 w-24 items-center justify-center rounded-full border-2 border-gold bg-card md:h-16 md:w-32">
      <span className="font-display text-xs font-bold italic tracking-[0.2em] text-primary md:text-base">JAGUAR</span>
    </div>
  );
}

export function HeroBanner() {
  return (
    <section className="bg-hero no-print">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-8 md:py-12">
        <Link to="/" search={{ brand: "Land Rover" }} className="transition hover:scale-105" aria-label="فلترة Land Rover">
          <LandRoverBadge />
        </Link>
        <Link to="/" search={{ brand: undefined }}><ShopLogo /></Link>
        <Link to="/" search={{ brand: "Jaguar" }} className="transition hover:scale-105" aria-label="فلترة Jaguar">
          <JaguarBadge />
        </Link>
      </div>
    </section>
  );
}
