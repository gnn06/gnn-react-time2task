import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import Changelog, { RELEASE } from './changelog'

const renderChangelog = () => render(<MemoryRouter><Changelog /></MemoryRouter>)

test('affiche un lien de retour vers l\'application', () => {
  renderChangelog()
  expect(screen.getByRole('link', { name: "Retour à l'application" })).toHaveAttribute('href', '/')
})

test('rend chaque date en titre, la plus récente (RELEASE) en premier', () => {
  renderChangelog()
  const headings = screen.getAllByRole('heading', { level: 1 })
  expect(headings.length).toBeGreaterThan(1)
  expect(headings[0]).toHaveTextContent(RELEASE)
})

test('rend les nouveautés en liste à puces sous leur date', () => {
  const { container } = renderChangelog()
  const firstList = container.querySelector('h1 + ul')
  expect(firstList).not.toBeNull()
  const items = within(firstList).getAllByRole('listitem')
  expect(items.length).toBeGreaterThan(0)
  items.forEach(item => expect(item.textContent).not.toMatch(/^- /))
})
