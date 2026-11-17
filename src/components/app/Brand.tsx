import { Link } from "@tanstack/react-router";

export function ShopLogo({ size = "lg" }: { size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="flex flex-col items-center leading-none text-primary-foreground">
      <span className={`font-display font-bold tracking-[0.25em] ${big ? "text-4xl md:text-6xl" : "text-xl"}`}>ASMAR</span>
      <span className={`mt-1 h-px w-full bg-gold ${big ? "my-2" : "my-1"}`} />
      <span className={`font-display tracking-[0.2em] text-gold ${big ? "text-xs md:text-base" : "text-[9px]"}`}>
        ROVER & JAGUAR PARTS
      </span>
    </div>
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
