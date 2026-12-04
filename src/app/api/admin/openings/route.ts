import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withOwner, jsonError } from "@/lib/api";
import { openingCreateSchema } from "@/lib/validation";
import { blocksOverlap } from "@/lib/openings-shared";
import { salon } from "@/config/salon";
import { toLocalParts } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Aperturas especiales de hoy en adelante, ordenadas por día. */
export const GET = withOwner(async () => {
  const today = toLocalParts(salon.timeZone, new Date()).dateKey;
  const openings = await prisma.specialOpening.findMany({
    where: { dateKey: { gte: today } },
    orderBy: [{ dateKey: "asc" }, { open: "asc" }],
    select: { id: true, dateKey: true, open: true, close: true, note: true },
  });
  return NextResponse.json({ openings });
});

export const POST = withOwner(async (req: NextRequest) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("BAD_JSON", "Cuerpo no válido", 400);
  }
  const parsed = openingCreateSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message ?? "Datos no válidos";
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: first, details: parsed.error.flatten() } },
      { status: 422 },
    );
  }
  const { dateKey, open, close, note } = parsed.data;

  const today = toLocalParts(salon.timeZone, new Date()).dateKey;
  if (dateKey < today) return jsonError("PAST_DATE", "Ese día ya ha pasado", 422);

  // Dos franjas del mismo día no pueden pisarse.
  const sameDay = await prisma.specialOpening.findMany({ where: { dateKey }, select: { open: true, close: true } });
  if (sameDay.some((b) => blocksOverlap(b, { open, close }))) {
    return jsonError("OVERLAP", "Ese día ya tiene una franja que se pisa con esta", 409);
  }
  if (sameDay.length >= 4) return jsonError("TOO_MANY", "Un día admite como máximo 4 franjas", 409);

  const created = await prisma.specialOpening.create({ data: { dateKey, open, close, note } });
  return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
});

export const DELETE = withOwner(async (req: NextRequest) => {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return jsonError("BAD_REQUEST", "Falta id", 400);
  await prisma.specialOpening.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
});
