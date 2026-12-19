import TaskInSlot from "./task-in-slot";
import OthersHeader from "./others-header";
import { DashedCell, DashedRowHeader } from "./dashed-table";

/**
 * Zone « Autres créneaux » d'une vue en tableau (DashedTable), commune aux vues ligne, arbre et liste (cf.
 * docs/line-view-spec.md) : sa puce sur toute la largeur, puis une cellule par colonne, sans fond de case ni dépôt.
 * Chaque carte affiche son créneau. Pas de trait entre la puce et les cellules : divide-y le trace en bas ou en haut
 * selon la version de Tailwind, les deux bordures sont annulées. Mise en forme seule : la zone est calculée en amont
 * (layoutOthers).
 * @param others zone calculée : ses tâches et leur répartition sur les colonnes
 * @param rowHeaders true : le tableau a une colonne de titres de ligne, laissée vide (la puce nomme la zone)
 * @param testIdPrefix préfixe des data-testid des cellules (`line-others-0`…)
 */
export default function OthersRows({ others, rowHeaders = false, testIdPrefix }) {
    const span = { gridColumn: `span ${others.cells.length}` };
    return <>
        {rowHeaders && <DashedRowHeader style={{ borderBottomWidth: 0 }} />}
        <DashedCell style={{ ...span, borderBottomWidth: 0 }} className="pb-0"><OthersHeader count={others.tasks.length} /></DashedCell>
        {rowHeaders && <DashedRowHeader style={{ borderTopWidth: 0 }} />}
        {others.cells.map((cellTasks, i) =>
            <DashedCell key={`others-${i}`} data-testid={`${testIdPrefix}-others-${i}`} style={{ borderTopWidth: 0 }}>
                {/* mr-1 : même marge droite que la case (Slot) des autres lignes. */}
                <div className="mr-1">{cellTasks.map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}</div>
            </DashedCell>)}
    </>;
}
