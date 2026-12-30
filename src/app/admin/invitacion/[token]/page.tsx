"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salon } from "@/config/salon";

/**
 * Página pública a la que lleva el enlace. Si es una invitación nueva, el peluquero elige su contraseña.
 * Si ya tiene cuenta (móvil nuevo, sesión borrada), entra con un toque y puede poner otra contraseña si quiere.
 */
export default function InvitacionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [invite, setInvite] = useState<{ name: string; email: string; hasAccount: boolean } | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "invalid">("loading");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changePassword, setChangePassword] = useState(false);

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
    const withPassword = !invite?.hasAccount || changePassword;
    if (withPassword && password !== repeat) return setError("Las dos contraseñas no coinciden.");
    setBusy(true);
    try {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withPassword ? { password } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data?.error?.message ?? "No se pudo entrar.");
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
      <h1 className="u-eyebrow mt-6">{invite?.hasAccount ? "Entra en tu agenda" : "Crea tu acceso"}</h1>

      {state === "loading" && <p className="mt-6 text-sm text-cocoa">Comprobando el enlace…</p>}

      {state === "invalid" && (
        <p role="alert" className="mt-6 border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
          Este enlace ya no es válido. Pide otro a Ady.
        </p>
      )}

      {state === "ok" && invite && (
        <form onSubmit={submit} className="mt-6">
          {invite.hasAccount ? (
            <p className="mb-5 text-sm">
              Hola, <strong>{invite.name}</strong>. Pulsa «Entrar» y tendrás tu agenda en este móvil, con tu contraseña de siempre.
            </p>
          ) : (
            <p className="mb-5 text-sm">
              Hola, <strong>{invite.name}</strong>. Elige la contraseña con la que entrarás a tu agenda.
            </p>
          )}
          {error && (
            <p role="alert" className="mb-4 border border-persimmon bg-persimmon/10 px-4 py-3 text-sm text-persimmon-dark">
              {error}
            </p>
          )}
          <label className="field-label" htmlFor="inv-usuario">Tu usuario</label>
          <input id="inv-usuario" type="email" readOnly autoComplete="username" className="field mb-4 bg-cream" value={invite.email} />
          {invite.hasAccount && (
            <label className="mb-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={changePassword} onChange={(e) => setChangePassword(e.target.checked)} />
              Quiero poner una contraseña nueva
            </label>
          )}
          {(!invite.hasAccount || changePassword) && (
            <>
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
            </>
          )}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Entrando…" : invite.hasAccount ? "Entrar" : "Crear mi acceso y entrar"}
          </button>
          <p className="mt-4 text-xs text-cocoa">
            Entrarás directamente a tu agenda y te quedarás dentro en este móvil hasta que Ady te dé de baja. Solo verás tus reservas.
            {invite.hasAccount
              ? " Guarda este enlace: puedes volver a abrirlo cuando lo necesites. Es personal, no lo compartas."
              : " El enlace sirve una sola vez."}
          </p>
        </form>
      )}
    </div>
  );
}
