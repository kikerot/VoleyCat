import { NextResponse } from "next/server";
import { readSession, setSessionCookie } from "@/lib/auth/session";
import { signSession } from "@/lib/auth/jwt";
import { AuthError, findPublicUser, updateUserProfile } from "@/lib/auth/users";

export async function GET() {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const user = await findPublicUser(session.userId);
    if (!user) {
      // Cuenta borrada: la cookie deja de valer.
      return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(
      { user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // Sin base de datos pero con cookie válida: se mantiene la sesión offline.
    return NextResponse.json(
      {
        user: {
          id: session.userId,
          username: session.username,
          email: session.email,
          role: session.role,
          status: "active",
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** Cambiar nombre de usuario y/o contraseña de la cuenta actual. */
export async function PATCH(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json(
      { error: "Inicia sesión para cambiar tus datos." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const user = await updateUserProfile(session.userId, {
      username: body.username,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });

    // El nombre viaja en el JWT: se renueva la cookie con el nuevo valor.
    const token = await signSession({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });
    await setSessionCookie(token, true);

    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[auth/me PATCH]", error);
    return NextResponse.json(
      { error: "No se pudieron guardar los cambios." },
      { status: 500 },
    );
  }
}
