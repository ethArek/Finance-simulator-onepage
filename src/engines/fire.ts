import type { Fire } from '../types'
export const realReturn = (nominal: number, inflation: number): number =>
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
export type Plan = Target & {
  variants: Record<'Lean' | 'Standard' | 'Fat' | 'Coast', Target>
  points: Stage[]
  depletion: number | null
  savings: number | null
  passive: number
  payment: number
  surplus: number
  sensitivity: { label: string; delta: number | null }[]
}
export function plan(p: Fire, startYear: number, startMonth = 0): Plan {
  const surplus = p.income - p.expenses,
    payment = p.auto ? Math.max(0, surplus) : p.payment
  const goal = (p.target * 1200) / p.swr,
    annual = 1 + realReturn(p.rate, p.inflation)
  const retire = (1 + realReturn(p.retirementRate, p.inflation)) ** (1 / 12)
  function reach(target: number, pay = payment, growth = annual, points?: Stage[]): Target {
    let balance = p.initial
    const factor = growth ** (1 / 12)
    let months: number | null = null
    for (let m = 0; m <= (120 - p.age) * 12; m++) {
      if (m % 12 === 0 || balance >= target) points?.push({ month: m, building: balance })
      if (balance >= target) {
        months = m
        break
      }
      balance = balance * factor + pay
    }
    return {
      goal: target,
      months,
      age: months === null ? null : p.age + months / 12,
      year: months === null ? null : startYear + Math.floor((months + startMonth) / 12),
      gap: Math.max(0, target - p.initial),
      progress: p.initial / target,
    }
  }
  const points: Stage[] = []
  const base = reach(goal, payment, annual, points)
  const variants = {
    Lean: reach(goal * 0.75),
    Standard: base,
    Fat: reach(goal * 1.5),
    Coast: reach(goal / annual ** Math.max(0, p.coastAge - p.age)),
  }
  let depletion: number | null = null
  if (base.months !== null) {
    const last = points.at(-1)!
    let balance = last.building!
    last.spending = balance
    for (let m = 1; m <= 12 * p.duration; m++) {
      balance = Math.max(0, balance * retire - p.target)
      if (m % 12 === 0 || !balance) points.push({ month: m + base.months, spending: balance })
      if (!balance) {
        depletion = p.age + (m + base.months) / 12
        break
      }
    }
  }
  function change(label: string, result: Target) {
    return {
      label,
      delta: base.months === null || result.months === null ? null : result.months - base.months,
    }
  }
  const sensitivity = [
    change('Wpłata +500 zł', reach(goal, payment + 500)),
    change('Wpłata +1 000 zł', reach(goal, payment + 1000)),
    change('Wydatki −10%', reach(goal, payment + p.expenses * 0.1)),
    change('Zwrot +1 p.p.', reach(goal, payment, 1 + realReturn(p.rate + 1, p.inflation))),
    change('SWR 3,5%', reach((p.target * 1200) / 3.5)),
  ]
  return {
    ...base,
    variants,
    points,
    depletion,
    savings: p.income ? surplus / p.income : null,
    passive: (p.initial * p.swr) / 1200,
    payment,
    surplus,
    sensitivity,
  }
}
