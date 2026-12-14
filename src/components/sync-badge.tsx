"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { pushToServer } from "@/lib/local/sync";
import { useDb } from "@/lib/local/store";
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

/** Estado de sincronización con Postgres, sin bloquear nunca la UI. */
export function SyncBadge() {
  const db = useDb();
  const pending = db.matches.filter((m) => !m.syncedAt).length;
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    void pushToServer().then((r) => {
      if (!cancelled && r.ok && r.synced) setNote(`${r.synced} partido(s) sincronizados`);
    });
    return () => {
      cancelled = true;
    };
  }, [online, pending]);

  async function syncNow() {
    setBusy(true);
    const result = await pushToServer();
    setNote(
      result.ok
        ? result.synced
          ? `Subido a Postgres (${result.synced})`
          : "Todo al día"
        : result.reason === "no-database"
          ? "Postgres no configurado"
          : "Sin conexión al servidor",
    );
    setBusy(false);
  }

  const label = busy
    ? "Sincronizando…"
    : !online
      ? "Sin conexión"
      : pending > 0
        ? `${pending} por subir`
        : "Todo al día";

  return (
    <button
      type="button"
      onClick={syncNow}
      disabled={busy}
      title={note ?? "Sincronizar con la base de datos"}
      className={cn(
        "badge min-h-8",
        !online ? "badge-brick" : pending > 0 ? "badge-neutral" : "badge-plum",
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
