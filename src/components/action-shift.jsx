import React from 'react';
import { useState } from "react";
import { useSelector } from "react-redux";
import Select from 'react-select';
import Dialog from '@mui/material/Dialog';
import { Button, Paper } from '@mui/material';
import { Stack } from '@mui/material';


import { useGetSnapDatesQuery, useUpdateSnapDateMutation, useUpdateTaskMutation } from "../features/apiSlice.js";
import { useGetTasksQuery } from "../features/apiSlice.js";
import { taskShiftFilter } from '../data/task.js';
import { getSnapDateToShow, getSnapDateToSave, getSnapSlotId, getShiftCountProposal, getShiftCountForTarget, getTargetDateForCount, normalizePeriodDate, parseShiftCount } from '../data/slot-date';
import Confirm from './Confirm'
import SlotAnimate from './slot-animation';

const options = [{ value: 'week', label: 'week'}, { value: 'month', label: 'month'}, { value: 'day', label: 'day'}]

export default function ShiftAction() {

    const [shiftDialog, setShiftDialog] = useState(false);
    const [hideErrorDialog, setHideErrorDialog] = useState(false);
    const [level, setLevel] = useState(options.find(o => o.value === 'day'));
    const [count, setCount] = useState(1);
    const [targetDate, setTargetDate] = useState("");

    const userId   = useSelector(state => state.tasks.user.id);
    const activity = useSelector(state => state.tasks.currentActivity);
    
    const { data:tasksRedux } = useGetTasksQuery({userId, activity})
    const [ updateTask, { error: updateError } ] = useUpdateTaskMutation()

    const { data:snapDates, isSuccess:isSuccessSnapDates }= useGetSnapDatesQuery()    
    const [ updateSnapDate ] = useUpdateSnapDateMutation()

    // date de départ (dernier démarrage du niveau), en lecture seule
    const snapDate = getSnapDateToShow(level.value, snapDates)

    /** N proposé et date cible correspondante, pour un niveau (à l'ouverture et au changement de niveau). */
    function proposeFor(levelID) {
        const levelSnapDate = getSnapDateToShow(levelID, snapDates)
        const proposed = getShiftCountProposal(levelID, levelSnapDate)
        setCount(proposed)
        setTargetDate(getSnapDateToSave(levelID, levelSnapDate, proposed))
    }

    function onShift() {
        proposeFor(level.value)
        setShiftDialog(true)
    }

    function handleChangeLevel(value) {
        setLevel(value)
        proposeFor(value.value)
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
        const snapSlotID = getSnapSlotId(level.value);
        updateSnapDate({id: snapSlotID, slotid: snapSlotID, date: targetDate})
    }

    function handleErrorDialogConfirm() {
        setHideErrorDialog(true)
    }


    function handleTargetDate(event) {
        if (event.target.value === "") return
        const target = normalizePeriodDate(level.value, event.target.value)
        setTargetDate(target)
        setCount(getShiftCountForTarget(level.value, snapDate, target))
    }

    function handleCount(event) {
        const newCount = parseShiftCount(event.target.value)
        setCount(newCount)
        setTargetDate(getTargetDateForCount(level.value, snapDate, newCount, targetDate))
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
                            <input id='count' name='count' type='number' min='0' className='ml-2 w-16 border' value={count} onChange={handleCount}/>
                            <span className='ml-2 text-sm text-gray-500'>0 : enregistre la date cible sans décaler les tâches</span>
                        </label>
                        { isSuccessSnapDates && <>
                            <div className='mt-2'>Dernier démarrage : {getSnapSlotId(level.value)} = <span data-testid='shift-snap-date'>{snapDate}</span></div>
                            <label htmlFor='target-date' className='flex flex-row items-baseline mt-2'>Date cible : {getSnapSlotId(level.value)} =
                                <input id='target-date' name='target-date' className='ml-2 border'
                                    type={level.value === 'month' ? 'month' : 'date'}
                                    value={targetDate} disabled={snapDate === ""} onChange={handleTargetDate}/>
                            </label>
                        </> }
                        <div className='mt-3'>{count === 0
                            ? 'Aucune tâche ne sera décalée : seule la date cible sera enregistrée.'
                            : `${shiftedTasks.length} tâches vont être décalées de ${count} cran${count > 1 ? 's' : ''}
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