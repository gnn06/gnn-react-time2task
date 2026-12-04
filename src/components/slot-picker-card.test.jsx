import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import SlotPickerCard from './slot-picker-card'

// Mock du composant SlotTitle
vi.mock('./slot-title', () => ({
  default: (props) => {
    return <div data-testid="slot-title" data-date={props.date} data-inline={String(!!props.dateInline)}>{props.label ?? props.slot.id}</div>
  }
}))

describe('SlotPickerCard', () => {
  const mockSlot = {
    id: 'mercredi',
    path: 'this_month this_week mercredi',
    start: null,
    end: null
  }

  const mockOnSlotChange = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('renders slot card with correct content', () => {
    render(<SlotPickerCard slot={mockSlot} selectedSlotExprs={[]} onSlotChange={mockOnSlotChange} />)

    expect(screen.getByTestId('slot-title')).toHaveTextContent('mercredi')
  })

  describe('state management', () => {
    test('calls onSlotChange when clicked', async () => {
      const user = userEvent.setup()
      render(<SlotPickerCard slot={mockSlot} selectedSlotExprs={[]} onSlotChange={mockOnSlotChange} />)

      const card = screen.getByText('mercredi')
      await user.click(card)

      expect(mockOnSlotChange).toHaveBeenCalledWith('this_month this_week mercredi', false)
    })

    test('calls onSlotChange when clicking already selected slot (toggle off)', async () => {
      const user = userEvent.setup()
      render(<SlotPickerCard slot={mockSlot} selectedSlotExprs={['this_month this_week mercredi']} onSlotChange={mockOnSlotChange} />)

      const card = screen.getByText('mercredi')
      await user.click(card)

      expect(mockOnSlotChange).toHaveBeenCalledWith('this_month this_week mercredi', false)
    })
  })

  describe('styling', () => {
    test('applies selected style when slot is selected', () => {
      const { container } = render(<SlotPickerCard slot={mockSlot} selectedSlotExprs={['this_month this_week mercredi']} onSlotChange={mockOnSlotChange} />)
      expect(container.querySelector('.bg-blue-400')).toBeInTheDocument();
    })

    test('applies neutral gray style when slot is not selected (ancestor non géré)', () => {
      const { container } = render(<SlotPickerCard slot={mockSlot} selectedSlotExprs={['this_month this_week mercredi matin']} onSlotChange={mockOnSlotChange} />)
      expect(container.querySelector('.bg-gray-100')).toBeInTheDocument();
      expect(container.querySelector('.bg-blue-300')).not.toBeInTheDocument();
    })
  })


  describe('date du créneau transmise au titre', () => {
    // this_week = lundi 2024-12-30 ; today = 2025-01-03
    const SNAP_DATES = [
      { slotid: 'this_month', date: '2025-01' },
      { slotid: 'this_week',  date: '2024-12-30' },
      { slotid: 'today',      date: '2025-01-03' },
    ]
    const dateOf = () => screen.getByTestId('slot-title').getAttribute('data-date')

    test.each([
      ['mois',                          { id: 'this_month', path: 'this_month' },                         '01/2025',    'true'],
      ['semaine suivante',              { id: 'next_week',  path: 'this_month next_week' },               '06/01/2025', 'true'],
      ['jour de la semaine courante',   { id: 'mardi',      path: 'this_month this_week mardi' },         '31/12/2024', 'false'],
      ['jour de la semaine suivante',   { id: 'mardi',      path: 'this_month next_week mardi' },         '07/01/2025', 'false'],
      ['today',                         { id: 'today',      path: 'this_month this_week today' },         '03/01/2025', 'false'],
    ])('%s : date dd/mm/yyyy, en clair pour mois et semaine, en infobulle pour le jour', (_, slot, expected, inline) => {
      render(<SlotPickerCard slot={slot} snapDates={SNAP_DATES} selectedSlotExprs={[]} onSlotChange={mockOnSlotChange} />)
      expect(dateOf()).toBe(expected)
      expect(screen.getByTestId('slot-title').getAttribute('data-inline')).toBe(inline)
    })

    test('niveau heure : aucune date', () => {
      render(<SlotPickerCard slot={{ id: 'matin', path: 'this_month this_week mardi matin' }} snapDates={SNAP_DATES} selectedSlotExprs={[]} onSlotChange={mockOnSlotChange} />)
      expect(dateOf()).toBe('')
    })

    test('sans snapDates (pas encore chargées) : date calculée depuis les valeurs par défaut', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2025, 0, 3, 13, 35, 45)) // vendredi 2025-01-03 → this_week = 2024-12-30
      try {
        render(<SlotPickerCard slot={{ id: 'mardi', path: 'this_month next_week mardi' }} selectedSlotExprs={[]} onSlotChange={mockOnSlotChange} />)
        expect(dateOf()).toBe('07/01/2025')
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('fusion today (prop dayEquivalence)', () => {
    const EQ = { today: 'mercredi', tomorrow: 'jeudi' }
    const today = { id: 'today', path: 'today', start: null, end: null }

    test('la carte today s\'intitule « today/mercredi »', () => {
      render(<SlotPickerCard slot={today} selectedSlotExprs={[]} dayEquivalence={EQ} onSlotChange={mockOnSlotChange} />)
      expect(screen.getByTestId('slot-title')).toHaveTextContent('today/mercredi')
    })

    test('un filtre enregistré sur le weekday équivalent met en évidence la carte today', () => {
      const { container } = render(<SlotPickerCard slot={today} selectedSlotExprs={['this_month this_week mercredi']} dayEquivalence={EQ} onSlotChange={mockOnSlotChange} />)
      expect(container.firstChild).toHaveClass('bg-blue-400')
    })

    test('sans table : titre et mise en évidence inchangés', () => {
      const { container } = render(<SlotPickerCard slot={today} selectedSlotExprs={['this_month this_week mercredi']} onSlotChange={mockOnSlotChange} />)
      expect(screen.getByTestId('slot-title')).toHaveTextContent('today')
      expect(screen.getByTestId('slot-title')).not.toHaveTextContent('today/mercredi')
      expect(container.firstChild).not.toHaveClass('bg-blue-400')
    })
  })
})
