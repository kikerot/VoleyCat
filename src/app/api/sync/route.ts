import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { loadUserData, syncAll, type SyncPayload } from "@/lib/db/sync";

/**
 * Postgres (Supabase) es la fuente de verdad de las cuentas: el dispositivo
 * envía aquí cada cambio y lee de aquí todo al iniciar sesión.
 *
 * Sincroniza el almacén del dispositivo con Postgres.
 * Idempotente y siempre bajo la sesión del usuario autenticado.
 */
export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { ok: false, reason: "no-database", message: "DATABASE_URL no configurada." },
      { status: 503 },
    );
  }

  const session = await readSession();
  if (!session) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, reason: "no-database" }, { status: 503 });
  }

  let payload: SyncPayload;
  try {
    payload = (await request.json()) as SyncPayload;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid-json" }, { status: 400 });
  }

  if (
    !payload?.deviceId ||
    !Array.isArray(payload.teams) ||
    !Array.isArray(payload.players) ||
    !Array.isArray(payload.opponents) ||
    !Array.isArray(payload.matches)
  ) {
    return NextResponse.json({ ok: false, reason: "invalid-payload" }, { status: 400 });
  }

  try {
    const result = await syncAll(db, payload, session.userId);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("[sync] error", error);
    return NextResponse.json(
      { ok: false, reason: "db-error", message: error instanceof Error ? error.message : "error" },
      { status: 500 },
    );
  }
}

/**
 * Devuelve todos los datos de la cuenta. Sin sesión solo informa de si hay
 * base de datos configurada (la pista pública no usa el servidor).
 */
export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const session = await readSession();
  if (!session) {
    return NextResponse.json({ ok: true, configured: true });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, configured: false, reason: "no-database" }, { status: 503 });
  }

  try {
    const data = await loadUserData(db, session.userId);
    return NextResponse.json(
      { ok: true, configured: true, data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[sync] load error", error);
    return NextResponse.json(
      { ok: false, configured: true, reason: "db-error" },
      { status: 500 },
    );
  }
}
