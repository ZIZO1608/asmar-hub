import { Link } from "@tanstack/react-router";
import { Car, Receipt, BarChart3 } from "lucide-react";
import wordmarkAsset from "@/assets/asmar-wordmark-3d.png.asset.json";

const items = [
  { to: "/", label: "الكتالوج", icon: Car },
  { to: "/expenses", label: "المصاريف", icon: Receipt },
  { to: "/reports", label: "التقارير", icon: BarChart3 },
] as const;

export function Nav() {
  return (
    <nav className="no-print sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
        <Link to="/" search={{ brand: undefined }} aria-label="Asmar Rover & Jaguar Parts" className="rounded-md bg-primary px-3 py-1.5">
          <img src={wordmarkAsset.url} alt="Asmar" width={739} height={133} className="h-6 w-auto" />
        </Link>
        <div className="flex gap-1">
          {items.map((i) => (
            <Link key={i.to} to={i.to} activeOptions={{ exact: i.to === "/", includeSearch: false }}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary data-[status=active]:bg-primary data-[status=active]:text-primary-foreground">
              <i.icon className="h-4 w-4" />{i.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
