import { z } from "zod";
import { isValidDateKey } from "@/lib/time";
import { MAX_UNITS_PER_PRODUCT } from "@/config/shop";

// Teléfono: opcional. Si se rellena, permisivo pero acotado (formato
// internacional o nacional).
const phoneSchema = z
  .string()
  .trim()
  .max(20, "Teléfono demasiado largo")
  .regex(/^\+?[0-9\s().-]{6,20}$/, "Formato de teléfono no válido")
  .optional()
  .or(z.literal(""));

const extraSlugsSchema = z.array(z.string().trim().min(1).max(64)).max(10).default([]);

export const bookingCreateSchema = z.object({
  serviceSlug: z.string().trim().min(1).max(64),
  extraSlugs: extraSlugsSchema.optional(),
  stylistSlug: z.string().trim().min(1).max(64),
  date: z
    .string()
    .refine(isValidDateKey, "Fecha no válida (usa AAAA-MM-DD)"),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida"),
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .max(120)
    .email("Email no válido")
    .optional()
    .or(z.literal("")),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar la política de privacidad" }),
  }),
});

export type BookingCreateInput = z.infer<typeof bookingCreateSchema>;

export const bookingManageSchema = z.object({
  action: z.enum(["cancel", "reschedule"]),
  date: z.string().refine(isValidDateKey).optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
});

export const availabilityQuerySchema = z.object({
  service: z.string().trim().min(1).max(64),
  extras: z.string().trim().max(500).optional(),
  stylist: z.string().trim().min(1).max(64).optional(),
  date: z.string().refine(isValidDateKey, "Fecha no válida"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email no válido").max(120),
  password: z.string().min(1, "Introduce la contraseña").max(200),
});

export const blackoutCreateSchema = z
  .object({
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    reason: z.string().trim().min(2).max(120),
    allDay: z.boolean().default(false),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: "El fin debe ser posterior al inicio",
    path: ["endsAt"],
  });

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida (HH:MM)");

export const openingCreateSchema = z
  .object({
    dateKey: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida")
      .refine((v) => {
        const [y, m, d] = v.split("-").map(Number);
        const f = new Date(Date.UTC(y, m - 1, d));
        return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
      }, "Esa fecha no existe"),
    open: hhmm,
    close: hhmm,
    note: z.string().trim().max(120).default(""),
  })
  .refine((v) => v.close > v.open, { message: "La hora de cierre debe ser posterior a la de apertura", path: ["close"] });

export const bookingStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"]),
});

export const vipClientCreateSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(80),
  hairColor: z.string().trim().min(2, "Describe el color").max(120),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color no válido")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const productOrderCreateSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1).max(64),
        quantity: z.number().int().min(1).max(MAX_UNITS_PER_PRODUCT),
      }),
    )
    .min(1, "Elige al menos un producto")
    .max(30)
    .refine(
      (items) => new Set(items.map((i) => i.slug)).size === items.length,
      "Hay productos repetidos",
    ),
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  // Aquí el teléfono sí es obligatorio: es la forma de avisar al cliente.
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s().-]{6,20}$/, "Escribe un teléfono válido"),
  email: z
    .string()
    .trim()
    .max(120)
    .email("Email no válido")
    .optional()
    .or(z.literal("")),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar la política de privacidad" }),
  }),
});

export const productOrderActionSchema = z.object({
  action: z.enum([
    "confirm",
    "order",
    "ready",
    "unready",
    "extend",
    "pickup",
    "cancel",
    "reopen",
  ]),
});

export const adminBookingCreateSchema = z.object({
  serviceSlug: z.string().trim().min(1).max(64),
  extraSlugs: extraSlugsSchema.optional(),
  stylistSlug: z.string().trim().min(1).max(64),
  date: z.string().refine(isValidDateKey),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  // Hora de fin manual (opcional): si se manda, pisa la duración del
  // servicio para esta reserva (solo admin).
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .or(z.literal("")),
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: z.string().trim().email().max(120).optional().or(z.literal("")),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

/**
 * Normaliza el teléfono a solo dígitos (con prefijo) para usarlo como
 * clave de cliente. null si no se ha dado ninguno (no "": así varios
 * clientes sin teléfono no chocan contra la unicidad en la BD).
 */
export function normalizePhone(raw: string | undefined | null): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}
