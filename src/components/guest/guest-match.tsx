"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MatchScreen } from "@/components/match/match-screen";
import { GuestRosterModal } from "@/components/guest/guest-roster-modal";
import { DEFAULT_RULES_ID, getRules } from "@/lib/domain/rules";
import {
  clearGuestMatch,
  readGuestRival,
  readGuestRoster,
  saveGuestRival,
  saveGuestRoster,
  type GuestPlayer,
} from "@/lib/local/guest";
import { exportGuestMatch } from "@/lib/export/guest-excel";

const TEAM_NAME = "Mi equipo";
const RULES = getRules(DEFAULT_RULES_ID);

/**
 * Pista rápida pública: la pista se abre directamente, sin pantalla previa.
 * El rival se escribe en el marcador y la plantilla se completa desde el hueco
 * de jugadoras. Nada se guarda en la cuenta ni en Postgres.
 */
export function GuestMatch() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [instance, setInstance] = useState(0);
  const [rival, setRival] = useState("");
  const [players, setPlayers] = useState<GuestPlayer[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    // El almacenamiento solo existe en cliente; se hidrata tras el montaje.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayers(readGuestRoster());
    setRival(readGuestRival());
    setHydrated(true);
  }, []);

  function renameRival(name: string) {
    setRival(name);
    saveGuestRival(name);
  }

  function saveRoster(next: GuestPlayer[]) {
    // Si se quita una jugadora ya colocada, se reinicia solo la preparación
    // (el modal únicamente se abre antes de empezar) para no dejar huecos.
    const removed = players.some((p) => !next.some((n) => n.id === p.id));
    setPlayers(next);
    saveGuestRoster(next);
    if (removed) {
      clearGuestMatch();
      setInstance((n) => n + 1);
    }
  }

  function newMatch() {
    clearGuestMatch();
    setInstance((n) => n + 1);
  }

  if (!hydrated) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <span className="flex items-center gap-3 text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-plum" />
          Preparando la pista…
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-2 px-3 py-2 md:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative h-8 w-8 shrink-0">
              <Image
                src="/img/crest.png"
                alt="Escudo VAO Ontinyent"
                fill
                sizes="32px"
                className="object-contain"
              />
            </span>
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="font-display text-[15px] font-bold uppercase tracking-tight text-ink">
                VoleyCat
              </span>
              <span className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Pista rápida · sin cuenta · no se guarda
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Link href="/" className="btn btn-ghost h-8 px-2.5 text-[11px]">
              Home
            </Link>
            <Link href="/login" className="btn btn-outline h-8 px-2.5 text-[11px]">
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <MatchScreen
        key={instance}
        teamName={TEAM_NAME}
        rivalName={rival}
        roster={players}
        rulesId={DEFAULT_RULES_ID}
        storageKey="voley.guest.match.v1"
        onExit={() => router.push("/")}
        onNewMatch={newMatch}
        exitLabel="Salir"
        resultNote="Partido de prueba: no se guarda en tu historial. Exporta el Excel y, desde tu cuenta, impórtalo en Partidos → Importar Excel."
        onRivalNameChange={renameRival}
        onAddPlayers={() => setModalOpen(true)}
        onExport={({ state, events }) =>
          void exportGuestMatch({
            teamName: TEAM_NAME,
            rivalName: rival.trim() || "Rival",
            rules: RULES,
            state,
            events,
            roster: players,
          })
        }
      />

      {modalOpen && (
        <GuestRosterModal
          initial={players}
          onClose={() => setModalOpen(false)}
          onSave={saveRoster}
        />
      )}
    </div>
  );
}
