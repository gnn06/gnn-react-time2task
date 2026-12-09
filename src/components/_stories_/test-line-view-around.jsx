import { useState } from "react";
import { DndContext } from "@dnd-kit/core";
import { FormControlLabel, IconButton, MenuItem, Paper, Select, Stack, Switch, Tooltip } from "@mui/material";
import Typography from '@mui/material/Typography';
import TargetIcon from '@mui/icons-material/AdsClick';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';

import Slot from "../slot";
import TaskInSlot from "../task-in-slot";
import { DashedColumnHeader, DashedRowHeader, DashedCell } from "../dashed-table";
import { levelLabel, rowLabel } from "../level-label";

// MOCK STATIQUE — vue ligne « Voir autour » (wireframe Whimsical « Voir autour — revue de journée »).
// Filtre today/mercredi, niveau Hour, fusion active. Seuls les frères immédiats (précédent et suivant : mardi, jeudi)
// sont affichés, repliés (compteur) ; ils se déplient au niveau jour au clic (une case, tâches des heures remontées) ; le créneau filtré reste déplié. Les parents (this_month, this_week) sont au-dessus, repliés par défaut (compteur de leurs tâches propres).
// Données figées ; l'interrupteur « Voir autour » et les dépliages réagissent localement.
// Choix temporaire : grille locale (colonnes repliées étroites) au lieu de DashedTable (colonnes égales).

const task = (id, title, slotExpr, order = 1) => ({ id, title, slotExpr, order, status: 'A faire' });
const WEEK = 'this_month this_week';

const TASKS = [
    task('m1', 'Bilan annuel', 'this_month'),
    task('w1', 'Relancer devis', WEEK, 1),
    task('w2', 'Ranger bureau', WEEK, 2),
    task('l1', 'Payer facture', `${WEEK} lundi matin`),
    task('ma1', 'Réserver salle', `${WEEK} mardi aprem`),
    task('ma2', 'Commander toner', `${WEEK} mardi`),
    task('t1', 'Préparer réunion', `${WEEK} today matin`, 1),
    task('t2', 'Mails', `${WEEK} today matin`, 2),
    task('t3', 'Rédiger compte rendu', `${WEEK} today aprem`),
    task('t4', 'Appeler banque', `${WEEK} today`),
    task('j1', 'Point équipe', `${WEEK} tomorrow matin`),
    task('j2', 'Revue de code', `${WEEK} tomorrow aprem`, 1),
    task('j3', 'Envoyer planning', `${WEEK} tomorrow`),
];

// Jours de la semaine courante, sous fusion (mercredi = today).
const DAYS = [
    { id: 'lundi',        label: 'lundi' },
    { id: 'mardi',        label: 'mardi' },
    { id: 'today',        label: 'today/mercredi', filtered: true },
    { id: 'tomorrow',     label: 'tomorrow/jeudi' },
    { id: 'tomorrow + 1', label: 'tomorrow + 1/vendredi' },
];
const HOURS = ['matin', 'aprem'];
// Parents du créneau filtré, repliés par défaut.
const PARENTS = [
    { id: 'this_month', path: 'this_month' },
    { id: 'this_week',  path: WEEK },
];

const dayPath = (day) => `${WEEK} ${day.id}`;
const tasksAt = (path) => TASKS.filter(t => t.slotExpr === path);
const tasksUnder = (path) => TASKS.filter(t => t.slotExpr === path || t.slotExpr.startsWith(path + ' '));
const plural = (n) => `${n} tâche${n > 1 ? 's' : ''}`;

function CollapsedSibling({ day, onExpand }) {
    const count = tasksUnder(dayPath(day)).length;
    return <div className="rounded p-1 bg-blue-200 hover:bg-blue-100 h-full" data-slot-path={dayPath(day)}>
        <div className="flex flex-row items-start">
            <Typography variant="body2" fontWeight="bold" className="flex-1">{day.label}</Typography>
            <Tooltip title="Déplier"><IconButton size="small" onClick={onExpand} aria-label={`expand-${day.id}`}><ChevronRightIcon fontSize="small" /></IconButton></Tooltip>
        </div>
        <Typography variant="caption" color="text.secondary" data-testid={`count-${day.id}`}>{plural(count)}</Typography>
    </div>;
}

// Parent replié : compteur des tâches posées directement sur le parent (pas celles des sous-créneaux, déjà visibles).
function CollapsedParent({ id, path, onExpand }) {
    return <div className="rounded p-1 bg-blue-200 hover:bg-blue-100 flex flex-row items-center gap-2" data-slot-path={path}>
        <Typography variant="body2" fontWeight="bold" fontStyle="italic">{id}</Typography>
        <Typography variant="caption" color="text.secondary" data-testid={`count-${id}`} className="flex-1">{plural(tasksAt(path).length)}</Typography>
        <Tooltip title="Déplier"><IconButton size="small" onClick={onExpand} aria-label={`expand-${id}`}><ChevronRightIcon fontSize="small" /></IconButton></Tooltip>
    </div>;
}

// Créneau déplié au niveau direct : une case avec un bouton de repli.
function ExpandedSlot({ id, path, placedTasks, onCollapse }) {
    return <div className="relative">
        <Slot slot={{ id, path, inner: [] }} placedTasks={placedTasks} />
        <Tooltip title="Replier"><IconButton size="small" onClick={onCollapse} aria-label={`collapse-${id}`} sx={{ position: 'absolute', top: 2, right: 2 }}><ExpandLessIcon fontSize="small" /></IconButton></Tooltip>
    </div>;
}

function DayHeader({ day, onCollapse }) {
    return <div className="flex flex-row items-center">
        <Typography variant="body2" fontWeight="bold" className="flex-1">{day.label}{day.filtered && ' (filtré)'}</Typography>
        {!day.filtered && <Tooltip title="Replier"><IconButton size="small" onClick={onCollapse} aria-label={`collapse-${day.id}`}><ExpandLessIcon fontSize="small" /></IconButton></Tooltip>}
    </div>;
}

export default function TestLineViewAround() {
    const [around, setAround] = useState(true);
    const [expanded, setExpanded] = useState([]);
    const isExpanded = (day) => day.filtered || expanded.includes(day.id);
    const toggle = (day) => setExpanded(prev => prev.includes(day.id) ? prev.filter(id => id !== day.id) : [...prev, day.id]);

    // Voisinage : le créneau filtré et ses frères immédiats (précédent, suivant) ; les autres frères sont masqués.
    const filteredIndex = DAYS.findIndex(d => d.filtered);
    const days = around ? DAYS.slice(Math.max(0, filteredIndex - 1), filteredIndex + 2) : [DAYS[filteredIndex]];
    // Seul le créneau filtré descend au niveau Hour ; un frère déplié s'ouvre au niveau direct (jour) : une seule case
    // qui reçoit toutes ses tâches, heures comprises (remontée, comme une case fermée de l'arbre).
    const isSplit = (day) => day.filtered;
    // Colonnes : replié = colonne étroite ; déplié au niveau jour = une colonne ; créneau filtré = une colonne par heure.
    const tracks = days.flatMap(day => isSplit(day) ? HOURS.map(() => 'minmax(180px, 1fr)')
                                     : isExpanded(day) ? ['minmax(180px, 1fr)'] : ['120px']);
    const columns = tracks.length;
    // Tâches posées sur le créneau filtré sans heure : pas de case au niveau Hour → zone « Autres créneaux ».
    const others = days.filter(isSplit).flatMap(day => tasksAt(dayPath(day)));

    let col = 2;
    const dayCells = days.map(day => {
        const start = col;
        const span = isSplit(day) ? HOURS.length : 1;
        col += span;
        return { day, start, span };
    });

    return <DndContext>
        <Stack sx={{ padding: 1 }}>
            <Paper sx={{ padding: 0.5, backgroundColor: 'white', width: 'fit-content', ml: 'auto', marginBottom: 0.75 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <IconButton><TargetIcon /> <Typography> Filtré</Typography></IconButton>
                    <Select size="small" value="line" SelectDisplayProps={{ "aria-label": "slot-view-select" }}>
                        <MenuItem value="line">Ligne</MenuItem>
                    </Select>
                    <Select size="small" value={4} SelectDisplayProps={{ "aria-label": "slot-level-max-select" }}>
                        <MenuItem value={4}>Hour</MenuItem>
                    </Select>
                    <Select size="small" value="all">
                        <MenuItem value="all">Familles : Toutes</MenuItem>
                    </Select>
                    <FormControlLabel sx={{ mr: 0 }} control={<Switch size="small" checked readOnly />} label={<Typography variant="body2">Fusion today</Typography>} />
                    <Tooltip title="Afficher les parents et les frères voisins du créneau filtré" placement="top">
                        <FormControlLabel sx={{ mr: 0 }}
                            control={<Switch size="small" checked={around} onChange={e => setAround(e.target.checked)} slotProps={{ input: { "aria-label": "around-switch" } }} />}
                            label={<Typography variant="body2">Voir autour</Typography>} />
                    </Tooltip>
                </Stack>
            </Paper>

            <div className="inline-grid border-none divide-dashed border-gray-400 divide-gray-400 divide-x divide-y border-e-2 border-b-2 p-0 bg-white"
                 style={{ gridTemplateColumns: `auto ${tracks.join(' ')}` }}>
                <div></div>
                <DashedColumnHeader style={{ gridColumn: `span ${columns}` }}>Créneau</DashedColumnHeader>

                {around && <>
                    <DashedRowHeader style={{ gridColumn: 1 }}>{levelLabel(0, 'Au-dessus')}</DashedRowHeader>
                    {PARENTS.map((parent, i) => {
                        const half = Math.ceil(columns / 2);
                        const gridColumn = i === 0 ? `2 / span ${half}` : `${2 + half} / span ${columns - half}`;
                        const open = expanded.includes(parent.id);
                        return <DashedCell key={parent.id} style={{ gridColumn }}>
                            {open ? <ExpandedSlot {...parent} placedTasks={tasksAt(parent.path)} onCollapse={() => toggle(parent)} />
                                  : <CollapsedParent {...parent} onExpand={() => toggle(parent)} />}
                        </DashedCell>;
                    })}
                </>}

                {/* Ligne jours : titre des jours dépliés ; un jour replié occupe les deux lignes (jour + heures). */}
                <DashedRowHeader style={{ gridColumn: 1, gridRow: 'span 2' }}>{rowLabel('weekDays')}</DashedRowHeader>
                {dayCells.map(({ day, start, span }) => isSplit(day)
                    ? <DashedCell key={day.id} style={{ gridColumn: `${start} / span ${span}` }} className={day.filtered ? 'bg-blue-50' : ''}>
                        <DayHeader day={day} onCollapse={() => toggle(day)} />
                      </DashedCell>
                    : isExpanded(day)
                    ? <DashedCell key={day.id} style={{ gridColumn: start, gridRow: 'span 2' }}>
                        <ExpandedSlot id={day.label} path={dayPath(day)} placedTasks={tasksUnder(dayPath(day))} onCollapse={() => toggle(day)} />
                      </DashedCell>
                    : <DashedCell key={day.id} style={{ gridColumn: start, gridRow: 'span 2' }}>
                        <CollapsedSibling day={day} onExpand={() => toggle(day)} />
                      </DashedCell>)}
                {dayCells.filter(({ day }) => isSplit(day)).flatMap(({ day, start }) => HOURS.map((hour, i) =>
                    <DashedCell key={`${day.id}-${hour}`} style={{ gridColumn: start + i }} className={day.filtered ? 'bg-blue-50' : ''}>
                        <Slot slot={{ id: hour, path: `${dayPath(day)} ${hour}`, inner: [] }} placedTasks={tasksAt(`${dayPath(day)} ${hour}`)} />
                    </DashedCell>))}

                <DashedRowHeader style={{ gridColumn: 1 }}>{rowLabel('autres')}</DashedRowHeader>
                <DashedCell style={{ gridColumn: `2 / span ${columns}` }}>
                    <div className="flex flex-row flex-wrap gap-1">
                        {others.map(t => <div key={t.id} className="mr-1"><TaskInSlot task={t} showSlotExpr /></div>)}
                    </div>
                </DashedCell>
            </div>
        </Stack>
    </DndContext>;
}
