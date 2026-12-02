import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/auth-edge";

const CSP = [
  "default-src 'self'",
  // El único script inline del sitio es el JSON-LD de layout.tsx, generado
  // en el servidor a partir de la config del negocio (no hay entrada de
  // usuario en el camino) — 'unsafe-inline' aquí no abre una vía de XSS real.
  // Next.js necesita 'unsafe-inline' además para estilos y, en dev, eval para HMR.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://maps.googleapis.com https://*.gstatic.com",
  "frame-src https://www.google.com https://maps.google.com",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join("; ");

function withSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("Content-Security-Policy", CSP);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  );
  if (process.env.NODE_ENV === "production") {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }
  return res;
}

// Lo único que ve un peluquero: su calendario, su lista de reservas y las citas
// de la API (que además se filtran por peluquero en cada ruta).
const STAFF_PAGES = ["/admin/calendario", "/admin/reservas"];
const STAFF_API = ["/api/admin/bookings"];
const startsWithPath = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(base + "/");

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminArea =
    pathname.startsWith("/admin") &&
    pathname !== "/admin/login" &&
    !startsWithPath(pathname, "/admin/invitacion");
  const isAdminApi =
    pathname.startsWith("/api/admin");

  if (isAdminArea || isAdminApi) {
    const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;
    if (!session) {
      if (isAdminApi) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: { code: "UNAUTHORIZED", message: "Inicia sesión" } },
            { status: 401 },
          ),
        );
      }
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("next", pathname);
      return withSecurityHeaders(NextResponse.redirect(url));
    }
    // Primera barrera para los peluqueros; cada ruta y página vuelve a comprobarlo.
    if (session.role === "STYLIST") {
      if (isAdminApi && !STAFF_API.some((b) => startsWithPath(pathname, b))) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: { code: "FORBIDDEN", message: "No tienes permiso para esto" } },
            { status: 403 },
          ),
        );
      }
      if (isAdminArea && !STAFF_PAGES.some((b) => startsWithPath(pathname, b))) {
        const url = req.nextUrl.clone();
        url.pathname = "/admin/calendario";
        url.search = "";
        return withSecurityHeaders(NextResponse.redirect(url));
      }
    }
  }

  return withSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
