import { useDispatch, useSelector } from "react-redux";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities"

import { IconButton } from "@mui/material";
import DragIcon from '@mui/icons-material/DragIndicator';
import TargetIcon from '@mui/icons-material/AdsClick';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';

import './task.css'

import InputEdit from "./edit-input.jsx";
import StatusInput from './status-input.jsx'
import ActivityInput from "./activity-input.jsx";
import SyntaxInputWithSelection from "./syntax-input-select.jsx";
import SlotSelectionButton from "./slot-selection-button.jsx";
import FavoriteToggle from "./favorite-toggle";
import IconButtonLink from "./icon-button-link.jsx";

import { editTask, setFilterTaskId, selectTask as selectTaskAction } from "../features/taskSlice";
import { useUpdateTaskMutation, useGetSnapDatesQuery } from "../features/apiSlice";

import { getSlotIdAndKeywords } from "../data/slot-id.js";
import { isTaskUnique, isTaskMulti, isTaskRepeat, getTaskNextSlotLabel, getTaskMovePatches } from "../data/task.js";


/**
 * @param siblings tâches de la zone de tri de cette ligne (le groupe affiché) : sert de cible de drop pour réordonner
 */
export default function TaskRow({ task, siblings = [] }) {

    const dispatch = useDispatch();
    const [ updateTask ] = useUpdateTaskMutation()
    const { data: snapDates } = useGetSnapDatesQuery()
    const filterTaskId = useSelector(state => state.tasks.currentFilter.taskId);
    const selected = useSelector(state => state.tasks.selectedTaskId).some(taskId => taskId === task.id);

    const { attributes, listeners, setNodeRef, transform, isDraggingn, active } = useDraggable({ id: task.id })
    // la ligne est aussi une cible de drop pour réordonner ; siblings voyage dans data pour que le drop
    // (task-container) applique la même zone de tri que le surlignage
    const { isOver, setNodeRef: setNodeRefDrop } = useDroppable({ id: task.id, data: { siblings } })
    const isReorderTarget = isOver && active && getTaskMovePatches(siblings, active.id, task.id).length > 0
    const myClassName = 'rounded p-1 my-1 hover:bg-gray-100' + (isReorderTarget ? ' bg-blue-200' : '');

    const style = {
        transform: CSS.Translate.toString(transform),
    }

    const handleSave = (slotExpr) => {
        updateTask({id:task.id, slotExpr})
    }

    const handleTarget = () => {
        if (filterTaskId) {
            dispatch(setFilterTaskId(undefined));
        } else {
            dispatch(setFilterTaskId(task.id));
        }
    }

    const isDraggingCurrent = active?.id === task.id

    const handleEdit = () => {
        dispatch(editTask(task))
    }

    // handlers internalisés (plus besoin de props externes)
    const onTitleChange = (event) => {
        const title = event.target.value;
        updateTask({ id: task.id, title });
    }

    const onNextActionChange = (event) => {
        const nextAction = event.target ? event.target.value : event;
        updateTask({ id: task.id, nextAction, url: task.url, favorite: task.favorite });
    }

    const onActivityChange = (activity) => {
        if (activity === '' || activity === null) { activity = null } else { activity = Number(activity) }
        updateTask({ id: task.id, activity });
    }

    const onStatusChange = (status) => {
        updateTask({ id: task.id, status });
    }

    const onToggleFavorite = async () => {
        // need to send nextAction and url to avoid clearing them
        updateTask({ id: task.id, favorite: !task.favorite, nextAction: task.nextAction, url: task.url });
    }

    return <tr ref={setNodeRefDrop} className={myClassName } style={style}>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}} ><DragIcon  ref={setNodeRef} {...listeners} {...attributes}/>
                    {isDraggingCurrent && <div className="fixed mt-4 p-2 w-40 bg-blue-500 rounded z-1000">Déposez cette tâche sur le créneau où elle doit être réalisée.</div>}</td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}><InputEdit key={task ? task.title : 'null'} defaultValue={task && task.title} saveHandler={onTitleChange} className="w-full" placeHolder="Titre"/></td>
                <td style={{ width: "1%", textAlign: 'center',border:'1px dashed rgb(156 163 175 / 1)' }}>
                    { task.url && <IconButtonLink href={task?.url} fontSize="small"  /> }
                </td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}><InputEdit key={task ? task.nextAction ?? 'null-next' : 'null'} defaultValue={task && task.nextAction} saveHandler={onNextActionChange} className="w-full" placeHolder="Prochaine action"/></td>
                <td style={{width: "1%" /* width: 1% to prevent the column from widening unnecessarily */, border:'1px dashed rgb(156 163 175 / 1)'   }} >
                    <FavoriteToggle favorite={task.favorite} onToggle={onToggleFavorite} size={24} />
                </td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}><ActivityInput activity={task.activity} saveHandler={(value) => onActivityChange(value)} isInline={true}/></td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}><StatusInput key={task.status} task={task} saveHandler={onStatusChange} isInline={true}/></td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}>{getTaskNextSlotLabel(task, snapDates)}</td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}><SlotSelectionButton task={task} handleSave={handleSave} withText={true}/>
                    {task.id && <IconButton onClick={handleTarget} sx={{padding:0, marginLeft:1}}><TargetIcon  /></IconButton>}</td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}>{task && isTaskMulti(task)                        && <span className="font-bold">M</span>}
                    {task && !isTaskMulti(task) && isTaskUnique(task) && <span className="font-bold">1</span>}
                    {task && !isTaskMulti(task) && isTaskRepeat(task) && <span className="font-bold">R</span>}
                    {task && !task.slotExpr                           && <span className="font-bold">E</span>}</td>
                <td style={{border:'1px dashed rgb(156 163 175 / 1)'}}>
                    <IconButton onClick={handleEdit} aria-label="éditer-tâche" sx={{padding:0}}><MoreHorizIcon/></IconButton>
                </td>
            </tr>
            
    
}