import Slot from "./slot";
import TaskInSlot from "./task-in-slot";
import { DashedTable, DashedCell } from "./dashed-table";
import { normalizeTasks } from "../data/view-tasks";
import { placeTasks } from "../data/view-placement";
import { buildLineGrid, isLinePreview, layoutLine, lineAroundScope, lineCells, lineShiftedSlots } from "../data/line-view";
import LineAround from "./line-around";
import LineFilteredSlot from "./line-filtered-slot";
import { getCurrentWeekdayId } from "../data/slot-date";
import LinePreview from "./line-preview";
import LineOthersHeader from "./line-others-header";

const NO_TASKS = [];

/**
 * Vue ligne : rendu du pipeline A (normalizeTasks) → B (buildLineGrid) → C (placeTasks) → D (layoutLine),
 * cf. docs/vue-refactor.md et docs/line-view-spec.md. Le composant ne fait que la mise en forme des lignes calculées.
 * @param {tasks} tasks après filtrage
 * @param {conf} conf issue du store (levelMaxIncluded : niveau enregistré, ramené dans les niveaux proposés ; families)
 * @param snapDates le jour courant vient du today STOCKÉ, pas de l'horloge système
 * @param {string[]} filterSlots chemins du filtre créneau actif : la vue n'affiche que des créneaux qu'il contient
 * @param around « Voir autour » (cf. useLineAround) : parents et frères voisins du créneau filtré ; null sans l'option
 */
export default function SlotViewLine({ tasks, conf, snapDates, filterSlots = [], fusionWeekday, around = null }) {
    // Aucun filtre créneau (étape 3) : aperçu grisé d'une vue figée, sans tâche (cf. docs/line-view-spec.md).
    if (isLinePreview('line', filterSlots)) return <LinePreview snapDates={snapDates} />;
    // Filtre à plusieurs créneaux : non pris en charge par la vue ligne (décision du 13/12/2026, à revoir avec la
    // révision de la fusion today, cf. docs/line-view-spec.md, Hors périmètre).
    if (filterSlots.length > 1) return <div className="p-2">La vue ligne n'affiche qu'un seul créneau : n'en garder qu'un dans le filtre.</div>;
    const scope = around ? lineAroundScope(around, fusionWeekday) : undefined;
    const normalized = normalizeTasks(tasks, { fusionWeekday, filterSlots, scope });
    const cells = lineCells(filterSlots, { levelMaxIncluded: conf?.levelMaxIncluded ?? null, families: conf?.families, shiftedSlots: lineShiftedSlots(normalized) }, getCurrentWeekdayId(snapDates), fusionWeekday);
    const placement = placeTasks(buildLineGrid(cells, around), normalized, fusionWeekday);
    const { tasksByPath } = placement;
    const layout = layoutLine(placement, cells, around);
    const { columns, rows, others, filtered } = layout;

    // « Voir autour » : l'état déplié est remis à zéro à chaque changement de filtre (key).
    if (layout.around) return <LineAround key={filterSlots.join('|')} layout={layout} tasksByPath={tasksByPath} fusionWeekday={fusionWeekday} />;
    // Sans case pour les familles cochées, le tableau est réduit à la zone « Autres créneaux » (une colonne).
    const span = { gridColumn: `span ${Math.max(columns, 1)}` };

    // Sans en-têtes (ni « Créneau », ni titres de ligne) : les cases et les puces portent le nom de leur créneau.
    return (
        <DashedTable columns={Math.max(columns, 1)} rowHeaders={false}>
            {/* Case du créneau filtré, au-dessus des cases du niveau affiché, sur toute la largeur. Dépliage remis à
                zéro à chaque changement de filtre (key). */}
            {filtered && <DashedCell style={span}><LineFilteredSlot key={filterSlots.join('|')} filtered={filtered} /></DashedCell>}
            {rows.flatMap(row => row.cells.map(cell =>
                <DashedCell key={cell.testId} data-testid={cell.testId}>
                    {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} />)}
                </DashedCell>))}
            {/* Zone « Autres créneaux » : sa puce sur toute la largeur, puis une cellule par colonne, comme les lignes des
                familles, sans trait entre la puce et les cellules (divide-y le trace en bas ou en haut selon la version
                de Tailwind : les deux bordures sont annulées). Pas de réordonnancement : les tâches viennent de
                créneaux différents, réparties en amont (layoutLine). */}
            <DashedCell style={{ ...span, borderBottomWidth: 0 }} className="pb-0"><LineOthersHeader count={others.tasks.length} /></DashedCell>
            {others.cells.map((cellTasks, i) =>
                <DashedCell key={`others-${i}`} data-testid={`line-others-${i}`} style={{ borderTopWidth: 0 }}>
                    {/* mr-1 : même marge droite que la case (Slot) des autres lignes. */}
                    <div className="mr-1">{cellTasks.map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}</div>
                </DashedCell>)}
        </DashedTable>
    );
}
