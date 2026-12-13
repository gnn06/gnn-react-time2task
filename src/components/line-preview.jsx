import { Paper, Typography } from "@mui/material";

import LineAround from "./line-around";
import { linePreview } from "../data/line-view";
import { getCurrentWeekdayId, getFusionWeekday } from "../data/slot-date";

/**
 * Vue ligne sans filtre créneau (étape 3, cf. docs/line-view-spec.md) : l'aperçu grisé de la vue « filtre today, niveau
 * jour, deux familles, fusion today, Voir autour », sans tâche, parents et frères dépliés, et par-dessus, au centre, un
 * message qui invite à choisir un créneau. Réglages figés (linePreview) : la fusion vient du today stocké, quel que soit
 * l'interrupteur. Rien dans l'aperçu ne réagit.
 * @param snapDates le jour courant vient du today STOCKÉ : dates réelles
 */
export default function LinePreview({ snapDates }) {
    const fusionWeekday = getFusionWeekday(snapDates);
    const { layout, tasksByPath, expanded } = linePreview(getCurrentWeekdayId(snapDates), fusionWeekday);
    return <div className="relative inline-block">
        <div data-testid="line-preview" aria-hidden="true" className="opacity-50 pointer-events-none select-none">
            <LineAround layout={layout} tasksByPath={tasksByPath} fusionWeekday={fusionWeekday} initialExpanded={expanded} readOnly />
        </div>
        {/* Hors de la zone grisée : le message reste net. */}
        <div className="absolute inset-0 grid place-items-center p-2">
            <Paper elevation={3} sx={{ p: 2, maxWidth: 440 }} data-testid="line-preview-message">
                <Typography variant="subtitle1" fontWeight="bold">Choisir un créneau à filtrer</Typography>
                <Typography variant="body2">
                    La vue ligne détaille un créneau (une semaine, un jour…) en cases côte à côte. Choisir un créneau dans
                    le filtre pour la remplir.
                </Typography>
            </Paper>
        </div>
    </div>;
}
