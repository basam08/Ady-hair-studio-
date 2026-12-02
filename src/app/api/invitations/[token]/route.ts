import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashInviteToken, passwordProblem } from "@/lib/team";

export const dynamic = "force-dynamic";

const NOT_VALID = { error: { code: "INVITE_INVALID", message: "Esta invitación no es válida o ha caducado." } };

async function findInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(token)) return null;
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash: hashInviteToken(token) } });
  if (!invite || invite.usedAt || invite.expiresAt <= new Date()) return null;
  return invite;
}

/** Comprueba la invitación y devuelve a quién va dirigida. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const rl = rateLimit(`invite-get:${clientIp(req.headers)}`, 30, 15 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: { code: "RATE_LIMITED", message: "Demasiados intentos." } }, { status: 429 });
  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite) return NextResponse.json(NOT_VALID, { status: 404 });
  return NextResponse.json({ name: invite.name, email: invite.email });
}

const bodySchema = z.object({ password: z.string().min(1).max(200) });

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

  const invite = await findInvite(token);
  if (!invite) return NextResponse.json(NOT_VALID, { status: 404 });

  const problem = passwordProblem(parsed.data.password, invite.email);
  if (problem) return NextResponse.json({ error: { code: "WEAK_PASSWORD", message: problem } }, { status: 422 });

  // Se marca como usada ANTES de crear la cuenta y solo si seguía libre: dos clics a la vez no la gastan dos veces.
  const used = await prisma.adminInvite.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count === 0) return NextResponse.json(NOT_VALID, { status: 404 });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const existing = await prisma.admin.findUnique({ where: { email: invite.email } });
  if (existing && existing.role !== "STYLIST") return NextResponse.json(NOT_VALID, { status: 404 });

  // Si la cuenta ya existía (invitación para restablecer la contraseña o reactivar), se actualiza.
  const admin = existing
    ? await prisma.admin.update({
        where: { id: existing.id },
        data: { passwordHash, name: invite.name, stylistSlug: invite.stylistSlug, active: true },
      })
    : await prisma.admin.create({
        data: { email: invite.email, name: invite.name, passwordHash, role: "STYLIST", stylistSlug: invite.stylistSlug, active: true },
      });

  await createSession({ sub: admin.id, email: admin.email, name: admin.name, role: "STYLIST", stylistSlug: invite.stylistSlug });
  return NextResponse.json({ ok: true });
}
