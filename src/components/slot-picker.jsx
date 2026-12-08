import SlotPickerNode from "./slot-picker-node";

import { DEFAULT_CONF, slotViewPicker } from "../data/slot-view";
import { useFusionWeekday } from "../hooks/useFusionWeekday";

function SlotPicker({snapDates, selectedSlotExprs, onSlotChange}) {

  // Fusion today : catalogue sans les weekdays équivalents, cartes today/tomorrow titrées « today/mercredi ».
  const fusionWeekday = useFusionWeekday();
  const givenSlots = slotViewPicker(DEFAULT_CONF, fusionWeekday);

  return (
    <>
      {givenSlots.map((slot, index) => <SlotPickerNode key={index} slot={slot} snapDates={snapDates} selectedSlotExprs={selectedSlotExprs} onSlotChange={onSlotChange} fusionWeekday={fusionWeekday}/>)}
    </>
  );
}

export default SlotPicker;