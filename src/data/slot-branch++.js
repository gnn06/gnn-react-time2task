import { _chooseSlotForSortBranch, _getBranchPreviousOrShift, branchAlternatives, branchRemoveDisable, isBranchDisable, getBranchFirstSlot, getBranchLowerSlot,
          getBranchWeight, getBranchTail, isBranchEqualShallow } from "./slot-branch";
import { ANCHOR_IDS_BY_LEVEL, getSlotIdFamily, getSlotIdFamilyRank, getSlotIdLevel, getSlotIdPrevious } from "./slot-id";

/**
 * differs from isBranchEqualOrInclude isBranchEqualDeep('this_week lundi', 'this_week') = false)
 * require params should be completed
 * param branch1 complete
 * param branch2 complete and mono
 * used by slotEqual
 * used by filtering with NONE
 */
export function isBranchEqualDeep(branch1, branch2, withRepeat = false) {
    if (branch1 === undefined) return false;
    branch1 = branchRemoveDisable(branch1)
    if (branch1 === null) return false;
    if (branch1.type === 'multi') {
        return branch1.value.some(branch => isBranchEqualDeep(branch, branch2, withRepeat))
    }
    if (branch1.value.length === 1 && branch2.value.length === 1) {
        return isBranchEqualShallow(branch1, branch2, withRepeat)
    } else {
        if (isBranchEqualShallow(branch1, branch2, withRepeat) === false) {
            return false
        } else {
            const tail1 = getBranchTail(branch1)
            const tail2 = getBranchTail(branch2)
            return isBranchEqualDeep(tail1, tail2, withRepeat)
        }
    }
}

/**
 * isBranchEqualOrInclude (this_week lundi, this_week) = true
 * if multi, true if some branch is in other
 * differs from isBranchEqual ; isBranchEqualOrInclude('this_week lundi', 'this_week') = true
 * require params should have same starting depth
 * used by filtering (except with NONE), view placement (placeTasks)
 */
export function isBranchEqualOrInclude(branch1, branch2, withRepeat = false) {
    if (branch1 === undefined || branch2 === undefined) return false;
    if (branch2.type !== 'branch') {
        throw new Error('slotIsInOtherBranch param otherSlotExpr should not be multi');
    }
    branch1 = branchRemoveDisable(branch1)
    if (branch1 === null) return false;
    if (branch1.type === 'branch' && branch2.type === 'branch') {
        if (!isBranchEqualShallow(branch1, branch2, withRepeat))
            return false;
        else {
            const lower = getBranchTail(branch1);
            const lowerOther = getBranchTail(branch2);
            // other has no more level so previous level egality is enough
            if (lowerOther.value.length === 0) 
                return true;
            else
                // need to check at next level
                return isBranchEqualOrInclude(lower, lowerOther, withRepeat);   
        }
    } else if (branch1.type === 'multi' && branch2.type === 'branch') {
        return branch1.value.some(slot => isBranchEqualOrInclude(slot, branch2, withRepeat))
    }
}

/**
 * Ordonne deux créneaux : compare niveau par niveau, du plus grossier au plus fin.
 *
 * Règle de famille — à niveau égal, la famille tranche **avant** le poids : joker, puis
 * `relatifPresent`, puis `relatifParent` (`getSlotIdFamilyRank`). Sans elle, `today` et
 * `lundi` seraient indiscernables (weight 1 tous les deux) : les deux familles partagent
 * l'échelle du niveau jour. `today`/`tomorrow` ouvrent donc le niveau, devant les weekdays,
 * sans projection ni lecture de `snapDates` — l'ordre ne bouge pas au « Démarrer Jour ».
 *
 * Règle de profondeur — à poids égal, **le précis passe avant l'imprécis** : la branche qui
 * se prolonge d'un niveau vient en premier (`this_week lundi` < `this_week`,
 * `today matin` < `today aprem` < `today`). Un slot sans complément se lit comme une échéance
 * de *fin de conteneur* : il ferme son bloc. La règle vaut à tous les niveaux et pour les deux
 * familles (cf. docs/slot-model-spec.md § 10).
 *
 * Un slot `disable` est renvoyé en dernier. Un `multi` est comparé sur un seul de ses slots
 * (cf. `_chooseSlotForSortBranch`).
 *
 * @param branch1 branche complète (cf. `branchComplete`)
 * @param branch2 branche complète
 * @returns -1 | 0 | 1
 */
export function branchCompare(branch1, branch2) {
    const isLast1 = branch1 === undefined || (branch1.flags && branch1.flags.indexOf('disable') >= 0)
    const isLast2 = branch2 === undefined || (branch2.flags && branch2.flags.indexOf('disable') >= 0)
    // deux branches rangées en dernier (vide ou disable) sont ex aequo : sinon le comparateur est incohérent
    // (a > b et b > a) et taskCompare ne départage jamais ces tâches par order
    if (isLast1 && isLast2)
        return 0;
    if (isLast1)
        return 1;
    if (isLast2)
        return -1;
    if (branch1.type === 'branch' && branch2.type === 'branch') {
        const familyRank1 = getSlotIdFamilyRank(getBranchFirstSlot(branch1));
        const familyRank2 = getSlotIdFamilyRank(getBranchFirstSlot(branch2));
        if (familyRank1 !== familyRank2)
            return familyRank1 < familyRank2 ? -1 : 1
        const weight1 = getBranchWeight(branch1);
        const weight2 = getBranchWeight(branch2);
        if (weight1 < weight2)
            return -1
        else if (weight1 > weight2)
            return 1
        else {
            const lower1 = getBranchLowerSlot(branch1)
            const lower2 = getBranchLowerSlot(branch2)
            if (lower1.value.length === 0 && lower2.value.length === 0)
                return 0
            if (lower1.value.length !== 0 && lower2.value.length !== 0) 
                return branchCompare(lower1, lower2)
            if (lower1.value.length !== 0 && lower2.value.length === 0) 
                return -1
            else
                return 1
        }
    } else if (branch1.type === 'multi' && branch2.type === 'branch') {
        return branchCompare(_chooseSlotForSortBranch(branch1), branch2)
    } else if (branch1.type === 'branch' && branch2.type === 'multi') {
        return branchCompare(branch1, _chooseSlotForSortBranch(branch2))
    } else if (branch1.type === 'multi' && branch2.type === 'multi') {
        return branchCompare(_chooseSlotForSortBranch(branch1), _chooseSlotForSortBranch(branch2))
    }

}

/** Ancre courante d'un niveau (this_month, this_week, today) : elle passe en `- 1` au roulement de ce niveau. */
const currentAnchorOf = (levelToShift) => ANCHOR_IDS_BY_LEVEL[getSlotIdLevel(levelToShift)]?.[0]

/** Vrai si la tête de branche est l'ancre courante, sans décalage ni répétition : elle passe en `- 1` au roulement. */
function _rollsToPrevious(branch, anchor) {
    return getBranchFirstSlot(branch) === anchor && branch.shift === undefined && !_isRepeated(branch)
}

/** Vrai si la branche est répétée (every N, chaque) : la répétition vaut pour toute sa suite. */
const _isRepeated = (branch) => branch.repetition !== undefined || branch.flags?.includes('chaque') === true

/**
 * Roulement d'un créneau (« Démarrer Mois / Semaine / Jour ») : chaque ancre du niveau recule d'un cran
 * (tomorrow → today, next_week → this_week, today + n → today + n - 1). L'ancre courante passe en `- 1` (la période
 * précédente : today - 1, this_week - 1, this_month - 1), qui ne recule plus (plancher) ; la suite du chemin est
 * gardée (this_week today → this_week - 1 today). Une répétition (every N, chaque) garde son comportement, jamais
 * `- 1`. Cf. docs/slot-model-spec.md, § 8.
 */
export function branchShift (branch, levelToShift) {
    if (branch === undefined) return undefined
    if (typeof branch === 'string') {
        const sameLevel = getSlotIdLevel(branch) === getSlotIdLevel(levelToShift);
        const relatifPresentOnly = getSlotIdFamily(levelToShift) === 'generic'
            && getSlotIdFamily(branch) !== 'relatifPresent';
        if (sameLevel && branch === currentAnchorOf(levelToShift)) {
            return { type: 'branch', value: [branch], shift: -1 }
        }
        if (sameLevel && !relatifPresentOnly) {
            return getSlotIdPrevious(branch, branch.repetition)
        } else {
            return branch
        }
    }
    if (branch.type === 'branch') {
        let head;
        const headId = branch.value.at(0);
        const sameLevelBranch = getSlotIdLevel(headId) === getSlotIdLevel(levelToShift);
        const relatifPresentOnlyBranch = getSlotIdFamily(levelToShift) === 'generic'
            && getSlotIdFamily(headId) !== 'relatifPresent';
        const anchor = currentAnchorOf(levelToShift);
        if (sameLevelBranch && _rollsToPrevious(branch, anchor)) {
            head = { ...branch, shift: -1 }
        } else if (sameLevelBranch && !relatifPresentOnlyBranch) {
            head = _getBranchPreviousOrShift(branch)
        } else {
            head = branch;
        }
        if (branch.value.length > 1) {
            // ancre courante en queue (this_week today aprem, this_month this_week mardi) : regroupée avec sa suite dans
            // une branche imbriquée, qui porte le décalage (this_week today - 1 aprem), comme la lit le parser
            // Dans une branche répétée (chaque this_month this_week lundi), l'ancre de la suite ne passe pas en - 1.
            const rest = branch.value.slice(1)
            const repeated = _isRepeated(branch)
            const anchorIndex = repeated ? -1 : rest.indexOf(anchor)
            const regrouped = anchorIndex >= 0
                ? [...rest.slice(0, anchorIndex), { type: 'branch', value: rest.slice(anchorIndex) }]
                : rest
            const tail = regrouped.map(el => repeated && el === anchor ? el : branchShift(el, levelToShift))
            return {...head, value: head.value.slice(0,1).concat(tail)}
        } else {
            return head;
        }
    }    
    if (branch.type === 'multi') {
        return {...branch, value: branch.value.map(el => branchShift(el, levelToShift))}
    }
}


/**
 * Roulement de `count` crans : `count` roulements successifs d'un cran (cf. branchShift), donc le même résultat que
 * `count` « Démarrer » successifs. Cf. docs/slot-model-spec.md § 8, « Roulement de plusieurs crans ».
 */
export function branchShiftTimes(branch, levelToShift, count = 1) {
    let result = branch
    for (let i = 0; i < count; i++) {
        result = branchShift(result, levelToShift)
    }
    return result
}

/**
 * Retire d'une liste de branches celles qui contiennent une autre branche de la liste, ou qui en répètent une
 * précédente : ne restent que les plus précises, sans doublon (`this_week | this_week vendredi` → `this_week vendredi`).
 * Une branche à plusieurs créneaux (`this_week lundi mardi`) est contenue dans une autre si chacun de ses créneaux
 * l'est. Cf. docs/slot-model-spec.md (alternatives imbriquées).
 * @param {*} branches alternatives d'une tâche
 * @returns branches gardées, dans l'ordre d'origine
 */
export function removeContainingBranches(branches) {
    const alternatives = branches.map(branchAlternatives)
    const isIn = (j, i) => alternatives[j].every(inner => alternatives[i].some(outer => isBranchEqualOrInclude(inner, outer, false)))
    return branches.filter((_branch, i) => !branches.some((_other, j) => j !== i && isIn(j, i) && (!isIn(i, j) || j < i)))
}

/**
 * Branche sans ses créneaux englobants (cf. removeContainingBranches) : un multi réduit à un seul créneau devient ce
 * créneau ; une branche sans créneau englobant est renvoyée telle quelle (même objet). Les créneaux désactivés ne
 * sont ni retirés ni pris en compte.
 * @param {*} branch branche complétée (mono ou multi)
 */
export function branchRemoveContaining(branch) {
    if (branch?.type !== 'multi') return branch
    const active = branch.value.filter(item => !isBranchDisable(item))
    const kept = new Set(removeContainingBranches(active))
    if (kept.size === active.length) return branch
    const value = branch.value.filter(item => isBranchDisable(item) || kept.has(item))
    return value.length === 1 ? value[0] : { ...branch, value }
}
