"use client";

import { useState } from "react";
import { SportArt, SPORT_LABELS } from "./SportArt";

const ORDER = ["rugby", "football", "tennis", "formule1", "basket", "handball", "cyclisme", "golf", "athletisme", "concert"];

/** Le terrain du hero se redessine quand on choisit un sport : le seul mouvement de la page. */
export function HeroArt() {
  const [sport, setSport] = useState("rugby");
  return (
    <div className="hero-art">
      <div className="art" aria-live="polite"><SportArt key={sport} sport={sport} draw /></div>
      <div className="sports" role="group" aria-label="Sports et spectacles du club">
        {ORDER.map((s) => (
          <button key={s} type="button" aria-pressed={s === sport} onClick={() => setSport(s)} onMouseEnter={() => setSport(s)} onFocus={() => setSport(s)}>
            {SPORT_LABELS[s]}
          </button>
        ))}
      </div>
    </div>
  );
}
