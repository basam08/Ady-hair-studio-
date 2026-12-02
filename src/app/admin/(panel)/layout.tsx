import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-oat">
      <AdminNav name={session.name || session.email} role={session.role} />
      <main className="mx-auto max-w-6xl px-3 py-6 sm:px-5 sm:py-8">{children}</main>
    </div>
  );
}
