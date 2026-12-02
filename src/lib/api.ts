import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

/**
 * Envuelve un handler admin: exige sesión y captura errores comunes.
 * Con `ownerOnly`, además exige ser el dueño (los peluqueros reciben 403).
 */
export function withAdmin<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>,
  opts: { ownerOnly?: boolean } = {},
) {
  return async (...args: T): Promise<Response> => {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Inicia sesión" } },
        { status: 401 },
      );
    }
    if (opts.ownerOnly && session.role !== "OWNER") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "No tienes permiso para esto" } },
        { status: 403 },
      );
    }
    try {
      return await handler(...args);
    } catch (err) {
      console.error("[api:admin] error:", err);
      return NextResponse.json(
        { error: { code: "INTERNAL", message: "Error interno" } },
        { status: 500 },
      );
    }
  };
}

/** Rutas solo para el dueño: dinero, clientes, pedidos, VIP, estadísticas, equipo… */
export function withOwner<T extends unknown[]>(handler: (...args: T) => Promise<Response>) {
  return withAdmin(handler, { ownerOnly: true });
}

export function jsonError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}
