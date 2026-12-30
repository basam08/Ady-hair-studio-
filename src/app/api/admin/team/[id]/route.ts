import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, withOwner } from "@/lib/api";
import { ACCESS_TTL_MS, newInviteToken } from "@/lib/team";

export const dynamic = "force-dynamic";

const schema = z.object({ active: z.boolean() });

/** Dar de baja o reactivar a un peluquero. La baja le corta el acceso al instante. */
export const PATCH = withOwner(
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonError("BAD_JSON", "Cuerpo no válido", 400);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Datos no válidos", 422);

    const member = await prisma.admin.findUnique({ where: { id } });
    if (!member) return jsonError("NOT_FOUND", "Cuenta no encontrada", 404);
    // La cuenta del dueño no se puede dar de baja desde aquí.
    if (member.role !== "STYLIST") return jsonError("FORBIDDEN", "No se puede cambiar esta cuenta", 403);

    await prisma.admin.update({ where: { id }, data: { active: parsed.data.active } });
    // Al dar de baja, cualquier enlace que tuviera pendiente deja de servir.
    if (!parsed.data.active) await prisma.adminInvite.deleteMany({ where: { email: member.email, usedAt: null } });
    return NextResponse.json({ ok: true, active: parsed.data.active });
  },
);

/**
 * Enlace para volver a entrar (móvil nuevo, sesión borrada, contraseña olvidada).
 * Cada peluquero tiene como mucho un enlace válido: crear uno anula el anterior.
 * Vale 24 horas y una sola vez. Se devuelve una vez: no se puede volver a ver.
 */
export const POST = withOwner(
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    const member = await prisma.admin.findUnique({ where: { id } });
    if (!member) return jsonError("NOT_FOUND", "Cuenta no encontrada", 404);
    if (member.role !== "STYLIST" || !member.stylistSlug) return jsonError("FORBIDDEN", "No se puede cambiar esta cuenta", 403);
    if (!member.active) return jsonError("INACTIVE", "Esta cuenta está de baja: reactívala primero", 409);

    await prisma.adminInvite.deleteMany({ where: { email: member.email, usedAt: null } });
    const { token, tokenHash } = newInviteToken();
    const expiresAt = new Date(Date.now() + ACCESS_TTL_MS);
    await prisma.adminInvite.create({
      data: { tokenHash, email: member.email, name: member.name, stylistSlug: member.stylistSlug, expiresAt },
    });

    const link = `${req.nextUrl.origin}/admin/invitacion/${token}`;
    return NextResponse.json({ ok: true, link, expiresAt: expiresAt.toISOString() }, { status: 201 });
  },
);

/** Anular una invitación pendiente. */
export const DELETE = withOwner(
  async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    const res = await prisma.adminInvite.deleteMany({ where: { id, usedAt: null } });
    if (res.count === 0) return jsonError("NOT_FOUND", "Invitación no encontrada", 404);
    return NextResponse.json({ ok: true });
  },
);
