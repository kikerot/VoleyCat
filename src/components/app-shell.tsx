"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { RequireAuth } from "@/components/auth/require-auth";
import { UserSettings } from "@/components/auth/user-settings";
import { useDb, getActiveTeam } from "@/lib/local/store";
import { SyncBadge } from "@/components/sync-badge";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/partidos", label: "Partido en vivo", icon: BallIcon },
  { href: "/partidos/nuevo", label: "Alta de partido", icon: NoteIcon },
  { href: "/equipo", label: "Equipos", icon: GroupsIcon },
  { href: "/club", label: "Club", icon: ClubIcon },
  { href: "/estadisticas", label: "Estadísticas", icon: ChartIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const db = useDb();
  const team = getActiveTeam(db);
  const { user, logout } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // El panel de altas solo existe para el superadministrador.
  const links =
    user?.role === "superadmin"
      ? [...LINKS, { href: "/admin", label: "Altas", icon: ShieldIcon }]
      : LINKS;

  // La landing, el login y la pista en vivo van a pantalla completa.
  const isLanding = pathname === "/";
  const isLogin = pathname?.startsWith("/login");
  const isPublicPista = pathname?.startsWith("/pista");
  const isLegal =
    pathname?.startsWith("/terminos") || pathname?.startsWith("/privacidad");
  const isLiveMatch =
    pathname?.startsWith("/partidos/") && pathname !== "/partidos/nuevo";

  if (isLanding || isLogin || isPublicPista || isLegal) {
    return <>{children}</>;
  }

  if (isLiveMatch) {
    return <RequireAuth>{children}</RequireAuth>;
  }

  const isActive = (href: string) =>
    href === "/partidos" ? pathname === "/partidos" : pathname?.startsWith(href) ?? false;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <RequireAuth>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 lg:px-6">
            <Link href="/partidos" className="flex min-w-0 items-center gap-3">
              <Crest logo={db.club?.logo} />
              <div className="min-w-0 leading-tight">
                <p className="truncate font-display text-[17px] font-semibold text-ink">
                  {team?.name ?? "Mi equipo"}
                </p>
                <p className="truncate text-[12px] text-muted">
                  {db.club?.name ?? "VAO Ontinyent"} · Control de banquillo
                </p>
              </div>
            </Link>

            <nav
              aria-label="Navegación principal"
              className="hidden shrink-0 items-center gap-1 rounded-md border border-line bg-surface-3 p-1 lg:flex"
            >
            {links.map((link) => {
              const active = isActive(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center gap-2 whitespace-nowrap rounded-[6px] px-3 text-[13px] font-semibold transition-colors",
                    active
                      ? "bg-plum text-white"
                      : "text-muted hover:bg-surface-4 hover:text-ink",
                  )}
                >
                  <Icon />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <SyncBadge />
            {user && (
              <div className="flex items-center gap-1 rounded-full border border-line bg-surface-3 p-1">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1.5 transition-colors hover:bg-surface-4"
                  aria-label={`Mi cuenta: ${user.username}`}
                  title="Mi cuenta"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-plum font-mono text-[11px] font-bold uppercase text-white">
                    {user.username.slice(0, 2)}
                  </span>
                  <span className="hidden max-w-28 truncate text-[12px] font-semibold text-ink sm:block">
                    {user.username}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="grid h-7 w-7 place-items-center rounded-full text-muted transition-colors hover:bg-brick-soft hover:text-brick-ink"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                >
                  <LogoutIcon />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 pb-24 lg:px-6 lg:pb-8">
        {children}
      </main>

      {/* Navegación inferior en tablet vertical / móvil */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="mx-auto flex max-w-xl items-stretch justify-around">
          {links.map((link) => {
            const active = isActive(link.href);
            const Icon = link.icon;
            return (
              <li key={link.href} className="flex-1">
                <Link
                  href={link.href}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2 text-[10px] font-semibold",
                    active ? "text-plum" : "text-muted",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-8 w-12 place-items-center rounded-md",
                      active && "bg-plum-soft",
                    )}
                  >
                    <Icon />
                  </span>
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {settingsOpen && user && (
        <UserSettings user={user} onClose={() => setSettingsOpen(false)} />
      )}
      </div>
    </RequireAuth>
  );
}

/** Muestra el escudo del club si existe y la marca de VoleyCat por defecto. */
function Crest({ logo }: { logo?: string }) {
  if (logo) {
    return (
      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="Logo del club" className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span className="relative h-10 w-10 shrink-0">
      <Image src="/img/voleycat-logo.svg" alt="VoleyCat" fill sizes="40px" className="rounded-lg object-contain" />
    </span>
  );
}

function ClubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 21V8l8-5 8 5v13" />
      <path d="M4 21h16M9 21v-6a3 3 0 0 1 6 0v6" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 17l-5-5 5-5M5 12h11" />
    </svg>
  );
}

function BallIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c3 3.5 3 14.5 0 18M3.5 9.5c4 1 13 1 17 0M4.3 16c4-1 11-3 15.4-6" />
    </svg>
  );
}
function NoteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}
function GroupsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 20a5.6 5.6 0 0 0-2-4.2" />
    </svg>
  );
}
function ChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6l7-3z" />
      <path d="M9 12.5l2 2 4-4.5" />
    </svg>
  );
}
