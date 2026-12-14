"use client";

import { useMemo } from "react";
import type { MatchEvent } from "@/lib/domain/types";
import type { RosterPlayer } from "@/lib/domain/roster";
import { describeEvent } from "@/lib/domain/describe";
import { formatClock } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface HistoryDrawerProps {
  events: MatchEvent[];
  roster: RosterPlayer[];
  canUndo: boolean;
  onUndo: () => void;
  onClose: () => void;
}

export function HistoryDrawer({ events, roster, canUndo, onUndo, onClose }: HistoryDrawerProps) {
  const name = useMemo(() => {
    const map = new Map(roster.map((p) => [p.id, `${p.number} ${p.name}`]));
    return (id: string | null | undefined) => (id ? (map.get(id) ?? "—") : "—");
  }, [roster]);

  const voided = useMemo(
    () =>
      new Set(
        events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
      ),
    [events],
  );

  const rows = useMemo(
    () =>
      events
        .filter((e) => e.type !== "void")
        .map((e) => ({ event: e, text: describeEvent(e, name), undone: voided.has(e.id) }))
        .reverse(),
    [events, name, voided],
  );

  const t0 = events[0]?.at ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Historial</h2>
            <p className="text-[11px] text-muted">{rows.length} acciones registradas</p>
          </div>
          <button onClick={onClose} className="btn btn-outline h-9 px-3 text-[12px]">
            Cerrar
          </button>
        </div>

        <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {rows.length === 0 && (
            <li className="py-10 text-center text-[13px] text-muted">Aún no hay acciones.</li>
          )}
          {rows.map(({ event, text, undone }) => (
            <li
              key={event.id}
              className={cn(
                "flex items-start gap-2 rounded-md px-2.5 py-2 text-[12px]",
                undone ? "opacity-45 line-through" : "bg-surface-2",
              )}
            >
              <span className="tnum mt-0.5 shrink-0 font-mono text-[10px] text-muted">
                {formatClock(event.at - t0)}
              </span>
              <span className="min-w-0 flex-1 text-ink">{text}</span>
            </li>
          ))}
        </ol>

        <div className="border-t border-line p-3">
          <button className="btn btn-primary w-full" disabled={!canUndo} onClick={onUndo}>
            Deshacer última acción
          </button>
        </div>
      </div>
    </div>
  );
}
