import { describe, expect, it } from "vitest";
import { applyEvent, createInitialState, replay, rotateLineup, validateSubstitution } from "./engine";
import { RULES_PROFILES, checkSetWon, getRules, isDecidingSet, matchIsOver, setRuleFor } from "./rules";
import { buildServe, serveQuality, winnerFromTap } from "./serve";
import { computeStats } from "./stats";
import type { Lineup, MatchEvent, Zone } from "./types";

const T0 = Date.UTC(2026, 0, 10, 10, 0, 0);
let seq = 0;

function ev(partial: Record<string, unknown>): MatchEvent {
  seq += 1;
  return { id: `ev-${seq}`, seq, at: T0 + seq * 1000, ...partial } as MatchEvent;
}

function lineupOf(ids: string[]): Lineup {
  const zones: Zone[] = [1, 2, 3, 4, 5, 6];
  const lineup = {} as Lineup;
  zones.forEach((z, i) => {
    lineup[z] = ids[i] ?? null;
  });
  return lineup;
}

const roster = ["a", "b", "c", "d", "e", "f", "g", "h"];
const rules = getRules("fivb-senior");

function startedMatch() {
  const start = ev({ type: "match.start", lineupUs: lineupOf(roster), serving: "us" });
  const set = ev({ type: "set.start", number: 1, lineupUs: lineupOf(roster), serving: "us" });
  let state = applyEvent(createInitialState(), start, rules);
  state = applyEvent(state, set, rules);
  return { state, events: [start, set] };
}

describe("rotación", () => {
  it("rota en sentido horario 2→1→6→5→4→3", () => {
    const before = lineupOf(["a", "b", "c", "d", "e", "f"]);
    const after = rotateLineup(before);
    expect(after[1]).toBe("b"); // la 2 pasa a sacar
    expect(after[6]).toBe("a");
    expect(after[5]).toBe("f");
    expect(after[4]).toBe("e");
    expect(after[3]).toBe("d");
    expect(after[2]).toBe("c");
  });
});

describe("marcador", () => {
  it("suma punto y rota al recuperar el saque", () => {
    const { state } = startedMatch();
    const rally = ev({
      type: "rally",
      rally: { winner: "them", cause: "error", errorBy: "us" },
    });
    const next = applyEvent(state, rally, rules);
    expect(next.score.them).toBe(1);
    expect(next.serving).toBe("them");
    expect(next.rotations.them).toBe(1);
  });

  it("no rota si el que saca gana el punto", () => {
    const { state } = startedMatch();
    const next = applyEvent(
      state,
      ev({ type: "rally", rally: { winner: "us", cause: "attack" } }),
      rules,
    );
    expect(next.rotations.us).toBe(0);
    expect(next.serving).toBe("us");
  });

  it("cierra el set a 25 con dos de ventaja", () => {
    const rule = rules.sets[0];
    expect(checkSetWon(rule, { us: 25, them: 23 }, "us")).toBe(true);
    expect(checkSetWon(rule, { us: 25, them: 24 }, "us")).toBe(false);
    expect(checkSetWon(rule, { us: 27, them: 25 }, "us")).toBe(true);
  });

  it("al cerrar el set deja el marcador a cero y vacía el sexteto", () => {
    const { state } = startedMatch();
    const next = applyEvent(state, ev({ type: "set.end" }), rules);
    expect(next.status).toBe("set-break");
    expect(next.score).toEqual({ us: 0, them: 0 });
    expect(Object.values(next.lineups.us).every((id) => id === null)).toBe(true);
    // El sexteto del set cerrado queda guardado en el historial.
    expect(next.history[0].lineupUs[1]).toBe("a");
  });

  it("no cierra el set solo al llegar a 25 con 2 de ventaja", () => {
    const { state: base, events } = startedMatch();
    let state = base;
    const all = [...events];
    for (let i = 0; i < 25; i++) {
      const rally = ev({ type: "rally", rally: { winner: "us", cause: "attack" } });
      all.push(rally);
      state = applyEvent(state, rally, rules);
    }
    expect(state.score.us).toBe(25);
    expect(state.status).toBe("live");
    expect(state.history).toHaveLength(0);
    expect(checkSetWon(rules.sets[0], state.score, "us")).toBe(true);
  });

  it("gana el partido a 3 sets (cierre manual de cada set)", () => {
    let state = startedMatch().state;
    for (let set = 1; set <= 3; set++) {
      if (set > 1) {
        state = applyEvent(
          state,
          ev({
            type: "set.start",
            number: set,
            lineupUs: lineupOf(roster),
            serving: "us",
          }),
          rules,
        );
      }
      for (let i = 0; i < 25; i++) {
        state = applyEvent(
          state,
          ev({ type: "rally", rally: { winner: "us", cause: "attack" } }),
          rules,
        );
      }
      // La mesa confirma el fin del set.
      state = applyEvent(state, ev({ type: "set.end" }), rules);
    }
    expect(state.setsWon.us).toBe(3);
    expect(state.status).toBe("finished");
    expect(state.history).toHaveLength(3);
  });

  it("en alevín se juegan los 3 sets aunque haya 2-0", () => {
    const alevin = RULES_PROFILES["alevin-jeeb"];
    let state = applyEvent(
      createInitialState(),
      ev({ type: "match.start", lineupUs: lineupOf(roster), serving: "us" }),
      alevin,
    );
    let setNumber = 1;
    while (state.status !== "finished" && setNumber <= 3) {
      state = applyEvent(
        state,
        ev({
          type: "set.start",
          number: setNumber,
          lineupUs: lineupOf(roster),
          serving: "us",
        }),
        alevin,
      );
      for (let i = 0; i < 25; i++) {
        state = applyEvent(
          state,
          ev({ type: "rally", rally: { winner: "us", cause: "attack" } }),
          alevin,
        );
      }
      state = applyEvent(state, ev({ type: "set.end" }), alevin);
      setNumber += 1;
    }
    expect(state.history).toHaveLength(3);
    expect(state.status).toBe("finished");
    expect(state.setsWon.us).toBe(3);
  });
});

describe("sets y quinto set a 15", () => {
  it("el quinto set se juega a 15 con dos de ventaja", () => {
    const fifth = setRuleFor(rules, 5);
    expect(fifth.points).toBe(15);
    expect(checkSetWon(fifth, { us: 15, them: 13 }, "us")).toBe(true);
    expect(checkSetWon(fifth, { us: 15, them: 14 }, "us")).toBe(false);
    expect(checkSetWon(fifth, { us: 17, them: 15 }, "us")).toBe(true);
    expect(checkSetWon(fifth, { us: 14, them: 12 }, "us")).toBe(false);
  });

  it("los cuatro primeros sets van a 25", () => {
    for (const n of [1, 2, 3, 4]) {
      expect(setRuleFor(rules, n).points).toBe(25);
    }
  });

  it("el quinto es el set decisivo y cambia de campo en el 8", () => {
    expect(isDecidingSet(rules, 5)).toBe(true);
    expect(isDecidingSet(rules, 4)).toBe(false);
    expect(rules.courtSwitch.decisiveSetPoint).toBe(8);
  });

  it("el partido termina al ganar 3 sets", () => {
    expect(matchIsOver(rules, { us: 3, them: 1 }, 4)).toBe(true);
    expect(matchIsOver(rules, { us: 2, them: 2 }, 4)).toBe(false);
  });
});

describe("sustituciones (regla 15.6)", () => {
  it("permite la ida y solo la vuelta por la misma titular", () => {
    const { state } = startedMatch();
    expect(validateSubstitution(state, rules, roster, "a", "g").ok).toBe(true);

    const afterFirst = applyEvent(
      state,
      ev({ type: "substitution", outId: "a", inId: "g", position: 1 }),
      rules,
    );
    expect(afterFirst.lineups.us[1]).toBe("g");
    expect(afterFirst.subs[1].count).toBe(1);

    // G no puede ser cambiada por B: solo por A.
    expect(validateSubstitution(afterFirst, rules, roster, "g", "b").ok).toBe(false);
    expect(validateSubstitution(afterFirst, rules, roster, "g", "a").ok).toBe(true);

    const reversed = applyEvent(
      afterFirst,
      ev({ type: "substitution", outId: "g", inId: "a", position: 1 }),
      rules,
    );
    expect(reversed.lineups.us[1]).toBe("a");
    expect(reversed.subs[1].count).toBe(2);

    // A ya salió una vez: no puede volver a salir en el set.
    expect(validateSubstitution(reversed, rules, roster, "a", "g").ok).toBe(false);
  });

  it("no deja entrar dos veces a la misma suplente", () => {
    const { state } = startedMatch();
    const sub = applyEvent(
      state,
      ev({ type: "substitution", outId: "a", inId: "g", position: 1 }),
      rules,
    );
    const back = applyEvent(sub, ev({ type: "substitution", outId: "g", inId: "a", position: 1 }), rules);
    const second = applyEvent(back, ev({ type: "substitution", outId: "b", inId: "g", position: 2 }), rules);
    // El reducer no valida (la UI valida antes), pero la validación sí lo impide.
    expect(validateSubstitution(back, rules, roster, "b", "g").ok).toBe(false);
    expect(second.subs[1].count).toBe(3);
  });

  it("respeta el máximo de cambios por set", () => {
    const tight = { ...rules, subs: { ...rules.subs, maxPerSet: 1 } };
    const { state } = startedMatch();
    const sub = applyEvent(
      state,
      ev({ type: "substitution", outId: "a", inId: "g", position: 1 }),
      tight,
    );
    expect(validateSubstitution(sub, tight, roster, "b", "h").ok).toBe(false);
  });
});

describe("anulaciones", () => {
  it("deshacer un punto devuelve el marcador y las estadísticas", () => {
    const { state, events } = startedMatch();
    const rally = ev({
      type: "rally",
      rally: {
        winner: "us",
        cause: "ace",
        serve: buildServe({
          server: "us",
          playerId: "a",
          tap: { kind: "in", side: "them", zone: 6 },
        }),
      },
    });
    const withPoint = [...events, rally];
    expect(replay(withPoint, rules).score.us).toBe(1);

    const voided = [...withPoint, ev({ type: "void", targetId: rally.id })];
    const stateAfter = replay(voided, rules);
    expect(stateAfter.score.us).toBe(0);
    expect(stateAfter.serves).toHaveLength(0);
    const stats = computeStats(voided, rules);
    expect(stats.points).toBe(0);
    expect(stats.servesTotal).toBe(0);
    void state;
  });

  it("atribuye el punto a la jugadora indicada", () => {
    const { events } = startedMatch();
    const rally = ev({ type: "rally", rally: { winner: "us", cause: "attack" } });
    const attribute = ev({ type: "rally.attribute", targetId: rally.id, playerId: "c" });
    const stats = computeStats([...events, rally, attribute], rules);
    expect(stats.players.find((p) => p.playerId === "c")?.points).toBe(1);
  });
});

describe("saques", () => {
  it("clasifica saque bueno y directo al caer en pista contraria", () => {
    const serve = buildServe({
      server: "us",
      playerId: "a",
      tap: { kind: "in", side: "them", zone: 3 },
    });
    expect(serve.quality).toBe("good");
    expect(serve.ace).toBe(true);
  });

  it("atribuye el error de saque a la jugadora que saca", () => {
    const { events } = startedMatch();
    const rally = ev({
      type: "rally",
      rally: {
        winner: "them",
        cause: "serve-error",
        serve: buildServe({ server: "us", playerId: "a", tap: { kind: "out", side: "them" } }),
      },
    });
    const stats = computeStats([...events, rally], rules, T0 + 5000);
    const server = stats.players.find((p) => p.playerId === "a");
    expect(server?.servesTotal).toBe(1);
    expect(server?.servesBad).toBe(1);
    expect(server?.servesGood).toBe(0);
  });

  it("clasifica saque malo si sale fuera de la pista contraria", () => {
    const serve = buildServe({ server: "us", playerId: "a", tap: { kind: "out", side: "them" } });
    expect(serve.quality).toBe("bad");
    expect(serve.ace).toBe(false);
  });

  it("saque bueno si el balón acaba en nuestro campo (el rival lo devolvió)", () => {
    expect(serveQuality("own-court")).toBe("good");
    expect(serveQuality("own-out")).toBe("good");
    expect(serveQuality("opponent-court")).toBe("good");
    expect(serveQuality("opponent-out")).toBe("bad");
    expect(serveQuality("net")).toBe("bad");
  });

  it("el toque en pista contraria da el punto al que saca", () => {
    expect(winnerFromTap({ kind: "in", side: "them", zone: 6 })).toBe("us");
    expect(winnerFromTap({ kind: "in", side: "us", zone: 6 })).toBe("them");
    expect(winnerFromTap({ kind: "out", side: "us" })).toBe("us");
  });
});

describe("tiempos", () => {
  it("acumula tiempo en pista por jugadora y set", () => {
    const { events } = startedMatch();
    const sub = ev({ type: "substitution", outId: "a", inId: "g", position: 1 });
    const setEnd = ev({ type: "set.end" });
    const stats = computeStats([...events, sub, setEnd], rules, T0 + 600_000);
    const a = stats.players.find((p) => p.playerId === "a");
    const g = stats.players.find((p) => p.playerId === "g");
    expect(a?.timeOnCourtMs).toBe(sub.at - events[1].at);
    expect(g?.timeOnCourtMs).toBe(setEnd.at - sub.at);
    expect(g?.setsPlayed).toBe(1);
    expect(g?.setsStarted).toBe(0);
  });

  it("cuenta un set una sola vez aunque la jugadora entre y salga", () => {
    const { events } = startedMatch();
    const out = ev({ type: "substitution", outId: "a", inId: "g", position: 1 });
    const back = ev({ type: "substitution", outId: "g", inId: "a", position: 1 });
    const setEnd = ev({ type: "set.end" });
    const stats = computeStats([...events, out, back, setEnd], rules, T0 + 600_000);
    const a = stats.players.find((p) => p.playerId === "a");
    expect(a?.setsPlayed).toBe(1);
    expect(a?.subsOut).toBe(1);
    expect(a?.subsIn).toBe(1);
  });

  it("al finalizar el partido se cierra el set en juego", () => {
    const { events } = startedMatch();
    const rally = ev({ type: "rally", rally: { winner: "us", cause: "attack" } });
    const end = ev({ type: "match.end" });
    const state = replay([...events, rally, end], rules);
    expect(state.status).toBe("finished");
    expect(state.history).toHaveLength(1);
    expect(state.history[0].ourScore).toBe(1);
    const stats = computeStats([...events, rally, end], rules);
    expect(stats.totalPoints).toBe(1);
  });

  it("no cuenta un set vacío (0-0) al finalizar", () => {
    const { events } = startedMatch();
    const end = ev({ type: "match.end" });
    const state = replay([...events, end], rules);
    expect(state.status).toBe("finished");
    expect(state.history).toHaveLength(0);
  });

  it("calcula tiempos aunque no se pase reloj (partido reabierto)", () => {
    const { events } = startedMatch();
    const setEnd = ev({ type: "set.end" });
    const stats = computeStats([...events, setEnd], rules);
    const a = stats.players.find((p) => p.playerId === "a");
    expect(a?.timeOnCourtMs).toBeGreaterThan(0);
  });
});
