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

// Fil d'Ariane des parents : une puce par parent (nom + compteur de ses tâches propres) ; le parent déplié
// montre ses tâches sous le fil, sur toute la largeur.
function ParentCrumb({ parent, open, onToggle }) {
    return <span className={"inline-flex items-center rounded px-1.5 py-0.5 " + (open ? "bg-blue-200" : "bg-gray-100 hover:bg-gray-200")}
                 data-slot-path={parent.path}>
        <Typography variant="body2" fontStyle="italic">{parent.id}</Typography>
        {!open && <Count id={parent.id} n={tasksAt(parent.path).length} />}
        <ToggleButton id={parent.id} open={open} onClick={onToggle} />
    </span>;
}

// En-tête de jour, identique pour tous les jours : le filtré est marqué par un liseré et l'icône cible,
// les frères sont atténués et portent le compteur (replié) et le bouton de dépliage.
function DayHeader({ day, open, onToggle }) {
    return <div className={"flex flex-row items-center gap-1 px-1 h-full " + (day.filtered ? "border-t-4 border-blue-500" : "border-t-4 border-transparent")}>
        {day.filtered && <TargetIcon fontSize="small" color="primary" />}
        <Typography variant="body2" fontWeight={day.filtered ? 'bold' : 'normal'} color={day.filtered ? 'text.primary' : 'text.secondary'} noWrap>
            {day.label}
        </Typography>
        {!day.filtered && !open && <Count id={day.id} n={tasksUnder(dayPath(day)).length} />}
        <span className="flex-1" />
        {!day.filtered && <ToggleButton id={day.id} open={open} onClick={onToggle} />}
    </div>;
}

// Tâches d'un frère déplié au niveau jour (heures remontées) : conteneur plus clair que les cases du filtré.
function SiblingTasks({ day }) {
    return <div className="rounded p-1 bg-blue-50 h-full flex flex-col gap-1" data-slot-path={dayPath(day)}>
        {tasksUnder(dayPath(day)).map(t => <TaskInSlot key={t.id} task={t} />)}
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
                                     : isExpanded(day) ? ['minmax(200px, 1fr)'] : ['minmax(130px, max-content)']);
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
                    <DashedCell style={{ gridColumn: `2 / span ${columns}` }}>
                        <div className="flex flex-row items-center gap-1">
                            {PARENTS.map((parent, i) => <span key={parent.id} className="inline-flex items-center gap-1">
                                {i > 0 && <ChevronRightIcon fontSize="small" color="disabled" />}
                                <ParentCrumb parent={parent} open={expanded.includes(parent.id)} onToggle={() => toggle(parent)} />
                            </span>)}
                        </div>
                        {PARENTS.filter(parent => expanded.includes(parent.id)).map(parent =>
                            <div key={parent.id} className="mt-1">
                                <Slot slot={{ id: parent.id, path: parent.path, inner: [] }} placedTasks={tasksAt(parent.path)} />
                            </div>)}
                    </DashedCell>
                </>}

                {/* Ligne des en-têtes de jours, puis ligne du contenu (heures du filtré, tâches d'un frère déplié). */}
                <DashedRowHeader style={{ gridColumn: 1, gridRow: 'span 2' }}>{rowLabel('weekDays')}</DashedRowHeader>
                {dayCells.map(({ day, start, span }) =>
                    <DashedCell key={day.id} style={{ gridColumn: `${start} / span ${span}`, padding: 0 }} className={day.filtered ? '' : 'bg-gray-50'}>
                        <DayHeader day={day} open={isExpanded(day)} onToggle={() => toggle(day)} />
                    </DashedCell>)}
                {dayCells.flatMap(({ day, start }) => isSplit(day)
                    ? HOURS.map((hour, i) =>
                        <DashedCell key={`${day.id}-${hour}`} style={{ gridColumn: start + i }}>
                            <Slot slot={{ id: hour, path: `${dayPath(day)} ${hour}`, inner: [] }} placedTasks={tasksAt(`${dayPath(day)} ${hour}`)} />
                        </DashedCell>)
                    : [<DashedCell key={`${day.id}-content`} style={{ gridColumn: start }} className="bg-gray-50">
                        {isExpanded(day) && <SiblingTasks day={day} />}
                      </DashedCell>])}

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
