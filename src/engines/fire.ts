import type { Fire } from '../types'
export const realReturn = (nominal: number, inflation: number) =>
  (1 + nominal / 100) / (1 + inflation / 100) - 1
type Stage = { month: number; building?: number; spending?: number }
type Target = {
  goal: number
  months: number | null
  age: number | null
  year: number | null
  gap: number
  progress: number
}
export function need(p: Fire, m: number, expenses = p.target, work = p.work ?? 0) {
  const age = p.age + m / 12
  return Math.max(
    0,
    expenses -
      (age >= (p.lowerAge ?? 60) ? (p.lowerBy ?? 0) : 0) -
      (p.rent ?? 0) -
      (p.business ?? 0) -
      (p.other ?? 0) -
      (age >= (p.pensionAge ?? 65) ? (p.pension ?? 0) : 0) -
      (age < (p.stopWork ?? 65) ? work : 0),
  )
}
export function horizon(p: Fire, start: number) {
  return p.spendMode === 'use' ? Math.max(0, 12 * ((p.life ?? 100) - p.age) - start) : p.duration * 12
}
// Value future spending at the retirement date. The last phase under SWR is funded in perpetuity by the SWR rule.
export function targetAt(p: Fire, start: number, budget = p.target, work = p.work ?? 0) {
  const factor = (1 + realReturn(p.retirementRate, p.inflation)) ** (1 / 12)
  const swr = !p.spendMode || p.spendMode === 'swr'
  const count = swr
    ? Math.max(
        0,
        12 *
          (Math.max(
            p.lowerBy ? (p.lowerAge ?? 60) : 0,
            p.pension ? (p.pensionAge ?? 65) : 0,
            work ? (p.stopWork ?? 65) : 0,
          ) -
            p.age) -
          start,
      )
    : horizon(p, start)
  let balance = swr ? (need(p, start + count, budget, work) * 1200) / p.swr : 0
  // Discount constant monthly spending in segments between income and expense changes.
  const boundaries = [
    0,
    count,
    ...[p.lowerAge ?? 60, p.pensionAge ?? 65, p.stopWork ?? 65]
      .map((age) => 12 * (age - p.age) - start)
      .filter((m) => m > 0 && m < count),
  ].sort((a, b) => a - b)
  for (let i = boundaries.length - 1; i > 0; i--) {
    const from = boundaries[i - 1],
      length = boundaries[i] - from
    const discount = factor ** -length
    balance =
      balance * discount +
      need(p, start + from, budget, work) * (factor === 1 ? length : (1 - discount) / (factor - 1))
  }
  if (p.spendMode === 'keep' && balance > 0)
    return factor <= 1 ? Infinity : balance / (1 - factor ** -count)
  return balance
}
export function required(p: Fire) {
  const months = Math.max(0, ((p.retirementAge ?? Math.max(45, p.age)) - p.age) * 12)
  if (p.spendMode === 'use' && horizon(p, months) <= 0) return Infinity
  const goal = targetAt(p, months)
  const factor = (1 + realReturn(p.rate, p.inflation)) ** (1 / 12)
  const gap = goal - p.initial * factor ** months
  return gap <= 0
    ? 0
    : months === 0
      ? Infinity
      : gap / (factor === 1 ? months : (factor ** months - 1) / (factor - 1))
}
export function plan(p: Fire, startYear: number, startMonth = 0) {
  const surplus = p.income - p.expenses,
    payment = p.auto ? Math.max(0, surplus) : p.payment
  const annual = 1 + realReturn(p.rate, p.inflation)
  const retire = (1 + realReturn(p.retirementRate, p.inflation)) ** (1 / 12)
  const coastEnd = Math.max(0, (p.coastAge - p.age) * 12)
  function reach(
    budget = p.target,
    pay = payment,
    growth = annual,
    points?: Stage[],
    coast = false,
    work = p.work ?? 0,
    settings = p,
  ): Target {
    let balance = p.initial
    const factor = growth ** (1 / 12)
    const deadline = Math.min(
      coast ? coastEnd : 12 * (120 - p.age),
      p.spendMode === 'use' ? 12 * ((p.life ?? 100) - p.age) - 1 : Infinity,
    )
    const coastTarget =
      p.spendMode === 'use' && horizon(p, coastEnd) <= 0
        ? Infinity
        : targetAt(settings, coastEnd, budget, work)
    const threshold = (m: number) =>
      coast ? coastTarget / factor ** (coastEnd - m) : targetAt(settings, m, budget, work)
    let months: number | null = null
    for (let m = 0; m <= deadline; m++) {
      const achieved = balance >= threshold(m)
      if (m % 12 === 0 || achieved) points?.push({ month: m, building: balance })
      if (achieved) {
        months = m
        break
      }
      balance = balance * factor + pay
    }
    const goal = threshold(coast ? 0 : (months ?? 0))
    return {
      goal,
      months,
      age: months === null ? null : p.age + months / 12,
      year: months === null ? null : startYear + Math.floor((months + startMonth) / 12),
      gap: Math.max(0, goal - p.initial),
      progress: goal ? p.initial / goal : 1,
    }
  }
  const points: Stage[] = []
  const base = reach(p.target, payment, annual, points)
  const variants = {
    Lean: reach(p.target * 0.75),
    Standard: base,
    Chubby: reach(p.target * 1.25),
    Fat: reach(p.target * 1.5),
    Barista: reach(p.target, payment, annual, undefined, false, p.work || 2000),
    Coast: reach(p.target, payment, annual, undefined, true),
  }
  const balanceAtFire = points.at(-1)?.building ?? p.initial
  function stress(kind: string) {
    const start = base.months
    if (start === null) return null
    let balance = balanceAtFire
    const duration = kind === 'age' ? Math.max(0, (100 - p.age) * 12 - start) : horizon(p, start)
    const highInflation = (1 + realReturn(p.retirementRate, 10)) ** (1 / 12)
    for (let i = 0; i < duration; i++) {
      if ((kind === 'early' && i === 0) || (kind === 'late' && i === Math.max(0, duration - 12)))
        balance *= 0.6
      const factor =
        kind === 'inflation' && i < 60
          ? highInflation
          : kind === 'flat' && i < 60
            ? (1 + p.inflation / 100) ** (-1 / 12)
            : retire
      balance = balance * factor - need(p, start + i, kind === 'cost' ? p.target * 1.3 : p.target)
      if (kind === 'base' && (i % 12 === 11 || balance <= 0 || i === duration - 1))
        points.push({ month: start + i + 1, spending: Math.max(0, balance) })
      if (balance < -0.005 || (balance <= 0 && i < duration - 1 && need(p, start + i + 1) > 0))
        return { balance: 0, depletion: p.age + (start + i + 1) / 12 }
      balance = Math.max(0, balance)
    }
    return { balance, depletion: null }
  }
  if (base.months !== null) points.at(-1)!.spending = balanceAtFire
  const shocks = [
    ['base', 'Bazowy'],
    ['early', 'Spadek 40% na starcie'],
    ['late', 'Spadek 40% w ostatnim roku'],
    ['inflation', 'Inflacja 10% przez 5 lat'],
    ['flat', 'Zwrot 0% przez 5 lat'],
    ['cost', 'Wydatki +30%'],
    ['age', 'Wypłaty do 100 lat'],
  ].map(([key, label]) => ({ label, result: stress(key) }))
  function change(label: string, result: Target) {
    return {
      label,
      delta: base.months === null || result.months === null ? null : result.months - base.months,
    }
  }
  const sensitivity = [
    change('Wpłata +500 zł', reach(p.target, payment + 500)),
    change('Wpłata +1 000 zł', reach(p.target, payment + 1000)),
    change(
      'Wydatki −10%',
      reach(
        p.target,
        p.auto
          ? Math.max(0, p.income - 0.9 * p.expenses)
          : payment + Math.max(0, Math.min(p.expenses * 0.1, surplus + p.expenses * 0.1)),
      ),
    ),
    change('Zwrot +1 p.p.', reach(p.target, payment, 1 + realReturn(p.rate + 1, p.inflation))),
    change(
      'SWR 3,5%',
      reach(p.target, payment, annual, undefined, false, p.work ?? 0, { ...p, swr: 3.5 }),
    ),
  ]
  return {
    ...base,
    variants,
    points,
    depletion: shocks[0].result?.depletion ?? null,
    shocks,
    savings: p.income ? surplus / p.income : null,
    passive: (p.initial * p.swr) / 1200,
    payment,
    surplus,
    sensitivity,
    balanceAtFire,
  }
}
export type Plan = ReturnType<typeof plan>
