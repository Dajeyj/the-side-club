"use client";

import { useEffect, useState } from "react";
import { euros } from "@/lib/format";

/** Le chiffre d'affaires qui monte jusqu'à sa valeur au chargement (1,4 s, décélération douce) ; immédiat si l'appareil réduit les animations. */
export function CountUp({ cents, className }: { cents: number; className?: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // Mouvement réduit : durée quasi nulle, la valeur finale s'affiche dès la première image.
    const D = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1400;
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / D);
      setShown(Math.round(cents * (1 - Math.pow(1 - k, 4))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cents]);
  // La valeur exacte reste lisible par les lecteurs d'écran, sans les étapes intermédiaires.
  return <p className={className} aria-label={euros(cents)}><span aria-hidden>{shown === cents ? euros(cents) : euros(Math.round(shown / 100) * 100)}</span></p>;
}
