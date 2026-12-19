import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconButton } from "@mui/material";
import TargetIcon from '@mui/icons-material/AdsClick';
import {useDroppable} from '@dnd-kit/core';

import './slot.css';
import SlotTitle from "./slot-title";
import CollapseButton from "./collapse-button";
import { selectSlot, setFilterSlot } from "../features/taskSlice";

import { SortedTaskList } from "./sorted-task-list";
import { taskCompareOrder } from "../data/task";
import { SlotPath } from "../data/slot-path";
import { fusedDayLabel } from "../data/slot-view";
import { isSlotEqual } from "../data/slot-expr";
import { getDisplayDate, isDateShownInTitle } from "../data/slot-date";
import { useGetSnapDatesQuery } from "../features/apiSlice";
import { useFusionWeekday } from "../hooks/useFusionWeekday";

/**
 * @param placedTasks tâches déjà placées dans la case par le pipeline des vues (cf. placeTasks, docs/vue-refactor.md)
 * @param collapsible affiche le bouton de repli ; seule la vue tree applique le repli (cf. docs/slot-view-spec.md)
 * @param readOnly case factice (aperçu sans filtre de la vue ligne) : ni cible de dépôt, ni bouton cible
 * @param impreciseTasks tâches posées sur la case, à marquer « imprécises » (impreciseTasksAt, calculé au placement)
 */
export default function Slot({slot, placedTasks, collapsible = false, readOnly = false, impreciseTasks = []}) {
    const dispatch = useDispatch();
    const selectedTaskLst = useSelector(state => state.tasks.selectedTaskId)
    const selected = useSelector(state => state.tasks.selectedSlotId).some(slotId => slotId === (slot?.id));
    const filterPaths = useSelector(state => state.tasks.currentFilter.slots);
    const fusionWeekday = useFusionWeekday();
    const { data: snapDates, isSuccess: snapDatesReady } = useGetSnapDatesQuery();
    const { isOver, setNodeRef: setNodeRefDrop, active } = useDroppable({ id: slot?.path ?? "", disabled: readOnly })

    if (!slot) return null;

    const { id, start, end, inner } = slot;
    
    // tâches réordonnées : l'ordre d'arrivée dépend des créneaux multiples
    const tasksInSlot = placedTasks.slice().sort(taskCompareOrder);
    
    const onSlotClick = e => {
        const slotId = slot.id;
        dispatch(
            selectSlot(slotId)
        );
    }
    let slotStyle = "rounded p-1 m-0 mr-1 ";
    if (selected) {
        slotStyle += "bg-gray-400 ";
    } else {
        slotStyle += "bg-blue-200 ";
    }
    if (selected) {
        slotStyle += "hover:bg-gray-300 ";
    } else {
        slotStyle += "hover:bg-blue-100 ";
    }
    const onSlot = (event) => {
        dispatch(setFilterSlot(slot.path));
    }

    // Comparaison sur le chemin localisé : le filtre peut être enregistré sous forme courte (`today`) et la case
    // sous son chemin complet (vue ligne), ou l'inverse. Sans équivalence today (cf. ÉCART CONNU de setFilterSlot).
    const isTargetVisible = filterPaths?.some(filterPath => isSlotEqual(filterPath, slot.path)) ?? false
    const targetClassName = (isTargetVisible ? "visible" : ( active !== null ? "invisible" : "invisible group-hover:visible"))

    const tmpPath = filterPaths?.[0] || "this_month this_week"

    const dropProps = { 
        ref: setNodeRefDrop, 
        className: " flex flex-row "
                    + (isOver ? "bg-blue-500" : "") + " "
                    + ((active !== null || isSlotEqual(slot.path, tmpPath)) ? "visible" : "invisible group-hover:visible")
    }
    const level = new SlotPath(slot.path).getLevel();

    return <React.Fragment>        
            <div className={"group " + slotStyle} data-slot-path={slot.path}>
                <div className="flex flex-row">
                    <SlotTitle slot={slot} label={fusedDayLabel(slot, fusionWeekday)} date={(snapDatesReady && getDisplayDate(slot, snapDates)) || ""} dateInline={isDateShownInTitle(slot)}/>
                    {!readOnly && <IconButton className={targetClassName} onClick={onSlot}><TargetIcon /></IconButton>}
                    {collapsible && <CollapseButton slot={slot}/>}
                </div>
                
                {start != null && end != null && <div className="time text-xs">{start} - {end}</div>}
                <SortedTaskList tasks={tasksInSlot} impreciseTasks={impreciseTasks} />
                {!readOnly && <div {...dropProps}  >
                    <div className="" >
                        { level <= 2 && "Déposer une tâche ici !" }
                        { level > 2  && "Déposer ici !" }
                    </div>
                </div>}
            </div>
    </React.Fragment>
}
