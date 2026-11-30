import Slot from "./slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { getSlotsForRow, getHourSlotsForRow, slotViewListSelection, slotViewListDaySections } from "../data/slot-view";
import { getSlotIdLevel } from "../data/slot-id";
import { getBranchHash, branchComplete } from "../data/slot-branch";
import { getCurrentWeekdayId } from "../data/slot-date";
import { findTaskBySlotExpr, keepTasksOnFilteredSlot } from "../data/task";
import { rowLabel } from "./level-label";
import { Parser } from "../data/parser";
import { IDizer } from "../utils/stringUtil";
import React from "react";

const parser = new Parser();

// Clés de titre des lignes génériques (cf. ROW_TITLES, source unique partagée avec le tree).
const GENERIC_TITLE_KEY = { 1: 'mois', 2: 'semaine' };

function computeTaskPaths(tasks) {
    return tasks
        .map(t => { const h = getBranchHash(branchComplete(parser.parse(t.slotExpr))); return h ? IDizer(h) : null })
        .filter(Boolean);
}

// Ordre des colonnes de l'axe temporel (index → nom), pour les data-testid de cellule.
const LIST_COLS = ['past', 'present', 'future'];

// Contenu d'une cellule : plusieurs slots empilés (Future des niveaux absolus), un slot
// unique, ou rien (colonne Past des lignes rolling/weekDays, cellule week-end vide).
// Fusion today (L3) : toutes les cases de la liste appliquent la table (mergeDays), pour que le bubbling exclue
// des cases parentes les tâches captées par l'équivalence.
function cellContent(cell, tasks) {
    if (Array.isArray(cell)) {
        return cell.map((s, i) => <div key={i} className={i > 0 ? "mt-2" : ""}><Slot slot={s} tasks={tasks} mergeDays /></div>);
    }
    return cell ? <Slot slot={cell} tasks={tasks} mergeDays /> : null;
}

// filterSlots : chemins du filtre créneau actif. Même règle de placement que Slot : une case ne compte
// une tâche multiple que si elle l'affiche (cf. keepTasksOnFilteredSlot).
export default function SlotViewList({ tasks, conf, snapDates, filterSlots, dayEquivalence }) {
    // Vérité unique : tasks = ensemble filtré (identique au TaskPanel), disposé par bubbling.
    const allListTasks = tasks;
    const taskPaths = computeTaskPaths(allListTasks);
    const maxLevel = conf.levelMaxIncluded;
    const currentWeekday = getCurrentWeekdayId(snapDates);

    // Lignes Mois/Semaine : axe temporel Past/Present/Future (getSlotsForRow). Les weekdays
    // mappés par today/tomorrow sont injectés sous this_week pour que son bubbling les exclue
    // (sinon double affichage : case weekday + remontée à this_week).
    const genericRows = slotViewListSelection(currentWeekday, conf, taskPaths)
        .filter(item => getSlotIdLevel(item[0].id) <= 2)
        .map(item => {
            const depth = getSlotIdLevel(item[0].id);
            return { key: `gen-${depth}`, depth, titleKey: GENERIC_TITLE_KEY[depth], cells: getSlotsForRow(item) };
        })
        .sort((a, b) => b.depth - a.depth); // du plus profond au plus superficiel : Semaine (haut) → Mois

    // Niveau jour : deux sections parallèles (rollingDays / weekDays) partageant les colonnes
    // Past/Present/Future, entrelacées par niveau (option B). rollingDays : today → Present,
    // tomorrow → Future (une cellule = un slot). weekDays : today → Present, jours après today
    // → Future (empilés), avant today → Past (empilés). Chaque weekday a sa case, aucun ne
    // remonte à this_week.
    // Fusion today (étape 3, rollingDays conservée) : les weekdays équivalents à today/tomorrow sont retirés,
    // leurs tâches se placent dans today/tomorrow par l'équivalence.
    const { rolling, weekday } = slotViewListDaySections(currentWeekday, maxLevel, dayEquivalence);
    const showDay = !maxLevel || maxLevel >= 3;
    const showHour = !maxLevel || maxLevel >= 4;

    // weekDays = famille de jour SECONDAIRE de la vue list : un jour Past/Future ne s'affiche
    // que s'il porte une tâche (le present reste toujours affiché, aligné verticalement sur le
    // today de rollingDays). Symétrique de la ligne heure secondaire (weekHours) et cohérent
    // avec rollingDays (principal), qui n'a aucune cellule Past. rollingDays reste inconditionnel.
    // Sous fusion, le present est retiré : la ligne n'apparaît que si un jour Past/Future porte une tâche (L5).
    const tasksPlacedIn = (slot) => keepTasksOnFilteredSlot(findTaskBySlotExpr(allListTasks, slot, false, dayEquivalence), slot, filterSlots, dayEquivalence);
    const keepIfHasTask = (slots) => slots.filter(s => tasksPlacedIn(s).length > 0);
    const weekdayPast = keepIfHasTask(weekday.past);
    const weekdayFuture = keepIfHasTask(weekday.future);
    const hasWeekday = weekdayPast.length > 0 || weekday.present || weekdayFuture.length > 0;

    // Seul le jour present d'une section porte matin/aprem en inner (past/future sont
    // strippés, cf. slotViewListDaySections) : la ligne heure d'une section se déduit donc
    // du seul jour present, réparti sur Past/Present/Future par getHourSlotsForRow.
    const rowHasTasks = (cells) => cells.some(c => c && tasksPlacedIn(c).length > 0);

    const hourRows = [];
    const dayRows = [];

    if (showDay) {
        dayRows.push({ key: 'rolling-jour', titleKey: 'rollingDays', cells: [null, rolling.present, rolling.future] });
        if (hasWeekday) {
            dayRows.push({ key: 'weekdays-jour', titleKey: 'weekDays', cells: [weekdayPast, weekday.present, weekdayFuture] });
        }
        if (showHour) {
            // rollingDays = type de jour PRINCIPAL de la vue list : sa ligne heure est
            // structurelle et s'affiche toujours, même sans tâche. weekDays = type SECONDAIRE :
            // sa ligne heure n'apparaît que si elle contient des tâches (symétrique du tree, où
            // le principal est weekDays — toujours affiché — et le secondaire rolling — si tâches).
            hourRows.push({ key: 'rolling-heure', titleKey: 'rollingHours', cells: getHourSlotsForRow(rolling.present) });
            if (hasWeekday) {
                const weekdayHourCells = getHourSlotsForRow(weekday.present);
                if (rowHasTasks(weekdayHourCells)) {
                    hourRows.push({ key: 'weekdays-heure', titleKey: 'weekHours', cells: weekdayHourCells });
                }
            }
        }
    }

    // Du plus profond au plus superficiel : heure en haut, puis jour, Semaine, Mois en dernier.
    const rows = [...hourRows, ...dayRows, ...genericRows];

    return (
        <DashedTable columns={3}>
            <DashedColumnHeader>Past</DashedColumnHeader>
            <DashedColumnHeader>Present</DashedColumnHeader>
            <DashedColumnHeader>Future</DashedColumnHeader>

            {rows.map(row => (
                <React.Fragment key={row.key}>
                    <DashedRowHeader data-testid={`row-${row.key}`}>{rowLabel(row.titleKey)}</DashedRowHeader>
                    {row.cells.map((cell, cellIdx) => (
                        <DashedCell key={cellIdx} data-testid={`lcell-${row.key}-${LIST_COLS[cellIdx]}`}>{cellContent(cell, allListTasks)}</DashedCell>
                    ))}
                </React.Fragment>
            ))}
        </DashedTable>
    );
}
