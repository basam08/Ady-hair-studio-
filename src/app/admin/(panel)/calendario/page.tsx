import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CalendarioClient } from "@/components/admin/CalendarioClient";
import { loadSpecialOpenings } from "@/lib/openings";

export const dynamic = "force-dynamic";

export default async function CalendarioPage() {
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
  // Un peluquero solo ve su columna.
  // El color de cada peluquero es el mismo para todos, también cuando solo se ve una columna.
  const withColor = allStylists.map((s, colorIndex) => ({ ...s, colorIndex }));
  const stylists = staff ? withColor.filter((s) => s.slug === session.stylistSlug) : withColor;
  return <CalendarioClient services={services} stylists={stylists} specialOpenings={await loadSpecialOpenings()} />;
}
