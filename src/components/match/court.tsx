"use client";

import { useMemo, useRef, useState } from "react";
import { oppositeSide, sideFromFraction, zoneCenter } from "@/lib/domain/court";
import type { Lineup, Side, Zone } from "@/lib/domain/types";
import { ZONES } from "@/lib/domain/types";
import type { RosterPlayer } from "@/lib/domain/roster";
import { cn } from "@/lib/utils";

export type CourtTapEvent =
  | { kind: "in"; side: Side; zone: Zone }
  | { kind: "out"; side: Side }
  | { kind: "net" };

export interface CourtFaultEvent {
  kind: "foot" | "net";
  side: Side;
}

interface CourtProps {
  lineup: Lineup;
  players: RosterPlayer[];
  switched: boolean;
  serving: Side;
  /** Pista interactiva para marcar el balón. */
  ballActive: boolean;
  /** Permite arrastrar jugadoras (colocación inicial). */
  moveActive: boolean;
  selectedId?: string | null;
  highlightIds?: string[];
  /** Tiempo acumulado por jugadora para mostrar en la ficha. */
  playerTime?: Record<string, number>;
  onBallTap: (tap: CourtTapEvent) => void;
  onFault: (fault: CourtFaultEvent) => void;
  onMove: (from: Zone, to: Zone) => void;
  onPlayerTap: (playerId: string, zone: Zone) => void;
  onEmptyTap?: (zone: Zone) => void;
  className?: string;
}

const PCT = (p: { x: number; y: number }) => ({ left: `${p.x}%`, top: `${p.y}%` });

export function Court({
  lineup,
  players,
  switched,
  serving,
  ballActive,
  moveActive,
  selectedId,
  highlightIds = [],
  playerTime = {},
  onBallTap,
  onFault,
  onMove,
  onPlayerTap,
  onEmptyTap,
  className,
}: CourtProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    id: string;
    from: Zone;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  /** Mitad izquierda y derecha según el cambio de campo. */
  const leftSide: Side = switched ? "them" : "us";
  const rightSide: Side = switched ? "us" : "them";
  const ourHalfLeft = leftSide === "us";

  const playerMap = useMemo(() => {
    const m = new Map<string, RosterPlayer>();
    for (const p of players) m.set(p.id, p);
    return m;
  }, [players]);

  /** Fracción 0–1 dentro del lienzo de pista. */
  const rel = (clientX: number, clientY: number) => {
    const rect = surfaceRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  };

  function zoneAt(x: number, y: number, side: Side): Zone {
    let best: Zone = 6;
    let bestDist = Infinity;
    for (const z of ZONES) {
      const c = zoneCenter(side, z, switched);
      const d = (c.x / 100 - x) ** 2 + (c.y / 100 - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }

  function halfTap(side: Side) {
    if (!ballActive) return;
    onBallTap({ kind: "in", side, zone: 3 });
  }

  function handlePointerDown(e: React.PointerEvent, id: string, zone: Zone) {
    e.stopPropagation();
    dragStart.current = { x: e.clientX, y: e.clientY };
    if (!moveActive) return;
    const p = rel(e.clientX, e.clientY);
    setDrag({ id, from: zone, x: p.x, y: p.y, moved: false });
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // punteros sintéticos o no activos
    }
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!drag || !dragStart.current) return;
    const p = rel(e.clientX, e.clientY);
    const dist = Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y);
    setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || dist > 12 });
  }

  function handlePointerUp(e: React.PointerEvent, id: string, zone: Zone) {
    e.stopPropagation();
    if (!moveActive) {
      dragStart.current = null;
      return;
    }
    if (!drag) return;
    const p = rel(e.clientX, e.clientY);
    const wasMoved = drag.moved;
    setDrag(null);
    dragStart.current = null;
    if (!wasMoved) {
      onPlayerTap(id, zone);
      return;
    }
    // Solo se puede soltar en nuestra propia mitad.
    const targetSide = sideFromFraction(p.x, switched);
    if (targetSide !== "us") return;
    const target = zoneAt(p.x, p.y, "us");
    if (target !== zone) onMove(zone, target);
  }

  const ourHalfLabel = ourHalfLeft ? "Campo propio · nosotras" : "Campo propio · nosotras";

  return (
    <div className={cn("flex flex-1 flex-col gap-1.5", className)} data-tour="court">
      {/* Bandas superiores */}
      <Bands row="top" leftSide={leftSide} rightSide={rightSide} onTap={onBallTap} enabled={ballActive} />

      <div
        className="grid flex-1 gap-1.5"
        style={{
          gridTemplateColumns: "26px 26px minmax(0,1fr) 26px 26px",
          minHeight: "clamp(360px, 46vh, 560px)",
        }}
      >
        <OutsideBand
          side={leftSide}
          align="left"
          onTap={onBallTap}
          enabled={ballActive}
        />
        <FootFaultLine
          side={leftSide}
          onFault={onFault}
          enabled={ballActive && serving === leftSide}
        />

        {/* Superficie de la pista */}
        <div
          ref={surfaceRef}
          data-court
          className="relative grid overflow-hidden rounded-md border-[3px] border-surface shadow-inner"
          style={{
            touchAction: "none",
            userSelect: "none",
            gridTemplateColumns: ourHalfLeft ? "3fr 2fr" : "2fr 3fr",
          }}
        >
          {/* Mitad izquierda */}
          {leftSide === "us" ? (
            <button
              type="button"
              onClick={() => halfTap("us")}
              className="relative bg-wood transition-colors hover:bg-wood-deep"
              aria-label="Balón en nuestra pista"
            >
              <HalfLabels zaga="left" />
            </button>
          ) : (
            <RivalHalf side="them" onTap={() => halfTap("them")} enabled={ballActive} />
          )}

          {/* Red: mitad superior con faltas propias/rival en paralelo */}
          <div
            className="absolute top-0 z-30 flex h-[52%] w-16 -translate-x-1/2 gap-1 p-0.5"
            style={{ left: ourHalfLeft ? "60%" : "40%" }}
          >
            <button
              type="button"
              onClick={() => onFault({ kind: "net", side: leftSide })}
              disabled={!ballActive}
              className={cn(
                "net-fault flex-1 overflow-hidden disabled:opacity-50",
                leftSide === "us" ? "net-fault-own" : "net-fault-rival",
              )}
              aria-label={`Falta de red ${leftSide === "us" ? "propia" : "rival"}`}
              title={`Falta de red ${leftSide === "us" ? "propia" : "rival"}`}
            >
              <span className="net-fault-label">
                FALTA RED {leftSide === "us" ? "PROPIA" : "RIVAL"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onFault({ kind: "net", side: rightSide })}
              disabled={!ballActive}
              className={cn(
                "net-fault flex-1 overflow-hidden disabled:opacity-50",
                rightSide === "us" ? "net-fault-own" : "net-fault-rival",
              )}
              aria-label={`Falta de red ${rightSide === "us" ? "propia" : "rival"}`}
              title={`Falta de red ${rightSide === "us" ? "propia" : "rival"}`}
            >
              <span className="net-fault-label">
                FALTA RED {rightSide === "us" ? "PROPIA" : "RIVAL"}
              </span>
            </button>
          </div>

          {/* Red inferior: balón a la red */}
          <button
            type="button"
            onClick={() => onBallTap({ kind: "net" })}
            disabled={!ballActive}
            className="absolute bottom-0 z-20 h-[48%] w-5 -translate-x-1/2 bg-net/90 text-white transition-colors hover:bg-brick disabled:opacity-50"
            style={{ left: ourHalfLeft ? "60%" : "40%" }}
            aria-label="Balón a la red"
            title="Balón a la red"
          >
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 [writing-mode:vertical-rl] text-[9px] font-semibold uppercase tracking-widest">
              RED · 2,10 m
            </span>
          </button>

          {/* Mitad derecha */}
          {rightSide === "us" ? (
            <button
              type="button"
              onClick={() => halfTap("us")}
              className="relative bg-wood transition-colors hover:bg-wood-deep"
              aria-label="Balón en nuestra pista"
            >
              <HalfLabels zaga="right" />
            </button>
          ) : (
            <RivalHalf side="them" onTap={() => halfTap("them")} enabled={ballActive} />
          )}

          {/* Zonas y jugadoras: solo en nuestra mitad */}
          {ZONES.map((zone) => {
            const id = lineup[zone];
            const c = zoneCenter("us", zone, switched);
            const player = id ? playerMap.get(id) : undefined;

            if (!id) {
              return (
                <button
                  key={`empty-${zone}`}
                  type="button"
                  data-lineup-zone={zone}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEmptyTap?.(zone);
                  }}
                  style={PCT(c)}
                  className="absolute z-10 grid h-[16%] max-h-14 w-[13%] max-w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border border-dashed border-ink/30 bg-surface/40 text-ink/40 transition hover:border-plum hover:text-plum"
                  aria-label={`Colocar jugadora en posición ${zone}`}
                >
                  <span className="text-base leading-none">+</span>
                </button>
              );
            }

            const isDragging = drag?.id === id && drag.moved;
            const selected = selectedId === id;
            const highlighted = highlightIds.includes(id);
            const isServer = zone === 1 && serving === "us";

            return (
              <button
                key={id}
                type="button"
                data-lineup-zone={zone}
                onPointerDown={(e) => handlePointerDown(e, id, zone)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => handlePointerUp(e, id, zone)}
                onPointerCancel={() => setDrag(null)}
                onClick={() => {
                  if (!moveActive) onPlayerTap(id, zone);
                }}
                style={{
                  ...(isDragging
                    ? { left: `${drag.x * 100}%`, top: `${drag.y * 100}%` }
                    : PCT(c)),
                  zIndex: isDragging ? 40 : 10,
                  transition: isDragging ? "none" : "left 150ms ease, top 150ms ease",
                }}
                className={cn(
                  "court-token absolute z-10 flex w-[18%] max-w-[120px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-md border-2 bg-surface p-1 text-center shadow-sm md:w-[15%] md:max-w-[150px] md:flex-row md:items-center md:gap-1.5 md:text-left",
                  selected
                    ? "border-green ring-2 ring-green-soft"
                    : highlighted
                      ? "border-green/70 ring-2 ring-green-soft"
                      : "border-plum",
                  isDragging && "scale-105 shadow-lg",
                )}
                aria-label={`${player?.name ?? id}, dorsal ${player?.number ?? "?"}, zona ${zone}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-plum font-mono text-[12px] font-semibold text-white">
                  {player?.number ?? "?"}
                </span>
                <span className="flex w-full min-w-0 flex-col items-center md:w-auto md:flex-1 md:items-start">
                  <span className="w-full truncate text-[10px] font-semibold leading-tight text-ink md:text-[11px]">
                    {shortName(player?.name ?? "")}
                  </span>
                  <span className="flex items-center justify-center gap-1 md:justify-start">
                    {isServer ? (
                      <span className="rounded bg-green-soft px-1 text-[8px] font-semibold uppercase text-green-ink">
                        Saque
                      </span>
                    ) : (
                      <span className="tnum font-mono text-[8px] text-muted md:text-[9px]">
                        {formatShort(playerTime[id] ?? 0)}
                      </span>
                    )}
                    <span className="font-mono text-[8px] text-muted md:text-[9px]">Z{zone}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <FootFaultLine
          side={rightSide}
          onFault={onFault}
          enabled={ballActive && serving === rightSide}
        />
        <OutsideBand
          side={rightSide}
          align="right"
          onTap={onBallTap}
          enabled={ballActive}
        />
      </div>

      {/* Bandas inferiores */}
      <Bands row="bottom" leftSide={leftSide} rightSide={rightSide} onTap={onBallTap} enabled={ballActive} />

      {ballActive && (
        <p className="text-center text-[11px] text-muted">
          Toca dónde cae el balón · bandas = fuera · red y línea de saque = falta
        </p>
      )}
      {moveActive && (
        <p className="text-center text-[11px] text-muted">
          Arrastra para colocar · toca una zona para cambiar de posición
        </p>
      )}
      <span className="sr-only">{ourHalfLabel}</span>
    </div>
  );
}

function OutsideBand({
  side,
  align,
  onTap,
  enabled,
}: {
  side: Side;
  align: "left" | "right";
  onTap: (tap: CourtTapEvent) => void;
  enabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onTap({ kind: "out", side })}
      disabled={!enabled}
      className="court-band flex items-center justify-center overflow-hidden disabled:opacity-50"
      data-side={side}
      aria-label={`Balón fuera del fondo ${side === "us" ? "propio" : "rival"}`}
    >
      <span
        className={cn(
          "[writing-mode:vertical-rl] text-[10px] tracking-wider",
          align === "left" && "rotate-180",
        )}
      >
        {side === "us" ? "FONDO PROPIO · FUERA" : "FONDO RIVAL · FUERA"}
      </span>
    </button>
  );
}

function FootFaultLine({
  side,
  onFault,
  enabled,
}: {
  side: Side;
  onFault: (fault: CourtFaultEvent) => void;
  enabled: boolean;
}) {
  const own = side === "us";
  return (
    <button
      type="button"
      onClick={() => onFault({ kind: "foot", side })}
      disabled={!enabled}
      data-side={side}
      className="court-band court-band-fault flex items-center justify-center overflow-hidden disabled:opacity-50"
      aria-label={`Falta al pisar la línea de saque ${own ? "propia" : "del rival"}`}
      title={`Falta al pisar la línea de saque (${own ? "nosotras" : "rival"})`}
    >
      <span className="[writing-mode:vertical-rl] rotate-180 text-[9px] font-bold uppercase tracking-wider">
        {own ? "FALTA · PISAR LÍNEA" : "FALTA · LÍNEA RIVAL"}
      </span>
    </button>
  );
}

function Bands({
  row,
  leftSide,
  rightSide,
  onTap,
  enabled,
}: {
  row: "top" | "bottom";
  leftSide: Side;
  rightSide: Side;
  onTap: (tap: CourtTapEvent) => void;
  enabled: boolean;
}) {
  const arrow = row === "top" ? "▲" : "▼";
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {[
        { side: leftSide, align: "left" as const },
        { side: rightSide, align: "right" as const },
      ].map(({ side, align }) => (
        <button
          key={side}
          type="button"
          onClick={() => onTap({ kind: "out", side })}
          disabled={!enabled}
          className="court-band flex min-h-8 items-center justify-center gap-1.5 px-2"
          data-side={side}
          aria-label={`Banda ${row === "top" ? "superior" : "inferior"} ${side === "us" ? "propia" : "rival"} fuera`}
          style={{ textAlign: align }}
        >
          <span aria-hidden className="text-[9px] opacity-70">
            {arrow}
          </span>
          <span>
            {side === "us"
              ? `Banda ${row === "top" ? "superior" : "inferior"} propia · fuera (+1 nosotras)`
              : `Banda ${row === "top" ? "superior" : "inferior"} rival · fuera (saque malo / +1 rival)`}
          </span>
        </button>
      ))}
    </div>
  );
}

function HalfLabels({ zaga }: { zaga: "left" | "right" }) {
  const zagaClass = zaga === "left" ? "left-1" : "right-1";
  // En móvil se apilan en el borde exterior; en escritorio las delanteras se
  // separan de la red para no tapar las faltas de red.
  const delanterasClass =
    zaga === "left" ? "left-1 md:left-[34%]" : "right-1 md:right-[34%]";
  return (
    <>
      <span
        className={cn(
          "pointer-events-none absolute top-1 rounded bg-surface/90 px-1.5 py-0.5 text-[8px] font-semibold text-ink md:text-[9px]",
          zagaClass,
        )}
      >
        {zaga === "left" ? "Zaga (Z5 · Z6 · Z1)" : "Zaga (Z1 · Z6 · Z5)"}
      </span>
      <span
        className={cn(
          "pointer-events-none absolute top-6 rounded bg-surface/90 px-1.5 py-0.5 text-[8px] font-semibold text-ink md:top-1 md:text-[9px]",
          delanterasClass,
        )}
      >
        {zaga === "left" ? "Delanteras (Z4 · Z3 · Z2)" : "Delanteras (Z2 · Z3 · Z4)"}
      </span>
    </>
  );
}

function RivalHalf({
  side,
  onTap,
  enabled,
}: {
  side: Side;
  onTap: () => void;
  enabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={!enabled}
      className="relative bg-zone/90 transition-colors hover:bg-zone"
      aria-label="Balón en la pista rival"
    >
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 pl-8 md:p-3 md:pl-10">
        <span className="rounded-md border border-line bg-surface/90 px-2 py-1.5 text-center md:px-3 md:py-2">
          <span className="block text-[10px] font-semibold text-ink md:text-[11px]">Suelo pista rival</span>
          <span className="block text-[9px] text-muted md:text-[10px]">Punto nuestro · saque bueno</span>
        </span>
      </span>
      <span className="sr-only">{oppositeSide(side)}</span>
    </button>
  );
}

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  return `${parts[0]} ${parts[1][0]}.`;
}

function formatShort(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
