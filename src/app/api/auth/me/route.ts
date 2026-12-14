import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { findPublicUser } from "@/lib/auth/users";

export async function GET() {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const user = await findPublicUser(session.userId);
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
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
