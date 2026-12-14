"use client";

import { useParams, useRouter } from "next/navigation";
import { useDb, getMatch, getOpponent, getTeam, teamPlayers } from "@/lib/local/store";
import { MatchScreen } from "@/components/match/match-screen";
import type { RosterPlayer } from "@/lib/domain/roster";

export function MatchClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();

  const match = params?.id ? getMatch(db, params.id) : undefined;

  const all = match ? teamPlayers(db, match.teamId) : [];
  const pool =
    match && match.rosterIds.length > 0
      ? all.filter((p) => match.rosterIds.includes(p.id))
      : all;
  const roster: RosterPlayer[] = pool.map((p) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    position: p.position,
    isLibero: p.isLibero,
  }));

  if (!match) {
    return (
      <div className="grid h-dvh place-items-center p-6 text-center">
        <div>
          <p className="text-fog">Partido no encontrado.</p>
          <button className="btn btn-ghost mt-3" onClick={() => router.push("/partidos")}>
            Volver a partidos
          </button>
        </div>
      </div>
    );
  }

  const team = getTeam(db, match.teamId);
  const opponent = getOpponent(db, match.opponentId);

  return (
    <MatchScreen
      teamName={team?.name ?? "Nosotras"}
      rivalName={opponent?.name ?? "Rival"}
      roster={roster}
      rulesId={match.rulesId}
      storageKey={`voley.match.${match.id}`}
      matchId={match.id}
      initialEvents={match.events}
      venue={match.venue}
      onExit={() => router.push("/partidos")}
      onNewMatch={() => router.push("/partidos/nuevo")}
    />
  );
}
