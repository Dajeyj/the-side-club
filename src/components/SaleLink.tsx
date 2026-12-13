"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

/** Lien d'une vente : à chaque entrée de la souris, le contenu est remonté, ce qui retrace le terrain (sans délai d'apparition). */
export function SaleLink({ href, children }: { href: string; children: ReactNode }) {
  const [n, setN] = useState(0);
  return (
    <Link key={n} href={href} className={n ? "replayed" : undefined} onMouseEnter={() => setN((x) => x + 1)}>
      {children}
    </Link>
  );
}
