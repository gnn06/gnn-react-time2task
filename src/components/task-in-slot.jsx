import React from "react";
import { useDispatch, useSelector } from "react-redux";
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import UniqueIcon from '@mui/icons-material/LooksOneOutlined';
import FileDownloadOffIcon from '@mui/icons-material/FileDownloadOff';
import PushPinIcon from '@mui/icons-material/PushPin';
import RepeatIcon from '@mui/icons-material/Repeat';
import AltRouteIcon from '@mui/icons-material/AltRoute';
import { IconButton, Tooltip } from "@mui/material";
import Color from 'color';

import './task.css'
import SlotSelectionButton from "./slot-selection-button";
import FavoriteToggle from "./favorite-toggle";
import { editTask } from "../features/taskSlice";
import { useGetActivitiesQuery, useUpdateTaskMutation } from "../features/apiSlice";

import { isTaskUnique, isTaskRepeat, taskHasRelatifParentDay, taskSlotsOutsideFilter } from '../data/task.js'
import { getActivityColor } from "./ui-helper";
import { STATUS_LST } from "./task-status";
import IconButtonLink from "./icon-button-link";
import { useDayEquivalence } from "../hooks/useDayEquivalence";

/**
 * @param showSlotExpr affiche l'expression de créneau de la tâche (zone « Autres créneaux » de la vue ligne : on y
 *   voit pourquoi la tâche n'a pas de case)
 */
export default function TaskInSlot({task, isImprecise = false, showSlotExpr = false}) {

    const { data } = useGetActivitiesQuery()
    const [ updateTask ] = useUpdateTaskMutation()
    const dispatch = useDispatch()

    const activityBgColor = getActivityColor(task.activity, data) || 'rgb(187 247 208)'
    const activityTextColor = Color(activityBgColor).luminosity() > 0.5 ? 'black' : 'white'

    //const colorTail  = STATUS_LST.find(item => item.value === task.status).colorTail;

    const isUnique = isTaskUnique(task)
    const effectiveTask = task.originalSlotExpr ? { ...task, slotExpr: task.originalSlotExpr } : task
    const isFixed = taskHasRelatifParentDay(effectiveTask)
    const isRepeat = isTaskRepeat(effectiveTask)
    // Filtre créneau actif : une tâche multiple n'est affichée qu'au créneau filtré ; on signale ses autres créneaux.
    const filterSlots = useSelector(state => state.tasks.currentFilter.slots)
    const dayEquivalence = useDayEquivalence()
    const otherSlots = taskSlotsOutsideFilter(task, filterSlots, dayEquivalence)

    const onSlotSelectionConfirm = (slotExpr) => {
        updateTask({id:task.id, slotExpr})
    }

    const handleEditTask = () => {
        dispatch(editTask(task))
    }

    const onToggleFavorite = async () => {
        // need to send nextAction and url to avoid clearing them
        updateTask({ id: task.id, favorite: !task.favorite, nextAction: task.nextAction, url: task.url });
    }

    const statusColor  = STATUS_LST.find(item => item.value === task.status)?.color || "";

    // use style for color styling => avoid using tailwindcss color
    return <>
        <div className="rounded p-1 my-1   " style={{background: activityBgColor, color: activityTextColor}}>
            {/* Set the height to prevent changes if the icon is present. */}
            <div className="flex flex-row items-center"  >
                <div className="grow">
                    {task.title}
                    { task.url && <IconButtonLink href={task.url} fontSize="small" color={activityTextColor} /> }
                    </div>
                
                { isFixed     && <PushPinIcon data-testid="fixed-slot-icon" sx={{ fontSize: 16, color: activityTextColor, opacity: 0.6 }} /> }
                { isImprecise && <FileDownloadOffIcon sx={{ fontSize: 18, color: activityTextColor, opacity: 0.6 }} /> }
                { isRepeat    && <Tooltip title="tâche répétitive"><RepeatIcon data-testid="repeat-slot-icon" role="img" aria-hidden={false} sx={{ fontSize: 18, color: activityTextColor, opacity: 0.6 }} /></Tooltip> }
                { otherSlots.length > 0 && <Tooltip title={`aussi sur : ${otherSlots.join(', ')}`}><AltRouteIcon data-testid="other-slots-icon" role="img" aria-hidden={false} sx={{ fontSize: 18, color: activityTextColor, opacity: 0.6 }} /></Tooltip> }
                <FavoriteToggle favorite={task.favorite} onToggle={onToggleFavorite} size={24} color={activityTextColor} />
            </div>
            { showSlotExpr && <div data-testid="task-slot-expr" className="text-xs opacity-75">{effectiveTask.slotExpr}</div> }
            <div className="italic">{task.nextAction} </div>
            <div className="flex flex-row items-center"  >
                <div className="grow">
                    <span className="p-1 "  style={{background: statusColor}}>{task.status}</span>
                </div>                
                
                <SlotSelectionButton style={{background: activityBgColor, color: activityTextColor}} task={task} handleSave={onSlotSelectionConfirm} />
                <IconButton style={{background: activityBgColor, color: activityTextColor}} onClick={handleEditTask}><MoreHorizIcon  /></IconButton>
            </div>            
        </div>
    </>;
}