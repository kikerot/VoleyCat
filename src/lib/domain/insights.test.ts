import { describe, expect, it } from "vitest";
import { matchInsights, aggregatePlayers, setInsights } from "./insights";
import { getRules } from "./rules";
import type { Lineup, MatchEvent, Zone } from "./types";

const T0 = Date.UTC(2026, 0, 10, 10, 0, 0);
let seq = 0;
const rules = getRules("fivb-senior");

function ev(partial: Record<string, unknown>): MatchEvent {
  seq += 1;
  return { id: `ins-${seq}`, seq, at: T0 + seq * 1000, ...partial } as MatchEvent;
}

function lineupOf(ids: string[]): Lineup {
  const lineup = {} as Lineup;
  ([1, 2, 3, 4, 5, 6] as Zone[]).forEach((z, i) => {
    lineup[z] = ids[i] ?? null;
  });
  return lineup;
}

const roster = ["a", "b", "c", "d", "e", "f", "g"];
const start = ev({ type: "match.start", lineupUs: lineupOf(roster), serving: "us" });
const setStart = ev({ type: "set.start", number: 1, lineupUs: lineupOf(roster), serving: "us" });

function rally(
  winner: "us" | "them",
  cause: "attack" | "ace" | "error" | "serve-error",
  opts: { playerId?: string; quality?: "good" | "bad" } = {},
) {
  return ev({
    type: "rally",
    rally: {
      winner,
      cause,
      ...(opts.playerId
        ? {
            serve: {
              by: "us",
              playerId: opts.playerId,
              landing: opts.quality === "bad" ? "opponent-out" : "opponent-court",
              quality: opts.quality ?? "good",
              ace: cause === "ace",
            },
          }
        : {}),
    },
  });
}

describe("insights por partido", () => {
  it("calcula parciales, causas, rachas y errores de saque", () => {
    const events = [
      start,
      setStart,
      rally("us", "attack", { playerId: "a" }),
      rally("us", "attack", { playerId: "a" }),
      rally("them", "serve-error", { playerId: "a", quality: "bad" }),
      rally("them", "error"),
      rally("us", "ace", { playerId: "b" }),
      ev({ type: "set.end" }),
    ];
    const ins = matchInsights(events, rules);
    expect(ins.ourPoints).toBe(3);
    expect(ins.theirPoints).toBe(2);
    expect(ins.causes.attack).toBe(2);
    expect(ins.causes.ace).toBe(1);
    expect(ins.servesBad).toBe(1);
    expect(ins.bestRunUs).toBe(2);
    expect(ins.bestRunThem).toBe(2);
    expect(ins.maxLead).toBe(2);
    expect(ins.leadChanges).toBe(0);
    expect(ins.lineups).toHaveLength(1);
  });

  it("cuenta faltas de red, línea y técnicas por equipo", () => {
    const events = [
      start,
      setStart,
      ev({
        type: "rally",
        rally: {
          winner: "them",
          cause: "foot-fault",
          fault: { side: "us", kind: "foot" },
        },
      }),
      ev({
        type: "rally",
        rally: {
          winner: "us",
          cause: "net-touch",
          fault: { side: "them", kind: "net" },
        },
      }),
      ev({
        type: "rally",
        rally: {
          winner: "us",
          cause: "technical",
          fault: {
            side: "them",
            kind: "technical",
            type: "rotation",
            label: "Rotación incorrecta",
          },
        },
      }),
      ev({ type: "set.end" }),
    ];
    const ins = matchInsights(events, rules);
    expect(ins.faults.us.foot).toBe(1);
    expect(ins.faults.them.net).toBe(1);
    expect(ins.faults.them.technical).toBe(1);
    expect(ins.faults.technicalByType["Rotación incorrecta"]).toBe(1);
    expect(ins.causes.rivalFault).toBe(2);
  });
});

describe("insights por jugadora y set", () => {
  it("atribuye el error de saque y conserva la mejor racha", () => {
    const events = [
      start,
      setStart,
      rally("us", "attack", { playerId: "a" }),
      rally("us", "attack", { playerId: "a" }),
      rally("them", "serve-error", { playerId: "a", quality: "bad" }),
      ev({ type: "set.end" }),
    ];
    const players = aggregatePlayers([{ events, rules }]);
    const a = players.find((p) => p.playerId === "a");
    expect(a?.servesGood).toBe(2);
    expect(a?.servesBad).toBe(1);
    expect(a?.bestServeStreak).toBe(2);
    expect(a?.zones).toContain(1);
  });

  it("construye parciales y últimos puntos del set", () => {
    const events = [
      start,
      setStart,
      rally("us", "attack"),
      rally("us", "attack"),
      rally("them", "attack"),
      rally("us", "attack"),
      rally("us", "attack"),
      rally("them", "attack"),
      ev({ type: "set.end" }),
    ];
    const set = setInsights(events, rules, 1);
    expect(set.set?.ourScore).toBe(4);
    expect(set.set?.theirScore).toBe(2);
    expect(set.partials[set.partials.length - 1]).toEqual({ us: 4, them: 2 });
    expect(set.rotations).toBe(3);
    expect(set.last).toHaveLength(4);
  });
});
