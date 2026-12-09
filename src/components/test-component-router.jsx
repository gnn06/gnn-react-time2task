import { useParams } from 'react-router'
import TestTaskDialog from './_stories_/test-task-dialog'
import TestTaskInSLot from './_stories_/test-task-in-slot'
import TestFilter from './_stories_/test-filter'
import TestSlotPicker from './_stories_/test-slot-picker'
import TestSlotPickerButton from './_stories_/test-slot-picker-button'
import TestDndTwoCompo from './_stories_/test-dnd-twocompo'
import TestLineView from './_stories_/test-line-view'
import TestLineViewAround from './_stories_/test-line-view-around'

// Mapping des composants de test
const testComponents = {
  taskdialog: TestTaskDialog,
  taskinslot: TestTaskInSLot,
  filter: TestFilter,
  slotselect: TestSlotPicker,
  slotpickerbutton: TestSlotPickerButton,
  dndtwo: TestDndTwoCompo,
  lineview: TestLineView,
  lineviewaround: TestLineViewAround
  // Ajoutez autant de composants que vous voulez
}

function TestComponentRouter() {
  const { componentName } = useParams()
  const Component = testComponents[componentName?.toLowerCase()]
  
  if (!Component) {
    return <div>Composant de test non trouvé: {componentName}</div>
  }
  
  return <Component />
}

export default TestComponentRouter