"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lineup, Side, Zone } from "@/lib/domain/types";
import { ZONES } from "@/lib/domain/types";
import type { RosterPlayer } from "@/lib/domain/roster";
import { cn } from "@/lib/utils";

interface LineupSetupProps {
  title: string;
  subtitle?: string;
  lineup: Lineup;
  roster: RosterPlayer[];
  serving: Side;
  suggestions?: { zones: Lineup; count: number }[];
  onChangeServing: (side: Side) => void;
  onSet: (zone: Zone, playerId: string | null) => void;
  onStart: () => void;
  onCancel?: () => void;
  startLabel?: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Pista rápida: abre el modal para completar la plantilla. */
  onAddPlayers?: () => void;
}

export function LineupSetup({
  title,
  subtitle,
  lineup,
  roster,
  serving,
  suggestions = [],
  onChangeServing,
  onSet,
  onStart,
  onCancel,
  startLabel = "Empezar set",
  selected,
  onSelect,
  onAddPlayers,
}: LineupSetupProps) {
  const onCourt = useMemo(
    () => new Set(Object.values(lineup).filter(Boolean) as string[]),
    [lineup],
  );
  const bench = roster.filter((p) => !onCourt.has(p.id));
  const filled = onCourt.size;
  const playerOf = (id: string | null) => roster.find((p) => p.id === id);

  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const startRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const movedRef = useRef(false);
  const hoverRef = useRef<HTMLElement | null>(null);
  const lastTapRef = useRef<{ id: string; at: number } | null>(null);
  const lastPlacedRef = useRef<{ id: string; at: number } | null>(null);

  useEffect(() => {
    return () => document.body.classList.remove("dragging-lineup");
  }, []);

  function zoneUnder(x: number, y: number): HTMLElement | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    return el?.closest<HTMLElement>("[data-lineup-zone]") ?? null;
  }

  function highlight(el: HTMLElement | null) {
    if (hoverRef.current === el) return;
    hoverRef.current?.classList.remove("drop-hover");
    el?.classList.add("drop-hover");
    hoverRef.current = el;
  }

  function clearDrag() {
    highlight(null);
    document.body.classList.remove("dragging-lineup");
    startRef.current = null;
    setDrag(null);
  }

  function benchDown(event: React.PointerEvent, id: string) {
    startRef.current = { id, x: event.clientX, y: event.clientY };
    movedRef.current = false;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // punteros sintéticos o no activos
    }
  }

  function benchMove(event: React.PointerEvent) {
    const start = startRef.current;
    if (!start) return;
    if (!drag && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) return;
    movedRef.current = true;
    document.body.classList.add("dragging-lineup");
    setDrag({ id: start.id, x: event.clientX, y: event.clientY });
    highlight(zoneUnder(event.clientX, event.clientY));
  }

  function benchUp(event: React.PointerEvent) {
    const start = startRef.current;
    if (start && movedRef.current) {
      const target = zoneUnder(event.clientX, event.clientY);
      const zone = Number(target?.dataset.lineupZone);
      if (zone >= 1 && zone <= 6) onSet(zone as Zone, start.id);
    }
    clearDrag();
  }

  /** Coloca a la jugadora en la primera zona libre del sexteto. */
  function placeNext(id: string, at: number) {
    // Evita que el click doble y el evento dblclick coloquen dos veces seguidas.
    if (lastPlacedRef.current?.id === id && at - lastPlacedRef.current.at < 500) return;
    if (Object.values(lineup).includes(id)) return;
    const freeZone = ZONES.find((z) => !lineup[z]);
    if (!freeZone) return;
    lastPlacedRef.current = { id, at };
    onSet(freeZone, id);
    onSelect(null);
    lastTapRef.current = null;
  }

  function benchClick(id: string, at: number) {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    // Doble pulsación (ratón o táctil): coloca directamente en la siguiente zona.
    if (lastTapRef.current?.id === id && at - lastTapRef.current.at < 450) {
      placeNext(id, at);
      return;
    }
    lastTapRef.current = { id, at };
    onSelect(selected === id ? null : id);
  }

  function pickZone(zone: Zone) {
    if (!selected) return;
    onSet(zone, selected);
    onSelect(null);
  }

  return (
    <div className="flex h-full flex-col gap-3" data-tour="lineup-setup">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-[11px] text-muted">{subtitle}</p>}
        </div>
        <span
          className={cn(
            "badge shrink-0",
            filled === 6 ? "badge-green" : "badge-neutral",
          )}
        >
          {filled}/6
        </span>
      </div>

      {suggestions.length > 0 && (
        <button
          type="button"
          onClick={() => ZONES.forEach((z) => onSet(z, suggestions[0].zones[z]))}
          className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-left text-[11px] text-muted transition-colors hover:bg-surface-3"
        >
          <span>
            Sexteto más repetido ({suggestions[0].count}×)
          </span>
          <span className="badge badge-plum">Usar</span>
        </button>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        {ZONES.map((zone) => {
          const p = playerOf(lineup[zone]);
          return (
            <button
              key={zone}
              type="button"
              data-lineup-zone={zone}
              onClick={() => (lineup[zone] ? onSet(zone, null) : pickZone(zone))}
              className={cn(
                "flex flex-col items-center gap-1 rounded-md border p-1.5 transition-colors",
                p
                  ? "border-plum bg-plum-soft"
                  : selected
                    ? "border-dashed border-green bg-green-soft/50"
                    : "border-dashed border-line bg-surface-2 hover:bg-surface-3",
              )}
            >
              <span className="font-mono text-[9px] uppercase tracking-widest text-muted">
                z{zone}
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-plum font-mono text-[12px] font-semibold text-white">
                {p ? p.number : "+"}
              </span>
              <span className="w-full truncate text-center text-[10px] text-ink">
                {p ? p.name.split(" ")[0] : "vacío"}
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-ink">Disponibles</p>
        <div className="flex flex-wrap gap-1.5">
          {bench.map((p) => (
            <button
              key={p.id}
              type="button"
              onPointerDown={(e) => benchDown(e, p.id)}
              onPointerMove={benchMove}
              onPointerUp={benchUp}
              onPointerCancel={clearDrag}
              onClick={(event) => benchClick(p.id, event.timeStamp)}
              onDoubleClick={(event) => {
                event.preventDefault();
                placeNext(p.id, event.timeStamp);
              }}
              style={{ touchAction: "none" }}
              className={cn(
                "flex cursor-grab items-center gap-1.5 rounded-md border px-2 py-1.5 transition-colors active:cursor-grabbing",
                selected === p.id
                  ? "border-plum bg-plum-soft"
                  : "border-line bg-surface-2 hover:bg-surface-3",
              )}
            >
              <span className="font-mono text-[11px] font-semibold text-plum">{p.number}</span>
              <span className="text-[11px] text-ink">{p.name}</span>
            </button>
          ))}
          {bench.length === 0 && roster.length > 0 && (
            <p className="text-[11px] text-muted">Todas en pista.</p>
          )}
        </div>
        {onAddPlayers && (
          <button
            type="button"
            onClick={onAddPlayers}
            data-tour="open-roster"
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-plum/40 bg-plum-soft/40 px-3 py-3 text-[12px] font-semibold text-plum-ink transition-colors hover:bg-plum-soft"
          >
            <PlusIcon /> Completar equipo y abrir la pista
          </button>
        )}
        {bench.length > 0 && (
          <p className="mt-1.5 text-[10px] leading-snug text-muted">
            Arrastra una jugadora a su posición, toca jugadora y zona, o doble pulsa para colocarla
            en la siguiente zona libre.
          </p>
        )}
        {selected && (
          <p className="mt-2 animate-rise text-[11px] text-plum">
            Toca una zona para colocar a {playerOf(selected)?.name}.
          </p>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-ink">Saque inicial</p>
        <div className="grid grid-cols-2 gap-1.5 rounded-md border border-line bg-surface-3 p-1">
          <button
            type="button"
            onClick={() => onChangeServing("us")}
            className={cn(
              "min-h-9 rounded-[6px] text-[12px] font-semibold transition-colors",
              serving === "us" ? "bg-plum text-white" : "text-muted hover:bg-surface-4",
            )}
          >
            Sacamos nosotras
          </button>
          <button
            type="button"
            onClick={() => onChangeServing("them")}
            className={cn(
              "min-h-9 rounded-[6px] text-[12px] font-semibold transition-colors",
              serving === "them" ? "bg-brick text-white" : "text-muted hover:bg-surface-4",
            )}
          >
            Saca el rival
          </button>
        </div>
      </div>

      <div className="mt-auto flex gap-2 border-t border-line pt-3">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-outline px-3 text-[13px]">
            Cancelar
          </button>
        )}
        <button
          type="button"
          data-tour="lineup-start"
          className="btn btn-primary flex-1"
          disabled={filled !== 6}
          onClick={onStart}
        >
          {filled === 6 ? startLabel : `Faltan ${6 - filled} jugadoras`}
        </button>
      </div>

      {drag && (
        <div
          className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-1/2"
          style={{ left: drag.x, top: drag.y }}
          aria-hidden
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-plum px-3 py-1.5 text-[12px] font-semibold text-white shadow-xl ring-2 ring-plum-soft">
            <span className="font-mono">{playerOf(drag.id)?.number}</span>
            {playerOf(drag.id)?.name}
          </span>
        </div>
      )}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
