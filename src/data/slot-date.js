import moment from "moment"
import { ANCHOR_IDS_BY_LEVEL, getSlotIdIndex, getSlotIdLevel, isAnchor, weight } from "./slot-id"
import { getNow } from "../utils/now"
import { IDizer } from "../utils/stringUtil"

export function getDefaultDates() {
    const now        = moment(getNow())
    const startWeek  = now.clone().startOf('isoWeek').format("YYYY-MM-DD")
    const startMonth = now.clone().startOf('month').format("YYYY-MM")
    const today      = now.format("YYYY-MM-DD")
    return [
        { slotid:"this_month", date: startMonth },
        { slotid:"this_week",  date: startWeek },
        { slotid:"today",      date: today },
    ]
}

export function getDefaultDate(levelID) {
    return getDefaultDates().find(el => el.slotid === levelID).date
}

export function getISODate(date) {
    return date.toISOString().substring(0,10)
}

export function getSnapDateToShow(levelID, snapDates) {
    if (snapDates === undefined) return ""
    const level = getSlotIdLevel(levelID)
    const result = snapDates.find(el => getSlotIdLevel(el.slotid) === getSlotIdLevel(levelID))
    const snapDate = result && getDateString(new Date(result.date), level)
    return (snapDate || "")
}

export function getSnapSlotId(levelID) {
    const level = getSlotIdLevel(levelID);
    return ANCHOR_IDS_BY_LEVEL[level.toString()][0];
}

/**
 * snapDate à enregistrer après un roulement de `count` crans ; sans snapDate, la date par défaut (période courante),
 * sans tenir compte de `count` (cf. docs/slot-model-spec.md § 8, « Roulement de plusieurs crans »).
 */
export function getSnapDateToSave(levelID, snapDate, count = 1) {
    const snapSlotID = getSnapSlotId(levelID);
    let result
    if (snapDate === "") {
        result = getDefaultDate(snapSlotID)
    } else {
        result = shiftDate(snapDate, levelID, count)
    }
    return result
}


const PERIOD_BY_LEVEL = {
    day:   { unit: 'days',   start: 'day',     format: 'YYYY-MM-DD' },
    week:  { unit: 'weeks',  start: 'isoWeek', format: 'YYYY-MM-DD' },
    month: { unit: 'months', start: 'month',   format: 'YYYY-MM' },
}

/**
 * Écart, en périodes du niveau, de `fromDate` à `toDate` (jours calendaires ; du lundi au lundi ; du mois au mois),
 * négatif si `toDate` est antérieure.
 * @param {string} levelID "day" | "week" | "month"
 * @param {string|Date} fromDate
 * @param {string|Date} toDate
 */
export function getPeriodGap(levelID, fromDate, toDate) {
    const period = PERIOD_BY_LEVEL[levelID]
    return moment(toDate).startOf(period.start).diff(moment(fromDate).startOf(period.start), period.unit)
}

/** Date ramenée à sa période : le jour, le lundi de sa semaine, son mois ("YYYY-MM-DD" ou "YYYY-MM"). */
export function normalizePeriodDate(levelID, date) {
    const period = PERIOD_BY_LEVEL[levelID]
    return moment(date).startOf(period.start).format(period.format)
}

/**
 * Nombre de crans proposé pour « Démarrer » : écart, en périodes du niveau, entre le snapDate et la date réelle.
 * 1 si l'écart est nul ou négatif, ou sans snapDate. Cf. docs/slot-model-spec.md § 8, « Roulement de plusieurs crans ».
 * @param {string} levelID "day" | "week" | "month"
 * @param {string} snapDate "YYYY-MM-DD", "YYYY-MM" ou ""
 */
export function getShiftCountProposal(levelID, snapDate) {
    if (snapDate === "" || PERIOD_BY_LEVEL[levelID] === undefined) return 1
    return Math.max(1, getPeriodGap(levelID, snapDate, getNow()))
}

/**
 * Nombre de crans recalculé depuis la date cible saisie dans « Démarrer Créneau » : écart entre la date de départ
 * (snapDate) et la date cible ; 0 si la date cible est égale ou antérieure (correction du snapDate sans décalage).
 * Cf. docs/slot-model-spec.md § 8, « Boîte Démarrer Créneau ».
 */
export function getShiftCountForTarget(levelID, snapDate, targetDate) {
    return Math.max(0, getPeriodGap(levelID, snapDate, targetDate))
}

/**
 * Date cible recalculée depuis le nombre de crans : date de départ + `count` périodes ; à 0, la date cible saisie
 * (`currentTarget`) est gardée. Cf. docs/slot-model-spec.md § 8, « Boîte Démarrer Créneau ».
 */
export function getTargetDateForCount(levelID, snapDate, count, currentTarget) {
    return count > 0 ? getSnapDateToSave(levelID, snapDate, count) : currentTarget
}

/** Nombre de crans saisi : un entier ≥ 0 ; une saisie vide ou négative vaut 0. */
export function parseShiftCount(text) {
    const value = parseInt(text, 10)
    return Number.isNaN(value) || value < 0 ? 0 : value
}

/**
 *
 * @param {string} date "YYYY-MM-DD" or "YYYY-MM" (not "")
 * @param {string level} level "month" | "week" | "day"
 * @param {number} count nombre de crans (périodes du niveau) dont la date avance
 * @returns string ("YYYY-MM-DD" or "YYYY-MM")
 */
export function shiftDate(date, level, count = 1) {
    if (date === "") return ""
    if (level === "month") {
        const pivotDate = moment(date)
        pivotDate.add(count,'months')
        date = pivotDate.format("YYYY-MM")
    }
    if (level === "week") {
        const pivotDate = moment(date)
        pivotDate.add(7 * count,'days')
        date = pivotDate.format("YYYY-MM-DD")
    }
    if (level === "day") {
        const pivotDate = moment(date)
        pivotDate.add(count,'days')
        date = pivotDate.format("YYYY-MM-DD")
    }
    return date
}

/**
 * Date réelle d'un slot (mois, semaine, jour ; aucune au niveau heure).
 * @param slotID slot avec `id`, et `path` (chemin complet) pour dater un jour dans sa semaine
 * use in <SlotTitle/>
 */
export function getDate(slotID, snapDates) {
    const IdRegExp = slotID.id.match(/(\S+)(?: ([+-]) (\d+))?/)
    const id = IdRegExp[1]
    const shift = IdRegExp[3] !== undefined ? (IdRegExp[2] === '-' ? -1 : 1) * parseInt(IdRegExp[3]) : 0
    const level = getSlotIdLevel(id)

    // prerequis : snapDate contains all level
    let snapDate = null;

    // compute date from snapDate or default
    if (level === 1) { // month
        snapDate = snapDates.find(el => el.slotid === "this_month")
        if (snapDate === undefined) {
            snapDate = getDefaultDates().find(el => el.slotid === "this_month")
        }
    }
    if (level === 2) { // week
        snapDate = snapDates.find(el => el.slotid === "this_week")
        if (snapDate === undefined) {
            snapDate = getDefaultDates().find(el => el.slotid === "this_week")
        }
    }

    if (level === 1) { // month
        let resultDate = moment(snapDate.date);
        if (id === 'next_month') {
            resultDate.add(1, 'months')
        }
        resultDate.add(shift, 'months')
        return resultDate.format("YYYY-MM")
    }
    if (level === 2) { // week : this_week + son rang (this_week - 1 = -1, next_week = 1, following_week + 1 = 3)
        const index = isAnchor(id) ? getSlotIdIndex(slotID.id) : 0  // joker week : la semaine courante
        return moment(snapDate.date).add(7 * index, 'days').format("YYYY-MM-DD");
    }
    if (level === 3) { // day
        if (isAnchor(id)) {
            // today / tomorrow : ancres relatifPresent
            snapDate = snapDates.find(el => el.slotid === 'today')
            if (!snapDate) snapDate = getDefaultDates().find(el => el.slotid === 'today')
            let resultDate = moment(snapDate.date)
            if (id === 'tomorrow') resultDate.add(1, 'days')
            resultDate.add(shift, 'days')
            return resultDate.format("YYYY-MM-DD")
        } else {
            // lundi..vendredi : compléments relatifParent, offset depuis le lundi de LEUR semaine :
            // celle du chemin du slot s'il en porte une (next_week mardi), sinon la semaine courante.
            const weekId = slotID.path && IDizer(slotID.path).find(item => getSlotIdLevel(item) === 2)
            const weekStart = getDate({ id: weekId ?? 'this_week' }, snapDates)
            const offset = weight[id] - 1  // lundi=0, mardi=1, …, vendredi=4
            return moment(weekStart).add(offset, 'days').format("YYYY-MM-DD")
        }
    }
    return ""
}

// Jour de la semaine (lundi..dimanche) du `today` STOCKÉ, dérivé des snapDates — et non
// de l'horloge système. Cohérent avec les colonnes weekday (offset depuis le lundi de
// this_week). Sert à aligner la section rollingDays du tree. null si today tombe hors de
// la semaine (snapDates incohérents) → la cellule bascule en colonne overflow.
const WEEKDAY_BY_OFFSET = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
export function getCurrentWeekdayId(snapDates = []) {
    const todayDate = moment(getDate({ id: 'today' }, snapDates))
    const weekSnap = snapDates.find(el => el.slotid === 'this_week')
        ?? getDefaultDates().find(el => el.slotid === 'this_week')
    const offset = todayDate.diff(moment(weekSnap.date), 'days')
    return (offset >= 0 && offset <= 6) ? WEEKDAY_BY_OFFSET[offset] : null
}

/**
 * Jour de fusion today : weekday (lundi..vendredi) du today STOCKÉ, ou null s'il n'y a pas de fusion possible.
 * Calculé depuis les snapDates STOCKÉES uniquement (jamais l'horloge, contrairement à getCurrentWeekdayId qui
 * retombe sur les valeurs par défaut) : sans `today` ou `this_week` stockés, null. Today samedi/dimanche (week-end
 * non tranché) ou hors de this_week (dates incohérentes) : null. Les jours glissants fusionnés et leur weekday se
 * déduisent de ce jour (cf. rollingDayWeekday) : null = pas de fusion.
 * @returns {string | null}
 */
export function getFusionWeekday(snapDates = []) {
    const today = snapDates?.find(el => el.slotid === 'today')
    const week = snapDates?.find(el => el.slotid === 'this_week')
    if (!today || !week) return null
    const offset = moment(today.date).diff(moment(week.date), 'days')
    const LAST_WEEKDAY_OFFSET = 4 // vendredi
    return offset >= 0 && offset <= LAST_WEEKDAY_OFFSET ? WEEKDAY_BY_OFFSET[offset] : null
}

export function getDateString(date, level) {
    if (level === 1) { // month
        return moment(date).format("YYYY-MM")
    } else if (level === 2) { // week
        return getISODate(date)
    } else if (level === 3) { // day
        return getISODate(date)
    } else return ""
}
/**
 * Format d'affichage d'une date ISO renvoyée par getDate : 'YYYY-MM' → 'mm/yyyy', 'YYYY-MM-DD' → 'dd/mm/yyyy'.
 * '' (niveau heure) → ''.
 */
export function formatDisplayDate(isoDate) {
    if (!isoDate) return ""
    const [year, month, day] = isoDate.split("-")
    return day ? `${day}/${month}/${year}` : `${month}/${year}`
}

/** Date d'un slot au format d'affichage (cf. formatDisplayDate), '' pour le niveau heure. */
export function getDisplayDate(slot, snapDates) {
    return formatDisplayDate(getDate(slot, snapDates))
}

/**
 * true pour les niveaux mois et semaine : leur date est affichée en clair dans le titre (sélecteurs et vues).
 * Jour et heure gardent la date en infobulle (cases trop étroites).
 */
export function isDateShownInTitle(slot) {
    const level = getSlotIdLevel(slot.id.match(/^\S+/)[0])
    return level === 1 || level === 2
}
