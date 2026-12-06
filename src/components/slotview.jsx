import { useState } from 'react';
import { useSelector } from 'react-redux';

import SlotViewTree from './slotviewtree';
import SlotViewList from './slotviewlist';
import SlotViewLine from './slotviewline';
import { useGetSnapDatesQuery } from '../features/apiSlice';
import { useDayEquivalence } from '../hooks/useDayEquivalence';

export default function SlotView({ className, tasks, conf }) {

  const { data: snapDates } = useGetSnapDatesQuery();
  const filterSlots = useSelector(state => state.tasks.currentFilter.slots);
  const dayEquivalence = useDayEquivalence();
  const [selection, setSelection] = useState(new Map());

  const handleSelection = (path, val) => {
    if (val.selected) {
      setSelection(new Map(selection.set(path, val)))
    } else {
      selection.delete(path)
      setSelection(new Map(selection))
    }
  }

  return (
    <div className={"overflow-y-scroll "} >
      {conf.view === "tree" && <SlotViewTree tasks={tasks} conf={conf} snapDates={snapDates} filterSlots={filterSlots} dayEquivalence={dayEquivalence} />}
      {conf.view === "list" && <SlotViewList tasks={tasks} conf={conf} snapDates={snapDates} filterSlots={filterSlots} dayEquivalence={dayEquivalence} />}
      {conf.view === "line" && <SlotViewLine tasks={tasks} conf={conf} snapDates={snapDates} filterSlots={filterSlots} dayEquivalence={dayEquivalence} />}
    </div>
  )

}