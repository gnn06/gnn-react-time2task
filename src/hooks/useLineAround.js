import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useGetSnapDatesQuery } from '../features/apiSlice';
import { useFusionWeekday } from './useFusionWeekday';
import { getCurrentWeekdayId } from '../data/slot-date';
import { lineAround, lineShiftedSlots } from '../data/line-view';
import { normalizeTasks } from '../data/view-tasks';

/**
 * « Voir autour » de la vue ligne (cf. docs/line-view-spec.md) : parents et frères voisins du créneau filtré, calculés
 * une fois pour le filtre élargi (filterLineAround) et pour l'affichage. null quand l'option est sans objet : autre vue,
 * option désactivée, pas de filtre ou filtre multiple.
 * Les créneaux décalés voisins (`tomorrow + n`) viennent de toutes les tâches : un voisin existe indépendamment du filtre.
 * @param tasks toutes les tâches chargées, avant filtre
 */
export function useLineAround(tasks) {
    const { data: snapDates } = useGetSnapDatesQuery();
    const conf = useSelector(state => state.tasks.slotViewFilterConf);
    const filterSlots = useSelector(state => state.tasks.currentFilter.slots);
    const fusionWeekday = useFusionWeekday();
    const active = conf.view === 'line' && conf.around === true;
    return useMemo(() => {
        if (!active || !tasks) return null;
        const shiftedSlots = lineShiftedSlots(normalizeTasks(tasks, { fusionWeekday }));
        return lineAround(filterSlots ?? [], { levelMaxIncluded: conf.levelMaxIncluded, families: conf.families, shiftedSlots },
            getCurrentWeekdayId(snapDates), fusionWeekday);
    }, [active, tasks, filterSlots, conf.levelMaxIncluded, conf.families, snapDates, fusionWeekday]);
}
