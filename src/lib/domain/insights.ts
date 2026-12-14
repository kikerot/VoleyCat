import { replay } from "./engine";
import { computeStats, type PlayerStats } from "./stats";
import { setRuleFor, type RulesProfile } from "./rules";
import type { Lineup, MatchEvent, MatchState, SetResult } from "./types";

/**
 * Estadísticas derivadas del flujo de eventos del partido.
 *
 * Todo lo que aparece aquí se calcula desde `match_events`; no se guarda a mano.
 * Las métricas que necesitan saber quién toca el balón (ataque, recepción,
 * bloqueo…) no están incluidas: requieren registrar el toque.
 */

function voidedIds(events: MatchEvent[]): Set<string> {
  return new Set(
    events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
  );
}

function liveEvents(events: MatchEvent[]): MatchEvent[] {
  const voided = voidedIds(events);
  return events.filter((e) => e.type !== "void" && !voided.has(e.id));
}

function inSet(event: MatchEvent, set: SetResult): boolean {
  if (set.startedAt === null) return false;
  const end = set.endedAt ?? Number.POSITIVE_INFINITY;
  return event.at >= set.startedAt && event.at <= end;
}

function ralliesIn(events: MatchEvent[], set: SetResult): Extract<MatchEvent, { type: "rally" }>[] {
  return events.filter(
    (e): e is Extract<MatchEvent, { type: "rally" }> => e.type === "rally" && inSet(e, set),
  );
}

export interface LineupUsage {
  zones: Lineup;
  sets: number[];
}

export interface FaultCounts {
  foot: number;
  net: number;
  technical: number;
}

export interface MatchFaults {
  us: FaultCounts;
  them: FaultCounts;
  /** Tipos de falta técnica agrupados por etiqueta. */
  technicalByType: Record<string, number>;
}

export interface MatchInsights {
  state: MatchState;
  ourPoints: number;
  theirPoints: number;
  leadChanges: number;
  maxLead: number;
  maxLeadSet: number;
  bestRunUs: number;
  bestRunThem: number;
  causes: {
    ace: number;
    attack: number;
    block: number;
    rivalError: number;
    rivalFault: number;
  };
  faults: MatchFaults;
  servesGood: number;
  servesBad: number;
  aces: number;
  rivalPointsInPlay: number;
  corrections: number;
  annulled: number;
  rotations: number;
  subs: number;
  timeouts: number;
  lineups: LineupUsage[];
  setScores: SetResult[];
  durationMs: number;
}

export function matchInsights(events: MatchEvent[], rules: RulesProfile): MatchInsights {
  const state = replay(events, rules);
  const live = liveEvents(events);
  const rallies = live.filter(
    (e): e is Extract<MatchEvent, { type: "rally" }> => e.type === "rally",
  );
  const setScores = state.history;

  let leadChanges = 0;
  let maxLead = 0;
  let maxLeadSet = setScores[0]?.number ?? 1;
  let bestRunUs = 0;
  let bestRunThem = 0;

  for (const set of setScores) {
    const setRallies = ralliesIn(live, set);
    let us = 0;
    let them = 0;
    let sign = 0;
    let runUs = 0;
    let runThem = 0;

    for (const event of setRallies) {
      if (event.rally.winner === "us") {
        us += 1;
        runUs += 1;
        runThem = 0;
      } else {
        them += 1;
        runThem += 1;
        runUs = 0;
      }
      bestRunUs = Math.max(bestRunUs, runUs);
      bestRunThem = Math.max(bestRunThem, runThem);

      const diff = us - them;
      const nextSign = Math.sign(diff);
      if (nextSign !== 0 && sign !== 0 && nextSign !== sign) leadChanges += 1;
      if (nextSign !== 0) sign = nextSign;
      if (Math.abs(diff) > maxLead) {
        maxLead = Math.abs(diff);
        maxLeadSet = set.number;
      }
    }
  }

  const causes = { ace: 0, attack: 0, block: 0, rivalError: 0, rivalFault: 0 };
  const faults: MatchFaults = {
    us: { foot: 0, net: 0, technical: 0 },
    them: { foot: 0, net: 0, technical: 0 },
    technicalByType: {},
  };
  let rivalPointsInPlay = 0;
  for (const event of rallies) {
    if (event.rally.fault) {
      const side = event.rally.fault.side;
      const bucket = faults[side];
      if (event.rally.fault.kind === "foot") bucket.foot += 1;
      else if (event.rally.fault.kind === "net") bucket.net += 1;
      else {
        bucket.technical += 1;
        const label = event.rally.fault.label ?? "Otra falta técnica";
        faults.technicalByType[label] = (faults.technicalByType[label] ?? 0) + 1;
      }
    }

    if (event.rally.winner === "us") {
      switch (event.rally.cause) {
        case "ace":
          causes.ace += 1;
          break;
        case "attack":
          causes.attack += 1;
          break;
        case "block":
          causes.block += 1;
          break;
        case "net-touch":
        case "foot-fault":
        case "technical":
          causes.rivalFault += 1;
          break;
        default:
          causes.rivalError += 1;
      }
    } else if (event.rally.cause === "error") {
      rivalPointsInPlay += 1;
    }
  }

  const serves = state.serves.filter((s) => s.by === "us");
  const lineups = new Map<string, LineupUsage>();
  for (const event of live) {
    if (event.type !== "set.start") continue;
    const signature = ([1, 2, 3, 4, 5, 6] as const)
      .map((z) => event.lineupUs[z] ?? "-")
      .join("|");
    const cur = lineups.get(signature) ?? { zones: event.lineupUs, sets: [] };
    cur.sets.push(event.number);
    lineups.set(signature, cur);
  }

  const startedAt = state.matchStartedAt ?? 0;
  const endedAt = state.matchEndedAt ?? state.setEndedAt ?? startedAt;

  return {
    state,
    ourPoints: setScores.reduce((a, s) => a + s.ourScore, 0),
    theirPoints: setScores.reduce((a, s) => a + s.theirScore, 0),
    leadChanges,
    maxLead,
    maxLeadSet,
    bestRunUs,
    bestRunThem,
    causes,
    faults,
    servesGood: serves.filter((s) => s.quality === "good").length,
    servesBad: serves.filter((s) => s.quality === "bad").length,
    aces: serves.filter((s) => s.ace).length,
    rivalPointsInPlay,
    corrections: live.filter((e) => e.type === "score.adjust").length,
    annulled: events.filter((e) => e.type === "void").length,
    rotations: state.rotations.us + state.rotations.them,
    subs: live.filter((e) => e.type === "substitution").length,
    timeouts: live.filter((e) => e.type === "timeout").length,
    lineups: [...lineups.values()],
    setScores,
    durationMs: Math.max(0, endedAt - startedAt),
  };
}

export interface PlayerTotals extends PlayerStats {
  bestServeStreak: number;
  zones: number[];
  pointsAce: number;
  pointsAttack: number;
  pointsBlock: number;
  pointsError: number;
  points20: number;
  pointsSetPoint: number;
  teamPoints: number;
  pairs: { partnerId: string; count: number }[];
}

/** Agrega todas las jugadoras de una lista de partidos (temporada). */
export function aggregatePlayers(
  entries: { events: MatchEvent[]; rules: RulesProfile }[],
): PlayerTotals[] {
  const acc = new Map<string, PlayerTotals>();

  const get = (playerId: string): PlayerTotals => {
    let p = acc.get(playerId);
    if (!p) {
      p = {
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
        bestServeStreak: 0,
        zones: [],
        pointsAce: 0,
        pointsAttack: 0,
        pointsBlock: 0,
        pointsError: 0,
        points20: 0,
        pointsSetPoint: 0,
        teamPoints: 0,
        pairs: [],
      };
      acc.set(playerId, p);
    }
    return p;
  };

  const zonesOf = new Map<string, Set<number>>();
  const pairsOf = new Map<string, Map<string, number>>();

  for (const { events, rules } of entries) {
    const stats = computeStats(events, rules, 0);
    const state = replay(events, rules);
    const live = liveEvents(events);

    for (const p of stats.players) {
      const target = get(p.playerId);
      target.setsPlayed += p.setsPlayed;
      target.setsStarted += p.setsStarted;
      target.timeOnCourtMs += p.timeOnCourtMs;
      target.points += p.points;
      target.servesTotal += p.servesTotal;
      target.servesGood += p.servesGood;
      target.servesBad += p.servesBad;
      target.aces += p.aces;
      target.subsIn += p.subsIn;
      target.subsOut += p.subsOut;
      target.teamPoints += stats.totalPoints;
    }

    // Racha de saques buenos y causa de los puntos atribuidos.
    const current = new Map<string, number>();
    for (const event of live) {
      if (event.type === "rally") {
        const serve = event.rally.serve;
        if (serve?.by === "us" && serve.playerId) {
          const streak = serve.quality === "good" ? (current.get(serve.playerId) ?? 0) + 1 : 0;
          current.set(serve.playerId, streak);
          get(serve.playerId).bestServeStreak = Math.max(
            get(serve.playerId).bestServeStreak,
            streak,
          );
        }
        if (event.rally.winner === "us" && event.rally.scorerId) {
          const scorer = get(event.rally.scorerId);
          switch (event.rally.cause) {
            case "ace":
              scorer.pointsAce += 1;
              break;
            case "attack":
              scorer.pointsAttack += 1;
              break;
            case "block":
              scorer.pointsBlock += 1;
              break;
            default:
              scorer.pointsError += 1;
          }
        }
      }

      if (event.type === "match.start" || event.type === "set.start") {
        for (const zone of [1, 2, 3, 4, 5, 6] as const) {
          const id = event.lineupUs[zone];
          if (!id) continue;
          const set = zonesOf.get(id) ?? new Set<number>();
          set.add(zone);
          zonesOf.set(id, set);
        }
      }
      if (event.type === "lineup.set" && event.playerId) {
        const set = zonesOf.get(event.playerId) ?? new Set<number>();
        set.add(event.zone);
        zonesOf.set(event.playerId, set);
      }
      if (event.type === "substitution") {
        const set = zonesOf.get(event.inId) ?? new Set<number>();
        set.add(event.position);
        zonesOf.set(event.inId, set);
        const pair = (a: string, b: string) => {
          const pairs = pairsOf.get(a) ?? new Map<string, number>();
          pairs.set(b, (pairs.get(b) ?? 0) + 1);
          pairsOf.set(a, pairs);
        };
        pair(event.outId, event.inId);
        pair(event.inId, event.outId);
      }
    }

    // Puntos en la parte final del set y en set point, por set.
    for (const set of state.history) {
      const rule = setRuleFor(rules, set.number);
      const lateThreshold = Math.max(20, rule.points - 5);
      let us = 0;
      let them = 0;
      for (const event of ralliesIn(live, set)) {
        const scorerId = event.rally.scorerId;
        if (event.rally.winner === "us" && scorerId) {
          const target = get(scorerId);
          const wouldWin = us + 1 >= rule.points && us + 1 - them >= rule.winBy;
          if (us >= lateThreshold) target.points20 += 1;
          if (wouldWin) target.pointsSetPoint += 1;
        }
        if (event.rally.winner === "us") us += 1;
        else them += 1;
      }
    }
  }

  for (const p of acc.values()) {
    p.zones = [...(zonesOf.get(p.playerId) ?? [])].sort((a, b) => a - b);
    const pairs = pairsOf.get(p.playerId);
    p.pairs = pairs
      ? [...pairs.entries()]
          .map(([partnerId, count]) => ({ partnerId, count }))
          .sort((a, b) => b.count - a.count)
      : [];
  }

  return [...acc.values()].sort(
    (a, b) => b.timeOnCourtMs - a.timeOnCourtMs || b.points - a.points,
  );
}

export interface SetPlayerLine {
  playerId: string;
  serves: number;
  good: number;
  bad: number;
  aces: number;
  points: number;
}

export interface SetTimelinePoint {
  us: number;
  them: number;
  event: MatchEvent;
}

export interface SetInsights {
  set: SetResult | null;
  rotations: number;
  subs: number;
  timeouts: number;
  rows: SetPlayerLine[];
  timeline: SetTimelinePoint[];
  partials: { us: number; them: number }[];
  last: SetTimelinePoint[];
}

export function setInsights(
  events: MatchEvent[],
  rules: RulesProfile,
  setNumber: number,
): SetInsights {
  const state = replay(events, rules);
  const live = liveEvents(events);
  const set = state.history.find((s) => s.number === setNumber) ?? null;
  if (!set) {
    return {
      set: null,
      rotations: 0,
      subs: 0,
      timeouts: 0,
      rows: [],
      timeline: [],
      partials: [],
      last: [],
    };
  }

  const windowEvents = live.filter((e) => inSet(e, set));
  const rows = new Map<string, SetPlayerLine>();
  const get = (id: string) => {
    let row = rows.get(id);
    if (!row) {
      row = { playerId: id, serves: 0, good: 0, bad: 0, aces: 0, points: 0 };
      rows.set(id, row);
    }
    return row;
  };
  for (const zone of [1, 2, 3, 4, 5, 6] as const) {
    const id = set.lineupUs[zone];
    if (id) get(id);
  }
  for (const event of windowEvents) {
    if (event.type === "substitution") {
      get(event.outId);
      get(event.inId);
    }
  }

  const setStart = [...live]
    .reverse()
    .find(
      (e): e is Extract<MatchEvent, { type: "set.start" }> =>
        e.type === "set.start" && e.number === set.number,
    );
  let serving = setStart?.serving ?? "us";
  let rotations = 0;

  const timeline: SetTimelinePoint[] = [];
  let us = 0;
  let them = 0;
  for (const event of windowEvents) {
    if (event.type !== "rally") continue;
    if (event.rally.winner !== serving) {
      rotations += 1;
      serving = event.rally.winner;
    }
    if (event.rally.winner === "us") us += 1;
    else them += 1;
    timeline.push({ us, them, event });

    const serve = event.rally.serve;
    if (serve?.by === "us" && serve.playerId) {
      const row = get(serve.playerId);
      row.serves += 1;
      if (serve.quality === "good") row.good += 1;
      else row.bad += 1;
      if (serve.ace) row.aces += 1;
    }
    if (event.rally.winner === "us" && event.rally.scorerId) {
      get(event.rally.scorerId).points += 1;
    }
  }

  const partials = timeline
    .filter((p, i) => (p.us + p.them) % 5 === 0 || i === timeline.length - 1)
    .map(({ us, them }) => ({ us, them }));

  return {
    set,
    rotations,
    subs: windowEvents.filter((e) => e.type === "substitution").length,
    timeouts: windowEvents.filter((e) => e.type === "timeout").length,
    rows: [...rows.values()],
    timeline,
    partials,
    last: timeline.slice(-4),
  };
}
