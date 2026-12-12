import Link from "next/link";

export function Topbar({ links = [], children }: { links?: [string, string][]; children?: React.ReactNode }) {
  return (
    <header className="topbar">
      <Link href="/" className="brand">The Side <span>Club</span></Link>
      <nav className="nav" aria-label="Navigation principale">
        {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        {children}
      </nav>
    </header>
  );
}
