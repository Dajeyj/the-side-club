"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Révèle son contenu quand il arrive à l'écran (barres qui se remplissent, cases qui apparaissent), une seule fois.
 * Sans JavaScript ou avec mouvement réduit, tout reste affiché : l'état « en attente » n'est posé qu'au montage.
 */
export function InView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.reveal = "wait";
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.dataset.reveal = "in"; io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
