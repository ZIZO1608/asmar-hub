import { Link } from "@tanstack/react-router";
import { Home, Car, FileText, Receipt, BarChart3, History, Settings, LogOut, Undo2, Redo2, ChevronDown, Boxes } from "lucide-react";
import { toast } from "sonner";
import { ShopLogo } from "@/components/app/Brand";
import { useAuth } from "@/lib/auth";
import { useHistory, undo, redo } from "@/lib/history";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const NAV_ITEMS = [
  { to: "/", label: "الرئيسية", icon: Home },
  { to: "/cars", label: "السيارات", icon: Car },
  { to: "/orders", label: "الفواتير", icon: FileText },
  { to: "/stock", label: "المخزون", icon: Boxes },
  { to: "/expenses", label: "المصاريف", icon: Receipt },
  { to: "/reports", label: "التقارير", icon: BarChart3 },
] as const;

const run = (fn: () => Promise<void>) => fn().catch((e: Error) => toast.error(e.message));

export function UndoRedo({ dark = true }: { dark?: boolean }) {
  const h = useHistory();
  const base = `flex h-11 items-center gap-1 rounded-xl px-3 font-extrabold transition disabled:opacity-30 ${dark ? "text-header-fg hover:bg-header-hover" : "border-2 bg-card hover:border-brand-lime"}`;
  return (
    <div className="flex items-center gap-1">
      <button className={base} disabled={!h.canUndo || h.busy} title={h.undoLabel ? `تراجع: ${h.undoLabel}` : "تراجع"} onClick={() => run(undo)}>
        <Undo2 className="h-5 w-5" /><span className="hidden lg:inline">تراجع</span>
      </button>
      <button className={base} disabled={!h.canRedo || h.busy} title={h.redoLabel ? `إعادة: ${h.redoLabel}` : "إعادة"} onClick={() => run(redo)}>
        <Redo2 className="h-5 w-5" /><span className="hidden lg:inline">إعادة</span>
      </button>
    </div>
  );
}

export function Nav() {
  const { user, logout, isOwner } = useAuth();
  return (
    <>
      <nav className="no-print sticky top-0 z-30 border-b-2 border-brand-green bg-header/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5">
          <Link to="/" aria-label="asmar — الرئيسية" className="flex shrink-0 items-center py-1"><ShopLogo size="nav" /></Link>
          <div className="hidden gap-1 md:flex">
            {NAV_ITEMS.map((i) => (
              <Link key={i.to} to={i.to} activeOptions={{ exact: i.to === "/", includeSearch: false }}
                className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-base font-extrabold text-header-muted hover:bg-header-hover hover:text-header-fg data-[status=active]:bg-brand-lime data-[status=active]:text-white">
                <i.icon className="h-5 w-5" />{i.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <UndoRedo />
            <DropdownMenu dir="rtl">
              <DropdownMenuTrigger className="flex h-11 items-center gap-2 rounded-xl border-2 border-brand-green px-3 font-extrabold text-header-fg hover:border-brand-lime">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-lime text-sm text-white">{user?.display_name.slice(0, 1).toUpperCase()}</span>
                <span className="hidden sm:inline">{user?.display_name}</span>
                <ChevronDown className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                <DropdownMenuLabel className="text-base">{user?.display_name} <span className="text-xs opacity-70">({isOwner ? "مالك" : "موظف"})</span></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="text-base"><Link to="/activity"><History className="h-5 w-5" />سجل النشاط</Link></DropdownMenuItem>
                <DropdownMenuItem asChild className="text-base"><Link to="/settings"><Settings className="h-5 w-5" />الإعدادات</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-base text-red-400" onSelect={() => void logout()}><LogOut className="h-5 w-5" />تسجيل خروج</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>
      {/* Phone: big bottom bar */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-2 border-brand-green bg-header pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV_ITEMS.filter((i) => i.to !== "/expenses").map((i) => (
          <Link key={i.to} to={i.to} activeOptions={{ exact: i.to === "/", includeSearch: false }}
            className="flex flex-col items-center gap-0.5 py-2 text-xs font-extrabold text-header-muted data-[status=active]:text-brand-lime">
            <i.icon className="h-6 w-6" />{i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
