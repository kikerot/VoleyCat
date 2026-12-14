"use client";

import { readDb, mutate } from "@/lib/local/store";

/** Id estable por dispositivo para trazabilidad de eventos. */
function deviceId(): string {
  if (typeof window === "undefined") return "server";
  const key = "voley.device";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(key, id);
  }
  return id;
}

export interface SyncResult {
  ok: boolean;
  reason?: string;
  synced?: number;
}

/**
 * Empuja el almacén local a Postgres. Pensado para llamarse en segundo plano:
 * si falla (sin red, servidor caído) el partido sigue intacto en el dispositivo
 * y se reintenta en la siguiente ocasión.
 */
export async function pushToServer(): Promise<SyncResult> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, reason: "offline" };
  }

  const db = readDb();
  const pending = db.matches.filter((m) => !m.syncedAt);

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: deviceId(),
        club: db.club ?? null,
        teams: db.teams,
        players: db.players,
        opponents: db.opponents,
        matches: pending,
      }),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { reason?: string };
      return { ok: false, reason: body.reason ?? `http-${response.status}` };
    }

    const now = new Date().toISOString();
    const ids = new Set(pending.map((m) => m.id));
    mutate((current) => ({
      ...current,
      matches: current.matches.map((m) =>
        ids.has(m.id) ? { ...m, syncedAt: now, clearedAt: null } : m,
      ),
    }));

    return { ok: true, synced: pending.length };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function syncStatus(): Promise<boolean> {
  try {
    const response = await fetch("/api/sync", { cache: "no-store" });
    const body = (await response.json()) as { configured?: boolean };
    return Boolean(body.configured);
  } catch {
    return false;
  }
}
