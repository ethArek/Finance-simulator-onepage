import { it, expect } from 'vitest'
import { elapsed, eta, forecast, overview, shift, totals } from '../../src/engines/journal'
import { journal, type Journal, type Snapshot } from '../../src/schemas/plan'
import { parsePlan } from '../../src/services/plan'
import { period } from '../../src/utils/format'

const first: Snapshot = {
  month: '2024-12',
  positions: [
    { group: 'funds', name: 'ETF', fire: true, value: 100000 },
    { group: 'cash', name: 'Rezerwa', fire: false, value: 12000 },
    { group: 'property', name: 'Dom', fire: false, value: 350000 },
    { group: 'debt', name: 'Kredyt', fire: false, value: 240000 },
  ],
  income: 8000,
  expenses: 4000,
  deposit: 1800,
  withdrawal: 0,
  note: '',
}
const s = { age: 30, years: 10, rate: 0, inflation: 0, payment: 2000, target: 1000, swr: 4 }
const data: Journal = { schemaVersion: 1, type: 'FINORA_PLAN', settings: s, entries: [first], goals: [] }
const second = {
  ...first,
  month: '2025-01',
  positions: [{ ...first.positions[0], value: 104000 }],
  deposit: 3000,
  withdrawal: 500,
}
it('rozdziela majątek netto, rezerwę i kapitał emerytalny', () => {
  expect(totals(first)).toMatchObject({
    net: 222000,
    assets: 462000,
    debt: 240000,
    capital: 100000,
    cash: 12000,
    savings: 0.5,
  })
  const r = overview(data)
  expect(r.reserve).toBe(3)
  expect(r.current.progress).toBeCloseTo(1 / 3)
  expect(r.current.performance).toBeNull()
  expect(r.passive).toBeCloseTo(333.333)
  expect(r.deadline).toBe('2034-12')
  expect(r.required).toBeCloseTo(200000 / 120)
})
it('ujmuje wpłaty i wypłaty tylko raz', () => {
  const r = overview({ ...data, entries: [first, second] })
  expect(r.current).toMatchObject({
    performance: 1500,
    capital: 104000,
    netChange: -118000,
    expected: 102000,
    delta: 2000,
    months: 98,
  })
  expect(r.timing).toBe(-1)
  expect(r.eta).toBe('2033-03')
})
it('pomija wynik inwestycji po przerwie, prognozuje według kalendarza', () => {
  const r = overview({ ...data, entries: [first, { ...second, month: '2025-04' }] })
  expect(r.current.performance).toBeNull()
  expect(r.current.expected).toBe(108000)
  expect(r.timing).toBe(2)
  expect(shift('2024-12', 1)).toBe('2025-01')
  expect(elapsed('2024-02', '2025-02')).toBe(12)
})
it('indeksuje cel i wpłaty, porównuje kwoty w tej samej sile nabywczej', () => {
  const r = overview({
    ...data,
    settings: { ...s, rate: 10, inflation: 10 },
    entries: [first, { ...second, month: '2025-12' }],
  })
  expect(r.goal).toBeCloseTo(330000)
  expect(r.current.expected).toBeCloseTo(124000 * 1.1)
  expect(r.required).toBeCloseTo((330000 - 104000) / 108)
  expect(r.projection[0].value).toBeCloseTo(104000)
  expect(forecast(100, 12, { ...s, payment: 0, rate: 8, inflation: 3 }).value).toBeCloseTo(108 / 1.03)
})
it('termin jest pierwszym możliwym miesiącem, także przy ujemnej stopie', () => {
  expect(eta(100000, s)).toBe(100)
  expect(eta(300000, s)).toBe(0)
  expect(eta(1, { ...s, rate: -30, payment: 0 })).toBeNull()
  const p = { ...s, rate: -3 }
  const n = eta(100000, p)!
  expect(forecast(100000, n, p).value).toBeGreaterThanOrEqual(300000)
  expect(forecast(100000, n - 1, p).value).toBeLessThan(300000)
})
it('obsługuje deficyt, przekroczony termin i brak dochodu', () => {
  const r = overview({
    ...data,
    settings: { ...s, years: 1 },
    entries: [first, { ...first, month: '2026-01', income: 0, positions: [first.positions[3]] }],
  })
  expect(r.current.net).toBe(-240000)
  expect(r.current.savings).toBeNull()
  expect(r.required).toBeNull()
})
it('cele monitorują różne salda, nie rezerwują wielokrotnie pieniędzy', () => {
  const g = {
    id: crypto.randomUUID(),
    amount: 18000,
    name: 'Rezerwa',
    by: '2025-06',
    kind: 'cash' as const,
  }
  const r = overview({ ...data, goals: [g, { ...g, id: crypto.randomUUID(), kind: 'net' }] })
  expect(r.goals[0].monthly).toBe(1000)
  expect(r.goals[1].monthly).toBe(0)
  expect(r.current.capital).toBe(100000)
})
it('sortuje miesiące i odrzuca złą wersję, duplikaty oraz przyszłe salda', () => {
  expect(parsePlan(JSON.stringify({ ...data, entries: [second, first] }), '2025-02')).toEqual({
    ...data,
    entries: [first, second],
  })
  expect(() => parsePlan(JSON.stringify(data), '2023-02')).toThrow()
  for (const invalid of [
    { schemaVersion: 2 },
    { entries: [] },
    { entries: [first, first] },
    { entries: [{ ...first, month: '2024-13' }] },
    { entries: [{ ...first, positions: [{ ...first.positions[3], fire: true }] }] },
  ])
    expect(journal.safeParse({ ...data, ...invalid }).success).toBe(false)
})
it('polskie jednostki czasu', () => {
  expect(period(13)).toBe('1 rok 1 mies.')
  expect(period(26)).toBe('2 lata 2 mies.')
  expect(period(144)).toBe('12 lat')
})
it('po osiągnięciu FIRE zachowuje datę pierwszego osiągnięcia', () => {
  const reached = { ...first, positions: [{ ...first.positions[0], value: 350000 }] }
  const r = overview({ ...data, entries: [reached, { ...reached, month: '2025-03' }] })
  expect(r.eta).toBe(first.month)
  expect(r.targetAge).toBe(30)
  expect(r.timing).toBe(0)
})
it('tempo pomija pierwsze saldo i miesiące sprzed luki', () => {
  const entries = [
    first,
    second,
    { ...second, month: '2025-05', deposit: 700 },
    { ...second, month: '2025-06', deposit: 800 },
  ]
  const r = overview({ ...data, entries })
  expect(r.pace).toMatchObject({ count: 2, average: 250, planned: 2000 })
  expect(overview(data).pace).toBeNull()
})
