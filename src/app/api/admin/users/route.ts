import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/auth/admin";
import { AuthError, listUsers } from "@/lib/auth/users";

export async function GET() {
  try {
    await requireSuperadmin();
    const users = await listUsers();
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[admin/users]", error);
    return NextResponse.json({ error: "No se pudo cargar la lista de altas." }, { status: 500 });
  }
}
