import { NextResponse } from "next/server";
import { signSession } from "@/lib/auth/jwt";
import { setSessionCookie } from "@/lib/auth/session";
import { AuthError, authenticate } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
      remember?: boolean;
    };

    const user = await authenticate(body.identifier ?? "", body.password ?? "");
    const token = await signSession({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });
    await setSessionCookie(token, body.remember !== false);

    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[auth/login]", error);
    return NextResponse.json({ error: "No se pudo iniciar sesión." }, { status: 500 });
  }
}
