import "server-only";
import { prisma } from "@/lib/db";
import { salon } from "@/config/salon";
import { loadSpecialOpenings } from "@/lib/openings";
import { blocksForDate, weekdayOfKey, type SpecialOpenings } from "@/lib/openings-shared";
import { parseHhMm, toLocalParts } from "@/lib/time";

function openMinutesForDate(dateKey: string, special: SpecialOpenings): number {
  // Horario semanal y festivos, salvo que ese día tenga una apertura especial.
  const blocks = blocksForDate(dateKey, weekdayOfKey(dateKey), special);
  return blocks.reduce(
    (sum, b) => sum + (parseHhMm(b.close) - parseHhMm(b.open)),
    0,
  );
}

export interface DashboardStats {
  occupancyNext7: number;
  todayCount: number;
  todayRevenueCents: number;
  weekRevenueCents: number;
  newClientsThisMonth: number;
  todayAgenda: {
    id: string;
    time: string;
    serviceName: string;
    client: string;
    phone: string | null;
    stylistName: string;
    status: string;
  }[];
  topServices: { name: string; count: number; revenueCents: number }[];
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday.getTime() + 86_400_000);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const in7 = new Date(now.getTime() + 7 * 86_400_000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [todayBookings, weekBookings, next7Bookings, newClients, byService, activeStylists] =
    await Promise.all([
      prisma.booking.findMany({
        where: {
          deletedAt: null,
          status: { in: ["CONFIRMED", "COMPLETED"] },
          startsAt: { gte: startOfToday, lt: endOfToday },
        },
        include: { client: true, stylist: { select: { name: true } } },
        orderBy: { startsAt: "asc" },
      }),
      prisma.booking.findMany({
        where: {
          deletedAt: null,
          status: { in: ["CONFIRMED", "COMPLETED"] },
          startsAt: { gte: weekAgo, lt: now },
        },
        select: { priceCents: true },
      }),
      prisma.booking.findMany({
        where: { deletedAt: null, status: "CONFIRMED", startsAt: { gte: now, lt: in7 } },
        select: { durationMin: true },
      }),
      prisma.client.count({ where: { deletedAt: null, createdAt: { gte: startOfMonth } } }),
      prisma.booking.groupBy({
        by: ["serviceName"],
        where: { deletedAt: null, startsAt: { gte: startOfMonth } },
        _count: { _all: true },
        _sum: { priceCents: true },
      }),
      prisma.stylist.count({ where: { active: true } }),
    ]);

  const dayKeys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    dayKeys.add(
      toLocalParts(salon.timeZone, new Date(now.getTime() + i * 86_400_000))
        .dateKey,
    );
  }
  const capacity = Math.max(1, activeStylists);
  let openMin = 0;
  const special = await loadSpecialOpenings(now);
  for (const key of dayKeys) openMin += openMinutesForDate(key, special) * capacity;
  const bookedMin = next7Bookings.reduce((s, b) => s + b.durationMin, 0);

  return {
    occupancyNext7: openMin > 0 ? Math.round((bookedMin / openMin) * 100) : 0,
    todayCount: todayBookings.length,
    todayRevenueCents: todayBookings.reduce((s, b) => s + b.priceCents, 0),
    weekRevenueCents: weekBookings.reduce((s, b) => s + b.priceCents, 0),
    newClientsThisMonth: newClients,
    todayAgenda: todayBookings.map((b) => ({
      id: b.id,
      time: b.startsAt.toISOString(),
      serviceName: b.serviceName,
      client: b.client.name,
      phone: b.client.phone,
      stylistName: b.stylist?.name ?? "Sin asignar",
      status: b.status,
    })),
    topServices: byService
      .map((s) => ({
        name: s.serviceName,
        count: s._count._all,
        revenueCents: s._sum.priceCents ?? 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
  };
}
