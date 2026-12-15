"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";
import { useDbStatus } from "@/lib/local/store";

/** Protege el panel: sin sesión se vuelve al login y sin alta aprobada no se entra. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const dbStatus = useDbStatus();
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

  if (user.status !== "active") {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-4">
        <section className="card w-full max-w-md p-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-plum-soft font-mono text-[20px]">
            ⏳
          </span>
          <h1 className="mt-3 font-display text-[20px] font-bold text-ink">
            {user.status === "pending" ? "Alta en revisión" : "Alta no aceptada"}
          </h1>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {user.status === "pending"
              ? "La administración está gestionando el alta. En cuanto se apruebe podrás entrar con tu cuenta."
              : "Tu solicitud de alta no ha sido aceptada. Si crees que es un error, contacta con la administración."}
          </p>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
            className="btn btn-outline mt-5 w-full"
          >
            Volver al acceso
          </button>
        </section>
      </div>
    );
  }

  // Los datos de la cuenta vienen de Supabase: se espera a tenerlos.
  if (dbStatus === "loading" || dbStatus === "idle") {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <span className="flex items-center gap-3 text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-plum" />
          Cargando tus datos…
        </span>
      </div>
    );
  }

  return <>{children}</>;
}
