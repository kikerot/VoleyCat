import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Cliente Drizzle para Postgres.
 *
 * En desarrollo apunta al contenedor de `compose.yaml`; en producción, a la
 * cadena de Supabase. Si no hay DATABASE_URL la app sigue funcionando en modo
 * offline puro: todo vive en el dispositivo.
 */

const globalForDb = globalThis as unknown as {
  voleySql?: ReturnType<typeof postgres>;
};

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!globalForDb.voleySql) {
    globalForDb.voleySql = postgres(url, {
      max: 3,
      idle_timeout: 20,
      prepare: false,
    });
  }
  return globalForDb.voleySql;
}

export function getDb() {
  const sql = getSql();
  if (!sql) return null;
  return drizzle(sql, { schema });
}

export type Database = NonNullable<ReturnType<typeof getDb>>;
export { schema };
