import type { BallLanding, ServeRecord, Side, Zone } from "./types";

/** Toque del balón sobre la pista o sus alrededores. */
export type CourtTap =
  | { kind: "in"; side: Side; zone: Zone }
  | { kind: "out"; side: Side }
  | { kind: "net" };

export function opposite(side: Side): Side {
  return side === "us" ? "them" : "us";
}

/**
 * Quién gana el punto según dónde cae el balón.
 * - Dentro de la pista de X → punto para el rival de X.
 * - Fuera, en el lado de X → punto para X (el rival la mandó fuera).
 * - Red → hay que indicar el último toque.
 */
export function winnerFromTap(tap: CourtTap, lastTouch?: Side): Side {
  if (tap.kind === "net") return lastTouch ? opposite(lastTouch) : "us";
  if (tap.kind === "in") return opposite(tap.side);
  return tap.side;
}

export function landingFromTap(tap: CourtTap, server: Side): BallLanding {
  if (tap.kind === "net") return "net";
  const isOpponentHalf = tap.side !== server;
  if (tap.kind === "in") return isOpponentHalf ? "opponent-court" : "own-court";
  return isOpponentHalf ? "opponent-out" : "own-out";
}

/**
 * Calidad del saque (criterio del club).
 *
 * El saque solo falla cuando el propio golpe no entra:
 *  - sale fuera de la pista contraria → malo;
 *  - toca la red → malo.
 * Si el balón termina en cualquier punto de nuestro campo, el saque fue bueno
 * (el rival lo devolvió y el punto siguió).
 */
export function serveQuality(landing: BallLanding): "good" | "bad" {
  switch (landing) {
    case "opponent-out":
    case "net":
      return "bad";
    case "opponent-court":
    case "own-court":
    case "own-out":
      return "good";
  }
}

export interface ServeInput {
  server: Side;
  playerId: string | null;
  tap: CourtTap;
  /** ¿Hubo contacto del equipo receptor? */
  contacted?: boolean;
}

export function buildServe({ server, playerId, tap, contacted = false }: ServeInput): ServeRecord {
  const landing = landingFromTap(tap, server);
  const quality = serveQuality(landing);
  return {
    by: server,
    playerId,
    landing,
    quality,
    ace: quality === "good" && landing === "opponent-court" && !contacted,
  };
}
