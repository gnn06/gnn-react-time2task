import { useMemo } from 'react';
import { useGetSnapDatesQuery } from '../features/apiSlice';
import { getDayEquivalence } from '../data/slot-date';

// TEMPORAIRE (fusion today, étape 2) : activation en dur, remplacée par un réglage dans l'interface à l'étape 5.
export const FUSION_TODAY_ENABLED = true;

/**
 * Table de fusion today ({ today: 'mercredi', tomorrow: 'jeudi' }) à passer au filtre créneau et aux règles
 * d'affichage qui en dépendent. Vide quand la fusion est désactivée ou que les snapDates ne sont pas chargées.
 */
export function useDayEquivalence() {
    const { data: snapDates } = useGetSnapDatesQuery();
    return useMemo(() => (FUSION_TODAY_ENABLED ? getDayEquivalence(snapDates) : {}), [snapDates]);
}
