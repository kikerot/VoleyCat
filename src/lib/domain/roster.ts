/** Tipos de plantilla compartidos por la UI del partido. */

export type PlayerPosition =
  | "colocadora"
  | "opuesta"
  | "central"
  | "receptora"
  | "libero";

export interface RosterPlayer {
  id: string;
  name: string;
  number: number;
  /** Posición de referencia; no condiciona las reglas. */
  position: PlayerPosition;
  isLibero?: boolean;
}
