"use client";

import { useSyncExternalStore } from "react";
import { ZONES } from "@/lib/domain/types";
import type { MatchEvent, MatchStatus, Venue } from "@/lib/domain/types";
import type { PlayerPosition } from "@/lib/domain/roster";

export type { PlayerPosition };

/* -------------------------------------------------------------------------- */
/*  Modelo local                                                              */
/* -------------------------------------------------------------------------- */

export interface TeamLink {
  id: string;
  label: string;
  url: string;
}

export interface Team {
  id: string;
  name: string;
  category: string;
  season: string;
  /** Entrenadora (solo texto). */
  coach?: string;
  /** Asistente (solo texto). */
  assistant?: string;
  /** Enlaces útiles del equipo (texto + URL). */
  links?: TeamLink[];
  createdAt: string;
}

export interface Player {
  id: string;
  teamId: string;
  name: string;
  number: number;
  position: PlayerPosition;
  isLibero: boolean;
  /** Categorías inferiores: 1 = primer año, 2 = segundo año. */
  categoryYear?: 1 | 2 | null;
  /** Senior: año de nacimiento. */
  birthYear?: number | null;
  active: boolean;
  createdAt: string;
}

export interface Opponent {
  id: string;
  name: string;
  /** Logo en data URL (recortado en cliente a 256 px). */
  logo?: string;
  createdAt: string;
}

/** Club administrado por la cuenta (uno por usuario). */
export interface Club {
  id: string;
  name: string;
  /** Logo en data URL. */
  logo?: string;
  locality?: string;
  venue?: string;
  createdAt: string;
}

export const TEAM_CATEGORIES = [
  "Benjamín",
  "Alevín",
  "Infantil",
  "Cadete",
  "Juvenil",
  "Sénior",
] as const;

export type TeamCategory = (typeof TEAM_CATEGORIES)[number];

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
  /** Última vez que se reseteó la pista; permite limpiar el servidor. */
  clearedAt?: string | null;
  /** Soft delete: el partido se conserva pero deja de mostrarse y contar. */
  deletedAt?: string | null;
  notes?: string;
  updatedAt: string;
  syncedAt: string | null;
}

export interface Db {
  version: 1;
  club?: Club | null;
  activeTeamId?: string | null;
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

export function createTeam(name: string, category = "Alevín", season = "2026-27"): Team {
  const team: Team = {
    id: crypto.randomUUID(),
    name: name.trim(),
    category,
    season,
    createdAt: new Date().toISOString(),
  };
  mutate((db) => ({
    ...db,
    teams: [...db.teams, team],
    activeTeamId: db.activeTeamId ?? team.id,
  }));
  return team;
}

export function renameTeam(id: string, name: string) {
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) => (t.id === id ? { ...t, name } : t)),
  }));
}

/** Normaliza una URL: añade https:// si falta el protocolo. */
export function normalizeLinkUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function addTeamLink(
  teamId: string,
  input: { label: string; url: string },
): { ok: true; link: TeamLink } | { ok: false; error: string } {
  const label = input.label.trim();
  if (!label) return { ok: false, error: "Escribe un texto para el enlace." };
  const url = normalizeLinkUrl(input.url);
  if (!url) return { ok: false, error: "Escribe una URL válida (http o https)." };
  const link: TeamLink = { id: crypto.randomUUID(), label, url };
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) =>
      t.id === teamId ? { ...t, links: [...(t.links ?? []), link] } : t,
    ),
  }));
  return { ok: true, link };
}

export function removeTeamLink(teamId: string, linkId: string) {
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) =>
      t.id === teamId ? { ...t, links: (t.links ?? []).filter((l) => l.id !== linkId) } : t,
    ),
  }));
}

/** Cuerpo técnico: solo nombres en texto. */
export function updateTeamStaff(id: string, staff: { coach?: string; assistant?: string }) {
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) =>
      t.id === id
        ? { ...t, coach: staff.coach ?? t.coach ?? "", assistant: staff.assistant ?? t.assistant ?? "" }
        : t,
    ),
  }));
}

export function deleteTeam(id: string) {
  mutate((db) => {
    const teams = db.teams.filter((t) => t.id !== id);
    return {
      ...db,
      teams,
      players: db.players.filter((p) => p.teamId !== id),
      activeTeamId: db.activeTeamId === id ? (teams[0]?.id ?? null) : db.activeTeamId,
    };
  });
}

/** Guarda (o crea) el club de la cuenta. */
export function saveClub(input: {
  name: string;
  logo?: string;
  locality?: string;
  venue?: string;
}) {
  mutate((db) => {
    const club: Club = db.club
      ? {
          ...db.club,
          ...input,
          name: input.name.trim() || db.club.name,
        }
      : {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          ...input,
          name: input.name.trim() || "Mi club",
        };
    return { ...db, club };
  });
}

/** Cambia el equipo que usa el resto del panel. */
export function setActiveTeam(id: string) {
  mutate((db) =>
    db.teams.some((t) => t.id === id) ? { ...db, activeTeamId: id } : db,
  );
}

export function getActiveTeam(db: Db): Team | undefined {
  return db.teams.find((t) => t.id === db.activeTeamId) ?? db.teams[0];
}

export function addPlayer(
  teamId: string,
  input: {
    name: string;
    /** Si se omite, se asigna el primer dorsal libre (1–99). */
    number?: number | null;
    position: PlayerPosition;
    categoryYear?: 1 | 2 | null;
    birthYear?: number | null;
  },
): { ok: true; player: Player } | { ok: false; error: string } {
  const db = readDb();
  const teamNumbers = db.players.filter((p) => p.teamId === teamId).map((p) => p.number);
  let assigned: number;
  if (input.number === undefined || input.number === null) {
    assigned = 0;
    for (let n = 1; n <= 99; n += 1) {
      if (!teamNumbers.includes(n)) {
        assigned = n;
        break;
      }
    }
    if (assigned === 0) {
      return { ok: false, error: "No quedan dorsales libres (1–99) en este equipo." };
    }
  } else {
    if (teamNumbers.includes(input.number)) {
      return { ok: false, error: `El dorsal ${input.number} ya está ocupado en este equipo.` };
    }
    assigned = input.number;
  }
  const player: Player = {
    id: crypto.randomUUID(),
    teamId,
    name: input.name.trim(),
    number: assigned,
    position: input.position,
    isLibero: input.position === "libero",
    categoryYear: input.categoryYear ?? null,
    birthYear: input.birthYear ?? null,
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

export function createOpponent(name: string, logo?: string): Opponent {
  const opponent: Opponent = {
    id: crypto.randomUUID(),
    name: name.trim(),
    ...(logo ? { logo } : {}),
    createdAt: new Date().toISOString(),
  };
  mutate((db) => ({ ...db, opponents: [...db.opponents, opponent] }));
  return opponent;
}

export function setOpponentLogo(id: string, logo: string | null) {
  mutate((db) => ({
    ...db,
    opponents: db.opponents.map((o) =>
      o.id === id ? { ...o, logo: logo ?? undefined } : o,
    ),
  }));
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
    clearedAt: null,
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

/** Soft delete: conserva el partido y sus datos, pero lo oculta de listados y estadísticas. */
export function deleteMatch(id: string) {
  const now = new Date().toISOString();
  mutate((db) => ({
    ...db,
    matches: db.matches.map((m) =>
      m.id === id ? { ...m, deletedAt: now, updatedAt: now, syncedAt: null } : m,
    ),
  }));
}

/** Recupera un partido eliminado (solo lo usa el superadmin). */
export function restoreMatch(id: string) {
  const now = new Date().toISOString();
  mutate((db) => ({
    ...db,
    matches: db.matches.map((m) =>
      m.id === id && m.deletedAt
        ? { ...m, deletedAt: null, updatedAt: now, syncedAt: null }
        : m,
    ),
  }));
}

/** Borra el historial de un partido y lo deja listo para volver a empezar. */
export function resetMatch(id: string) {
  const now = new Date().toISOString();
  mutate((db) => ({
    ...db,
    matches: db.matches.map((m) =>
      m.id === id
        ? {
            ...m,
            status: "setup",
            events: [],
            lineup: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null },
            startedAt: null,
            finishedAt: null,
            clearedAt: now,
            updatedAt: now,
            syncedAt: null,
          }
        : m,
    ),
  }));
}

/* -------------------------------------------------------------------------- */
/*  Importación desde la pista rápida pública                                 */
/* -------------------------------------------------------------------------- */

export interface GuestImportPlayer {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  isLibero: boolean;
}

export interface GuestImportInput {
  teamId: string;
  opponentName: string;
  rulesId: string;
  scheduledAt?: string;
  players: GuestImportPlayer[];
  events: MatchEvent[];
}

export interface GuestImportResult {
  match: MatchRecord;
  opponent: Opponent;
  addedPlayers: number;
  adjustedNumbers: { name: string; original: number; assigned: number }[];
}

function mapPlayerId(id: string | null | undefined, map: Map<string, string>) {
  return id ? (map.get(id) ?? id) : id;
}

function remapEvent(event: MatchEvent, map: Map<string, string>): MatchEvent {
  switch (event.type) {
    case "match.start":
    case "set.start": {
      const lineupUs = { ...event.lineupUs };
      for (const zone of ZONES) {
        lineupUs[zone] = mapPlayerId(lineupUs[zone], map) ?? null;
      }
      return { ...event, lineupUs };
    }
    case "rally":
      return {
        ...event,
        rally: {
          ...event.rally,
          scorerId: mapPlayerId(event.rally.scorerId, map) ?? null,
          toucherId: mapPlayerId(event.rally.toucherId, map) ?? null,
          serve: event.rally.serve
            ? {
                ...event.rally.serve,
                playerId: mapPlayerId(event.rally.serve.playerId, map) ?? null,
              }
            : undefined,
        },
      };
    case "rally.attribute":
      return { ...event, playerId: mapPlayerId(event.playerId, map) ?? null };
    case "lineup.set":
      return { ...event, playerId: mapPlayerId(event.playerId, map) ?? null };
    case "substitution":
      return {
        ...event,
        outId: mapPlayerId(event.outId, map) ?? event.outId,
        inId: mapPlayerId(event.inId, map) ?? event.inId,
      };
    default:
      return event;
  }
}

/**
 * Convierte un partido exportado por la pista rápida en un partido del equipo
 * activo. Las jugadoras se reutilizan por nombre; las que no existen se dan de
 * alta (con dorsal libre si el suyo está ocupado).
 */
export function importGuestMatch(input: GuestImportInput): GuestImportResult {
  if (input.players.length < 6) {
    throw new Error("El archivo no contiene una plantilla válida (mínimo 6 jugadoras).");
  }
  if (input.events.length === 0) {
    throw new Error("El archivo no contiene eventos de partido.");
  }

  const db = readDb();
  const team = db.teams.find((t) => t.id === input.teamId);
  if (!team) throw new Error("No hay equipo activo para importar el partido.");

  const now = new Date().toISOString();
  const pool = db.players.filter((p) => p.teamId === input.teamId);
  const usedNumbers = new Set(pool.map((p) => p.number));
  const created: Player[] = [];
  const reactivated: Player[] = [];
  const adjustedNumbers: GuestImportResult["adjustedNumbers"] = [];
  const idMap = new Map<string, string>();

  for (const guest of input.players) {
    const nameKey = guest.name.trim().toLocaleLowerCase("es");
    const existing = pool.find((p) => p.name.trim().toLocaleLowerCase("es") === nameKey);
    if (existing) {
      if (!existing.active) {
        existing.active = true;
        reactivated.push({ ...existing });
      }
      idMap.set(guest.id, existing.id);
      continue;
    }

    let number = guest.number;
    if (number < 1 || number > 99 || usedNumbers.has(number)) {
      number = 1;
      while (number <= 99 && usedNumbers.has(number)) number += 1;
      adjustedNumbers.push({ name: guest.name, original: guest.number, assigned: number });
    }
    usedNumbers.add(number);

    const player: Player = {
      id: crypto.randomUUID(),
      teamId: input.teamId,
      name: guest.name.trim(),
      number,
      position: guest.position,
      isLibero: guest.isLibero,
      active: true,
      createdAt: now,
    };
    created.push(player);
    pool.push(player);
    idMap.set(guest.id, player.id);
  }

  const rivalKey = input.opponentName.trim().toLocaleLowerCase("es");
  let opponent = db.opponents.find((o) => o.name.trim().toLocaleLowerCase("es") === rivalKey);
  const newOpponent: Opponent | null = opponent
    ? null
    : {
        id: crypto.randomUUID(),
        name: input.opponentName.trim() || "Rival",
        createdAt: now,
      };
  if (newOpponent) opponent = newOpponent;

  const events = input.events
    .slice()
    .sort((a, b) => a.seq - b.seq)
    .map((event) => remapEvent(event, idMap));

  const firstStart = events.find(
    (e): e is Extract<MatchEvent, { type: "match.start" | "set.start" }> =>
      e.type === "match.start" || e.type === "set.start",
  );
  const lineup: MatchRecord["lineup"] = firstStart
    ? { ...firstStart.lineupUs }
    : { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };

  const startedAt = events[0] ? new Date(events[0].at).toISOString() : now;
  const finishedAt = events[events.length - 1]
    ? new Date(events[events.length - 1].at).toISOString()
    : now;

  const match: MatchRecord = {
    id: crypto.randomUUID(),
    teamId: input.teamId,
    opponentId: opponent!.id,
    venue: "home",
    scheduledAt: input.scheduledAt ?? startedAt,
    status: "finished",
    rulesId: input.rulesId,
    rosterIds: input.players
      .map((p) => idMap.get(p.id))
      .filter((id): id is string => Boolean(id)),
    lineup,
    events,
    startedAt,
    finishedAt,
    clearedAt: null,
    notes: "Importado desde Pista rápida",
    updatedAt: now,
    syncedAt: null,
  };

  const revived = new Map(reactivated.map((p) => [p.id, p]));

  mutate((current) => ({
    ...current,
    players: [...current.players.map((p) => revived.get(p.id) ?? p), ...created],
    opponents: newOpponent ? [...current.opponents, newOpponent] : current.opponents,
    matches: [match, ...current.matches],
  }));

  return {
    match,
    opponent: opponent!,
    addedPlayers: created.length,
    adjustedNumbers,
  };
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
 * Crea el club y el equipo base de una cuenta nueva. Cada usuario empieza con
 * su propio club, un equipo y sin plantilla ni rivales.
 */
export function seedIfEmpty(ownerName?: string) {
  const db = readDb();
  if (db.teams.length > 0) return;

  const now = new Date().toISOString();
  const team: Team = {
    id: crypto.randomUUID(),
    name: ownerName?.trim() ? `Equipo de ${ownerName.trim()}` : "Mi equipo",
    category: "Alevín",
    season: "2026-27",
    createdAt: now,
  };
  const club: Club = {
    id: crypto.randomUUID(),
    name: "Mi club",
    createdAt: now,
  };

  writeDb({
    version: 1,
    club,
    activeTeamId: team.id,
    teams: [team],
    players: [],
    opponents: [],
    matches: [],
  });
}
