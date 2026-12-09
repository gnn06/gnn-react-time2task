import { useDispatch, useSelector } from "react-redux";
import { DndContext } from "@dnd-kit/core";
import { Panel, Group, Separator } from "react-resizable-panels";

import TaskPanel from './task-panel';
import SlotPanel from "./slot-panel";
import TaskDialog from "./task-dialog";
import { useDeleteTaskMutation, useGetTasksQuery, useUpdateTaskMutation } from "../features/apiSlice.js";
import { dragging, editTask } from "../features/taskSlice";
import { filterSlotExpr, getTaskMovePatches } from '../data/task.js';
import { slotExprAdd } from "../data/slot-expr.js";
import { Box } from "@mui/material";
import { useFusionWeekday } from "../hooks/useFusionWeekday";
import { useLineAround } from "../hooks/useLineAround";
import { filterLineAround } from "../data/line-view";

export default function TaskContainer() {
    // eslint-disable-next-line
    const userId   = useSelector(state => state.tasks.user.id);
    const activity = useSelector(state => state.tasks.currentActivity);
    const { data:tasksRedux } = useGetTasksQuery({userId, activity})
    const currentFilter = useSelector(state => state.tasks.currentFilter);
    const fusionWeekday = useFusionWeekday();
    const around = useLineAround(tasksRedux);
    const [ updateTask ] = useUpdateTaskMutation()
    const [ deleteTask ] = useDeleteTaskMutation()
    const taskToEdit  = useSelector(state => state.tasks.editTask);
    const dispatch = useDispatch()

    const onDndStart = (event) => {
      dispatch(dragging(true))
    }

    const onDnd = (event) => {
      dispatch(dragging(false))
      const source = event.active.id
      const dest   = (event.over && event.over.id) || undefined
      if (dest === undefined) return
      // drop sur une ligne de la table (cible = tâche) : réordonnancement dans la zone de tri de la ligne
      const siblings = event.over.data.current?.siblings
      if (siblings) {
        getTaskMovePatches(siblings, source, dest).forEach(patch => updateTask(patch))
        return
      }
      const task = tasksRedux.find(el => el.id === source)
      const newExpr = slotExprAdd(task.slotExpr, dest)
      updateTask({id:source, slotExpr: newExpr})
    }

    const onTaskDialogConfirm = (task) => {
      updateTask({id:task.id, title:task.title, slotExpr:task.slotExpr, activity: task.activity, status:task.status, order:task.order, 
        favorite: task.favorite, nextAction: task.nextAction, url: task.url })
      dispatch(editTask(null))
    }

    const onTaskDialogCancel = () => {
      dispatch(editTask(null))
    }

    const onTaskDialogDelete = (task) => {
      const isConfirm = window.confirm('Supprimer la tâche ?');
      if (isConfirm) {
        deleteTask(task.id)
        dispatch(editTask(null))
      }
    }

    if (tasksRedux) {
        const tasksFetched = tasksRedux.slice();
        // Vérité unique : le filtre courant décide QUELLES tâches ; les deux panneaux
        // reçoivent le même ensemble, chacun le disposant à sa façon.
        const tasksFiltered = filterSlotExpr(tasksFetched, currentFilter, fusionWeekday);
        // ÉCART voulu : « Voir autour » (option de la vue ligne) élargit le seul panneau des créneaux aux tâches des
        // parents et des frères voisins ; le panneau table garde le filtre strict (cf. docs/line-view-spec.md).
        const slotTasks = around ? filterLineAround(tasksFetched, currentFilter, around, fusionWeekday) : tasksFiltered;
        const panel1 = <SlotPanel tasks={slotTasks} around={around}/>
        const panel2 = <TaskPanel tasks={tasksFiltered}/>
        return (
          <DndContext onDragEnd={onDnd} onDragStart={onDndStart} >            
            { taskToEdit && <TaskDialog task={taskToEdit} onCancel={onTaskDialogCancel} onConfirm={onTaskDialogConfirm} onDelete={onTaskDialogDelete}/>}
            <Group orientation="horizontal" className="">
                <Panel className='' collapsible={true} minSize="20%" style={{}} >
                  {panel1}
                </Panel>
                <Separator style={{backgroundColor: "gray", width: "4px"}}  className="w-1.5 ml-1 mr-1 bg-gray-200 hover:bg-black"/>
                <Panel className='' collapsible={true} minSize="20%" style={{overflow:"visible"}}>
                  {panel2}
                </Panel>
            </Group>
          </DndContext>
        )
    }
}