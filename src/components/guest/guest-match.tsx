"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MatchScreen } from "@/components/match/match-screen";
import { FloatingLogoMenu } from "@/components/match/floating-logo-menu";
import { GuestRosterModal } from "@/components/guest/guest-roster-modal";
import { GUEST_ONBOARDING_KEY, GuestOnboarding } from "@/components/guest/guest-onboarding";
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
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    // El almacenamiento solo existe en cliente; se hidrata tras el montaje.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayers(readGuestRoster());
    setRival(readGuestRival());
    setGuideOpen(!window.localStorage.getItem(GUEST_ONBOARDING_KEY));
    setHydrated(true);
  }, []);

  function closeGuide() {
    window.localStorage.setItem(GUEST_ONBOARDING_KEY, "seen");
    setGuideOpen(false);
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

  return (
    <div className="min-h-dvh bg-canvas">
      <FloatingLogoMenu
        title="Pista rápida"
        subtitle="Sin cuenta · no se guarda"
        items={[
          { label: "Ver guía rápida", onClick: () => setGuideOpen(true) },
          { label: "Inicio", href: "/" },
          { label: "Entrar en mi cuenta", href: "/login" },
          { label: "Salir de la pista", onClick: () => router.push("/") },
        ]}
      />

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

      {guideOpen && <GuestOnboarding onClose={closeGuide} />}
    </div>
  );
}
