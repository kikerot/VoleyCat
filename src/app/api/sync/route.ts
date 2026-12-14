import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { syncAll, type SyncPayload } from "@/lib/db/sync";

/**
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

  if (!payload?.deviceId || !Array.isArray(payload.matches)) {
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

export async function GET() {
  return NextResponse.json({ ok: true, configured: isDbConfigured() });
}
