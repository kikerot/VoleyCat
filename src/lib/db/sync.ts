import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { MatchEvent } from "@/lib/domain/types";
import type { TeamCompetition, TeamGender } from "@/lib/domain/competitions";
import { computeStats } from "@/lib/domain/stats";
import { getRules } from "@/lib/domain/rules";
import { replay } from "@/lib/domain/engine";
import type { Database } from "./client";
import {
  clubs,
  matchEvents,
  matchPlayers,
  matches,
  opponents,
  playerMatchStats,
  players,
  sets,
  teams,
} from "./schema";

/* Tipos mínimos del payload: el cliente envía su almacén local. */
export interface SyncTeam {
  id: string;
  name: string;
  category: string;
  /** Clientes antiguos no lo envían; null lo borra. */
  gender?: TeamGender | null;
  /** Clientes antiguos no lo envían; null lo borra. */
  competition?: TeamCompetition | null;
  season: string;
  coach?: string;
  assistant?: string;
  links?: { id: string; label: string; url: string }[];
  createdAt: string;
}

export interface SyncPlayer {
  id: string;
  teamId: string;
  name: string;
  number: number;
  position: string;
  categoryYear?: number | null;
  birthYear?: number | null;
  isLibero: boolean;
  active: boolean;
  createdAt: string;
}

export interface SyncOpponent {
  id: string;
  name: string;
  /** Categoría del equipo al que pertenece. Clientes antiguos no la envían. */
  category?: string | null;
  logo?: string;
  createdAt: string;
}

export interface SyncClub {
  id: string;
  name: string;
  logo?: string;
  locality?: string;
  venue?: string;
  createdAt?: string;
}

export interface SyncMatch {
  id: string;
  teamId: string;
  opponentId: string;
  venue: "home" | "away";
  scheduledAt: string;
  status: "setup" | "live" | "finished" | "cancelled";
  rulesId: string;
  rosterIds: string[];
  lineup?: Record<number, string | null>;
  events: MatchEvent[];
  startedAt: string | null;
  finishedAt: string | null;
  deletedAt?: string | null;
  clearedAt?: string | null;
  notes?: string;
  updatedAt: string;
}

/** Ids borrados en el dispositivo que hay que borrar también en el servidor. */
export interface SyncDeleted {
  teams?: string[];
  players?: string[];
  opponents?: string[];
}

export interface SyncPayload {
  deviceId: string;
  club?: SyncClub | null;
  teams: SyncTeam[];
  players: SyncPlayer[];
  opponents: SyncOpponent[];
  matches: SyncMatch[];
  deleted?: SyncDeleted;
}

/** Registros que no se pudieron guardar: el cliente los mantiene pendientes. */
export interface SyncFailures {
  club: boolean;
  teams: string[];
  players: string[];
  opponents: string[];
  matches: string[];
}

/** Número libre para liberar el dorsal de una jugadora borrada (único por equipo). */
function retiredNumber(): number {
  return -Math.floor(Math.random() * 2_000_000_000) - 1;
}

/**
 * Sincronización idempotente: inserta o actualiza por id.
 * Se puede llamar tantas veces como haga falta sin duplicar nada.
 *
 * Cada registro se guarda por separado: si uno falla (por ejemplo un dorsal
 * repetido) el resto se guarda igual y el fallido se devuelve en `failed` para
 * que el dispositivo lo reintente.
 */
export async function syncAll(db: Database, payload: SyncPayload, userId: string) {
  const result = { club: 0, teams: 0, players: 0, opponents: 0, matches: 0, events: 0, deleted: 0 };
  const failed: SyncFailures = { club: false, teams: [], players: [], opponents: [], matches: [] };

  const attempt = async (label: string, fn: () => Promise<void>): Promise<boolean> => {
    try {
      await fn();
      return true;
    } catch (error) {
      console.error(`[sync] ${label}`, error);
      return false;
    }
  };

  if (payload.club) {
    const club = payload.club;
    const ok = await attempt(`club ${club.id}`, async () => {
      await db
        .insert(clubs)
        .values({
          id: club.id,
          userId,
          name: club.name,
          logo: club.logo ?? null,
          locality: club.locality ?? null,
          venue: club.venue ?? null,
          createdAt: club.createdAt ? new Date(club.createdAt) : new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: clubs.userId,
          set: {
            name: club.name,
            logo: club.logo ?? null,
            locality: club.locality ?? null,
            venue: club.venue ?? null,
            updatedAt: new Date(),
          },
        });
    });
    if (ok) result.club = 1;
    else failed.club = true;
  }

  for (const team of payload.teams) {
    const ok = await attempt(`team ${team.id}`, async () => {
      const rows = await db
        .insert(teams)
        .values({
          id: team.id,
          userId,
          name: team.name,
          category: team.category,
          gender: team.gender ?? null,
          competition: team.competition ?? null,
          season: team.season,
          coach: team.coach ?? null,
          assistant: team.assistant ?? null,
          links: team.links ?? [],
          createdAt: new Date(team.createdAt),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: teams.id,
          set: {
            userId,
            name: team.name,
            category: team.category,
            // Una versión antigua de la app no envía estos campos: se conservan los guardados.
            gender: team.gender === undefined ? sql`${teams.gender}` : team.gender,
            competition: team.competition === undefined ? sql`${teams.competition}` : team.competition,
            season: team.season,
            coach: team.coach ?? null,
            assistant: team.assistant ?? null,
            links: team.links ?? [],
            deletedAt: null,
            updatedAt: new Date(),
          },
          // Nunca se pisa un equipo de otra cuenta.
          setWhere: or(eq(teams.userId, userId), isNull(teams.userId)),
        })
        .returning({ id: teams.id });
      if (rows.length === 0) throw new Error("equipo de otra cuenta");
    });
    if (ok) result.teams += 1;
    else failed.teams.push(team.id);
  }

  // Ownership real según la base de datos (no según lo que diga el cliente).
  const ownedTeamRows = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.userId, userId));
  const ownedTeams = new Set(ownedTeamRows.map((t) => t.id));

  // Los borrados van antes que las altas para liberar dorsales.
  result.deleted += await applyDeletions(db, payload.deleted, userId, ownedTeams);

  for (const player of payload.players) {
    if (!ownedTeams.has(player.teamId)) {
      failed.players.push(player.id);
      continue;
    }
    const ok = await attempt(`player ${player.id}`, async () => {
      // Una jugadora borrada que aún ocupe ese dorsal lo libera.
      await db
        .update(players)
        .set({ number: retiredNumber() })
        .where(
          and(
            eq(players.teamId, player.teamId),
            eq(players.number, player.number),
            isNotNull(players.deletedAt),
          ),
        );
      await db
        .insert(players)
        .values({
          id: player.id,
          teamId: player.teamId,
          name: player.name,
          number: player.number,
          position: player.position,
          categoryYear: player.categoryYear ?? null,
          birthYear: player.birthYear ?? null,
          isLibero: player.isLibero,
          active: player.active,
          createdAt: new Date(player.createdAt),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: players.id,
          set: {
            name: player.name,
            number: player.number,
            position: player.position,
            categoryYear: player.categoryYear ?? null,
            birthYear: player.birthYear ?? null,
            isLibero: player.isLibero,
            active: player.active,
            deletedAt: null,
            updatedAt: new Date(),
          },
          setWhere: eq(players.teamId, player.teamId),
        });
    });
    if (ok) result.players += 1;
    else failed.players.push(player.id);
  }

  for (const opponent of payload.opponents) {
    const ok = await attempt(`opponent ${opponent.id}`, async () => {
      const rows = await db
        .insert(opponents)
        .values({
          id: opponent.id,
          userId,
          name: opponent.name,
          category: opponent.category ?? null,
          logo: opponent.logo ?? null,
          createdAt: new Date(opponent.createdAt),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: opponents.id,
          set: {
            userId,
            name: opponent.name,
            // Una versión antigua de la app no envía categoría: se conserva la guardada.
            category: opponent.category ?? sql`${opponents.category}`,
            logo: opponent.logo ?? null,
            deletedAt: null,
            updatedAt: new Date(),
          },
          setWhere: or(eq(opponents.userId, userId), isNull(opponents.userId)),
        })
        .returning({ id: opponents.id });
      if (rows.length === 0) throw new Error("rival de otra cuenta");
    });
    if (ok) result.opponents += 1;
    else failed.opponents.push(opponent.id);
  }

  const ownedOpponentRows = await db
    .select({ id: opponents.id })
    .from(opponents)
    .where(eq(opponents.userId, userId));
  const ownedOpponents = new Set(ownedOpponentRows.map((o) => o.id));

  for (const match of payload.matches) {
    // Solo se sincronizan partidos de equipos/rivales del propio usuario.
    if (!ownedTeams.has(match.teamId) || !ownedOpponents.has(match.opponentId)) {
      failed.matches.push(match.id);
      continue;
    }
    const ok = await attempt(`match ${match.id}`, async () => {
      result.events += await syncMatch(db, match, userId, payload.deviceId);
    });
    if (ok) result.matches += 1;
    else failed.matches.push(match.id);
  }

  return { ...result, failed };
}

async function syncMatch(db: Database, match: SyncMatch, userId: string, deviceId: string) {
  const existing = await db
    .select({ userId: matches.userId })
    .from(matches)
    .where(eq(matches.id, match.id));
  if (existing[0] && existing[0].userId && existing[0].userId !== userId) {
    throw new Error("partido de otra cuenta");
  }

  const rules = getRules(match.rulesId);
  const state = replay(match.events, rules);

  await db
    .insert(matches)
    .values({
      id: match.id,
      userId,
      teamId: match.teamId,
      opponentId: match.opponentId,
      venue: match.venue,
      scheduledAt: new Date(match.scheduledAt),
      status: match.status,
      rulesProfile: rules,
      ourSets: state.setsWon.us,
      theirSets: state.setsWon.them,
      startedAt: match.startedAt ? new Date(match.startedAt) : null,
      finishedAt: match.finishedAt ? new Date(match.finishedAt) : null,
      deletedAt: match.deletedAt ? new Date(match.deletedAt) : null,
      notes: match.notes ?? null,
      updatedAt: new Date(match.updatedAt),
    })
    .onConflictDoUpdate({
      target: matches.id,
      set: {
        userId,
        teamId: match.teamId,
        opponentId: match.opponentId,
        venue: match.venue,
        scheduledAt: new Date(match.scheduledAt),
        status: match.status,
        rulesProfile: rules,
        ourSets: state.setsWon.us,
        theirSets: state.setsWon.them,
        startedAt: match.startedAt ? new Date(match.startedAt) : null,
        finishedAt: match.finishedAt ? new Date(match.finishedAt) : null,
        deletedAt: match.deletedAt ? new Date(match.deletedAt) : null,
        notes: match.notes ?? null,
        updatedAt: new Date(match.updatedAt),
      },
    });

  // Pista reseteada (o eventos que ya no están en el dispositivo): el flujo
  // del servidor se alinea con el del dispositivo.
  const eventIds = new Set(match.events.map((e) => e.id));
  const serverEvents = await db
    .select({ id: matchEvents.id })
    .from(matchEvents)
    .where(eq(matchEvents.matchId, match.id));
  const stale = serverEvents.filter((e) => !eventIds.has(e.id)).map((e) => e.id);
  if (match.clearedAt || stale.length > 0) {
    if (stale.length > 0) {
      await db.delete(matchEvents).where(inArray(matchEvents.id, stale));
    }
    await db.delete(playerMatchStats).where(eq(playerMatchStats.matchId, match.id));
  }

  // Convocatoria: se reemplaza por la actual del dispositivo.
  const roster = match.rosterIds.length > 0
    ? await db
        .select({ id: players.id, name: players.name, number: players.number })
        .from(players)
        .where(and(eq(players.teamId, match.teamId), inArray(players.id, match.rosterIds)))
    : [];
  await db.delete(matchPlayers).where(eq(matchPlayers.matchId, match.id));
  if (roster.length > 0) {
    await db
      .insert(matchPlayers)
      .values(
        roster.map((p) => ({
          matchId: match.id,
          playerId: p.id,
          numberSnapshot: p.number,
          nameSnapshot: p.name,
        })),
      )
      .onConflictDoNothing();
  }

  // Eventos: append-only, idempotente por id.
  if (match.events.length > 0) {
    const rows = match.events.map((event) => ({
      id: event.id,
      matchId: match.id,
      seq: event.seq,
      type: event.type,
      payload: event as unknown as Record<string, unknown>,
      occurredAt: new Date(event.at),
      deviceId,
      reversesEventId: event.type === "void" ? event.targetId : null,
    }));
    await db.insert(matchEvents).values(rows).onConflictDoNothing();
  }

  // Sets consolidados.
  await db.delete(sets).where(eq(sets.matchId, match.id));
  if (state.history.length > 0) {
    await db.insert(sets).values(
      state.history.map((s) => ({
        matchId: match.id,
        number: s.number,
        startedAt: s.startedAt ? new Date(s.startedAt) : null,
        endedAt: s.endedAt ? new Date(s.endedAt) : null,
        durationMs: s.durationMs,
        ourScore: s.ourScore,
        theirScore: s.theirScore,
        winner: s.winner,
        lineupUs: s.lineupUs,
      })),
    );
  }

  // Estadísticas por jugadora y partido (solo jugadoras guardadas en servidor).
  const knownPlayers = new Set(roster.map((p) => p.id));
  const stats = computeStats(match.events, rules, Date.now());
  for (const p of stats.players) {
    if (!knownPlayers.has(p.playerId)) continue;
    const values = {
      setsPlayed: p.setsPlayed,
      setsStarted: p.setsStarted,
      timeOnCourtMs: p.timeOnCourtMs,
      points: p.points,
      servesTotal: p.servesTotal,
      servesGood: p.servesGood,
      servesBad: p.servesBad,
      aces: p.aces,
      subsIn: p.subsIn,
      subsOut: p.subsOut,
      updatedAt: new Date(),
    };
    await db
      .insert(playerMatchStats)
      .values({ matchId: match.id, playerId: p.playerId, ...values })
      .onConflictDoUpdate({
        target: [playerMatchStats.matchId, playerMatchStats.playerId],
        set: values,
      });
  }

  return match.events.length;
}

/**
 * Borrados hechos en el dispositivo. Se marcan con `deleted_at` (y la jugadora
 * libera su dorsal) para no romper partidos antiguos que las referencian.
 */
async function applyDeletions(
  db: Database,
  deleted: SyncDeleted | undefined,
  userId: string,
  ownedTeams: Set<string>,
) {
  if (!deleted) return 0;
  const now = new Date();
  let count = 0;

  const teamIds = (deleted.teams ?? []).filter((id) => ownedTeams.has(id));
  if (teamIds.length > 0) {
    await db
      .update(teams)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(teams.userId, userId), inArray(teams.id, teamIds)));
    count += teamIds.length;
  }

  const playerIds = deleted.players ?? [];
  if (playerIds.length > 0 && ownedTeams.size > 0) {
    const rows = await db
      .select({ id: players.id })
      .from(players)
      .where(and(inArray(players.id, playerIds), inArray(players.teamId, [...ownedTeams])));
    for (const row of rows) {
      await db
        .update(players)
        .set({ deletedAt: now, updatedAt: now, active: false, number: retiredNumber() })
        .where(eq(players.id, row.id));
      count += 1;
    }
  }

  const opponentIds = deleted.opponents ?? [];
  if (opponentIds.length > 0) {
    await db
      .update(opponents)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(opponents.userId, userId), inArray(opponents.id, opponentIds)));
    count += opponentIds.length;
  }

  return count;
}

/* -------------------------------------------------------------------------- */
/*  Lectura: el almacén completo de una cuenta                                */
/* -------------------------------------------------------------------------- */

export interface UserSnapshot {
  club: SyncClub | null;
  teams: SyncTeam[];
  players: SyncPlayer[];
  opponents: SyncOpponent[];
  matches: (Omit<SyncMatch, "clearedAt"> & {
    lineup: Record<number, string | null>;
  })[];
}

const EMPTY_LINEUP: Record<number, string | null> = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };

/** Devuelve todo lo que la cuenta tiene guardado en Postgres. */
export async function loadUserData(db: Database, userId: string): Promise<UserSnapshot> {
  const [clubRow] = await db.select().from(clubs).where(eq(clubs.userId, userId));

  const teamRows = await db
    .select()
    .from(teams)
    .where(and(eq(teams.userId, userId), isNull(teams.deletedAt)))
    .orderBy(asc(teams.createdAt));
  const teamIds = teamRows.map((t) => t.id);

  const playerRows = teamIds.length
    ? await db
        .select()
        .from(players)
        .where(and(inArray(players.teamId, teamIds), isNull(players.deletedAt)))
        .orderBy(asc(players.number))
    : [];

  const opponentRows = await db
    .select()
    .from(opponents)
    .where(and(eq(opponents.userId, userId), isNull(opponents.deletedAt)))
    .orderBy(asc(opponents.createdAt));

  const matchRows = await db.select().from(matches).where(eq(matches.userId, userId));
  const matchIds = matchRows.map((m) => m.id);

  const eventRows = matchIds.length
    ? await db
        .select({ matchId: matchEvents.matchId, payload: matchEvents.payload })
        .from(matchEvents)
        .where(inArray(matchEvents.matchId, matchIds))
        .orderBy(asc(matchEvents.matchId), asc(matchEvents.seq))
    : [];
  const eventsByMatch = new Map<string, MatchEvent[]>();
  for (const row of eventRows) {
    const list = eventsByMatch.get(row.matchId) ?? [];
    list.push(row.payload as unknown as MatchEvent);
    eventsByMatch.set(row.matchId, list);
  }

  const rosterRows = matchIds.length
    ? await db
        .select({ matchId: matchPlayers.matchId, playerId: matchPlayers.playerId })
        .from(matchPlayers)
        .where(inArray(matchPlayers.matchId, matchIds))
    : [];
  const rosterByMatch = new Map<string, string[]>();
  for (const row of rosterRows) {
    const list = rosterByMatch.get(row.matchId) ?? [];
    list.push(row.playerId);
    rosterByMatch.set(row.matchId, list);
  }

  const iso = (d: Date | null) => (d ? d.toISOString() : null);

  return {
    club: clubRow
      ? {
          id: clubRow.id,
          name: clubRow.name,
          logo: clubRow.logo ?? undefined,
          locality: clubRow.locality ?? undefined,
          venue: clubRow.venue ?? undefined,
          createdAt: clubRow.createdAt.toISOString(),
        }
      : null,
    teams: teamRows.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      gender: (t.gender as TeamGender | null) ?? null,
      competition: t.competition ?? null,
      season: t.season,
      coach: t.coach ?? undefined,
      assistant: t.assistant ?? undefined,
      links: t.links ?? [],
      createdAt: t.createdAt.toISOString(),
    })),
    players: playerRows.map((p) => ({
      id: p.id,
      teamId: p.teamId,
      name: p.name,
      number: p.number,
      position: p.position ?? "polivalente",
      categoryYear: p.categoryYear,
      birthYear: p.birthYear,
      isLibero: p.isLibero,
      active: p.active,
      createdAt: p.createdAt.toISOString(),
    })),
    opponents: opponentRows.map((o) => ({
      id: o.id,
      name: o.name,
      category: o.category,
      logo: o.logo ?? undefined,
      createdAt: o.createdAt.toISOString(),
    })),
    matches: matchRows
      .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime())
      .map((m) => {
        const events = eventsByMatch.get(m.id) ?? [];
        const firstStart = events.find(
          (e): e is Extract<MatchEvent, { type: "match.start" | "set.start" }> =>
            e.type === "match.start" || e.type === "set.start",
        );
        return {
          id: m.id,
          teamId: m.teamId,
          opponentId: m.opponentId,
          venue: m.venue,
          scheduledAt: m.scheduledAt.toISOString(),
          status: m.status,
          rulesId: (m.rulesProfile as { id?: string } | null)?.id ?? "",
          rosterIds: rosterByMatch.get(m.id) ?? [],
          lineup: firstStart ? { ...firstStart.lineupUs } : { ...EMPTY_LINEUP },
          events,
          startedAt: iso(m.startedAt),
          finishedAt: iso(m.finishedAt),
          deletedAt: iso(m.deletedAt),
          notes: m.notes ?? undefined,
          updatedAt: m.updatedAt.toISOString(),
        };
      }),
  };
}
