// Étape A du pipeline des vues (cf. docs/vue-refactor.md) : chaque tâche est lue une seule fois et réduite à
// ses alternatives, des branches mono déjà normalisées. Les étapes suivantes (placement) ne reparsent plus rien.
import { Parser } from './parser';
import { branchAlternatives, branchApplyDayEquivalence, branchComplete, branchRemoveDisableFlag, isBranchDisable } from './slot-branch';
import { isBranchEqualOrInclude } from './slot-branch++';

/** Branche d'un créneau mono, issue du parser (cf. slot-branch.js). */
export type Branch = { type: string, value: unknown[], flags?: string[] };
/**
 * Jour de fusion today (cf. getFusionWeekday) : weekday de today, ex. 'mercredi' ; null = pas de fusion. Les jours
 * glissants fusionnés se déduisent de ce jour (cf. rollingDayWeekday).
 */
export type FusionWeekday = string | null;

export interface NormalizedTask<T> {
    task: T,
    /**
     * Créneaux où la tâche s'affiche : complétés, fusion today appliquée, sans les désactivés (cf.
     * keepActiveAlternatives), restreints au filtre créneau.
     */
    alternatives: Branch[],
}

interface NormalizeOptions {
    fusionWeekday?: FusionWeekday,
    /** Chemins du filtre créneau actif. Vide ou absent : pas de restriction. */
    filterSlots?: string[],
    /** Créneaux gardés en plus de ceux liés au filtre (vue ligne, « Voir autour » : cf. lineAroundScope). */
    scope?: (branch: Branch) => boolean,
}

const parser = new Parser();

/** Branche complétée et fusionnée d'une expression, undefined si illisible. */
export function parseNormalized(slotExpr: string, fusionWeekday?: FusionWeekday): Branch | undefined {
    try {
        const tree = parser.parse(slotExpr);
        return tree === undefined ? undefined : branchApplyDayEquivalence(branchComplete(tree), fusionWeekday);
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
 * Créneaux où une tâche s'affiche, avant le filtre créneau : sans les désactivés (keepActiveAlternatives). Point
 * d'application unique de cette règle pour les vues (normalizeTasks) et pour « aussi sur : … »
 * (taskSlotsOutsideFilter). Créneau illisible : aucun.
 */
export function displayedAlternatives(slotExpr: string, fusionWeekday?: FusionWeekday): DisplayedAlternative[] {
    const tree = parseNormalized(slotExpr);
    return keepActiveAlternatives(branchAlternatives(tree) as Branch[])
        .map(original => ({ original, normalized: branchApplyDayEquivalence(original, fusionWeekday) as Branch }));
}

/** Deux créneaux sont liés s'ils sont égaux ou si l'un contient l'autre. */
const isNested = (a: Branch, b: Branch) => isBranchEqualOrInclude(a, b, false) || isBranchEqualOrInclude(b, a, false);

/**
 * Règle de placement sous filtre créneau (cf. docs/slot-view-spec.md, Placement) : une tâche multiple
 * n'apparaît qu'aux créneaux liés au filtre. Une tâche mono garde son créneau : le filtre de la liste a déjà
 * décidé de sa visibilité.
 */
function keepAlternativesOnFilter(alternatives: Branch[], filterBranches: Branch[], scope?: (branch: Branch) => boolean): Branch[] {
    if (filterBranches.length === 0 || alternatives.length < 2) return alternatives;
    return alternatives.filter(alternative => filterBranches.some(filter => isNested(alternative, filter)) || scope?.(alternative) === true);
}

/**
 * Normalise les tâches pour l'affichage : parsing, complétion, fusion today, créneaux désactivés et
 * filtre créneau, appliqués une fois. Une tâche au créneau illisible n'a aucune alternative (elle ne s'affiche dans aucune case).
 */
export function normalizeTasks<T extends { slotExpr: string }>(tasks: T[], { fusionWeekday, filterSlots = [], scope }: NormalizeOptions = {}): NormalizedTask<T>[] {
    const filterBranches = filterSlots
        .map(filterSlot => parseNormalized(filterSlot, fusionWeekday))
        .filter((branch): branch is Branch => branch !== undefined);
    return tasks.map(task => {
        const alternatives = displayedAlternatives(task.slotExpr, fusionWeekday).map(pair => pair.normalized);
        return { task, alternatives: keepAlternativesOnFilter(alternatives, filterBranches, scope) };
    });
}
