/** Tipos compartidos entre cliente (IndexedDB) y servidor (Postgres). */

export type Side = "us" | "them";

/** Condición del partido. */
export type Venue = "home" | "away";

/** Estado administrativo del partido. */
export type MatchStatus = "setup" | "live" | "finished" | "cancelled";

/** Posiciones reglamentarias 1..6 (1 = saque, 2..4 red, 5..6 fondo). */
export type Zone = 1 | 2 | 3 | 4 | 5 | 6;
export const ZONES: Zone[] = [1, 2, 3, 4, 5, 6];

export type Lineup = Record<Zone, string | null>;

/** Dónde cayó el balón. Determina el punto y la calidad del saque. */
export type BallLanding =
  | "opponent-court" // dentro de la pista contraria
  | "opponent-out" // fuera de la pista contraria (fondo/lateral)
  | "own-court" // dentro de nuestra pista (fallo propio)
  | "own-out" // fuera de nuestra pista
  | "net"; // red

export type ServeQuality = "good" | "bad";

/** Falta reglamentaria que provoca el punto del equipo contrario. */
export type FaultKind = "foot" | "net" | "technical";

export interface FaultInfo {
  /** Equipo que comete la falta. */
  side: Side;
  kind: FaultKind;
  /** Identificador del tipo (para faltas técnicas). */
  type?: string;
  /** Texto legible del tipo de falta. */
  label?: string;
}

export interface ServeRecord {
  by: Side;
  playerId: string | null;
  landing: BallLanding;
  quality: ServeQuality;
  /** Saque directo: cruza, no hay contacto rival y cae dentro. */
  ace: boolean;
}

export type PointCause =
  | "ace"
  | "serve-error"
  | "attack"
  | "block"
  | "error"
  | "net-touch"
  | "foot-fault"
  | "technical";

export interface RallyPayload {
  winner: Side;
  cause: PointCause;
  landing?: BallLanding;
  /** Zona (1..6) o "out"/"net" del punto de caída. */
  spotZone?: Zone | "out" | "net";
  /** Equipo que cometió el error, cuando cause = "error". */
  errorBy?: Side;
  /** Última jugadora nuestra que tocó el balón. */
  toucherId?: string | null;
  serve?: ServeRecord;
  /** Jugadora que anota el punto (si se atribuye en el momento). */
  scorerId?: string | null;
  /** Falta reglamentaria: red, línea de saque o falta técnica. */
  fault?: FaultInfo;
}

export type SetWinner = Side | null;

export interface MatchEventBase {
  id: string;
  seq: number;
  /** epoch ms del dispositivo anotador. */
  at: number;
}

export type MatchEvent = MatchEventBase &
  (
    | { type: "match.start"; lineupUs: Lineup; serving: Side }
    | { type: "set.start"; number: number; lineupUs: Lineup; serving: Side }
    | { type: "set.end" }
    | { type: "rally"; rally: RallyPayload }
    | { type: "rally.attribute"; targetId: string; playerId: string | null }
    | { type: "rally.ace"; targetId: string; ace: boolean }
    | { type: "rotation"; side: Side }
    | { type: "serve.set"; side: Side }
    | { type: "lineup.move"; from: Zone; to: Zone }
    | { type: "lineup.set"; zone: Zone; playerId: string | null }
    | { type: "substitution"; outId: string; inId: string; position: Zone }
    | { type: "court.switch" }
    | { type: "timeout"; side: Side }
    | { type: "score.adjust"; side: Side; delta: 1 | -1; reason?: string }
    | { type: "match.end" }
    | { type: "void"; targetId: string; reason?: string }
  );

export type MatchEventType = MatchEvent["type"];

export interface SubPair {
  outId: string;
  inId: string;
  position: Zone;
  at: number;
}

export interface SetSubTracker {
  count: number;
  pairs: SubPair[];
  /** Veces que cada jugadora ha entrado en pista (las titulares empiezan en 1). */
  entries: Record<string, number>;
  /** Veces que cada jugadora ha salido de pista. */
  exits: Record<string, number>;
  /** Sexteto inicial por posición. */
  starterLineup: Lineup;
}

export interface SetResult {
  number: number;
  ourScore: number;
  theirScore: number;
  winner: SetWinner;
  startedAt: number | null;
  endedAt: number | null;
  durationMs: number;
  lineupUs: Lineup;
}

export interface MatchState {
  status: "setup" | "live" | "set-break" | "finished";
  currentSet: number;
  score: { us: number; them: number };
  setsWon: { us: number; them: number };
  serving: Side;
  lineups: { us: Lineup; them: Lineup };
  /** Nº de rotaciones realizadas por cada equipo. */
  rotations: { us: number; them: number };
  matchStartedAt: number | null;
  matchEndedAt: number | null;
  setStartedAt: number | null;
  setEndedAt: number | null;
  subs: Record<number, SetSubTracker>;
  history: SetResult[];
  /** true cuando la pista debe mostrarse invertida (cambio de campo). */
  courtSwitched: boolean;
  lastRallyId: string | null;
  /** Puntos atribuidos a jugadoras (id -> puntos). */
  pointsByPlayer: Record<string, number>;
  /** Saques registrados para estadística. */
  serves: ServeRecord[];
  timeouts: Record<Side, number>;
  /** Punto atribuido a jugadora, por id de evento de rally. */
  attributions: Record<string, string | null>;
}
