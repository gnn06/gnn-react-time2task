import { useState } from "react";
import { DndContext } from "@dnd-kit/core";
import { Collapse, FormControlLabel, IconButton, MenuItem, Paper, Select, Stack, Switch, Tooltip } from "@mui/material";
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
// Durée des animations de dépliage (élargissement de la colonne, déroulé du contenu).
const EXPAND_MS = 300;
// Parents du créneau filtré, repliés par défaut.
const PARENTS = [
    { id: 'this_month', path: 'this_month' },
    { id: 'this_week',  path: WEEK },
];

const dayPath = (day) => `${WEEK} ${day.id}`;
const tasksAt = (path) => TASKS.filter(t => t.slotExpr === path);
const tasksUnder = (path) => TASKS.filter(t => t.slotExpr === path || t.slotExpr.startsWith(path + ' '));
const plural = (n) => `${n} tâche${n > 1 ? 's' : ''}`;

// Pastille compteur (repli) : discrète, alignée sur le titre.
function Count({ id, n }) {
    return <span data-testid={`count-${id}`} className="ml-1 px-1.5 rounded-full bg-gray-200 text-gray-600 text-xs">{n}</span>;
}

// Bouton déplier / replier commun aux parents et aux frères.
function ToggleButton({ id, open, onClick }) {
    return <Tooltip title={open ? 'Replier' : 'Déplier'}>
        <IconButton size="small" onClick={onClick} aria-label={`${open ? 'collapse' : 'expand'}-${id}`} sx={{ p: 0.25 }}>
            {open ? <ExpandLessIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
        </IconButton>
    </Tooltip>;
}

// Puce de créneau (fil d'Ariane des parents, en-têtes de jours) : nom, compteur quand replié, bouton déplier/replier.
// Le créneau filtré est mis en avant (icône cible, gras) et n'a pas de bouton : il reste toujours déplié.
function SlotCrumb({ id, label, path, count, open, filtered = false, onToggle }) {
    const color = filtered ? "bg-blue-200" : open ? "bg-blue-100" : "bg-gray-100 hover:bg-gray-200";
    // Hauteur fixe : avec ou sans bouton (créneau filtré), toutes les puces ont la même hauteur.
    return <span className={"inline-flex items-center gap-0.5 rounded px-1.5 h-7 " + color} data-slot-path={path}>
        {filtered && <TargetIcon fontSize="small" color="primary" />}
        <Typography variant="body2" fontStyle="italic" fontWeight={filtered ? 'bold' : 'normal'} noWrap>{label}</Typography>
        {!open && <Count id={id} n={count} />}
        {!filtered && <ToggleButton id={id} open={open} onClick={onToggle} />}
    </span>;
}

function ParentCrumb({ parent, open, onToggle }) {
    return <SlotCrumb id={parent.id} label={parent.id} path={parent.path} count={tasksAt(parent.path).length} open={open} onToggle={onToggle} />;
}

function DayHeader({ day, open, onToggle }) {
    // Pas de marge horizontale : la puce s'aligne sur le bord gauche du slot en dessous.
    return <div className="mb-1">
        <SlotCrumb id={day.id} label={day.label} path={dayPath(day)} count={tasksUnder(dayPath(day)).length}
                   open={open} filtered={day.filtered} onToggle={onToggle} />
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
    // Pistes toutes de la forme minmax(px, fr) : le navigateur sait alors interpoler grid-template-columns et la
    // colonne s'élargit progressivement au dépliage. Replié : 0fr, la colonne garde la largeur de sa puce (estimée
    // d'après le libellé, choix temporaire du mock : max-content ne s'interpole pas).
    const crumbWidth = (day) => day.label.length * 8 + 70;
    const tracks = days.flatMap(day => isSplit(day) ? HOURS.map(() => 'minmax(180px, 1fr)')
                                     : isExpanded(day) ? [`minmax(${Math.max(200, crumbWidth(day))}px, 1fr)`] : [`minmax(${crumbWidth(day)}px, 0fr)`]);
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
                 style={{ gridTemplateColumns: `auto ${tracks.join(' ')}`, transition: `grid-template-columns ${EXPAND_MS}ms ease-in-out` }}>
                <div></div>
                <DashedColumnHeader style={{ gridColumn: `span ${columns}` }}>Créneau</DashedColumnHeader>

                {around && <>
                    <DashedRowHeader style={{ gridColumn: 1 }}>{levelLabel(0, 'Au-dessus')}</DashedRowHeader>
                    <DashedCell style={{ gridColumn: `2 / span ${columns}` }}>
                        <div className="flex flex-row items-center gap-1">
                            {PARENTS.map((parent, i) => <span key={parent.id} className="inline-flex items-center gap-1">
                                {i > 0 && <ChevronRightIcon fontSize="small" color="disabled" />}
                                <ParentCrumb parent={parent} open={expanded.includes(parent.id)} onToggle={() => toggle(parent)} />
                            </span>)}
                        </div>
                        {PARENTS.map(parent =>
                            <Collapse key={parent.id} in={expanded.includes(parent.id)} timeout={EXPAND_MS} unmountOnExit>
                                <div className="mt-1">
                                    <Slot slot={{ id: parent.id, path: parent.path, inner: [] }} placedTasks={tasksAt(parent.path)} />
                                </div>
                            </Collapse>)}
                    </DashedCell>
                </>}

                {/* Ligne des jours : une cellule par jour, puce puis contenu (heures du filtré, tâches d'un frère déplié). */}
                <DashedRowHeader style={{ gridColumn: 1 }}>{rowLabel('weekDays')}</DashedRowHeader>
                {dayCells.map(({ day, start, span }) =>
                    <DashedCell key={day.id} style={{ gridColumn: `${start} / span ${span}` }}>
                        <DayHeader day={day} open={isExpanded(day)} onToggle={() => toggle(day)} />
                        {isSplit(day)
                            ? <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${HOURS.length}, minmax(0, 1fr))` }}>
                                {HOURS.map(hour => <Slot key={hour} slot={{ id: hour, path: `${dayPath(day)} ${hour}`, inner: [] }}
                                                         placedTasks={tasksAt(`${dayPath(day)} ${hour}`)} />)}
                              </div>
                            : <Collapse in={isExpanded(day)} timeout={EXPAND_MS} unmountOnExit>
                                <Slot slot={{ id: day.id, path: dayPath(day), inner: [] }} placedTasks={tasksUnder(dayPath(day))} />
                              </Collapse>}
                    </DashedCell>)}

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
