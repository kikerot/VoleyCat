import { describe, expect, it } from "vitest";
import { COMPETITIONS, competitionsFor, describeTeamCategory, getCompetition } from "./competitions";

describe("catálogo de competiciones", () => {
  it("los ids son únicos y estables", () => {
    const ids = COMPETITIONS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getCompetition("2026-27/rendimiento-infantil-femenino-zonal/f")?.groups).toHaveLength(8);
    expect(getCompetition("2026-27/1a-division-infantil-femenina/f")?.name).toBe("1ª División Infantil Femenina");
  });

  it("filtra por categoría y sexo", () => {
    const names = competitionsFor("Cadete", "M").map((c) => c.name);
    expect(names).toContain("1ª División Cadete Masculina");
    expect(names.every((n) => !n.includes("Femenin"))).toBe(true);
    expect(competitionsFor("Benjamín", "F")).toEqual([]);
    expect(competitionsFor("Cadete", null)).toEqual([]);
  });

  it("los grupos zonales y provinciales tienen provincia", () => {
    for (const c of COMPETITIONS.filter((c) => c.level === "zonal" || c.level === "provincial")) {
      for (const g of c.groups) expect(g.provinces.length).toBeGreaterThan(0);
    }
  });

  it("describe la categoría del equipo", () => {
    expect(describeTeamCategory({ category: "Alevín" })).toBe("Alevín");
    expect(
      describeTeamCategory({
        category: "Cadete",
        gender: "F",
        competition: {
          level: "zonal",
          competitionId: "2026-27/rendimiento-cadete-femenino-zonal/f",
          name: "Rendimiento Cadete Femenino Zonal",
          province: "V",
          group: "Grupo 2",
        },
      }),
    ).toBe("Cadete femenino · Zonal · Rendimiento Cadete Femenino Zonal · Valencia · Grupo 2");
  });
});
