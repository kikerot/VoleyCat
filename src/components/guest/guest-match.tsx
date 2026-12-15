"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MatchScreen } from "@/components/match/match-screen";
import { FloatingLogoMenu } from "@/components/match/floating-logo-menu";
import { GuestRosterModal } from "@/components/guest/guest-roster-modal";
import {
  GUEST_SIM_KEY,
  GUEST_SIM_STORAGE_KEY,
  SIM_RIVAL_NAME,
  SIM_ROSTER,
  SimulationGuide,
  makeSimEvents,
} from "@/components/guest/guest-simulation";
import type { MatchEvent } from "@/lib/domain/types";
import { DEFAULT_RULES_ID, getRules } from "@/lib/domain/rules";
import {
  clearGuestMatch,
  readGuestEvents,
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
  const [simActive, setSimActive] = useState(false);
  const [simInstance, setSimInstance] = useState(0);
  const [simEvents, setSimEvents] = useState<MatchEvent[]>([]);

  useEffect(() => {
    // El almacenamiento solo existe en cliente; se hidrata tras el montaje.
    const stored = readGuestRoster();
    const rivalStored = readGuestRival();
    // Primera visita sin datos: simulación interactiva sobre la propia pantalla.
    const simSeen = window.localStorage.getItem(GUEST_SIM_KEY);
    const hasData = stored.length > 0 || readGuestEvents().length > 0;
    const startSim = !simSeen && !hasData;
    /* eslint-disable react-hooks/set-state-in-effect */
    setPlayers(stored);
    setRival(rivalStored);
    if (startSim) {
      setSimEvents(makeSimEvents());
      setSimActive(true);
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function startSimulation() {
    window.localStorage.removeItem(GUEST_SIM_STORAGE_KEY);
    setSimEvents(makeSimEvents());
    setSimInstance((n) => n + 1);
    setSimActive(true);
  }

  function restartSimulation() {
    window.localStorage.removeItem(GUEST_SIM_STORAGE_KEY);
    setSimEvents(makeSimEvents());
    setSimInstance((n) => n + 1);
  }

  function exitSimulation() {
    window.localStorage.setItem(GUEST_SIM_KEY, "seen");
    window.localStorage.removeItem(GUEST_SIM_STORAGE_KEY);
    setSimActive(false);
  }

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

  if (simActive) {
    return (
      <div className="min-h-dvh bg-canvas">
        <FloatingLogoMenu
          title="Simulación · Pista rápida"
          subtitle="Ejemplo interactivo · no se guarda"
          items={[
            { label: "Empezar con mi equipo", onClick: exitSimulation },
            { label: "Reiniciar ejemplo", onClick: restartSimulation },
            { label: "Inicio", href: "/" },
            { label: "Entrar en mi cuenta", href: "/login" },
          ]}
        />
        <div className="mx-auto w-full max-w-[1320px] pl-16 pr-3 pt-3 md:pr-4">
          <SimulationGuide onExit={exitSimulation} onRestart={restartSimulation} />
        </div>
        <MatchScreen
          key={`sim-${simInstance}`}
          teamName="Mi equipo"
          rivalName={SIM_RIVAL_NAME}
          roster={SIM_ROSTER}
          rulesId={DEFAULT_RULES_ID}
          storageKey={GUEST_SIM_STORAGE_KEY}
          initialEvents={simEvents}
          onExit={exitSimulation}
          onNewMatch={restartSimulation}
          exitLabel="Empezar con mi equipo"
          reserveBrandSpace
          simulation
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <FloatingLogoMenu
        title="Pista rápida"
        subtitle="Sin cuenta · no se guarda"
        items={[
          { label: "Ver simulación de ejemplo", onClick: startSimulation },
          { label: "Inicio", href: "/" },
          { label: "Entrar en mi cuenta", href: "/login" },
          { label: "Salir de la pista", onClick: () => router.push("/") },
        ]}
      />

      <MatchScreen
        key={`guest-${instance}`}
        teamName={TEAM_NAME}
        rivalName={rival}
        roster={players}
        rulesId={DEFAULT_RULES_ID}
        storageKey="voley.guest.match.v1"
        onExit={() => router.push("/")}
        onNewMatch={newMatch}
        exitLabel="Salir"
        reserveBrandSpace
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
