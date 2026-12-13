/** Pendant le chargement d'une page du back-office : la silhouette de la page, qui respire doucement. */
export default function Loading() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Chargement">
      <span className="sk-title" /><span className="sk-figure" /><span className="sk-line" /><span className="sk-row" />
    </div>
  );
}
