// Étapes B et D du pipeline de la vue ligne (cf. docs/vue-refactor.md, docs/line-view-spec.md) : B construit les
// cases à partir du filtre créneau ; D les met en page. Les étapes A (normalizeTasks) et C (placeTasks) sont communes
// aux vues.
//
// Les cases affichées sont calculées une fois, en amont (lineCells) : la grille (B) et la mise en page (D) en dérivent.
//
// Un seul créneau filtré : la vue ligne ne prend pas en charge le filtre à plusieurs créneaux (message dans SlotViewLine).
import { getSlotIdLevel, rollingDayWeekday, slotIdInsertionIndex, SLOTIDS_BY_LEVEL } from './slot-id';
import { CURRENT_WEEK_PATH, daySlotIdsHiddenByFusion, LINE_FAMILIES, LineFamily, Slot, weekRollingDays } from './slot-view';
import { FusionWeekday } from './view-tasks';
import { layoutOthers, placeTasks, ViewOthers, ViewPlacement } from './view-placement';
import { slotPathComplete } from './slot-expr';
import { getBranchHash } from './slot-branch';
import { IDizer } from '../utils/stringUtil';
import { Branch, displayedAlternatives, NormalizedTask, parseNormalized } from './view-tasks';
import { filterSlotExpr } from './task';
import { makeFilterCombine } from './filter-engine';
import { isBranchEqualDeep, isBranchEqualOrInclude } from './slot-branch++';

export { LINE_FAMILIES };
export type { LineFamily };

const DAY_LEVEL = 3;
const HOUR_LEVEL = 4;
const WEEKDAY_IDS: string[] = SLOTIDS_BY_LEVEL['3'];
const HOUR_IDS: string[] = SLOTIDS_BY_LEVEL['4'];
const ROLLING_IDS = ['today', 'tomorrow'];


/** Créneaux enfants d'un créneau de niveau `level`, famille relatifParent (aucun sous le niveau heure). */
const childIds = (level: number): string[] => SLOTIDS_BY_LEVEL[level + 1] ?? [];

/** Identifiants d'un chemin ; un id décalé (`tomorrow + 1`) reste un seul identifiant. */
const tokensOf = (path: string): string[] => IDizer(path) ?? [];
const lastId = (path: string): string => tokensOf(path).at(-1) ?? '';
/** Jour glissant : today, tomorrow ou jour décalé (tomorrow + n, today - 1). */
const isRollingDay = (id: string): boolean => ROLLING_IDS.includes(id.split(' ')[0]);

/** Niveau du créneau filtré (1 = mois … 4 = heure) ; null sans filtre créneau. */
export function lineFilterLevel(filterSlots: string[]): number | null {
    const [filterPath] = filterSlots;
    return filterPath ? getSlotIdLevel(lastId(filterPath)) : null;
}

/** Niveaux proposés par le menu Niveau en vue ligne : celui du filtre et le suivant (rien sous le niveau heure). */
export function lineLevelChoices(filterLevel: number): number[] {
    return filterLevel >= HOUR_LEVEL ? [filterLevel] : [filterLevel, filterLevel + 1];
}

/**
 * Niveau affiché en vue ligne : la valeur enregistrée (levelMaxIncluded, commune aux vues) ramenée dans les niveaux
 * proposés, sans réécrire la conf. null (« tous les niveaux ») donne le niveau suivant.
 */
export function lineDisplayedLevel(levelMaxIncluded: number | null, filterLevel: number): number {
    const choices = lineLevelChoices(filterLevel);
    const [min, max] = [choices[0], choices.at(-1) as number];
    if (levelMaxIncluded === null) return max;
    return Math.min(Math.max(levelMaxIncluded, min), max);
}

/** Clé du titre de ligne (cf. ROW_TITLES de level-label) par niveau et par famille. */
/**
 * « Voir autour » (cf. docs/line-view-spec.md) : raison pour laquelle l'interrupteur est grisé, ou null s'il est actif.
 * Option propre à la vue ligne, qui demande un seul créneau filtré (filtre multiple : à décider, cf. Hors périmètre de la spec).
 */
export function lineAroundDisabledReason(view: string, filterSlots: string[]): string | null {
    if (view !== 'line') return 'Voir autour : vue ligne seulement';
    if (filterSlots.length === 0) return 'Voir autour : sans effet sans filtre créneau';
    if (filterSlots.length > 1) return 'Voir autour : sans effet avec un filtre à plusieurs créneaux';
    return null;
}

/**
 * Aperçu sans filtre (étape 3, cf. docs/line-view-spec.md) : en vue ligne, sans filtre créneau, la vue montre un aperçu
 * grisé au lieu d'un écran vide. Point d'application unique de cette condition (vue et barre de contrôles).
 */
export function isLinePreview(view: string, filterSlots: string[]): boolean {
    return view === 'line' && filterSlots.length === 0;
}

const ROW_TITLE: Record<number, Record<LineFamily, string>> = {
    1: { weekDays: 'mois', rollingDays: 'mois' },
    2: { weekDays: 'semaine', rollingDays: 'semaine' },
    3: { weekDays: 'weekDays', rollingDays: 'rollingDays' },
    4: { weekDays: 'weekHours', rollingDays: 'rollingHours' },
};

const join = (...tokens: (string | null)[]): string => tokens.filter(Boolean).join(' ');

export interface LineCellsConf {
    levelMaxIncluded: number | null,
    families?: LineFamily[],
    /** Créneaux décalés (`tomorrow + n`, `following_week + n`) portés par les tâches (cf. lineShiftedSlots) : seuls
     *  ceux-là ont une case, contrairement aux créneaux nommés. */
    shiftedSlots?: string[],
}

const parentOf = (path: string): string => tokensOf(path).slice(0, -1).join(' ');
/** Ajoute des créneaux à une série de frères, chacun à son rang (cf. slotIdInsertionIndex : période précédente avant son ancre). */
const insertPaths = (paths: string[], added: string[]): string[] => added.reduce((acc, path) => {
    const at = slotIdInsertionIndex(acc.map(lastId), lastId(path));
    return [...acc.slice(0, at), path, ...acc.slice(at)];
}, paths);
const shiftOf = (id: string): number => {
    const [, sign, shift] = id.match(/ ([+-]) (\d+)$/) ?? [];
    return shift ? (sign === '-' ? -1 : 1) * parseInt(shift) : 0;
};
const SHIFTED_ID = /^\S+ [+-] \d+$/;

/**
 * Créneaux décalés (forme unique de _branchAlias : `tomorrow + n`, `following_week + n`) sur lesquels les tâches
 * sont placées : chemin complet jusqu'au créneau décalé, sans doublon, par parent puis par décalage. Seuls
 * ceux-là ont une case en vue ligne.
 */
export function lineShiftedSlots<T>(tasks: NormalizedTask<T>[]): string[] {
    const paths = new Set(tasks.flatMap(({ alternatives }) => alternatives)
        .map(alternative => IDizer(getBranchHash(alternative) ?? '') ?? [])
        .flatMap((tokens: string[]) => tokens.flatMap((id: string, i: number) => SHIFTED_ID.test(id) ? [tokens.slice(0, i + 1).join(' ')] : [])));
    return [...paths].sort((a, b) => parentOf(a).localeCompare(parentOf(b)) || shiftOf(lastId(a)) - shiftOf(lastId(b)));
}

export interface LineCellsRow {
    key: string,
    /** Clé du libellé de ligne (cf. rowLabel). */
    titleKey: string,
    /** Chemin de la case de chaque colonne ; null = colonne vide sur cette ligne. */
    paths: (string | null)[],
}

/** Cases affichées : lignes (une par famille) alignées sur les mêmes colonnes. */
export interface LineCells {
    columns: number,
    rows: LineCellsRow[],
    /** Ids des créneaux filtrés ; vide = aucun filtre créneau (pas de zone « Autres créneaux »). */
    filterSlotIds: string[],
    /** Niveau affiché ; null sans case. */
    level: number | null,
    /**
     * Chemin de la case du créneau filtré (tâches posées sur lui), tel qu'il est affiché (fusion : `mercredi` →
     * `today`) ; null quand le niveau affiché est celui du filtre, ou sans case.
     */
    filtered: string | null,
}

/** Jour d'une colonne : le weekday et le jour glissant qui tombe ce jour-là (s'il y en a un). */
interface DayColumn { weekday: string | null, rolling: string | null }

/**
 * Cases affichées par la vue ligne (cf. docs/line-view-spec.md) : les créneaux du niveau affiché et des familles
 * cochées contenus dans le créneau filtré, vides compris. Aux niveaux jour et heure, une ligne par famille : un jour
 * glissant est dans la colonne de son weekday, et n'est affiché que s'il tombe dans le créneau filtré. Une colonne
 * vide sur toutes les lignes est retirée (famille rollingDays seule : today, tomorrow).
 * @param filterSlots chemins du filtre créneau (currentFilter.slots) ; vide = aucune case
 * @param conf levelMaxIncluded (niveau enregistré, cf. lineDisplayedLevel) et familles cochées
 * Fusion today, les deux familles cochées : le jour glissant remplace son weekday équivalent, à sa place, sur la
 * ligne weekDays (une seule case par jour fusionné). Une seule famille cochée : rien ne change, le placement (étape C)
 * met les tâches du jour fusionné dans la case affichée.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates)) ; null = aucun jour glissant situable
 * @param fusionWeekday jour de fusion today (cf. useFusionWeekday) ; null = pas de fusion
 */
export function lineCells(filterSlots: string[], conf: LineCellsConf, currentWeekday: string | null, fusionWeekday: FusionWeekday = null): LineCells {
    // Le filtre peut être enregistré sous forme courte (`today` : sélecteur avec la fusion today). Les cases et la
    // grille partent du chemin localisé : sans sa chaîne this_month → this_week, le placement créerait ces cases à la
    // racine et y rangerait aussi chaque tâche (zone « Autres créneaux » en double).
    const [filterPath] = filterSlots.map(path => slotPathComplete(path) ?? path);
    const filterSlotIds = filterSlots.map(lastId);
    const noCells: LineCells = { columns: 0, rows: [], filterSlotIds, level: null, filtered: null };
    if (!filterPath) return noCells;
    const tokens = tokensOf(filterPath);
    const filterLevel = getSlotIdLevel(lastId(filterPath));
    const level = lineDisplayedLevel(conf.levelMaxIncluded, filterLevel);

    // Créneaux décalés portés par les tâches, directement sous un créneau donné, d'un niveau donné.
    const shiftedUnder = (parentPath: string, slotLevel: number) => (conf.shiftedSlots ?? [])
        .filter(path => parentOf(path) === parentPath && getSlotIdLevel(lastId(path)) === slotLevel);

    if (level < DAY_LEVEL) {
        const paths = level > filterLevel
            ? insertPaths(childIds(filterLevel).map(id => join(filterPath, id)), shiftedUnder(filterPath, level))
            : [filterPath];
        return {
            columns: paths.length, rows: [{ key: ROW_TITLE[level].weekDays, titleKey: ROW_TITLE[level].weekDays, paths }],
            filterSlotIds, level, filtered: level > filterLevel ? filterPath : null,
        };
    }

    const dayIndex = tokens.findIndex(token => getSlotIdLevel(token) === DAY_LEVEL);
    const weekPath = dayIndex >= 0 ? tokens.slice(0, dayIndex).join(' ') : filterPath;
    const isCurrentWeek = weekPath === CURRENT_WEEK_PATH && currentWeekday !== null;
    // Jours glissants qui ont une case : today, tomorrow, les jours décalés portant une tâche et, sous fusion, tous ceux
    // de la semaine jusqu'à vendredi (ils remplacent leur weekday, même vides).
    const rollingIds = [...new Set([...ROLLING_IDS, ...shiftedUnder(weekPath, DAY_LEVEL).map(lastId).filter(isRollingDay),
        ...(isCurrentWeek ? weekRollingDays(fusionWeekday) : [])])];
    // Jour glissant qui tombe un weekday donné (week-end exclu, cf. rollingDayWeekday) ; seulement en semaine courante.
    const rollingAt = (weekday: string | null) => isCurrentWeek && weekday
        ? rollingIds.find(id => rollingDayWeekday(id, currentWeekday as string) === weekday) ?? null
        : null;
    const weekdayOf = (day: string) => WEEKDAY_IDS.includes(day) ? day
        : isCurrentWeek ? rollingDayWeekday(day, currentWeekday as string) : null;

    const families = conf.families ?? LINE_FAMILIES;
    const columnDays: DayColumn[] = dayIndex < 0
        ? WEEKDAY_IDS.map(weekday => ({ weekday, rolling: rollingAt(weekday) }))
        : [(day => ({ weekday: weekdayOf(day), rolling: isRollingDay(day) ? day : rollingAt(weekdayOf(day)) }))(tokens[dayIndex])];
    // Fusion : les weekdays fusionnés cèdent leur case au jour glissant (famille rollingDays conservée).
    const fusedWeekdays = LINE_FAMILIES.every(family => families.includes(family))
        ? daySlotIdsHiddenByFusion(fusionWeekday, 'rollingDays', rollingIds) : [];
    const days = columnDays.map(day => day.rolling && day.weekday && fusedWeekdays.includes(day.weekday)
        ? { weekday: day.rolling, rolling: null } : day);
    const hours: (string | null)[] = level < HOUR_LEVEL ? [null]
        : filterLevel === HOUR_LEVEL ? [lastId(filterPath)] : HOUR_IDS;

    const familyPaths = (family: LineFamily) => days.flatMap(day => hours.map(hour => {
        const id = family === 'weekDays' ? day.weekday : day.rolling;
        return id ? join(weekPath, id, hour) : null;
    }));
    const rows = LINE_FAMILIES
        .filter(family => families.includes(family))
        .map(family => ({ key: ROW_TITLE[level][family], titleKey: ROW_TITLE[level][family], paths: familyPaths(family) }))
        .filter(row => row.paths.some(Boolean));
    if (rows.length === 0) return noCells;

    const keptColumns = rows[0].paths.map((_, i) => i).filter(i => rows.some(row => row.paths[i]));
    // Case du créneau filtré : le créneau filtré s'il contient une case affichée ; sinon (fusion : mercredi cède sa
    // place à today) l'ancêtre, au niveau du filtre, des cases affichées.
    const cellPaths = rows.flatMap(row => row.paths).filter((path): path is string => path !== null);
    const filtered = level === filterLevel ? null
        : cellPaths.some(path => path.startsWith(filterPath + ' ')) ? filterPath
        : tokensOf(cellPaths[0]).slice(0, tokens.length).join(' ');
    return {
        columns: keptColumns.length,
        rows: rows.map(row => ({ ...row, paths: keptColumns.map(i => row.paths[i]) })),
        filterSlotIds, level, filtered,
    };
}

/** « Voir autour » : parents et frères voisins du créneau filtré (cf. docs/line-view-spec.md). Chemins complets. */
export interface LineAround {
    /** Créneau filtré tel que la vue l'affiche (fusion : `mercredi` → `today`). */
    filtered: string,
    /** Ancêtres du créneau filtré, du plus large au plus proche. */
    parents: string[],
    /**
     * Frères de la colonne qui précède celle du créneau filtré, un par famille affichée (celle du créneau filtré
     * d'abord) ; vide en début de série.
     */
    before: string[],
    /** Frères de la colonne qui suit celle du créneau filtré, un par famille affichée ; vide en fin de série. */
    after: string[],
}

/**
 * « Voir autour » (cf. docs/line-view-spec.md) : les parents du créneau filtré et ses frères voisins. Les frères sont
 * pris parmi les cases que la vue afficherait pour le parent au niveau du filtre (lineCells : mêmes familles, même
 * fusion, mêmes créneaux décalés), sur la ligne du créneau filtré ; en bout de série, un seul voisin.
 * @return null sans filtre ou avec un filtre à plusieurs créneaux (cf. lineAroundDisabledReason)
 */
export function lineAround(filterSlots: string[], conf: LineCellsConf, currentWeekday: string | null, fusionWeekday: FusionWeekday = null): LineAround | null {
    if (filterSlots.length !== 1) return null;
    const filterPath = slotPathComplete(filterSlots[0]) ?? filterSlots[0];
    const filterLevel = getSlotIdLevel(lastId(filterPath));
    const parentPath = parentOf(filterPath);

    // Lignes (une par famille) des cases que la vue afficherait pour le parent, au niveau du filtre, colonnes alignées.
    let rows: (string | null)[][];
    let row: (string | null)[] | undefined;
    let index: number;
    if (!parentPath) {
        // Mois : pas de parent, les mois dans l'ordre (mois décalés hors périmètre, cf. line-view.todo.md), précédés du mois
        // précédent s'il porte une tâche (cf. docs/line-view-spec.md, Période précédente).
        const previousMonths = (conf.shiftedSlots ?? []).filter(path => !parentOf(path) && lastId(path).includes(' - '));
        rows = [insertPaths(SLOTIDS_BY_LEVEL[filterLevel] ?? [], previousMonths)];
        row = rows[0];
        index = row.indexOf(filterPath);
    } else {
        const levelConf = { ...conf, levelMaxIncluded: filterLevel };
        // Case(s) du créneau filtré telles que la vue les affiche (fusion : mercredi → today).
        const displayed = lineCells([filterPath], levelConf, currentWeekday, fusionWeekday).rows.flatMap(r => r.paths);
        rows = lineCells([parentPath], levelConf, currentWeekday, fusionWeekday).rows.map(r => r.paths);
        const position = (paths: (string | null)[]) => paths.includes(filterPath) ? paths.indexOf(filterPath)
            : paths.findIndex(path => path !== null && displayed.includes(path));
        row = rows.find(paths => paths.includes(filterPath)) ?? rows.find(paths => position(paths) >= 0);
        index = row ? position(row) : -1;
    }
    // Parents du créneau tel qu'il est affiché (fusion : `mercredi matin` → parent `today`), pour qu'ils soient des cases
    // de la grille.
    const filtered = row && index >= 0 ? row[index] as string : filterPath;
    const tokens = tokensOf(filtered);
    const parents = tokens.slice(0, -1).map((_, i) => tokens.slice(0, i + 1).join(' '));
    if (index < 0) return { filtered, parents, before: [], after: [] };
    // Frères : les cases d'une colonne adjacente, une par famille, sous le même parent que le créneau affiché (sans
    // fusion, la ligne `mercredi` n'apporte pas `mercredi aprem` comme voisin de `today matin`). La ligne du créneau
    // filtré d'abord, comme les blocs de sa cellule (layoutLine) : filtre `today` → `tomorrow` puis `jeudi`.
    const parent = parents.at(-1);
    const rowsFilteredFirst = row ? [row, ...rows.filter(paths => paths !== row)] : rows;
    const columnAt = (column: number) => rowsFilteredFirst.map(paths => paths[column] ?? null)
        .filter((path): path is string => path !== null && (!parent || path.startsWith(parent + ' ')));
    return { filtered, parents, before: columnAt(index - 1), after: columnAt(index + 1) };
}

/**
 * « Voir autour » : un créneau (branche normalisée) fait partie du voisinage s'il est posé sur un parent du créneau
 * filtré, ou dans ou sous un frère voisin (cf. docs/line-view-spec.md). Point d'application unique de cette règle, pour
 * le filtre élargi (filterLineAround) et pour les créneaux gardés d'une tâche multiple (normalizeTasks, scope).
 */
export function lineAroundScope(around: LineAround, fusionWeekday: FusionWeekday = null): (branch: Branch) => boolean {
    const branches = (paths: (string | null)[]) => paths
        .map(path => path ? parseNormalized(path, fusionWeekday) : undefined)
        .filter((branch): branch is Branch => branch !== undefined);
    const parents = branches(around.parents);
    const neighbors = branches([...around.before, ...around.after]);
    return branch => parents.some(parent => isBranchEqualDeep(branch, parent))
        || neighbors.some(neighbor => isBranchEqualOrInclude(branch, neighbor, false));
}

/**
 * Tâches de la vue ligne avec « Voir autour » : celles du filtre courant, plus celles du voisinage (lineAroundScope)
 * qui passent les autres critères du filtre (statut, filtres génériques…). Le panneau table garde le filtre strict.
 * Filtre par expression : le filtre créneau ne s'applique pas, le voisinage non plus.
 * @param around null : option désactivée ou sans objet, filtre strict
 */
export function filterLineAround<T extends { slotExpr: string }>(tasks: T[], filter: { slots?: string[], expression?: string | null }, around: LineAround | null, fusionWeekday: FusionWeekday = null): T[] {
    const strict: T[] = filterSlotExpr(tasks, filter, fusionWeekday ?? undefined);
    if (!around || filter.expression) return strict;
    const inScope = lineAroundScope(around, fusionWeekday);
    const passesOtherCriteria = makeFilterCombine({ ...filter, slots: [] }, fusionWeekday ?? undefined).func;
    const strictTasks = new Set(strict);
    return tasks.filter(task => strictTasks.has(task)
        || (passesOtherCriteria(task) && displayedAlternatives(task.slotExpr, fusionWeekday).some(({ normalized }) => inScope(normalized))));
}

/**
 * Ajoute la chaîne de cases d'un chemin ; la case finale (affichée) est fermée, sauf pour un parent de « Voir autour »
 * (close = false) : un parent est une case de la chaîne, qui garde ses sous-cases.
 */
function addPath(slots: Slot[], tokens: string[], parentPath = '', close = true): Slot[] {
    const [id, ...rest] = tokens;
    const path = join(parentPath, id);
    const found = slots.find(slot => slot.id === id);
    const node: Slot = found ?? { id, path, inner: [] };
    const updated: Slot = rest.length > 0 ? { ...node, inner: addPath(node.inner, rest, path, close) }
        : close ? { ...node, inner: [], closed: true }
        : node;
    return found ? slots.map(slot => slot === found ? updated : slot) : [...slots, updated];
}

/**
 * Étape B : cases de la vue ligne, sans tâches. Chaînes de cases de la racine à chaque case affichée. Les cases
 * affichées sont fermées (closed) : le placement n'y crée pas de case enfant, les tâches plus précises y remontent.
 * La chaîne est nécessaire au placement (étape C) : une tâche y descend case par case.
 */
export function buildLineGrid(cells: LineCells, around: LineAround | null = null): Slot[] {
    const displayed = [...cells.rows.flatMap(row => row.paths), ...(around?.before ?? []), ...(around?.after ?? [])]
        .filter((path): path is string => path !== null)
        .reduce((slots, path) => addPath(slots, tokensOf(path)), [] as Slot[]);
    // « Voir autour » : un frère voisin est une case affichée fermée (ses sous-créneaux y remontent) ; un parent est une
    // case de la chaîne, qui ne reçoit que les tâches posées directement sur lui.
    return (around?.parents ?? []).reduce((slots, path) => addPath(slots, tokensOf(path), '', false), displayed);
}

export interface LineCell {
    testId: string,
    /** La case de la colonne, aucune pour une colonne vide sur cette ligne. */
    slots: Slot[],
}

export interface LineRow {
    key: string,
    /** Clé du libellé de ligne (cf. rowLabel). */
    titleKey: string,
    cells: LineCell[],
}

/** Zone « Autres créneaux » (fallback) : tâches placées dans aucune case affichée. */
/** Zone « Autres créneaux » de la vue ligne (calcul commun aux vues : layoutOthers). */
export interface LineOthers<T> extends ViewOthers<T> {
    /** Id du créneau filtré quand il est seul (libellé de la zone) ; null avec un filtre à plusieurs créneaux. */
    filterSlotId: string | null,
}

/** Case du créneau filtré : ses tâches posées directement, au-dessus des cases du niveau affiché. */
export interface LineFilteredSlot<T> {
    /** Case sans sous-case. */
    slot: Slot,
    /** Tâches posées exactement sur le créneau filtré ; les tâches remontées vont dans « Autres créneaux ». */
    tasks: T[],
    /** « Sans heure », « Sans jour », « Sans semaine » (niveau affiché). */
    title: string,
}

const FILTERED_TITLE: Record<number, string> = { 2: 'Sans semaine', 3: 'Sans jour', 4: 'Sans heure' };

/** « Voir autour » : une case de parent ou de frère voisin, sans sous-case, avec son compteur de tâches. */
export interface LineAroundSlot {
    slot: Slot,
    /** Parent : tâches posées directement sur lui ; frère : ses tâches et celles de ses sous-créneaux (remontées). */
    count: number,
}

/** « Voir autour » : lignes du créneau filtré qui partagent un même créneau de tête (créneau du niveau du filtre). */
export interface LineAroundGroup {
    /** Créneau de tête : le créneau filtré tel qu'il est affiché, ou son équivalent de l'autre famille (sans fusion). */
    head: string,
    rows: LineRow[],
}

export interface LineAroundLayout {
    /** Chemin du créneau filtré tel qu'il est affiché (libellé de sa puce). */
    filtered: string,
    /**
     * Lignes de la cellule du créneau filtré, regroupées par créneau de tête, le groupe du créneau filtré en premier :
     * sans fusion, deux familles, filtre `today` → `today` puis `mercredi` ; filtre semaine : un seul groupe `this_week`.
     */
    groups: LineAroundGroup[],
    parents: LineAroundSlot[],
    /** Frères de la colonne précédente, un par famille ; vide en début de série. */
    before: LineAroundSlot[],
    /** Frères de la colonne suivante, un par famille ; vide en fin de série. */
    after: LineAroundSlot[],
}

export interface LineLayout<T = unknown> {
    columns: number,
    rows: LineRow[],
    /** null sans filtre créneau ; sinon toujours présente, même vide. */
    others: LineOthers<T> | null,
    /** Case du créneau filtré ; null quand le niveau affiché est celui du filtre, ou sans case. */
    filtered: LineFilteredSlot<T> | null,
    /** « Voir autour » ; null quand l'option est sans objet. */
    around: LineAroundLayout | null,
}

function indexSlots(slots: Slot[], byPath = new Map<string, Slot>()): Map<string, Slot> {
    slots.forEach(slot => { byPath.set(slot.path, slot); indexSlots(slot.inner, byPath); });
    return byPath;
}

/**
 * Étape D : les lignes des cases affichées, avec leurs cases de la grille placée (cf. placeTasks), la case du créneau
 * filtré et la zone « Autres créneaux ». Le placement n'est pas modifié : les tâches qu'il a rangées dans une case non
 * affichée vont dans la zone, une seule fois ; dans la case du créneau filtré (case de la chaîne, où remontent les
 * tâches sans case), seules les tâches posées exactement sur elle restent, les tâches remontées vont dans la zone.
 */
export function layoutLine<T>(placement: ViewPlacement<T>, cells: LineCells, around: LineAround | null = null): LineLayout<T> {
    const { grid, tasksByPath, postedByPath } = placement;
    const byPath = indexSlots(grid);
    const aroundPaths = around ? [...around.parents, ...around.before, ...around.after] : [];
    // Les cases de « Voir autour » sont affichées : leurs tâches ne vont pas dans la zone « Autres créneaux ».
    const displayed = new Set([...cells.rows.flatMap(row => row.paths), ...aroundPaths].filter((path): path is string => path !== null));
    const filteredSlot = cells.filtered ? byPath.get(cells.filtered) : undefined;
    const filteredTasks = (filteredSlot && postedByPath.get(filteredSlot.path)) || [];
    const aroundSlot = (path: string | null): LineAroundSlot | null => {
        const slot = path ? byPath.get(path) : undefined;
        return slot && path ? { slot: { ...slot, inner: [] }, count: tasksByPath.get(path)?.length ?? 0 } : null;
    };
    // La case du créneau filtré n'affiche que les tâches posées sur elle : les tâches remontées vont dans la zone.
    const others = layoutOthers(placement, (path, task) =>
        path === filteredSlot?.path ? filteredTasks.includes(task) : displayed.has(path), cells.columns);
    const rows: LineRow[] = cells.rows.map(row => ({
            key: row.key,
            titleKey: row.titleKey,
            cells: row.paths.map((path, i) => {
                const slot = path ? byPath.get(path) : undefined;
                return { testId: `line-${row.key}-${i}`, slots: slot ? [slot] : [] };
            }),
    }));
    // Créneau de tête d'une ligne : l'ancêtre de ses cases au niveau du créneau filtré.
    const headOf = (row: LineCellsRow, filtered: string) =>
        tokensOf(row.paths.find((path): path is string => path !== null) ?? filtered).slice(0, tokensOf(filtered).length).join(' ');
    // Le groupe du créneau filtré passe en premier : son fil d'Ariane est en haut de la cellule, quelle que soit sa famille.
    const groupRows = (filtered: string) => {
        const groups = cells.rows.reduce((acc, row, i) => {
            const head = headOf(row, filtered);
            const last = acc.at(-1);
            if (last?.head === head) last.rows.push(rows[i]); else acc.push({ head, rows: [rows[i]] });
            return acc;
        }, [] as LineAroundGroup[]);
        return [...groups.filter(({ head }) => head === filtered), ...groups.filter(({ head }) => head !== filtered)];
    };
    return {
        columns: cells.columns,
        rows,
        others: cells.filterSlotIds.length === 0 ? null : {
            filterSlotId: cells.filterSlotIds.length === 1 ? cells.filterSlotIds[0] : null,
            ...others,
        },
        filtered: filteredSlot && cells.level !== null
            ? { slot: { ...filteredSlot, inner: [] }, title: FILTERED_TITLE[cells.level], tasks: filteredTasks } : null,
        around: around && {
            filtered: around.filtered,
            groups: groupRows(around.filtered),
            parents: around.parents.map(aroundSlot).filter((slot): slot is LineAroundSlot => slot !== null),
            before: around.before.map(aroundSlot).filter((slot): slot is LineAroundSlot => slot !== null),
            after: around.after.map(aroundSlot).filter((slot): slot is LineAroundSlot => slot !== null),
        },
    };
}

/** Filtre et conf figés de l'aperçu sans filtre : `today`, niveau jour, deux familles (fusion et Voir autour en plus). */
const PREVIEW_FILTER = ['today'];
const PREVIEW_CONF: LineCellsConf = { levelMaxIncluded: DAY_LEVEL, families: LINE_FAMILIES };

export interface LinePreview {
    layout: LineLayout<never>,
    placement: ViewPlacement<never>,
    /** Chemins des puces dépliées : parents et frères voisins. */
    expanded: string[],
}

/**
 * Aperçu sans filtre (étape 3, cf. docs/line-view-spec.md) : la vue que donnerait le filtre `today` au niveau jour, avec
 * les deux familles, la fusion today et « Voir autour », sans tâche. Même pipeline que la vue filtrée, aucune règle
 * propre : bouts de semaine et week-end suivent les règles existantes.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates))
 * @param fusionWeekday jour de fusion du today stocké (getFusionWeekday(snapDates)), quel que soit l'interrupteur
 */
export function linePreview(currentWeekday: string | null, fusionWeekday: FusionWeekday): LinePreview {
    const cells = lineCells(PREVIEW_FILTER, PREVIEW_CONF, currentWeekday, fusionWeekday);
    const around = lineAround(PREVIEW_FILTER, PREVIEW_CONF, currentWeekday, fusionWeekday);
    const placement = placeTasks<never>(buildLineGrid(cells, around), [], fusionWeekday);
    const expanded = around ? [...around.parents, ...around.before, ...around.after] : [];
    return { layout: layoutLine(placement, cells, around), placement, expanded };
}
