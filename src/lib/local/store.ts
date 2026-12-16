"use client";

import { useSyncExternalStore } from "react";
import { ZONES } from "@/lib/domain/types";
import type { MatchEvent, MatchStatus, Venue } from "@/lib/domain/types";
import type { PlayerPosition } from "@/lib/domain/roster";
import type { TeamCompetition, TeamGender } from "@/lib/domain/competitions";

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
  /** Categoría por edad (Alevín, Cadete…). Los equipos de la misma categoría comparten rivales. */
  category: string;
  /** Femenino o masculino. Vacío en equipos creados antes del selector. */
  gender?: TeamGender | null;
  /** Nivel, competición, provincia y grupo en los que juega. */
  competition?: TeamCompetition | null;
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
  /**
   * Categoría del equipo al que pertenece el rival (p. ej. "Cadete"). Los
   * equipos de la misma categoría comparten rivales; el resto no los ve.
   * Vacía solo en datos antiguos aún sin asignar.
   */
  category?: string | null;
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
  "Júnior",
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

/* -------------------------------------------------------------------------- */
/*  Persistencia                                                              */
/* -------------------------------------------------------------------------- */
/*
 * Con sesión iniciada la fuente de verdad es Postgres (Supabase):
 *  - Al entrar se descargan todos los datos de la cuenta (`hydrateFromServer`).
 *  - Cada cambio se apunta en una cola de salida y se sube enseguida
 *    (ver src/lib/local/sync.ts), incluidas las acciones de la pista.
 *  - En el dispositivo solo se guarda esa cola mientras no se ha podido subir
 *    (sin red en el pabellón, servidor caído…). Al subirse, se vacía.
 *
 * Solo si el servidor no tiene base de datos configurada (desarrollo sin
 * Postgres) se guarda el almacén completo en el dispositivo, como antes.
 * La pista pública no usa este almacén: va en src/lib/local/guest.ts.
 */

/** Almacén completo antiguo (o modo sin servidor). */
const LEGACY_PREFIX = "voley.db.v1";
/** Cambios pendientes de subir al servidor. */
const OUTBOX_PREFIX = "voley.outbox.v1";
/** Preferencia de interfaz: equipo seleccionado. */
const ACTIVE_TEAM_PREFIX = "voley.activeTeam.v1";
const EVENT = "voley:db";

const EMPTY: Db = { version: 1, teams: [], players: [], opponents: [], matches: [] };

/** idle: sin sesión · loading: descargando · ready: datos del servidor · offline: sin servidor. */
export type DbStatus = "idle" | "loading" | "ready" | "offline";

type SyncedKind = "teams" | "players" | "opponents" | "matches";
type DeletableKind = "teams" | "players" | "opponents";

export interface Outbox {
  club: Club | null;
  teams: Record<string, Team>;
  players: Record<string, Player>;
  opponents: Record<string, Opponent>;
  matches: Record<string, MatchRecord>;
  deleted: Record<DeletableKind, string[]>;
}

function emptyOutbox(): Outbox {
  return {
    club: null,
    teams: {},
    players: {},
    opponents: {},
    matches: {},
    deleted: { teams: [], players: [], opponents: [] },
  };
}

let cache: Db | null = null;
/** Cada cuenta tiene su propio almacén. */
let activeUserId: string | null = null;
let status: DbStatus = "idle";
/** "local" solo cuando el servidor no tiene base de datos configurada. */
let mode: "server" | "local" = "server";
let outbox: Outbox = emptyOutbox();
let changeListener: (() => void) | null = null;

function key(prefix: string): string | null {
  return activeUserId ? `${prefix}.${activeUserId}` : null;
}

function readJson<T>(storageKey: string | null): T | null {
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storageKey: string | null, value: unknown) {
  if (!storageKey || typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(storageKey);
    else window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // sin persistencia local: el cambio sigue en memoria y en la cola
  }
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function outboxSize(box: Outbox = outbox): number {
  return (
    (box.club ? 1 : 0) +
    Object.keys(box.teams).length +
    Object.keys(box.players).length +
    Object.keys(box.opponents).length +
    Object.keys(box.matches).length +
    box.deleted.teams.length +
    box.deleted.players.length +
    box.deleted.opponents.length
  );
}

function persistOutbox() {
  writeJson(key(OUTBOX_PREFIX), outboxSize() > 0 ? outbox : null);
}

/** Se llama tras cada cambio local (la sincronización se engancha aquí). */
export function setChangeListener(listener: (() => void) | null) {
  changeListener = listener;
}

/** Cambia el usuario activo (al entrar o salir). Reinicia la caché. */
export function setActiveUser(userId: string | null) {
  if (activeUserId === userId) return;
  activeUserId = userId;
  cache = null;
  mode = "server";
  status = userId ? "loading" : "idle";
  outbox = (userId ? readJson<Outbox>(key(OUTBOX_PREFIX)) : null) ?? emptyOutbox();
  notify();
}

export function getActiveUser(): string | null {
  return activeUserId;
}

export function getDbStatus(): DbStatus {
  return status;
}

export function readDb(): Db {
  return cache ?? EMPTY;
}

/** Registra en la cola de salida lo que cambia entre dos versiones del almacén. */
function trackChanges(prev: Db, next: Db) {
  if (next.club && next.club !== prev.club) outbox.club = next.club;

  const kinds: SyncedKind[] = ["teams", "players", "opponents", "matches"];
  for (const kind of kinds) {
    const before = new Map<string, unknown>(prev[kind].map((item) => [item.id, item]));
    const pending = outbox[kind] as Record<string, unknown>;
    for (const item of next[kind]) {
      if (before.get(item.id) !== item) {
        pending[item.id] = item;
        if (kind !== "matches") {
          outbox.deleted[kind] = outbox.deleted[kind].filter((id) => id !== item.id);
        }
      }
      before.delete(item.id);
    }
    // Lo que ya no está se ha borrado (los partidos usan soft delete).
    for (const id of before.keys()) {
      delete pending[id];
      if (kind !== "matches" && !outbox.deleted[kind].includes(id)) {
        outbox.deleted[kind].push(id);
      }
    }
  }
}

function writeDb(next: Db, options: { track?: boolean } = {}) {
  if (!activeUserId) return;
  const prev = readDb();
  cache = next;
  if (next.activeTeamId !== prev.activeTeamId) {
    writeJson(key(ACTIVE_TEAM_PREFIX), next.activeTeamId ?? null);
  }
  if (mode === "local") {
    writeJson(key(LEGACY_PREFIX), next);
  } else if (options.track !== false) {
    trackChanges(prev, next);
    persistOutbox();
    changeListener?.();
  }
  notify();
}

export function mutate(fn: (db: Db) => Db) {
  writeDb(fn(readDb()));
}

/** Copia de lo pendiente de subir, para enviarla al servidor. */
export function takeOutbox(): Outbox {
  return {
    club: outbox.club,
    teams: { ...outbox.teams },
    players: { ...outbox.players },
    opponents: { ...outbox.opponents },
    matches: { ...outbox.matches },
    deleted: {
      teams: [...outbox.deleted.teams],
      players: [...outbox.deleted.players],
      opponents: [...outbox.deleted.opponents],
    },
  };
}

export interface OutboxFailures {
  club: boolean;
  teams: string[];
  players: string[];
  opponents: string[];
  matches: string[];
}

/**
 * El servidor ha guardado `sent`: se quita de la cola salvo lo que haya
 * cambiado mientras tanto o lo que el servidor haya rechazado.
 */
export function acknowledgeOutbox(sent: Outbox, failed: OutboxFailures) {
  if (sent.club && !failed.club && outbox.club === sent.club) outbox.club = null;

  const kinds: SyncedKind[] = ["teams", "players", "opponents", "matches"];
  for (const kind of kinds) {
    const pending = outbox[kind] as Record<string, unknown>;
    const done = sent[kind] as Record<string, unknown>;
    const rejected = new Set(failed[kind]);
    for (const [id, item] of Object.entries(done)) {
      if (!rejected.has(id) && pending[id] === item) delete pending[id];
    }
  }
  const deletable: DeletableKind[] = ["teams", "players", "opponents"];
  for (const kind of deletable) {
    const done = new Set(sent.deleted[kind]);
    outbox.deleted[kind] = outbox.deleted[kind].filter((id) => !done.has(id));
  }
  persistOutbox();

  // Marca los partidos como guardados sin volver a encolarlos.
  const now = new Date().toISOString();
  const syncedIds = new Set(
    Object.keys(sent.matches).filter((id) => !failed.matches.includes(id) && !outbox.matches[id]),
  );
  if (syncedIds.size > 0 && cache) {
    writeDb(
      {
        ...cache,
        matches: cache.matches.map((m) =>
          syncedIds.has(m.id) ? { ...m, syncedAt: now, clearedAt: null } : m,
        ),
      },
      { track: false },
    );
  } else {
    notify();
  }
}

/** Datos de la cuenta tal y como los devuelve GET /api/sync. */
export interface ServerSnapshot {
  club: Club | null;
  teams: Team[];
  players: Player[];
  opponents: Opponent[];
  matches: Omit<MatchRecord, "syncedAt" | "clearedAt">[];
}

function mergeById<T extends { id: string }>(
  base: T[],
  pending: Record<string, T>,
  deleted: string[] = [],
): T[] {
  const removed = new Set(deleted);
  const seen = new Set<string>();
  const merged = base
    .filter((item) => !removed.has(item.id))
    .map((item) => {
      seen.add(item.id);
      return pending[item.id] ?? item;
    });
  for (const item of Object.values(pending)) {
    if (!seen.has(item.id) && !removed.has(item.id)) merged.push(item);
  }
  return merged;
}

/**
 * Datos antiguos guardados solo en este navegador (versiones anteriores de la
 * app). Se pasan a la cola de salida para subirlos a Supabase y se borran.
 */
function adoptLegacyStore(snapshot: ServerSnapshot) {
  const legacy = readJson<Db>(key(LEGACY_PREFIX));
  if (!legacy) return;

  const has = <T extends { id: string }>(list: T[]) => new Set(list.map((i) => i.id));
  const serverTeams = has(snapshot.teams);
  const serverPlayers = has(snapshot.players);
  const serverOpponents = has(snapshot.opponents);
  const serverMatches = new Map(snapshot.matches.map((m) => [m.id, m]));

  if (legacy.club && !snapshot.club) outbox.club = legacy.club;
  for (const team of legacy.teams ?? []) {
    if (!serverTeams.has(team.id)) outbox.teams[team.id] = team;
  }
  for (const player of legacy.players ?? []) {
    if (!serverPlayers.has(player.id)) outbox.players[player.id] = player;
  }
  for (const opponent of legacy.opponents ?? []) {
    if (!serverOpponents.has(opponent.id)) outbox.opponents[opponent.id] = opponent;
  }
  for (const match of legacy.matches ?? []) {
    const remote = serverMatches.get(match.id);
    if (!remote || remote.events.length < match.events.length) {
      outbox.matches[match.id] = match;
    }
  }
  persistOutbox();
  writeJson(key(LEGACY_PREFIX), null);
}

/** Carga los datos de la cuenta desde el servidor, con lo pendiente encima. */
export function hydrateFromServer(userId: string, snapshot: ServerSnapshot) {
  if (activeUserId !== userId) return;
  mode = "server";
  adoptLegacyStore(snapshot);

  const matches: MatchRecord[] = snapshot.matches.map((m) => ({
    ...m,
    clearedAt: null,
    syncedAt: m.updatedAt,
  }));
  const teams = mergeById(snapshot.teams, outbox.teams, outbox.deleted.teams);
  const preferred = readJson<string>(key(ACTIVE_TEAM_PREFIX));

  cache = {
    version: 1,
    club: outbox.club ?? snapshot.club,
    activeTeamId: teams.some((t) => t.id === preferred) ? preferred : (teams[0]?.id ?? null),
    teams,
    players: mergeById(snapshot.players, outbox.players, outbox.deleted.players),
    opponents: mergeById(snapshot.opponents, outbox.opponents, outbox.deleted.opponents),
    matches: mergeById(matches, outbox.matches),
  };
  status = "ready";
  notify();
  if (outboxSize() > 0) changeListener?.();
}

/**
 * El servidor no responde: se trabaja con lo pendiente en este dispositivo y
 * se reintenta la descarga más tarde.
 */
export function markServerUnavailable(userId: string) {
  if (activeUserId !== userId) return;
  if (status === "ready") return;
  cache = {
    version: 1,
    club: outbox.club,
    activeTeamId: Object.keys(outbox.teams)[0] ?? null,
    teams: Object.values(outbox.teams),
    players: Object.values(outbox.players),
    opponents: Object.values(outbox.opponents),
    matches: Object.values(outbox.matches),
  };
  status = "offline";
  notify();
}

/** Sin base de datos en el servidor: todo vive en el dispositivo, como antes. */
export function enableLocalOnlyStore(userId: string) {
  if (activeUserId !== userId) return;
  mode = "local";
  cache = readJson<Db>(key(LEGACY_PREFIX)) ?? EMPTY;
  status = "ready";
  notify();
}

function subscribe(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

export function useDb(): Db {
  return useSyncExternalStore(subscribe, readDb, () => EMPTY);
}

export function useDbStatus(): DbStatus {
  return useSyncExternalStore(subscribe, getDbStatus, () => "idle" as DbStatus);
}

/* -------------------------------------------------------------------------- */
/*  Operaciones                                                               */
/* -------------------------------------------------------------------------- */

export interface TeamCategoryInput {
  category: string;
  gender?: TeamGender | null;
  competition?: TeamCompetition | null;
}

export function createTeam(
  name: string,
  category: string | TeamCategoryInput = "Alevín",
  season = "2026-27",
): Team {
  const info: TeamCategoryInput = typeof category === "string" ? { category } : category;
  const team: Team = {
    id: crypto.randomUUID(),
    name: name.trim(),
    category: info.category,
    ...(info.gender ? { gender: info.gender } : {}),
    ...(info.competition ? { competition: info.competition } : {}),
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

/** Edita nombre y categoría (categoría, sexo, competición, provincia y grupo) de un equipo. */
export function updateTeam(id: string, input: { name: string } & TeamCategoryInput) {
  mutate((db) => ({
    ...db,
    teams: db.teams.map((t) =>
      t.id === id
        ? {
            ...t,
            name: input.name.trim() || t.name,
            category: input.category,
            gender: input.gender ?? null,
            competition: input.competition ?? null,
          }
        : t,
    ),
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

/** ¿El partido se ha empezado a jugar? (en juego, terminado o con acciones anotadas). */
export function isPlayedMatch(match: MatchRecord): boolean {
  return !match.deletedAt && (match.status === "live" || match.status === "finished" || match.events.length > 0);
}

/** Partidos jugados por un equipo. Un equipo con partidos jugados no se puede eliminar. */
export function teamPlayedMatches(db: Db, teamId: string): number {
  return db.matches.filter((m) => m.teamId === teamId && isPlayedMatch(m)).length;
}

/**
 * Elimina un equipo sin partidos jugados, con su plantilla y sus partidos
 * sin empezar. Devuelve false si tiene partidos jugados.
 */
export function deleteTeam(id: string): boolean {
  if (teamPlayedMatches(readDb(), id) > 0) return false;
  const now = new Date().toISOString();
  mutate((db) => {
    const teams = db.teams.filter((t) => t.id !== id);
    return {
      ...db,
      teams,
      players: db.players.filter((p) => p.teamId !== id),
      matches: db.matches.map((m) =>
        m.teamId === id && !m.deletedAt ? { ...m, deletedAt: now, updatedAt: now, syncedAt: null } : m,
      ),
      activeTeamId: db.activeTeamId === id ? (teams[0]?.id ?? null) : db.activeTeamId,
    };
  });
  return true;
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

/** Clave para comparar categorías sin depender de mayúsculas ni tildes. */
export function categoryKey(category: string | null | undefined): string {
  return (category ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es");
}

/** ¿El rival pertenece a la categoría del equipo? */
export function isTeamOpponent(opponent: Opponent, team: Pick<Team, "category">): boolean {
  return categoryKey(opponent.category) === categoryKey(team.category);
}

/**
 * Rivales de un equipo: los de su categoría (compartidos con los demás equipos
 * de la misma categoría, p. ej. Cadete A y Cadete B).
 */
export function teamOpponents(db: Db, team: Pick<Team, "category">): Opponent[] {
  return db.opponents
    .filter((o) => isTeamOpponent(o, team))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Rivales de datos antiguos que aún no tienen categoría asignada. */
export function uncategorizedOpponents(db: Db): Opponent[] {
  return db.opponents
    .filter((o) => !categoryKey(o.category))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function createOpponent(name: string, category: string, logo?: string): Opponent {
  const opponent: Opponent = {
    id: crypto.randomUUID(),
    name: name.trim(),
    category,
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

export function setOpponentCategory(id: string, category: string) {
  mutate((db) => ({
    ...db,
    opponents: db.opponents.map((o) => (o.id === id ? { ...o, category } : o)),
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
  const current = readDb().matches.find((m) => m.id === matchId);
  // Sin cambios reales (p. ej. al abrir la pista) no se vuelve a subir nada.
  if (
    current &&
    current.status === status &&
    current.events.length === events.length &&
    current.events[current.events.length - 1]?.id === events[events.length - 1]?.id
  ) {
    return;
  }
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
  let opponent = db.opponents.find(
    (o) => isTeamOpponent(o, team) && o.name.trim().toLocaleLowerCase("es") === rivalKey,
  );
  const newOpponent: Opponent | null = opponent
    ? null
    : {
        id: crypto.randomUUID(),
        name: input.opponentName.trim() || "Rival",
        category: team.category,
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
  // Solo con los datos del servidor ya cargados: así nunca se crea un equipo
  // de ejemplo encima de una cuenta que ya tiene datos.
  if (status !== "ready") return;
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

  mutate((current) => ({
    ...current,
    club: current.club ?? club,
    activeTeamId: team.id,
    teams: [team],
  }));
}
