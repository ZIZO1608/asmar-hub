import { Link } from "@tanstack/react-router";
import { Car, Receipt, BarChart3 } from "lucide-react";
import { ShopLogo } from "@/components/app/Brand";

const items = [
  { to: "/", label: "الكتالوج", icon: Car },
  { to: "/expenses", label: "المصاريف", icon: Receipt },
  { to: "/reports", label: "التقارير", icon: BarChart3 },
] as const;

export function Nav() {
  return (
    <nav className="no-print sticky top-0 z-30 border-b border-header-border bg-header">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
        <Link to="/" aria-label="Asmar Rover & Jaguar Parts" className="flex items-center py-1">
          <ShopLogo size="nav" />
        </Link>
        <div className="flex gap-1">
          {items.map((i) => (
            <Link key={i.to} to={i.to} activeOptions={{ exact: i.to === "/", includeSearch: false }}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-header-muted hover:bg-header-hover hover:text-header-fg data-[status=active]:bg-brand-green data-[status=active]:text-header-fg">
              <i.icon className="h-4 w-4" />{i.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
