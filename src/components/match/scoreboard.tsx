"use client";

import { useEffect, useState } from "react";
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
  /** Logo del equipo rival (data URL). */
  rivalLogo?: string;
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
  rivalLogo,
  venue = "home",
  onAdjust,
  onEndSet,
  onSwitchCourt,
  onEndMatch,
  onRivalNameChange,
  reserveBrandSpace,
}: ScoreboardProps) {
  const [actionsOpen, setActionsOpen] = useState(false);

  useEffect(() => {
    if (!actionsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActionsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actionsOpen]);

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
      className="card grid grid-cols-2 items-stretch gap-3 p-3 md:grid-cols-12 md:items-center md:gap-4"
    >
      {/* Equipo local / nosotras */}
      <div
        className={cn(
          "order-1 flex flex-col items-stretch gap-2 rounded-md border border-line bg-surface-2 py-2 md:col-span-4 md:flex-row md:items-center md:justify-between md:gap-2",
          reserveBrandSpace ? "pl-9 pr-2 md:pl-12 md:pr-3" : "px-2 md:px-3",
        )}
      >
        <div className="flex min-w-0 flex-col items-center text-center md:items-start md:text-left">
          <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
            <span className="badge badge-plum">
              {venue === "home" ? "LOCAL" : "VISITANTE"}
            </span>
            {state.serving === "us" && <span className="badge badge-green">Al saque</span>}
          </div>
          <span className="mt-1 max-w-full truncate font-display text-[14px] font-semibold text-ink md:text-[15px]">
            {ourName}
          </span>
        </div>
        <div className="flex shrink-0 items-center justify-center gap-1">
          <ScoreButton label={`Restar punto a ${ourName}`} onClick={() => onAdjust("us", -1)} />
          <span className="tnum min-w-10 text-center font-mono text-[36px] font-bold leading-none text-plum md:min-w-14 md:text-[44px]">
            {state.score.us}
          </span>
          <ScoreButton
            label={`Sumar punto a ${ourName}`}
            onClick={() => onAdjust("us", 1)}
            plus
          />
        </div>
      </div>

      {/* Centro: set, reloj y acciones */}
      <div className="order-3 col-span-2 flex flex-col items-center gap-2 text-center md:order-2 md:col-span-4">
        <div className="flex flex-wrap items-center justify-center gap-1.5 md:gap-2">
          <span className="text-[11px] font-semibold text-muted md:text-[12px]">
            Inicio: {startAt}
          </span>
          <span className="badge badge-plum">{setLabel}</span>
          <span className="badge badge-neutral">a {rule.points}</span>
          {decisive && switchAt !== null && (
            <span className={cn("badge", switchDue ? "badge-green" : "badge-neutral")}>
              {switchDue ? "Cambio de campo ahora" : `Campo al ${switchAt}`}
            </span>
          )}
          <span className="tnum font-mono text-[12px] font-semibold text-ink md:text-[13px]">
            {formatClock(setMs)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
          <div className="flex items-center gap-2 font-mono text-[22px] font-bold leading-none text-ink md:gap-3 md:text-[26px]">
            <span className="tnum">{state.setsWon.us}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted md:text-[11px]">
              sets
            </span>
            <span className="tnum">{state.setsWon.them}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionsOpen(true)}
            className="btn btn-outline min-h-9 px-3 text-[11px] md:text-[12px]"
            aria-haspopup="dialog"
          >
            <ActionsIcon /> Acciones de partido
          </button>
        </div>
      </div>

      {/* Equipo rival */}
      <div className="order-2 flex flex-col items-stretch gap-2 rounded-md border border-line bg-surface-2 px-2 py-2 md:order-3 md:col-span-4 md:flex-row-reverse md:items-center md:justify-between md:gap-2 md:px-3">
        <div className="flex min-w-0 flex-col items-center text-center md:items-end md:text-right">
          <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-end">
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
              className="mt-1 w-full min-w-0 rounded border border-line bg-surface px-2 py-1 text-center font-display text-[14px] font-semibold text-ink outline-none transition-colors placeholder:font-normal placeholder:text-muted focus:border-plum md:max-w-52 md:text-right md:text-[15px]"
            />
          ) : (
            <span className="mt-1 flex max-w-full items-center justify-center gap-1.5 md:justify-end">
              {rivalLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={rivalLogo}
                  alt={`Logo de ${theirName}`}
                  className="h-8 w-8 shrink-0 object-contain"
                />
              )}
              <span className="max-w-full truncate font-display text-[14px] font-semibold text-ink md:text-[15px]">
                {theirName}
              </span>
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center justify-center gap-1">
          <ScoreButton
            label={`Restar punto a ${theirName}`}
            onClick={() => onAdjust("them", -1)}
          />
          <span className="tnum min-w-10 text-center font-mono text-[36px] font-bold leading-none text-brick md:min-w-14 md:text-[44px]">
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

      {actionsOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActionsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Acciones de partido"
            className="card animate-pop w-full max-w-sm p-5"
          >
            <header className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Control del partido</p>
                <h2 className="mt-0.5 font-display text-[19px] font-bold text-ink">
                  Acciones de partido
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActionsOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </header>

            <div className="mt-4 flex flex-col gap-2">
              <MatchAction
                label="Finalizar set"
                description="Cierra el set actual y prepara el siguiente."
                tone="green"
                disabled={state.status !== "live"}
                onClick={() => {
                  setActionsOpen(false);
                  onEndSet();
                }}
              >
                <StopIcon />
              </MatchAction>
              <MatchAction
                label="Cambiar campo"
                description="Invierte la pista para el próximo intercambio."
                tone="neutral"
                onClick={() => {
                  setActionsOpen(false);
                  onSwitchCourt();
                }}
              >
                <SwapIcon />
              </MatchAction>
              <MatchAction
                label="Fin partido"
                description="Finaliza el encuentro y muestra el resumen."
                tone="brick"
                onClick={() => {
                  setActionsOpen(false);
                  onEndMatch();
                }}
              >
                <FlagIcon />
              </MatchAction>
            </div>

            <button
              type="button"
              onClick={() => setActionsOpen(false)}
              className="btn btn-outline mt-4 w-full"
            >
              Cancelar
            </button>
          </section>
        </div>
      )}
    </section>
  );
}

function MatchAction({
  label,
  description,
  tone,
  disabled,
  onClick,
  children,
}: {
  label: string;
  description: string;
  tone: "green" | "neutral" | "brick";
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        tone === "green" && "border-green bg-green-soft text-green-ink hover:bg-green-soft/80",
        tone === "neutral" && "border-line bg-surface-2 text-ink hover:bg-surface-3",
        tone === "brick" && "border-brick bg-brick-soft text-brick-ink hover:bg-brick-soft/80",
      )}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-current/20 bg-surface/40">
        {children}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{label}</span>
        <span className="block text-[10px] leading-snug opacity-80">{description}</span>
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
        "grid h-8 w-8 place-items-center rounded-[6px] border border-line text-ink transition-colors md:h-9 md:w-9",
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

function ActionsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8M4 12h16" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function SwapIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 4 3 8l4 4" />
      <path d="M3 8h14a4 4 0 0 1 0 8h-2" />
      <path d="m17 20 4-4-4-4" />
    </svg>
  );
}
function FlagIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 21V4M5 4h11l-1.5 3.5L16 11H5" />
    </svg>
  );
}
