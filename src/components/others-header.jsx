import { Tooltip, Typography } from "@mui/material";

import { CountBadge } from "./slot-crumb";

const HINT = "Tâches du filtre qui ne sont dans aucune case affichée (sans créneau, famille masquée, jour hors de la semaine, créneau moins précis)";

/**
 * Puce de la zone « Autres créneaux », commune aux trois vues (cf. docs/line-view-spec.md, docs/slot-view-spec.md) :
 * libellé et nombre de tâches de la zone, avec info-bulle. Même aspect qu'une puce repliée (SlotCrumb), sans chevron ni
 * repli : toujours affichée, même vide.
 */
export default function OthersHeader({ count }) {
    return <Tooltip title={HINT} placement="top">
        <span data-testid="others-header" className="inline-flex items-center gap-0.5 rounded px-1.5 h-7 bg-gray-100">
            <Typography variant="body2" fontStyle="italic" noWrap>Autres créneaux</Typography>
            <CountBadge testId="others-count" count={count} />
        </span>
    </Tooltip>;
}
