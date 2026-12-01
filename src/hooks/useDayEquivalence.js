import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useGetSnapDatesQuery } from '../features/apiSlice';
import { getDayEquivalence } from '../data/slot-date';

/**
 * Table de fusion today ({ today: 'mercredi', tomorrow: 'jeudi' }) à passer au filtre créneau et aux règles
 * d'affichage qui en dépendent. Vide quand la fusion est désactivée (réglage mergeToday de la conf de vue)
 * ou que les snapDates ne sont pas chargées.
 */
export function useDayEquivalence() {
    const { data: snapDates } = useGetSnapDatesQuery();
    const mergeToday = useSelector(state => state.tasks.slotViewFilterConf?.mergeToday === true);
    return useMemo(() => (mergeToday ? getDayEquivalence(snapDates) : {}), [snapDates, mergeToday]);
}
