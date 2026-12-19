"use client";

import type { MatchState, Side } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

interface CourtToolbarProps {
  state: MatchState;
  serving: Side;
  onRotate: (side: Side) => void;
  onSetServing: (side: Side) => void;
  onAce: () => void;
  onTechnicalFault: () => void;
  onTimeout: () => void;
}

export function CourtToolbar({
  state,
  serving,
  onRotate,
  onSetServing,
  onAce,
  onTechnicalFault,
  onTimeout,
}: CourtToolbarProps) {
  const live = state.status === "live";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2" data-tour="toolbar">
      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => onRotate("us")}
          disabled={!live}
          className="btn btn-soft min-h-10 px-1.5 text-[12px] sm:px-3 sm:text-[13px]"
        >
          <RotateIcon /> Rotar<span className="hidden sm:inline"> equipo</span>
        </button>
        <button
          type="button"
          onClick={onTechnicalFault}
          disabled={!live}
          data-tour="fault"
          className="btn btn-reset min-h-10 px-1.5 text-[12px] sm:px-3"
          title="Registrar falta técnica"
        >
          <WarningIcon /> Falta<span className="hidden sm:inline"> técnica</span>
        </button>

        <div
          data-tour="serve"
          className="inline-flex items-center gap-0.5 rounded-md border border-line bg-surface-3 p-0.5 sm:gap-1 sm:p-1"
        >
          <button
            type="button"
            onClick={() => onSetServing("us")}
            disabled={!live}
            className={cn(
              "min-h-8 whitespace-nowrap rounded-[6px] px-1 text-[10px] font-semibold transition-colors sm:px-3 sm:text-[12px]",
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
              "min-h-8 whitespace-nowrap rounded-[6px] px-1 text-[10px] font-semibold transition-colors sm:px-3 sm:text-[12px]",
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
          data-tour="ace"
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
            +1<span className="hidden sm:inline"> {serving === "us" ? "nosotras" : "rival"}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={onTimeout}
          disabled={!live}
          data-tour="timeout"
          title="Registrar tiempo muerto"
          className="btn btn-soft min-h-10 gap-1.5 px-2.5 text-[12px] sm:px-3"
        >
          <TimeoutIcon /> Tiempo muerto
        </button>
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
function TimeoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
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
