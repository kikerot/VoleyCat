"use client";

import { useEffect } from "react";
import { seedIfEmpty, setActiveUser } from "@/lib/local/store";
import { loadFromServer } from "@/lib/local/sync";
import { useAuth } from "@/components/auth/auth-provider";

/**
 * Vincula el almacén con la cuenta activa: al entrar se descargan sus datos de
 * Supabase y, solo si la cuenta no tiene ningún equipo guardado, se crea el
 * equipo inicial.
 */
export function SeedGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  useEffect(() => {
    setActiveUser(user?.id ?? null);
    if (!user || user.status !== "active") return;
    let cancelled = false;
    void loadFromServer(user.id).then((loaded) => {
      if (!cancelled && loaded) seedIfEmpty(user.username);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return <>{children}</>;
}
