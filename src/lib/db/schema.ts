import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { TeamCompetition } from "@/lib/domain/competitions";

/**
 * Esquema Postgres.
 *
 * El servidor es la copia de seguridad y el motor de informes. La tablet
 * funciona siempre contra IndexedDB (ver src/lib/local/db.ts) y sincroniza
 * estos mismos registros cuando hay red.
 *
 * Convenciones:
 *  - ids UUID generados en el cliente (offline) o por Postgres.
 *  - `revision` + `updated_at` para resolución LWW en catálogos.
 *  - `deleted_at` en lugar de borrado físico (necesario para sincronizar).
 *  - Los partidos en vivo son un flujo de eventos append-only.
 */

export type Venue = "home" | "away";
export type Side = "us" | "them";
export type MatchStatus = "setup" | "live" | "finished" | "cancelled";
export type UserRole = "member" | "superadmin";
/** Alta pendiente de aprobación por el superadministrador. */
export type UserStatus = "pending" | "active" | "rejected";

/** Cuentas de la aplicación. Todo el panel cuelga de un usuario. */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    /** Solo el superadministrador entra al panel de altas. */
    role: text("role").$type<UserRole>().notNull().default("member"),
    /** Los registros nuevos quedan pendientes hasta que se aprueban. */
    status: text("status").$type<UserStatus>().notNull().default("pending"),
    /** Momento en el que el superadministrador resolvió el alta. */
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_uq").on(t.username),
    uniqueIndex("users_email_uq").on(t.email),
  ],
);

/** Club que administra cada cuenta (uno por usuario). */
export const clubs = pgTable(
  "clubs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Logo en data URL (recortado en cliente a 256 px). */
    logo: text("logo"),
    locality: text("locality"),
    venue: text("venue"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("clubs_user_uq").on(t.userId)],
);

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Propietario. Nulo solo en datos anteriores a la autenticación. */
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull().default("alevin_femenino"),
  season: text("season").notNull().default("2026-27"),
  /** F | M. Nulo en equipos creados antes del selector de categoría. */
  gender: text("gender"),
  /** Nivel, competición, provincia y grupo: { level, competitionId, name, province, group }. */
  competition: jsonb("competition").$type<TeamCompetition>(),
  /** Cuerpo técnico (solo texto). */
  coach: text("coach"),
  assistant: text("assistant"),
  /** Enlaces útiles del equipo: [{ id, label, url }]. */
  links: jsonb("links").$type<{ id: string; label: string; url: string }[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  revision: integer("revision").notNull().default(1),
}, (t) => [index("teams_user_idx").on(t.userId)]);

export const players = pgTable(
  "players",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Dorsal. En alevín se permiten 1..99. */
    number: integer("number").notNull(),
    /** polivalente | colocadora | opuesta | central | receptora | libero | null */
    position: text("position"),
    /** Categorías inferiores: 1 = primer año, 2 = segundo año. */
    categoryYear: integer("category_year"),
    /** Sénior: año de nacimiento. */
    birthYear: integer("birth_year"),
    isLibero: boolean("is_libero").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    revision: integer("revision").notNull().default(1),
  },
  (t) => [
    uniqueIndex("players_team_number_uq").on(t.teamId, t.number),
    index("players_team_idx").on(t.teamId),
  ],
);

/**
 * Rivales: solo nombre, sin plantilla (decisión de producto).
 * Pertenecen a una categoría: los ven los equipos de esa categoría del usuario
 * (p. ej. Cadete A y Cadete B comparten rivales; Infantil no los ve).
 */
export const opponents = pgTable(
  "opponents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Categoría del equipo (mismo texto que teams.category). Nula solo en datos antiguos. */
    category: text("category"),
    /** Logo en data URL (recortado en cliente a 256 px). */
    logo: text("logo"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    revision: integer("revision").notNull().default(1),
  },
  (t) => [index("opponents_user_idx").on(t.userId)],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    opponentId: uuid("opponent_id")
      .notNull()
      .references(() => opponents.id, { onDelete: "restrict" }),
    venue: text("venue").$type<Venue>().notNull().default("home"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    status: text("status").$type<MatchStatus>().notNull().default("setup"),
    /** Snapshot del reglamento con el que se jugó (nunca cambia a posteriori). */
    rulesProfile: jsonb("rules_profile").notNull(),
    /** Marcador final denormalizado para listados rápidos. */
    ourSets: integer("our_sets").notNull().default(0),
    theirSets: integer("their_sets").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** Resumen de estadísticas calculado al cerrar el partido. */
    stats: jsonb("stats"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    revision: integer("revision").notNull().default(1),
  },
  (t) => [
    index("matches_team_idx").on(t.teamId),
    index("matches_date_idx").on(t.scheduledAt),
    index("matches_user_idx").on(t.userId),
  ],
);

/** Convocatoria: jugadoras disponibles para este partido. */
export const matchPlayers = pgTable(
  "match_players",
  {
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "restrict" }),
    /** Copia del dorsal/nombre en el momento del partido. */
    numberSnapshot: integer("number_snapshot").notNull(),
    nameSnapshot: text("name_snapshot").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

/**
 * Flujo de eventos del partido: la fuente de verdad.
 * Append-only. Corregir = añadir un evento `void` que apunta al original.
 */
export const matchEvents = pgTable(
  "match_events",
  {
    id: uuid("id").primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    /** Orden total dentro del partido. Lo asigna el dispositivo anotador. */
    seq: integer("seq").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    /** Reloj del dispositivo (ISO). Puede desviarse: no se usa para calcular tiempos. */
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    /** Momento de recepción en servidor. */
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    deviceId: text("device_id").notNull(),
    /** Si corrige a otro evento. */
    reversesEventId: uuid("reverses_event_id"),
  },
  (t) => [
    uniqueIndex("match_events_seq_uq").on(t.matchId, t.seq),
    index("match_events_match_idx").on(t.matchId, t.seq),
  ],
);

/** Set consolidado (se genera al cerrar cada set; sirve para informes SQL). */
export const sets = pgTable(
  "sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    durationMs: integer("duration_ms"),
    ourScore: integer("our_score").notNull().default(0),
    theirScore: integer("their_score").notNull().default(0),
    winner: text("winner").$type<Side | null>(),
    /** Sexteto inicial por posición 1..6. */
    lineupUs: jsonb("lineup_us"),
  },
  (t) => [uniqueIndex("sets_match_number_uq").on(t.matchId, t.number)],
);

/** Estadísticas por jugadora y partido (calculadas, no editables). */
export const playerMatchStats = pgTable(
  "player_match_stats",
  {
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    setsPlayed: integer("sets_played").notNull().default(0),
    setsStarted: integer("sets_started").notNull().default(0),
    timeOnCourtMs: integer("time_on_court_ms").notNull().default(0),
    points: integer("points").notNull().default(0),
    servesTotal: integer("serves_total").notNull().default(0),
    servesGood: integer("serves_good").notNull().default(0),
    servesBad: integer("serves_bad").notNull().default(0),
    aces: integer("aces").notNull().default(0),
    subsIn: integer("subs_in").notNull().default(0),
    subsOut: integer("subs_out").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.playerId] }),
    index("player_stats_player_idx").on(t.playerId),
  ],
);

/** Cola de sincronización de catálogos; permite reintentos e idempotencia. */
export const syncLog = pgTable(
  "sync_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: text("device_id").notNull(),
    entity: text("entity").notNull(),
    entityId: uuid("entity_id").notNull(),
    revision: integer("revision").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sync_log_uq").on(t.deviceId, t.entity, t.entityId, t.revision)],
);
