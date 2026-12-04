import React from "react";

import './slot.css';

import SlotTitle from "./slot-title";
import { getDisplayDate, isDateShownInTitle } from "../data/slot-date";
import { fusedDayLabel } from "../data/slot-view";
import { isSlotEqual } from "../data/slot-expr";

// snapDates : dates d'ancrage. Absentes (pas encore chargées), les dates sont calculées depuis les valeurs par défaut.
// dayEquivalence : table de fusion today (facultative). Un filtre enregistré sur le weekday équivalent (ancien
// filtre, icône cible) met en évidence la carte du jour roulant, seule proposée sous fusion.
export default function SlotPickerCard({slot, snapDates, selectedSlotExprs, onSlotChange, dayEquivalence}) {
    const { id, title, path, start, end } = slot;
    const hasFusion = dayEquivalence && Object.keys(dayEquivalence).length > 0;
    const isSelected = selectedSlotExprs?.includes(path)
        || (hasFusion && selectedSlotExprs?.some(selected => isSlotEqual(selected, path, false, dayEquivalence)));

    // Mêmes fonds que SlotSelect (picker de tâche) : carte grise par défaut,
    // accent bleu saturé pour le créneau sélectionné. Pas d'ancêtre ni de disable ici.
    let slotStyle = "rounded p-1 m-0 mt-1 mr-1 ";
    if (isSelected) {
        slotStyle += "bg-blue-400 hover:bg-blue-300 ";
    } else {
        slotStyle += "bg-gray-100 hover:bg-gray-50 ";
    }

    const onSlotClick = (e) => {
        // Ctrl (ou Cmd sur Mac, où Ctrl+clic ouvre le menu contextuel) : ajout au filtre, sinon un seul créneau
        onSlotChange && onSlotChange(path, e.ctrlKey || e.metaKey);
    };

    return (
        <div className={slotStyle + " cursor-pointer min-w-[8.5em] min-h-[5.5em]"} data-slot-path={path} onClick={onSlotClick}>
            <div className="flex flex-row">
                <SlotTitle slot={slot} label={fusedDayLabel(slot, dayEquivalence)} date={getDisplayDate(slot, snapDates ?? [])} dateInline={isDateShownInTitle(slot)} />
                <div>                    
                    {start != null && end != null && <div className="time text-xs">{start} - {end}</div>}
                </div>            
            </div>
            <div className="h-3"/>
        </div>
    );
}
