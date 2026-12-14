"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

/** Protege el panel: sin sesión se vuelve al login. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || user) return;
    const next = encodeURIComponent(pathname || "/partidos");
    router.replace(`/login?next=${next}`);
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <span className="flex items-center gap-3 text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-plum" />
          Comprobando sesión…
        </span>
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
