"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getActiveTeam, useDb, type MatchRecord } from "@/lib/local/store";
import { getRules, type RulesProfile } from "@/lib/domain/rules";
import {
  aggregatePlayers,
  matchInsights,
  setInsights,
  type MatchInsights,
} from "@/lib/domain/insights";
import { describeEvent } from "@/lib/domain/describe";
import type { Lineup } from "@/lib/domain/types";
import { cn, formatClock, formatDate, formatTime } from "@/lib/utils";

type Tab = "partido" | "jugadora" | "temporada" | "set";

interface Row {
  match: MatchRecord;
  rules: RulesProfile;
  insights: MatchInsights;
  rival: string;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "partido", label: "Por partido", icon: <ScoreboardIcon /> },
  { id: "jugadora", label: "Por jugadora", icon: <PersonIcon /> },
  { id: "temporada", label: "Por equipo / temporada", icon: <TrophyIcon /> },
  { id: "set", label: "Por set", icon: <TimelineIcon /> },
];

const pct = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 1000) / 10 : 0;

export default function StatsPage() {
  const db = useDb();
  const team = getActiveTeam(db);
  const [tab, setTab] = useState<Tab>("partido");
  const [matchId, setMatchId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerMatchId, setPlayerMatchId] = useState<"all" | string>("all");
  const [setNumber, setSetNumber] = useState<number>(1);

  const roster = useMemo(
    () =>
      db.players
        .filter((p) => p.teamId === team?.id)
        .sort((a, b) => a.number - b.number),
    [db.players, team?.id],
  );
  const byId = useMemo(() => new Map(roster.map((p) => [p.id, p])), [roster]);
  const name = (id: string | null | undefined) => {
    const p = id ? byId.get(id) : undefined;
    return p ? `#${String(p.number).padStart(2, "0")} ${p.name}` : "—";
  };
  const shortName = (id: string | null | undefined) => {
    const p = id ? byId.get(id) : undefined;
    return p ? `#${p.number} ${p.name}` : "—";
  };

  const matches = useMemo(
    () =>
      db.matches
        .filter(
          (m) =>
            !m.deletedAt &&
            m.teamId === team?.id &&
            m.status === "finished" &&
            m.events.length > 0,
        )
        .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
    [db.matches, team?.id],
  );

  const rows = useMemo<Row[]>(
    () =>
      matches.map((match) => {
        const rules = getRules(match.rulesId);
        return {
          match,
          rules,
          insights: matchInsights(match.events, rules),
          rival: db.opponents.find((o) => o.id === match.opponentId)?.name ?? "Rival",
        };
      }),
    [matches, db.opponents],
  );

  const selected = rows.find((r) => r.match.id === matchId) ?? rows[0] ?? null;

  const players = useMemo(
    () =>
      aggregatePlayers(
        matches.map((m) => ({ events: m.events, rules: getRules(m.rulesId) })),
      ),
    [matches],
  );

  // Por jugadora: ámbito "Todos los partidos" o un partido concreto.
  const playerScopeId =
    playerMatchId !== "all" && rows.some((r) => r.match.id === playerMatchId)
      ? playerMatchId
      : "all";
  const playerScopeRows = useMemo(
    () =>
      playerScopeId === "all"
        ? rows
        : rows.filter((r) => r.match.id === playerScopeId),
    [rows, playerScopeId],
  );
  const scopedPlayers = useMemo(() => {
    const list = aggregatePlayers(
      playerScopeRows.map((r) => ({ events: r.match.events, rules: r.rules })),
    );
    const order = new Map(roster.map((p, i) => [p.id, i]));
    return [...list].sort(
      (a, b) =>
        (order.get(a.playerId) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(b.playerId) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [playerScopeRows, roster]);
  const selectedPlayer =
    scopedPlayers.find((p) => p.playerId === playerId) ?? null;

  const setNumbers = selected?.insights.setScores.map((s) => s.number) ?? [];
  const activeSetNumber = setNumbers.includes(setNumber)
    ? setNumber
    : (setNumbers[setNumbers.length - 1] ?? 1);
  const selectedSet = useMemo(
    () =>
      selected
        ? setInsights(selected.match.events, selected.rules, activeSetNumber)
        : null,
    [selected, activeSetNumber],
  );

  const season = useMemo(() => {
    const played = rows.length;
    const wins = rows.filter((r) => r.insights.state.setsWon.us > r.insights.state.setsWon.them)
      .length;
    const losses = played - wins;
    const setsWon = rows.reduce((a, r) => a + r.insights.state.setsWon.us, 0);
    const setsLost = rows.reduce((a, r) => a + r.insights.state.setsWon.them, 0);
    const pointsFor = rows.reduce((a, r) => a + r.insights.ourPoints, 0);
    const pointsAgainst = rows.reduce((a, r) => a + r.insights.theirPoints, 0);
    const totalSets = setsWon + setsLost;

    let streak = 0;
    const streakWon = rows[0]
      ? rows[0].insights.state.setsWon.us > rows[0].insights.state.setsWon.them
      : false;
    for (const r of rows) {
      const won = r.insights.state.setsWon.us > r.insights.state.setsWon.them;
      if (won === streakWon) streak += 1;
      else break;
    }

    const record = { home: { w: 0, l: 0 }, away: { w: 0, l: 0 } };
    const byRules = new Map<string, { w: number; l: number }>();
    const byRival = new Map<string, typeof rows>();
    for (const r of rows) {
      const won = r.insights.state.setsWon.us > r.insights.state.setsWon.them;
      const venue = r.match.venue === "home" ? record.home : record.away;
      if (won) venue.w += 1;
      else venue.l += 1;
      const rule = byRules.get(r.rules.name) ?? { w: 0, l: 0 };
      if (won) rule.w += 1;
      else rule.l += 1;
      byRules.set(r.rules.name, rule);
      const list = byRival.get(r.rival) ?? [];
      list.push(r);
      byRival.set(r.rival, list);
    }

    const rivalGroup = [...byRival.entries()].sort((a, b) => b[1].length - a[1].length)[0];
    const rivalComparison = rivalGroup
      ? (() => {
          const list = rivalGroup[1];
          const rivalWins = list.filter(
            (r) => r.insights.state.setsWon.us > r.insights.state.setsWon.them,
          ).length;
          const rivalSets = list.reduce(
            (a, r) => a + r.insights.state.setsWon.us + r.insights.state.setsWon.them,
            0,
          );
          const ourPoints = list.reduce((a, r) => a + r.insights.ourPoints, 0);
          const theirPoints = list.reduce((a, r) => a + r.insights.theirPoints, 0);
          const good = list.reduce((a, r) => a + r.insights.servesGood, 0);
          const bad = list.reduce((a, r) => a + r.insights.servesBad, 0);
          return {
            name: rivalGroup[0],
            played: list.length,
            wins: rivalWins,
            losses: list.length - rivalWins,
            ourPerSet:
              rivalSets > 0 ? Math.round((ourPoints / rivalSets) * 10) / 10 : 0,
            theirPerSet:
              rivalSets > 0 ? Math.round((theirPoints / rivalSets) * 10) / 10 : 0,
            serveEfficiency: pct(good, good + bad),
          };
        })()
      : null;

    const withData = players.filter((p) => p.setsPlayed > 0);
    const top = (list: typeof withData) => list[0] ?? null;
    const leaders = {
      points: top([...withData].sort((a, b) => b.points - a.points)),
      aces: top([...withData].sort((a, b) => b.aces - a.aces)),
      serves: top([...withData].sort((a, b) => b.servesGood - a.servesGood)),
      minutes: top([...withData].sort((a, b) => b.timeOnCourtMs - a.timeOnCourtMs)),
      starts: top([...withData].sort((a, b) => b.setsStarted - a.setsStarted)),
      errors: top([...withData].sort((a, b) => a.servesBad - b.servesBad)),
    };

    return {
      played,
      wins,
      losses,
      setsWon,
      setsLost,
      pointsFor,
      pointsAgainst,
      totalSets,
      streak,
      streakWon,
      record,
      byRules: [...byRules.entries()],
      rivalComparison,
      leaders,
    };
  }, [rows, players]);

  const badge = `${matches.length} ${matches.length === 1 ? "partido" : "partidos"} · ${
    season.totalSets
  } ${season.totalSets === 1 ? "set" : "sets"}`;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Temporada · {team?.name ?? "Equipo"}</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-ink">
            Centro de estadísticas
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted">
            Análisis completo por partido, jugadora, equipo o set. Todo se calcula desde las
            acciones guardadas de los partidos finalizados.
          </p>
        </div>
        <span className="badge badge-plum">{badge}</span>
      </header>

      <div
        role="tablist"
        aria-label="Dimensiones estadísticas"
        className="inline-flex flex-wrap items-center gap-1 self-start rounded-md border border-line bg-surface-3 p-1"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-[6px] px-3 text-[12px] font-semibold transition-colors",
                active ? "bg-plum text-white" : "text-muted hover:bg-surface-4 hover:text-ink",
              )}
            >
              <span className={active ? "text-white" : "text-plum"}>{t.icon}</span>
              {t.label}
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <section className="card p-8 text-center">
          <p className="font-display text-[17px] font-semibold text-ink">
            Aún no hay partidos finalizados con acciones.
          </p>
          <p className="mt-1 text-[12px] text-muted">
            Anota un partido en pista y al finalizarlo aparecerá aquí con sus estadísticas.
          </p>
          <Link href="/partidos/nuevo" className="btn btn-primary mt-4">
            Crear partido
          </Link>
        </section>
      ) : (
        <>
          {tab === "partido" && selected && (
            <MatchPanel
              key={selected.match.id}
              selected={selected}
              rows={rows}
              onSelectMatch={(id) => {
                setMatchId(id);
                setSetNumber(1);
              }}
              teamName={team?.name ?? "Nuestro equipo"}
              shortName={shortName}
            />
          )}

          {tab === "jugadora" && (
            <PlayerPanel
              players={scopedPlayers}
              selectedPlayer={selectedPlayer}
              onSelectPlayer={setPlayerId}
              rows={rows}
              matchScope={playerScopeId}
              onSelectMatch={(id) => {
                setPlayerMatchId(id);
              }}
              name={name}
              shortName={shortName}
            />
          )}

          {tab === "temporada" && <SeasonPanel season={season} name={name} />}

          {tab === "set" && selected && selectedSet && (
            <SetPanel
              key={`${selected.match.id}-${activeSetNumber}`}
              selected={selected}
              setData={selectedSet}
              activeSetNumber={activeSetNumber}
              onSelectSet={setSetNumber}
              rows={rows}
              onSelectMatch={(id) => {
                setMatchId(id);
                setSetNumber(1);
              }}
              teamName={team?.name ?? "Nuestro equipo"}
              name={name}
              shortName={shortName}
            />
          )}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Por partido                                                               */
/* -------------------------------------------------------------------------- */

function MatchSelector({
  rows,
  selected,
  onSelect,
}: {
  rows: Row[];
  selected: Row;
  onSelect: (id: string) => void;
}) {
  return (
    <select
      value={selected.match.id}
      onChange={(e) => onSelect(e.target.value)}
      className="field h-10 min-h-0 max-w-full text-[12px]"
      aria-label="Elegir partido"
    >
      {rows.map((r) => (
        <option key={r.match.id} value={r.match.id}>
          {formatDate(r.match.scheduledAt)} · vs {r.rival} ·{" "}
          {r.match.venue === "home" ? "Local" : "Visitante"}
        </option>
      ))}
    </select>
  );
}

function MatchPanel({
  selected,
  rows,
  onSelectMatch,
  teamName,
  shortName,
}: {
  selected: Row;
  rows: Row[];
  onSelectMatch: (id: string) => void;
  teamName: string;
  shortName: (id: string | null | undefined) => string;
}) {
  const ins = selected.insights;
  const state = ins.state;
  const won = state.setsWon.us > state.setsWon.them;
  const totalOurPoints = ins.ourPoints;
  const serveTotal = ins.servesGood + ins.servesBad;
  const efficiency = pct(ins.servesGood, serveTotal);
  const errorRate = pct(ins.servesBad, serveTotal);
  const causeTotal =
    ins.causes.attack +
    ins.causes.rivalError +
    ins.causes.ace +
    ins.causes.block +
    ins.causes.rivalFault;
  const causes = [
    { label: "Ataque / punto en juego", value: ins.causes.attack, tone: "green" as const },
    { label: "Error rival", value: ins.causes.rivalError, tone: "ink" as const },
    { label: "Falta rival (red / línea / técnica)", value: ins.causes.rivalFault, tone: "brick" as const },
    { label: "Saque directo (ace)", value: ins.causes.ace, tone: "plum" as const },
    { label: "Bloqueo directo", value: ins.causes.block, tone: "ink" as const },
  ];

  const emptyZones: Lineup = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  const setLineups =
    ins.setScores.length > 0
      ? ins.setScores.map((s) => {
          const found = ins.lineups.find((l) => l.sets.includes(s.number));
          return {
            key: `set-${s.number}`,
            label: `Set ${s.number}`,
            zones: found?.zones ?? emptyZones,
          };
        })
      : ins.lineups.map((l) => ({
          key: l.sets.join("-"),
          label: l.sets.length === 1 ? `Set ${l.sets[0]}` : `Sets ${l.sets.join(", ")}`,
          zones: l.zones,
        }));

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-3 p-4">
        <label className="flex max-w-xl flex-col gap-1">
          <span className="label">Partido</span>
          <MatchSelector rows={rows} selected={selected} onSelect={onSelectMatch} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className={cn("badge", won ? "badge-green" : "badge-brick")}>
              {won ? "Victoria" : "Derrota"}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[18px] font-semibold text-ink">
                {teamName} {state.setsWon.us} - {state.setsWon.them} {selected.rival}
              </p>
              <p className="text-[11px] text-muted">
                {formatDate(selected.match.scheduledAt)} · {formatTime(selected.match.scheduledAt)} ·{" "}
                {selected.match.venue === "home" ? "Local" : "Visitante"} · {selected.rules.name}
              </p>
              <p className="text-[11px] text-muted">
                Parciales:{" "}
                {ins.setScores.map((s) => `${s.ourScore}-${s.theirScore}`).join(" · ") || "-"}
              </p>
            </div>
          </div>
          <div
            aria-label="Duración por set y total"
            className="flex items-stretch gap-2 overflow-x-auto pb-0.5"
          >
            {ins.setScores.map((s) => (
              <div
                key={s.number}
                className="min-w-[86px] rounded-md border border-line bg-surface-2 px-3 py-2 text-center"
              >
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Set {s.number}
                </p>
                <p className="tnum font-mono text-[19px] font-bold leading-tight text-ink">
                  {s.ourScore}-{s.theirScore}
                </p>
                <p className="tnum font-mono text-[12px] leading-tight text-muted">
                  {formatClock(s.durationMs)}
                </p>
              </div>
            ))}
            <div className="min-w-[92px] rounded-md border border-plum/30 bg-plum-soft px-3 py-2 text-center">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-plum-ink">
                Total
              </p>
              <p className="tnum font-mono text-[19px] font-bold leading-tight text-plum-ink">
                {state.setsWon.us}-{state.setsWon.them}
              </p>
              <p className="tnum font-mono text-[12px] leading-tight text-plum-ink/80">
                {formatClock(ins.durationMs)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <section aria-label="Indicadores del partido" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          title="Puntos a favor / en contra"
          value={`${ins.ourPoints} – ${ins.theirPoints}`}
          detail={`Diferencia ${ins.ourPoints - ins.theirPoints >= 0 ? "+" : ""}${
            ins.ourPoints - ins.theirPoints
          } · Mejor racha ${ins.bestRunUs}–0`}
        />
        <Kpi
          title="Cambios de liderato"
          value={String(ins.leadChanges)}
          tone="plum"
          detail={`Máxima ventaja +${ins.maxLead} (Set ${ins.maxLeadSet})`}
        />
        <Kpi
          title="Efectividad de saque"
          value={`${String(efficiency).replace(".", ",")}%`}
          tone="green"
          detail={`${serveTotal} totales · ${ins.servesGood} buenos · ${ins.aces} directos · ${
            ins.servesBad
          } malos (${String(errorRate).replace(".", ",")}% err.)`}
        />
        <Kpi
          title="Control táctico y acta"
          value={`${ins.rotations} rot.`}
          detail={`${ins.subs} cambios · ${ins.timeouts} TM · ${ins.lineups.length} sextetos · ${ins.corrections} corr. · ${ins.annulled} anulada`}
        />
      </section>

      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-display text-[15px] font-semibold text-ink">Puntos por causa</h2>
          <ul className="flex flex-col gap-2">
            {causes.map((c) => (
              <li key={c.label} className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-ink">{c.label}</span>
                <span
                  className={cn(
                    "tnum font-mono text-[12px] font-semibold",
                    c.tone === "green" && "text-green",
                    c.tone === "plum" && "text-plum",
                    c.tone === "brick" && "text-brick",
                    c.tone === "ink" && "text-ink",
                  )}
                >
                  {c.value} ({String(pct(c.value, causeTotal || totalOurPoints)).replace(".", ",")}%)
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-auto text-[10px] leading-snug text-muted">
            Bloqueo no se registra actualmente; requiere marcar el toque.
          </p>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-display text-[15px] font-semibold text-ink">
            Errores y correcciones
          </h2>
          <ul className="flex flex-col gap-2">
            <StatRow label="Saque malo (red / fuera)" value={ins.servesBad} tone="brick" />
            <StatRow label="Puntos rival en juego" value={ins.rivalPointsInPlay} />
            <StatRow
              label="Pisar línea (nosotras / rival)"
              value={`${ins.faults.us.foot} / ${ins.faults.them.foot}`}
              tone={ins.faults.us.foot > 0 ? "brick" : undefined}
            />
            <StatRow
              label="Falta de red (nosotras / rival)"
              value={`${ins.faults.us.net} / ${ins.faults.them.net}`}
              tone={ins.faults.us.net > 0 ? "brick" : undefined}
            />
            <StatRow
              label="Faltas técnicas (nosotras / rival)"
              value={`${ins.faults.us.technical} / ${ins.faults.them.technical}`}
              tone={ins.faults.us.technical > 0 ? "brick" : undefined}
            />
            <StatRow label="Correcciones de marcador" value={ins.corrections} />
            <StatRow label="Acciones anuladas" value={ins.annulled} />
          </ul>
          {Object.keys(ins.faults.technicalByType).length > 0 && (
            <p className="text-[10px] leading-snug text-muted">
              Técnicas:{" "}
              {Object.entries(ins.faults.technicalByType)
                .map(([label, count]) => `${label} (${count})`)
                .join(" · ")}
            </p>
          )}
          <p className="mt-auto text-[10px] leading-snug text-muted">
            El error de saque queda atribuido a la jugadora que saca.
          </p>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-display text-[15px] font-semibold text-ink">
            Sextetos usados y control
          </h2>
          {setLineups.length > 0 ? (
            <LineupSlider entries={setLineups} shortName={shortName} />
          ) : (
            <p className="text-[12px] text-muted">Sin sextetos registrados.</p>
          )}
          <ul className="mt-auto flex flex-col gap-1 border-t border-line pt-2">
            <StatRow label="Rotaciones totales" value={ins.rotations} />
            <StatRow label="Cambios" value={ins.subs} />
            <StatRow label="Tiempos muertos" value={ins.timeouts} />
          </ul>
        </section>
      </div>

      <AdvancedNote />
    </div>
  );
}

/** Slider de sextetos por set: pestañas arriba y pista deslizante debajo. */
function LineupSlider({
  entries,
  shortName,
}: {
  entries: { key: string; label: string; zones: Lineup }[];
  shortName: (id: string | null | undefined) => string;
}) {
  const [active, setActive] = useState(0);
  const safe = Math.min(active, Math.max(0, entries.length - 1));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-ink">Pista de salida</span>
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Elegir set">
          {entries.length > 1 && (
            <button
              type="button"
              onClick={() => setActive(Math.max(0, safe - 1))}
              disabled={safe === 0}
              aria-label="Set anterior"
              className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-[15px] font-bold text-ink transition-colors hover:bg-surface-3 disabled:opacity-35"
            >
              ‹
            </button>
          )}
          {entries.map((entry, index) => {
            const selected = index === safe;
            return (
              <button
                key={entry.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActive(index)}
                className={cn(
                  "min-h-8 rounded-full border px-2.5 text-[11px] font-semibold transition-colors",
                  selected
                    ? "border-plum bg-plum text-white"
                    : "border-line bg-surface text-muted hover:bg-surface-3 hover:text-ink",
                )}
              >
                {entry.label}
              </button>
            );
          })}
          {entries.length > 1 && (
            <button
              type="button"
              onClick={() => setActive(Math.min(entries.length - 1, safe + 1))}
              disabled={safe === entries.length - 1}
              aria-label="Set siguiente"
              className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-[15px] font-bold text-ink transition-colors hover:bg-surface-3 disabled:opacity-35"
            >
              ›
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-md border-2 border-brick/50 bg-brick-soft/20">
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${safe * 100}%)` }}
        >
          {entries.map((entry) => (
            <div key={entry.key} className="w-full shrink-0 p-2">
              <LineupMiniCourt lineup={entry.zones} shortName={shortName} />
            </div>
          ))}
        </div>
      </div>

      <p className="text-center font-mono text-[10px] uppercase tracking-wider text-muted">
        {safe + 1} / {entries.length} · {entries[safe]?.label}
      </p>
    </div>
  );
}

/** Previa de pista del sexteto: zaga arriba y delanteras abajo, con la red abajo. */
function LineupMiniCourt({
  lineup,
  shortName,
}: {
  lineup: Lineup;
  shortName: (id: string | null | undefined) => string;
}) {
  const rows: { zone: 1 | 2 | 3 | 4 | 5 | 6; label: string }[][] = [
    [
      { zone: 1, label: "Z1" },
      { zone: 6, label: "Z6" },
      { zone: 5, label: "Z5" },
    ],
    [
      { zone: 2, label: "Z2" },
      { zone: 3, label: "Z3" },
      { zone: 4, label: "Z4" },
    ],
  ];
  return (
    <div className="rounded-md border border-line bg-plum-soft/60 p-2">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex}>
          <div className="mb-1 flex items-center justify-between px-0.5 font-mono text-[8px] uppercase tracking-wider text-muted">
            <span>{rowIndex === 0 ? "Zaga" : "Delanteras"}</span>
            <span>{row.map((c) => c.label).join(" · ")}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {row.map(({ zone, label }) => {
              const id = lineup[zone];
              return (
                <div
                  key={zone}
                  className="flex min-h-[42px] min-w-0 flex-col items-center justify-center rounded-md border border-plum/25 bg-surface px-1 py-1 text-center"
                >
                  <span className="font-mono text-[8px] uppercase tracking-wider text-muted">
                    {label}
                  </span>
                  <span className="w-full truncate text-[10px] font-semibold leading-tight text-ink">
                    {id ? shortName(id) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="h-1.5 flex-1 rounded-full bg-ink/70" />
        <span className="font-mono text-[8px] font-semibold uppercase tracking-wider text-ink/70">
          Red
        </span>
        <span className="h-1.5 flex-1 rounded-full bg-ink/70" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Por jugadora                                                              */
/* -------------------------------------------------------------------------- */

function PlayerPanel({
  players,
  selectedPlayer,
  onSelectPlayer,
  rows,
  matchScope,
  onSelectMatch,
  name,
  shortName,
}: {
  players: ReturnType<typeof aggregatePlayers>;
  selectedPlayer: ReturnType<typeof aggregatePlayers>[number] | null;
  onSelectPlayer: (id: string) => void;
  rows: Row[];
  matchScope: "all" | string;
  onSelectMatch: (id: "all" | string) => void;
  name: (id: string | null | undefined) => string;
  shortName: (id: string | null | undefined) => string;
}) {
  const scopeRow =
    matchScope !== "all" ? rows.find((r) => r.match.id === matchScope) ?? null : null;
  const scopeLabel = scopeRow
    ? `${formatDate(scopeRow.match.scheduledAt)} · vs ${scopeRow.rival}`
    : "Todos los partidos";

  const p = selectedPlayer;
  const serveTotal = p ? p.servesGood + p.servesBad : 0;
  const efficiency = pct(p?.servesGood ?? 0, serveTotal);
  const errorRate = pct(p?.servesBad ?? 0, serveTotal);
  const titular = p ? pct(p.setsStarted, p.setsPlayed) : 0;
  const impact = p ? p.points - p.servesBad : 0;
  const topPair = p?.pairs[0];
  const playerName = p ? name(p.playerId) : "";

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Selección de partido y jugadora"
        className="card flex flex-col gap-3 p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-ink">
              Estadísticas por jugadora
            </h2>
            <p className="text-[11px] text-muted">
              Elige todos los partidos o un partido concreto y una jugadora para cargar sus
              estadísticas.
            </p>
          </div>
          <span className="badge badge-plum">{scopeLabel}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="label">Partido</span>
            <select
              value={matchScope}
              onChange={(e) => onSelectMatch(e.target.value)}
              className="field h-10 min-h-0 text-[12px]"
              aria-label="Elegir todos los partidos o un partido"
            >
              <option value="all">Todos los partidos ({rows.length})</option>
              {rows.map((r) => (
                <option key={r.match.id} value={r.match.id}>
                  {formatDate(r.match.scheduledAt)} · vs {r.rival} ·{" "}
                  {r.insights.state.setsWon.us}-{r.insights.state.setsWon.them}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Jugadora</span>
            <select
              value={p?.playerId ?? ""}
              onChange={(e) => {
                if (e.target.value) onSelectPlayer(e.target.value);
              }}
              disabled={players.length === 0}
              className="field h-10 min-h-0 text-[12px]"
              aria-label="Elegir jugadora"
            >
              <option value="" disabled>
                Selecciona una jugadora…
              </option>
              {players.map((row) => (
                <option key={row.playerId} value={row.playerId}>
                  {name(row.playerId)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {!p ? (
        <section className="card p-8 text-center text-[12px] text-muted">
          {players.length === 0
            ? "Este partido no tiene estadísticas individuales."
            : "Elige una jugadora para cargar sus estadísticas."}
        </section>
      ) : (
        <>
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-plum font-mono text-[13px] font-bold text-white">
            #{String(byNumber(playerName)).padStart(2, "0")}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[18px] font-semibold text-ink">
              {playerName.replace(/^#\d+\s/, "")}
            </p>
            <p className="text-[11px] text-muted">
              Zonas: {p.zones.length > 0 ? p.zones.map((z) => `Z${z}`).join(", ") : "—"} ·{" "}
              {p.setsPlayed} sets jugados · {scopeLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("badge", impact >= 0 ? "badge-green" : "badge-brick")}>
            Balance {impact >= 0 ? "+" : ""}
            {impact}
          </span>
          <span className="badge badge-plum">
            {p.setsStarted}/{p.setsPlayed} titular ({String(titular).replace(".", ",")}%)
          </span>
        </div>
      </div>

      <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricGroup title="Participación">
          <MetricRow label="Sets jugados" value={p.setsPlayed} />
          <MetricRow
            label="Titularidades"
            value={`${p.setsStarted} (${String(titular).replace(".", ",")}%)`}
          />
          <MetricRow label="Tiempo en pista" value={formatClock(p.timeOnCourtMs)} />
          <MetricRow label="Entradas / salidas" value={`${p.subsIn} / ${p.subsOut}`} />
          <MetricRow
            label="Zonas y pareja"
            value={
              topPair
                ? `${topPair.count} con ${shortName(topPair.partnerId)}`
                : p.zones.length > 0
                  ? p.zones.map((z) => `Z${z}`).join(" · ")
                  : "—"
            }
          />
        </MetricGroup>

        <MetricGroup title="Saque">
          <MetricRow label="Totales / buenos" value={`${serveTotal} / ${p.servesGood}`} />
          <MetricRow label="Directos (aces)" value={p.aces} tone="plum" />
          <MetricRow
            label="Errores (% error)"
            value={`${p.servesBad} (${String(errorRate).replace(".", ",")}%)`}
            tone="brick"
          />
          <MetricRow
            label="Efectividad"
            value={`${String(efficiency).replace(".", ",")}%`}
            tone="green"
          />
          <MetricRow label="Mejor racha saque" value={`${p.bestServeStreak} seguidos`} />
        </MetricGroup>

        <MetricGroup title="Puntos">
          <MetricRow
            label="Totales / por set"
            value={`${p.points} / ${
              p.setsPlayed > 0 ? (Math.round((p.points / p.setsPlayed) * 10) / 10).toFixed(1) : "0,0"
            }`}
          />
          <MetricRow
            label="% del equipo"
            value={`${String(pct(p.points, p.teamPoints)).replace(".", ",")}%`}
          />
          <MetricRow
            label="Por causa"
            value={`${p.pointsAttack} atq · ${p.pointsAce} ace · ${p.pointsBlock} blq`}
          />
          <MetricRow label="En zona final" value={`${p.points20} pts`} tone="plum" />
          <MetricRow label="En set point" value={`${p.pointsSetPoint} pts`} tone="green" />
        </MetricGroup>

        <MetricGroup title="Impacto">
          <MetricRow
            label="Balance +/−"
            value={`${impact >= 0 ? "+" : ""}${impact}`}
            tone={impact >= 0 ? "green" : "brick"}
          />
          <MetricRow
            label="Rendimiento por set"
            value={`${p.setsPlayed > 0 ? (Math.round((impact / p.setsPlayed) * 10) / 10).toFixed(1) : "0,0"} / set`}
          />
          <MetricRow label="Como titular" value={`${p.setsStarted} sets`} />
          <MetricRow label="Como suplente" value={`${Math.max(0, p.setsPlayed - p.setsStarted)} sets`} />
          <MetricRow
            label="Pareja de cambio"
            value={topPair ? `${shortName(topPair.partnerId)} (${topPair.count})` : "—"}
            tone="plum"
          />
        </MetricGroup>
      </div>

      <p className="text-[10px] leading-snug text-muted">
        Los puntos se atribuyen a la jugadora cuando la acción la registra (saque o anotación
        directa). El resto de puntos suma al equipo pero no a una jugadora hasta activar el
        registro por toque.
      </p>

      <AdvancedNote />
        </>
      )}
    </div>
  );
}

function byNumber(label: string): number {
  const match = label.match(/^#(\d+)/);
  return match ? Number(match[1]) : 0;
}

/* -------------------------------------------------------------------------- */
/*  Por equipo / temporada                                                    */
/* -------------------------------------------------------------------------- */

function SeasonPanel({
  season,
  name,
}: {
  season: {
    played: number;
    wins: number;
    losses: number;
    setsWon: number;
    setsLost: number;
    pointsFor: number;
    pointsAgainst: number;
    totalSets: number;
    streak: number;
    streakWon: boolean;
    record: { home: { w: number; l: number }; away: { w: number; l: number } };
    byRules: [string, { w: number; l: number }][];
    rivalComparison: {
      name: string;
      played: number;
      wins: number;
      losses: number;
      ourPerSet: number;
      theirPerSet: number;
      serveEfficiency: number;
    } | null;
    leaders: Record<
      "points" | "aces" | "serves" | "minutes" | "starts" | "errors",
      ReturnType<typeof aggregatePlayers>[number] | null
    >;
  };
  name: (id: string | null | undefined) => string;
}) {
  const winRate = pct(season.wins, season.played);
  const pointsDiff = season.pointsFor - season.pointsAgainst;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Balance de temporada" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          title="Balance temporada"
          value={`${season.wins}V – ${season.losses}D (${String(winRate).replace(".", ",")}%)`}
          tone={season.wins >= season.losses ? "green" : "brick"}
          detail={`${season.played} partidos · Racha actual: ${season.streak}${
            season.streakWon ? "V" : "D"
          }`}
        />
        <Kpi
          title="Sets y puntos"
          value={`${season.setsWon}–${season.setsLost} sets`}
          detail={`${season.pointsFor} a favor · ${season.pointsAgainst} en contra (${
            pointsDiff >= 0 ? "+" : ""
          }${pointsDiff})`}
        />
        <Kpi
          title="Medias (partido / set)"
          value={`${
            season.played > 0 ? (Math.round((season.pointsFor / season.played) * 10) / 10).toFixed(1) : "0,0"
          } / ${
            season.totalSets > 0
              ? (Math.round((season.pointsFor / season.totalSets) * 10) / 10).toFixed(1)
              : "0,0"
          }`}
          tone="plum"
          detail="Puntos medios a favor"
        />
        <Kpi
          title="Local / visitante"
          value={`${season.record.home.w}–${season.record.home.l} / ${season.record.away.w}–${season.record.away.l}`}
          detail={
            season.byRules.length > 0
              ? season.byRules.map(([n, r]) => `${n.split("·")[0].trim()} ${r.w}–${r.l}`).join(" · ")
              : "Sin datos"
          }
        />
      </section>

      <div className="grid items-stretch gap-3 lg:grid-cols-2">
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-display text-[15px] font-semibold text-ink">Rankings de plantilla</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <Leader
              label="Puntos atribuidos"
              player={season.leaders.points}
              value={(p) => String(p.points)}
              name={name}
              tone="plum"
            />
            <Leader
              label="Aces (saques directos)"
              player={season.leaders.aces}
              value={(p) => String(p.aces)}
              name={name}
              tone="green"
            />
            <Leader
              label="Saques buenos"
              player={season.leaders.serves}
              value={(p) => String(p.servesGood)}
              name={name}
            />
            <Leader
              label="Minutos en pista"
              player={season.leaders.minutes}
              value={(p) => formatClock(p.timeOnCourtMs)}
              name={name}
            />
            <Leader
              label="Titularidades"
              player={season.leaders.starts}
              value={(p) => `${p.setsStarted}/${p.setsPlayed}`}
              name={name}
            />
            <Leader
              label="Menos errores de saque"
              player={season.leaders.errors}
              value={(p) => String(p.servesBad)}
              name={name}
              tone="green"
            />
          </div>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-semibold text-ink">
              Comparativa vs rival
            </h2>
            {season.rivalComparison && (
              <span className="badge badge-green">
                {season.rivalComparison.wins}–{season.rivalComparison.losses} H2H
              </span>
            )}
          </div>
          {season.rivalComparison ? (
            <ul className="flex flex-col gap-2">
              <li className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-ink">Rival</span>
                <span className="font-mono text-[12px] text-ink">
                  {season.rivalComparison.name}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-ink">Puntos por set (VAO vs rival)</span>
                <span className="font-mono text-[12px]">
                  {String(season.rivalComparison.ourPerSet).replace(".", ",")} vs{" "}
                  {String(season.rivalComparison.theirPerSet).replace(".", ",")}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-ink">Efectividad de saque (VAO)</span>
                <span className="font-mono text-[12px] text-green">
                  {String(season.rivalComparison.serveEfficiency).replace(".", ",")}%
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-ink">Partidos jugados</span>
                <span className="font-mono text-[12px]">{season.rivalComparison.played}</span>
              </li>
            </ul>
          ) : (
            <p className="text-[12px] text-muted">Aún no hay rivales con partidos finalizados.</p>
          )}
          <p className="mt-auto text-[10px] leading-snug text-muted">
            Los saques del rival no se registran; la comparativa usa puntos y nuestros saques.
          </p>
        </section>
      </div>

      <AdvancedNote />
    </div>
  );
}

function Leader({
  label,
  player,
  value,
  name,
  tone,
}: {
  label: string;
  player: ReturnType<typeof aggregatePlayers>[number] | null;
  value: (p: ReturnType<typeof aggregatePlayers>[number]) => string;
  name: (id: string | null | undefined) => string;
  tone?: "plum" | "green";
}) {
  return (
    <div className="rounded-md border border-line bg-surface-2 p-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p className="truncate text-[12px] text-ink">
        {player ? name(player.playerId) : "—"}{" "}
        {player && (
          <span
            className={cn(
              "tnum font-mono",
              tone === "plum" && "text-plum",
              tone === "green" && "text-green",
            )}
          >
            · {value(player)}
          </span>
        )}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Por set                                                                   */
/* -------------------------------------------------------------------------- */

function SetPanel({
  selected,
  setData,
  activeSetNumber,
  onSelectSet,
  rows,
  onSelectMatch,
  teamName,
  name,
  shortName,
}: {
  selected: Row;
  setData: ReturnType<typeof setInsights>;
  activeSetNumber: number;
  onSelectSet: (n: number) => void;
  rows: Row[];
  onSelectMatch: (id: string) => void;
  teamName: string;
  name: (id: string | null | undefined) => string;
  shortName: (id: string | null | undefined) => string;
}) {
  const ins = selected.insights;
  const set = setData.set;
  if (!set) {
    return (
      <section className="card p-6 text-center text-[12px] text-muted">
        Este partido no tiene sets cerrados.
      </section>
    );
  }
  const winner = set.winner === "us" ? teamName : selected.rival;
  const rowsSorted = [...setData.rows].sort((a, b) => {
    const na = Number(shortName(a.playerId).match(/#(\d+)/)?.[1] ?? 0);
    const nb = Number(shortName(b.playerId).match(/#(\d+)/)?.[1] ?? 0);
    return na - nb;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {ins.setScores.map((s) => (
            <button
              key={s.number}
              type="button"
              onClick={() => onSelectSet(s.number)}
              className={cn(
                "inline-flex min-h-9 items-center rounded-md px-3 text-[11px] font-semibold transition-colors",
                s.number === activeSetNumber
                  ? "bg-plum text-white"
                  : "bg-surface-3 text-muted hover:bg-surface-4 hover:text-ink",
              )}
            >
              Set {s.number} ({s.ourScore}–{s.theirScore})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MatchSelector rows={rows} selected={selected} onSelect={onSelectMatch} />
          <span className="badge badge-green">Ganador: {winner}</span>
          <span className="font-mono text-[11px] text-muted">
            {formatClock(set.durationMs)} · {setData.rotations} rotaciones · {setData.subs} cambios
            {setData.timeouts > 0 ? ` · ${setData.timeouts} TM` : ""}
          </span>
        </div>
      </div>

      <div className="grid items-stretch gap-3 lg:grid-cols-12">
        <section className="card flex flex-col gap-3 p-4 lg:col-span-7">
          <h2 className="font-display text-[15px] font-semibold text-ink">
            Saques y puntos por jugadora en el set
          </h2>
          <p className="text-[11px] text-muted">
            Sexteto inicial:{" "}
            {([1, 2, 3, 4, 5, 6] as const)
              .map((z) => (set.lineupUs[z] ? shortName(set.lineupUs[z]) : "–"))
              .join(" · ")}
          </p>
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="table">
              <thead>
                <tr>
                  <th>Jugadora</th>
                  <th className="text-right">Saques</th>
                  <th className="text-right">Aces</th>
                  <th className="text-right">Puntos</th>
                </tr>
              </thead>
              <tbody>
                {rowsSorted.map((row) => (
                  <tr key={row.playerId}>
                    <td className="text-ink">{name(row.playerId)}</td>
                    <td className="tnum text-right font-mono">
                      {row.serves} ({row.good}/{row.bad})
                    </td>
                    <td className="tnum text-right font-mono text-plum">{row.aces}</td>
                    <td className="tnum text-right font-mono text-green">{row.points}</td>
                  </tr>
                ))}
                {rowsSorted.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted">
                      Sin acciones registradas en este set.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card flex flex-col gap-3 p-4 lg:col-span-5">
          <h2 className="font-display text-[15px] font-semibold text-ink">
            Parciales y últimos puntos
          </h2>
          <p className="rounded-md bg-plum-soft px-2.5 py-1.5 font-mono text-[11px] text-plum-ink">
            Parciales:{" "}
            {setData.partials.map((p) => `${p.us}–${p.them}`).join(" · ") || "—"}
          </p>
          <ul className="flex flex-col gap-1.5">
            {[...setData.last].reverse().map((point) => (
              <li
                key={point.event.id}
                className="flex items-start justify-between gap-3 border-b border-line/60 pb-1.5 last:border-0"
              >
                <span className="tnum shrink-0 font-mono text-[11px] font-semibold text-ink">
                  {point.us}–{point.them}
                </span>
                <span className="text-right text-[11px] leading-snug text-muted">
                  {describeEvent(point.event, shortName)}
                </span>
              </li>
            ))}
            {setData.last.length === 0 && (
              <li className="text-[11px] text-muted">Sin puntos en este set.</li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Piezas                                                                    */
/* -------------------------------------------------------------------------- */

function Kpi({
  title,
  value,
  detail,
  tone,
}: {
  title: string;
  value: string;
  detail: string;
  tone?: "green" | "plum" | "brick";
}) {
  return (
    <article className="card flex flex-col justify-between gap-2 p-4">
      <p className="text-[11px] font-semibold text-muted">{title}</p>
      <div>
        <p
          className={cn(
            "tnum font-mono text-[22px] font-bold leading-tight",
            tone === "green" && "text-green",
            tone === "plum" && "text-plum",
            tone === "brick" && "text-brick",
            !tone && "text-ink",
          )}
        >
          {value}
        </p>
        <p className="mt-1 text-[10px] leading-snug text-muted">{detail}</p>
      </div>
    </article>
  );
}

function MetricGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="card flex flex-col gap-2 p-4">
      <h2 className="font-display text-[15px] font-semibold text-ink">{title}</h2>
      <div className="flex flex-col gap-1.5">{children}</div>
    </article>
  );
}

function MetricRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "green" | "brick" | "plum";
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-muted">{label}</span>
      <span
        className={cn(
          "tnum text-right font-mono text-[11px] font-semibold",
          tone === "green" && "text-green",
          tone === "brick" && "text-brick",
          tone === "plum" && "text-plum",
          !tone && "text-ink",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function StatRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone?: "brick";
}) {
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-ink">{label}</span>
      <span
        className={cn(
          "tnum font-mono text-[12px] font-semibold",
          tone === "brick" ? "text-brick" : "text-ink",
        )}
      >
        {value}
      </span>
    </li>
  );
}

function AdvancedNote() {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 p-4">
      <div className="flex max-w-2xl items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-plum-soft text-plum-ink">
          <TouchIcon />
        </span>
        <div>
          <h2 className="font-display text-[14px] font-semibold text-ink">
            Ataque, recepción, bloqueo, defensa y colocación
          </h2>
          <p className="text-[11px] leading-snug text-muted">
            Estas métricas avanzadas se calcularán automáticamente cuando se active el registro
            por toque y resultado en pista.
          </p>
        </div>
      </div>
      <span className="badge badge-plum">Requieren registrar el toque y su resultado</span>
    </section>
  );
}

function ScoreboardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M8 21h8M12 18v3M7 9h4M13 9h4M7 13h4M13 13h4" />
    </svg>
  );
}
function PersonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}
function TrophyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 4h8v4a4 4 0 0 1-8 0V4z" />
      <path d="M8 5H5a2 2 0 0 0 2 3h1M16 5h3a2 2 0 0 1-2 3h-1M12 12v4M9 20h6M10 16h4" />
    </svg>
  );
}
function TimelineIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <path d="M4 6h16M4 12h10M4 18h13" />
      <circle cx="19" cy="12" r="1.6" />
      <circle cx="19" cy="18" r="1.6" />
    </svg>
  );
}
function TouchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 11V5a2 2 0 0 1 4 0v6" />
      <path d="M13 10V8a2 2 0 0 1 4 0v5" />
      <path d="M17 11V9.5a2 2 0 0 1 4 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L5 14a2 2 0 0 1 3-2.6L9 13" />
    </svg>
  );
}
