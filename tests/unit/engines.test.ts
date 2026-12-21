import { describe, it, expect } from 'vitest'
import { schedule, simulate } from '../../src/engines/historical'
import { exchange } from '../../src/engines/currency'
import { xirr } from '../../src/engines/xirr'
import { project } from '../../src/engines/compoundInterest'
import { plan, realReturn } from '../../src/engines/fire'
import { dataset } from '../../src/schemas'
import type { Historical, Compound, Fire, Dataset } from '../../src/types'
const h: Historical = {
  start: '2024-01-31',
  end: '2024-04-30',
  initial: 100,
  payment: 50,
  frequency: 'month',
  strategy: 'dca',
  fee: 0,
  tax: 19,
  currency: 'USD',
  symbols: ['A'],
  privateSymbols: [],
  reinvest: true,
}
const d: Dataset = {
  symbol: 'A',
  name: 'A',
  source: 'test',
  currency: 'USD',
  lastUpdated: h.end,
  prices: [
    { date: h.start, close: 10 },
    { date: '2024-02-29', close: 5 },
    { date: h.end, close: 20 },
  ],
}
describe('Historia', () => {
  it('jednorazowa z podatkiem i opłatą', () => {
    const r = simulate({ ...h, strategy: 'once', fee: 1 }, d)
    expect(r.value).toBeCloseTo(198)
    expect(r.tax).toBeCloseTo(18.62)
    expect(r.fees).toBe(1)
  })
  it('31 i rok przestępny', () =>
    expect(schedule(h).map((f) => f.date)).toEqual([h.start, '2024-02-29', '2024-03-31', h.end]))
  it.each([
    ['week', 13],
    ['biweek', 7],
    ['quarter', 2],
    ['month', 4],
  ] as const)('DCA %s', (frequency, n) => expect(schedule({ ...h, frequency })).toHaveLength(n))
  it('weekend nie przesuwa harmonogramu', () => {
    const p = { ...h, start: '2024-02-03', end: '2024-02-12', frequency: 'week' as const }
    const r = simulate(p, {
      ...d,
      prices: [d.prices[0], { date: '2024-02-05', close: 1 }, { date: '2024-02-12', close: 2 }],
    })
    expect(r.days[0].date).toBe('2024-02-05')
    expect(schedule(p)[1].date).toBe('2024-02-10')
    expect(r.value).toBe(250)
  })
  it('obsunięcie i CAGR bez dopłat', () => {
    const r = simulate(h, d)
    expect(r.maxDrawdown).toBe(-0.5)
    expect(r.cagr).toBeCloseTo(2 ** (365 / 90) - 1)
    expect(r.capital).toBe(simulate(h, d, {}, true).capital)
  })
  it('start od pierwszej dodatniej wpłaty', () =>
    expect(simulate({ ...h, initial: 0 }, d).cagr).toBeCloseTo(4 ** (365 / 61) - 1))
  it('XIRR', () =>
    expect(
      xirr([
        { date: '2023-01-01', amount: -100 },
        { date: '2024-01-01', amount: 110 },
      ]),
    ).toBeCloseTo(0.1))
  it('kurs tylko z przeszłości', () => {
    expect(exchange('2024-02-01', 'USD', 'PLN', { USD: d.prices })).toBe(10)
    expect(exchange('2023-12-01', 'USD', 'PLN', { USD: d.prices })).toBeNull()
  })
  it('dywidendy i split', () => {
    const prices = [d.prices[0], { ...d.prices[1], split: 2, dividend: 1 }, d.prices[2]]
    expect(simulate({ ...h, strategy: 'once' }, { ...d, prices }).value).toBe(480)
    expect(
      simulate(
        { ...h, strategy: 'once' },
        { ...d, prices: prices.map((r) => ({ ...r, adjustedClose: 10 })) },
      ).value,
    ).toBe(100)
  })
  it('walidacja', () => {
    for (const prices of [
      [...d.prices, ...d.prices],
      d.prices.toReversed(),
      [{ date: '2023-02-29', close: 1 }],
      [{ date: h.start, close: 0 }],
    ])
      expect(dataset.safeParse({ ...d, prices }).success).toBe(false)
  })
})
const c: Compound = {
  initial: 10000,
  payment: 0,
  years: 1,
  inflation: 10,
  rate: 0,
  tax: 19,
  advance: false,
  annual: false,
  growth: 'none',
  increase: 0,
  spread: 2,
}
describe('Kapitał', () => {
  it('realna strata', () => {
    const r = project(c).end
    expect(r.value).toBe(10000)
    expect(r.real).toBeCloseTo(9090.91)
    expect(r.realGain).toBeCloseTo(-909.09)
  })
  it('miesięcznie', () => expect(project({ ...c, rate: 12 }).end.value).toBeCloseTo(10000 * 1.01 ** 12))
  it('rocznie proporcjonalnie', () =>
    expect(project({ ...c, annual: true, payment: 100, rate: 12 }).end.interest).toBeCloseTo(1266))
  it('wpłaty rosną i są osobno dyskontowane', () => {
    const end = project({ ...c, years: 2, payment: 100, growth: 'inflation' }).end
    expect(end.capital).toBe(12520)
    expect(end.realCapital).toBeCloseTo(
      10000 + Array.from({ length: 12 }, (_, i) => 200 / 1.1 ** ((i + 1) / 12)).reduce((a, b) => a + b),
    )
  })
})
const f: Fire = {
  age: 30,
  initial: 300000,
  income: 8000,
  expenses: 4000,
  auto: true,
  payment: 0,
  target: 5000,
  rate: 8,
  retirementRate: -2,
  inflation: 3,
  swr: 4,
  coastAge: 60,
  duration: 40,
}
describe('FIRE', () => {
  it('wszystkie warianty', () => {
    const r = plan(f, 2025)
    expect(r.goal).toBe(1500000)
    expect(r.variants.Lean.goal).toBe(1125000)
    expect(r.variants.Fat.goal).toBe(2250000)
    expect(r.variants.Coast.goal).toBeCloseTo(r.goal / (1.08 / 1.03) ** 30)
  })
  it('ujemna stopa i wyczerpanie', () => {
    expect(realReturn(-2, 3)).toBeLessThan(0)
    expect(plan(f, 2025).depletion).not.toBeNull()
  })
  it('nieosiągalny cel', () => expect(plan({ ...f, rate: -1, auto: false }, 2025).months).toBeNull())
})
it('brak reinwestycji pozostawia dywidendę w gotówce', () => {
  const r = simulate(
    { ...h, strategy: 'once', reinvest: false },
    { ...d, prices: [d.prices[0], { ...d.prices[1], dividend: 1 }, d.prices[2]] },
  )
  expect(r.value).toBe(210)
})
it('kurs krzyżowy w rzeczywistych dniach zakupu i wyceny', () => {
  const r = simulate({ ...h, currency: 'EUR', strategy: 'once' }, d, {
    USD: [
      { date: h.start, close: 4 },
      { date: h.end, close: 3 },
    ],
    EUR: [{ date: h.start, close: 5 }],
  })
  expect(r.units).toBe(12.5)
  expect(r.value).toBeCloseTo(150)
})
it('częściowy zakres nie dolicza historycznych wpłat sprzed debiutu', () => {
  const r = simulate({ ...h, start: '2023-01-01' }, d)
  expect(r.partial).toBeTruthy()
  expect(r.capital).toBe(250)
})
it('rok bez zysku i wpłaty na początku miesiąca', () => {
  expect(
    project({ ...c, payment: 100, advance: true, annual: true, rate: 12 }).end.interest,
  ).toBeCloseTo(1278)
  expect(project({ ...c, rate: -10 }).end.tax).toBe(0)
})
it('plan osiągnięty od razu i dokładna data celu', () => {
  expect(plan({ ...f, initial: 1500000 }, 2025).months).toBe(0)
  const r = plan({ ...f, initial: 1492000, rate: 3 }, 2025, 10)
  expect(r.months).toBe(2)
  expect(r.year).toBe(2026)
})
