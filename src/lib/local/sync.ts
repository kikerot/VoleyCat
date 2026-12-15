"use client";

import {
  acknowledgeOutbox,
  enableLocalOnlyStore,
  getActiveUser,
  hydrateFromServer,
  markServerUnavailable,
  outboxSize,
  setChangeListener,
  takeOutbox,
  type OutboxFailures,
  type ServerSnapshot,
} from "@/lib/local/store";

/**
 * Sincronización con Postgres (Supabase), la fuente de verdad de las cuentas.
 *
 *  - `loadFromServer` descarga todo al iniciar sesión.
 *  - Cada cambio local (alta de equipo, jugadora, rival, logo, partido o una
 *    acción en la pista) programa una subida inmediata.
 *  - Si no hay red, los cambios esperan en la cola del dispositivo y se
 *    reintentan solos (al recuperar la conexión y cada cierto tiempo).
 */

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

const PUSH_DELAY_MS = 400;
const RETRY_MIN_MS = 3_000;
const RETRY_MAX_MS = 60_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let inflight: Promise<SyncResult> | null = null;
let rerun = false;
let retryDelay = RETRY_MIN_MS;
let lastResult: SyncResult = { ok: true };

function schedule(delay: number) {
  if (typeof window === "undefined") return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void pushToServer();
  }, delay);
}

/** Programa la subida de los cambios pendientes. */
export function schedulePush() {
  schedule(PUSH_DELAY_MS);
}

export function lastSyncResult(): SyncResult {
  return lastResult;
}

/** Sube a Postgres todo lo pendiente. Nunca lanza: si falla, se reintenta. */
export function pushToServer(): Promise<SyncResult> {
  if (inflight) {
    rerun = true;
    return inflight;
  }
  inflight = runPush().finally(() => {
    inflight = null;
    if (rerun) {
      rerun = false;
      schedulePush();
    }
  });
  return inflight;
}

async function runPush(): Promise<SyncResult> {
  const userId = getActiveUser();
  if (!userId) return { ok: false, reason: "no-session" };

  const sent = takeOutbox();
  const total = outboxSize(sent);
  if (total === 0) {
    lastResult = { ok: true, synced: 0 };
    return lastResult;
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    lastResult = { ok: false, reason: "offline" };
    return lastResult;
  }

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: deviceId(),
        club: sent.club,
        teams: Object.values(sent.teams),
        players: Object.values(sent.players),
        opponents: Object.values(sent.opponents),
        matches: Object.values(sent.matches),
        deleted: sent.deleted,
      }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      reason?: string;
      result?: { failed?: OutboxFailures };
    };

    if (!response.ok) {
      lastResult = { ok: false, reason: body.reason ?? `http-${response.status}` };
      if (body.reason !== "no-database" && body.reason !== "unauthorized") retryLater();
      return lastResult;
    }

    if (getActiveUser() !== userId) return { ok: false, reason: "user-changed" };

    const failed: OutboxFailures = body.result?.failed ?? {
      club: false,
      teams: [],
      players: [],
      opponents: [],
      matches: [],
    };
    acknowledgeOutbox(sent, failed);
    const failures =
      (failed.club ? 1 : 0) +
      failed.teams.length +
      failed.players.length +
      failed.opponents.length +
      failed.matches.length;

    if (failures > 0) {
      lastResult = { ok: false, reason: "partial", synced: total - failures };
      retryLater();
    } else {
      lastResult = { ok: true, synced: total };
      retryDelay = RETRY_MIN_MS;
    }
    return lastResult;
  } catch {
    lastResult = { ok: false, reason: "network" };
    retryLater();
    return lastResult;
  }
}

function retryLater() {
  schedule(retryDelay);
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
}

/**
 * Descarga los datos de la cuenta. Devuelve true si el almacén queda cargado
 * desde el servidor (o en modo local cuando no hay base de datos).
 */
export async function loadFromServer(userId: string): Promise<boolean> {
  try {
    const response = await fetch("/api/sync", { cache: "no-store" });
    const body = (await response.json()) as {
      ok?: boolean;
      configured?: boolean;
      data?: ServerSnapshot;
    };
    if (body.configured === false) {
      enableLocalOnlyStore(userId);
      return true;
    }
    if (!response.ok || !body.data) throw new Error(`http-${response.status}`);
    hydrateFromServer(userId, body.data);
    return true;
  } catch {
    markServerUnavailable(userId);
    // Se vuelve a intentar la descarga en segundo plano.
    setTimeout(() => {
      if (getActiveUser() === userId) void loadFromServer(userId);
    }, RETRY_MIN_MS);
    return false;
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

// Cada cambio en el almacén de la cuenta se sube enseguida.
setChangeListener(schedulePush);

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    retryDelay = RETRY_MIN_MS;
    schedulePush();
  });
}
