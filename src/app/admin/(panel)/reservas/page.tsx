import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReservasClient } from "@/components/admin/ReservasClient";

export const dynamic = "force-dynamic";

export default async function ReservasPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const staff = session.role === "STYLIST";
  const [services, allStylists] = await Promise.all([
    prisma.service.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true },
    }),
    prisma.stylist.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true },
    }),
  ]);
  const stylists = staff ? allStylists.filter((s) => s.slug === session.stylistSlug) : allStylists;
  // Sin dinero para el peluquero: ni precios ni exportaciones.
  return <ReservasClient services={services} stylists={stylists} hideMoney={staff} />;
}
