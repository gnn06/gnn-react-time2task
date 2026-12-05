import React from "react";
import Slot from "./slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { getCurrentWeekdayId } from "../data/slot-date";
import { normalizeTasks } from "../data/view-tasks";
import { placeTasks } from "../data/view-placement";
import { buildListGrid, layoutList } from "../data/list-view";
import { rowLabel } from "./level-label";

const NO_TASKS = [];

/**
 * Vue list : rendu du pipeline A (normalizeTasks) → B (buildListGrid) → C (placeTasks) → D (layoutList),
 * cf. docs/vue-refactor.md. Le composant ne fait que la mise en forme des lignes calculées.
 * @param {tasks} tasks après filtrage (vérité unique : le même ensemble que le panneau des tâches)
 * @param {string[]} filterSlots chemins du filtre créneau actif (une tâche multiple n'est placée que sur ses
 *   créneaux liés au filtre)
 * @param snapDates le jour courant vient du today STOCKÉ, pas de l'horloge système
 */
export default function SlotViewList({ tasks, conf, snapDates, filterSlots, dayEquivalence }) {
    const currentWeekday = getCurrentWeekdayId(snapDates);
    const normalized = normalizeTasks(tasks, { dayEquivalence, filterSlots });
    const { grid, tasksByPath } = placeTasks(buildListGrid(conf, currentWeekday, dayEquivalence), normalized, dayEquivalence);
    const { rows } = layoutList(grid, tasksByPath, currentWeekday);

    return (
        <DashedTable columns={3}>
            <DashedColumnHeader>Past</DashedColumnHeader>
            <DashedColumnHeader>Present</DashedColumnHeader>
            <DashedColumnHeader>Future</DashedColumnHeader>

            {rows.map(row => (
                <React.Fragment key={row.key}>
                    <DashedRowHeader data-testid={row.testId}>{rowLabel(row.titleKey)}</DashedRowHeader>
                    {row.cells.map(cell => (
                        <DashedCell key={cell.testId} data-testid={cell.testId}>
                            {cell.slots.map((slot, i) =>
                                <div key={slot.path} className={i > 0 ? "mt-2" : ""}>
                                    <Slot slot={slot} placedTasks={tasksByPath.get(slot.path) ?? NO_TASKS} />
                                </div>)}
                        </DashedCell>
                    ))}
                </React.Fragment>
            ))}
        </DashedTable>
    );
}
