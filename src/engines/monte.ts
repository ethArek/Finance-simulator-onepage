import type { Compound, Fire } from '../types'
import { project } from './compoundInterest'
import { plan, horizon, need } from './fire'
export type Trial = { model: 'capital'; params: Compound } | { model: 'fire'; params: Fire }
export function monte(model: Trial, volatility: number, count = 10000, seed = 806) {
  function uniform() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const sigma = volatility / 100
  const shock = () =>
    Math.exp(
      sigma * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform()) - sigma ** 2 / 2,
    )
  const samples: number[][] = []
  let hits = 0,
    failures = 0,
    target = 0
  function record(year: number, v: number) {
    ;(samples[year] ??= []).push(v)
  }
  if (model.model === 'capital') {
    const p = model.params
    target = p.goal ?? 1e6
    for (let i = 0; i < count; i++) {
      const r = project(p, 0, shock)
      if (r.end.realAfterTax >= target && r.shortfall < 0.01) hits++
      for (const row of r.rows) if (row.month % 12 === 0) record(row.month / 12, row.realAfterTax)
    }
  } else {
    const p = model.params,
      r = plan(p, 2026)
    if (r.months === null) throw Error('Najpierw wybierz osiągalny cel FIRE.')
    target = r.goal
    const stop = r.months,
      months = stop + horizon(p, stop)
    const expenses = Array.from({ length: months }, (_, i) => need(p, i))
    for (let i = 0; i < count; i++) {
      let balance = p.initial,
        rate = 1,
        failed = false
      record(0, balance)
      for (let m = 0; m < months; m++) {
        if (m === stop && balance >= target) hits++
        if ((m < stop ? m : m - stop) % 12 === 0)
          rate =
            (((1 + (m < stop ? p.rate : p.retirementRate) / 100) * shock()) / (1 + p.inflation / 100)) **
            (1 / 12)
        balance = balance * rate + (m < stop ? r.payment : -expenses[m])
        if (balance < -0.005) failed = true
        if (failed) balance = 0
        if (m % 12 === 11 || m === months - 1) record(Math.floor(m / 12) + 1, balance)
      }
      if (failed) failures++
    }
  }
  return {
    target,
    prob: hits / count,
    risk: failures / count,
    rows: samples.map((values, i) => {
      values.sort((a, b) => a - b)
      const q = (p: number) => values[Math.floor((values.length - 1) * p)]
      return { x: 'Rok ' + i, low: q(0.1), median: q(0.5), high: q(0.9) }
    }),
  }
}
