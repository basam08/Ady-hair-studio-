"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  stylistSlug: string | null;
  active: boolean;
}
interface Invite {
  id: string;
  name: string;
  email: string;
  stylistSlug: string;
  expiresAt: string;
}
interface Stylist {
  slug: string;
  name: string;
}

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function EquipoClient({
  initialMembers,
  initialInvites,
  stylists,
}: {
  initialMembers: Member[];
  initialInvites: Invite[];
  stylists: Stylist[];
}) {
  const router = useRouter();
  // Solo se invita a quien aún no tiene cuenta. Quien ya la tiene recibe un enlace para entrar desde su fila.
  const withAccount = new Set(initialMembers.filter((m) => m.role === "STYLIST").map((m) => m.stylistSlug));
  const invitable = stylists.filter((s) => !withAccount.has(s.slug));
  // Los enlaces para entrar se gestionan desde la fila de cada cuenta; aquí solo las invitaciones de gente sin cuenta.
  const memberEmails = new Set(initialMembers.map((m) => m.email));
  const pendingInvites = initialInvites.filter((i) => !memberEmails.has(i.email));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [stylistSlug, setStylistSlug] = useState(invitable[0]?.slug ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ link: string; name: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [access, setAccess] = useState<{ memberId: string; link: string; expiresAt: string } | null>(null);
  const [accessBusy, setAccessBusy] = useState<string | null>(null);
  const [accessError, setAccessError] = useState<{ memberId: string; message: string } | null>(null);

  const stylistName = (slug: string | null) => stylists.find((s) => s.slug === slug)?.name ?? slug ?? "—";

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setCreated(null);
    setCopied(false);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, stylistSlug }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data?.error?.message ?? "No se pudo crear la invitación.");
      setCreated({ link: data.link, name, expiresAt: data.expiresAt });
      router.refresh();
    } catch {
      setError("Error de conexión.");
    } finally {
      setBusy(false);
    }
  }

  async function setActive(m: Member, active: boolean) {
    if (!active && !window.confirm(`¿Dar de baja a ${m.name}? Dejará de poder entrar al momento.`)) return;
    const res = await fetch(`/api/admin/team/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (res.ok) router.refresh();
  }

  async function cancelInvite(id: string) {
    const res = await fetch(`/api/admin/team/${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  async function sendAccess(m: Member) {
    if (!window.confirm(`¿Crear un enlace para ${m.name}? Si ya tenía uno, el anterior dejará de servir.`)) return;
    setAccessBusy(m.id);
    setAccessError(null);
    setAccess(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/admin/team/${m.id}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setAccessError({ memberId: m.id, message: data?.error?.message ?? "No se pudo crear el enlace." });
      setAccess({ memberId: m.id, link: data.link, expiresAt: data.expiresAt });
      router.refresh();
    } catch {
      setAccessError({ memberId: m.id, message: "Error de conexión." });
    } finally {
      setAccessBusy(null);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const whatsapp = created
    ? whatsappLink(`Hola ${created.name}, este es tu enlace para crear tu acceso a la agenda de ADY Hair Studio. Es personal y de un solo uso: ${created.link}`)
    : "";

  return (
    <div>
      <h1 className="font-display text-4xl">Equipo</h1>
      <p className="mt-2 max-w-xl text-sm text-cocoa">
        Cada peluquero entra con su propio usuario y contraseña y solo ve sus reservas: nada de dinero, clientes ni informes.
        Se quedan dentro en su móvil hasta que los des de baja.
      </p>

      <section className="mt-8">
        <h2 className="u-eyebrow">Invitar a un peluquero</h2>
        {invitable.length === 0 && (
          <p className="mt-3 max-w-xl text-sm text-cocoa">
            Todos los peluqueros tienen ya su cuenta. Si alguien cambia de móvil o no puede entrar, usa «Enviar enlace para entrar» en la lista de abajo.
          </p>
        )}
        {invitable.length > 0 && (
        <form onSubmit={invite} className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="field-label">Nombre</span>
            <input className="field" required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="field-label">Correo (será su usuario)</span>
            <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block sm:col-span-2">
            <span className="field-label">Peluquero del calendario</span>
            <select className="field" value={stylistSlug} onChange={(e) => setStylistSlug(e.target.value)}>
              {invitable.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn btn-primary" disabled={busy || !stylistSlug}>
              {busy ? "Creando…" : "Crear invitación"}
            </button>
          </div>
        </form>
        )}
        {error && (
          <p role="alert" className="mt-3 max-w-xl border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
            {error}
          </p>
        )}
        {created && (
          <div className="mt-4 max-w-xl border border-ink bg-cream p-4">
            <p className="text-sm font-semibold">Enlace para {created.name}</p>
            <p className="mt-1 text-xs text-cocoa">
              Solo se muestra ahora. Es de un solo uso y caduca el {fechaCorta(created.expiresAt)}. Envíaselo solo a esa persona.
            </p>
            <input readOnly value={created.link} className="field mt-3 text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Enlace de invitación" />
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={() => copy(created.link)}>
                {copied ? "Copiado" : "Copiar enlace"}
              </button>
              <a className="btn btn-light" href={whatsapp} target="_blank" rel="noopener noreferrer">
                Enviar por WhatsApp
              </a>
            </div>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="u-eyebrow">Cuentas</h2>
        <ul className="mt-3 max-w-2xl divide-y divide-line border border-line">
          {initialMembers.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">
                  {m.name}{" "}
                  <span className="u-mono text-xs text-cocoa">
                    {m.role === "STYLIST" ? `· Peluquero (${stylistName(m.stylistSlug)})` : "· Dueño"}
                  </span>
                </p>
                <p className="u-mono text-xs text-cocoa">{m.email}</p>
                <p className={`u-mono mt-1 text-xs ${m.active ? "" : "text-persimmon-dark"}`}>{m.active ? "Activa" : "De baja"}</p>
              </div>
              {m.role === "STYLIST" && (
                <div className="flex gap-4">
                  {m.active && (
                    <button
                      type="button"
                      className="u-mono text-xs uppercase tracking-widest link-underline"
                      disabled={accessBusy === m.id}
                      onClick={() => sendAccess(m)}
                    >
                      {accessBusy === m.id ? "Creando…" : "Enviar enlace para entrar"}
                    </button>
                  )}
                  <button type="button" className="u-mono text-xs uppercase tracking-widest link-underline text-persimmon" onClick={() => setActive(m, !m.active)}>
                    {m.active ? "Dar de baja" : "Reactivar"}
                  </button>
                </div>
              )}
              {accessError?.memberId === m.id && (
                <p role="alert" className="w-full border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
                  {accessError.message}
                </p>
              )}
              {access?.memberId === m.id && (
                <div className="w-full border border-ink bg-cream p-4">
                  <p className="text-sm font-semibold">Enlace para que {m.name} entre</p>
                  <p className="mt-1 text-xs text-cocoa">
                    Solo se muestra ahora. Puede abrirlo siempre que lo necesite y entra directo a su agenda, con su contraseña
                    de siempre (puede poner otra si quiere). Deja de servir si creas otro o le das de baja.
                  </p>
                  <input readOnly value={access.link} className="field mt-3 text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Enlace para entrar" />
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button type="button" className="btn btn-primary" onClick={() => copy(access.link)}>
                      {copied ? "Copiado" : "Copiar enlace"}
                    </button>
                    <a
                      className="btn btn-light"
                      href={whatsappLink(`Hola ${m.name}, este es tu enlace para entrar en la agenda de ADY Hair Studio desde tu móvil. Es personal: guárdalo y ábrelo siempre que lo necesites: ${access.link}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Enviar por WhatsApp
                    </a>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 max-w-2xl text-xs text-cocoa">
          ¿Alguien cambió de móvil, se le cerró la sesión u olvidó la contraseña? Pulsa «Enviar enlace para entrar» y mándaselo.
          El enlace se puede abrir siempre. Cada persona tiene uno solo: si creas otro, el anterior deja de servir.
        </p>
      </section>

      {pendingInvites.length > 0 && (
        <section className="mt-10">
          <h2 className="u-eyebrow">Invitaciones pendientes</h2>
          <ul className="mt-3 max-w-2xl divide-y divide-line border border-line">
            {pendingInvites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">
                    {i.name}{" "}
                    <span className="u-mono text-xs text-cocoa">
                      · {stylistName(i.stylistSlug)}
                    </span>
                  </p>
                  <p className="u-mono text-xs text-cocoa">
                    {i.email} · caduca el {fechaCorta(i.expiresAt)}
                  </p>
                </div>
                <button type="button" className="u-mono text-xs uppercase tracking-widest link-underline text-persimmon" onClick={() => cancelInvite(i.id)}>
                  Anular
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
