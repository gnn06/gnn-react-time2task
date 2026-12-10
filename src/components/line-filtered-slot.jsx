import { useState } from "react";
import { Collapse } from "@mui/material";

import SlotTitle from "./slot-title";
import SlotCrumb, { EXPAND_MS } from "./slot-crumb";
import { SortedTaskList } from "./sorted-task-list";
import { taskCompareOrder } from "../data/task";

/** Identifiant des testid et aria-label de la puce : distinct du chemin, déjà pris par la puce du créneau filtré. */
const CRUMB_ID = 'line-filtered';

/**
 * Case du créneau filtré de la vue ligne (cf. docs/line-view-spec.md) : les tâches posées sur le créneau filtré,
 * au-dessus des cases du niveau affiché, titrée « Sans heure » / « Sans jour ». Repliable comme un parent de « Voir
 * autour » : repliée par défaut (puce avec compteur), état local remis à zéro par le parent à chaque changement de
 * filtre (key). Même aspect qu'une case (Slot), mais pas une cible de dépôt, sans bouton cible ni date.
 * ÉCART : reprend le style de fond de Slot (sans la sélection) plutôt que d'ajouter à Slot des options pour retirer
 * le dépôt et le bouton cible ; à harmoniser si Slot est découpé (titre, liste, zone de dépôt).
 * @param filtered case calculée par layoutLine (slot, title, tasks)
 */
export default function LineFilteredSlot({ filtered }) {
    const [open, setOpen] = useState(false);
    const tasks = filtered.tasks.slice().sort(taskCompareOrder);
    return <div>
        <SlotCrumb id={CRUMB_ID} label={filtered.title} count={tasks.length} open={open} onToggle={() => setOpen(prev => !prev)} />
        <Collapse in={open} timeout={EXPAND_MS} unmountOnExit>
            <div className="mt-1 rounded p-1 m-0 mr-1 bg-blue-200" data-slot-path={filtered.slot.path} data-testid="line-filtered">
                <SlotTitle slot={filtered.slot} label={filtered.title} />
                <SortedTaskList tasks={tasks} slot={filtered.slot} />
            </div>
        </Collapse>
    </div>;
}
