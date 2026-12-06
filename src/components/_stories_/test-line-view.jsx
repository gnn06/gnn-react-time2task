import { useState } from "react";
import { DndContext } from "@dnd-kit/core";
import { Checkbox, Divider, FormControlLabel, IconButton, ListItemText, MenuItem, Paper, Select, Stack, Switch, Tooltip } from "@mui/material";
import Typography from '@mui/material/Typography';
import TargetIcon from '@mui/icons-material/AdsClick';

import Slot from "../slot";
import { DashedTable, DashedColumnHeader, DashedRowHeader, DashedCell } from "../dashed-table";
import { rowLabel } from "../level-label";

// MOCK STATIQUE — vue ligne, wireframe 1 (filtre thisWeek, niveau Day, 2 familles, sans fusion).
// Les contrôles réagissent localement mais ne recalculent pas les cases : la grille est figée.
// Barre mutualisée : Filtré → Vue → Niveau → Familles → Fusion today.

const FAMILIES = [
    { key: 'weekDays',    label: 'Jours de la semaine (lun→ven)' },
    { key: 'rollingDays', label: 'Jours glissants (today, tomorrow)' },
];
const ALL = 'all';

const task = (id, title, slotExpr, order) => ({ id, title, slotExpr, order, status: 'A faire' });
const slot = (id) => ({ id, path: `this_month this_week ${id}`, inner: [] });

// Colonnes du wireframe : weekdays sur la ligne weekDays, jours glissants sous leur weekday sur la ligne rollingDays.
const COLUMNS = 5;
const ROWS = ['weekDays', 'rollingDays'];
const CELLS = [
    { slot: slot('lundi'),    col: 1, rowKey: 'weekDays', tasks: [task('l1', 'T1', 'this_month this_week lundi', 1),    task('l2', 'T2', 'this_month this_week lundi', 2)] },
    { slot: slot('mardi'),    col: 2, rowKey: 'weekDays', tasks: [task('m1', 'T1', 'this_month this_week mardi', 1),    task('m2', 'T2', 'this_month this_week mardi', 2)] },
    { slot: slot('mercredi'), col: 3, rowKey: 'weekDays', tasks: [task('w1', 'T1', 'this_month this_week mercredi', 1), task('w2', 'T2', 'this_month this_week mercredi', 2)] },
    { slot: slot('jeudi'),    col: 4, rowKey: 'weekDays', tasks: [task('j1', 'T1', 'this_month this_week jeudi', 1),    task('j2', 'T2', 'this_month this_week jeudi', 2)] },
    { slot: slot('vendredi'), col: 5, rowKey: 'weekDays', tasks: [task('v1', 'T1', 'this_month this_week vendredi', 1), task('v2', 'T2', 'this_month this_week vendredi', 2)] },
    { slot: slot('today'),    col: 3, rowKey: 'rollingDays', tasks: [task('t3', 'T3', 'this_month this_week today', 1),    task('t4', 'T4', 'this_month this_week today', 2)] },
    { slot: slot('tomorrow'), col: 4, rowKey: 'rollingDays', tasks: [task('t5', 'T5', 'this_month this_week tomorrow', 1), task('t6', 'T6', 'this_month this_week tomorrow', 2)] },
];

// Infobulle masquée tant que le menu de son contrôle est ouvert (sinon elle recouvre les options).
function useMenuHint() {
    const [hover, setHover] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    return {
        tooltip: { open: hover && !menuOpen, onOpen: () => setHover(true), onClose: () => setHover(false) },
        select: { onOpen: () => setMenuOpen(true), onClose: () => setMenuOpen(false) },
    };
}

function FamiliesSelect({ value, onChange, disabled, menuProps }) {
    const allChecked = value.length === FAMILIES.length;
    const someChecked = value.length > 0 && !allChecked;

    const handleChange = (event) => {
        const selected = event.target.value;
        // Clic sur « Toutes » : tout cocher ; décocher tout est refusé (au moins une famille).
        if (selected.includes(ALL)) {
            if (!allChecked) onChange(FAMILIES.map(f => f.key));
            return;
        }
        if (selected.length === 0) return;
        onChange(selected);
    };

    const renderValue = (selected) => selected.length === FAMILIES.length
        ? 'Familles : Toutes'
        : 'Familles : ' + FAMILIES.filter(f => selected.includes(f.key)).map(f => f.label).join(', ');

    return <Select size="small" multiple value={value} onChange={handleChange} renderValue={renderValue}
                disabled={disabled} sx={{ maxWidth: 260 }} {...menuProps} SelectDisplayProps={{ "aria-label": "slot-families-select" }}>
        <MenuItem value={ALL} dense>
            <Checkbox size="small" checked={allChecked} indeterminate={someChecked} />
            <ListItemText primary="Toutes" primaryTypographyProps={{ fontWeight: 'bold' }} />
        </MenuItem>
        <Divider />
        {FAMILIES.map(f =>
            <MenuItem key={f.key} value={f.key} dense sx={{ pl: 4 }}>
                <Checkbox size="small" checked={value.includes(f.key)} />
                <ListItemText primary={f.label} />
            </MenuItem>)}
    </Select>;
}

export default function TestLineView() {
    const [view, setView] = useState('line');
    const [level, setLevel] = useState(3);
    const [families, setFamilies] = useState(FAMILIES.map(f => f.key));
    const [mergeToday, setMergeToday] = useState(false);
    const levelHint = useMenuHint();
    const familiesMenuHint = useMenuHint();

    // Niveau Week : familles et fusion sans effet → grisés, avec infobulle.
    const noDayShown = level < 3;
    const familiesHint = noDayShown ? "Sans effet au niveau semaine : une seule famille" : "Familles de créneaux affichées";
    const mergeHint = noDayShown ? "Sans effet au niveau semaine" : "Fusionner today et tomorrow avec leur jour de la semaine (filtre et affichage)";

    return <DndContext>
        <Stack sx={{ padding: 1 }}>
            <Paper sx={{ padding: 0.5, backgroundColor: 'white', width: 'fit-content', ml: 'auto', marginBottom: 0.75 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <IconButton><TargetIcon /> <Typography> Filtré</Typography></IconButton>
                    <Select size="small" value={view} onChange={e => setView(e.target.value)} SelectDisplayProps={{ "aria-label": "slot-view-select" }}>
                        <MenuItem value="tree">Tree</MenuItem>
                        <MenuItem value="list">List</MenuItem>
                        <MenuItem value="line">Ligne</MenuItem>
                    </Select>
                    <Tooltip title="En vue Ligne : niveau du filtre ou niveau suivant." placement="top" {...levelHint.tooltip}>
                        <Select size="small" value={level} onChange={e => setLevel(e.target.value)} {...levelHint.select} SelectDisplayProps={{ "aria-label": "slot-level-max-select" }}>
                            <MenuItem value={2}>Week</MenuItem>
                            <MenuItem value={3}>Day</MenuItem>
                        </Select>
                    </Tooltip>
                    <Tooltip title={familiesHint} placement="top" {...familiesMenuHint.tooltip}>
                        <span><FamiliesSelect value={families} onChange={setFamilies} disabled={noDayShown} menuProps={familiesMenuHint.select} /></span>
                    </Tooltip>
                    <Tooltip title={mergeHint} placement="top">
                        <span>
                            <FormControlLabel sx={{ mr: 0 }} disabled={noDayShown}
                                control={<Switch size="small" checked={mergeToday} onChange={e => setMergeToday(e.target.checked)} slotProps={{ input: { "aria-label": "merge-today-switch" } }} />}
                                label={<Typography variant="body2" sx={noDayShown ? { color: 'text.disabled' } : undefined}>Fusion today</Typography>} />
                        </span>
                    </Tooltip>
                </Stack>
            </Paper>
            {noDayShown
                // Niveau Week : une seule case, les tâches des jours y remontent.
                ? <DashedTable columns={1}>
                    <DashedColumnHeader>Créneau</DashedColumnHeader>
                    <DashedRowHeader>{rowLabel('semaine')}</DashedRowHeader>
                    <DashedCell>
                        <Slot slot={{ id: 'this_week', path: 'this_month this_week', inner: [] }} placedTasks={CELLS.flatMap(c => c.tasks)} />
                    </DashedCell>
                  </DashedTable>
                // Même enveloppe que les vues tree et list : une ligne par famille, en-tête de ligne partagé.
                : <DashedTable columns={COLUMNS}>
                    <DashedColumnHeader style={{ gridColumn: `span ${COLUMNS}` }}>Créneau</DashedColumnHeader>
                    {ROWS.flatMap(rowKey => [
                        <DashedRowHeader key={rowKey}>{rowLabel(rowKey)}</DashedRowHeader>,
                        ...Array.from({ length: COLUMNS }, (_, i) => {
                            const cell = CELLS.find(c => c.rowKey === rowKey && c.col === i + 1);
                            return <DashedCell key={rowKey + i}>{cell && <Slot slot={cell.slot} placedTasks={cell.tasks} />}</DashedCell>;
                        }),
                    ])}
                  </DashedTable>}
        </Stack>
    </DndContext>;
}
