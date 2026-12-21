import React, { useEffect } from 'react';
import { useState } from "react";
import { useSelector } from "react-redux";
import Select from 'react-select';
import Dialog from '@mui/material/Dialog';
import { Button, Paper } from '@mui/material';
import { Stack } from '@mui/material';


import { useGetSnapDatesQuery, useUpdateSnapDateMutation, useUpdateTaskMutation } from "../features/apiSlice.js";
import { useGetTasksQuery } from "../features/apiSlice.js";
import { taskShiftFilter } from '../data/task.js';
import { getSnapDateToShow, getSnapDateToSave, getSnapSlotId, getShiftCountProposal } from '../data/slot-date';
import Confirm from './Confirm'
import SlotAnimate from './slot-animation';

const options = [{ value: 'week', label: 'week'}, { value: 'month', label: 'month'}, { value: 'day', label: 'day'}]

export default function ShiftAction() {

    const [shiftDialog, setShiftDialog] = useState(false);
    const [hideErrorDialog, setHideErrorDialog] = useState(false);
    const [level, setLevel] = useState(options.find(o => o.value === 'day'));
    const [count, setCount] = useState(1);

    const userId   = useSelector(state => state.tasks.user.id);
    const activity = useSelector(state => state.tasks.currentActivity);
    
    const { data:tasksRedux } = useGetTasksQuery({userId, activity})
    const [ updateTask, { error: updateError } ] = useUpdateTaskMutation()

    const { data:snapDates, isSuccess:isSuccessSnapDates }= useGetSnapDatesQuery()    
    const [ updateSnapDate ] = useUpdateSnapDateMutation()

    const [ snapDate, setSnapDate ] = useState(getSnapDateToShow(level.value, snapDates))

    useEffect(() => {
        if (isSuccessSnapDates) {
            setSnapDate(getSnapDateToShow(level.value, snapDates))
        }
    }, [isSuccessSnapDates, level.value, snapDates])

    function onShift() {
        setCount(getShiftCountProposal(level.value, snapDate))
        setShiftDialog(true)
    }

    function handleChangeLevel(value) {
        const newSnapDate = getSnapDateToShow(value.value, snapDates)
        setLevel(value)
        setSnapDate(newSnapDate)
        setCount(getShiftCountProposal(value.value, newSnapDate))
    }

    function handleShiftCancel() {
        setShiftDialog(false)
    }

    async function handleShiftConfirm() {
        setShiftDialog(false)
        setHideErrorDialog(false)
        for (const item of shiftedTasks) {
            updateTask({id: item.id, slotExpr: item.slotExpr})
        }
        const snapDateToSave = getSnapDateToSave(level.value, snapDate, count)
        const snapSlotID = getSnapSlotId(level.value);
        updateSnapDate({id: snapSlotID, slotid: snapSlotID, date: snapDateToSave})
    }

    function handleErrorDialogConfirm() {
        setHideErrorDialog(true)
    }


    function handleDate(date) {
        setSnapDate(date.target.value)
        setCount(getShiftCountProposal(level.value, date.target.value))
    }

    function handleCount(event) {
        const value = parseInt(event.target.value, 10)
        setCount(Number.isNaN(value) || value < 1 ? 1 : value)
    }

    if (!tasksRedux) return null;

    const shiftedTasks = shiftDialog ? taskShiftFilter(tasksRedux, level.value, count) : []

    return <>
        <Button variant="outlined"
            onClick={onShift}>Démarrer Créneau ...</Button>
        { updateError && !hideErrorDialog &&
                    <Dialog open={true}>
                        <div className='p-3'>
                            <div className='text-xl mb-3'>Une erreur est survenue</div>
                            {updateError.data.message}
                            <div className='flex flex-row justify-end space-x-1 mt-5'>
                                <Button onClick={handleErrorDialogConfirm} >OK</Button>
                            </div>
                        </div>
                    </Dialog> }
        { shiftDialog && 
        <Confirm 
            titre="Confirmez-vous le décalage des tâches ?" 
            handleConfirm={handleShiftConfirm}
            handleCancel={handleShiftCancel} >
                <Stack direction="row" spacing={1}>
                    <div>
                        <label htmlFor='level' className='flex flex-row items-baseline' >Niveau de créneau à décaler : 
                            <Select className="ml-2" name="level" options={options} defaultValue={level} onChange={handleChangeLevel}/>
                        </label>
                        <label htmlFor='count' className='flex flex-row items-baseline mt-2'>Nombre de crans :
                            <input id='count' name='count' type='number' min='1' className='ml-2 w-16 border' value={count} onChange={handleCount}/>
                        </label>
                        Before / last shift : { isSuccessSnapDates && getSnapSlotId(level.value) } = { isSuccessSnapDates && <input key={level.value} value={snapDate} onChange={handleDate}/> }
                        After shift :  { isSuccessSnapDates && getSnapSlotId(level.value) } =  { isSuccessSnapDates && getSnapDateToSave(level.value, snapDate, count) }
                        <div className='mt-3'>{`${shiftedTasks.length} tâches vont être décalées de ${count} cran${count > 1 ? 's' : ''}
                            (chaque ancre du niveau choisi recule d'autant de crans, jusqu'à la période précédente ;
                            les répétitions 'every' décalent pareillement).`}</div>
                    </div>
                    <SlotAnimate/>
                </Stack>
                <Paper variant='outlined' className='p-2 mt-5'>
                    <div className="grid grid-cols-3 gap-4 overflow-auto max-h-80">
                    { shiftedTasks.map(t => (<React.Fragment key={t.id}><div>{t.title}</div><div className='font-mono'>{t.oldSlotExpr}</div><div className='font-mono'>{t.slotExpr}</div></React.Fragment>)) }
                    </div>
                </Paper>
        </Confirm> }
        </>
}