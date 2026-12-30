import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Un enlace de invitación vale 7 días y se usa una sola vez. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * El enlace para entrar (móvil nuevo, sesión borrada) se puede abrir siempre, las veces que haga falta.
 * Deja de servir cuando el dueño crea otro para esa persona o la da de baja.
 */
export const ACCESS_TTL_MS = 10 * 365 * 24 * 60 * 60 * 1000;

/** Los enlaces para entrar existen desde este día; los anteriores eran invitaciones de un solo uso. */
export const ACCESS_LINKS_SINCE = new Date("2026-12-30T00:00:00Z");

/** El enlace lleva 32 bytes aleatorios; en la base de datos solo se guarda su hash. */
export function newInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Reglas de contraseña para quien acepta una invitación. */
export function passwordProblem(password: string, email: string): string | null {
  if (password.length < 10) return "La contraseña debe tener al menos 10 caracteres.";
  if (password.length > 100) return "La contraseña es demasiado larga.";
  // Lo único que se prohíbe: usar como contraseña el propio correo o su parte de usuario.
  const usuario = email.split("@")[0].toLowerCase();
  const p = password.toLowerCase();
  if (p === email.toLowerCase() || p === usuario) {
    return "La contraseña no puede ser tu usuario.";
  }
  if (/^(.)\1+$/.test(password)) return "Elige una contraseña menos obvia.";
  return null;
}
