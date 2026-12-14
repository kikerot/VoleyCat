import {
  isDecidingSet,
  matchIsOver,
  type RulesProfile,
} from "./rules";
import type {
  Lineup,
  MatchEvent,
  MatchState,
  SetSubTracker,
  Side,
  Zone,
} from "./types";
import { ZONES } from "./types";

/* -------------------------------------------------------------------------- */
/*  Pista y rotación                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Rotación reglamentaria en sentido horario (vista desde arriba, red arriba):
 * 2→1, 1→6, 6→5, 5→4, 4→3, 3→2.
 */
export const ROTATION_NEXT: Record<Zone, Zone> = { 1: 6, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 };

export function emptyLineup(): Lineup {
  return { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
}

export function rotateLineup(lineup: Lineup): Lineup {
  const next = emptyLineup();
  for (const zone of ZONES) next[ROTATION_NEXT[zone]] = lineup[zone];
  return next;
}

export function onCourtIds(state: MatchState, side: Side = "us"): string[] {
  return ZONES.map((z) => state.lineups[side][z]).filter((id): id is string => Boolean(id));
}

/* -------------------------------------------------------------------------- */
/*  Estado inicial y replay                                                   */
/* -------------------------------------------------------------------------- */

export function createInitialState(): MatchState {
  return {
    status: "setup",
    currentSet: 0,
    score: { us: 0, them: 0 },
    setsWon: { us: 0, them: 0 },
    serving: "us",
    lineups: { us: emptyLineup(), them: emptyLineup() },
    rotations: { us: 0, them: 0 },
    matchStartedAt: null,
    matchEndedAt: null,
    setStartedAt: null,
    setEndedAt: null,
    subs: {},
    history: [],
    courtSwitched: false,
    lastRallyId: null,
    pointsByPlayer: {},
    serves: [],
    timeouts: { us: 0, them: 0 },
    attributions: {},
  };
}

function newTracker(starterLineup: Lineup): SetSubTracker {
  const entries: Record<string, number> = {};
  for (const id of Object.values(starterLineup)) if (id) entries[id] = 1;
  return { count: 0, pairs: [], entries, exits: {}, starterLineup: { ...starterLineup } };
}

/**
 * Reconstruye el estado aplicando el flujo de eventos.
 * Los eventos anulados (`void`) se ignoran, igual que sus efectos.
 */
export function replay(events: MatchEvent[], rules: RulesProfile): MatchState {
  const voided = new Set(
    events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
  );

  let state = createInitialState();
  for (const event of events) {
    if (event.type === "void" || voided.has(event.id)) continue;
    state = applyEvent(state, event, rules);
  }

  // Atribución de puntos (puede llegar después del propio punto).
  const attributions: Record<string, string | null> = {};
  for (const event of events) {
    if (event.type !== "rally.attribute") continue;
    if (voided.has(event.id) || voided.has(event.targetId)) continue;
    attributions[event.targetId] = event.playerId;
  }
  state.attributions = attributions;

  const points: Record<string, number> = {};
  let lastRallyId: string | null = null;
  for (const event of events) {
    if (event.type !== "rally" || voided.has(event.id)) continue;
    lastRallyId = event.id;
    if (event.rally.winner !== "us") continue;
    const scorer = attributions[event.id] ?? event.rally.scorerId ?? null;
    if (scorer) points[scorer] = (points[scorer] ?? 0) + 1;
  }
  state.pointsByPlayer = points;
  state.lastRallyId = lastRallyId;

  // "Directo sí/no" se puede marcar después del punto: se sobrescribe el saque.
  const aceOverrides: Record<string, boolean> = {};
  for (const event of events) {
    if (event.type !== "rally.ace") continue;
    if (voided.has(event.id) || voided.has(event.targetId)) continue;
    aceOverrides[event.targetId] = event.ace;
  }
  if (Object.keys(aceOverrides).length > 0) {
    const serves: typeof state.serves = [];
    for (const event of events) {
      if (event.type !== "rally" || voided.has(event.id) || !event.rally.serve) continue;
      const override = aceOverrides[event.id];
      serves.push(
        override === undefined ? event.rally.serve : { ...event.rally.serve, ace: override },
      );
    }
    state.serves = serves;
  }

  return state;
}

/* -------------------------------------------------------------------------- */
/*  Reducer                                                                   */
/* -------------------------------------------------------------------------- */

export function applyEvent(state: MatchState, event: MatchEvent, rules: RulesProfile): MatchState {
  switch (event.type) {
    case "match.start": {
      if (state.status !== "setup") return state;
      return { ...state, status: "live", matchStartedAt: event.at };
    }

    case "set.start": {
      return {
        ...state,
        status: "live",
        currentSet: event.number,
        score: { us: 0, them: 0 },
        serving: event.serving,
        lineups: { us: { ...event.lineupUs }, them: state.lineups.them },
        setStartedAt: event.at,
        setEndedAt: null,
        subs: { ...state.subs, [event.number]: newTracker(event.lineupUs) },
        courtSwitched:
          event.number > 1 && rules.courtSwitch.afterEachSet
            ? !state.courtSwitched
            : state.courtSwitched,
      };
    }

    case "set.end": {
      if (state.status !== "live") return state;
      return closeSet(state, rules, event.at, null);
    }

    case "rally": {
      if (state.status !== "live") return state;
      const { rally } = event;
      const score = { ...state.score, [rally.winner]: state.score[rally.winner] + 1 };
      const gainedServe = rally.winner !== state.serving;

      let next: MatchState = {
        ...state,
        score,
        serving: gainedServe ? rally.winner : state.serving,
        serves: rally.serve ? [...state.serves, rally.serve] : state.serves,
        timeouts: state.timeouts,
      };

      if (gainedServe) {
        next = {
          ...next,
          lineups: { ...next.lineups, [rally.winner]: rotateLineup(next.lineups[rally.winner]) },
          rotations: {
            ...next.rotations,
            [rally.winner]: next.rotations[rally.winner] + 1,
          },
        };
      }

      // El set NO se cierra solo al llegar a 25 con 2 de ventaja: la mesa
      // oficial puede corregir el marcador. Se cierra con `set.end`.
      return next;
    }

    case "rotation": {
      if (state.status !== "live") return state;
      return {
        ...state,
        lineups: { ...state.lineups, [event.side]: rotateLineup(state.lineups[event.side]) },
        rotations: { ...state.rotations, [event.side]: state.rotations[event.side] + 1 },
      };
    }

    case "serve.set": {
      if (state.status !== "live") return state;
      return { ...state, serving: event.side };
    }

    case "lineup.move": {
      if (event.from === event.to) return state;
      const lineup = { ...state.lineups.us };
      const from = lineup[event.from];
      lineup[event.from] = lineup[event.to];
      lineup[event.to] = from;
      return { ...state, lineups: { ...state.lineups, us: lineup } };
    }

    case "lineup.set": {
      // Solo en preparación: durante el set hay que usar cambios.
      if (state.status === "live") return state;
      const lineup = { ...state.lineups.us };
      for (const zone of ZONES) if (lineup[zone] === event.playerId) lineup[zone] = null;
      lineup[event.zone] = event.playerId;
      return { ...state, lineups: { ...state.lineups, us: lineup } };
    }

    case "substitution": {
      if (state.status !== "live") return state;
      const tracker = state.subs[state.currentSet];
      if (!tracker) return state;
      const lineup = { ...state.lineups.us };
      const position = findZoneOf(lineup, event.outId);
      if (!position) return state;
      lineup[position] = event.inId;

      const pairExists = tracker.pairs.some(
        (p) => p.outId === event.outId && p.inId === event.inId,
      );

      return {
        ...state,
        lineups: { ...state.lineups, us: lineup },
        subs: {
          ...state.subs,
          [state.currentSet]: {
            ...tracker,
            count: tracker.count + 1,
            pairs: pairExists
              ? tracker.pairs
              : [...tracker.pairs, { outId: event.outId, inId: event.inId, position, at: event.at }],
            entries: {
              ...tracker.entries,
              [event.inId]: (tracker.entries[event.inId] ?? 0) + 1,
            },
            exits: {
              ...tracker.exits,
              [event.outId]: (tracker.exits[event.outId] ?? 0) + 1,
            },
          },
        },
      };
    }

    case "score.adjust": {
      if (state.status !== "live") return state;
      const score = Math.max(0, state.score[event.side] + event.delta);
      return { ...state, score: { ...state.score, [event.side]: score } };
    }

    case "timeout": {
      if (state.status !== "live") return state;
      return {
        ...state,
        timeouts: { ...state.timeouts, [event.side]: state.timeouts[event.side] + 1 },
      };
    }

    case "court.switch":
      return { ...state, courtSwitched: !state.courtSwitched };

    case "match.end": {
      if (state.status === "finished") return state;
      // Cierra el set en juego solo si tiene puntos; un set recién abierto a
      // 0-0 no debe contarse como jugado.
      const hasPoints = state.score.us + state.score.them > 0;
      const finishedSet =
        state.status === "live" && state.currentSet >= 1 && hasPoints
          ? closeSet(state, rules, event.at, null)
          : state;
      return { ...finishedSet, status: "finished", matchEndedAt: event.at, setEndedAt: event.at };
    }

    case "rally.attribute":
    case "rally.ace":
    case "void":
      // Se resuelven en replay().
      return state;

    default:
      return state;
  }
}

function findZoneOf(lineup: Lineup, playerId: string): Zone | null {
  for (const zone of ZONES) if (lineup[zone] === playerId) return zone;
  return null;
}

function closeSet(
  state: MatchState,
  rules: RulesProfile,
  at: number,
  winner: Side | null,
): MatchState {
  const resolvedWinner =
    winner ??
    (state.score.us > state.score.them
      ? "us"
      : state.score.them > state.score.us
        ? "them"
        : null);

  const setsWon = { ...state.setsWon };
  if (resolvedWinner) setsWon[resolvedWinner] += 1;

  const history = [
    ...state.history,
    {
      number: state.currentSet,
      ourScore: state.score.us,
      theirScore: state.score.them,
      winner: resolvedWinner,
      startedAt: state.setStartedAt,
      endedAt: at,
      durationMs: state.setStartedAt ? at - state.setStartedAt : 0,
      lineupUs: state.subs[state.currentSet]?.starterLineup ?? state.lineups.us,
    },
  ];

  const finished = matchIsOver(rules, setsWon, history.length);

  return {
    ...state,
    setsWon,
    history,
    status: finished ? "finished" : "set-break",
    setEndedAt: at,
    matchEndedAt: finished ? at : state.matchEndedAt,
    // El siguiente set empieza de cero y con el sexteto vacío para volver a
    // colocar a las jugadoras. El resultado del set queda guardado en `history`.
    score: { us: 0, them: 0 },
    lineups: { ...state.lineups, us: emptyLineup() },
  };
}

/* -------------------------------------------------------------------------- */
/*  Reglas de sustitución                                                     */
/* -------------------------------------------------------------------------- */

export type SubValidation = { ok: true; position: Zone } | { ok: false; reason: string };

/**
 * Regla 15.6: cada cambio vincula titular y suplente dentro del set.
 * - La suplente solo puede ser reemplazada por la misma titular.
 * - La titular solo puede salir una vez y volver a su posición.
 * - Cada operación (ida y vuelta) consume una sustitución.
 */
export function validateSubstitution(
  state: MatchState,
  rules: RulesProfile,
  rosterIds: string[],
  outId: string,
  inId: string,
): SubValidation {
  if (state.status !== "live") {
    return { ok: false, reason: "El set no está en juego." };
  }
  if (state.currentSet < 1) {
    return { ok: false, reason: "El partido no ha empezado." };
  }

  const tracker = state.subs[state.currentSet];
  if (!tracker) return { ok: false, reason: "Set sin datos." };

  if (tracker.count >= rules.subs.maxPerSet) {
    return {
      ok: false,
      reason: `Sin cambios disponibles (${rules.subs.maxPerSet} por set).`,
    };
  }

  const position = findZoneOf(state.lineups.us, outId);
  if (!position) {
    return { ok: false, reason: "La jugadora que sale no está en la pista." };
  }
  if (onCourtIds(state).includes(inId)) {
    return { ok: false, reason: "La jugadora que entra ya está en la pista." };
  }
  if (!rosterIds.includes(inId)) {
    return { ok: false, reason: "La jugadora no está convocada para este partido." };
  }
  if (rules.subs.reentry === "free") return { ok: true, position };

  const starters = new Set(Object.values(tracker.starterLineup).filter(Boolean) as string[]);
  const isStarterIn = starters.has(inId);
  const isStarterOut = starters.has(outId);
  const entriesIn = tracker.entries[inId] ?? 0;
  const exitsOut = tracker.exits[outId] ?? 0;

  // --- Quién entra ---------------------------------------------------------
  if (isStarterIn) {
    if (entriesIn >= 2) {
      return { ok: false, reason: "Esta jugadora ya ha reingresado en este set." };
    }
    if (entriesIn === 1) {
      // Reingreso: debe volver por la suplente que la reemplazó.
      const pair = tracker.pairs.find((p) => p.outId === inId);
      if (!pair || pair.inId !== outId) {
        return {
          ok: false,
          reason: "Solo puede volver a entrar por la jugadora que la sustituyó.",
        };
      }
    }
  } else if (entriesIn >= 1) {
    return { ok: false, reason: "Esta suplente ya ha entrado una vez en este set." };
  }

  // --- Quién sale ----------------------------------------------------------
  if (isStarterOut) {
    if (exitsOut >= 1) {
      return { ok: false, reason: "Esta titular ya ha salido una vez en este set." };
    }
  } else {
    const pair = tracker.pairs.find((p) => p.inId === outId);
    if (!pair) {
      return { ok: false, reason: "La jugadora que sale no ha entrado por nadie." };
    }
    if (pair.outId !== inId) {
      return {
        ok: false,
        reason: "Esta suplente solo puede ser reemplazada por la titular a la que sustituyó.",
      };
    }
  }

  return { ok: true, position };
}

/* -------------------------------------------------------------------------- */
/*  Consultas de UI                                                           */
/* -------------------------------------------------------------------------- */

export function setScoreLabel(state: MatchState): string {
  return `${state.history.length}`;
}

export function nextSetNumber(state: MatchState, rules: RulesProfile): number | null {
  const played = state.history.length;
  if (played >= rules.maxSets) return null;
  return played + 1;
}

export function serverId(state: MatchState): string | null {
  if (state.serving !== "us") return null;
  return state.lineups.us[1];
}

export function isDecidingSetNow(state: MatchState, rules: RulesProfile): boolean {
  return isDecidingSet(rules, state.currentSet);
}

/** ¿Hay que cambiar de campo por el punto alcanzado en el set decisivo? */
export function decisiveSwitchDue(state: MatchState, rules: RulesProfile): boolean {
  const point = rules.courtSwitch.decisiveSetPoint;
  if (point === null || !isDecidingSetNow(state, rules)) return false;
  return state.score.us === point || state.score.them === point;
}
