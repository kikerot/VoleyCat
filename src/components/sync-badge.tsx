"use client";

import { useState, useSyncExternalStore } from "react";
import { pushToServer } from "@/lib/local/sync";
import { outboxSize, useDb, useDbStatus } from "@/lib/local/store";
import { cn } from "@/lib/utils";

/** Estado de red del navegador, sin setState en efectos. */
function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/** Estado de sincronización con Supabase, sin bloquear nunca la UI. */
export function SyncBadge() {
  // Se vuelve a pintar con cada cambio del almacén (la cola cambia con él).
  useDb();
  const status = useDbStatus();
  const pending = outboxSize();
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function syncNow() {
    setBusy(true);
    const result = await pushToServer();
    setNote(
      result.ok
        ? result.synced
          ? `Guardado en la nube (${result.synced})`
          : "Todo guardado"
        : result.reason === "no-database"
          ? "Base de datos no configurada"
          : "Sin conexión al servidor",
    );
    setBusy(false);
  }

  const label = busy
    ? "Guardando…"
    : !online || status === "offline"
      ? "Sin conexión"
      : pending > 0
        ? `${pending} por guardar`
        : "Todo guardado";

  return (
    <button
      type="button"
      onClick={syncNow}
      disabled={busy}
      title={note ?? "Guardar ahora en la nube"}
      className={cn(
        "badge min-h-8",
        !online || status === "offline" ? "badge-brick" : pending > 0 ? "badge-neutral" : "badge-plum",
      )}
    >
      <SyncIcon />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function SyncIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 5v6h-6" />
    </svg>
  );
}
