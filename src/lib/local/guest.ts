"use client";

import type { PlayerPosition, RosterPlayer } from "@/lib/domain/roster";
import type { MatchEvent } from "@/lib/domain/types";

/**
 * Pista rápida (sin cuenta).
 *
 * La plantilla se guarda en el dispositivo para reutilizarla en la siguiente
 * visita. El partido en curso también se guarda en el navegador para poder
 * refrescar sin perderlo, pero NUNCA viaja a la cuenta ni a Postgres.
 */

export interface GuestPlayer extends RosterPlayer {
  position: PlayerPosition;
  isLibero: boolean;
}

export const GUEST_ROSTER_KEY = "voley.guest.roster.v1";
export const GUEST_MATCH_KEY = "voley.guest.match.v1";
export const GUEST_RIVAL_KEY = "voley.guest.rival.v1";

export function readGuestRoster(): GuestPlayer[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_ROSTER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestPlayer[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.name === "string" && Number.isFinite(p.number))
      .map((p) => ({
        id: p.id || crypto.randomUUID(),
        name: p.name,
        number: p.number,
        position: p.position ?? "polivalente",
        isLibero: Boolean(p.isLibero),
      }))
      .sort((a, b) => a.number - b.number);
  } catch {
    return [];
  }
}

export function saveGuestRoster(players: GuestPlayer[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_ROSTER_KEY, JSON.stringify(players));
  } catch {
    // sin persistencia
  }
}

export function readGuestEvents(): MatchEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_MATCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MatchEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readGuestRival(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GUEST_RIVAL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveGuestRival(name: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_RIVAL_KEY, name);
  } catch {
    // sin persistencia
  }
}

export function clearGuestMatch() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_MATCH_KEY);
  } catch {
    // sin persistencia
  }
}

/** Dorsal libre más bajo (1..99) para la plantilla de pista rápida. */
export function nextGuestNumber(players: GuestPlayer[]): number {
  const used = new Set(players.map((p) => p.number));
  for (let n = 1; n <= 99; n += 1) {
    if (!used.has(n)) return n;
  }
  return 99;
}
