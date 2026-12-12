import { MenuItem, Select } from "@mui/material";
import { LINE_FAMILY_CHOICES, lineFamilyChoice } from "../data/slot-view";

// Libellés fixes des choix du menu Familles (vue ligne), cf. docs/line-view-spec.md.
const CHOICE_LABELS = {
    all: 'Toutes les familles',
    weekDays: 'Jours de la semaine (lun→ven)',
    rollingDays: 'Jours glissants (today, tomorrow)',
};
const CLOSED_LABELS = { ...CHOICE_LABELS, all: 'Toutes' };

/**
 * Menu Familles de la vue ligne : liste à choix unique (les deux familles, ou une seule).
 * @param {string[]} value familles enregistrées
 * @param {(families: string[]) => void} onChange appelé avec les familles du choix (cf. LINE_FAMILY_CHOICES)
 * @param menuProps onOpen/onClose du menu (cf. useMenuHint)
 */
export default function FamiliesSelect({ value, onChange, disabled = false, menuProps = {} }) {
    const handleChange = (event) => onChange(LINE_FAMILY_CHOICES[event.target.value]);

    return <Select size="small" value={lineFamilyChoice(value)} onChange={handleChange}
                renderValue={(choice) => 'Familles : ' + CLOSED_LABELS[choice]}
                disabled={disabled} sx={{ maxWidth: 260 }} {...menuProps} SelectDisplayProps={{ "aria-label": "slot-families-select" }}>
        {Object.keys(LINE_FAMILY_CHOICES).map(choice =>
            <MenuItem key={choice} value={choice}>{CHOICE_LABELS[choice]}</MenuItem>)}
    </Select>;
}
