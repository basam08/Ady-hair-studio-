import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, withOwner } from "@/lib/api";
import { salon } from "@/config/salon";
import { INVITE_TTL_MS, newInviteToken } from "@/lib/team";

export const dynamic = "force-dynamic";

/** Equipo: cuentas del panel e invitaciones pendientes. Solo la dueña. */
export const GET = withOwner(async () => {
  const [members, invites] = await Promise.all([
    prisma.admin.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, role: true, stylistSlug: true, active: true, createdAt: true },
    }),
    prisma.adminInvite.findMany({
      where: { usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, stylistSlug: true, expiresAt: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({ members, invites });
});

const inviteSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(60),
  email: z.string().trim().toLowerCase().email("Email no válido").max(120),
  stylistSlug: z.string().trim().min(1).max(64),
});

/** Crea una invitación. Devuelve el enlace UNA vez: no se puede volver a ver. */
export const POST = withOwner(async (req: NextRequest) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("BAD_JSON", "Cuerpo no válido", 400);
  }
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Datos no válidos" } },
      { status: 422 },
    );
  }
  const { name, email, stylistSlug } = parsed.data;

  if (!salon.stylists.some((s) => s.slug === stylistSlug)) {
    return jsonError("STYLIST_NOT_FOUND", "Ese peluquero no existe", 422);
  }

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing && existing.role !== "STYLIST") {
    return jsonError("EMAIL_IN_USE", "Ese correo es de la dueña del salón", 409);
  }
  if (existing && existing.stylistSlug !== stylistSlug) {
    return jsonError("EMAIL_IN_USE", "Esa cuenta ya existe y es de otro peluquero", 409);
  }
  // Un peluquero, una cuenta: si ya hay otra cuenta activa para él, hay que dar de baja esa antes.
  const other = await prisma.admin.findFirst({
    where: { role: "STYLIST", stylistSlug, active: true, ...(existing ? { id: { not: existing.id } } : {}) },
  });
  if (other) return jsonError("STYLIST_HAS_ACCOUNT", "Ese peluquero ya tiene una cuenta activa", 409);

  // Solo una invitación viva por correo.
  await prisma.adminInvite.deleteMany({ where: { email, usedAt: null } });

  const { token, tokenHash } = newInviteToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  await prisma.adminInvite.create({ data: { tokenHash, email, name, stylistSlug, expiresAt } });

  const link = `${req.nextUrl.origin}/admin/invitacion/${token}`;
  return NextResponse.json({ ok: true, link, expiresAt: expiresAt.toISOString() }, { status: 201 });
});
