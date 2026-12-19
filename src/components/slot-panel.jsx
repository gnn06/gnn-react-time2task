import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FormControlLabel, IconButton, MenuItem, Paper, Select, Stack, Switch, Tooltip } from "@mui/material";
import Typography from '@mui/material/Typography';
import TargetIcon from '@mui/icons-material/AdsClick';

import SlotView from "./slotview";
import { setFilterSlot, setSlotViewFilterConf, setSlotViewFilterConfLevel, setSlotViewFilterConfView, setSlotViewFilterConfMergeToday, setSlotViewFilterConfFamilies, setSlotViewFilterConfAround } from "../features/taskSlice";
import FamiliesSelect from "./families-select";
import { SLOTIDS_BY_LEVEL } from "../data/slot-id";
import { DEFAULT_CONF } from "../data/slot-view";
import { isLinePreview, lineAroundDisabledReason, lineDisplayedLevel, lineFilterLevel, lineLevelChoices } from "../data/line-view";
import { saveUserConfThunk } from "../features/userConfThunk";
import { useMenuHint } from "../hooks/useMenuHint";

const LEVEL_LABELS = { 1: "Month", 2: "Week", 3: "Day", 4: "Hour" };
const ALL_LEVELS = [1, 2, 3, 4];
const DAY_LEVEL = 3;
const MERGE_TODAY_HINT = "Fusionner today et tomorrow avec leur jour de la semaine (filtre et affichage)";
const AROUND_HINT = "Afficher les parents et les frères voisins du créneau filtré";

export default function SlotPanel({tasks, around = null})  {
    const dispatch = useDispatch();
    const [confVisible, setConfVisible] = useState(false);
    const conf   = useSelector(state => state.tasks.slotViewFilterConf);
    const filterPaths = useSelector(state => state.tasks.currentFilter.slots);
    const user   = useSelector(state => state.tasks.user);
    // ÉCART CONNU : ici la persistance de la vue est déclenchée explicitement (saveUserConfThunk),
    // alors que celle des filtres passe par un listener (voir features/filterConfListener.js). À harmoniser.
    // Vue ligne : le menu ne propose que le niveau du filtre et le suivant, et affiche le niveau enregistré ramené dans
    // cette plage (la conf n'est pas réécrite). Sans filtre créneau, ou dans les autres vues : les quatre niveaux.
    const filterLevel = conf.view === "line" ? lineFilterLevel(filterPaths ?? []) : null;
    const levelChoices = filterLevel !== null ? lineLevelChoices(filterLevel) : ALL_LEVELS;
    const levelValue = filterLevel !== null
        ? lineDisplayedLevel(conf.levelMaxIncluded, filterLevel)
        : (conf.levelMaxIncluded === null ? Object.keys(SLOTIDS_BY_LEVEL).length : conf.levelMaxIncluded);

    // Un contrôle sans effet est grisé, jamais masqué, avec une info-bulle qui dit pourquoi (cf. docs/line-view-spec.md).
    // Familles : vue ligne seule, au niveau jour ou heure. Fusion today : grisée en vue ligne aux niveaux semaine et mois.
    const lineShowsDays = filterLevel !== null && levelValue >= DAY_LEVEL;
    const familiesHint = conf.view !== "line" ? "Familles : sans effet en vue arbre et en vue liste"
        : filterLevel === null ? "Familles : sans effet sans filtre créneau"
        : !lineShowsDays ? "Familles : sans effet au niveau semaine ou mois (une seule famille)"
        : "Familles de créneaux affichées";
    // Vue ligne sans filtre créneau : aperçu figé (étape 3), que Niveau et Fusion today ne changent pas.
    const preview = isLinePreview(conf.view, filterPaths ?? []);
    const levelDisabled = preview;
    const levelTitle = preview ? "Niveau : sans effet sans filtre créneau" : "Choisir le niveau le plus profond inclus dans la vue.";
    const mergeTodayDisabled = preview || (filterLevel !== null && !lineShowsDays);
    const mergeTodayHint = preview ? "Fusion today : sans effet sans filtre créneau"
        : mergeTodayDisabled ? "Fusion today : sans effet au niveau semaine ou mois" : MERGE_TODAY_HINT;
    const aroundDisabledReason = lineAroundDisabledReason(conf.view, filterPaths ?? []);
    const levelHint = useMenuHint();
    const familiesMenuHint = useMenuHint();

    const onChangeLevelMax = (event) => {
        const level = event.target.value
        dispatch(setSlotViewFilterConfLevel({level}));
        dispatch(saveUserConfThunk());
    }

    const onViewChange = async (event) => {
        const view = event.target.value
        dispatch(setSlotViewFilterConfView({view}));
        dispatch(saveUserConfThunk());
    }

    const onFamiliesChange = (families) => {
        dispatch(setSlotViewFilterConfFamilies({ families }));
        dispatch(saveUserConfThunk());
    }

    const onMergeTodayChange = (event) => {
        dispatch(setSlotViewFilterConfMergeToday({ mergeToday: event.target.checked }));
        dispatch(saveUserConfThunk());
    }

    const onAroundChange = (event) => {
        dispatch(setSlotViewFilterConfAround({ around: event.target.checked }));
        dispatch(saveUserConfThunk());
    }

    const onConf = () => {
        setConfVisible(true)
    }
    
    const onConfChange = (obj) => {
        dispatch(setSlotViewFilterConf({conf: obj}));
    }

    const handleCloseConf = () => {
        setConfVisible(false);
    };

    const onClearPathFilter = () => {
        dispatch(setFilterSlot(""));
    }

    return (<Stack sx={{padding:0, height: '100%'}}>
        <Paper sx={{padding:0.5, backgroundColor:'white', width: 'fit-content', ml:'auto', marginBottom: 0.75}}>
            <Stack direction="row" spacing={1}  >
                { filterPaths?.length > 0 && <IconButton onClick={onClearPathFilter}><TargetIcon /> <Typography > Filtré</Typography> </IconButton>}
                <Select size="small" value={conf.view} onChange={onViewChange} SelectDisplayProps={{ "aria-label":"slot-view-select"}}  >
                    <MenuItem value="tree" >Tree</MenuItem>
                    <MenuItem value="list" >List</MenuItem>
                    <MenuItem value="line" >Ligne</MenuItem>
                </Select>
                <Tooltip title={levelTitle}  placement="top" {...levelHint.tooltip}>
                    <Select size="small" value={levelValue} onChange={onChangeLevelMax} disabled={levelDisabled} {...levelHint.select} SelectDisplayProps={{ "aria-label":"slot-level-max-select"}}>
                        {levelChoices.map(level => <MenuItem key={level} value={level}>{LEVEL_LABELS[level]}</MenuItem>)}
                    </Select>
                </Tooltip>
                <Tooltip title={familiesHint} placement="top" {...familiesMenuHint.tooltip}>
                    <span><FamiliesSelect value={conf.families ?? DEFAULT_CONF.families} onChange={onFamiliesChange}
                        disabled={!lineShowsDays} menuProps={familiesMenuHint.select} /></span>
                </Tooltip>
                <Tooltip title={mergeTodayHint} placement="top">
                    <span>
                        <FormControlLabel sx={{ mr: 0 }} disabled={mergeTodayDisabled}
                            control={<Switch size="small" checked={conf.mergeToday === true} onChange={onMergeTodayChange} slotProps={{ input: { "aria-label": "merge-today-switch" } }} />}
                            label={<Typography variant="body2" sx={mergeTodayDisabled ? { color: 'text.disabled' } : undefined}>Fusion today</Typography>} />
                    </span>
                </Tooltip>
                <Tooltip title={aroundDisabledReason ?? AROUND_HINT} placement="top">
                    <span>
                        <FormControlLabel sx={{ mr: 0 }} disabled={aroundDisabledReason !== null}
                            control={<Switch size="small" checked={conf.around === true} onChange={onAroundChange} slotProps={{ input: { "aria-label": "around-switch" } }} />}
                            label={<Typography variant="body2" sx={aroundDisabledReason ? { color: 'text.disabled' } : undefined}>Voir autour</Typography>} />
                    </span>
                </Tooltip>
            </Stack>
        </Paper>    
        <SlotView className=" overflow-y-scroll " tasks={tasks} conf={conf} around={around} />
    </Stack>)
    }