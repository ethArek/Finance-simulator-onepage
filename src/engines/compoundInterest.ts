import type { Compound } from '../types'
import { taxDue } from './portfolioMetrics'
export type Balance = {
  month: number
  value: number
  real: number
  capital: number
  realCapital: number
  interest: number
  tax: number
  net: number
  realGain: number
}
export function project(
  p: Compound,
  offset = 0,
): { rows: Balance[]; million: number | null; end: Balance } {
  const rows: Balance[] = []
  const monthly = (p.rate + offset) / 1200,
    discount = (m: number) => (1 + p.inflation / 100) ** (-m / 12)
  const increase =
    1 + (p.growth === 'inflation' ? p.inflation : p.growth === 'custom' ? p.increase : 0) / 100
  let value = p.initial,
    capital = value,
    realCapital = value,
    accrued = 0
  let million: number | null = value >= 1e6 ? 0 : null
  function contribute(month: number, amount: number) {
    capital += amount
    realCapital += amount * discount(month)
    value += amount
  }
  for (let month = 0; month <= 12 * p.years; month++) {
    if (month) {
      const payment = p.payment * increase ** Math.floor((month - 1) / 12)
      if (p.advance) contribute(month - 1, payment)
      accrued += value * monthly
      if (!p.annual || month % 12 === 0) {
        value += accrued
        accrued = 0
      }
      if (!p.advance) contribute(month, payment)
    }
    const interest = value - capital,
      tax = taxDue(interest, p.tax)
    const real = value * discount(month)
    rows.push({
      month,
      value,
      capital,
      realCapital,
      interest,
      tax,
      net: interest - tax,
      real,
      realGain: real - realCapital,
    })
    if (million === null && value >= 1e6) million = month
  }
  return { rows, million, end: rows.at(-1)! }
}
