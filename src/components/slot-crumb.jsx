import { IconButton, Tooltip, Typography } from "@mui/material";
import TargetIcon from '@mui/icons-material/AdsClick';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';

/** Durée des animations de dépliage de la vue ligne (colonne qui s'élargit, contenu qui se déroule). */
export const EXPAND_MS = 300;

/** Pastille du nombre de tâches d'une puce. */
export function CountBadge({ count, testId }) {
    return <span data-testid={testId} className="ml-1 px-1.5 rounded-full bg-gray-200 text-gray-600 text-xs">{count}</span>;
}

function Count({ id, count }) {
    return <CountBadge testId={`around-count-${id}`} count={count} />;
}

/**
 * Puce d'un créneau repliable de la vue ligne (fil d'Ariane des parents, en-têtes de jours, case du créneau filtré) :
 * nom, compteur quand repliée, bouton déplier/replier. Le créneau filtré est mis en avant (icône cible) et n'a pas de
 * bouton : il reste toujours déplié. Une puce n'est jamais une cible de dépôt (cf. docs/line-view-spec.md).
 * Hauteur fixe : avec ou sans bouton, toutes les puces ont la même hauteur.
 * @param id identifiant des testid et des aria-label (le chemin du créneau, en général)
 * @param collapsible false : puce neutre, sans compteur ni bouton (créneau toujours affiché qui ne se replie pas)
 */
export default function SlotCrumb({ id, label, count, open, filtered = false, collapsible = true, onToggle }) {
    const toggleable = !filtered && collapsible;
    // Dépliée (créneau filtré, puce neutre toujours dépliée, puce ouverte) : le bleu du créneau filtré ; repliée : gris.
    const color = filtered || !collapsible || open ? "bg-blue-200" : "bg-gray-100 hover:bg-gray-200";
    return <span className={"inline-flex items-center gap-0.5 rounded px-1.5 h-7 " + color} data-testid={`around-crumb-${id}`}>
        {filtered && <TargetIcon fontSize="small" color="primary" />}
        <Typography variant="body2" fontStyle="italic" fontWeight={filtered ? 'bold' : 'normal'} noWrap>{label}</Typography>
        {toggleable && !open && <Count id={id} count={count} />}
        {toggleable && <Tooltip title={open ? 'Replier' : 'Déplier'}>
            <IconButton size="small" onClick={onToggle} aria-label={`${open ? 'collapse' : 'expand'}-${id}`} sx={{ p: 0.25 }}>
                {open ? <ExpandLessIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
            </IconButton>
        </Tooltip>}
    </span>;
}
