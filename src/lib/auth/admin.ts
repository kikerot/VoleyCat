import { readSession } from "./session";
import { AuthError, isSuperadmin } from "./users";

/**
 * Guarda de las rutas de administración. Comprueba la cookie y, además, que
 * la cuenta siga siendo superadministradora activa en la base de datos.
 */
export async function requireSuperadmin() {
  const session = await readSession();
  if (!session) {
    throw new AuthError("Inicia sesión para administrar las altas.", 401);
  }
  if (!(await isSuperadmin(session.userId))) {
    throw new AuthError("Solo el superadministrador puede gestionar las altas.", 403);
  }
  return session;
}
