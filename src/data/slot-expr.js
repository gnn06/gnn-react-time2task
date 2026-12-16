import { Parser } from './parser'
import { branchComplete, isBranchRepeat1, isBranchRepeat2, isBranchSimple, isBranchUnique, isBranchMulti, branchToExpr, branchApplyDayEquivalence, getBranchHash } from './slot-branch'
import { IDizer } from '../utils/stringUtil'
import { branchCompare, branchRemoveContaining, isBranchEqualDeep, isBranchEqualOrInclude } from './slot-branch++'
import { SlotPath } from './slot-path'
import { branchToTree, treeAdd, treeRemoveNegativeShift, treetoBranch } from './tree'

/**
 * Chemin localisé d'un créneau simple : complété par ses parents (`today` → `this_month this_week today`,
 * `next_week` → `this_month next_week`). null si l'expression n'est pas un chemin simple (multi, invalide).
 * @param {string} slotExpr
 * @returns {string | null}
 */
export function slotPathComplete(slotExpr) {
    const branch = parser.parse(slotExpr)
    if (branch === undefined) return null
    const hash = getBranchHash(branchComplete(branch))
    return hash ? IDizer(hash).join(' ') : null
}

/* check if only branch and no multi, used in filter */
export function isSlotSimple(slotExpr) {
    try {
        const parser = new Parser()
        const tree = parser.parse(slotExpr)
        return isBranchSimple(tree)
    } catch (error) {
        console.error(error, 'caused by ', slotExpr)
        return false;
    }
}

export function isSlotRepeat2(slotExpr) {
    try {
        const parser = new Parser()
        const tree = parser.parse(slotExpr)
        return isBranchRepeat2(tree)
    } catch (error) {
        console.error(error, 'caused by ', slotExpr)
        return false;
    }
}

export function isSlotRepeat1(slotExpr) {
    try {
        const parser = new Parser()
        const tree = parser.parse(slotExpr)
        return tree !== undefined ? isBranchRepeat1(tree) : false
    } catch (error) {
        console.error(error, 'caused by ', slotExpr)
        return false;
    }
}

export function isSlotUnique(slotExpr) {
    try {
        const parser = new Parser()
        const tree = parser.parse(slotExpr)
        return tree !== undefined ? isBranchUnique(tree) : false
    } catch (error) {
        console.error(error, 'caused by ', slotExpr)
        return false;
    }
}

export function isSlotMulti(slotExpr) {
    try {
        const parser = new Parser()
        const tree = parser.parse(slotExpr)
        return tree !== undefined ? isBranchMulti(tree) : false
    } catch (error) {
        console.error(error, 'caused by ', slotExpr)
        return false;
    }
}

/**
 * 
 * @param { mono or multi complete slotPath} obj1 obj2. if a multi slot is given, compare on first slot
 * @returns 
 * public, used by task sorting
 */
export function slotCompare(slotExpr1, slotExpr2) {
    const parser = new Parser()
    const tree1 = branchComplete(parser.parse(slotExpr1))
    const tree2 = branchComplete(parser.parse(slotExpr2))
    return branchCompare(tree1, tree2)
}

/**
 * test is two path have the same path.
 * differs from slotIsInOther slotEqual('this_week lundi', 'this_week') = false)
 * @param slotExpr complete slotPath
 * @returns boolean
 * public used by filtering with NONE
 * @param fusionWeekday jour de fusion today (cf. getFusionWeekday) : facultative, les deux créneaux sont normalisés
 */
export function isSlotEqual(slotExpr, otherSlotExpr, withRepeat = false, fusionWeekday = undefined) {
    const parser = new Parser()
    const tree1 = branchApplyDayEquivalence(branchComplete(parser.parse(slotExpr)), fusionWeekday)
    const tree2 = branchApplyDayEquivalence(branchComplete(parser.parse(otherSlotExpr)), fusionWeekday)
    return isBranchEqualDeep(tree1, tree2, withRepeat)
}

/**
 * is first slot is inside second one
 * 'week lundi' is in 'week'
 * differs from slotEqual (slotIsInOther('this_week lundi', 'this_week') = true)
 * module private
 * @param mono complete slot. if Given multi, test on first slot
 * public used by filtering (except with NONE), view placement (placeTasks)
 *
 * branchComplete est appliqué aux deux arguments : un slotExpr incomplet (ex: "following_week + 1")
 * est correctement comparé à un chemin complet (ex: "this_month following_week + 1").
 * @param fusionWeekday jour de fusion today (cf. getFusionWeekday) : facultative, les deux créneaux sont normalisés
 */
export function isSlotEqualOrInclude(slotExpr, otherSlotExpr, withRepeat = false, fusionWeekday = undefined) {
    const parser = new Parser()
    const tree1 = branchApplyDayEquivalence(branchComplete(parser.parse(slotExpr)), fusionWeekday)
    const tree2 = branchApplyDayEquivalence(branchComplete(parser.parse(otherSlotExpr)), fusionWeekday)
    return isBranchEqualOrInclude(tree1, tree2, withRepeat)
}

/**
 * true si les deux slots sont égaux ou si l'un contient l'autre (même chemin dans l'arbre des slots).
 * 'this_week mardi' et 'this_week' : true ; 'this_week lundi' et 'this_week mardi' : false.
 * @param slotExpr, otherSlotExpr slots mono (un seul chemin chacun)
 * @param fusionWeekday jour de fusion today (cf. getFusionWeekday), facultative
 */
export function isSlotNested(slotExpr, otherSlotExpr, fusionWeekday = undefined) {
    return isSlotEqualOrInclude(slotExpr, otherSlotExpr, false, fusionWeekday)
        || isSlotEqualOrInclude(otherSlotExpr, slotExpr, false, fusionWeekday)
}

const parser = new Parser()

/**
 * Expression d'une tâche déposée sur une case : la case est ajoutée aux créneaux de la tâche. Les créneaux de la
 * corbeille (today - 1) sont d'abord retirés : la case les remplace (cf. treeRemoveNegativeShift).
 */
export function slotExprAdd(origBranch, branchToAdd) {
    const branch = parser.parse(origBranch)
    const tmpTree = branch !== undefined ? treeRemoveNegativeShift(branchToTree(branchComplete(branch))) : null
    const tree =    tmpTree !== null ? {value:'', child: [tmpTree]} : {value:'',child:[]}
    const pathToAdd = new SlotPath(branchToAdd)
    treeAdd(tree, pathToAdd)
    const newBranch = treetoBranch(tree.child[0])
    const newExpr = branchToExpr(newBranch)
    return newExpr
}

/**
 * Expression sans ses créneaux englobants (affiner remplace, cf. docs/slot-model-spec.md, règle 6) :
 * `this_week | this_week vendredi` → `this_month this_week vendredi`. Appliquée à l'enregistrement d'une saisie
 * libre (TaskDialog), seul moyen de produire un créneau englobant. Rien à retirer, ou expression illisible : le texte
 * saisi est renvoyé tel quel.
 * ÉCART CONNU : la comparaison ignore la répétition. Un créneau englobant répété est retiré et sa répétition perdue
 * (`every 1 this_week | this_week mercredi` → `this_month this_week mercredi`). Non corrigé tant que l'usage n'a pas
 * montré que ce cas se produit (saisie libre seulement). Correction envisagée : exclure les créneaux répétés de la
 * normalisation, comme les désactivés (cf. branchRemoveContaining).
 * @param {string} slotExpr
 */
export function slotExprRemoveContaining(slotExpr) {
    if (!slotExpr) return slotExpr
    try {
        const branch = parser.parse(slotExpr)
        if (branch === undefined) return slotExpr
        const completed = branchComplete(branch)
        const result = branchRemoveContaining(completed)
        return result === completed ? slotExpr : branchToExpr(result)
    } catch {
        return slotExpr
    }
}
