import "server-only";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { prisma } from "@/lib/db";
import {
  AUTH_COOKIE_NAME,
  authSecretKey,
  sessionMaxAge,
  verifySessionToken,
  type AdminSession,
} from "@/lib/auth-edge";

export type { AdminSession };
export { AUTH_COOKIE_NAME, verifySessionToken };

export async function createSession(admin: AdminSession): Promise<void> {
  const maxAge = sessionMaxAge(admin.role);
  const token = await new SignJWT({
    email: admin.email,
    name: admin.name,
    role: admin.role,
    stylistSlug: admin.stylistSlug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.sub)
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(authSecretKey());

  const store = await cookies();
  store.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(AUTH_COOKIE_NAME);
}

/**
 * Sesión actual. La firma del token no basta: se comprueba en la base de datos
 * que la cuenta sigue activa y se toman de ahí el rol y el peluquero, para que
 * dar de baja a alguien le corte el acceso al instante.
 */
export async function getSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: session.sub },
    select: { email: true, name: true, role: true, stylistSlug: true, active: true },
  });
  if (!admin || !admin.active) return null;
  const role = admin.role === "STYLIST" ? "STYLIST" : "OWNER";
  // Un peluquero sin peluquero asignado no puede ver nada.
  if (role === "STYLIST" && !admin.stylistSlug) return null;
  return {
    sub: session.sub,
    email: admin.email,
    name: admin.name,
    role,
    stylistSlug: role === "STYLIST" ? admin.stylistSlug : null,
  };
}

export function isOwner(session: AdminSession): boolean {
  return session.role === "OWNER";
}

/** Lanza si no hay sesión — para usar al inicio de rutas y páginas admin. */
export async function requireSession(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}
