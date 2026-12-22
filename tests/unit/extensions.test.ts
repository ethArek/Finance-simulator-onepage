import { it, expect } from 'vitest'
import { defaults } from '../../src/stores'
import { plan, targetAt, required } from '../../src/engines/fire'
import { project, solveGoal, deposit } from '../../src/engines/compoundInterest'
import { portfolio } from '../../src/engines/portfolio'
import { simulate } from '../../src/engines/historical'
import { monte } from '../../src/engines/monte'
import { priceFactor } from '../../src/engines/inflation'
import { parseCSV, csvData } from '../../src/services/csv'
import type { Dataset } from '../../src/types'
const f = defaults.FIRE
const p = { ...defaults.COMPOUND, years: 1, rate: 0, payment: 0, inflation: 0 }
const h = {
  ...defaults.HISTORICAL,
  start: '2023-12-31',
  end: '2024-02-29',
  symbols: ['A', 'B'],
  initial: 1000,
  weights: [70, 30],
}
const a: Dataset = {
  symbol: 'A',
  currency: 'PLN',
  name: 'A',
  source: 'test',
  lastUpdated: h.end,
  prices: [
    { date: h.start, close: 10 },
    { date: '2024-01-31', close: 20 },
    { date: h.end, close: 10 },
  ],
}
const b = { ...a, symbol: 'B', prices: a.prices.map((r) => ({ ...r, close: 10 })) }
it('termin Coast skraca czas na wzrost', () => {
  const r = plan(f, 2026).variants.Coast
  expect(r.goal).toBeCloseTo(361822, 0)
  expect(r.months).toBe(59)
})
it('obniżka wydatków nie usuwa deficytu', () => {
  const r = plan({ ...f, income: 4000, initial: 500000 }, 2026)
  expect(r.months).toBe(279)
  expect(r.sensitivity[2].delta).toBe(0)
})
it('ZUS i spłata kredytu zmieniają przyszłe wypłaty', () => {
  const settings = {
    ...f,
    pension: 2000,
    pensionAge: 32,
    lowerBy: 1000,
    lowerAge: 31,
    retirementRate: 3,
  }
  expect(targetAt(settings, 0)).toBeCloseTo(600000 + 5000 * 12 + 4000 * 12)
  expect(required({ ...f, rate: 3, retirementAge: 40 })).toBeCloseTo(1400000 / 120)
})
it('wyczerpanie w wybranym wieku i ochrona kapitału', () => {
  expect(targetAt({ ...f, retirementRate: 3, spendMode: 'use', life: 50 }, 0)).toBe(5000 * 240)
  expect(targetAt({ ...f, retirementRate: 3, spendMode: 'keep' }, 0)).toBe(Infinity)
})
it('milion już po wpłacie z góry', () =>
  expect(project({ ...p, initial: 990000, payment: 10000, advance: true, rate: -15 }).million).toBe(0))
it('zysk realny brutto i strata netto', () => {
  const r = project({ ...p, rate: 10, annual: true, inflation: 9 }).end
  expect(r.realGain).toBeCloseTo(91.74)
  expect(r.realNet).toBeCloseTo(-82.57)
})
it('limit IKZE ogranicza ulgę', () => {
  const r = project({ ...p, payment: 100, account: 'ikze', limit: 1000, bracket: 32 })
  expect(r.end.relief).toBe(320)
  expect(r.end.tax).toBeCloseTo(1120)
  expect(r.overLimit).toBeTruthy()
  expect(project({ ...p, rate: 10, account: 'ike' }).end.tax).toBe(0)
})
it('kalendarium zmian i wypłat', () => {
  const event = { from: 1, to: 2, amount: 200, rate: 0 }
  const r = project({
    ...p,
    payment: 100,
    events: [
      { ...event, kind: 'pause' },
      { ...event, kind: 'withdraw' },
    ],
  }).end
  expect(r.value).toBeCloseTo(10600)
  expect(r.net).toBeCloseTo(0)
  expect(project({ ...p, ter: 1 }).end.value).toBeCloseTo(9900)
})
it('odwrócenie celu i ryczałtu', () => {
  expect(solveGoal({ ...p, goal: 22000 }, 'payment')).toBe(1000)
  expect(solveGoal({ ...p, goal: 9000, account: 'ikze' }, 'initial')).toBe(10000)
})
it('kupony COI, kapitalizacja EDO', () => {
  expect(deposit(100, 2, 5, 1, 3, 'COI')[1].value).toBeCloseTo(107.29)
  expect(deposit(100, 2, 5, 1, 3, 'EDO')[1].value).toBeCloseTo(107.452)
})
it('Monte Carlo o zerowej zmienności odpowiada symulacji bazowej', () => {
  const model = { model: 'capital' as const, params: defaults.COMPOUND }
  expect(monte(model, 0, 10).rows.at(-1)?.median).toBeCloseTo(project(model.params).end.realAfterTax)
  expect(monte({ model: 'fire', params: f }, 0, 10).prob).toBe(1)
  expect(monte(model, 15, 12)).toEqual(monte(model, 15, 12))
})
it('wagi dzielą jeden budżet i zmieniają się z wyceną', () => {
  const r = portfolio(h, [a, b], {}).combined
  expect(r.days[1].value).toBeCloseTo(1700)
  expect(r.allocation?.[0].value).toBeCloseTo(700)
  expect(r.years.map((y) => y.year)).toEqual(['2024'])
  expect(() => portfolio({ ...h, weights: [30, 30] }, [a, b], {})).toThrow()
})
it('rebalance, prowizja i wspólny punkt odniesienia', () => {
  const r = portfolio({ ...h, rebalance: 'year', fee: 1 }, [a, b], {}, false, b)
  expect(r.combined.rebalanceFees).toBeCloseTo(2.079)
  expect(r.combined.value).toBeCloseTo((1683 - 2.079) * 0.65)
  expect(r.reference?.value).toBeCloseTo(990)
})
it('DCA w portfelu jest zgodne z sumą pozycji bez przywracania wag', () => {
  const params = { ...h, strategy: 'dca' as const, fee: 0.5 }
  expect(portfolio(params, [a, b], {}).combined.value).toBeCloseTo(
    0.7 * simulate(params, a).value + 0.3 * simulate(params, b).value,
  )
})
it('kurs sprzed tygodnia, brak ceny skorygowanej i oczekujące środki', () => {
  const r = simulate(
    { ...h, strategy: 'dca' },
    { ...a, currency: 'USD', prices: [{ ...a.prices[0], adjustedClose: 9 }, a.prices[1]] },
    { USD: [{ date: h.start, close: 4 }] },
  )
  expect(r.fxDate).toBe(h.start)
  expect(r.stale && r.partial && r.missingAdjusted).toBeTruthy()
  expect(r.pending).toBe(500)
})
it('CSV z przecinkiem dziesiętnym, datą DMR i walutą', () => {
  const file = parseCSV('Data;Waluta;Cena\n31.12.2024;EUR;"2,5"\n30.12.2024;EUR;1')
  expect(csvData(file, file.mapping, 'ABC', 'EUR', 'PL').prices[1]).toEqual({
    date: '2024-12-31',
    close: 2.5,
  })
  expect(() => csvData(file, file.mapping, 'ABC', 'PLN', 'PL')).toThrow()
})
it('CPI uwzględnia rok przestępny i nie ekstrapoluje', () => {
  expect(priceFactor({ '2024': 10 }, '2023-12-31', '2024-12-31')).toBeCloseTo(1.1)
  expect(priceFactor({ '2024': 10 }, '2023-12-31', '2025-01-01')).toBeNull()
})
it('portfel z dywidendami w gotówce i nowymi wpłatami', () => {
  const asset = { ...a, prices: a.prices.map((r, i) => ({ ...r, dividend: i === 1 ? 2 : 0 })) }
  const params = { ...h, strategy: 'dca' as const, reinvest: false }
  const r = portfolio(params, [asset, b], {}).combined
  expect(r.value).toBeCloseTo(0.7 * simulate(params, asset).value + 0.3 * simulate(params, b).value)
})
