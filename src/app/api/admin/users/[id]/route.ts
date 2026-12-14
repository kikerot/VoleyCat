import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/auth/admin";
import { AuthError, reviewUser } from "@/lib/auth/users";

/** Aprueba o rechaza un alta pendiente. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSuperadmin();
    const { id } = await params;
    const body = (await request.json()) as { action?: string };

    const status =
      body.action === "approve" ? "active" : body.action === "reject" ? "rejected" : null;
    if (!status) {
      return NextResponse.json(
        { error: "Acción no válida." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const user = await reviewUser(id, status, session.userId);
    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[admin/users/:id]", error);
    return NextResponse.json({ error: "No se pudo actualizar el alta." }, { status: 500 });
  }
}
