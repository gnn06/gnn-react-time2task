import SlotPickerNode from "./slot-picker-node";

import { DEFAULT_CONF, slotViewPicker } from "../data/slot-view";

function SlotPicker({snapDates, selectedSlotExprs, onSlotChange}) {

  const givenSlots = slotViewPicker(DEFAULT_CONF);

  return (
    <>
      {givenSlots.map((slot, index) => <SlotPickerNode key={index} slot={slot} snapDates={snapDates} selectedSlotExprs={selectedSlotExprs} onSlotChange={onSlotChange}/>)}
    </>
  );
}

export default SlotPicker;