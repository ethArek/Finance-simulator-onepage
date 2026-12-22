import { addMonths, differenceInCalendarMonths, format, parseISO } from 'date-fns'
import type { Journal, Snapshot, Assumptions } from '../schemas/plan'
import { realReturn } from './fire'

const date = (month: string) => parseISO(month + '-01')
export const shift = (month: string, offset: number) => format(addMonths(date(month), offset), 'yyyy-MM')
export const elapsed = (start: string, end: string) => differenceInCalendarMonths(date(end), date(start))
export function totals(s: Snapshot) {
  let assets = 0,
    debt = 0,
    capital = 0,
    cash = 0
  for (const a of s.positions) {
    if (a.group === 'debt') debt += a.value
    else {
      assets += a.value
      if (a.fire) capital += a.value
      if (a.group === 'cash') cash += a.value
    }
  }
  const surplus = s.income - s.expenses
  return {
    assets,
    debt,
    net: assets - debt,
    capital,
    cash,
    surplus,
    savings: s.income ? surplus / s.income : null,
    flow: s.deposit - s.withdrawal,
  }
}
// Amounts in assumptions are expressed in the purchasing power of the first observation.
export function forecast(initial: number, months: number, settings: Assumptions) {
  const r = realReturn(settings.rate, settings.inflation)
  const log = Math.log1p(r) / 12
  const growth = Math.exp(log * months)
  const annuity = log === 0 ? months : Math.expm1(log * months) / Math.expm1(log)
  return { value: initial * growth + settings.payment * annuity, growth, annuity }
}
export function eta(initial: number, settings: Assumptions) {
  const target = (settings.target * 1200) / settings.swr
  if (initial >= target) return 0
  // With constant real payments and return, the balance is monotonic.
  let left = 0,
    right = 1200
  if (forecast(initial, right, settings).value < target) return null
  while (right - left > 1) {
    const mid = Math.floor((left + right) / 2)
    if (forecast(initial, mid, settings).value >= target) right = mid
    else left = mid
  }
  return right
}
export function overview(data: Journal) {
  const { entries, settings: s } = data
  const first = entries[0],
    start = totals(first)
  const inflation = (m: number) => (1 + s.inflation / 100) ** (m / 12)
  const target = (s.target * 1200) / s.swr
  const history = entries.map((entry, i) => {
    const values = totals(entry)
    const offset = elapsed(first.month, entry.month),
      scale = inflation(offset)
    const actual = values.capital / scale
    const expected = forecast(start.capital, offset, s).value * scale
    const previous = i ? entries[i - 1] : null
    const months = eta(actual, s)
    const consecutive = previous && elapsed(previous.month, entry.month) === 1
    return {
      ...values,
      offset,
      scale,
      expected,
      month: entry.month,
      months,
      progress: actual / target,
      delta: values.capital - expected,
      netChange: previous ? values.net - totals(previous).net : null,
      performance: consecutive ? values.capital - totals(previous).capital - values.flow : null,
    }
  })
  const current = history.at(-1)!,
    previous = history.at(-2)
  const baseline = history[0].months
  const remaining = s.years * 12 - current.offset
  const horizon = forecast(current.capital / current.scale, Math.max(remaining, 0), s)
  const needs = Math.max(0, target - (current.capital / current.scale) * horizon.growth)
  const required = needs === 0 ? 0 : remaining <= 0 ? null : (needs / horizon.annuity) * current.scale
  const reached = current.progress >= 1 ? history.find((r) => r.progress >= 1) : undefined
  const targetOffset =
    current.months === null ? null : (reached?.offset ?? current.offset + current.months)
  const timing = targetOffset === null || baseline === null ? null : targetOffset - baseline
  const nextPayment = s.payment * inflation(current.offset + 1)
  const goal = target * current.scale
  const projection = []
  const end = Math.min(1200, Math.max(12, remaining, current.months ?? 0))
  for (let i = 0; i <= end; i++) {
    if (i % 12 !== 0 && i !== end && i !== current.months && i !== remaining) continue
    projection.push({
      x: shift(current.month, i) + '-01',
      value: forecast(current.capital, i, { ...s, payment: s.payment * current.scale }).value,
      goal,
    })
  }
  const goals = data.goals.map((g) => {
    const balance = current[g.kind]
    const left = elapsed(current.month, g.by)
    const gap = Math.max(0, g.amount - balance)
    return { ...g, balance, gap, left, monthly: gap === 0 ? 0 : left > 0 ? gap / left : null }
  })
  let pace = null
  if (history.length > 1) {
    const recent = [current]
    for (let i = history.length - 2; i > 0 && recent.length < 3; i--) {
      if (history[i + 1].offset - history[i].offset !== 1) break
      recent.push(history[i])
    }
    const average =
      recent.reduce((sum, r) => sum + (r.flow * current.scale) / r.scale, 0) / recent.length
    const months = eta(current.capital / current.scale, {
      ...s,
      payment: Math.max(0, average) / current.scale,
    })
    pace = {
      count: recent.length,
      planned: s.payment * current.scale,
      average,
      date: months === null ? null : shift(current.month, months),
    }
  }
  const last = entries.at(-1)!
  return {
    history,
    pace,
    targetAge: targetOffset === null ? null : s.age + targetOffset / 12,
    projection,
    current,
    previous,
    goals,
    goal,
    required,
    timing,
    remaining,
    nextPayment,
    deadline: shift(first.month, s.years * 12),
    passive: (current.capital * s.swr) / 1200,
    age: s.age + current.offset / 12,
    eta: targetOffset === null ? null : shift(first.month, targetOffset),
    reserve: last.expenses ? current.cash / last.expenses : null,
  }
}
