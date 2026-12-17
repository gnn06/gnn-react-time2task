import { appendWithSpace } from "../utils/stringUtil";
import { getSlotIdCurrent, getSlotIdLevel, rollingDayAt, rollingDayWeekday, SLOTIDS_BY_LEVEL, WEEK_CALENDAR } from "./slot-id";
import { getCurrentPathExpr, SlotPath } from "./slot-path";

export interface SlotViewConf {
  levelMin:         number | null,
    levelMaxIncluded: number | null,
    remove: string[],
    collapse: string[],
    view: "tree" | "list" | "line",
    mergeToday?: boolean,
    /** Vue ligne : familles du niveau jour affichées (cf. docs/line-view-spec.md). */
    families?: LineFamily[],
    /** Vue ligne : « Voir autour », parents et frères voisins du créneau filtré (cf. docs/line-view-spec.md). */
    around?: boolean
}

export type LineFamily = 'weekDays' | 'rollingDays';
/** Familles du niveau jour, dans l'ordre des lignes de la vue ligne ; toutes cochées par défaut. */
export const LINE_FAMILIES: LineFamily[] = ['weekDays', 'rollingDays'];

/** Choix du menu Familles (choix unique) : les deux familles, ou une seule. */
export type LineFamilyChoice = 'all' | LineFamily;
/** Familles de chaque choix du menu Familles, dans l'ordre du menu (cf. docs/line-view-spec.md). */
export const LINE_FAMILY_CHOICES: Record<LineFamilyChoice, LineFamily[]> = {
    all: LINE_FAMILIES,
    weekDays: ['weekDays'],
    rollingDays: ['rollingDays'],
};
/** Choix du menu Familles correspondant aux familles enregistrées ; absentes ou vides : les deux familles (défaut). */
export function lineFamilyChoice(families: LineFamily[] | undefined): LineFamilyChoice {
    return families?.length === 1 ? families[0] : 'all';
}

export const DEFAULT_CONF:SlotViewConf = {
    collapse: [
        "this_month next_week",
        "this_month following_week",
        "next_month"
    ],
    remove: [],
    levelMin: null,
    levelMaxIncluded: null,
    view: "tree",
    // Fusion today (étape 5) : today/tomorrow fusionnés avec leur weekday, au filtre créneau et à l'affichage.
    mergeToday: true,
    families: LINE_FAMILIES,
    around: false
}

export interface Slot {
    id: string,
    path: string,
    inner: Slot[],
    /** Case fermée : repliée ou au niveau max. Elle n'affiche pas ses enfants et aucune case n'y est injectée. */
    closed?: boolean
}

export function transPathToConf(pathS:string) : string {
    const path = new SlotPath(pathS)
    const level = getSlotIdLevel(path.getLast())
    if (level === getSlotIdLevel("day")) {
        path.replace(level, "day")
    }
    if (level === 4) {
        path.replace(3, "day")
        path.truncate(3)
    }
    return path.toExpr()
}

export function reduceCollapseOnConf(conf: SlotViewConf, path: string) : SlotViewConf {
    const collapseSet = new Set(conf.collapse);
    const pathConf = transPathToConf(path)
    if (collapseSet.has(pathConf)) {
        collapseSet.delete(pathConf)
    } else {
        collapseSet.add(pathConf)
    }
    conf.collapse = Array.from(collapseSet)
    return conf
}

export function getSlotsForRow(slots:Slot[]) : [Slot | null, Slot | null, Slot[]] {
    const givenLevel = new SlotPath(slots[0].path).getLevel();
    const currentPath = getCurrentPathExpr(givenLevel);
    const found = slots.findIndex(s => s.path === currentPath);
    // Fallback: today/tomorrow ont des paths standalone sans weekday → middle = 0.
    const middle = found >= 0 ? found : 0;
    const result:[Slot | null, Slot | null, Slot[]] = [null, null, []];
    if (middle >= 1) {
        result[0] = slots[0];
    }
    result[1] = slots[middle];
    if (middle < slots.length - 1) {
        result[2] = slots.slice(middle + 1);
    }
    return result;
}

const HOUR_ORDER = ['matin', 'aprem'];

/**
 * Répartit les nœuds heure (matin/aprem) d'un jour sur l'axe Past/Present/Future, selon
 * l'heure courante (getSlotIdCurrent(4)). Miroir de getSlotsForRow pour un axe à 2 valeurs :
 * pas d'empilement possible (un seul slot avant/après l'heure courante).
 */
export function getHourSlotsForRow(dayNode: Slot | null): [Slot | null, Slot | null, Slot | null] {
    const currentIdx = HOUR_ORDER.indexOf(getSlotIdCurrent(4));
    const result: [Slot | null, Slot | null, Slot | null] = [null, null, null];
    for (const node of dayNode?.inner ?? []) {
        const idx = HOUR_ORDER.indexOf(node.id);
        if (idx === -1) continue;
        if (idx < currentIdx) result[0] = node;
        else if (idx > currentIdx) result[2] = node;
        else result[1] = node;
    }
    return result;
}

export function slotHasImpreciseIcon(slotPath: string, slotLevel: number): boolean {
    const currentMonthId = getSlotIdCurrent(1);
    return slotLevel < 4 && (
        slotPath === currentMonthId ||
        slotPath.startsWith(currentMonthId + ' ' + getSlotIdCurrent(2))
    );
}

/**
 * 
 * @returns [ { id: string, path: string 'id1 id2 id3', inner: recursive result }]
 */

export function slotViewFilter(conf: SlotViewConf, level = 0, parentPath = new SlotPath("")) : Slot[]  {
    const SLOTIDS = Object.values(SLOTIDS_BY_LEVEL);
    if (conf.levelMin && level < conf.levelMin) {
        level = conf.levelMin - 1;
        for (let j = 0; j < conf.levelMin; j++) {
            parentPath.append(getSlotIdCurrent(j))
        }
    }
    if (level >= SLOTIDS.length) return [];
    const IDslevel = SLOTIDS[level]
    let result = []
    if (!conf.levelMaxIncluded || level <= conf.levelMaxIncluded - 1) {
        for (let i = 0; i < IDslevel.length; i++) {
            const id = IDslevel[i];
            const _path = new SlotPath(parentPath.toExpr()).append(id)
            const remove = conf.remove.map(el => new SlotPath(el)).some(el => el.equals(_path));
            if (remove) continue;
            const collapse = conf.collapse.map(el => new SlotPath(el)).some(el => el.equals(_path));
            const atLevelMax = !!conf.levelMaxIncluded && level + 1 >= conf.levelMaxIncluded;
            let inner = !collapse ? slotViewFilter(conf, level + 1, _path) : []
            const node: Slot = { id: id, path: _path.toExpr(), inner: inner, ...(collapse || atLevelMax ? { closed: true } : {}) }
            result.push(node)
        }
    };
    return result;
}

// Ancres jour relatifPresent pour le picker de filtre : today ET tomorrow portent
// leurs créneaux matin/aprem (paths standalone), homogène avec le picker de tâche.
// (La vue liste, elle, garde tomorrow en feuille via relativePresentDaySlots.)
export function relativePresentDayPickerSlots(): [Slot, Slot] {
    return [rollingDaySlot("today"), rollingDaySlot("tomorrow")];
}

/** Case d'un jour glissant (chemin standalone) avec ses créneaux matin/aprem. */
const rollingDaySlot = (day: string): Slot => ({
    id: day, path: day, inner: [
        { id: "matin", path: `${day} matin`, inner: [] },
        { id: "aprem", path: `${day} aprem`, inner: [] },
    ],
});

/**
 * Jours glissants qui ont une case dans les vues tree et list : la veille (`today - 1`), puis
 * today et tomorrow. Le picker ne propose pas la veille (cf. relativePresentDayPickerSlots).
 */
export function rollingDaySlots(): Slot[] {
    return [rollingDaySlot("today - 1"), ...relativePresentDayPickerSlots()];
}

/** Préfixe l'inner du nœud this_week avec les ancres relatifPresent (today/tomorrow). */
export function injectRelativeDaysUnderThisWeek(slots: Slot[]): Slot[] {
    return slots.map(slot => {
        if (slot.id === "this_week") {
            return { ...slot, inner: [...relativePresentDayPickerSlots(), ...(slot.inner ?? [])] };
        }
        return { ...slot, inner: injectRelativeDaysUnderThisWeek(slot.inner ?? []) };
    });
}

/**
 * Arbre de slots du picker de filtre : la grille absolue (weekdays) de slotViewFilter
 * augmentée des ancres relatifPresent today/tomorrow injectées sous this_week, afin de
 * pouvoir filtrer aussi bien sur les weekdays que sur today / today matin / today aprem / tomorrow.
 */
export function slotViewPicker(conf: SlotViewConf, fusionWeekday?: string | null): Slot[] {
    // Fusion today : le picker propose le jour roulant (today/tomorrow) à la place de son weekday équivalent de la
    // semaine courante, pour que le filtre persisté soit toujours le jour roulant (il suit le jour courant).
    return placeRollingDaysAtWeekday(injectRelativeDaysUnderThisWeek(slotViewFilter(conf)), fusionWeekday);
}

/**
 * Sous la seule semaine courante, remplace chaque weekday couvert par la table par le jour roulant équivalent, à
 * sa place (ordre du calendrier : lundi, mardi, today, tomorrow, vendredi). Un jour roulant sans équivalent
 * (tomorrow un vendredi) va en fin de semaine. Pas de fusion : arbre inchangé (today/tomorrow en tête).
 */
function placeRollingDaysAtWeekday(slots: Slot[], fusionWeekday?: string | null): Slot[] {
    if (daySlotIdsHiddenByFusion(fusionWeekday, 'rollingDays').length === 0) return slots;
    const rollingByWeekday = Object.fromEntries(fusedRollingDays(fusionWeekday, ['today', 'tomorrow']).map(([rolling, weekday]) => [weekday, rolling]));
    return slots.map(slot => {
        if (slot.path !== CURRENT_WEEK_PATH) {
            return { ...slot, inner: placeRollingDaysAtWeekday(slot.inner ?? [], fusionWeekday) };
        }
        const inner = slot.inner ?? [];
        const isRolling = (s: Slot) => s.id === 'today' || s.id === 'tomorrow';
        const rolling = inner.filter(isRolling);
        const placed = inner.filter(s => !isRolling(s)).map(s => rolling.find(r => r.id === rollingByWeekday[s.id]) ?? s);
        const unplaced = rolling.filter(r => !placed.includes(r));
        return { ...slot, inner: [...placed, ...unplaced] };
    });
}

/**
 *
 * @param {*} slotView
 * @param {[string]} path
 * @returns
 */
export function slotViewAdd(slotView: Slot[], path:string[], currentPath = "") : Slot[] {

    if (slotView === null) return []
    if (path === null || path.length === 0) return slotView

    const id = path[0]
    const hasId = slotView.length > 0 && slotView.find(node => node.id === id);
    if (hasId) {
    return slotView.map(el => 
      {if (el.id === id) {
        return {...el, inner: slotViewAdd(el.inner, path.slice(1), el.path)}
            } else {
                return el
      }})
    } else {
        const node = { id: id,
                path: appendWithSpace(currentPath, id),
                inner: slotViewAdd([], path.slice(1), appendWithSpace(currentPath, id))
            }
        // période précédente (this_week - 1, this_month - 1, today - 1) : rangée avant son ancre, sinon en tête ;
        // les autres créneaux ajoutés vont en fin
        const [anchor, sign] = id.split(' ')
        if (sign !== '-') return slotView.concat(node)
        const anchorIndex = slotView.findIndex(el => el.id === anchor)
        const at = anchorIndex === -1 ? 0 : anchorIndex
        return [...slotView.slice(0, at), node, ...slotView.slice(at)]
    }
}

/**
 * Validates that a tokenized slot path (from IDizer) is a clean hierarchical path:
 * all tokens are valid slot IDs and levels are strictly increasing.
 * Rejects keyword tokens (every, chaque, disable), numbers, multi-slot separators (|),
 * and same-level sequences like ["this_month", "next_month"].
 */
export function isCleanSlotPath(tokens: string[] | null): boolean {
    if (!tokens || tokens.length === 0) return false
    let prevLevel = 0
    for (const token of tokens) {
        const base = token.match(/^(\S+)/)?.[1]
        const level = getSlotIdLevel(base ?? '')
        if (level === -1 || level <= prevLevel) return false
        prevLevel = level
    }
    return true
}

/**
 * Génère une arborescence de slot à afficher 
 * selon la conf spécifiée en y rajoutant les slots nécessaires 
 * aux taches qui ne serait pas affichées.
 * @param paths tableau de sorte de SlotPath à injecter
 */
export function slotViewFilterSelection(conf: SlotViewConf, paths: string[][]) {
  let slotView = slotViewFilter(conf)
  paths.forEach(path => {slotView = slotViewAdd(slotView, path)})
  return slotView
}

// Chemin de la semaine courante (this_week sous le mois courant). SLOTIDS_BY_LEVEL['2']
// place un nœud this_week sous CHAQUE mois ; seule la semaine courante porte la section
// rollingDays (today/tomorrow sont ancrés au présent).
export const CURRENT_WEEK_PATH = "this_month this_week";

/**
 * Position d'un weekday (lundi..vendredi) de la semaine courante par rapport au jour courant : avant → past, égal →
 * present, après → future (ordre du calendrier). Le week-end, tous les weekdays sont past. Jour courant inconnu : null.
 * @param currentWeekday jour du today STOCKÉ (getCurrentWeekdayId(snapDates))
 */
export function weekdayTense(weekdayId: string, currentWeekday: string | null): 'past' | 'present' | 'future' | null {
    const idx = currentWeekday ? WEEK_CALENDAR.indexOf(currentWeekday) : -1;
    if (idx === -1) return null;
    const dayIdx = WEEK_CALENDAR.indexOf(weekdayId);
    return dayIdx < idx ? 'past' : dayIdx > idx ? 'future' : 'present';
}


/** Jours glissants fusionnés et leur weekday : [jour glissant, weekday], pour ceux qui tombent lundi..vendredi. */
/** Jours glissants de la semaine sous fusion : de la veille à vendredi (today - 1, today, tomorrow, tomorrow + n). */
export function weekRollingDays(fusionWeekday: string | null | undefined): string[] {
    if (!fusionWeekday) return [];
    return SLOTIDS_BY_LEVEL['3'].map(weekday => rollingDayAt(weekday, fusionWeekday)).filter((id): id is string => id !== null);
}

function fusedRollingDays(fusionWeekday: string | null | undefined, rollingIds: string[]): [string, string][] {
    if (!fusionWeekday) return [];
    return rollingIds
        .map(id => [id, rollingDayWeekday(id, fusionWeekday)] as [string, string | null])
        .filter((pair): pair is [string, string] => pair[1] !== null);
}

/**
 * Ids des cases jour à retirer quand la fusion today est effective : la famille non conservée perd les jours
 * fusionnés (weekdays équivalents si rollingDays est conservée, jours glissants si weekDays l'est). Pas de fusion
 * (null : désactivée, week-end, dates incohérentes) : rien.
 * @param rollingIds jours glissants qui ont une case dans la vue (today - 1, today, tomorrow par défaut)
 */
export function daySlotIdsHiddenByFusion(fusionWeekday: string | null | undefined, keptFamily: 'rollingDays' | 'weekDays',
        rollingIds: string[] = rollingDaySlots().map(day => day.id)): string[] {
    return fusedRollingDays(fusionWeekday, rollingIds).map(([rolling, weekday]) => keptFamily === 'rollingDays' ? weekday : rolling);
}

/**
 * Titre d'une case jour fusionnée (« today/mercredi », « tomorrow + 1/vendredi »), le même dans toutes les vues quelle que soit la famille
 * conservée : case today/tomorrow (liste, vue ligne) ou weekday équivalent de la semaine courante (arbre). null pour
 * toute autre case (heure, autre semaine, jour non couvert) ou sans fusion.
 */
export function fusedDayLabel(slot: Pick<Slot, 'path'>, fusionWeekday: string | null | undefined): string | null {
    for (const [rolling, weekday] of fusedRollingDays(fusionWeekday, weekRollingDays(fusionWeekday))) {
        // case du jour roulant, sous sa forme courte (liste) ou au chemin localisé (vue ligne), ou du weekday (arbre)
        const paths = [rolling, `${CURRENT_WEEK_PATH} ${rolling}`, `${CURRENT_WEEK_PATH} ${weekday}`];
        if (paths.includes(slot.path)) return `${rolling}/${weekday}`;
    }
    return null;
}
