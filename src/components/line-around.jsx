import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Collapse, IconButton, Tooltip, Typography } from "@mui/material";
import TargetIcon from '@mui/icons-material/AdsClick';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';

import Slot from "./slot";
import TaskInSlot from "./task-in-slot";
import LineFilteredSlot from "./line-filtered-slot";
import { DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { levelLabel, rowLabel } from "./level-label";
import { fusedDayLabel } from "../data/slot-view";
import { IDizer } from "../utils/stringUtil";

const NO_TASKS = [];
/** Durée des animations de dépliage (colonne qui s'élargit, contenu qui se déroule). */
const EXPAND_MS = 300;

/** Libellé d'un créneau : jour fusionné (« tomorrow/jeudi ») ou identifiant. */
const slotLabel = (slot, fusionWeekday) => fusedDayLabel(slot, fusionWeekday) ?? slot.id;

/**
 * Largeur d'une colonne de frère repliée, estimée d'après le libellé de sa puce. Choix temporaire : une largeur ajustée
 * au contenu (max-content) ne s'interpole pas, la colonne sauterait au lieu de s'élargir (cf. docs/line-view-spec.md).
 */
const crumbWidth = (label) => label.length * 8 + 70;

function Count({ path, count }) {
    return <span data-testid={`around-count-${path}`} className="ml-1 px-1.5 rounded-full bg-gray-200 text-gray-600 text-xs">{count}</span>;
}

/** Puce d'un créneau replié : cible de dépôt (on y décale une tâche sans le déplier). */
function DroppableCrumb({ path, children }) {
    const { isOver, setNodeRef } = useDroppable({ id: path });
    return <span ref={setNodeRef} className={"inline-flex rounded " + (isOver ? "ring-2 ring-blue-500" : "")}>{children}</span>;
}

/**
 * Puce d'un créneau autour du filtre (fil d'Ariane des parents, en-têtes de jours) : nom, compteur quand replié, bouton
 * déplier/replier. Le créneau filtré est mis en avant (icône cible) et n'a pas de bouton : il reste toujours déplié.
 * Hauteur fixe : avec ou sans bouton, toutes les puces ont la même hauteur.
 */
function SlotCrumb({ path, label, count, open, filtered = false, onToggle }) {
    const color = filtered ? "bg-blue-200" : open ? "bg-blue-100" : "bg-gray-100 hover:bg-gray-200";
    const crumb = <span className={"inline-flex items-center gap-0.5 rounded px-1.5 h-7 " + color} data-testid={`around-crumb-${path}`}>
        {filtered && <TargetIcon fontSize="small" color="primary" />}
        <Typography variant="body2" fontStyle="italic" fontWeight={filtered ? 'bold' : 'normal'} noWrap>{label}</Typography>
        {!filtered && !open && <Count path={path} count={count} />}
        {!filtered && <Tooltip title={open ? 'Replier' : 'Déplier'}>
            <IconButton size="small" onClick={onToggle} aria-label={`${open ? 'collapse' : 'expand'}-${path}`} sx={{ p: 0.25 }}>
                {open ? <ExpandLessIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
            </IconButton>
        </Tooltip>}
    </span>;
    return !filtered && !open ? <DroppableCrumb path={path}>{crumb}</DroppableCrumb> : crumb;
}

/**
 * Vue ligne avec « Voir autour » (cf. docs/line-view-spec.md) : ligne Au-dessus (parents en fil d'Ariane), puis le
 * frère précédent, le créneau filtré et le frère suivant, chacun dans une cellule (puce puis contenu), puis la zone
 * « Autres créneaux » sous le créneau filtré. Mise en forme seule : tout est calculé en amont (layoutLine).
 * L'état déplié est local : il n'est pas enregistré, et le parent remonte le composant à chaque changement de filtre
 * (key) pour le remettre à zéro.
 */
export default function LineAround({ layout, tasksByPath, fusionWeekday, othersHint }) {
    const [expanded, setExpanded] = useState(() => new Set());
    const isOpen = (path) => expanded.has(path);
    const toggle = (path) => setExpanded(prev => {
        const next = new Set(prev);
        if (next.has(path)) next.delete(path); else next.add(path);
        return next;
    });
    const tasksAt = (path) => tasksByPath.get(path) ?? NO_TASKS;
    const { around, rows, columns, others, filtered } = layout;

    // Colonnes : frère replié = largeur de sa puce (0fr) ; déplié = une part ; créneau filtré = une part par colonne.
    // Toutes en minmax(px, fr) : le navigateur interpole grid-template-columns, la colonne s'élargit progressivement.
    const neighborTrack = ({ slot }) => {
        const width = crumbWidth(slotLabel(slot, fusionWeekday));
        return isOpen(slot.path) ? `minmax(${Math.max(200, width)}px, 1fr)` : `minmax(${width}px, 0fr)`;
    };
    const filteredColumns = Math.max(columns, 1);
    const tracks = [
        around.before && neighborTrack(around.before),
        `minmax(${180 * filteredColumns}px, ${filteredColumns}fr)`,
        around.after && neighborTrack(around.after),
    ].filter(Boolean);
    const filteredColumn = around.before ? 3 : 2;
    const span = { gridColumn: `2 / span ${tracks.length}` };

    const filteredLabel = slotLabel({ id: IDizer(around.filtered)?.at(-1) ?? around.filtered, path: around.filtered }, fusionWeekday);

    const neighborCell = (neighbor, gridColumn) => {
        const { slot, count } = neighbor;
        const open = isOpen(slot.path);
        return <DashedCell key={slot.path} style={{ gridColumn }} data-testid={`around-neighbor-${slot.path}`}>
            <div className="mb-1">
                <SlotCrumb path={slot.path} label={slotLabel(slot, fusionWeekday)} count={count} open={open} onToggle={() => toggle(slot.path)} />
            </div>
            <Collapse in={open} timeout={EXPAND_MS} unmountOnExit>
                <Slot slot={slot} placedTasks={tasksAt(slot.path)} />
            </Collapse>
        </DashedCell>;
    };

    return (
        <div className="inline-grid border-none divide-dashed border-gray-400 divide-gray-400 divide-x divide-y border-e-2 border-b-2 p-0 bg-white"
             style={{ gridTemplateColumns: `auto ${tracks.join(' ')}`, transition: `grid-template-columns ${EXPAND_MS}ms ease-in-out` }}>
            <div></div>
            <DashedColumnHeader style={span}>Créneau</DashedColumnHeader>

            {around.parents.length > 0 && <>
                <DashedRowHeader style={{ gridColumn: 1 }}>{levelLabel(0, 'Au-dessus')}</DashedRowHeader>
                <DashedCell style={span} data-testid="around-parents">
                    <div className="flex flex-row items-center gap-1">
                        {around.parents.map(({ slot, count }, i) => <span key={slot.path} className="inline-flex items-center gap-1">
                            {i > 0 && <ChevronRightIcon fontSize="small" color="disabled" />}
                            <SlotCrumb path={slot.path} label={slotLabel(slot, fusionWeekday)} count={count} open={isOpen(slot.path)} onToggle={() => toggle(slot.path)} />
                        </span>)}
                    </div>
                    {around.parents.map(({ slot }) =>
                        <Collapse key={slot.path} in={isOpen(slot.path)} timeout={EXPAND_MS} unmountOnExit>
                            <div className="mt-1"><Slot slot={slot} placedTasks={tasksAt(slot.path)} /></div>
                        </Collapse>)}
                </DashedCell>
            </>}

            {/* Ligne du niveau du filtre : une cellule par créneau, sa puce puis son contenu. */}
            <DashedRowHeader style={{ gridColumn: 1 }}>{rows.length > 0 ? rowLabel(rows[0].titleKey) : null}</DashedRowHeader>
            {around.before && neighborCell(around.before, 2)}
            <DashedCell style={{ gridColumn: filteredColumn }} data-testid="around-filtered">
                <div className="mb-1">
                    <SlotCrumb path={around.filtered} label={filteredLabel} filtered />
                </div>
                {/* Case du créneau filtré (tâches sans heure, sans jour), au-dessus de ses cases. */}
                {filtered && <div className="mb-2"><LineFilteredSlot filtered={filtered} /></div>}
                <div className="grid gap-x-1 gap-y-2" style={{ gridTemplateColumns: `repeat(${filteredColumns}, minmax(0, 1fr))` }}>
                    {rows.flatMap(row => [
                        // Plusieurs familles (sans fusion) : chaque ligne a son titre, au-dessus de ses cases.
                        rows.length > 1 && <Typography key={row.key + "-title"} variant="caption" color="text.secondary" style={{ gridColumn: `1 / span ${filteredColumns}` }}>
                            {rowLabel(row.titleKey)}
                        </Typography>,
                        ...row.cells.map(cell => <div key={cell.testId} data-testid={cell.testId}>
                            {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksAt(slot.path)} />)}
                        </div>),
                    ])}
                </div>
            </DashedCell>
            {around.after && neighborCell(around.after, filteredColumn + 1)}

            <Tooltip title={othersHint} placement="right">
                <DashedRowHeader style={{ gridColumn: 1 }}>{rowLabel('autres')}</DashedRowHeader>
            </Tooltip>
            {around.before && <DashedCell style={{ gridColumn: 2 }} />}
            <DashedCell style={{ gridColumn: filteredColumn }}>
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${filteredColumns}, minmax(0, 1fr))` }}>
                    {others.cells.map((cellTasks, i) =>
                        <div key={`others-${i}`} data-testid={`line-others-${i}`}>
                            {cellTasks.map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}
                        </div>)}
                </div>
            </DashedCell>
            {around.after && <DashedCell style={{ gridColumn: filteredColumn + 1 }} />}
        </div>
    );
}
