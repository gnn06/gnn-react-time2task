import Slot from "./slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { normalizeTasks } from "../data/view-tasks";
import { placeTasks } from "../data/view-placement";
import { buildLineGrid, layoutLine } from "../data/line-view";
import { rowLabel } from "./level-label";

const NO_TASKS = [];

/**
 * Vue ligne : rendu du pipeline A (normalizeTasks) → B (buildLineGrid) → C (placeTasks) → D (layoutLine),
 * cf. docs/vue-refactor.md et docs/line-view-spec.md. Le composant ne fait que la mise en forme des lignes calculées.
 * @param {tasks} tasks après filtrage
 * @param {conf} conf issue du store (levelMaxIncluded : niveau enregistré, ramené dans les niveaux proposés)
 * @param {string[]} filterSlots chemins du filtre créneau actif : la vue n'affiche que des créneaux qu'il contient
 */
export default function SlotViewLine({ tasks, conf, filterSlots = [], dayEquivalence }) {
    const normalized = normalizeTasks(tasks, { dayEquivalence, filterSlots });
    const { grid, tasksByPath } = placeTasks(buildLineGrid(filterSlots, conf?.levelMaxIncluded ?? null), normalized, dayEquivalence);
    const { columns, rows } = layoutLine(grid, filterSlots);

    // Étape 3 du plan (aucun filtre) hors périmètre : la vue ligne suit le filtre créneau.
    if (rows.length === 0) return <div className="p-2">Choisir un créneau à filtrer pour afficher la vue ligne.</div>;

    return (
        <DashedTable columns={columns}>
            <DashedColumnHeader style={{ gridColumn: `span ${columns}` }}>Créneau</DashedColumnHeader>
            {rows.flatMap(row => [
                <DashedRowHeader key={row.key + "-h"}>{rowLabel(row.titleKey)}</DashedRowHeader>,
                ...row.cells.map(cell =>
                    <DashedCell key={cell.testId} data-testid={cell.testId}>
                        {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} />)}
                    </DashedCell>),
            ])}
        </DashedTable>
    );
}
