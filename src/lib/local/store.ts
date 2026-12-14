"use client";

import { useSyncExternalStore } from "react";
import type { MatchEvent, MatchStatus, Venue } from "@/lib/domain/types";
import type { PlayerPosition } from "@/lib/domain/roster";

export type { PlayerPosition };

/* -------------------------------------------------------------------------- */
/*  Modelo local                                                              */
/* -------------------------------------------------------------------------- */

export interface Team {
  id: string;
  name: string;
  category: string;
  season: string;
  createdAt: string;
}

export interface Player {
  id: string;
  teamId: string;
  name: string;
  number: number;
  position: PlayerPosition;
  isLibero: boolean;
  active: boolean;
  createdAt: string;
}

export interface Opponent {
  id: string;
  name: string;
  createdAt: string;
}

export interface MatchRecord {
  id: string;
  teamId: string;
  opponentId: string;
  venue: Venue;
  scheduledAt: string;
  status: MatchStatus;
  rulesId: string;
  rosterIds: string[];
  lineup: Record<number, string | null>;
  events: MatchEvent[];
  startedAt: string | null;
  finishedAt: string | null;
  notes?: string;
  updatedAt: string;
  syncedAt: string | null;
}

export interface Db {
  version: 1;
  teams: Team[];
  players: Player[];
  opponents: Opponent[];
  matches: MatchRecord[];
}

const KEY_PREFIX = "voley.db.v1";
const EVENT = "voley:db";

const EMPTY: Db = { version: 1, teams: [], players: [], opponents: [], matches: [] };

let cache: Db | null = null;
/** Cada cuenta tiene su propio almacén en el dispositivo. */
let activeUserId: string | null = null;

function storageKey(): string | null {
  return activeUserId ? `${KEY_PREFIX}.${activeUserId}` : null;
}

/** Cambia el usuario activo (al entrar o salir). Reinicia la caché. */
export function setActiveUser(userId: string | null) {
  if (activeUserId === userId) return;
  activeUserId = userId;
  cache = null;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function getActiveUser(): string | null {
  return activeUserId;
}

export function readDb(): Db {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  const key = storageKey();
  if (!key) return EMPTY;
  try {
    const raw = window.localStorage.getItem(key);
    cache = raw ? (JSON.parse(raw) as Db) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

function writeDb(next: Db) {
  const key = storageKey();
  if (!key) return;
  cache = next;
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // sin persistencia
  }
  window.dispatchEvent(new Event(EVENT));
}

export function mutate(fn: (db: Db) => Db) {
  writeDb(fn(readDb()));
}

function subscribe(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useDb(): Db {
  return useSyncExternalStore(subscribe, readDb, () => EMPTY);
}

/* -------------------------------------------------------------------------- */
/*  Operaciones                                                               */
/* -------------------------------------------------------------------------- */

export function createTeam(name: string, category = "Alevín femenino", season = "2026-27"): Team {
  const team: Team = {
    id: crypto.randomUUID(),
    name: name.trim(),
    category,
    season,
    createdAt: new Date().toISOString(),
  };
  mutate((db) => ({ ...db, teams: [...db.teams, team] }));
  return team;
}

export function renameTeam(id: string, name: string) {
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) => (t.id === id ? { ...t, name } : t)),
  }));
}

export function deleteTeam(id: string) {
  mutate((db) => ({
    ...db,
    teams: db.teams.filter((t) => t.id !== id),
    players: db.players.filter((p) => p.teamId !== id),
  }));
}

export function addPlayer(
  teamId: string,
  input: { name: string; number: number; position: PlayerPosition },
): { ok: true; player: Player } | { ok: false; error: string } {
  const db = readDb();
  if (db.players.some((p) => p.teamId === teamId && p.number === input.number)) {
    return { ok: false, error: `El dorsal ${input.number} ya está ocupado en este equipo.` };
  }
  const player: Player = {
    id: crypto.randomUUID(),
    teamId,
    name: input.name.trim(),
    number: input.number,
    position: input.position,
    isLibero: input.position === "libero",
    active: true,
    createdAt: new Date().toISOString(),
  };
  mutate((d) => ({ ...d, players: [...d.players, player] }));
  return { ok: true, player };
}

export function updatePlayer(id: string, patch: Partial<Omit<Player, "id" | "teamId">>) {
  mutate((db) => ({
    ...db,
    players: db.players.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  }));
}

export function removePlayer(id: string) {
  mutate((db) => ({ ...db, players: db.players.filter((p) => p.id !== id) }));
}

export function createOpponent(name: string): Opponent {
  const opponent: Opponent = {
    id: crypto.randomUUID(),
    name: name.trim(),
    createdAt: new Date().toISOString(),
  };
  mutate((db) => ({ ...db, opponents: [...db.opponents, opponent] }));
  return opponent;
}

export function renameOpponent(id: string, name: string) {
  mutate((db) => ({
    ...db,
    opponents: db.opponents.map((o) => (o.id === id ? { ...o, name } : o)),
  }));
}

export function removeOpponent(id: string) {
  mutate((db) => ({ ...db, opponents: db.opponents.filter((o) => o.id !== id) }));
}

export function createMatch(input: {
  teamId: string;
  opponentId: string;
  venue: Venue;
  scheduledAt: string;
  rulesId: string;
  rosterIds: string[];
}): MatchRecord {
  const match: MatchRecord = {
    id: crypto.randomUUID(),
    ...input,
    status: "setup",
    lineup: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null },
    events: [],
    startedAt: null,
    finishedAt: null,
    updatedAt: new Date().toISOString(),
    syncedAt: null,
  };
  mutate((db) => ({ ...db, matches: [match, ...db.matches] }));
  return match;
}

export function saveMatchEvents(matchId: string, events: MatchEvent[], status: MatchStatus) {
  mutate((db) => ({
    ...db,
    matches: db.matches.map((m) =>
      m.id === matchId
        ? {
            ...m,
            events,
            status,
            startedAt: m.startedAt ?? (events.length > 0 ? new Date().toISOString() : null),
            finishedAt: status === "finished" ? new Date().toISOString() : m.finishedAt,
            updatedAt: new Date().toISOString(),
            syncedAt: null,
          }
        : m,
    ),
  }));
}

export function deleteMatch(id: string) {
  mutate((db) => ({ ...db, matches: db.matches.filter((m) => m.id !== id) }));
}

export function getTeam(db: Db, id: string) {
  return db.teams.find((t) => t.id === id);
}

export function getOpponent(db: Db, id: string) {
  return db.opponents.find((o) => o.id === id);
}

export function getMatch(db: Db, id: string) {
  return db.matches.find((m) => m.id === id);
}

export function teamPlayers(db: Db, teamId: string) {
  return db.players
    .filter((p) => p.teamId === teamId && p.active)
    .sort((a, b) => a.number - b.number);
}

/* -------------------------------------------------------------------------- */
/*  Alta inicial por cuenta                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Crea el equipo base de una cuenta nueva. Cada usuario empieza con su propio
 * equipo (sin plantilla ni rivales) para que todo cuelgue de su sesión.
 */
export function seedIfEmpty(ownerName?: string) {
  const db = readDb();
  if (db.teams.length > 0) return;

  const team: Team = {
    id: crypto.randomUUID(),
    name: ownerName?.trim() ? `Equipo de ${ownerName.trim()}` : "Mi equipo",
    category: "Alevín femenino",
    season: "2026-27",
    createdAt: new Date().toISOString(),
  };

  writeDb({ version: 1, teams: [team], players: [], opponents: [], matches: [] });
}
