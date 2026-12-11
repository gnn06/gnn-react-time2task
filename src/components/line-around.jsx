import { useState } from "react";
import { Collapse, Tooltip, Typography } from "@mui/material";
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import Slot from "./slot";
import TaskInSlot from "./task-in-slot";
import LineFilteredSlot from "./line-filtered-slot";
import SlotCrumb, { EXPAND_MS } from "./slot-crumb";
import { DashedColumnHeader, DashedRowHeader, DashedCell } from "./dashed-table";
import { levelLabel, rowLabel } from "./level-label";
import { fusedDayLabel } from "../data/slot-view";
import { IDizer } from "../utils/stringUtil";

const NO_TASKS = [];

/** Libellé d'un créneau : jour fusionné (« tomorrow/jeudi ») ou identifiant. */
const slotLabel = (slot, fusionWeekday) => fusedDayLabel(slot, fusionWeekday) ?? slot.id;

/**
 * Largeur d'une colonne de frère repliée, estimée d'après le libellé de sa puce. Choix temporaire : une largeur ajustée
 * au contenu (max-content) ne s'interpole pas, la colonne sauterait au lieu de s'élargir (cf. docs/line-view-spec.md).
 */
const crumbWidth = (label) => label.length * 8 + 70;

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

    // Colonnes : frères repliés = largeur de la plus large de leurs puces (0fr) ; dès qu'un frère y est déplié = une
    // part ; créneau filtré = une part par colonne. Toutes en minmax(px, fr) : le navigateur interpole
    // grid-template-columns, la colonne s'élargit progressivement.
    const neighborTrack = (neighbors) => {
        const width = Math.max(...neighbors.map(({ slot }) => crumbWidth(slotLabel(slot, fusionWeekday))));
        return neighbors.some(({ slot }) => isOpen(slot.path)) ? `minmax(${Math.max(200, width)}px, 1fr)` : `minmax(${width}px, 0fr)`;
    };
    const hasBefore = around.before.length > 0;
    const hasAfter = around.after.length > 0;
    const filteredColumns = Math.max(columns, 1);
    const tracks = [
        hasBefore && neighborTrack(around.before),
        `minmax(${180 * filteredColumns}px, ${filteredColumns}fr)`,
        hasAfter && neighborTrack(around.after),
    ].filter(Boolean);
    const filteredColumn = hasBefore ? 3 : 2;
    const span = { gridColumn: `2 / span ${tracks.length}` };

    /** Libellé d'un créneau donné par son chemin. */
    const headLabel = (path) => slotLabel({ id: IDizer(path)?.at(-1) ?? path, path }, fusionWeekday);
    const filteredLabel = headLabel(around.filtered);
    // Bloc du créneau filtré : celui de son créneau de tête (le premier à défaut).
    const filteredHead = around.groups.find(({ head }) => head === around.filtered)?.head ?? around.groups[0]?.head;

    const filteredCrumb = <SlotCrumb id={around.filtered} label={filteredLabel} filtered />;

    // Une colonne de frères : un frère par famille affichée, empilés (puce puis case dépliée), dans l'ordre des familles.
    const neighborCell = (neighbors, gridColumn) =>
        <DashedCell key={neighbors[0].slot.path} style={{ gridColumn }} data-testid={`around-neighbor-${neighbors[0].slot.path}`}>
            {neighbors.map(({ slot, count }) => {
                const open = isOpen(slot.path);
                return <div key={slot.path} className="mb-1">
                    <SlotCrumb id={slot.path} label={slotLabel(slot, fusionWeekday)} count={count} open={open} onToggle={() => toggle(slot.path)} />
                    <Collapse in={open} timeout={EXPAND_MS} unmountOnExit>
                        <div className="mt-1"><Slot slot={slot} placedTasks={tasksAt(slot.path)} /></div>
                    </Collapse>
                </div>;
            })}
        </DashedCell>;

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
                            <SlotCrumb id={slot.path} label={slotLabel(slot, fusionWeekday)} count={count} open={isOpen(slot.path)} onToggle={() => toggle(slot.path)} />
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
            {hasBefore && neighborCell(around.before, 2)}
            <DashedCell style={{ gridColumn: filteredColumn }} data-testid="around-filtered">
                {/* Un bloc par créneau de tête, celui du créneau filtré en premier (sans fusion, deux familles : today puis
                    mercredi avec un filtre today) : sa puce, puis ses
                    cases. Le créneau filtré a la puce bleue, suivie en fil d'Ariane de la puce « Sans heure » quand il a
                    une case du créneau filtré ; l'autre famille, une puce neutre. Titres de famille seulement quand
                    plusieurs lignes partagent le même créneau de tête (filtre semaine). */}
                {around.groups.length === 0 && <div className="mb-1">{filteredCrumb}</div>}
                {around.groups.map(({ head, rows: groupRows }) => {
                    const isFiltered = head === filteredHead;
                    const crumb = isFiltered ? filteredCrumb : <SlotCrumb id={head} label={headLabel(head)} collapsible={false} />;
                    return <div key={head} className="mb-1">
                        {isFiltered && filtered ? <LineFilteredSlot filtered={filtered} crumbPrefix={crumb} /> : crumb}
                        <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${filteredColumns}, minmax(0, 1fr))` }}>
                            {groupRows.flatMap(row => [
                                groupRows.length > 1 && <Typography key={row.key + "-title"} variant="caption" color="text.secondary" style={{ gridColumn: `1 / span ${filteredColumns}` }}>
                                    {rowLabel(row.titleKey)}
                                </Typography>,
                                ...row.cells.map(cell => <div key={cell.testId} data-testid={cell.testId}>
                                    {cell.slots.map(slot => <Slot key={slot.path} slot={slot} placedTasks={tasksAt(slot.path)} />)}
                                </div>),
                            ])}
                        </div>
                    </div>;
                })}
            </DashedCell>
            {hasAfter && neighborCell(around.after, filteredColumn + 1)}

            <Tooltip title={othersHint} placement="right">
                <DashedRowHeader style={{ gridColumn: 1 }}>{rowLabel('autres')}</DashedRowHeader>
            </Tooltip>
            {hasBefore && <DashedCell style={{ gridColumn: 2 }} />}
            <DashedCell style={{ gridColumn: filteredColumn }}>
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${filteredColumns}, minmax(0, 1fr))` }}>
                    {others.cells.map((cellTasks, i) =>
                        <div key={`others-${i}`} data-testid={`line-others-${i}`}>
                            {cellTasks.map(task => <TaskInSlot key={task.id} task={task} showSlotExpr />)}
                        </div>)}
                </div>
            </DashedCell>
            {hasAfter && <DashedCell style={{ gridColumn: filteredColumn + 1 }} />}
        </div>
    );
}
