import { requireOwnerPage } from "@/lib/page-guards";
import { hoursSummary, salon } from "@/config/salon";
import { DisponibilidadClient } from "@/components/admin/DisponibilidadClient";
import { AperturasClient } from "@/components/admin/AperturasClient";

export const dynamic = "force-dynamic";

export default async function DisponibilidadPage() {
  await requireOwnerPage();
  return (
    <div>
      <h1 className="font-display text-4xl">Disponibilidad</h1>

      <section className="mt-8">
        <h2 className="u-eyebrow">Horario habitual</h2>
        <p className="mt-2 max-w-lg text-sm text-cocoa">
          El horario semanal, los peluqueros ({salon.stylists.length}) y los
          festivos fijos se definen en{" "}
          <code className="u-mono">src/config/salon.ts</code>. Para abrir un
          día que normalmente está cerrado (un domingo, por ejemplo) usa las
          aperturas especiales; para cerrar un día o un rato, los bloqueos.
        </p>
        <ul className="mt-4 max-w-sm u-mono text-sm">
          {hoursSummary().map((row) => (
            <li
              key={row.label}
              className="flex justify-between border-t border-line py-2"
            >
              <span>{row.label}</span>
              <span className="text-cocoa">{row.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="u-eyebrow">Aperturas especiales</h2>
        <p className="mt-2 max-w-lg text-sm text-cocoa">
          Abre un día concreto que normalmente está cerrado (un domingo, un
          lunes, un festivo). Aparece al momento en la web de reservas con las
          horas que elijas. Solo vale para ese día: el horario habitual no
          cambia.
        </p>
        <AperturasClient />
      </section>

      <section className="mt-12">
        <h2 className="u-eyebrow">Bloqueos puntuales</h2>
        <p className="mt-2 max-w-lg text-sm text-cocoa">
          Un bloqueo elimina esos huecos del calendario público (vacaciones,
          formación, una tarde libre). No afecta a las citas ya reservadas.
        </p>
        <DisponibilidadClient />
      </section>
    </div>
  );
}
