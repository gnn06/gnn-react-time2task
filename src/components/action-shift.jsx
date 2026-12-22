import React from 'react';
import { useState } from "react";
import { useSelector } from "react-redux";
import Dialog from '@mui/material/Dialog';
import { Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';


import { useGetSnapDatesQuery, useUpdateSnapDateMutation, useUpdateTaskMutation } from "../features/apiSlice.js";
import { useGetTasksQuery } from "../features/apiSlice.js";
import { taskShiftFilter } from '../data/task.js';
import { getSnapDateToShow, getSnapDateToSave, getSnapSlotId, getShiftCountProposal, getShiftCountForTarget, getTargetDateForCount, normalizePeriodDate, parseShiftCount } from '../data/slot-date';
import Confirm from './Confirm'
import SlotAnimate from './slot-animation';

const options = [{ value: 'week', label: 'week'}, { value: 'month', label: 'month'}, { value: 'day', label: 'day'}]
const dateFieldProps = { inputLabel: { shrink: true } }

export default function ShiftAction() {

    const [shiftDialog, setShiftDialog] = useState(false);
    const [hideErrorDialog, setHideErrorDialog] = useState(false);
    const [level, setLevel] = useState('day');
    const [count, setCount] = useState(1);
    const [targetDate, setTargetDate] = useState("");

    const userId   = useSelector(state => state.tasks.user.id);
    const activity = useSelector(state => state.tasks.currentActivity);
    
    const { data:tasksRedux } = useGetTasksQuery({userId, activity})
    const [ updateTask, { error: updateError } ] = useUpdateTaskMutation()

    const { data:snapDates, isSuccess:isSuccessSnapDates }= useGetSnapDatesQuery()    
    const [ updateSnapDate ] = useUpdateSnapDateMutation()

    // date de départ (dernier démarrage du niveau), en lecture seule
    const snapDate = getSnapDateToShow(level, snapDates)

    /** N proposé et date cible correspondante, pour un niveau (à l'ouverture et au changement de niveau). */
    function proposeFor(levelID) {
        const levelSnapDate = getSnapDateToShow(levelID, snapDates)
        const proposed = getShiftCountProposal(levelID, levelSnapDate)
        setCount(proposed)
        setTargetDate(getSnapDateToSave(levelID, levelSnapDate, proposed))
    }

    function onShift() {
        proposeFor(level)
        setShiftDialog(true)
    }

    function handleChangeLevel(event) {
        setLevel(event.target.value)
        proposeFor(event.target.value)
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
        const snapSlotID = getSnapSlotId(level);
        updateSnapDate({id: snapSlotID, slotid: snapSlotID, date: targetDate})
    }

    function handleErrorDialogConfirm() {
        setHideErrorDialog(true)
    }


    function handleTargetDate(event) {
        if (event.target.value === "") return
        const target = normalizePeriodDate(level, event.target.value)
        setTargetDate(target)
        setCount(getShiftCountForTarget(level, snapDate, target))
    }

    function handleCount(event) {
        const newCount = parseShiftCount(event.target.value)
        setCount(newCount)
        setTargetDate(getTargetDateForCount(level, snapDate, newCount, targetDate))
    }

    if (!tasksRedux) return null;

    const shiftedTasks = shiftDialog ? taskShiftFilter(tasksRedux, level, count) : []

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
                <Stack direction="row" spacing={3} sx={{ mt: 1 }}>
                    <Stack spacing={2} sx={{ width: 320, flexShrink: 0 }}>
                        <TextField select size="small" label="Niveau de créneau à décaler" value={level} onChange={handleChangeLevel}>
                            { options.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>) }
                        </TextField>
                        { isSuccessSnapDates && <>
                            <TextField size="small" label={`Dernier démarrage (${getSnapSlotId(level)})`} value={snapDate}
                                type={level === 'month' ? 'month' : 'date'}
                                slotProps={{ ...dateFieldProps, input: { readOnly: true } }}/>
                            <TextField size="small" id='target-date' label={`Date cible (${getSnapSlotId(level)})`}
                                type={level === 'month' ? 'month' : 'date'}
                                value={targetDate} disabled={snapDate === ""} onChange={handleTargetDate}
                                slotProps={dateFieldProps}/>
                        </> }
                        <TextField size="small" id='count' label="Nombre de crans" type="number" value={count} onChange={handleCount}
                            helperText="0 : enregistre la date cible sans décaler les tâches"
                            slotProps={{ htmlInput: { min: 0 } }}/>
                    </Stack>
                    <SlotAnimate/>
                </Stack>
                {/* hauteurs fixes (message sur 2 lignes, aperçu à défilement) : la boîte, centrée, ne change pas de
                    hauteur quand N ou la date cible changent */}
                <Typography variant="body2" sx={{ mt: 3, minHeight: '3em' }}>{count === 0
                            ? 'Aucune tâche ne sera décalée : seule la date cible sera enregistrée.'
                            : `${shiftedTasks.length} tâches vont être décalées de ${count} cran${count > 1 ? 's' : ''}
                            (chaque ancre du niveau choisi recule d'autant de crans, jusqu'à la période précédente ;
                            les répétitions 'every' décalent pareillement).`}</Typography>
                <Paper variant='outlined' sx={{ p: 2, mt: 2, height: 320, overflow: 'auto' }}>
                    { shiftedTasks.length > 0
                        ? <div className="grid grid-cols-3 gap-4">
                            { shiftedTasks.map(t => (<React.Fragment key={t.id}><div>{t.title}</div><div className='font-mono'>{t.oldSlotExpr}</div><div className='font-mono'>{t.slotExpr}</div></React.Fragment>)) }
                          </div>
                        : <Typography variant="body2" color="text.secondary">Aucune tâche à décaler</Typography> }
                </Paper>
        </Confirm> }
        </>
}