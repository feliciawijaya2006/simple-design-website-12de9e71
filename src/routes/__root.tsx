import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentRole } from "@/lib/catering.functions";
import { Button } from "@/components/ui/button";
import { LogOut, ShieldCheck } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ADMIN_WA, AREAS } from "../lib/catering";

function SiteHeader({ user, admin, onSignOut, signingOut }: { user: User | null; admin: boolean; onSignOut: () => Promise<void>; signingOut: boolean }) {
  const links = admin ? [
    { to: "/admin", label: "Dashboard Admin" },
    { to: "/menu", label: "Lihat Menu" },
  ] as const : [
    { to: "/menu", label: "Menu" },
    { to: "/pesan", label: "Pesan" },
    ...(user ? [{ to: "/portal", label: "Portal Saya" } as const] : []),
  ] as const;
  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <Link to={admin ? "/admin" : "/"} className="flex shrink-0 items-center gap-2 font-display text-xl font-bold text-primary sm:text-2xl">
            <span>RantangKu</span>{admin && <ShieldCheck className="size-5" aria-label="Admin" />}
          </Link>
          {user ? <Button variant="outline" disabled={signingOut} onClick={onSignOut} className="shrink-0"><LogOut />{signingOut ? "Keluar…" : "Keluar"}</Button> : <Button asChild className="shrink-0"><Link to="/auth" search={{}}>Masuk</Link></Button>}
        </div>
        <nav aria-label={admin ? "Navigasi admin" : "Navigasi pelanggan"} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 md:mx-0 md:gap-2 md:pb-3">
          {links.map((l) => (
            <Button key={l.to} asChild variant="ghost" className="min-h-11 shrink-0 px-3">
              <Link to={l.to} activeProps={{ className: "bg-primary-soft text-accent-foreground" }}>{l.label}</Link>
            </Button>
          ))}
        </nav>
      </div>
    </header>
  );
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Halaman tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="btn-primary"
          >
            Kembali ke beranda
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
          Halaman ini belum dapat dibuka. Coba muat ulang atau kembali ke beranda.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-primary"
          >
            Coba lagi
          </button>
          <a
            href="/"
            className="btn-outline"
          >
            Kembali ke beranda
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "RantangKu — Katering Rantangan Harian" },
      { name: "description", content: "Pesan katering rantangan harian & langganan dengan mudah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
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
  const router = useRouter();
  const navigate = useNavigate();
  const fetchRole = useServerFn(getCurrentRole);
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let alive = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setUser(session?.user ?? null);
      if (event === "SIGNED_OUT") setAdmin(false);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    void supabase.auth.getUser().then(({ data }) => { if (alive) setUser(data.user); }).catch(() => undefined);
    return () => { alive = false; subscription.unsubscribe(); };
  }, [router, queryClient]);

  useEffect(() => {
    let alive = true;
    setAdmin(false);
    if (user) void fetchRole().then((role) => { if (alive) setAdmin(role === "admin"); }).catch(() => undefined);
    return () => { alive = false; };
  }, [user?.id, fetchRole]);

  async function signOut() {
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null); setAdmin(false);
      await navigate({ to: "/auth", search: {}, replace: true });
    } finally { setSigningOut(false); }
  }

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <SiteHeader user={user} admin={admin} onSignOut={signOut} signingOut={signingOut} />
      <main id="main-content" className="min-h-[70vh]"><Outlet /></main>
      <footer className="mt-20 border-t bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="font-display text-2xl font-bold text-primary">RantangKu</p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Katering rantangan rumahan untuk pekerja dan keluarga di Jakarta. Menu berganti Senin–Jumat, transparan kalori & alergen, serta jadwal libur atau kuota fleksibel langsung dari akun Anda.</p>
          </div>
          <div>
            <p className="text-sm font-semibold">Layanan</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link to="/" className="hover:text-primary">Beranda</Link></li>
              <li><Link to="/menu" className="hover:text-primary">Menu Mingguan</Link></li>
              <li><Link to="/pesan" className="hover:text-primary">Pesan Langganan</Link></li>
              <li><Link to="/portal" className="hover:text-primary">Portal Pelanggan</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Pengantaran Jakarta</p>
            <p className="mt-3 text-sm text-muted-foreground">{AREAS.join(" · ")}</p>
            <p className="mt-2 text-xs text-muted-foreground">Senin–Jumat · 10.30–12.00 WIB</p>
            <p className="mt-1 text-xs text-muted-foreground">Batas ubah jadwal: 20.00 WIB (H-1)</p>
          </div>
        </div>
        <div className="border-t py-4 text-center text-xs text-muted-foreground">© 2026 RantangKu · Katering Rantangan Harian Jakarta</div>
      </footer>
      {!admin && <a href={`https://wa.me/${ADMIN_WA}`} target="_blank" rel="noreferrer" aria-label="Tanya melalui WhatsApp" className="btn-primary no-print fixed bottom-4 right-4 z-50 shadow-md sm:bottom-5 sm:right-5">Tanya via WhatsApp</a>}
    </QueryClientProvider>
  );
}
