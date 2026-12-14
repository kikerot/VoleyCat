import { replay, rotateLineup } from "./engine";
import type { MatchEvent, MatchState, Side, Zone } from "./types";
import { ZONES } from "./types";
import type { RulesProfile } from "./rules";

export interface PlayerInterval {
  set: number;
  start: number;
  end: number;
}

export interface PlayerStats {
  playerId: string;
  setsPlayed: number;
  setsStarted: number;
  timeOnCourtMs: number;
  intervals: PlayerInterval[];
  points: number;
  servesTotal: number;
  servesGood: number;
  servesBad: number;
  aces: number;
  subsIn: number;
  subsOut: number;
}

export interface TeamStats {
  points: number;
  /** Suma de puntos de todos los sets (incluido el que está en juego). */
  totalPoints: number;
  totalPointsThem: number;
  servesTotal: number;
  servesGood: number;
  servesBad: number;
  aces: number;
  serveEfficiency: number;
  sets: {
    number: number;
    ourScore: number;
    theirScore: number;
    durationMs: number;
    winner: Side | null;
  }[];
  totalDurationMs: number;
  players: PlayerStats[];
  /** Sextetos iniciales y cuántas veces se repite cada uno. */
  lineups: { signature: string; zones: Record<Zone, string | null>; count: number }[];
}

export function emptyPlayerStats(playerId: string): PlayerStats {
  return {
    playerId,
    setsPlayed: 0,
    setsStarted: 0,
    timeOnCourtMs: 0,
    intervals: [],
    points: 0,
    servesTotal: 0,
    servesGood: 0,
    servesBad: 0,
    aces: 0,
    subsIn: 0,
    subsOut: 0,
  };
}

/**
 * Estadísticas derivadas del flujo de eventos. Nada se guarda a mano:
 * si se anula un evento, las estadísticas se recalculan solas.
 */
export function computeStats(
  events: MatchEvent[],
  rules: RulesProfile,
  now: number = 0,
): TeamStats {
  const state = replay(events, rules);
  // Si no hay reloj vivo, se usa el último evento como referencia temporal.
  const clock = now > 0 ? now : (events[events.length - 1]?.at ?? 0);
  const voided = new Set(
    events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
  );
  const live = events.filter((e) => e.type !== "void" && !voided.has(e.id));

  const players = new Map<string, PlayerStats>();
  const get = (id: string) => {
    let p = players.get(id);
    if (!p) {
      p = emptyPlayerStats(id);
      players.set(id, p);
    }
    return p;
  };

  // Sets cerrados + set en curso (si aún no está en el historial).
  const sets = [...state.history];
  if (
    state.currentSet >= 1 &&
    state.status !== "finished" &&
    !sets.some((s) => s.number === state.currentSet)
  ) {
    sets.push({
      number: state.currentSet,
      ourScore: state.score.us,
      theirScore: state.score.them,
      winner: null,
      startedAt: state.setStartedAt,
      endedAt: state.setEndedAt ?? clock,
      durationMs: state.setStartedAt ? (state.setEndedAt ?? clock) - state.setStartedAt : 0,
      lineupUs: state.lineups.us,
    });
  }

  for (const set of sets) {
    if (!set.startedAt) continue;
    const end = Math.min(set.endedAt ?? clock, clock);
    const tracker = state.subs[set.number];
    const lineup = tracker?.starterLineup ?? set.lineupUs;

    // Intervalos abiertos: jugadora -> inicio
    const open = new Map<string, number>();
    const playedThisSet = new Set<string>();

    for (const zone of ZONES) {
      const id = lineup[zone];
      if (!id) continue;
      open.set(id, set.startedAt);
      playedThisSet.add(id);
      const p = get(id);
      p.setsStarted += 1;
    }

    const setSubs = live
      .filter(
        (e): e is Extract<MatchEvent, { type: "substitution" }> =>
          e.type === "substitution" && e.at >= set.startedAt! && e.at <= end,
      )
      .sort((a, b) => a.seq - b.seq);

    for (const sub of setSubs) {
      const start = open.get(sub.outId);
      if (start !== undefined) {
        const p = get(sub.outId);
        p.intervals.push({ set: set.number, start, end: sub.at });
        p.timeOnCourtMs += Math.max(0, sub.at - start);
        open.delete(sub.outId);
      }
      open.set(sub.inId, sub.at);
      playedThisSet.add(sub.inId);
      const incoming = get(sub.inId);
      incoming.subsIn += 1;
      get(sub.outId).subsOut += 1;
    }

    for (const [id, start] of open) {
      const p = get(id);
      p.intervals.push({ set: set.number, start, end });
      p.timeOnCourtMs += Math.max(0, end - start);
    }

    // Un set cuenta una sola vez por jugadora, aunque entre y salga.
    for (const id of playedThisSet) get(id).setsPlayed += 1;
  }

  // Puntos y saques salen del propio evento (ya filtrados los anulados).
  for (const [playerId, points] of Object.entries(state.pointsByPlayer)) {
    get(playerId).points = points;
  }
  for (const serve of state.serves) {
    if (serve.by !== "us" || !serve.playerId) continue;
    const p = get(serve.playerId);
    p.servesTotal += 1;
    if (serve.quality === "good") p.servesGood += 1;
    else p.servesBad += 1;
    if (serve.ace) p.aces += 1;
  }

  const totalDurationMs = sets.reduce((acc, s) => acc + s.durationMs, 0);

  return {
    points: state.score.us,
    totalPoints: sets.reduce((a, s) => a + s.ourScore, 0),
    totalPointsThem: sets.reduce((a, s) => a + s.theirScore, 0),
    servesTotal: [...players.values()].reduce((a, p) => a + p.servesTotal, 0),
    servesGood: [...players.values()].reduce((a, p) => a + p.servesGood, 0),
    servesBad: [...players.values()].reduce((a, p) => a + p.servesBad, 0),
    aces: [...players.values()].reduce((a, p) => a + p.aces, 0),
    serveEfficiency:
      state.serves.filter((s) => s.by === "us").length === 0
        ? 0
        : Math.round(
            (state.serves.filter((s) => s.by === "us" && s.quality === "good").length /
              state.serves.filter((s) => s.by === "us").length) *
              100,
          ),
    sets: sets.map((s) => ({
      number: s.number,
      ourScore: s.ourScore,
      theirScore: s.theirScore,
      durationMs: s.durationMs,
      winner: s.winner,
    })),
    totalDurationMs,
    players: [...players.values()].sort(
      (a, b) => b.timeOnCourtMs - a.timeOnCourtMs || b.points - a.points,
    ),
    lineups: countLineups(events, voided),
  };
}

/** "Sexteto más repetido" y jugadoras con más titularidades. */
export function countLineups(events: MatchEvent[], voided: Set<string>) {
  const counts = new Map<string, { zones: Record<Zone, string | null>; count: number }>();
  for (const event of events) {
    if (event.type !== "set.start" || voided.has(event.id)) continue;
    const zones = { ...event.lineupUs };
    const signature = ZONES.map((z) => zones[z] ?? "-").join("|");
    const entry = counts.get(signature) ?? { zones, count: 0 };
    entry.count += 1;
    counts.set(signature, entry);
  }
  return [...counts.entries()]
    .map(([signature, v]) => ({ signature, ...v }))
    .sort((a, b) => b.count - a.count);
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** Reexport útil para vistas que solo necesitan el estado. */
export type { MatchState };
export { replay, rotateLineup };
