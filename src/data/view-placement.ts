// Étape C du pipeline des vues (cf. docs/vue-refactor.md), commune aux vues tree et list : place chaque
// alternative de tâche dans la case la plus profonde qui la contient (bubbling), en créant au besoin la case d'un
// créneau absent de la vue par défaut.
import { getSlotIdLevel, slotIdInsertionIndex } from './slot-id';
import { isBranchEqualDeep, isBranchEqualOrInclude } from './slot-branch++';
import { getBranchHash } from './slot-branch';
import { appendWithSpace, IDizer } from '../utils/stringUtil';
import { Slot, slotHasImpreciseIcon } from './slot-view';
import { Branch, FusionWeekday, NormalizedTask, parseNormalized } from './view-tasks';
import { taskCompareOrder } from './task';

/** Niveau le plus profond auquel une tâche peut créer la case d'un créneau absent de la vue par défaut. */
const MAX_INJECTED_LEVEL = 2;

/**
 * Crée la case du premier créneau absent du chemin d'une alternative, au plus au niveau semaine
 * (ex. following_week + 1). Le repli et le niveau max l'emportent : sous une case fermée (closed), rien n'est créé
 * et la tâche reste dans cette case. Une case sans enfants mais ouverte (next_month de la vue list) en accepte.
 */
function addMissingCell(slots: Slot[], tokens: string[], parentPath = ''): Slot[] {
    if (tokens.length === 0) return slots;
    const [id, ...rest] = tokens;
    const found = slots.find(slot => slot.id === id);
    if (found) {
        if (found.closed) return slots;
        return slots.map(slot => slot === found ? { ...slot, inner: addMissingCell(slot.inner, rest, slot.path) } : slot);
    }
    if (getSlotIdLevel(id) > MAX_INJECTED_LEVEL) return slots;
    const at = slotIdInsertionIndex(slots.map(slot => slot.id), id);  // période précédente avant son ancre
    return [...slots.slice(0, at), { id, path: appendWithSpace(parentPath, id), inner: [] }, ...slots.slice(at)];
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

export interface ViewPlacement<T> {
    /** Grille augmentée des cases créées pour les tâches. */
    grid: Slot[],
    /** Tâches de chaque case, par chemin ; une case sans tâche est absente. */
    tasksByPath: Map<string, T[]>,
    /**
     * Parmi elles, les tâches posées exactement sur la case (une alternative égale à la case, fusion appliquée), par
     * opposition aux tâches remontées d'une sous-case absente ou fermée.
     */
    postedByPath: Map<string, T[]>,
    /** Tâches placées dans aucune case : sans créneau ou au créneau illisible (aucune alternative). */
    unplaced: T[],
}

/**
 * Étape C : place chaque alternative dans la case la plus profonde qui la contient (bubbling). Une tâche apparaît
 * une fois par case, même si plusieurs de ses alternatives y tombent.
 * @param fusionWeekday la table de l'étape A : les cases sont comparées sur le même jour normalisé
 */
export function placeTasks<T>(grid: Slot[], tasks: NormalizedTask<T>[], fusionWeekday?: FusionWeekday): ViewPlacement<T> {
    const withCells = tasks
        .flatMap(({ alternatives }) => alternatives)
        .map(alternative => IDizer(getBranchHash(alternative) ?? '') ?? [])
        .reduce((slots, tokens) => addMissingCell(slots, tokens), grid);

    const branches = new Map<string, Branch | undefined>();
    const cellBranch = (slot: Slot) => {
        if (!branches.has(slot.path)) branches.set(slot.path, parseNormalized(slot.path, fusionWeekday));
        return branches.get(slot.path);
    };

    const tasksByPath = new Map<string, T[]>();
    const postedByPath = new Map<string, T[]>();
    const add = (byPath: Map<string, T[]>, path: string, task: T) => byPath.set(path, [...(byPath.get(path) ?? []), task]);
    const byPathCache = new Map<string, Slot>();
    const index = (slots: Slot[]) => slots.forEach(slot => { byPathCache.set(slot.path, slot); index(slot.inner); });
    index(withCells);
    const unplaced: T[] = [];
    for (const { task, alternatives } of tasks) {
        const placed = alternatives.flatMap(alternative => deepestCells(withCells, alternative, cellBranch)
            .map(path => ({ path, posted: isBranchEqualDeep(alternative, cellBranch(byPathCache.get(path) as Slot)) })));
        new Set(placed.map(({ path }) => path)).forEach(path => add(tasksByPath, path, task));
        new Set(placed.filter(({ posted }) => posted).map(({ path }) => path)).forEach(path => add(postedByPath, path, task));
        if (placed.length === 0) unplaced.push(task);
    }
    return { grid: withCells, tasksByPath, postedByPath, unplaced };
}

/** Zone « Autres créneaux » : ses tâches, et leur répartition sur les colonnes de la vue. */
export interface ViewOthers<T> {
    /** Dans l'ordre des tâches. */
    tasks: T[],
    /** Une liste par colonne : les tâches réparties en boucle (1re colonne, 2e… puis de nouveau la 1re). */
    cells: T[][],
}

/**
 * Zone « Autres créneaux » (cf. docs/line-view-spec.md, docs/slot-view-spec.md), règle commune aux trois vues : toute
 * tâche qui passe le filtre et n'est dans aucune case affichée y va, une seule fois. Ce sont les tâches non placées, et
 * celles qu'une case non affichée porte (une tâche multiple y va si l'une de ses cases n'est pas affichée).
 * @param isShown la case `path` affiche-t-elle la tâche ? (vue ligne : la case du créneau filtré n'affiche que les
 *   tâches posées sur elle)
 * @param columns nombre de colonnes de la vue (au moins une)
 */
export function layoutOthers<T>({ tasksByPath, unplaced }: ViewPlacement<T>,
    isShown: (path: string, task: T) => boolean, columns: number): ViewOthers<T> {
    const hidden = [...tasksByPath.entries()].flatMap(([path, tasks]) => tasks.filter(task => !isShown(path, task)));
    const tasks = [...new Set([...unplaced, ...hidden])].sort(taskCompareOrder);
    const count = Math.max(columns, 1);
    return { tasks, cells: Array.from({ length: count }, (_, column) => tasks.filter((_task, i) => i % count === column)) };
}

/** Chemins des cases affichées par des lignes de cellules (vues arbre et liste). */
export const rowsPaths = (rows: { cells: { slots: Pick<Slot, 'path'>[] }[] }[]): Set<string> =>
    new Set(rows.flatMap(row => row.cells.flatMap(cell => cell.slots.map(slot => slot.path))));

/** Une case ou l'une de ses sous-cases porte une tâche. */
export const hasTasks = (slot: Slot, tasksByPath: Map<string, unknown[]>): boolean =>
    (tasksByPath.get(slot.path)?.length ?? 0) > 0 || slot.inner.some(child => hasTasks(child, tasksByPath));

/**
 * Marqueur d'imprécision (cf. docs/slot-view-spec.md, Distinction imprécis / remonté) : tâches posées sur la case
 * (postedByPath : créneaux normalisés, fusion today et créneaux désactivés compris), par opposition aux tâches remontées
 * d'une sous-case. Seulement sous this_month this_week (et le mois courant), hors niveau heure.
 */
export function impreciseTasksAt<T>({ postedByPath }: ViewPlacement<T>, path: string): T[] {
    const level = getSlotIdLevel(IDizer(path)?.at(-1) ?? '');
    return slotHasImpreciseIcon(path, level) ? postedByPath.get(path) ?? [] : [];
}
