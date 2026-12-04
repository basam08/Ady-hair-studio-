import type { OpeningBlock, WeekDay } from "@/config/salon";
import { salon } from "@/config/salon";

/** Aperturas especiales por día ("YYYY-MM-DD" → franjas). Sirve en servidor y en navegador. */
export type SpecialOpenings = Record<string, OpeningBlock[]>;

/** Franjas de ese día: si tiene apertura especial manda esa; si no, el horario semanal. */
export function blocksForDate(dateKey: string, weekday: WeekDay, special?: SpecialOpenings): OpeningBlock[] {
  const extra = special?.[dateKey];
  if (extra && extra.length > 0) return extra;
  if (salon.closedDates.includes(dateKey)) return [];
  return salon.hours[weekday] ?? [];
}

/** True si el salón atiende ese día (horario normal o apertura especial). */
export function isOpenOnDate(dateKey: string, weekday: WeekDay, special?: SpecialOpenings): boolean {
  return blocksForDate(dateKey, weekday, special).length > 0;
}

/** El día de la semana de «YYYY-MM-DD», sin depender de la zona horaria del equipo. */
export function weekdayOfKey(dateKey: string): WeekDay {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as WeekDay;
}

type Fila = { dateKey: string; open: string; close: string };

/** Agrupa filas de la base de datos por día, con las franjas ordenadas. */
export function groupOpenings(rows: Fila[]): SpecialOpenings {
  const out: SpecialOpenings = {};
  for (const r of rows) (out[r.dateKey] ??= []).push({ open: r.open, close: r.close });
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.open.localeCompare(b.open));
  return out;
}

/** True si dos franjas del mismo día se pisan. */
export function blocksOverlap(a: OpeningBlock, b: OpeningBlock): boolean {
  return a.open < b.close && b.open < a.close;
}
