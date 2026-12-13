"use client";

import { useState, type ReactNode } from "react";

export type SortColumn = { label: string; num?: boolean; className?: string };
export type SortRow = { key: string; cells: ReactNode[]; sort: (string | number | null)[] };

/** Tableau à en-tête fixe, trié d'un clic sur une colonne (second clic : ordre inverse). Les valeurs vides vont en bas. */
export function SortTable({ columns, rows, initial = 0, initialDesc = true, label }: {
  columns: SortColumn[]; rows: SortRow[]; initial?: number; initialDesc?: boolean; label: string;
}) {
  const [col, setCol] = useState(initial);
  const [desc, setDesc] = useState(initialDesc);
  const sorted = [...rows].sort((a, b) => {
    const x = a.sort[col], y = b.sort[col];
    if (x === null || x === undefined) return 1;
    if (y === null || y === undefined) return -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr");
    return desc ? -c : c;
  });
  const choose = (i: number) => {
    if (i === col) setDesc(!desc);
    else { setCol(i); setDesc(!!columns[i].num); } // les nombres d'abord du plus grand, le texte dans l'ordre alphabétique
  };

  return (
    <div className="table-wrap sticky-table"><table aria-label={label}>
      <thead><tr>{columns.map((c, i) => (
        <th key={c.label} className={[c.num ? "num" : "", c.className ?? ""].join(" ").trim() || undefined}
          aria-sort={i === col ? (desc ? "descending" : "ascending") : "none"}>
          <button type="button" className="th-sort" onClick={() => choose(i)}>
            {c.label}<span className="th-dir" aria-hidden>{i === col ? (desc ? "↓" : "↑") : ""}</span>
          </button>
        </th>
      ))}</tr></thead>
      <tbody>{sorted.map((r) => (
        <tr key={r.key}>{r.cells.map((cell, i) => <td key={i} className={[columns[i].num ? "num" : "", columns[i].className ?? ""].join(" ").trim() || undefined}>{cell}</td>)}</tr>
      ))}</tbody>
    </table></div>
  );
}
