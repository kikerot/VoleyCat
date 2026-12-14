"use client";

import { useEffect } from "react";
import { seedIfEmpty, setActiveUser } from "@/lib/local/store";
import { useAuth } from "@/components/auth/auth-provider";

/**
 * Vincula el almacén local con la cuenta activa: cada usuario tiene su propia
 * base en el dispositivo y recibe su equipo inicial al entrar por primera vez.
 */
export function SeedGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  useEffect(() => {
    setActiveUser(user?.id ?? null);
    if (user) seedIfEmpty(user.username);
  }, [user]);

  return <>{children}</>;
}
