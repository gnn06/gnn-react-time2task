import { Checkbox, ListItemText, MenuItem, Select } from "@mui/material";
import { LINE_FAMILIES } from "../data/slot-view";

// Libellés des familles du niveau jour (vue ligne), cf. docs/line-view-spec.md.
const FAMILY_LABELS = {
    weekDays: 'Jours de la semaine (lun→ven)',
    rollingDays: 'Jours glissants (today, tomorrow)',
};
const ALL = 'all';

/**
 * Menu Familles de la vue ligne : liste déroulante à cases à cocher, avec une case maîtresse « Toutes ».
 * Au moins une famille reste cochée : décocher la dernière est refusé.
 * @param {string[]} value familles cochées
 * @param {(families: string[]) => void} onChange appelé avec les familles cochées, dans l'ordre de LINE_FAMILIES
 * @param menuProps onOpen/onClose du menu (cf. useMenuHint)
 */
export default function FamiliesSelect({ value, onChange, disabled = false, menuProps = {} }) {
    const allChecked = LINE_FAMILIES.every(family => value.includes(family));
    const someChecked = value.length > 0 && !allChecked;

    const handleChange = (event) => {
        const selected = event.target.value;
        if (selected.includes(ALL)) {
            if (!allChecked) onChange(LINE_FAMILIES);
            return;
        }
        if (selected.length === 0) return;
        onChange(LINE_FAMILIES.filter(family => selected.includes(family)));
    };

    const renderValue = (selected) => 'Familles : ' + (LINE_FAMILIES.every(family => selected.includes(family))
        ? 'Toutes'
        : LINE_FAMILIES.filter(family => selected.includes(family)).map(family => FAMILY_LABELS[family]).join(', '));

    return <Select size="small" multiple value={value} onChange={handleChange} renderValue={renderValue}
                disabled={disabled} sx={{ maxWidth: 260 }} {...menuProps} SelectDisplayProps={{ "aria-label": "slot-families-select" }}>
        {/* Pas de <Divider> : Select en ferait une option vide. Séparation par une bordure. */}
        <MenuItem value={ALL} dense divider>
            <Checkbox size="small" checked={allChecked} indeterminate={someChecked}
                slotProps={{ input: { 'data-indeterminate': String(someChecked) } }} />
            <ListItemText primary="Toutes" slotProps={{ primary: { fontWeight: 'bold' } }} />
        </MenuItem>
        {LINE_FAMILIES.map(family =>
            <MenuItem key={family} value={family} dense sx={{ pl: 4 }}>
                <Checkbox size="small" checked={value.includes(family)} />
                <ListItemText primary={FAMILY_LABELS[family]} />
            </MenuItem>)}
    </Select>;
}
