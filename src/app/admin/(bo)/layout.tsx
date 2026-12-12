import { Topbar } from "@/components/Topbar";
import { requireOperator } from "@/lib/session";
import { operatorLogout } from "@/app/actions/auth";

export default async function BackOffice({ children }: LayoutProps<"/admin">) {
  const op = await requireOperator();
  return (
    <div className="shell" style={{ maxWidth: 1200 }}>
      <Topbar links={[["/admin", "Pilote"], ["/admin/ventes", "Ventes"], ["/admin/evenements", "Événements"], ["/admin/canaux", "Canaux"], ["/admin/sms", "SMS"], ["/admin/reglages", "Règles"], ["/admin/operateurs", "Opérateurs"]]}>
        <span className="muted small">{op.email}</span>
        <form action={operatorLogout}><button className="linkish">Déconnexion</button></form>
      </Topbar>
      <main>{children}</main>
    </div>
  );
}
