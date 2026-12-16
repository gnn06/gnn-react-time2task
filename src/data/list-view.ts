// Étapes B et D du pipeline de la vue list (cf. docs/vue-refactor.md) : B construit les cases à partir de la conf
// et du jour courant ; D les dispose sur l'axe Past / Present / Future. Les étapes A (normalizeTasks) et C
// (placeTasks) sont communes aux vues.
import { getSlotIdLevel, SLOTIDS_BY_LEVEL } from './slot-id';
import { CURRENT_WEEK_PATH, daySlotIdsHiddenByFusion, getHourSlotsForRow, getSlotsForRow, rollingDaySlots, Slot, SlotViewConf, weekdayTense } from './slot-view';
import { FusionWeekday } from './view-tasks';
import { hasTasks } from './view-placement';

const WEEKDAY_IDS: string[] = SLOTIDS_BY_LEVEL['3'];

/** Case qui n'affiche pas d'enfants. */
const closedCell = (id: string, path: string): Slot => ({ id, path, inner: [], closed: true });
const hourCells = (dayPath: string): Slot[] => ['matin', 'aprem'].map(hour => ({ id: hour, path: `${dayPath} ${hour}`, inner: [] }));

/**
 * Jours de la semaine courante : today - 1 (la veille), today (avec matin/aprem), tomorrow, puis les weekdays dans l'ordre du calendrier,
 * sauf ceux retirés par la fusion today (la vue list conserve rollingDays). Seuls today et le weekday présent ont
 * des cases heure : un jour passé ou futur garde ses tâches heure dans sa case jour.
 */
function currentWeekDays(currentWeekday: string | null, fusionWeekday?: FusionWeekday): Slot[] {
    const [yesterday, today, tomorrow] = rollingDaySlots();
    const hidden = daySlotIdsHiddenByFusion(fusionWeekday, 'rollingDays');
    const weekdays = WEEKDAY_IDS
        .filter(id => weekdayTense(id, currentWeekday) !== null && !hidden.includes(id))
        .map(id => {
            const path = `${CURRENT_WEEK_PATH} ${id}`;
            return weekdayTense(id, currentWeekday) === 'present' ? { id, path, inner: hourCells(path) } : closedCell(id, path);
        });
    return [closedCell(yesterday.id, yesterday.path), today, closedCell(tomorrow.id, tomorrow.path), ...weekdays];
}

/** Niveau max : les cases du dernier niveau affiché perdent leurs enfants et sont fermées. */
function closeAtLevel(slots: Slot[], levelMax: number | null): Slot[] {
    if (!levelMax) return slots;
    return slots.map(slot => getSlotIdLevel(slot.id) >= levelMax
        ? { ...slot, inner: [], closed: true }
        : { ...slot, inner: closeAtLevel(slot.inner, levelMax) });
}

/**
 * Étape B : cases de la vue list, sans tâches. Mois courant (semaine courante avec ses jours, semaine suivante) et
 * mois suivant. La vue list ignore le repli : next_week et next_month n'ont pas d'enfants mais restent ouverts, une
 * tâche peut y créer sa case semaine.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates))
 */
export function buildListGrid(conf: Pick<SlotViewConf, 'levelMaxIncluded'>, currentWeekday: string | null, fusionWeekday?: FusionWeekday): Slot[] {
    const grid: Slot[] = [
        { id: 'this_month', path: 'this_month', inner: [
            { id: 'this_week', path: CURRENT_WEEK_PATH, inner: currentWeekDays(currentWeekday, fusionWeekday) },
            { id: 'next_week', path: 'this_month next_week', inner: [] },
        ] },
        { id: 'next_month', path: 'next_month', inner: [] },
    ];
    return closeAtLevel(grid, conf.levelMaxIncluded);
}

const COLUMNS = ['past', 'present', 'future'];

export interface ListCell {
    testId: string,
    /** Cases empilées dans la cellule (plusieurs en Past/Future), aucune pour une cellule vide. */
    slots: Slot[],
}

export interface ListRow {
    key: string,
    testId: string,
    /** Clé du libellé de ligne (cf. rowLabel). */
    titleKey: string,
    /** Toujours trois cellules : Past, Present, Future. */
    cells: ListCell[],
}

const listRow = (key: string, titleKey: string, columns: Slot[][]): ListRow => ({
    key, testId: `row-${key}`, titleKey,
    cells: columns.map((slots, i) => ({ testId: `lcell-${key}-${COLUMNS[i]}`, slots })),
});
const present = (slot: Slot | null | undefined): Slot[] => slot ? [slot] : [];
const hourColumns = (day: Slot): Slot[][] => getHourSlotsForRow(day).map(present);
const axisColumns = (slots: Slot[]): Slot[][] => {
    const [past, current, future] = getSlotsForRow(slots);
    return [present(past), present(current), future];
};

/**
 * Étape D : lignes de la vue list, de la plus fine à la plus large (heure, jour, semaine, mois), chacune sur les
 * colonnes Past / Present / Future. rollingDays est la famille principale : ses lignes s'affichent toujours, la
 * veille (today - 1, en Past) seulement si elle porte une tâche.
 * weekDays est secondaire : un weekday passé ou futur ne s'affiche que s'il porte une tâche (Past du plus récent
 * au plus ancien), sa ligne heure seulement si une de ses cases porte une tâche.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates))
 */
export function layoutList(grid: Slot[], tasksByPath: Map<string, unknown[]>, currentWeekday: string | null): { rows: ListRow[] } {
    const weeks = grid.flatMap(month => month.inner);
    const hourRows: ListRow[] = [];
    const dayRows: ListRow[] = [];

    const currentWeek = weeks.find(week => week.path === CURRENT_WEEK_PATH);
    if (currentWeek && !currentWeek.closed) {
        const day = (id: string) => currentWeek.inner.find(d => d.id === id);
        const weekdays = currentWeek.inner.filter(d => WEEKDAY_IDS.includes(d.id));
        const byTense = (tense: string) => weekdays.filter(d => weekdayTense(d.id, currentWeekday) === tense);
        const withTasks = (slots: Slot[]) => slots.filter(slot => hasTasks(slot, tasksByPath));
        const past = withTasks(byTense('past')).reverse();
        const [presentDay] = byTense('present');
        const future = withTasks(byTense('future'));
        const today = day('today');

        if (today && !today.closed) {
            hourRows.push(listRow('rolling-heure', 'rollingHours', hourColumns(today)));
            if (presentDay && !presentDay.closed && presentDay.inner.some(hour => hasTasks(hour, tasksByPath))) {
                hourRows.push(listRow('weekdays-heure', 'weekHours', hourColumns(presentDay)));
            }
        }
        // la veille, jour passé, ne s'affiche que si elle porte une tâche (comme les weekdays passés)
        dayRows.push(listRow('rolling-jour', 'rollingDays', [withTasks(present(day('today - 1'))), present(today), present(day('tomorrow'))]));
        if (past.length > 0 || presentDay || future.length > 0) {
            dayRows.push(listRow('weekdays-jour', 'weekDays', [past, present(presentDay), future]));
        }
    }

    const genericRows = [
        ...(weeks.length > 0 ? [listRow('gen-2', 'semaine', axisColumns(weeks))] : []),
        listRow('gen-1', 'mois', axisColumns(grid)),
    ];
    return { rows: [...hourRows, ...dayRows, ...genericRows] };
}
