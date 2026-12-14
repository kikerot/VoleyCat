import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginClient } from "@/components/auth/login-client";

export const metadata: Metadata = {
  title: "Acceso al banquillo · VoleyCat",
  description: "Entra con tu cuenta para gestionar partidos, equipos y estadísticas.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center bg-night text-dust">
          <span className="flex items-center gap-3">
            <span className="h-2 w-2 animate-pulse rounded-full bg-mint" />
            Preparando acceso…
          </span>
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
