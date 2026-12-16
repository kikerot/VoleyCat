import { beforeEach, describe, expect, it } from "vitest";

// Entorno mínimo de navegador para el almacén.
const memory = new Map<string, string>();
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    },
  }),
});

const store = await import("./store");

const EMPTY_FAILURES = { club: false, teams: [], players: [], opponents: [], matches: [] };

function snapshot(partial: Partial<import("./store").ServerSnapshot> = {}) {
  return { club: null, teams: [], players: [], opponents: [], matches: [], ...partial };
}

let n = 0;
function login() {
  n += 1;
  const id = `user-${n}`;
  store.setActiveUser(id);
  return id;
}

describe("almacén de cuenta respaldado por Supabase", () => {
  beforeEach(() => memory.clear());

  it("carga los datos del servidor y no crea equipo de ejemplo si ya hay equipos", () => {
    const user = login();
    expect(store.getDbStatus()).toBe("loading");
    store.hydrateFromServer(
      user,
      snapshot({
        teams: [{ id: "t1", name: "Infantil A", category: "Infantil", season: "2026-27", createdAt: "2026-01-01" }],
      }),
    );
    store.seedIfEmpty("kike");
    const db = store.readDb();
    expect(db.teams.map((t) => t.name)).toEqual(["Infantil A"]);
    expect(store.outboxSize()).toBe(0);
  });

  it("no crea el equipo de ejemplo mientras no se han cargado los datos", () => {
    const user = login();
    store.seedIfEmpty("kike");
    expect(store.readDb().teams).toHaveLength(0);
    store.hydrateFromServer(user, snapshot());
    store.seedIfEmpty("kike");
    expect(store.readDb().teams).toHaveLength(1);
    expect(store.outboxSize()).toBe(2); // club + equipo, pendientes de subir
  });

  it("encola altas y borrados, y vacía la cola al confirmarlos el servidor", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const team = store.createTeam("Cadete");
    const rival = store.createOpponent("Rival", "Alevín", "data:image/png;base64,AAA");
    const added = store.addPlayer(team.id, { name: "Ana", number: 7, position: "central" });
    expect(added.ok).toBe(true);

    const sent = store.takeOutbox();
    expect(Object.keys(sent.teams)).toEqual([team.id]);
    expect(sent.opponents[rival.id].logo).toContain("data:image");
    expect(Object.keys(sent.players)).toHaveLength(1);

    store.acknowledgeOutbox(sent, EMPTY_FAILURES);
    expect(store.outboxSize()).toBe(0);

    store.removeOpponent(rival.id);
    expect(store.takeOutbox().deleted.opponents).toEqual([rival.id]);
  });

  it("mantiene en cola lo que cambia mientras se está subiendo o falla", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const team = store.createTeam("Juvenil");
    const sent = store.takeOutbox();
    store.renameTeam(team.id, "Juvenil B");
    store.acknowledgeOutbox(sent, EMPTY_FAILURES);
    expect(store.takeOutbox().teams[team.id].name).toBe("Juvenil B");

    const again = store.takeOutbox();
    store.acknowledgeOutbox(again, { ...EMPTY_FAILURES, teams: [team.id] });
    expect(store.outboxSize()).toBe(1);
  });

  it("cada acción de la pista deja el partido pendiente de subir", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const team = store.createTeam("Alevín");
    const rival = store.createOpponent("Rival", "Alevín");
    const match = store.createMatch({
      teamId: team.id,
      opponentId: rival.id,
      venue: "home",
      scheduledAt: "2026-12-15T10:00:00Z",
      rulesId: "",
      rosterIds: [],
    });
    store.acknowledgeOutbox(store.takeOutbox(), EMPTY_FAILURES);
    expect(store.outboxSize()).toBe(0);

    const event = { id: "e1", seq: 1, at: 1, type: "void", targetId: "x" } as never;
    store.saveMatchEvents(match.id, [event], "live");
    expect(store.takeOutbox().matches[match.id].events).toHaveLength(1);
  });

  it("cada equipo ve solo los rivales de su categoría", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const cadeteA = store.createTeam("Cadete A", "Cadete");
    const cadeteB = store.createTeam("Cadete B", "Cadete");
    const infantil = store.createTeam("Infantil", "Infantil");
    store.createOpponent("CV Paterna", "Cadete");
    store.createOpponent("CV Xàtiva", "Infantil");
    const db = store.readDb();
    const names = (team: { category: string }) => store.teamOpponents(db, team).map((o) => o.name);

    expect(names(cadeteA)).toEqual(["CV Paterna"]);
    expect(names(cadeteB)).toEqual(["CV Paterna"]);
    expect(names(infantil)).toEqual(["CV Xàtiva"]);
    // Sin depender de tildes ni mayúsculas.
    expect(names({ category: "cadete" })).toEqual(["CV Paterna"]);
  });

  it("un equipo nuevo de la misma categoría comparte los rivales ya dados de alta", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const first = store.createTeam("Cadete A", {
      category: "Cadete",
      gender: "F",
      competition: {
        level: "zonal",
        competitionId: "2026-27/rendimiento-cadete-femenino-zonal/f",
        name: "Rendimiento Cadete Femenino Zonal",
        province: "V",
        group: "Grupo 2",
      },
    });
    store.createOpponent("CV Catarroja Lira", first.category);
    const second = store.createTeam("Cadete B", { category: "Cadete", gender: "F" });
    expect(store.teamOpponents(store.readDb(), second).map((o) => o.name)).toEqual(["CV Catarroja Lira"]);
  });

  it("editar el equipo cambia nombre y categoría y se sube al servidor", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const team = store.createTeam("Infantil", "Infantil");
    store.updateTeam(team.id, {
      name: "Infantil A",
      category: "Infantil",
      gender: "F",
      competition: {
        level: "autonomico",
        competitionId: "2026-27/1a-division-infantil-femenina/f",
        name: "1ª División Infantil Femenina",
        group: "Permanencia Norte",
      },
    });
    const saved = store.readDb().teams.find((t) => t.id === team.id)!;
    expect(saved.name).toBe("Infantil A");
    expect(saved.gender).toBe("F");
    expect(saved.competition?.group).toBe("Permanencia Norte");
    expect(store.takeOutbox().teams[team.id].competition?.name).toBe("1ª División Infantil Femenina");
  });

  it("solo se elimina un equipo sin partidos jugados, con sus partidos sin empezar", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const rival = store.createOpponent("Rival", "Infantil");
    const newMatch = (teamId: string) =>
      store.createMatch({
        teamId,
        opponentId: rival.id,
        venue: "home",
        scheduledAt: "2026-12-15T10:00:00Z",
        rulesId: "",
        rosterIds: [],
      });
    const played = store.createTeam("Infantil A", "Infantil");
    const event = { id: "e1", seq: 1, at: 1, type: "void", targetId: "x" } as never;
    store.saveMatchEvents(newMatch(played.id).id, [event], "live");
    const unplayed = store.createTeam("Infantil B", "Infantil");
    const pending = newMatch(unplayed.id);

    expect(store.teamPlayedMatches(store.readDb(), played.id)).toBe(1);
    expect(store.deleteTeam(played.id)).toBe(false);
    expect(store.readDb().teams.some((t) => t.id === played.id)).toBe(true);

    expect(store.teamPlayedMatches(store.readDb(), unplayed.id)).toBe(0);
    expect(store.deleteTeam(unplayed.id)).toBe(true);
    const db = store.readDb();
    expect(db.teams.some((t) => t.id === unplayed.id)).toBe(false);
    expect(db.matches.find((m) => m.id === pending.id)?.deletedAt).toBeTruthy();
    expect(store.teamOpponents(db, played).map((o) => o.name)).toEqual(["Rival"]);
  });

  it("los cambios sin subir sobreviven a una recarga y se aplican sobre los datos del servidor", () => {
    const user = login();
    store.hydrateFromServer(user, snapshot());
    const rival = store.createOpponent("Pendiente", "Alevín");

    store.setActiveUser(null);
    store.setActiveUser(user);
    store.hydrateFromServer(user, snapshot());
    expect(store.readDb().opponents.map((o) => o.id)).toEqual([rival.id]);
  });

  it("sube los datos que versiones anteriores guardaban solo en el navegador", () => {
    const user = `user-legacy`;
    memory.set(
      `voley.db.v1.${user}`,
      JSON.stringify({
        version: 1,
        teams: [{ id: "old-team", name: "Viejo", category: "Alevín", season: "2026-27", createdAt: "2026-01-01" }],
        players: [],
        opponents: [{ id: "old-rival", name: "Rival viejo", logo: "data:x", createdAt: "2026-01-01" }],
        matches: [],
      }),
    );
    store.setActiveUser(user);
    store.hydrateFromServer(user, snapshot());
    expect(store.readDb().teams.map((t) => t.id)).toEqual(["old-team"]);
    const box = store.takeOutbox();
    expect(Object.keys(box.teams)).toEqual(["old-team"]);
    expect(Object.keys(box.opponents)).toEqual(["old-rival"]);
    expect(memory.has(`voley.db.v1.${user}`)).toBe(false);
  });
});
