import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { Nav } from "@/components/app/Nav";
import { LoginScreen } from "@/components/app/LoginScreen";
import { CartBar } from "@/components/app/Cart";
import { ShopLogo } from "@/components/app/Brand";
import { AuthProvider, useAuth } from "@/lib/auth";
import { bindQueryClient, undo, redo } from "@/lib/history";
import { registerServiceWorker } from "@/lib/pwa";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#000000" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black" },
      { name: "apple-mobile-web-app-title", content: "asmar" },
      { title: "Asmar Rover & Jaguar Parts" },
      { name: "description", content: "نظام إدارة محل ومستودع قطع رانج روفر وجاغوار" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Tajawal:wght@400;500;700;800;900&display=swap" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/brand/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => { bindQueryClient(queryClient); registerServiceWorker(); }, [queryClient]);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = pathname.startsWith("/i/");

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {isPublic ? <Outlet /> : <AuthProvider><Gate /></AuthProvider>}
      <Toaster position="top-center" richColors toastOptions={{ className: "text-base font-bold" }} />
    </QueryClientProvider>
  );
}

function Gate() {
  const auth = useAuth();
  useEffect(() => {
    if (auth.status !== "signed-in") return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undo().catch((x: Error) => toast.error(x.message)); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redo().catch((x: Error) => toast.error(x.message)); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [auth.status]);

  if (auth.status === "loading") {
    return <div className="grid min-h-dvh place-items-center bg-header"><div className="animate-pulse"><ShopLogo size="lg" shine /></div></div>;
  }
  if (auth.status === "error") {
    return (
      <div className="grid min-h-dvh place-items-center bg-header px-4 text-header-fg">
        <div className="w-full max-w-lg rounded-3xl border-2 border-destructive bg-black/60 p-6 text-center">
          <div className="mb-4 flex justify-center"><ShopLogo size="sm" /></div>
          <h1 className="mb-2 text-2xl font-black">ما قدرنا نوصل لقاعدة البيانات</h1>
          <p className="mb-4 font-bold text-header-muted">Can't reach the database. Check VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY (build variables) and redeploy.</p>
          <code dir="ltr" className="mb-4 block break-words rounded-xl bg-black p-3 text-left text-sm text-red-300">{auth.message}</code>
          <button onClick={auth.retry} className="h-12 rounded-xl bg-brand-lime px-6 font-black text-white">إعادة المحاولة</button>
        </div>
      </div>
    );
  }
  if (auth.status === "signed-out") return <LoginScreen needsSetup={auth.needsSetup} />;
  return (
    <div className="min-h-dvh pb-24 md:pb-6">
      <Nav />
      <Outlet />
      <CartBar />
    </div>
  );
}
