// Étapes B et D du pipeline de la vue ligne (cf. docs/vue-refactor.md, docs/line-view-spec.md) : B construit les
// cases à partir du filtre créneau ; D les met en page. Les étapes A (normalizeTasks) et C (placeTasks) sont communes
// aux vues.
//
// TEMPORAIRE (étape 1 du plan) : la vue affiche le niveau juste en dessous du créneau filtré, famille relatifParent
// seule, premier créneau filtré seul. Le choix du niveau (étape 2), des familles (étape 3), la fusion (étape 4) et le
// filtre multiple (étape 5) restent à brancher.
import { getSlotIdLevel, SLOTIDS_BY_LEVEL } from './slot-id';
import { Slot } from './slot-view';

/** Créneaux enfants d'un créneau de niveau `level`, famille relatifParent (aucun sous le niveau heure). */
const childIds = (level: number): string[] => SLOTIDS_BY_LEVEL[level + 1] ?? [];

const lastId = (path: string): string => path.split(' ').at(-1) ?? '';

/**
 * Étape B : cases de la vue ligne, sans tâches. Chaîne de cases de la racine au créneau filtré, dont les enfants
 * sont les créneaux affichés. La chaîne est nécessaire au placement (étape C) : une tâche y descend case par case.
 * @param filterSlots chemins du filtre créneau (currentFilter.slots) ; vide = aucune case
 */
export function buildLineGrid(filterSlots: string[]): Slot[] {
    const [filterPath] = filterSlots;
    if (!filterPath) return [];
    const tokens = filterPath.split(' ');
    const children = childIds(getSlotIdLevel(lastId(filterPath)))
        .map(id => ({ id, path: `${filterPath} ${id}`, inner: [] }));
    const filtered: Slot = { id: lastId(filterPath), path: filterPath, inner: children };
    const chain = tokens.slice(0, -1).reduceRight<Slot>(
        (inner, id, i) => ({ id, path: tokens.slice(0, i + 1).join(' '), inner: [inner] }),
        filtered);
    return [chain];
}

/** Clé du titre de ligne (cf. ROW_TITLES de level-label) selon le niveau des cases affichées. */
const ROW_TITLE_BY_LEVEL: Record<number, string> = { 1: 'mois', 2: 'semaine', 3: 'weekDays', 4: 'weekHours' };

export interface LineCell {
    testId: string,
    slots: Slot[],
}

export interface LineRow {
    key: string,
    /** Clé du libellé de ligne (cf. rowLabel). */
    titleKey: string,
    cells: LineCell[],
}

export interface LineLayout {
    columns: number,
    rows: LineRow[],
}

function findSlot(slots: Slot[], path: string): Slot | undefined {
    for (const slot of slots) {
        if (slot.path === path) return slot;
        const found = findSlot(slot.inner, path);
        if (found) return found;
    }
    return undefined;
}

/**
 * Étape D : une ligne, une colonne par case affichée (les enfants du créneau filtré ; le créneau filtré lui-même
 * s'il n'en a pas, filtre au niveau heure).
 */
export function layoutLine(grid: Slot[], filterSlots: string[]): LineLayout {
    const [filterPath] = filterSlots;
    const filtered = filterPath ? findSlot(grid, filterPath) : undefined;
    if (!filtered) return { columns: 0, rows: [] };
    const cells = filtered.inner.length > 0 ? filtered.inner : [filtered];
    const titleKey = ROW_TITLE_BY_LEVEL[getSlotIdLevel(cells[0].id)];
    return {
        columns: cells.length,
        rows: [{ key: 'line', titleKey, cells: cells.map(slot => ({ testId: `line-cell-${slot.id}`, slots: [slot] })) }],
    };
}
