import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { requireOperator } from "@/lib/session";
import { operatorLogout } from "@/app/actions/auth";

export default async function BackOffice({ children }: LayoutProps<"/admin">) {
  const op = await requireOperator();
  return (
    <div className="shell admin-shell" style={{ maxWidth: 1200 }}>
      <Topbar links={[["/admin", "Tableau de bord"], ["/admin/evenements", "Événements"], ["/admin/ventes", "Ventes"], ["/admin/membres", "Membres"], ["/admin/demande", "Demande"], ["/admin/canaux", "Canaux"], ["/admin/sms", "SMS"], ["/admin/reglages", "Règles"], ["/admin/operateurs", "Opérateurs"]]}>
        <Link href="/admin/operateurs#mot-de-passe" className="muted" title={`${op.email} : changer mon mot de passe`}>Compte</Link>
        <form action={operatorLogout}><button className="linkish">Déconnexion</button></form>
      </Topbar>
      <main>{children}</main>
    </div>
  );
}
