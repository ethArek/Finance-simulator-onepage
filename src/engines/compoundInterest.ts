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
  realNet: number
  realAfterTax: number
  withdrawn: number
  realWithdrawn: number
  relief: number
  netValue: number
}
export function project(p: Compound, offset = 0, shock?: () => number) {
  const rows: Balance[] = []
  const discount = (m: number) => (1 + p.inflation / 100) ** (-m / 12)
  const increase =
    1 + (p.growth === 'inflation' ? p.inflation : p.growth === 'custom' ? p.increase : 0) / 100
  const annualFee = 1 - (1 - (p.ter ?? 0) / 100) ** (1 / 12)
  const goals = [100000, 250000, 500000, 1000000, 5000000]
  const reached = new Map<number, number>()
  let noise = 1
  let value = p.initial,
    capital = value,
    realCapital = value,
    basis = value,
    accrued = 0,
    withdrawn = 0,
    realWithdrawn = 0,
    paid = 0,
    realPaid = 0,
    relief = 0,
    yearPaid = 0,
    shortfall = 0,
    overLimit = false
  const milestones = (m: number) => {
    for (const g of goals) if (value >= g && !reached.has(g)) reached.set(g, m)
  }
  const account = p.account ?? 'standard'
  const limit = p.limit ?? 0
  const tax = (amount: number, cost: number) =>
    account === 'ike' ? 0 : account === 'ikze' ? amount * 0.1 : taxDue(amount - cost, p.tax)
  function contribute(month: number, amount: number) {
    if (account === 'ikze')
      relief += (Math.min(amount, Math.max(0, limit - yearPaid)) * (p.bracket ?? 12)) / 100
    yearPaid += amount
    if (account !== 'standard' && limit > 0 && yearPaid > limit + 0.001) overLimit = true
    capital += amount
    basis += amount
    realCapital += amount * discount(month)
    value += amount
    milestones(month)
  }
  milestones(0)
  for (let month = 0; month <= p.years * 12; month++) {
    if (month) {
      if (month % 12 === 1) {
        yearPaid = 0
        noise = shock?.() ?? 1
      }
      let payment = p.payment * increase ** Math.floor((month - 1) / 12),
        rate = p.rate,
        draw = 0
      for (const e of p.events ?? []) {
        if (month < e.from || month > e.to) continue
        if (e.kind === 'rate') rate = e.rate
        if (e.kind === 'pause') payment = 0
        if (e.kind === 'add') contribute(month - 1, e.amount)
        if (e.kind === 'withdraw') draw += e.amount
      }
      if (p.advance) contribute(month - 1, payment)
      const raw = (rate + offset) / 100
      const monthly = p.annual ? ((1 + raw) * noise - 1) / 12 : (1 + raw / 12) * noise ** (1 / 12) - 1
      accrued += value * monthly
      if (!p.annual || month % 12 === 0) {
        value += accrued
        accrued = 0
      }
      value *= 1 - annualFee
      if (!p.advance) contribute(month, payment)
      milestones(month)
      if (draw) {
        // Settle interest earned on the redeemed fraction of an annual investment.
        const total = value + accrued
        const fraction = total > 0 ? Math.min(1, draw / total) : 0
        const amount = total * fraction
        const t = tax(amount, basis * fraction)
        paid += t
        realPaid += t * discount(month)
        value *= 1 - fraction
        accrued *= 1 - fraction
        basis *= 1 - fraction
        withdrawn += amount
        realWithdrawn += amount * discount(month)
        shortfall += Math.max(0, draw - amount)
      }
    }
    const interest = value + withdrawn - capital,
      exit = tax(value, basis),
      totalTax = exit + paid
    const real = value * discount(month),
      realGain = real + realWithdrawn - realCapital
    rows.push({
      month,
      value,
      capital,
      realCapital,
      interest,
      real,
      realGain,
      tax: totalTax,
      net: interest - totalTax,
      netValue: value - exit,
      realNet: realGain - realPaid - exit * discount(month),
      realAfterTax: (value - exit) * discount(month),
      withdrawn,
      realWithdrawn,
      relief,
    })
  }
  return {
    rows,
    end: rows.at(-1)!,
    million: reached.get(1e6) ?? null,
    milestones: goals.map((goal) => ({ goal, month: reached.get(goal) ?? null })),
    overLimit,
    shortfall,
  }
}
export function solveGoal(p: Compound, key: 'payment' | 'initial' | 'rate') {
  const target = p.goal ?? 1e6
  let lo = key === 'rate' ? -5000 : 0,
    hi = key === 'rate' ? 5000 : 1e12
  function enough(n: number) {
    const r = project({ ...p, [key]: n / 100 })
    return r.shortfall < 0.01 && r.end.realAfterTax >= target
  }
  if (!enough(hi)) return null
  if (enough(lo)) return lo / 100
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (enough(mid)) hi = mid
    else lo = mid
  }
  return hi / 100
}
export function deposit(
  initial: number,
  years: number,
  first: number,
  margin: number,
  inflation: number,
  type: 'EDO' | 'COI' | 'TOS' | 'Lokata',
) {
  const term = { EDO: 10, COI: 4, TOS: 3, Lokata: 1 }[type]
  let balance = initial,
    coupons = 0,
    basis = initial,
    tax = 0
  const rows = []
  for (let year = 1; year <= years; year++) {
    const rate =
      (type === 'EDO' || type === 'COI') && (year - 1) % term !== 0
        ? Math.max(0, inflation) + margin
        : first
    const interest = (balance * rate) / 100
    if (type === 'COI') {
      coupons += interest * 0.81
      tax += interest * 0.19
    } else {
      balance += interest
      if (year % term === 0) {
        const due = taxDue(balance - basis, 19)
        balance -= due
        tax += due
        basis = balance
      }
    }
    const pending = taxDue(balance - basis, 19)
    rows.push({ year, rate, value: balance + coupons - pending, tax: tax + pending, coupons })
  }
  return rows
}
