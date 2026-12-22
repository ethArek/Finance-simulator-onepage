// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { serialize, deserialize, readState, writeState } from '../../src/services/storage'
import { defaults } from '../../src/stores'
import type { Saved } from '../../src/types'
import { Field } from '../../src/components/forms/fields'
const item: Saved = {
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  schemaVersion: 1,
  name: 'Test',
  type: 'COMPOUND',
  params: defaults.COMPOUND,
  summary: { capital: 0, value: 100, currency: 'PLN', detail: 'Plan na 10 lat', label: 'Cel' },
}
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  cleanup()
})
it('eksport i import jednego lub kilku scenariuszy z nowym id', () => {
  expect(deserialize(serialize(item))[0].id).not.toBe(item.id)
  expect(deserialize(serialize([item, item])).map((i) => i.params)).toEqual([item.params, item.params])
  expect(() => deserialize(serialize({ ...item, params: { ...item.params, years: 51 } }))).toThrow()
  expect(() => deserialize('{"schemaVersion":2}')).toThrow()
})
it('obsługa uszkodzonej pamięci i wyczerpania miejsca', () => {
  localStorage.setItem('finora.v1', '!')
  expect(readState().error).toBeTruthy()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('QuotaExceededError')
  })
  expect(writeState({ items: [item], light: true, version: 1 })).toContain('Brak miejsca')
})
it('odczyt zapisanych symulacji i preferencji', () => {
  const state = { items: [item], light: true, version: 1 as const }
  expect(writeState(state)).toBe('')
  expect(readState()).toEqual(state)
})
it('pole liczbowe obsługuje przecinek i suwak', () => {
  const set = vi.fn()
  render(<Field label="Stopa" min={-20} range={20} value={3} set={set} suffix="%" />)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '-2,5' } })
  expect(set).toHaveBeenCalledWith(-2.5)
  fireEvent.change(screen.getByRole('slider'), { target: { value: '7' } })
  expect(set).toHaveBeenLastCalledWith(7)
})
it('tysiąc jeden scenariuszy wraca z kopii', () =>
  expect(deserialize(serialize(Array(1001).fill(item)))).toHaveLength(1001))
it('odzyskuje poprawne wpisy i trwale zapisuje następne', () => {
  localStorage.setItem('finora.v1', JSON.stringify({ version: 1, items: [item, {}] }))
  const state = readState()
  expect(state.items).toEqual([item])
  expect(state.error).toBeTruthy()
  expect(
    writeState({ ...state, items: [...state.items, { ...item, id: crypto.randomUUID() }] }, state),
  ).toBe('')
  expect(readState().items).toHaveLength(2)
})
it('zmiany w różnych kartach nie cofają usunięcia ani edycji', () => {
  const state = { version: 1 as const, light: false, items: [item] }
  writeState(state)
  writeState({ ...state, items: [{ ...item, name: 'Nowa' }] }, state)
  expect(writeState({ ...state, items: [] }, state)).toContain('Konflikt')
  const latest = readState()
  writeState({ ...state, items: [] }, latest)
  expect(writeState({ ...state, items: [{ ...item, name: 'Powrót' }] }, state)).toContain('usunięto')
  expect(readState().items).toHaveLength(0)
})
