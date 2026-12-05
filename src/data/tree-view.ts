// Étapes B et D du pipeline de la vue tree (cf. docs/vue-refactor.md) : B construit les cases à partir de la conf
// seule ; D les met en page. L'étape C (placement des tâches) est commune aux vues : cf. view-placement.ts.
import { SLOTIDS_BY_LEVEL } from './slot-id';
import { CURRENT_WEEK_PATH, daySlotIdsHiddenByFusion, getRollingDayColumnId, relativePresentDayPickerSlots, slotViewFilter, Slot, SlotViewConf } from './slot-view';
import { DayEquivalence } from './view-tasks';

const HOUR_LEVEL = 4;

/**
 * Section rollingDays : today/tomorrow sous la semaine courante, si elle est dépliée, sauf les jours retirés par la
 * fusion today (la vue tree conserve weekDays). Ils portent matin/aprem quand le niveau heure est affiché.
 */
function addRollingDays(slots: Slot[], conf: SlotViewConf, dayEquivalence?: DayEquivalence): Slot[] {
    const hidden = daySlotIdsHiddenByFusion(dayEquivalence, 'weekDays');
    const withHours = !conf.levelMaxIncluded || conf.levelMaxIncluded >= HOUR_LEVEL;
    return slots.map(slot => {
        if (slot.path !== CURRENT_WEEK_PATH) return { ...slot, inner: addRollingDays(slot.inner, conf, dayEquivalence) };
        if (slot.closed) return slot;
        const rolling = relativePresentDayPickerSlots()
            .filter(day => !hidden.includes(day.id))
            .map(day => withHours ? day : { ...day, inner: [] });
        return { ...slot, inner: [...rolling, ...slot.inner] };
    });
}

/**
 * Étape B : cases de la vue tree, sans tâches. Grille de la conf (niveaux, repli, retrait, levelMax) et section
 * rollingDays sous la semaine courante.
 */
export function buildTreeGrid(conf: SlotViewConf, dayEquivalence?: DayEquivalence): Slot[] {
    return addRollingDays(slotViewFilter(conf), conf, dayEquivalence);
}

/** Colonne dédiée aux jours roulants hors lundi..vendredi (week-end). */
export const OVERFLOW_COLUMN = '__rolling_overflow__';
const WEEKDAY_IDS: string[] = SLOTIDS_BY_LEVEL['3'];
const HOUR_IDS = ['matin', 'aprem'];
const ROLLING_IDS = ['today', 'tomorrow'];

export type TreeRowKind = 'mois' | 'semaine' | 'weekDays' | 'rollingDays' | 'weekHours' | 'rollingHours';

export interface TreeCell {
    /** data-testid de la cellule (lignes jour), pour cibler « colonne mercredi de la ligne rollingDays ». */
    testId?: string,
    /** Cases rendues dans la cellule : une au plus, sauf les jours roulants empilés dans la colonne overflow. */
    slots: Slot[],
}

export interface TreeRow {
    key: string,
    kind: TreeRowKind,
    /** true : une seule cellule sur toute la largeur (mois, semaine) ; sinon une cellule par colonne. */
    span: boolean,
    cells: TreeCell[],
}

export interface TreeLayout {
    columns: string[],
    rows: TreeRow[],
}

const columnTestId = (row: string, column: string) => `tcell-${row}-${column === OVERFLOW_COLUMN ? 'overflow' : column}`;

/** Une case ou l'une de ses sous-cases porte une tâche. */
const hasTasks = (slot: Slot, tasksByPath: Map<string, unknown[]>): boolean =>
    (tasksByPath.get(slot.path)?.length ?? 0) > 0 || slot.inner.some(child => hasTasks(child, tasksByPath));

/**
 * Étape D : mise en page de la vue tree. Les jours weekday sont des colonnes ; mois et semaines occupent toute la
 * largeur. Sous la semaine courante, la section rollingDays aligne today sur la colonne du jour courant et tomorrow
 * sur celle du lendemain (colonne overflow hors lundi..vendredi). Les lignes heure weekday s'affichent même vides,
 * les lignes roulantes (jour et heure) seulement si une de leurs cases porte une tâche.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates)), pas l'horloge système
 */
export function layoutTree(grid: Slot[], tasksByPath: Map<string, unknown[]>, currentWeekday: string | null): TreeLayout {
    const currentWeek = grid.flatMap(month => month.inner).find(week => week.path === CURRENT_WEEK_PATH);
    const rollingDays = (currentWeek?.inner ?? []).filter(day => ROLLING_IDS.includes(day.id) && hasTasks(day, tasksByPath));
    const rollingColumn = (day: Slot) => getRollingDayColumnId(day.id, currentWeekday ?? '') ?? OVERFLOW_COLUMN;

    const gridDayIds = new Set(grid.flatMap(month => month.inner).flatMap(week => week.inner).map(day => day.id));
    const forcedIds = new Set(rollingDays.map(rollingColumn));
    const weekdayColumns = WEEKDAY_IDS.filter(id => gridDayIds.has(id) || forcedIds.has(id));
    const columns = forcedIds.has(OVERFLOW_COLUMN) ? [...weekdayColumns, OVERFLOW_COLUMN] : weekdayColumns;

    const spanRow = (kind: TreeRowKind, slot: Slot): TreeRow => ({ key: `${slot.path}-${kind}`, kind, span: true, cells: [{ slots: [slot] }] });
    const columnRow = (key: string, kind: TreeRowKind, slotsOf: (column: string) => Slot[], testIdRow?: string): TreeRow => ({
        key, kind, span: false,
        cells: columns.map(column => ({ slots: slotsOf(column), ...(testIdRow ? { testId: columnTestId(testIdRow, column) } : {}) })),
    });
    const child = (slot: Slot | undefined, id: string) => slot?.inner.find(c => c.id === id);

    const rows: TreeRow[] = [];
    for (const month of grid) {
        rows.push(spanRow('mois', month));
        for (const week of month.inner) {
            rows.push(spanRow('semaine', week));
            if (week.inner.length === 0) continue;
            const dayAt = (column: string) => week.inner.find(day => day.id === column && !ROLLING_IDS.includes(day.id));
            const rollingAt = (column: string) => week === currentWeek ? rollingDays.filter(day => rollingColumn(day) === column) : [];
            const present = (slot: Slot | undefined): Slot[] => slot ? [slot] : [];

            rows.push(columnRow(`${week.path}-jour`, 'weekDays', column => present(dayAt(column)), 'weekdays-jour'));
            if (week === currentWeek && rollingDays.length > 0) {
                rows.push(columnRow(`${week.path}-rolling-jour`, 'rollingDays', rollingAt, 'rolling-jour'));
            }
            for (const hour of HOUR_IDS) {
                if (!columns.some(column => child(dayAt(column), hour))) continue;
                rows.push(columnRow(`${week.path}-${hour}`, 'weekHours', column => present(child(dayAt(column), hour))));
            }
            for (const hour of HOUR_IDS) {
                const hourAt = (column: string) => rollingAt(column).flatMap(day => present(child(day, hour)));
                if (!columns.some(column => hourAt(column).some(slot => hasTasks(slot, tasksByPath)))) continue;
                rows.push(columnRow(`${week.path}-rolling-${hour}`, 'rollingHours', hourAt));
            }
        }
    }
    return { columns, rows };
}
