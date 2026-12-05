// Étape C du pipeline des vues (cf. docs/vue-refactor.md), commune aux vues tree et list : place chaque
// alternative de tâche dans la case la plus profonde qui la contient (bubbling), en créant au besoin la case d'un
// créneau absent de la vue par défaut.
import { getSlotIdLevel } from './slot-id';
import { isBranchEqualOrInclude } from './slot-branch++';
import { getBranchHash } from './slot-branch';
import { appendWithSpace, IDizer } from '../utils/stringUtil';
import { Slot } from './slot-view';
import { Branch, DayEquivalence, NormalizedTask, parseNormalized } from './view-tasks';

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

export interface ViewPlacement<T> {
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
export function placeTasks<T>(grid: Slot[], tasks: NormalizedTask<T>[], dayEquivalence?: DayEquivalence): ViewPlacement<T> {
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

/** Une case ou l'une de ses sous-cases porte une tâche. */
export const hasTasks = (slot: Slot, tasksByPath: Map<string, unknown[]>): boolean =>
    (tasksByPath.get(slot.path)?.length ?? 0) > 0 || slot.inner.some(child => hasTasks(child, tasksByPath));
