import { prisma } from "@/lib/db";
import { requireOwnerPage } from "@/lib/page-guards";
import { salon } from "@/config/salon";
import { EquipoClient } from "@/components/admin/EquipoClient";

export const dynamic = "force-dynamic";

// El peluquero de la dueña no necesita invitación: ya entra con la cuenta principal.
const OWNER_STYLIST_SLUG = "ady";

export default async function EquipoPage() {
  await requireOwnerPage();
  const [members, invites] = await Promise.all([
    prisma.admin.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, role: true, stylistSlug: true, active: true },
    }),
    prisma.adminInvite.findMany({
      where: { usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, stylistSlug: true, expiresAt: true },
    }),
  ]);
  const stylists = salon.stylists.filter((s) => s.slug !== OWNER_STYLIST_SLUG).map((s) => ({ slug: s.slug, name: s.name }));
  return (
    <EquipoClient
      initialMembers={members}
      initialInvites={invites.map((i) => ({ ...i, expiresAt: i.expiresAt.toISOString() }))}
      stylists={stylists}
    />
  );
}
