import { NextResponse } from "next/server";
import { signSession } from "@/lib/auth/jwt";
import { setSessionCookie } from "@/lib/auth/session";
import { AuthError, createUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
      remember?: boolean;
    };

    const user = await createUser({
      username: body.username ?? "",
      email: body.email ?? "",
      password: body.password ?? "",
    });

    const token = await signSession({
      userId: user.id,
      username: user.username,
      email: user.email,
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
    console.error("[auth/register]", error);
    return NextResponse.json({ error: "No se pudo crear la cuenta." }, { status: 500 });
  }
}
