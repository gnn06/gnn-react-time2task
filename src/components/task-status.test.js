import { STATUS_LST } from './task-status'

// Couleur telle que le navigateur l'interprète (conversion par le DOM), indépendamment du format de la chaîne
const cssRgb = (color) => {
  const el = document.createElement('div')
  el.style.color = color
  return el.style.color
}

test.each([
  ['A faire',               'rgb(249, 181, 181)'],
  ['en cours',              'rgb(249, 210, 89)'],
  ['fait',                  'rgb(96, 228, 144)'],
  ['fait-à repositionner',  'rgb(45, 237, 173)'],
  ['terminé',               'rgb(53, 233, 213)'],
  ['archivé',               'rgb(156, 162, 173)'],
  ["reprendre aujourd'hui", 'rgb(233, 212, 253)'],
  ['reprendre demain',      'rgb(240, 184, 249)'],
  ['reprendre semaine',     'rgb(248, 183, 215)'],
])('couleur du statut %s : couleur de base éclaircie de 40 %%', (value, expected) => {
  const status = STATUS_LST.find(s => s.value === value)
  expect(cssRgb(status.color)).toBe(expected)
})
