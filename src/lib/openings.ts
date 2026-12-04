import "server-only";
import type { OpeningBlock } from "@/config/salon";
import { prisma } from "@/lib/db";
import { groupOpenings, type SpecialOpenings } from "@/lib/openings-shared";
import { toLocalParts } from "@/lib/time";
import { salon } from "@/config/salon";

/** Franjas de apertura especial de un día concreto (vacío si no hay). */
export async function specialBlocksForDate(dateKey: string): Promise<OpeningBlock[]> {
  const rows = await prisma.specialOpening.findMany({ where: { dateKey }, select: { dateKey: true, open: true, close: true } });
  return groupOpenings(rows)[dateKey] ?? [];
}

/** Todas las aperturas especiales desde ayer en adelante (para pintar calendarios). */
export async function loadSpecialOpenings(now: Date = new Date()): Promise<SpecialOpenings> {
  const desde = toLocalParts(salon.timeZone, new Date(now.getTime() - 86_400_000)).dateKey;
  const rows = await prisma.specialOpening.findMany({
    where: { dateKey: { gte: desde } },
    orderBy: [{ dateKey: "asc" }, { open: "asc" }],
    select: { dateKey: true, open: true, close: true },
  });
  return groupOpenings(rows);
}

/** Días (YYYY-MM-DD) que tienen alguna apertura especial. */
export async function specialOpeningKeys(): Promise<string[]> {
  const rows = await prisma.specialOpening.findMany({ distinct: ["dateKey"], select: { dateKey: true } });
  return rows.map((r) => r.dateKey);
}
