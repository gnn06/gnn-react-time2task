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
import { findTaskBySlotExpr, keepTasksOnFilteredSlot, taskCompareOrder } from "../data/task";
import { SlotPath } from "../data/slot-path";
import { slotHasImpreciseIcon, fusedDayLabel } from "../data/slot-view";
import { getDisplayDate, isDateShownInTitle } from "../data/slot-date";
import { useGetSnapDatesQuery } from "../features/apiSlice";
import { useDayEquivalence } from "../hooks/useDayEquivalence";

/**
 * @param tasks toutes les tâches : la case calcule elle-même les siennes (vue list, à migrer)
 * @param placedTasks tâches déjà placées dans la case par le pipeline des vues (vue tree, cf. placeTasks) ;
 *   prioritaire sur tasks. ÉCART TEMPORAIRE : deux sources tant que la vue list n'est pas migrée.
 */
export default function Slot({slot, tasks, placedTasks}) {
    const dispatch = useDispatch();
    const selectedTaskLst = useSelector(state => state.tasks.selectedTaskId)
    const selected = useSelector(state => state.tasks.selectedSlotId).some(slotId => slotId === (slot?.id));
    const filterPaths = useSelector(state => state.tasks.currentFilter.slots);
    const dayEquivalence = useDayEquivalence();
    const { data: snapDates, isSuccess: snapDatesReady } = useGetSnapDatesQuery();
    const { isOver, setNodeRef: setNodeRefDrop, active } = useDroppable({ id: slot?.path ?? "" })

    if (!slot) return null;

    const { id, start, end, inner } = slot;
    
    // Placement par bubbling seul : la tâche va dans le slot le plus précis qui la
    // contient et qui existe dans la vue ; sinon elle remonte. Le filtre courant a déjà
    // restreint l'ensemble en amont (vérité unique), donc pas de gating par slot ici.
    // TEMPORAIRE : includeRepeat=false → chaque tâche répétée n'apparaît qu'une fois.
    // Filtre créneau actif : une tâche multiple n'apparaît qu'aux slots du créneau filtré.
    // Fusion today (T6) : le placement applique la table, une tâche today va dans la case de son weekday (et
    // inversement) et quitte les cases parentes ; chaque vue a retiré ses cases en double. Table vide sans fusion.
    const tasksInSlot = (placedTasks ?? keepTasksOnFilteredSlot(findTaskBySlotExpr(tasks, slot, false, dayEquivalence), slot, filterPaths, dayEquivalence))
        // need to reorder tasks byb order because task order is affected by multi slots
        .slice().sort(taskCompareOrder);
    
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

    const isTargetVisible = filterPaths?.includes(slot.path)
    const targetClassName = (isTargetVisible ? "visible" : ( active !== null ? "invisible" : "invisible group-hover:visible"))

    const tmpPath = filterPaths?.[0] || "this_month this_week"

    const dropProps = { 
        ref: setNodeRefDrop, 
        className: " flex flex-row "
                    + (isOver ? "bg-blue-500" : "") + " "
                    + ((active !== null || slot.path === tmpPath) ? "visible" : "invisible group-hover:visible")
    }
    const level = new SlotPath(slot.path).getLevel();
    const showImpreciseIcon = slotHasImpreciseIcon(slot.path, level);

    return <React.Fragment>        
            <div className={"group " + slotStyle} data-slot-path={slot.path}>
                <div className="flex flex-row">
                    <SlotTitle slot={slot} label={fusedDayLabel(slot, dayEquivalence)} date={(snapDatesReady && getDisplayDate(slot, snapDates)) || ""} dateInline={isDateShownInTitle(slot)}/>
                    <IconButton className={targetClassName} onClick={onSlot}><TargetIcon /></IconButton>
                    <CollapseButton slot={slot}/>
                </div>
                
                {start != null && end != null && <div className="time text-xs">{start} - {end}</div>}
                <SortedTaskList tasks={tasksInSlot} slot={slot} showImpreciseIcon={showImpreciseIcon} />
                <div {...dropProps}  >
                    <div className="" >
                        { level <= 2 && "Déposer une tâche ici !" }
                        { level > 2  && "Déposer ici !" }
                    </div>
                </div>
            </div>
    </React.Fragment>
}
