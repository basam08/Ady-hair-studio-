import "server-only";
import { redirect } from "next/navigation";
import { getSession, type AdminSession } from "@/lib/auth";

/**
 * Para las páginas del panel que solo debe ver el dueño (dinero, clientes,
 * pedidos, VIP, equipo…). Un peluquero vuelve a su calendario. Es una segunda
 * barrera: el middleware ya lo bloquea antes.
 */
export async function requireOwnerPage(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "OWNER") redirect("/admin/calendario");
  return session;
}
