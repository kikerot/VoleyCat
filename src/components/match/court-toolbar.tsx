"use client";

import type { MatchState, Side } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

interface CourtToolbarProps {
  state: MatchState;
  serving: Side;
  stats: { good: number; bad: number; aces: number };
  onRotate: (side: Side) => void;
  onSetServing: (side: Side) => void;
  onAce: () => void;
  onTechnicalFault: () => void;
}

export function CourtToolbar({
  state,
  serving,
  stats,
  onRotate,
  onSetServing,
  onAce,
  onTechnicalFault,
}: CourtToolbarProps) {
  const live = state.status === "live";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRotate("us")}
          disabled={!live}
          className="btn btn-soft min-h-10 px-3 text-[13px]"
        >
          <RotateIcon /> Rotar equipo
        </button>
        <button
          type="button"
          onClick={onTechnicalFault}
          disabled={!live}
          className="btn min-h-10 border-brick bg-transparent px-3 text-[12px] text-brick-ink hover:bg-brick-soft"
          title="Registrar una falta técnica del equipo o del rival"
        >
          <WarningIcon /> Falta técnica
        </button>

        <div className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-3 p-1">
          <button
            type="button"
            onClick={() => onSetServing("us")}
            disabled={!live}
            className={cn(
              "min-h-8 rounded-[6px] px-3 text-[12px] font-semibold transition-colors",
              serving === "us"
                ? "bg-plum text-white"
                : "text-muted hover:bg-surface-4 hover:text-ink",
            )}
          >
            Saque nuestro
          </button>
          <button
            type="button"
            onClick={() => onSetServing("them")}
            disabled={!live}
            className={cn(
              "min-h-8 rounded-[6px] px-3 text-[12px] font-semibold transition-colors",
              serving === "them"
                ? "bg-brick text-white"
                : "text-muted hover:bg-surface-4 hover:text-ink",
            )}
          >
            Saque rival
          </button>
        </div>

        <button
          type="button"
          onClick={onAce}
          disabled={!live}
          title={
            serving === "us"
              ? "Anotar saque directo (ace): punto para nosotras"
              : "El rival saca directo: punto para el rival"
          }
          className={cn(
            "btn min-h-10 gap-1.5 px-3 text-[12px]",
            serving === "us"
              ? "border-green bg-green-soft text-green-ink"
              : "border-brick bg-brick-soft text-brick-ink",
          )}
        >
          <BoltIcon /> Saque directo
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
              serving === "us" ? "bg-green text-white" : "bg-brick text-white",
            )}
          >
            +1 {serving === "us" ? "nosotras" : "rival"}
          </span>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="badge badge-green">
          Buenos: <span className="tnum font-mono">{stats.good}</span>
        </span>
        <span className="badge badge-brick">
          Malos: <span className="tnum font-mono">{stats.bad}</span>
        </span>
        <span className="badge badge-plum">
          Directos: <span className="tnum font-mono">{stats.aces}</span>
        </span>
      </div>
    </div>
  );
}

function RotateIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 5v6h-6" />
    </svg>
  );
}
function WarningIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 2.5 20h19L12 3z" />
      <path d="M12 9v5M12 17h.01" />
    </svg>
  );
}
function BoltIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M13 2 4 14h6l-1 8 9-12h-6z" />
    </svg>
  );
}
