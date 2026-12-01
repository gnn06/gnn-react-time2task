import SlotPickerNode from "./slot-picker-node";

import { DEFAULT_CONF, slotViewPicker } from "../data/slot-view";
import { useDayEquivalence } from "../hooks/useDayEquivalence";

function SlotPicker({snapDates, selectedSlotExprs, onSlotChange}) {

  // Fusion today : catalogue sans les weekdays équivalents, cartes today/tomorrow titrées « today/mercredi ».
  const dayEquivalence = useDayEquivalence();
  const givenSlots = slotViewPicker(DEFAULT_CONF, dayEquivalence);

  return (
    <>
      {givenSlots.map((slot, index) => <SlotPickerNode key={index} slot={slot} snapDates={snapDates} selectedSlotExprs={selectedSlotExprs} onSlotChange={onSlotChange} dayEquivalence={dayEquivalence}/>)}
    </>
  );
}

export default SlotPicker;