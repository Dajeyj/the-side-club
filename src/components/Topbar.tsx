import Link from "next/link";
import { Mark } from "./Mark";

export function Topbar({ links = [], children }: { links?: [string, string][]; children?: React.ReactNode }) {
  return (
    <header className="topbar">
      <Link href="/" className="brand"><Mark className="brand-mark" />The Side Club</Link>
      <nav className="nav" aria-label="Navigation principale">
        {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        {children}
      </nav>
    </header>
  );
}
