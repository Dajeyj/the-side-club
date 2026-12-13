"use client";

import { useState } from "react";
import { SportArt, SPORT_LABELS } from "./SportArt";

// Quelques rendez-vous emblématiques par sport, pour donner le ton (selon les places disponibles).
const EVENTS: Record<string, string[]> = {
  rugby: ["Tournoi des Six Nations", "Phases finales du Top 14", "Champions Cup"],
  football: ["Ligue des champions", "Classiques de Ligue 1", "Finale de la Coupe de France"],
  tennis: ["Roland-Garros", "Masters de Paris", "Coupe Davis"],
  formule1: ["Grand Prix de Monaco", "Grand Prix d'Italie à Monza", "Silverstone"],
  basket: ["EuroLeague", "Final Four", "Affiches de Betclic Élite"],
  handball: ["Ligue des champions EHF", "Starligue", "Coupe de France"],
  cyclisme: ["Arrivée du Tour de France", "Paris-Roubaix", "Critérium du Dauphiné"],
  golf: ["Ryder Cup", "Open de France", "Evian Championship"],
  athletisme: ["Meeting de Paris", "Diamond League", "Marathon de Paris"],
  concert: ["Stade de France", "Accor Arena", "Festivals d'été"],
};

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
      <ul className="hero-events" key={sport} aria-live="polite" aria-label={`Exemples de rendez-vous : ${SPORT_LABELS[sport]}`}>
        {EVENTS[sport].map((e, i) => <li key={e} style={{ "--i": i } as React.CSSProperties}>{e}</li>)}
      </ul>
    </div>
  );
}
