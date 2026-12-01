import { Parser } from './parser'
import { branchComplete, isBranchRepeat1, isBranchRepeat2, isBranchSimple, isBranchUnique, isBranchMulti, branchToExpr, branchApplyDayEquivalence } from './slot-branch'
import { branchCompare, isBranchEqualDeep, isBranchEqualOrInclude } from './slot-branch++'
import { SlotPath } from './slot-path'
import { branchToTree, treeAdd, treetoBranch } from './tree'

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
 * public used by filtering with NONE, slotView on not terminal node (findTaskBySlotExpr)
 * @param dayEquivalence table de fusion today (cf. getDayEquivalence) : facultative, les deux créneaux sont normalisés
 */
export function isSlotEqual(slotExpr, otherSlotExpr, withRepeat = false, dayEquivalence = undefined) {
    const parser = new Parser()
    const tree1 = branchApplyDayEquivalence(branchComplete(parser.parse(slotExpr)), dayEquivalence)
    const tree2 = branchApplyDayEquivalence(branchComplete(parser.parse(otherSlotExpr)), dayEquivalence)
    return isBranchEqualDeep(tree1, tree2, withRepeat)
}

/**
 * is first slot is inside second one
 * 'week lundi' is in 'week'
 * differs from slotEqual (slotIsInOther('this_week lundi', 'this_week') = true)
 * module private
 * @param mono complete slot. if Given multi, test on first slot
 * public used by filtering (except with NONE), slotview on terminal node (findTaskBySlotExpr)
 *
 * branchComplete est appliqué aux deux arguments : un slotExpr incomplet (ex: "following_week + 1")
 * est correctement comparé à un chemin complet (ex: "this_month following_week + 1").
 * @param dayEquivalence table de fusion today (cf. getDayEquivalence) : facultative, les deux créneaux sont normalisés
 */
export function isSlotEqualOrInclude(slotExpr, otherSlotExpr, withRepeat = false, dayEquivalence = undefined) {
    const parser = new Parser()
    const tree1 = branchApplyDayEquivalence(branchComplete(parser.parse(slotExpr)), dayEquivalence)
    const tree2 = branchApplyDayEquivalence(branchComplete(parser.parse(otherSlotExpr)), dayEquivalence)
    return isBranchEqualOrInclude(tree1, tree2, withRepeat)
}

/**
 * true si les deux slots sont égaux ou si l'un contient l'autre (même chemin dans l'arbre des slots).
 * 'this_week mardi' et 'this_week' : true ; 'this_week lundi' et 'this_week mardi' : false.
 * @param slotExpr, otherSlotExpr slots mono (un seul chemin chacun)
 * @param dayEquivalence table de fusion today (cf. getDayEquivalence), facultative
 */
export function isSlotNested(slotExpr, otherSlotExpr, dayEquivalence = undefined) {
    return isSlotEqualOrInclude(slotExpr, otherSlotExpr, false, dayEquivalence)
        || isSlotEqualOrInclude(otherSlotExpr, slotExpr, false, dayEquivalence)
}

const parser = new Parser()

export function slotExprAdd(origBranch, branchToAdd) {
    const branch = parser.parse(origBranch)
    const tmpTree = branch !== undefined ? branchToTree(branchComplete(branch)) : {value:'',child:[]}
    const tree =    branch !== undefined ? {value:'', child: [tmpTree]} : tmpTree
    const pathToAdd = new SlotPath(branchToAdd)
    treeAdd(tree, pathToAdd)
    const newBranch = treetoBranch(tree.child[0])
    const newExpr = branchToExpr(newBranch)
    return newExpr
}
