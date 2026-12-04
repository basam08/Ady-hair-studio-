/**
 * ADY Hair Studio — configuración del negocio.
 *
 * Este es el único archivo que necesitas editar para adaptar el sitio a un
 * negocio real: nombre, contacto, horarios, servicios y galería. Los datos
 * actuales son de ejemplo, coherentes pero ficticios.
 *
 * Los servicios definidos aquí se cargan en la base de datos al ejecutar
 * `npm run db:seed`.
 */

import { zonedWallTimeToUtc, parseHhMm } from "@/lib/time";

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo

export interface OpeningBlock {
  /** Hora de apertura en formato "HH:MM" (24h) */
  open: string;
  /** Hora de cierre en formato "HH:MM" (24h) */
  close: string;
}

export interface ServiceDef {
  slug: string;
  name: string;
  description: string;
  /** Precio en euros (se convierte a céntimos al guardar) */
  price: number;
  /** Duración en minutos — define cuánto ocupa la agenda */
  durationMin: number;
  category:
    | "Mujer · Color"
    | "Mujer · Corte y peinado"
    | "Mujer · Cuidado capilar"
    | "Hombre"
    | "Niños";
  /**
   * Si es false, el servicio no se puede reservar desde la web (p. ej.
   * mechas, que requieren valorar el pelo antes). El cliente debe escribir
   * por WhatsApp y se reserva a mano desde el panel.
   */
  bookableOnline?: boolean;
  /**
   * Servicio "extra": no aparece como opción principal al reservar, se
   * añade opcionalmente encima del servicio elegido (p. ej. Planchar).
   */
  isExtra?: boolean;
  /** Si es true, el precio se muestra como "Desde X €". */
  priceFrom?: boolean;
}

export interface StylistDef {
  slug: string;
  name: string;
  role: string;
  /**
   * Si es false, sus citas no se sincronizan con Google Calendar y no se
   * consulta ningún calendario para sus huecos (tampoco el calendario común
   * de respaldo). Por defecto es true.
   */
  googleCalendar?: boolean;
}

export interface GalleryItem {
  title: string;
  category: string;
  image: string;
}

export const salon = {
  name: "ADY Hair Studio",
  tagline: "Corte, color y barbería de precisión",
  intro:
    "Estudio de peluquería en Madrid. Trabajo técnico, asesoramiento honesto y un resultado pensado para cada persona. Reserva online, atención sin prisas.",
  founded: 2013,

  contact: {
    phone: "+34 917 50 75 60",
    // Número en formato internacional sin signos, para el enlace de WhatsApp.
    whatsapp: "34640747627",
    whatsappDisplay: "+34 640 74 76 27",
    email: "info@adyhairstudio.com",
    address: {
      // TODO: falta el número del portal — la búsqueda inversa del mapa no lo
      // devuelve. Añádelo en cuanto lo tengas a mano.
      street: "Calle Castiello de Jaca",
      city: "Madrid",
      postalCode: "28050",
      region: "Comunidad de Madrid",
      country: "España",
    },
    // Coordenadas para el mapa (Google Maps embed no necesita API key).
    maps: {
      lat: 40.5024679,
      lng: -3.6761276,
      placeQuery: "ADY Hair Studio, Calle Castiello de Jaca, Madrid",
      // Enlace real de Google Maps al local, para el botón "Cómo llegar".
      url: "https://maps.app.goo.gl/UTwiqkwccSCqqEGq6",
    },
    social: {
      instagram: "https://www.instagram.com/ady_hair_studio/",
    },
  },

  /**
   * Peluqueros entre los que puede elegir el cliente al reservar. Cada uno
   * tiene su propia agenda: si uno está ocupado a una hora, no bloquea a
   * los demás.
   */
  stylists: [
    { slug: "ady", name: "Ady", role: "Peluquero" },
    { slug: "mila", name: "Mila", role: "Peluquero" },
    // José solo atiende a mujeres (todos los servicios "Mujer", aún sin decidir
    // cuáles hará) y solo existe en el sistema propio: no usa Google Calendar.
    { slug: "jose", name: "José", role: "Peluquero", googleCalendar: false },
  ] satisfies StylistDef[],

  /**
   * Si tiene una fecha, las reservas online quedan cerradas del todo
   * (bloqueo real, no solo un aviso) hasta que llegue la hora de apertura
   * de ese día. Pensado para pausas puntuales con fecha de vuelta ya
   * conocida. Se reabre solo. `null` = sin pausa con fecha.
   */
  bookingClosedUntilDate: null as string | null,

  /**
   * Cierre total sin fecha de reapertura todavía decidida (obras, viaje
   * largo…). Mientras esté en `true`, las reservas online quedan
   * cerradas pase lo que pase con bookingClosedUntilDate. Hay que
   * volver a poner `false` a mano cuando se sepa cuándo se reabre.
   */
  bookingClosedIndefinitely: false,

  /**
   * Cuánto se tarda como mínimo en pasar de un cliente al siguiente con el
   * mismo peluquero (limpieza, preparación). Se suma a la duración del
   * servicio.
   */
  turnaroundMin: 0,

  /** Con cuánta antelación mínima se puede reservar (horas). */
  minLeadHours: 0,

  /** Con cuánta antelación máxima se puede reservar (días). */
  maxLeadDays: 60,

  /** Zona horaria del negocio (IANA). */
  timeZone: "Europe/Madrid",

  /**
   * Horario semanal. Cada día puede tener varios bloques (p. ej. con pausa
   * para comer). Un array vacío = cerrado ese día.
   */
  hours: {
    1: [], // lunes cerrado
    // Pausa para comer de 14:00 a 15:00 (martes a sábado).
    2: [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }],
    3: [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }],
    4: [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }],
    5: [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }],
    6: [{ open: "10:00", close: "14:00" }, { open: "15:00", close: "20:00" }], // sábado
    0: [], // domingo cerrado
  } as Record<WeekDay, OpeningBlock[]>,

  /** Festivos y días cerrados puntuales (formato "YYYY-MM-DD"). */
  closedDates: [
    "2026-01-01",
    "2026-01-06",
    "2026-04-03",
    "2026-05-01",
    "2026-08-10", // vacaciones
    "2026-08-11",
    "2026-08-12",
    "2026-08-13",
    "2026-08-14",
    "2026-10-09", // 9 d'Octubre
    "2026-12-25",
  ] as readonly string[],

  services: [
    // ── Mujer · Color ──────────────────────────────────────────────
    {
      slug: "tinte-raiz",
      name: "Tinte de raíz",
      description: "Retoque de color en raíz. Incluye lavado y secado.",
      price: 32,
      durationMin: 60,
      category: "Mujer · Color",
      priceFrom: true,
    },
    {
      slug: "color-completo",
      name: "Color completo",
      description: "Coloración de todo el cabello, de raíz a puntas. Incluye lavado y secado.",
      price: 39,
      durationMin: 60,
      category: "Mujer · Color",
      priceFrom: true,
    },
    {
      slug: "color-sin-amoniaco",
      name: "Color sin amoníaco",
      description: "Coloración con tinte sin amoníaco, más suave con el cuero cabelludo.",
      price: 35,
      durationMin: 60,
      category: "Mujer · Color",
      priceFrom: true,
    },
    {
      slug: "mechas-mujer",
      name: "Mechas",
      description:
        "Mechas clásicas con papel o gorro. Requiere valorar el pelo antes: escríbenos por WhatsApp para reservarlo.",
      price: 60,
      durationMin: 120,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "mechas-zonales",
      name: "Mechas zonales",
      description:
        "Mechas solo en la zona delantera o superior. Requiere valorar el pelo antes: escríbenos por WhatsApp para reservarlo.",
      price: 40,
      durationMin: 90,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "reflejos",
      name: "Reflejos",
      description: "Iluminación suave para dar luz y movimiento al color natural.",
      price: 49,
      durationMin: 75,
      category: "Mujer · Color",
      priceFrom: true,
    },
    {
      slug: "contorno-iluminacion",
      name: "Contorno / Iluminación",
      description:
        "Aclarado alrededor de la cara para iluminar el rostro. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 49,
      durationMin: 90,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "balayage",
      name: "Balayage",
      description:
        "Técnica de aclarado a mano alzada para un degradado natural. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 75,
      durationMin: 150,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "decoloracion",
      name: "Decoloración",
      description:
        "Aclarado del cabello para preparar un cambio de color. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 75,
      durationMin: 120,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "babylight",
      name: "Babylight",
      description:
        "Mechas finas y muy naturales, técnica de precisión. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 85,
      durationMin: 150,
      category: "Mujer · Color",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "moldeador",
      name: "Moldeador",
      description: "Permanente u ondulado para dar cuerpo y forma al cabello.",
      price: 49,
      durationMin: 60,
      category: "Mujer · Color",
      priceFrom: true,
    },

    // ── Mujer · Corte y peinado ──────────────────────────────────────
    {
      slug: "corte-mujer",
      name: "Corte mujer",
      description:
        "Lavado, corte personalizado. Asesoramiento de forma según tu tipo de cara y textura.",
      price: 22,
      durationMin: 30,
      category: "Mujer · Corte y peinado",
    },
    {
      slug: "planchar",
      name: "Planchar",
      description: "Extra: alisado con plancha para un acabado liso, añadido a otro servicio.",
      price: 8,
      durationMin: 30,
      category: "Mujer · Corte y peinado",
      isExtra: true,
      priceFrom: true,
    },
    {
      slug: "peinado-mujer-corto",
      name: "Peinado mujer corto",
      description: "Lavado y peinado para cabello corto.",
      price: 18,
      durationMin: 30,
      category: "Mujer · Corte y peinado",
      priceFrom: true,
    },
    {
      slug: "peinado-mujer-medio",
      name: "Peinado mujer medio",
      description: "Lavado y peinado para cabello media melena.",
      price: 21,
      durationMin: 40,
      category: "Mujer · Corte y peinado",
      priceFrom: true,
    },
    {
      slug: "peinado-mujer-largo",
      name: "Peinado mujer largo",
      description: "Lavado y peinado para cabello largo.",
      price: 23,
      durationMin: 45,
      category: "Mujer · Corte y peinado",
      priceFrom: true,
    },
    {
      slug: "cambio-corte",
      name: "Cambio de corte",
      description: "Cambio de forma o largo respecto a tu corte actual, con asesoramiento previo.",
      price: 25,
      durationMin: 45,
      category: "Mujer · Corte y peinado",
    },
    {
      slug: "flequillo",
      name: "Flequillo",
      description: "Corte o repaso de flequillo.",
      price: 8,
      durationMin: 30,
      category: "Mujer · Corte y peinado",
    },
    {
      slug: "semi-recogido",
      name: "Semi recogido",
      description:
        "Peinado semirecogido para un look especial. El precio depende del peinado: escríbenos por WhatsApp para valorarlo.",
      price: 35,
      durationMin: 60,
      category: "Mujer · Corte y peinado",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "recogidos",
      name: "Recogidos",
      description:
        "Recogido completo para boda, comunión o fiesta. El precio depende del peinado: escríbenos por WhatsApp para valorarlo.",
      price: 45,
      durationMin: 75,
      category: "Mujer · Corte y peinado",
      bookableOnline: false,
      priceFrom: true,
    },

    // ── Mujer · Cuidado capilar ──────────────────────────────────────
    {
      slug: "hidratacion-express-largo",
      name: "Hidratación express (largo/medio)",
      description: "Mascarilla exprés con masaje de cuero cabelludo para pelo largo o medio.",
      price: 15,
      durationMin: 30,
      category: "Mujer · Cuidado capilar",
      priceFrom: true,
    },
    {
      slug: "hidratacion-express-corto",
      name: "Hidratación express (pelo corto)",
      description: "Mascarilla exprés con masaje de cuero cabelludo para pelo corto.",
      price: 12,
      durationMin: 30,
      category: "Mujer · Cuidado capilar",
      priceFrom: true,
    },
    {
      slug: "hidratacion-profunda-corto",
      name: "Hidratación profunda (pelo corto)",
      description: "Tratamiento intensivo de hidratación para pelo corto. Brillo y suavidad real.",
      price: 25,
      durationMin: 45,
      category: "Mujer · Cuidado capilar",
      priceFrom: true,
    },
    {
      slug: "hidratacion-profunda-largo",
      name: "Hidratación profunda (largo/medio)",
      description: "Tratamiento intensivo de hidratación para pelo largo o medio. Brillo y suavidad real.",
      price: 28,
      durationMin: 45,
      category: "Mujer · Cuidado capilar",
      priceFrom: true,
    },
    {
      slug: "anticrespado",
      name: "Anticrespado",
      description:
        "Tratamiento para controlar el encrespamiento. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 75,
      durationMin: 120,
      category: "Mujer · Cuidado capilar",
      bookableOnline: false,
      priceFrom: true,
    },
    {
      slug: "alisado-keratina",
      name: "Alisado de keratina",
      description:
        "Alisado progresivo con keratina. El precio depende del largo y densidad: escríbenos por WhatsApp para valorarlo.",
      price: 100,
      durationMin: 150,
      category: "Mujer · Cuidado capilar",
      bookableOnline: false,
      priceFrom: true,
    },

    // ── Hombre ─────────────────────────────────────────────────────
    {
      slug: "corte-hombre",
      name: "Corte hombre",
      description: "Corte a tijera, perfilado y acabado. Lavado incluido.",
      price: 17,
      durationMin: 30,
      category: "Hombre",
    },
    {
      slug: "corte-maquina",
      name: "Corte todo máquina",
      description: "Corte completo a máquina, perfilado incluido.",
      price: 15,
      durationMin: 30,
      category: "Hombre",
    },
    {
      slug: "arreglo-barba",
      name: "Arreglo de barba",
      description: "Perfilado con navaja, toalla caliente y aceite. Se puede combinar con corte.",
      price: 10,
      durationMin: 30,
      category: "Hombre",
      priceFrom: true,
    },
    {
      slug: "color-hombre",
      name: "Color",
      description: "Coloración para cabello corto masculino. Incluye lavado y secado.",
      price: 20,
      durationMin: 60,
      category: "Hombre",
      priceFrom: true,
    },
    {
      slug: "mechas-hombre",
      name: "Mechas",
      description:
        "Mechas para cabello masculino. Requiere valorar el pelo antes: escríbenos por WhatsApp para reservarlo.",
      price: 35,
      durationMin: 90,
      category: "Hombre",
      bookableOnline: false,
      priceFrom: true,
    },

    // ── Niños / Niñas ──────────────────────────────────────────────
    {
      slug: "corte-nina",
      name: "Corte niña",
      description: "Para peques de hasta 12 años. Con paciencia y sin prisas.",
      price: 15,
      durationMin: 30,
      category: "Niños",
    },
    {
      slug: "corte-nino",
      name: "Corte niño",
      description: "Para peques de hasta 12 años. Con paciencia y sin prisas.",
      price: 12,
      durationMin: 30,
      category: "Niños",
    },
    {
      slug: "lavar-peinar-ninas",
      name: "Lavar o peinar niñas",
      description: "Lavado y peinado para niñas, sin corte.",
      price: 15,
      durationMin: 30,
      category: "Niños",
      priceFrom: true,
    },
  ] satisfies ServiceDef[],

  // Fotos reales de trabajos del estudio.
  gallery: [
    {
      title: "Peinado con movimiento",
      category: "Peinado",
      image: "/gallery/peinado-flores.jpg",
    },
    {
      title: "Baby light rubio ceniza",
      category: "Color",
      image: "/gallery/rubio-ceniza.jpg",
    },
    {
      title: "Peinado con ondas",
      category: "Peinado",
      image: "/gallery/ondas-caramelo.jpg",
    },
    {
      title: "Rizos dorados",
      category: "Color",
      image: "/gallery/rizos-dorados.jpg",
    },
    {
      title: "Cobrizos",
      category: "Color",
      image: "/gallery/pelirrojo-flequillo.jpg",
    },
    {
      title: "Peinado niña comunión",
      category: "Niños",
      image: "/gallery/nina-flores.jpg",
    },
    {
      title: "Low fade",
      category: "Barbería",
      image: "/gallery/corte-maquina.jpg",
    },
    {
      title: "Taper fade",
      category: "Barbería",
      image: "/gallery/fade-afro.jpg",
    },
    {
      title: "Alisado de queratina",
      category: "Cuidado",
      image: "/gallery/lisa-caoba.jpg",
    },
    {
      title: "Recogido con rizos",
      category: "Peinado",
      image: "/gallery/recogido-novia.jpg",
    },
    {
      title: "Rubios",
      category: "Color",
      image: "/gallery/rubio-dorado-liso.jpg",
    },
    {
      title: "Balayage miel",
      category: "Color",
      image: "/gallery/balayage-miel.jpg",
    },
    {
      title: "Balayage dorado",
      category: "Color",
      image: "/gallery/balayage-dorado.jpg",
    },
    {
      title: "Melena lisa cobriza",
      category: "Corte",
      image: "/gallery/lisa-cobriza.jpg",
    },
    {
      title: "Corte bob rubio",
      category: "Corte",
      image: "/gallery/bob-rubio.jpg",
    },
    {
      title: "Corte niño",
      category: "Niños",
      image: "/gallery/nino-corte.jpg",
    },
    {
      title: "Nuestra fachada",
      category: "Estudio",
      image: "/gallery/estudio-fachada.jpg",
    },
    {
      title: "Dentro del estudio",
      category: "Estudio",
      image: "/gallery/estudio-interior.jpg",
    },
  ] satisfies GalleryItem[],

  // Reseñas reales de clientes (Google). Solo texto, sin foto.
  testimonials: [
    {
      quote:
        "Hoy fui a darme unas mechas por primera vez y me ha encantado. El chico súper majo, te asesora muy bien y enseguida sabe lo que quieres.",
      author: "Rosa",
    },
    {
      quote:
        "Me encanta. Siempre quedo muy guapa. Muy buen trato, buen corte profesional y buen precio. Siempre dan consejos de lo que va mejor y cómo cuidar el cabello en casa.",
      author: "Kelly Núñez Tozzi",
    },
    {
      quote:
        "Buen trato, saben escuchar y recomendar, saben hacer diferentes peinados, tanto clásico como modernos. Buenos precios y sitio muy acogedor, como si estuviera en casa.",
      author: "David AC",
    },
  ],
} as const;

export type SalonConfig = typeof salon;

/**
 * Instante (hora local del negocio) en el que se reabren las reservas:
 * la hora de apertura del primer bloque de ese día. null si no hay
 * ninguna pausa configurada o si ese día está cerrado.
 */
export function bookingReopensAt(): Date | null {
  if (!salon.bookingClosedUntilDate) return null;
  const [year, month, day] = salon.bookingClosedUntilDate.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() as WeekDay;
  const firstBlock = (salon.hours[weekday] ?? [])[0];
  if (!firstBlock) return null;
  const [hour, minute] = firstBlock.open.split(":").map(Number);
  return zonedWallTimeToUtc(salon.timeZone, year, month, day, hour, minute);
}

/** True si las reservas online están cerradas ahora mismo. */
export function isBookingPaused(now: Date = new Date()): boolean {
  if (salon.bookingClosedIndefinitely) return true;
  const reopensAt = bookingReopensAt();
  return reopensAt !== null && now.getTime() < reopensAt.getTime();
}

/**
 * True si una cita (fecha + hora de inicio + hora de fin, en minutos
 * desde medianoche) cabe entera dentro de un bloque de apertura de ese
 * día y no coincide con un festivo. Se usa tanto para reservas desde
 * la web como desde el panel admin: fuera de horario no se puede
 * atender a nadie, sea quien sea quien reserve.
 */
export function isWithinOpeningHours(
  dateKeyStr: string,
  startMin: number,
  endMin: number,
  // El panel admin puede saltarse las pausas entre bloques (p. ej. la
  // hora de comer) sin salirse de la franja del día; la web pública no.
  // `special`: franjas de una apertura especial de ese día (si hay, mandan sobre el horario semanal y los festivos).
  opts: { allowBreaks?: boolean; special?: OpeningBlock[] } = {},
): boolean {
  const hasSpecial = (opts.special?.length ?? 0) > 0;
  if (!hasSpecial && salon.closedDates.includes(dateKeyStr)) return false;
  const [year, month, day] = dateKeyStr.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() as WeekDay;
  const blocks = hasSpecial ? (opts.special as OpeningBlock[]) : (salon.hours[weekday] ?? []);
  if (blocks.length === 0) return false;
  if (opts.allowBreaks) {
    const dayOpen = Math.min(...blocks.map((b) => parseHhMm(b.open)));
    const dayClose = Math.max(...blocks.map((b) => parseHhMm(b.close)));
    return startMin >= dayOpen && endMin <= dayClose;
  }
  return blocks.some((b) => startMin >= parseHhMm(b.open) && endMin <= parseHhMm(b.close));
}

/** Servicios de mujer que Ady sí hace (tinte sencillo, no mechas ni técnicas). */
const ADY_MUJER_SLUGS = ["tinte-raiz", "color-completo", "color-sin-amoniaco"];

/**
 * Qué peluquero hace qué. Reglas del salón:
 *  - Ady: todo "Hombre" + el tinte sencillo de mujer (no mechas/balayage/
 *    técnicas). No hace cortes ni peinados de mujer.
 *  - Mila: todo "Mujer" (corte, color, cuidado, mechas, extras).
 *  - José: solo atiende a mujeres. Todos los servicios "Mujer" mientras no se
 *    decida cuáles hará; ninguno de hombre ni de niños.
 *  - "Niños" lo hacen Ady y Mila.
 */
export function canStylistPerform(
  stylistSlug: string,
  service: { slug: string; category: string },
): boolean {
  if (stylistSlug === "jose") return service.category.startsWith("Mujer");
  if (service.category === "Niños") return true;
  if (stylistSlug === "ady") {
    return service.category === "Hombre" || ADY_MUJER_SLUGS.includes(service.slug);
  }
  if (stylistSlug === "mila") {
    return service.category.startsWith("Mujer");
  }
  return true;
}

export function formatPrice(euros: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: euros % 1 === 0 ? 0 : 2,
  }).format(euros);
}

export function formatPriceCents(cents: number): string {
  return formatPrice(cents / 100);
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export function weekdayLabel(day: WeekDay): string {
  return WEEKDAY_LABELS[day];
}

/** Resumen de horario agrupado para mostrar en la web. */
export function hoursSummary(): { label: string; value: string }[] {
  const order: WeekDay[] = [1, 2, 3, 4, 5, 6, 0];
  return order.map((day) => {
    const blocks = salon.hours[day];
    const value =
      blocks.length === 0
        ? "Cerrado"
        : blocks.map((b) => `${b.open}–${b.close}`).join(" · ");
    return { label: weekdayLabel(day), value };
  });
}

const SCHEMA_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Horario en formato schema.org OpeningHoursSpecification, para el SEO local. */
export function openingHoursSpecification(): {
  "@type": "OpeningHoursSpecification";
  dayOfWeek: string;
  opens: string;
  closes: string;
}[] {
  const spec: {
    "@type": "OpeningHoursSpecification";
    dayOfWeek: string;
    opens: string;
    closes: string;
  }[] = [];
  const days: WeekDay[] = [0, 1, 2, 3, 4, 5, 6];
  for (const day of days) {
    for (const block of salon.hours[day]) {
      spec.push({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: SCHEMA_WEEKDAYS[day],
        opens: block.open,
        closes: block.close,
      });
    }
  }
  return spec;
}
