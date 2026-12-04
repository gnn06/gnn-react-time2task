// Étape A du pipeline des vues (cf. docs/vue-refactor.md) : chaque tâche est lue une seule fois et réduite à
// ses alternatives, des branches mono déjà normalisées. Les étapes suivantes (placement) ne reparsent plus rien.
import { Parser } from './parser';
import { branchAlternatives, branchApplyDayEquivalence, branchComplete, isBranchDisable } from './slot-branch';
import { isBranchEqualOrInclude } from './slot-branch++';

/** Branche d'un créneau mono, issue du parser (cf. slot-branch.js). */
export type Branch = { type: string, value: unknown[], flags?: string[] };
/** Table de fusion today (cf. getDayEquivalence) : jour roulant → weekday, ex. { today: 'mercredi' }. */
export type DayEquivalence = Record<string, string>;

export interface NormalizedTask<T> {
    task: T,
    /** Créneaux où la tâche s'affiche : complétés, fusion today appliquée, sans les désactivés, restreints au filtre créneau. */
    alternatives: Branch[],
}

interface NormalizeOptions {
    dayEquivalence?: DayEquivalence,
    /** Chemins du filtre créneau actif. Vide ou absent : pas de restriction. */
    filterSlots?: string[],
}

const parser = new Parser();

/** Branche complétée et fusionnée d'une expression, undefined si illisible. */
export function parseNormalized(slotExpr: string, dayEquivalence?: DayEquivalence): Branch | undefined {
    try {
        const tree = parser.parse(slotExpr);
        return tree === undefined ? undefined : branchApplyDayEquivalence(branchComplete(tree), dayEquivalence);
    } catch {
        return undefined;
    }
}

/** Deux créneaux sont liés s'ils sont égaux ou si l'un contient l'autre. */
const isNested = (a: Branch, b: Branch) => isBranchEqualOrInclude(a, b, false) || isBranchEqualOrInclude(b, a, false);

/**
 * Règle de placement sous filtre créneau (cf. docs/slot-view-spec.md, Placement) : une tâche multiple
 * n'apparaît qu'aux créneaux liés au filtre. Une tâche mono garde son créneau : le filtre de la liste a déjà
 * décidé de sa visibilité.
 */
function keepAlternativesOnFilter(alternatives: Branch[], filterBranches: Branch[]): Branch[] {
    if (filterBranches.length === 0 || alternatives.length < 2) return alternatives;
    return alternatives.filter(alternative => filterBranches.some(filter => isNested(alternative, filter)));
}

/**
 * Normalise les tâches pour l'affichage : parsing, complétion, fusion today et filtre créneau, appliqués une
 * fois. Une alternative désactivée (disable) est retirée ; une tâche au créneau illisible ou entièrement désactivé
 * n'a aucune alternative (elle ne s'affiche dans aucune case).
 */
export function normalizeTasks<T extends { slotExpr: string }>(tasks: T[], { dayEquivalence, filterSlots = [] }: NormalizeOptions = {}): NormalizedTask<T>[] {
    const filterBranches = filterSlots
        .map(filterSlot => parseNormalized(filterSlot, dayEquivalence))
        .filter((branch): branch is Branch => branch !== undefined);
    return tasks.map(task => {
        const branch = parseNormalized(task.slotExpr, dayEquivalence);
        const alternatives = (branchAlternatives(branch) as Branch[]).filter(alternative => !isBranchDisable(alternative));
        return { task, alternatives: keepAlternativesOnFilter(alternatives, filterBranches) };
    });
}
