// Étape A du pipeline des vues (cf. docs/vue-refactor.md) : chaque tâche est lue une seule fois et réduite à
// ses alternatives, des branches mono déjà normalisées. Les étapes suivantes (placement) ne reparsent plus rien.
import { Parser } from './parser';
import { branchAlternatives, branchApplyDayEquivalence, branchComplete, branchRemoveDisableFlag, isBranchDisable } from './slot-branch';
import { isBranchEqualOrInclude, removeContainingBranches } from './slot-branch++';

/** Branche d'un créneau mono, issue du parser (cf. slot-branch.js). */
export type Branch = { type: string, value: unknown[], flags?: string[] };
/** Table de fusion today (cf. getDayEquivalence) : jour roulant → weekday, ex. { today: 'mercredi' }. */
export type DayEquivalence = Record<string, string>;

export interface NormalizedTask<T> {
    task: T,
    /**
     * Créneaux où la tâche s'affiche : complétés, fusion today appliquée, sans les désactivés (cf.
     * keepActiveAlternatives), sans créneau contenant un autre (removeContainingBranches), restreints au filtre créneau.
     */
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

/**
 * Créneaux désactivés (disable) : une tâche multiple perd ceux qui le sont tant qu'il lui reste un créneau actif.
 * Une tâche entièrement désactivée les garde tous, sans le drapeau, pour être placée comme une tâche active : le
 * filtre courant a décidé qu'elle est visible, la vue n'en règle que la disposition (vérité unique).
 */
function keepActiveAlternatives(alternatives: Branch[]): Branch[] {
    const active = alternatives.filter(alternative => !isBranchDisable(alternative));
    return active.length > 0 ? active : alternatives.map(branchRemoveDisableFlag);
}

/** Un créneau où la tâche s'affiche, sous sa forme complétée d'origine et sous sa forme fusionnée (fusion today). */
export interface DisplayedAlternative {
    /** Créneau complété, avant fusion today : pour le libellé (« aussi sur : … »). */
    original: Branch,
    /** Même créneau, fusion today appliquée : pour les comparaisons (placement, filtre). */
    normalized: Branch,
}

/**
 * Créneaux où une tâche s'affiche, avant le filtre créneau : sans les désactivés (keepActiveAlternatives) et sans
 * ceux qui en contiennent un autre (affiner remplace, removeContainingBranches, comparé après fusion). Point
 * d'application unique de ces règles pour les vues (normalizeTasks) et pour « aussi sur : … »
 * (taskSlotsOutsideFilter). Créneau illisible : aucun.
 */
export function displayedAlternatives(slotExpr: string, dayEquivalence?: DayEquivalence): DisplayedAlternative[] {
    const tree = parseNormalized(slotExpr);
    const pairs = keepActiveAlternatives(branchAlternatives(tree) as Branch[])
        .map(original => ({ original, normalized: branchApplyDayEquivalence(original, dayEquivalence) as Branch }));
    const kept = new Set(removeContainingBranches(pairs.map(pair => pair.normalized)));
    return pairs.filter(pair => kept.has(pair.normalized));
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
 * Normalise les tâches pour l'affichage : parsing, complétion, fusion today, créneaux désactivés, créneaux imbriqués
 * et filtre créneau, appliqués une fois. Une tâche au créneau illisible n'a aucune alternative (elle ne s'affiche dans aucune case).
 */
export function normalizeTasks<T extends { slotExpr: string }>(tasks: T[], { dayEquivalence, filterSlots = [] }: NormalizeOptions = {}): NormalizedTask<T>[] {
    const filterBranches = filterSlots
        .map(filterSlot => parseNormalized(filterSlot, dayEquivalence))
        .filter((branch): branch is Branch => branch !== undefined);
    return tasks.map(task => {
        const alternatives = displayedAlternatives(task.slotExpr, dayEquivalence).map(pair => pair.normalized);
        return { task, alternatives: keepAlternativesOnFilter(alternatives, filterBranches) };
    });
}
