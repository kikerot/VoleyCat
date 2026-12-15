import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/auth/admin";
import { AuthError } from "@/lib/auth/users";
import { getSql, isDbConfigured } from "@/lib/db/client";

export interface DeletedMatchRow {
  id: string;
  scheduledAt: string;
  status: string;
  deletedAt: string;
  ourSets: number;
  theirSets: number;
  teamName: string | null;
  opponentName: string | null;
  username: string | null;
  email: string | null;
}

/** Lista los partidos con soft delete para que el superadmin pueda recuperarlos. */
export async function GET() {
  try {
    await requireSuperadmin();
    if (!isDbConfigured()) {
      return NextResponse.json(
        { matches: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const sql = getSql();
    if (!sql) {
      return NextResponse.json(
        { matches: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const rows = await sql<DeletedMatchRow[]>`
      select
        m.id,
        m.scheduled_at as "scheduledAt",
        m.status,
        m.deleted_at as "deletedAt",
        m.our_sets as "ourSets",
        m.their_sets as "theirSets",
        t.name as "teamName",
        o.name as "opponentName",
        u.username,
        u.email
      from matches m
      left join teams t on t.id = m.team_id
      left join opponents o on o.id = m.opponent_id
      left join users u on u.id = m.user_id
      where m.deleted_at is not null
      order by m.deleted_at desc
      limit 100
    `;
    return NextResponse.json(
      { matches: rows },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[admin/matches]", error);
    return NextResponse.json(
      { error: "No se pudo cargar los partidos eliminados." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
