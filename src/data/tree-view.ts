// Étapes B et C du pipeline de la vue tree (cf. docs/vue-refactor.md) :
// B construit les cases à partir de la conf seule ; C place chaque alternative de tâche dans la case la plus
// profonde qui la contient (bubbling), en créant au besoin la case d'un créneau absent de la vue par défaut.
import { getSlotIdLevel } from './slot-id';
import { isBranchEqualOrInclude } from './slot-branch++';
import { getBranchHash } from './slot-branch';
import { appendWithSpace, IDizer } from '../utils/stringUtil';
import { CURRENT_WEEK_PATH, daySlotIdsHiddenByFusion, relativePresentDayPickerSlots, slotViewFilter, Slot, SlotViewConf } from './slot-view';
import { Branch, DayEquivalence, NormalizedTask, parseNormalized } from './view-tasks';

/** Niveau le plus profond auquel une tâche peut créer la case d'un créneau absent de la vue par défaut. */
const MAX_INJECTED_LEVEL = 2;
const HOUR_LEVEL = 4;

/** Une case affiche ses enfants : ni repliée, ni au niveau max. */
const isExpanded = (slot: Slot) => slot.inner.length > 0;

/**
 * Section rollingDays : today/tomorrow sous la semaine courante, si elle est dépliée, sauf les jours retirés par la
 * fusion today (la vue tree conserve weekDays). Ils portent matin/aprem quand le niveau heure est affiché.
 */
function addRollingDays(slots: Slot[], conf: SlotViewConf, dayEquivalence?: DayEquivalence): Slot[] {
    const hidden = daySlotIdsHiddenByFusion(dayEquivalence, 'weekDays');
    const withHours = !conf.levelMaxIncluded || conf.levelMaxIncluded >= HOUR_LEVEL;
    return slots.map(slot => {
        if (slot.path !== CURRENT_WEEK_PATH) return { ...slot, inner: addRollingDays(slot.inner, conf, dayEquivalence) };
        if (!isExpanded(slot)) return slot;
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

/**
 * Crée la case du premier créneau absent du chemin d'une alternative, si elle est sous une case dépliée et au plus
 * au niveau semaine (ex. following_week + 1). Le repli et le niveau max l'emportent : sous une case qui n'affiche
 * pas ses enfants, rien n'est créé et la tâche reste dans cette case.
 */
function addMissingCell(slots: Slot[], tokens: string[], parentPath = ''): Slot[] {
    if (tokens.length === 0) return slots;
    const [id, ...rest] = tokens;
    const found = slots.find(slot => slot.id === id);
    if (found) {
        if (!isExpanded(found)) return slots;
        return slots.map(slot => slot === found ? { ...slot, inner: addMissingCell(slot.inner, rest, slot.path) } : slot);
    }
    if (getSlotIdLevel(id) > MAX_INJECTED_LEVEL) return slots;
    return [...slots, { id, path: appendWithSpace(parentPath, id), inner: [] }];
}

/** Chemins des cases les plus profondes qui contiennent l'alternative. */
function deepestCells(slots: Slot[], alternative: Branch, cellBranch: (slot: Slot) => Branch | undefined): string[] {
    return slots
        .filter(slot => isBranchEqualOrInclude(alternative, cellBranch(slot), false))
        .flatMap(slot => {
            const deeper = deepestCells(slot.inner, alternative, cellBranch);
            return deeper.length > 0 ? deeper : [slot.path];
        });
}

export interface TreePlacement<T> {
    /** Grille augmentée des cases créées pour les tâches. */
    grid: Slot[],
    /** Tâches de chaque case, par chemin ; une case sans tâche est absente. */
    tasksByPath: Map<string, T[]>,
}

/**
 * Étape C : place chaque alternative dans la case la plus profonde qui la contient (bubbling). Une tâche apparaît
 * une fois par case, même si plusieurs de ses alternatives y tombent.
 * @param dayEquivalence la table de l'étape A : les cases sont comparées sur le même jour normalisé
 */
export function placeTasks<T>(grid: Slot[], tasks: NormalizedTask<T>[], dayEquivalence?: DayEquivalence): TreePlacement<T> {
    const withCells = tasks
        .flatMap(({ alternatives }) => alternatives)
        .map(alternative => IDizer(getBranchHash(alternative) ?? '') ?? [])
        .reduce((slots, tokens) => addMissingCell(slots, tokens), grid);

    const branches = new Map<string, Branch | undefined>();
    const cellBranch = (slot: Slot) => {
        if (!branches.has(slot.path)) branches.set(slot.path, parseNormalized(slot.path, dayEquivalence));
        return branches.get(slot.path);
    };

    const tasksByPath = new Map<string, T[]>();
    for (const { task, alternatives } of tasks) {
        const cells = new Set(alternatives.flatMap(alternative => deepestCells(withCells, alternative, cellBranch)));
        cells.forEach(path => tasksByPath.set(path, [...(tasksByPath.get(path) ?? []), task]));
    }
    return { grid: withCells, tasksByPath };
}
