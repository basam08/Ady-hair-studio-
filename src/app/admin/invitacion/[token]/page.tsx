"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salon } from "@/config/salon";

/** Página pública a la que lleva el enlace de invitación: el peluquero elige su contraseña. */
export default function InvitacionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [invite, setInvite] = useState<{ name: string; email: string } | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "invalid">("loading");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`)
      .then(async (res) => {
        if (!res.ok) return setState("invalid");
        setInvite(await res.json());
        setState("ok");
      })
      .catch(() => setState("invalid"));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== repeat) return setError("Las dos contraseñas no coinciden.");
    setBusy(true);
    try {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data?.error?.message ?? "No se pudo crear la cuenta.");
      router.replace("/admin/calendario");
      router.refresh();
    } catch {
      setError("Error de conexión.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <p className="font-display text-3xl">
        {salon.name}
        <span className="text-persimmon">.</span>
      </p>
      <h1 className="u-eyebrow mt-6">Crea tu acceso</h1>

      {state === "loading" && <p className="mt-6 text-sm text-cocoa">Comprobando la invitación…</p>}

      {state === "invalid" && (
        <p role="alert" className="mt-6 border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
          Esta invitación no es válida o ha caducado. Pide otra a Ady.
        </p>
      )}

      {state === "ok" && invite && (
        <form onSubmit={submit} className="mt-6">
          <p className="mb-5 text-sm">
            Hola, <strong>{invite.name}</strong>. Elige la contraseña con la que entrarás a tu agenda.
          </p>
          {error && (
            <p role="alert" className="mb-4 border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
              {error}
            </p>
          )}
          <label className="field-label" htmlFor="inv-usuario">Tu usuario</label>
          <input id="inv-usuario" type="email" readOnly autoComplete="username" className="field mb-4 bg-cream" value={invite.email} />
          <label className="field-label" htmlFor="inv-clave">Contraseña nueva (mínimo 10 caracteres)</label>
          <input
            id="inv-clave"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            className="field mb-4"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <label className="field-label" htmlFor="inv-repite">Repite la contraseña</label>
          <input
            id="inv-repite"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            className="field mb-6"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Creando…" : "Crear mi acceso y entrar"}
          </button>
          <p className="mt-4 text-xs text-cocoa">
            Entrarás directamente a tu agenda y te quedarás dentro en este móvil hasta que Ady te dé de baja. Solo verás tus reservas.
          </p>
        </form>
      )}
    </div>
  );
}
