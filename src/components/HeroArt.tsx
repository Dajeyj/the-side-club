"use client";

import { useState } from "react";
import { SportArt, SPORT_LABELS } from "./SportArt";
import { EventIcon } from "./EventIcon";

// Quelques rendez-vous emblématiques par sport, chacun avec son pictogramme au trait (jamais de logo officiel).
const EVENTS: Record<string, [string, string][]> = {
  rugby: [["Tournoi des Six Nations", "rugbyBall"], ["Phases finales du Top 14", "posts"], ["Champions Cup", "cup"]],
  football: [["Ligue des champions", "cup"], ["Classiques de Ligue 1", "centre"], ["Finale de la Coupe de France", "tallCup"]],
  tennis: [["Roland-Garros", "court"], ["Masters de Paris", "indoor"], ["Coupe Davis", "bowl"]],
  formule1: [["Grand Prix de Monaco", "monaco"], ["Grand Prix d'Italie à Monza", "monza"], ["Silverstone", "silverstone"]],
  basket: [["EuroLeague", "basketball"], ["Final Four", "bracket"], ["Affiches de Betclic Élite", "hoop"]],
  handball: [["Ligue des champions EHF", "cup"], ["Starligue", "goal"], ["Coupe de France", "tallCup"]],
  cyclisme: [["Arrivée du Tour de France", "arch"], ["Paris-Roubaix", "cobbles"], ["Critérium du Dauphiné", "peaks"]],
  golf: [["Ryder Cup", "cup"], ["Open de France", "flag"], ["Evian Championship", "lake"]],
  athletisme: [["Meeting de Paris", "track"], ["Diamond League", "diamond"], ["Marathon de Paris", "road"]],
  concert: [["Stade de France", "stadium"], ["Accor Arena", "arena"], ["Festivals d'été", "stage"]],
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
        {EVENTS[sport].map(([e, icon], i) => <li key={e} style={{ "--i": i } as React.CSSProperties}><EventIcon name={icon} /><span>{e}</span></li>)}
      </ul>
    </div>
  );
}
