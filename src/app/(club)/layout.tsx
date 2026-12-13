import { Topbar } from "@/components/Topbar";
import { logout } from "@/app/actions/auth";

export default function ClubLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="shell">
      <Topbar links={[["/ventes", "Ventes en cours"], ["/a-venir", "À venir"], ["/compte", "Mon compte"]]}>
        <form action={logout}><button className="linkish">Déconnexion</button></form>
      </Topbar>
      <main>{children}</main>
    </div>
  );
}
