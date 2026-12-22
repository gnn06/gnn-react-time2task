import { isBranchEqualOrInclude } from "./slot-branch++";
import { getSlotIdLevel, getSlotIdCurrent, weight, getSlotIdPrevious, getSlotIdFirstLevel, isSlotIdGeneric, getSlotIdDistance, getSlotIdFamily, SLOTIDS_BY_LEVEL, ANCHOR_IDS_BY_LEVEL, rollingDayWeekday } from "./slot-id";

/**
 * Jour courant pour compléter un slot incomplet (branchComplete). getSlotIdCurrent(3) suit
 * l'horloge système sur 7 jours ; le catalogue jour ne connaît que lundi..vendredi. Le
 * week-end, on retombe sur vendredi (dernier jour réel écoulé) pour rester dans le catalogue.
 */
function _currentWeekDayId() {
    const id = getSlotIdCurrent(3);
    return SLOTIDS_BY_LEVEL['3'].includes(id) ? id : 'vendredi';
}

export function getBranchFirstSlot(branch) {
    return branch.value[0];
}

export function getBranchLowerSlot(branch) {
    if (typeof branch.value.at(1) === 'object' && branch.value.at(1).type === 'multi') {
        return branch.value.at(1)
    } else if (typeof branch.value.at(1) === 'object' && branch.value.at(1).type === 'branch') {
        return branch.value.at(1);
    } else {
        return { type: branch.type, value: branch.value.slice(1)}
    }
    
}

export function getBranchHead(branch) {
    return {...branch, value: branch.value.slice(0,1)}
}

export function getBranchTail(branch) {
    const temp = branch.value.slice(1)
    if (typeof temp[0] === 'object') {
        if (temp.length >= 2 && typeof temp[1] === 'object') {
            return {...temp[0], value: temp[0].value.concat(temp[1])}
        } else {
            return temp[0];
        }
    } else {
        return { type: 'branch', value: temp}
    }
}

/**
 * create a branch for given level
 */
export function getBranchCurrentPath(level) {
    const branch = [];
    if (level <= 1) {
        branch.push(getSlotIdCurrent(1))
    }
    if (level <= 2) {
        branch.push(getSlotIdCurrent(2))
    }
    if (level <= 3) {
        branch.push(getSlotIdCurrent(3))
    }
    return {type:'branch',value:branch};
}

/*
 * give a weigth managing shift, weigth use only weigth on first slot. weight(this_week + 1) = get(this_week) + 1
 */
export function getBranchWeight(branch) {
    return weight[branch.value.at(0)] + (branch.shift === undefined ? 0 : branch.shift)
}

export function getBranchDistance(branch1, branch2) {
    let index1 = getBranchWeight(branch1)
    let index2 = getBranchWeight(branch2)
    const distance = (index2 - index1)
    return distance
}

/**
 * equal on first level
 * Used by isBranchEqualDeep, branchSlotIsInOther
 */
export function isBranchEqualShallow(branch1, branch2, withRepeat = false) {
    if (withRepeat && branch1.repetition !== undefined) {
        const id1 = getBranchFirstSlot(branch1)
        const id2 = getBranchFirstSlot(branch2)
        if (getSlotIdLevel(id1) !== getSlotIdLevel(id2)) {
            return false
        }
        const distance = getBranchDistance(branch1, branch2)
        return (distance >= 0 && distance % branch1.repetition === 0)
    }
    const id1 = getBranchFirstSlot(branch1)
    const id2 = getBranchFirstSlot(branch2)
    if (isSlotIdGeneric(id1)) {
        return true
    } else {
        const fam1 = typeof id1 === 'string' ? getSlotIdFamily(id1) : undefined
        const fam2 = typeof id2 === 'string' ? getSlotIdFamily(id2) : undefined
        if (fam1 && fam2 && fam1 !== fam2 && fam1 !== 'generic' && fam2 !== 'generic') return false
        return getBranchWeight(branch1) === getBranchWeight(branch2)
    }
}

/*
 * vendredi, 1 => this_month, this_week, vendredi
 * vendredi, 2 => this_week, vendredi
 */
export function branchComplete(branch, targetLevel) {
    if (targetLevel === undefined) targetLevel = 1
    if (branch === undefined) return undefined;
    if (branch.type === 'multi') {
        return { ...branch,
                 value: branch.value.map(item => branchComplete(item, targetLevel))
               }
    } else {
        const first = getBranchFirstSlot(branch);
        const level = getSlotIdLevel(first);
        for (let i = level - 1; i >= targetLevel; i--) {
            branch = _appendStartToBranch(i === 3 ? _currentWeekDayId() : getSlotIdCurrent(i), branch)
        }
        return branch
    }
}

/**
 * this_month this_week lundi with level 2 = this_month this_week
 */
export function branchTruncate (tree, level) {
    if (tree === undefined) return undefined
    if (tree.type === 'multi') {
        return { ...tree, value: tree.value.map(item => branchTruncate(item, level)) }
    } else {
        const result = []
        for (const item of tree.value) {
            if (typeof item === 'object') {
                result.push(branchTruncate(item, level))
            } else { // string
                if (getSlotIdLevel(item) <= level) {
                    result.push(item)
                } else {
                    break;
                }            
            }
        }
        return {...tree, value: result}
    }
}

export function branchRemoveDisable(node) {
    if (node.type === 'multi') {
        return {
            type: node.type,
            flags: node.flags,
            value: node.value.filter(item => !item.flags || item.flags.indexOf('disable') < 0)
        }
    } else {
        if (node.flags === undefined || node.flags.indexOf('disable') < 0) {
            return node;
        } else {
            return null;
        }
    }
}

export function isBranchSimple(tree) {
    return tree.type === 'branch' && tree.flags === undefined;
}

export function isBranchUnique(branch) {
    return isBranchSimple(branch) && !isBranchRepeat1(branch);
}

export function isBranchRepeat1(branch) {
    return _applyTestOnBranchOr(branch, (slot) =>    (slot.flags      !== undefined && slot.flags.indexOf('chaque') > -1)
                                             || (slot.repetition !== undefined && slot.repetition >= 1)
                                             || isSlotIdGeneric(getBranchFirstSlot(slot)))
}

export function isBranchRepeat2(branch) {
    return _applyTestOnBranchOr(branch, 
        (slot) => slot.repetition !== undefined && slot.repetition >= 2)
}

/**
 * Copie de la branche sans le drapeau disable, à tous les niveaux (les autres drapeaux sont conservés). Sert au
 * placement d'une tâche entièrement désactivée, qui s'affiche alors comme une tâche active.
 */
export function branchRemoveDisableFlag(branch) {
    if (branch === undefined) return undefined
    const flags = branch.flags?.filter(flag => flag !== 'disable')
    const { flags: _, ...rest } = branch
    return {
        ...rest,
        ...(flags?.length ? { flags } : {}),
        value: branch.value.map(item => typeof item === 'object' ? branchRemoveDisableFlag(item) : item),
    }
}

export function isBranchDisable(branch) {
    return _applyTestOnBranchOr(branch, branch => branch.flags && branch.flags.indexOf('disable') > -1)
}

/** Tous les ids de slot (chaînes) d'une branche/multi, récursivement. */
function _collectSlotIds(node) {
    if (typeof node === 'string') return [node];
    if (node === null || typeof node !== 'object' || !Array.isArray(node.value)) return [];
    return node.value.flatMap(_collectSlotIds);
}

/** Jour relatifParent (lundi..vendredi) : complément de niveau JOUR. L'heure (matin/aprem, niveau 4) ne compte pas. */
function _isWeekDayId(id) {
    return getSlotIdLevel(id) === 3 && getSlotIdFamily(id) === 'relatifParent';
}

/**
 * Vrai si la branche contient un complément relatifParent au niveau JOUR
 * (lundi..vendredi). L'heure (matin/aprem, niveau 4) n'intervient pas.
 * Sert au routage vue tree (relatifParent) vs list (relatifPresent).
 */
export function branchHasRelatifParentDay(branch) {
    return _collectSlotIds(branch).some(_isWeekDayId);
}

/**
 * Vrai si au moins un chemin racine→feuille ne contient aucun weekday (lundi..vendredi).
 * Multi (OU) : il suffit qu'une alternative soit sans weekday (ex. "today jeudi" → ok via today).
 * Branche (chemin AND) : tous les éléments doivent éviter un weekday (un weekday sur le chemin
 * disqualifie, ex. "mercredi aprem" → non). L'heure (matin/aprem) ne disqualifie pas.
 */
export function branchHasPathWithoutWeekDay(node) {
    if (typeof node === 'string') return !_isWeekDayId(node);
    if (node === null || typeof node !== 'object' || !Array.isArray(node.value)) return false;
    if (node.type === 'multi') return node.value.some(branchHasPathWithoutWeekDay);
    return node.value.every(branchHasPathWithoutWeekDay);
}

export function branchGetRelatifPresentDayId(branch) {
    return _collectSlotIds(branch).find(
        id => getSlotIdLevel(id) === 3 && getSlotIdFamily(id) === 'relatifPresent'
    ) ?? null
}

export function branchGetRelatifParentDayId(branch) {
    return _collectSlotIds(branch).find(
        id => getSlotIdLevel(id) === 3 && getSlotIdFamily(id) === 'relatifParent'
    ) ?? null
}

/**
 * Fusion today : remplace chaque jour glissant (today, tomorrow, today + n, tomorrow + n, today - 1) par le weekday où il tombe,
 * pour comparer les créneaux sur le jour réel. Le décalage d'une tête décalée est consommé par le remplacement (le
 * weekday n'en porte pas). Un jour glissant sans weekday (week-end) reste tel quel.
 * @param fusionWeekday weekday de today (cf. getFusionWeekday) ; null = pas de fusion, branche inchangée
 */
export function branchApplyDayEquivalence(branch, fusionWeekday) {
    if (branch === undefined || !fusionWeekday) return branch
    if (branch.type === 'multi') {
        return { ...branch, value: branch.value.map(item => branchApplyDayEquivalence(item, fusionWeekday)) }
    }
    const fuse = (id) => ROLLING_DAY_IDS.includes(id) ? rollingDayWeekday(id, fusionWeekday) : null
    const applyItem = (item) => typeof item === 'object' ? branchApplyDayEquivalence(item, fusionWeekday) : (fuse(item) || item)

    const [head, ...rest] = branch.value
    if (branch.shift) {
        // tête décalée (today + 2, tomorrow + 1, today - 1…) : weekday du jour décalé, décalage consommé
        const headWeekday = typeof head === 'string' && ROLLING_DAY_IDS.includes(head)
            && rollingDayWeekday(`${head} ${formatShift(branch.shift)}`, fusionWeekday)
        if (!headWeekday) return { ...branch, value: [head, ...rest.map(applyItem)] }
        const { shift, ...withoutShift } = branch
        return { ...withoutShift, value: [headWeekday, ...rest.map(applyItem)] }
    }
    return { ...branch, value: branch.value.map(applyItem) }
}

const ROLLING_DAY_IDS = ['today', 'tomorrow']

/**
 * Éclate une branche multiple en ses alternatives : une branche sans multi par créneau.
 * 'this_week lundi mardi' => ['this_week lundi', 'this_week mardi'] (préfixe commun conservé).
 * Les drapeaux, répétitions et décalages de chaque alternative sont conservés (branchToExpr les relit).
 * @returns tableau de branches, vide si la branche est indéfinie
 */
export function branchAlternatives(branch) {
    if (branch === undefined) return []
    if (branch.type === 'multi') return branch.value.flatMap(branchAlternatives)
    const ids = branch.value.filter(item => typeof item === 'string')
    const nested = branch.value.filter(item => typeof item === 'object')
    if (nested.length === 0) return [branch]
    return nested.flatMap(item => branchAlternatives(item).map(alternative => ({ ...branch, value: [...ids, alternative] })))
}

export function isBranchMulti(branch) {
    if (branch.type === 'multi') {
        return true;
    } else {
        const tail = getBranchTail(branch)
        return tail.value.length > 0 ? isBranchMulti(tail) : false
    }
}

/*
 * Used to regenerate an expression after shifting
 */
export function branchToExpr(branch) {
    let result = []
    if (branch.type === 'multi') {
        return branch.value.map(it => branchToExpr(it)).join(' ')
    }
    branch = _branchAlias(branch)
    if (branch.flags !== undefined) { result = result.concat(branch.flags) }
    if (branch.repetition !== undefined) {
        result = result.concat('every', branch.repetition)
    }
    result = result.concat(branch.value.at(0))
    if (branch.shift) {
        result.push(formatShift(branch.shift))
    }
    branch.value.slice(1).forEach(item => result.push(typeof item === 'object' ? branchToExpr(item) : item))
    return result.join(' ')
}

/* 
 * make unique (remove shift, disable, remove multi, apply alias)
 * Used by Group
 */
export function getBranchHash(tree) {
    if (tree === undefined) return undefined;
    if (tree.type === 'multi') {
        return getBranchHash(_chooseSlotForSortBranch(tree))
    } else { // type branch
        tree = _branchAlias(tree)
        const result = []
        for (let i = 0; i < tree.value.length; i++) {
            const item = tree.value[i];
            if (typeof item === 'string') {
                if (isSlotIdGeneric(item)) {
                    result.push(getSlotIdFirstLevel(getSlotIdLevel(item)))
                } else {
                    result.push(item)
                }
            } else {
                const subresult = getBranchHash(item)
                if (subresult !== '') { 
                    result.push(subresult)
                }
            }
            if (i === 0 && tree.shift !== undefined) {
                result.push(formatShift(tree.shift))
            }
        }
        return result.join(' ');
    }
}

/**
 * Forme unique d'une ancre décalée : le décalage est porté par la dernière ancre nommée de son niveau
 * (cf. ANCHOR_IDS_BY_LEVEL, dans l'ordre des décalages). 'this_week + 1' → 'next_week', 'this_week + 3' →
 * 'following_week + 1', 'today + 2' → 'tomorrow + 1', 'this_month + 2' → 'next_month + 1'. C'est la forme que
 * produit la navigation (getSlotIdNextPrev depuis le dernier nom) : un même créneau a ainsi un seul chemin.
 * Use before grouping and toExpr
 */
export function _branchAlias(branch) {
    const [anchorId, ...rest] = branch.value
    if (!branch.shift || typeof anchorId !== 'string') return branch
    const anchors = ANCHOR_IDS_BY_LEVEL[getSlotIdLevel(anchorId)] ?? []
    const index = anchors.indexOf(anchorId)
    if (index === -1) return branch
    const target = index + branch.shift
    const last = anchors.length - 1
    const { shift, ...withoutShift } = branch
    if (target < 0) return { ...withoutShift, value: [anchors[0], ...rest], shift: target }
    return target <= last
        ? { ...withoutShift, value: [anchors[target], ...rest] }
        : { ...withoutShift, value: [anchors[last], ...rest], shift: target - last }
}

/**
 * Écriture d'un décalage dans une expression : 2 → '+ 2', -1 → '- 1'.
 * @param {number} shift décalage non nul
 */
export function formatShift(shift) {
    return shift < 0 ? `- ${-shift}` : `+ ${shift}`
}

export function _getBranchPreviousOrShift(branch) {
    if (branch.shift < 0) return branch  // plancher : la veille (today - 1) ne recule plus
    if (branch.shift !== undefined) {
        const newShift = branch.shift === 0 ? (branch.repetition !== undefined ? branch.repetition - 1 : 0) : branch.shift - 1;
        if (newShift === 0 && branch.shift !== 0) {
            // tomorrow + 1 → tomorrow : pas de shift 0, la forme de l'expression enregistrée, pour qu'un roulement de
            // plusieurs crans sur l'arbre donne le même résultat que des roulements successifs (cf. branchShiftTimes)
            const { shift, ...withoutShift } = branch
            return withoutShift
        }
        return {...branch, shift: newShift }
    } else {
        const slotId = getBranchFirstSlot(branch);
        const repetition = branch.repetition
        const newSlotId = getSlotIdPrevious(slotId, repetition)
        if (newSlotId === null) {
            // newSlotId === null signifie qu'on est déjà au premier id de la
            // séquence de slotId (cf. getSlotIdPrevious) : slotId EST ce premier id.
            // getSlotIdFirstLevel(level) ne convient pas ici — au niveau jour il
            // préfère les compléments (lundi) et casserait la famille d'une ancre
            // en répétition (today/tomorrow).
            const first = slotId
            if (repetition === undefined || repetition === 1) {
                return {...branch, value: [first].concat(branch.value.slice(1)) }
            } else {
                return {...branch, value: [first].concat(branch.value.slice(1)), shift: repetition - 1 }                
            }
        } else {
            return {...branch, value: [newSlotId].concat(branch.value.slice(1)) }
        }
    }
}

/**
 * internal use to transform a multi into a mono
 */
export function _chooseSlotForSortBranch (multi) {
    multi = branchRemoveDisable(multi)
    const level = getSlotIdLevel(multi.value.at(0).value.at(0))
    const todaySlot = getBranchCurrentPath(level);
    const hasToday = multi.value.find(slot => isBranchEqualOrInclude(slot, todaySlot));
    if (hasToday) {
        return hasToday
    } else {
        return multi.value[0];
    }
}

function _applyTestOnBranchOr(branch, testFunc) {
    if (branch.type === 'multi') {
        return branch.value.some(item => _applyTestOnBranchOr(item, testFunc))
    } else {
        return testFunc(branch) || branch.value.slice(1).some(item => (typeof item === 'object') && _applyTestOnBranchOr(item, testFunc))
    }
}

function _applyTestOnBranchAnd(branch, testFunc) {
    if (branch.type === 'multi') {
        return branch.value.some(item => _applyTestOnBranchAnd(item, testFunc))
    } else {
        return testFunc(branch) && branch.value.slice(1).some(item => (typeof item === 'object') && _applyTestOnBranchAnd(item, testFunc))
    }
}

/**
 * append at starting
 */
export function _appendStartToBranch(toAppend, branch) {
    if (branch.flags !== undefined || branch.shift !== undefined || branch.repetition !== undefined) {
        return { type: 'branch', value: [ toAppend, branch ] };
    } else {
        return { type: 'branch', value: [ toAppend ].concat(branch.value) };
    }
}

export function branchAppendEnd(toAppend, branch) {
    if (toAppend.flags !== undefined || toAppend.shift !== undefined || toAppend.repetition !== undefined) {
        return {...branch, value: branch.value.concat(toAppend)}
    } else {
        return {...branch, value: branch.value.concat(toAppend.value)}
    }
}
