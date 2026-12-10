import SlotTitle from "./slot-title";
import { SortedTaskList } from "./sorted-task-list";
import { taskCompareOrder } from "../data/task";

/**
 * Case du créneau filtré de la vue ligne (cf. docs/line-view-spec.md) : les tâches posées sur le créneau filtré,
 * au-dessus des cases du niveau affiché, titrée « Sans heure » / « Sans jour ». Même aspect qu'une case (Slot), mais
 * pas une cible de dépôt, sans bouton cible ni date. Toujours affichée, même vide.
 * ÉCART : reprend le style de fond de Slot (sans la sélection) plutôt que d'ajouter à Slot des options pour retirer
 * le dépôt et le bouton cible ; à harmoniser si Slot est découpé (titre, liste, zone de dépôt).
 * @param filtered case calculée par layoutLine (slot, title, tasks)
 */
export default function LineFilteredSlot({ filtered }) {
    const tasks = filtered.tasks.slice().sort(taskCompareOrder);
    return <div className="rounded p-1 m-0 mr-1 bg-blue-200" data-slot-path={filtered.slot.path} data-testid="line-filtered">
        <SlotTitle slot={filtered.slot} label={filtered.title} />
        <SortedTaskList tasks={tasks} slot={filtered.slot} />
    </div>;
}
