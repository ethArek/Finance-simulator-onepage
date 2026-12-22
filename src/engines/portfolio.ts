import { quoteFx } from './currency'
import { simulate } from './historical'
import type { Rates } from './currency'
import type { Dataset, Historical } from '../types'
export function equal(n: number) {
  const base = Math.floor(100 / n)
  return Array.from({ length: n }, (_, i) => base + Number(i < 100 - base * n))
}
export function portfolio(
  p: Historical,
  assets: Dataset[],
  rates: Rates,
  lump = false,
  benchmark?: Dataset,
) {
  const weights = p.weights ?? equal(assets.length)
  if (weights.length !== assets.length || Math.abs(weights.reduce((a, b) => a + b, 0) - 100) > 0.00001)
    throw Error('Suma wag musi wynosić 100%.')
  // Translate each path before taking the intersection, retaining splits and payouts on nonshared days.
  const sources = benchmark ? [...assets, benchmark] : assets
  const paths = sources.map((a) => simulate({ ...p, initial: 100, strategy: 'once', fee: 0 }, a, rates))
  const values = paths.map((r) => new Map(r.days.map((d) => [d.date, d.value - d.cash])))
  const cash = paths.map((r) => new Map(r.days.map((d) => [d.date, d.cash])))
  const started = sources.every(
    (a) => a.prices[0].date <= p.start && quoteFx(p.start, a.currency, p.currency, rates),
  )
  const dates = [...values[0].keys()].filter((d) => values.every((m) => m.has(d)))
  if (dates.length < 2)
    throw Error('Potrzeba co najmniej dwóch wspólnych wycen. Zmień zakres lub skład portfela.')
  const series: Dataset = {
    ...assets[0],
    basis: undefined,
    currency: p.currency,
    prices: dates.map((date) => ({ date, close: 1 })),
  }
  let prior = '',
    fees = 0
  let amounts = assets.map(() => 0)
  const payouts = assets.map(() => 0)
  const period = (date: string) =>
    date.slice(0, 4) + (p.rebalance === 'quarter' ? Math.ceil(Number(date.slice(5, 7)) / 3) : '')
  const sum = () => amounts.reduce((a, b) => a + b, 0)
  const combined = simulate(
    p,
    series,
    {},
    lump,
    (date, deposit) => {
      if (prior)
        amounts = amounts.map((v, i) => {
          const units = (v - payouts[i]) / values[i].get(prior)!
          payouts[i] += units * (cash[i].get(date)! - cash[i].get(prior)!)
          return units * values[i].get(date)! + payouts[i]
        })
      let fee = 0
      if (prior && p.rebalance && p.rebalance !== 'none' && period(prior) !== period(date)) {
        const total = sum()
        const buys = amounts.reduce((s, v, i) => s + Math.max(0, (total * weights[i]) / 100 - v), 0)
        fee = (buys * p.fee) / 100
        fees += fee
        amounts = weights.map((w) => ((total - fee) * w) / 100)
        payouts.fill(0)
      }
      const before = sum()
      amounts = amounts.map((v, i) => v + (deposit * weights[i]) / 100)
      prior = date
      return { before, fee }
    },
    started,
  )
  combined.allocation = assets.map((a, i) => ({
    symbol: a.symbol,
    weight: weights[i],
    value: amounts[i],
  }))
  combined.rebalanceFees = fees
  const reference = benchmark
    ? simulate(
        p,
        { ...series, prices: dates.map((date) => ({ date, close: values.at(-1)!.get(date)! })) },
        {},
        lump,
        undefined,
        started,
      )
    : undefined
  for (const result of reference ? [combined, reference] : [combined]) {
    const used = result === reference ? [benchmark!] : assets
    result.fxDate = used
      .filter((a) => a.currency !== p.currency)
      .map((a) => quoteFx(dates.at(-1)!, a.currency, p.currency, rates)!.date)
      .sort()[0]
    result.missingAdjusted = paths.some((r) => r.missingAdjusted)
    result.stale = paths.some((r) => r.stale)
    result.partial ||= paths.some((r) => r.partial)
  }
  return { combined, reference }
}
