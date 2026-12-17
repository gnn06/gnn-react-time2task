import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SlotSelectDialog from './slot-select-dialog';
import { DEFAULT_CONF } from '../data/slot-view';

const noop = () => {};

const TODAY = 'this_month this_week today';
const TOMORROW = 'this_month this_week tomorrow';
const TODAY_MATIN = 'this_month this_week today matin';
const TODAY_APREM = 'this_month this_week today aprem';

function renderDialog(selectionExpr, onConfirm = noop) {
    render(
        <SlotSelectDialog
            selectionExpr={selectionExpr}
            conf={DEFAULT_CONF}
            onConfirm={onConfirm}
            onCancel={noop}
            title="test"
        />
    )
}

describe('SlotSelectDialog — dates des créneaux (en clair pour mois et semaine, infobulle pour le jour)', () => {
    // this_week = lundi 2024-12-30 ; today = 2025-01-03
    const SNAP_DATES = [
        { slotid: 'this_month', date: '2025-01' },
        { slotid: 'this_week',  date: '2024-12-30' },
        { slotid: 'today',      date: '2025-01-03' },
    ]
    const slotEl = (path) => document.querySelector(`[data-slot-path="${path}"]`)

    test('chaque créneau de niveau mois, semaine ou jour affiche sa date réelle', () => {
        render(<SlotSelectDialog selectionExpr="" conf={DEFAULT_CONF} snapDates={SNAP_DATES} onConfirm={noop} onCancel={noop} title="test" />)
        expect(within(slotEl('this_month')).getByText('01/2025')).toBeInTheDocument()
        expect(within(slotEl('this_month this_week')).getByText('30/12/2024')).toBeInTheDocument()
        expect(within(slotEl('this_month this_week mardi')).getByLabelText('31/12/2024')).toBeInTheDocument()
        expect(within(slotEl(TODAY)).getByLabelText('03/01/2025')).toBeInTheDocument()
        expect(within(slotEl(TOMORROW)).getByLabelText('04/01/2025')).toBeInTheDocument()
    })

    test('un jour de la semaine suivante (injecté par la sélection de la tâche) porte la date de SA semaine', () => {
        render(<SlotSelectDialog selectionExpr="next_week mardi" conf={DEFAULT_CONF} snapDates={SNAP_DATES} onConfirm={noop} onCancel={noop} title="test" />)
        expect(within(slotEl('this_month next_week mardi')).getByLabelText('07/01/2025')).toBeInTheDocument()
    })

    test('le niveau heure n\'affiche aucune date', () => {
        render(<SlotSelectDialog selectionExpr="" conf={DEFAULT_CONF} snapDates={SNAP_DATES} onConfirm={noop} onCancel={noop} title="test" />)
        expect(within(slotEl(TODAY_MATIN)).queryByLabelText(/\d{2}\/\d{4}/)).not.toBeInTheDocument()
    })
})

describe('SlotSelectDialog — today/tomorrow dans le picker', () => {

    test('today et tomorrow présents dans le picker', () => {
        renderDialog('')
        expect(document.querySelector(`[data-slot-path="${TODAY}"]`)).toBeInTheDocument()
        expect(document.querySelector(`[data-slot-path="${TOMORROW}"]`)).toBeInTheDocument()
    })

    test('today matin et today aprem présents', () => {
        renderDialog('')
        expect(document.querySelector(`[data-slot-path="${TODAY_MATIN}"]`)).toBeInTheDocument()
        expect(document.querySelector(`[data-slot-path="${TODAY_APREM}"]`)).toBeInTheDocument()
    })

    test('selectionExpr=today → today sélectionné (bg-blue-400), pas de doublon', () => {
        renderDialog('today')
        const todayNodes = document.querySelectorAll(`[data-slot-path="${TODAY}"]`)
        expect(todayNodes).toHaveLength(1)
        expect(todayNodes[0].className).toContain('bg-blue-400')
    })

    test('selectionExpr=today matin → today matin sélectionné, un seul nœud today', () => {
        renderDialog('today matin')
        expect(document.querySelectorAll(`[data-slot-path="${TODAY}"]`)).toHaveLength(1)
        const todayMatinNode = document.querySelector(`[data-slot-path="${TODAY_MATIN}"]`)
        expect(todayMatinNode.className).toContain('bg-blue-400')
    })

    test('selectionExpr=this_week → clic today → confirm raffine en "this_month this_week today"', async () => {
        const onConfirm = vi.fn()
        const user = userEvent.setup()
        renderDialog('this_week', onConfirm)

        await user.click(document.querySelector(`[data-slot-path="${TODAY}"]`))
        await user.click(screen.getByRole('button', { name: /confirm/i }))

        expect(onConfirm).toHaveBeenCalledWith(TODAY)
    })
})

describe('SlotSelectDialog — créneau today - 1 (la veille)', () => {
    const YESTERDAY = 'this_month this_week today - 1'

    test('today - 1 n\'est pas proposé à une tâche qui ne le porte pas', () => {
        renderDialog('today')
        expect(document.querySelector(`[data-slot-path="${YESTERDAY}"]`)).not.toBeInTheDocument()
    })

    test('tâche today - 1 : la case today - 1 est affichée, cochée, une seule fois', () => {
        renderDialog('today - 1')
        const nodes = document.querySelectorAll(`[data-slot-path="${YESTERDAY}"]`)
        expect(nodes).toHaveLength(1)
        expect(nodes[0].className).toContain('bg-blue-400')
    })

    test('tâche today - 1 : la case today - 1 est à gauche de today, avant les weekdays', () => {
        renderDialog('today - 1')
        const paths = [...document.querySelectorAll('[data-slot-path]')].map(el => el.getAttribute('data-slot-path'))
            .filter(path => /^this_month this_week \S+( - 1)?$/.test(path))
        expect(paths.slice(0, 3)).toEqual([YESTERDAY, TODAY, TOMORROW])
    })

    test('tâche this_week - 1 : la semaine précédente est avant this_week', () => {
        renderDialog('this_week - 1')
        const weeks = [...document.querySelectorAll('[data-slot-path]')].map(el => el.getAttribute('data-slot-path'))
            .filter(path => /^this_month \S+( [+-] \d+)?$/.test(path))
        expect(weeks.slice(0, 2)).toEqual(['this_month this_week - 1', 'this_month this_week'])
    })

    test('décocher today - 1 puis confirmer : la tâche n\'a plus de créneau', async () => {
        const onConfirm = vi.fn()
        const user = userEvent.setup()
        renderDialog('today - 1', onConfirm)

        await user.click(document.querySelector(`[data-slot-path="${YESTERDAY}"]`))
        await user.click(screen.getByRole('button', { name: /confirm/i }))

        expect(onConfirm).toHaveBeenCalledWith('')
    })
})

describe('SlotSelectDialog — bouton répétition today/tomorrow vs weekday', () => {
    test('bouton répétition visible sur today, absent sur mardi', () => {
        renderDialog('mardi')
        const todayNode = document.querySelector(`[data-slot-path="${TODAY}"]`)
        const mardiNode = document.querySelector('[data-slot-path="this_month this_week mardi"]')
        expect(within(todayNode).queryByTestId('LoopIcon')).toBeInTheDocument()
        expect(within(mardiNode).queryByTestId('LoopIcon')).not.toBeInTheDocument()
    })
})
