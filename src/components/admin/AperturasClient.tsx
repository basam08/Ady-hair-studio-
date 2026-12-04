"use client";

import { useEffect, useState } from "react";
import { salon, type WeekDay } from "@/config/salon";
import { isOpenOnDate, weekdayOfKey } from "@/lib/openings-shared";

interface Opening {
  id: string;
  dateKey: string;
  open: string;
  close: string;
  note: string;
}

type Preset = "morning" | "afternoon" | "full" | "custom";

const PRESETS: Record<Exclude<Preset, "custom">, { label: string; blocks: { open: string; close: string }[] }> = {
  morning: { label: "Solo mañana (10:00–14:00)", blocks: [{ open: "10:00", close: "14:00" }] },
  afternoon: { label: "Solo tarde (15:00–20:00)", blocks: [{ open: "15:00", close: "20:00" }] },
  full: {
    label: "Día completo con pausa (10:00–14:00 y 15:00–20:00)",
    blocks: [
      { open: "10:00", close: "14:00" },
      { open: "15:00", close: "20:00" },
    ],
  },
};

function dayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** Abrir un día que normalmente está cerrado (un domingo, un lunes, un festivo), con las horas que quiera Ady. */
export function AperturasClient() {
  const [items, setItems] = useState<Opening[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState("");
  const [preset, setPreset] = useState<Preset>("morning");
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("14:00");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    setLoading(true);
    fetch("/api/admin/openings")
      .then((r) => r.json())
      .then((d) => setItems(d.openings ?? []))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const normallyOpen = date ? isOpenOnDate(date, weekdayOfKey(date) as WeekDay) : false;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    if (!date) {
      setError("Elige el día que quieres abrir.");
      return;
    }
    const blocks = preset === "custom" ? [{ open: from, close: to }] : PRESETS[preset].blocks;
    setBusy(true);
    try {
      for (const b of blocks) {
        const res = await fetch("/api/admin/openings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dateKey: date, open: b.open, close: b.close, note }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error?.message ?? "No se pudo abrir ese día.");
          load();
          return;
        }
      }
      setOkMsg(`Listo: ${dayLabel(date)} queda abierto y ya se puede reservar.`);
      setNote("");
      load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const res = await fetch(`/api/admin/openings?id=${id}`, { method: "DELETE" });
    if (res.ok) load();
  }

  // Agrupa por día para que un día con dos franjas salga en una sola línea.
  const byDay = items.reduce<Record<string, Opening[]>>((acc, o) => {
    (acc[o.dateKey] ??= []).push(o);
    return acc;
  }, {});

  return (
    <div className="mt-4">
      <form onSubmit={submit} className="grid gap-3 border border-ink bg-cream p-5 sm:grid-cols-3">
        {error && (
          <p role="alert" className="sm:col-span-3 border border-persimmon bg-persimmon/10 px-3 py-2 text-sm text-persimmon-dark">
            {error}
          </p>
        )}
        {okMsg && (
          <p role="status" className="sm:col-span-3 border border-ink bg-oat px-3 py-2 text-sm">
            {okMsg}
          </p>
        )}
        <label className="block">
          <span className="field-label">Día que quieres abrir</span>
          <input type="date" className="field" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block sm:col-span-2">
          <span className="field-label">Horas</span>
          <select className="field" value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
            {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => (
              <option key={k} value={k}>
                {PRESETS[k].label}
              </option>
            ))}
            <option value="custom">Otras horas…</option>
          </select>
        </label>
        {preset === "custom" && (
          <>
            <label className="block">
              <span className="field-label">Desde</span>
              <input type="time" className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="block">
              <span className="field-label">Hasta</span>
              <input type="time" className="field" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
            <div />
          </>
        )}
        <label className="block sm:col-span-3">
          <span className="field-label">Nota (opcional, solo la ves tú)</span>
          <input className="field" placeholder="Domingo extra por Navidad…" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {date && normallyOpen && (
          <p className="sm:col-span-3 text-sm text-cocoa">
            Ese día ya abre con el horario normal. Si lo abres aquí, valdrá el horario que pongas ahora.
          </p>
        )}
        <div className="sm:col-span-3">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Guardando…" : "Abrir este día"}
          </button>
        </div>
      </form>

      <ul className="mt-6">
        {loading ? (
          <li className="py-3 text-sm text-cocoa">Cargando…</li>
        ) : items.length === 0 ? (
          <li className="py-3 text-sm text-cocoa">No hay aperturas especiales próximas.</li>
        ) : (
          Object.entries(byDay).map(([dateKey, rows]) => (
            <li key={dateKey} className="border-t border-line py-3 last:border-b">
              <p className="text-sm">
                <span className="u-mono">{dayLabel(dateKey).replace(/^./, (c) => c.toUpperCase())}</span>
                {rows[0].note && <span className="text-cocoa"> — {rows[0].note}</span>}
              </p>
              <ul className="mt-1">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-1">
                    <span className="u-mono text-xs text-cocoa">
                      {r.open}–{r.close}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(r.id)}
                      className="u-mono text-xs uppercase tracking-widest link-underline text-persimmon"
                      aria-label={`Quitar la franja ${r.open}–${r.close} del ${dayLabel(dateKey)}`}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))
        )}
      </ul>
      <p className="mt-2 max-w-lg text-xs text-cocoa">
        Zona horaria del salón: {salon.timeZone}. Quitar una apertura no cancela las citas ya reservadas ese día.
      </p>
    </div>
  );
}
