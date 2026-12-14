"use client";

import { useMemo } from "react";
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
}: LineupSetupProps) {
  const onCourt = useMemo(
    () => new Set(Object.values(lineup).filter(Boolean) as string[]),
    [lineup],
  );
  const bench = roster.filter((p) => !onCourt.has(p.id));
  const filled = onCourt.size;
  const playerOf = (id: string | null) => roster.find((p) => p.id === id);

  function pickZone(zone: Zone) {
    if (!selected) return;
    onSet(zone, selected);
    onSelect(null);
  }

  return (
    <div className="flex h-full flex-col gap-3">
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
              onClick={() => onSelect(selected === p.id ? null : p.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-md border px-2 py-1.5 transition-colors",
                selected === p.id
                  ? "border-plum bg-plum-soft"
                  : "border-line bg-surface-2 hover:bg-surface-3",
              )}
            >
              <span className="font-mono text-[11px] font-semibold text-plum">{p.number}</span>
              <span className="text-[11px] text-ink">{p.name}</span>
            </button>
          ))}
          {bench.length === 0 && <p className="text-[11px] text-muted">Todas en pista.</p>}
        </div>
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
          className="btn btn-primary flex-1"
          disabled={filled !== 6}
          onClick={onStart}
        >
          {filled === 6 ? startLabel : `Faltan ${6 - filled} jugadoras`}
        </button>
      </div>
    </div>
  );
}
