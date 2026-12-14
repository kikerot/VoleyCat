import { NextResponse } from "next/server";
import { AuthError, createUser } from "@/lib/auth/users";

/**
 * Alta de cuenta. El registro NO inicia sesión: queda pendiente hasta que el
 * superadministrador lo aprueba desde /admin.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
    };

    const user = await createUser({
      username: body.username ?? "",
      email: body.email ?? "",
      password: body.password ?? "",
    });

    return NextResponse.json(
      {
        pending: true,
        user: { id: user.id, username: user.username, email: user.email },
        message:
          "La administración está gestionando el alta. Podrás entrar cuando tu cuenta esté aprobada.",
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[auth/register]", error);
    return NextResponse.json({ error: "No se pudo crear la cuenta." }, { status: 500 });
  }
}
