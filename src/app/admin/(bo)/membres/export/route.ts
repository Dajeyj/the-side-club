import { requireOperator } from "@/lib/session";
import { loadCrm } from "@/lib/crm-data";
import { applyFilters, crmStats, parseFilters } from "@/lib/crm";
import { SPORT_LABELS } from "@/components/SportArt";

/** F18 : les chiffres d'un segment, en CSV pour Excel. Aucune donnée nominative ne sort du club. */
export async function GET(req: Request) {
  await requireOperator();
  const f = parseFilters(Object.fromEntries(new URL(req.url).searchParams));
  const s = crmStats(applyFilters((await loadCrm()).rows, f));
  const pctS = (x: number | null) => (x === null ? "" : (x * 100).toFixed(1).replace(".", ","));
  const lines: (string | number)[][] = [
    ["Indicateur", "Valeur"],
    ["Membres de la sélection", s.total], ["Membres actifs", s.active], ["Nouveaux sur 30 jours", s.recent],
    ["Offres partenaires acceptées (%)", pctS(s.partnerShare)], ["Acheteurs", s.buyers], ["Taux d'achat (%)", pctS(s.buyRate)],
    ["CA par acheteur (€)", s.revenuePerBuyer === null ? "" : (s.revenuePerBuyer / 100).toFixed(2).replace(".", ",")],
    ["Ont déjà ouvert une alerte (%)", pctS(s.clickRate)], ["Désinscrits (%)", pctS(s.unsubRate)],
    [], ["Sport", "Membres"], ...s.bySport.map(([k, n]) => [SPORT_LABELS[k] ?? k, n]),
    [], ["Canal", "Membres"], ...s.byChannel,
    [], ["Filtres", Object.entries(f).map(([k, v]) => `${k}=${v}`).join(" ; ") || "aucun"],
  ];
  const csv = "﻿" + lines.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="the-side-club-segment.csv"' } });
}
