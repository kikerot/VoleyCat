import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/auth/admin";
import { AuthError } from "@/lib/auth/users";
import { getSql, isDbConfigured } from "@/lib/db/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Recupera (quita el soft delete) de un partido eliminado. */
export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperadmin();
    const { id } = await params;
    if (!UUID.test(id)) {
      return NextResponse.json(
        { error: "Partido no válido." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (!isDbConfigured()) {
      return NextResponse.json(
        { error: "Base de datos no configurada." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const sql = getSql();
    if (!sql) {
      return NextResponse.json(
        { error: "Base de datos no configurada." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const rows = await sql<{ id: string }[]>`
      update matches
      set deleted_at = null, updated_at = now()
      where id = ${id} and deleted_at is not null
      returning id
    `;
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "El partido no existe o ya está recuperado." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: true, id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[admin/matches/:id]", error);
    return NextResponse.json(
      { error: "No se pudo recuperar el partido." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
