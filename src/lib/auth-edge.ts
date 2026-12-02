import { jwtVerify } from "jose";

/**
 * Verificación de sesión apta para el runtime edge (middleware).
 * No importa `next/headers` ni `server-only`.
 */

export const AUTH_COOKIE_NAME = "ady_admin";
/** Dueña: 8 horas. */
export const SESSION_MAX_AGE_SEC = 8 * 60 * 60;
/** Peluqueros: se quedan dentro hasta que se les da de baja (máximo un año). */
export const STAFF_SESSION_MAX_AGE_SEC = 365 * 24 * 60 * 60;

export type AdminRole = "OWNER" | "STYLIST";

export interface AdminSession {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  /** Solo STYLIST: el peluquero al que pertenece la cuenta. */
  stylistSlug: string | null;
}

export function sessionMaxAge(role: AdminRole): number {
  return role === "STYLIST" ? STAFF_SESSION_MAX_AGE_SEC : SESSION_MAX_AGE_SEC;
}

export function authSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET no configurado o demasiado corto (mín. 32 caracteres).",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function verifySessionToken(
  token: string,
): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, authSecretKey(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub) return null;
    // Las sesiones anteriores a los roles no llevan «role»: eran de la dueña.
    const role: AdminRole = payload.role === "STYLIST" ? "STYLIST" : "OWNER";
    return {
      sub: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role,
      stylistSlug: role === "STYLIST" && typeof payload.stylistSlug === "string" ? payload.stylistSlug : null,
    };
  } catch {
    return null;
  }
}
