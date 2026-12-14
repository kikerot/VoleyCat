"use client";

import { formatClock } from "@/lib/utils";
import type { MatchState, Side } from "@/lib/domain/types";
import { isDecidingSet, setRuleFor, type RulesProfile } from "@/lib/domain/rules";
import { cn } from "@/lib/utils";

interface ScoreboardProps {
  state: MatchState;
  rules: RulesProfile;
  now: number;
  ourName: string;
  theirName: string;
  venue?: "home" | "away";
  onAdjust: (side: Side, delta: 1 | -1) => void;
  onEndSet: () => void;
  onSwitchCourt: () => void;
  onEndMatch: () => void;
  /** Pista rápida pública: el nombre del rival se escribe aquí mismo. */
  onRivalNameChange?: (name: string) => void;
  /** Deja hueco al logo flotante del menú. */
  reserveBrandSpace?: boolean;
}

export function Scoreboard({
  state,
  rules,
  now,
  ourName,
  theirName,
  venue = "home",
  onAdjust,
  onEndSet,
  onSwitchCourt,
  onEndMatch,
  onRivalNameChange,
  reserveBrandSpace,
}: ScoreboardProps) {
  const setMs =
    state.status === "live" && state.setStartedAt
      ? now - state.setStartedAt
      : state.setEndedAt && state.setStartedAt
        ? state.setEndedAt - state.setStartedAt
        : 0;

  const startAt = state.setStartedAt
    ? new Date(state.setStartedAt).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";

  const setLabel =
    state.status === "live"
      ? `Set ${state.currentSet} · En juego`
      : state.status === "set-break"
        ? `Set ${state.history.length} · Finalizado`
        : `Set ${Math.max(1, state.currentSet)} · Preparación`;

  const activeSet = Math.max(1, state.currentSet);
  const rule = setRuleFor(rules, activeSet);
  const decisive = isDecidingSet(rules, activeSet);
  const switchAt = rules.courtSwitch.decisiveSetPoint;
  const switchDue =
    decisive && switchAt !== null && (state.score.us === switchAt || state.score.them === switchAt);

  return (
    <section
      aria-label="Marcador y control de set"
      className="card grid grid-cols-1 items-center gap-3 p-3 md:grid-cols-12 md:gap-4"
    >
      {/* Equipo local / nosotras */}
      <div
        className={cn(
          "order-1 flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 md:col-span-4",
          reserveBrandSpace && "pl-12",
        )}
      >
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1.5">
            <span className="badge badge-plum">
              {venue === "home" ? "LOCAL" : "VISITANTE"}
            </span>
            {state.serving === "us" && <span className="badge badge-green">Al saque</span>}
          </div>
          <span className="mt-1 truncate font-display text-[15px] font-semibold text-ink">
            {ourName}
          </span>
        </div>        <div className="flex shrink-0 items-center gap-1">
          <ScoreButton label={`Restar punto a ${ourName}`} onClick={() => onAdjust("us", -1)} />
          <span className="tnum min-w-14 text-center font-mono text-[44px] font-bold leading-none text-plum">
            {state.score.us}
          </span>
          <ScoreButton
            label={`Sumar punto a ${ourName}`}
            onClick={() => onAdjust("us", 1)}
            plus
          />
        </div>
      </div>

      {/* Centro: set, reloj y controles */}
      <div className="order-3 flex flex-col items-center gap-2 text-center md:order-2 md:col-span-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-[12px] font-semibold text-muted">Inicio: {startAt}</span>
          <span className="badge badge-plum">{setLabel}</span>
          <span className="badge badge-neutral">a {rule.points}</span>
          {decisive && switchAt !== null && (
            <span className={cn("badge", switchDue ? "badge-green" : "badge-neutral")}>
              {switchDue ? "Cambio de campo ahora" : `Campo al ${switchAt}`}
            </span>
          )}
          <span className="tnum font-mono text-[13px] font-semibold text-ink">
            {formatClock(setMs)}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-[26px] font-bold leading-none text-ink">
          <span className="tnum">{state.setsWon.us}</span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">sets</span>
          <span className="tnum">{state.setsWon.them}</span>
        </div>

        <div className="flex items-center justify-center gap-2">
          <SquareButton
            label="Finalizar set"
            short="FIN SET"
            onClick={onEndSet}
            disabled={state.status !== "live"}
            tone="green"
          >
            <StopIcon />
          </SquareButton>
          <SquareButton
            label="Cambiar campo"
            short={"CAMBIO\nCAMPO"}
            onClick={onSwitchCourt}
            tone="neutral"
          >
            <SwapIcon />
          </SquareButton>
          <SquareButton label="Fin partido" short="FIN" onClick={onEndMatch} tone="brick">
            <FlagIcon />
          </SquareButton>
        </div>
      </div>

      {/* Equipo rival */}
      <div className="order-2 flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 md:order-3 md:col-span-4 md:flex-row-reverse">
        <div className="flex min-w-0 flex-col md:items-end">
          <div className="flex items-center gap-1.5">
            <span className="badge badge-neutral">{venue === "home" ? "VISITANTE" : "LOCAL"}</span>
            {state.serving === "them" && <span className="badge badge-brick">Al saque</span>}
          </div>
          {onRivalNameChange ? (
            <input
              value={theirName}
              onChange={(e) => onRivalNameChange(e.target.value)}
              placeholder="Escribe el rival"
              maxLength={60}
              aria-label="Nombre del equipo rival"
              className="mt-1 w-full min-w-0 rounded border border-line bg-surface px-2 py-1 text-right font-display text-[15px] font-semibold text-ink outline-none transition-colors placeholder:font-normal placeholder:text-muted focus:border-plum md:max-w-52"
            />
          ) : (
            <span className="mt-1 truncate font-display text-[15px] font-semibold text-ink">
              {theirName}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ScoreButton
            label={`Restar punto a ${theirName}`}
            onClick={() => onAdjust("them", -1)}
          />
          <span className="tnum min-w-14 text-center font-mono text-[44px] font-bold leading-none text-brick">
            {state.score.them}
          </span>
          <ScoreButton
            label={`Sumar punto a ${theirName}`}
            onClick={() => onAdjust("them", 1)}
            plus
          />
        </div>
      </div>

      <span className="sr-only">{rules.name}</span>
    </section>
  );
}

function SquareButton({
  label,
  short,
  onClick,
  disabled,
  tone,
  children,
}: {
  label: string;
  short: string;
  onClick: () => void;
  disabled?: boolean;
  tone: "green" | "neutral" | "brick";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        tone === "green" && "border-green bg-green-soft text-green-ink hover:bg-green-soft/80",
        tone === "neutral" && "border-line bg-surface text-ink hover:bg-surface-3",
        tone === "brick" && "border-brick bg-brick-soft text-brick-ink hover:bg-brick-soft/80",
      )}
    >
      {children}
      <span className="whitespace-pre-line text-center text-[8px] font-bold uppercase leading-[0.95] tracking-wide">
        {short}
      </span>
    </button>
  );
}

function ScoreButton({
  label,
  onClick,
  plus,
}: {
  label: string;
  onClick: () => void;
  plus?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "grid h-9 w-9 place-items-center rounded-[6px] border border-line text-ink transition-colors",
        plus ? "bg-surface-3 hover:bg-plum-soft" : "bg-surface hover:bg-surface-3",
      )}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
        <path d="M5 12h14" />
        {plus && <path d="M12 5v14" />}
      </svg>
    </button>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function SwapIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M7 4 3 8l4 4" />
      <path d="M3 8h14a4 4 0 0 1 0 8h-2" />
      <path d="m17 20 4-4-4-4" />
    </svg>
  );
}
function FlagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M5 21V4M5 4h11l-1.5 3.5L16 11H5" />
    </svg>
  );
}
