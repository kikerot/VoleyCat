import { eq } from "drizzle-orm";
import type { MatchEvent } from "@/lib/domain/types";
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
  events: MatchEvent[];
  startedAt: string | null;
  finishedAt: string | null;
  deletedAt?: string | null;
  clearedAt?: string | null;
  notes?: string;
  updatedAt: string;
}

export interface SyncPayload {
  deviceId: string;
  club?: SyncClub | null;
  teams: SyncTeam[];
  players: SyncPlayer[];
  opponents: SyncOpponent[];
  matches: SyncMatch[];
}

/**
 * Sincronización idempotente: inserta o actualiza por id.
 * Se puede llamar tantas veces como haga falta sin duplicar nada.
 */
export async function syncAll(db: Database, payload: SyncPayload, userId: string) {
  const result = { club: 0, teams: 0, players: 0, opponents: 0, matches: 0, events: 0 };
  const ownedTeams = new Set(payload.teams.map((t) => t.id));
  const ownedOpponents = new Set(payload.opponents.map((o) => o.id));

  if (payload.club) {
    const club = payload.club;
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
    result.club = 1;
  }

  for (const team of payload.teams) {
    await db
      .insert(teams)
      .values({
        id: team.id,
        userId,
        name: team.name,
        category: team.category,
        season: team.season,
        coach: team.coach ?? null,
        assistant: team.assistant ?? null,
        links: team.links ?? [],
        createdAt: new Date(team.createdAt),
        updatedAt: new Date(team.createdAt),
      })
      .onConflictDoUpdate({
        target: teams.id,
        set: {
          userId,
          name: team.name,
          category: team.category,
          season: team.season,
          coach: team.coach ?? null,
          assistant: team.assistant ?? null,
          links: team.links ?? [],
        },
      });
    result.teams += 1;
  }

  for (const player of payload.players) {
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
        updatedAt: new Date(player.createdAt),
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
        },
      });
    result.players += 1;
  }

  for (const opponent of payload.opponents) {
    await db
      .insert(opponents)
      .values({
        id: opponent.id,
        userId,
        name: opponent.name,
        logo: opponent.logo ?? null,
        createdAt: new Date(opponent.createdAt),
        updatedAt: new Date(opponent.createdAt),
      })
      .onConflictDoUpdate({
        target: opponents.id,
        set: { userId, name: opponent.name, logo: opponent.logo ?? null },
      });
    result.opponents += 1;
  }

  const playerById = new Map(payload.players.map((p) => [p.id, p]));

  for (const match of payload.matches) {
    // Solo se sincronizan partidos de equipos/rivales del propio usuario.
    if (!ownedTeams.has(match.teamId) || !ownedOpponents.has(match.opponentId)) continue;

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
          status: match.status,
          rulesProfile: rules,
          ourSets: state.setsWon.us,
          theirSets: state.setsWon.them,
          startedAt: match.startedAt ? new Date(match.startedAt) : null,
          finishedAt: match.finishedAt ? new Date(match.finishedAt) : null,
          deletedAt: match.deletedAt ? new Date(match.deletedAt) : null,
          updatedAt: new Date(match.updatedAt),
        },
      });
    result.matches += 1;

    // Pista reseteada: se borran los eventos y estadísticas anteriores antes de
    // volver a insertar el estado actual. El marcador queda a cero.
    if (match.clearedAt) {
      await db.delete(matchEvents).where(eq(matchEvents.matchId, match.id));
      await db.delete(playerMatchStats).where(eq(playerMatchStats.matchId, match.id));
    }

    for (const playerId of match.rosterIds) {
      const player = playerById.get(playerId);
      if (!player) continue;
      await db
        .insert(matchPlayers)
        .values({
          matchId: match.id,
          playerId,
          numberSnapshot: player.number,
          nameSnapshot: player.name,
        })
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
        deviceId: payload.deviceId,
        reversesEventId: event.type === "void" ? event.targetId : null,
      }));
      await db.insert(matchEvents).values(rows).onConflictDoNothing();
      result.events += rows.length;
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

    // Estadísticas por jugadora y partido.
    const stats = computeStats(match.events, rules, Date.now());
    for (const p of stats.players) {
      await db
        .insert(playerMatchStats)
        .values({
          matchId: match.id,
          playerId: p.playerId,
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
        })
        .onConflictDoUpdate({
          target: [playerMatchStats.matchId, playerMatchStats.playerId],
          set: {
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
          },
        });
    }
  }

  return result;
}
