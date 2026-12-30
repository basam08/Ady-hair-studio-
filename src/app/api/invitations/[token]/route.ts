import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ACCESS_LINKS_SINCE, hashInviteToken, passwordProblem } from "@/lib/team";

export const dynamic = "force-dynamic";

const NOT_VALID = { error: { code: "INVITE_INVALID", message: "Esta invitación no es válida o ha caducado." } };

/**
 * Busca el enlace. Hay dos tipos:
 * - Invitación (la persona aún no tiene cuenta): un solo uso y caduca.
 * - Enlace para entrar (ya tiene cuenta): se puede abrir siempre, mientras sea el último que creó el
 *   dueño para esa persona y la cuenta siga activa.
 */
async function findInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(token)) return null;
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash: hashInviteToken(token) } });
  if (!invite) return null;
  const account = await findAccount(invite.email);
  if (account === "blocked") return null;

  if (account && invite.createdAt > account.createdAt && invite.createdAt >= ACCESS_LINKS_SINCE) {
    const latest = await prisma.adminInvite.findFirst({ where: { email: invite.email }, orderBy: { createdAt: "desc" } });
    if (latest?.id === invite.id) return { invite, account, reusable: true as const };
  }

  if (invite.usedAt || invite.expiresAt <= new Date()) return null;
  return { invite, account, reusable: false as const };
}

/** Comprueba la invitación y devuelve a quién va dirigida. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const rl = rateLimit(`invite-get:${clientIp(req.headers)}`, 30, 15 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { code: "RATE_LIMITED", message: "Demasiados intentos." } }, { status: 429 });
  const { token } = await params;
  const found = await findInvite(token);
  if (!found) return NextResponse.json(NOT_VALID, { status: 404 });
  const { invite, account } = found;
  // hasAccount: ya tiene cuenta, así que el enlace sirve para entrar sin elegir contraseña.
  return NextResponse.json({ name: invite.name, email: invite.email, hasAccount: account !== null });
}

/**
 * La cuenta a la que va el enlace. null = todavía no tiene (invitación nueva).
 * "blocked" = es del dueño o está de baja: el enlace no sirve.
 */
async function findAccount(email: string) {
  const existing = await prisma.admin.findUnique({ where: { email } });
  if (!existing) return null;
  if (existing.role !== "STYLIST" || !existing.active) return "blocked" as const;
  return existing;
}

// Para quien ya tiene cuenta la contraseña es opcional: sin ella entra con la de siempre.
const bodySchema = z.object({ password: z.string().max(200).optional() });

/** Acepta la invitación: el peluquero elige su contraseña y entra. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const rl = rateLimit(`invite-post:${clientIp(req.headers)}`, 10, 15 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { code: "RATE_LIMITED", message: "Demasiados intentos. Espera unos minutos." } }, { status: 429 });

  const { token } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: "BAD_JSON", message: "Cuerpo no válido" } }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Escribe una contraseña" } }, { status: 422 });

  const found = await findInvite(token);
  if (!found) return NextResponse.json(NOT_VALID, { status: 404 });
  const { invite, account, reusable } = found;

  const password = parsed.data.password ?? "";
  // Cuenta nueva: la contraseña es obligatoria. Cuenta que ya existe: solo si quiere cambiarla.
  if (!account && !password) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Escribe una contraseña" } }, { status: 422 });
  }
  if (password) {
    const problem = passwordProblem(password, invite.email);
    if (problem) return NextResponse.json({ error: { code: "WEAK_PASSWORD", message: problem } }, { status: 422 });
  }

  if (reusable) {
    // Enlace para entrar: no se gasta; solo se apunta cuándo se usó por última vez.
    await prisma.adminInvite.update({ where: { id: invite.id }, data: { usedAt: new Date() } });
  } else {
    // Invitación: se marca como usada ANTES de tocar la cuenta y solo si seguía libre: dos clics a la vez no la gastan dos veces.
    const used = await prisma.adminInvite.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count === 0) return NextResponse.json(NOT_VALID, { status: 404 });
  }

  const passwordHash = password ? await bcrypt.hash(password, 12) : null;
  const admin = account
    ? passwordHash
      ? await prisma.admin.update({ where: { id: account.id }, data: { passwordHash } })
      : account
    : await prisma.admin.create({
        data: { email: invite.email, name: invite.name, passwordHash: passwordHash!, role: "STYLIST", stylistSlug: invite.stylistSlug, active: true },
      });

  if (!admin.stylistSlug) return NextResponse.json(NOT_VALID, { status: 404 });

  await createSession({ sub: admin.id, email: admin.email, name: admin.name, role: "STYLIST", stylistSlug: admin.stylistSlug });
  return NextResponse.json({ ok: true });
}
