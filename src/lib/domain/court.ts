import type { Side, Zone } from "./types";

/**
 * Geometría de la pista (horizontal, red en el centro).
 * Coordenadas en porcentaje del lienzo de pista: x 0–100, y 0–100.
 *
 * Mitad izquierda = campo propio por defecto. Cada mitad es una rejilla de
 * 2 columnas (zaga / delanteras) por 3 filas.
 */
export const ZONES_PCT: Record<Side, Record<Zone, { x: number; y: number }>> = {
  us: {
    5: { x: 14, y: 22 },
    4: { x: 36, y: 22 },
    6: { x: 14, y: 50 },
    3: { x: 36, y: 50 },
    1: { x: 14, y: 78 },
    2: { x: 36, y: 78 },
  },
  them: {
    2: { x: 64, y: 22 },
    3: { x: 64, y: 50 },
    4: { x: 64, y: 78 },
    1: { x: 86, y: 22 },
    6: { x: 86, y: 50 },
    5: { x: 86, y: 78 },
  },
};

export function oppositeSide(side: Side): Side {
  return side === "us" ? "them" : "us";
}

/**
 * Centro de cada posición. `switched` invierte las mitades tras el cambio de
 * campo: nuestro equipo se dibuja en la mitad contraria.
 */
export function zoneCenter(side: Side, zone: Zone, switched = false): { x: number; y: number } {
  const effective = switched ? oppositeSide(side) : side;
  const isLeft = switched ? side === "them" : side === "us";
  // Nuestra mitad ocupa el 60 % y la rival el 40 %.
  const width = side === "us" ? 60 : 40;
  const start = isLeft ? 0 : 100 - width;
  const delantera = zone === 2 || zone === 3 || zone === 4;
  const offset = delantera ? (isLeft ? 0.72 : 0.28) : isLeft ? 0.28 : 0.72;
  return {
    x: start + offset * width,
    y: ZONES_PCT[effective][zone].y,
  };
}

/** Mitad de pista a partir de la posición horizontal (0–1) y el cambio de campo. */
export function sideFromFraction(x: number, switched = false): Side {
  // Con el equipo propio a la izquierda, su mitad llega hasta el 60 %;
  // con el campo cambiado, ocupa del 40 % al 100 %.
  return switched ? (x < 0.4 ? "them" : "us") : x < 0.6 ? "us" : "them";
}
