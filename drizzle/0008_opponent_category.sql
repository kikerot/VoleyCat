ALTER TABLE "opponents" ADD COLUMN "category" text;--> statement-breakpoint
-- Rivales existentes: se asignan a la categoría del equipo que más ha jugado contra ellos.
UPDATE "opponents" o
SET "category" = s."category"
FROM (
  SELECT DISTINCT ON (m."opponent_id") m."opponent_id", t."category"
  FROM "matches" m
  JOIN "teams" t ON t."id" = m."team_id"
  GROUP BY m."opponent_id", t."category"
  ORDER BY m."opponent_id", count(*) DESC, t."category"
) s
WHERE o."id" = s."opponent_id" AND o."category" IS NULL;
--> statement-breakpoint
-- Si un rival se ha jugado con equipos de otra categoría, esa categoría recibe su propia copia
-- y sus partidos pasan a apuntar a ella (así ningún partido pierde su rival).
CREATE TEMP TABLE "opponent_category_split" AS
SELECT p."source_id", p."category", gen_random_uuid() AS "new_id"
FROM (
  SELECT DISTINCT m."opponent_id" AS "source_id", t."category"
  FROM "matches" m
  JOIN "teams" t ON t."id" = m."team_id"
  JOIN "opponents" o ON o."id" = m."opponent_id"
  WHERE o."category" IS DISTINCT FROM t."category"
) p;
--> statement-breakpoint
INSERT INTO "opponents" ("id", "user_id", "name", "category", "logo", "notes", "created_at", "updated_at", "deleted_at")
SELECT s."new_id", o."user_id", o."name", s."category", o."logo", o."notes", o."created_at", now(), o."deleted_at"
FROM "opponent_category_split" s
JOIN "opponents" o ON o."id" = s."source_id";
--> statement-breakpoint
UPDATE "matches" m
SET "opponent_id" = s."new_id", "updated_at" = now()
FROM "opponent_category_split" s, "teams" t
WHERE m."opponent_id" = s."source_id" AND t."id" = m."team_id" AND t."category" = s."category";
--> statement-breakpoint
DROP TABLE "opponent_category_split";
--> statement-breakpoint
-- Rivales sin partidos: se dieron de alta desde el primer equipo (el único accesible
-- hasta ahora), así que pasan a la categoría del equipo más antiguo de la cuenta.
UPDATE "opponents" o
SET "category" = f."category"
FROM (
  SELECT DISTINCT ON (t."user_id") t."user_id", t."category"
  FROM "teams" t
  WHERE t."deleted_at" IS NULL
  ORDER BY t."user_id", t."created_at"
) f
WHERE o."user_id" = f."user_id" AND o."category" IS NULL;
