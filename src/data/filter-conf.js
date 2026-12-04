import { makeFilterExpr } from './filter-engine.js';
import { isSlotEqual } from './slot-expr.js';

const EMPTY_CONF = () => ({ expression: '', slots: [], genericFilters: {} });
// Deux créneaux filtrés au plus (sélecteur de créneau) : review de planning en fin de journée, today + tomorrow.
const SLOTS_MAX = 2;

/**
 * Clic simple du sélecteur de créneau (mode classique, un seul créneau) :
 * - path vide : retire tout le filtre ;
 * - créneau déjà filtré (équivalence today comprise) : s'il est seul, le filtre est retiré ; sinon il reste seul ;
 * - sinon il remplace tout le filtre.
 * @param {string[]} slots créneaux actuellement filtrés
 * @param {string|null} path créneau choisi
 * @param dayEquivalence table de fusion today (cf. getDayEquivalence), facultative
 * @returns {string[]} nouvelle liste (l'entrée n'est pas modifiée)
 */
export function selectFilterSlot(slots, path, dayEquivalence = undefined) {
    if (!path) return [];
    const current = slots ?? [];
    const already = current.find(slot => isSlotEqual(slot, path, false, dayEquivalence));
    if (already === undefined) return [path];
    return current.length === 1 ? [] : [already];
}

/**
 * Ctrl+clic du sélecteur de créneau : bascule `path` dans la liste des créneaux filtrés.
 * - path vide : retire tout le filtre ;
 * - créneau déjà filtré (équivalence today comprise) : il est retiré, les autres sont conservés ;
 * - sinon il est ajouté ; au-delà de SLOTS_MAX le plus ancien est remplacé (FIFO).
 * @param {string[]} slots créneaux actuellement filtrés
 * @param {string|null} path créneau choisi
 * @param dayEquivalence table de fusion today (cf. getDayEquivalence), facultative
 * @returns {string[]} nouvelle liste (l'entrée n'est pas modifiée)
 */
export function toggleFilterSlots(slots, path, dayEquivalence = undefined) {
    if (!path) return [];
    const current = slots ?? [];
    if (current.some(slot => isSlotEqual(slot, path, false, dayEquivalence))) {
        return current.filter(slot => !isSlotEqual(slot, path, false, dayEquivalence));
    }
    return [...current, path].slice(-SLOTS_MAX);
}

/**
 * Extrait de currentFilter la partie persistable : expression, slots et genericFilters.
 * Les prédicats slotexpr (fonctions, non sérialisables) deviennent `true`.
 * Les filtres inactifs (null, tableau vide) sont omis.
 */
export function serializeFilterConf(filter) {
    const conf = EMPTY_CONF();
    if (!filter) return conf;
    conf.expression = filter.expression ?? '';
    conf.slots = filter.slots ?? [];
    for (const [key, value] of Object.entries(filter.genericFilters ?? {})) {
        if (typeof value === 'function') {
            conf.genericFilters[key] = true;
        } else if (Array.isArray(value) && value.length > 0) {
            conf.genericFilters[key] = value;
        }
    }
    return conf;
}

/**
 * Reconstruit un filtre exploitable à partir d'une conf persistée.
 * Tout ce qui est invalide (clé inconnue, valeur absente des options, expression en erreur…)
 * est ignoré en silence.
 * @param saved conf persistée (peut être absente ou corrompue)
 * @param filterConfig config du menu Filtres (createFilterConfig), qui fournit options et prédicats
 */
export function restoreFilterConf(saved, filterConfig) {
    const conf = EMPTY_CONF();
    if (!saved || typeof saved !== 'object') return conf;

    if (typeof saved.expression === 'string' && !makeFilterExpr(saved.expression).error) {
        conf.expression = saved.expression;
    }

    if (Array.isArray(saved.slots)) {
        conf.slots = saved.slots
            .filter(slot => typeof slot === 'string' && slot !== '')
            .slice(0, SLOTS_MAX);
    }

    for (const [key, value] of Object.entries(saved.genericFilters ?? {})) {
        const config = filterConfig.find(f => f.key === key);
        if (!config) continue;
        if (config.type === 'slotexpr') {
            if (value === true) conf.genericFilters[key] = config.predicate;
        } else if (Array.isArray(value)) {
            const valid = value.filter(v => config.options.includes(v));
            if (valid.length > 0) conf.genericFilters[key] = valid;
        }
    }
    return conf;
}
