import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, withOwner } from "@/lib/api";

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
    // La cuenta de la dueña no se puede dar de baja desde aquí.
    if (member.role !== "STYLIST") return jsonError("FORBIDDEN", "No se puede cambiar esta cuenta", 403);

    await prisma.admin.update({ where: { id }, data: { active: parsed.data.active } });
    return NextResponse.json({ ok: true, active: parsed.data.active });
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
