import type { Currency, Price } from '../types'
export type Rates = Partial<Record<Currency, Price[]>>
export function quoteFx(date: string, from: Currency, to: Currency, rates: Rates) {
  if (from === to) return { date, close: 1 }
  function pln(c: Currency) {
    if (c === 'PLN') return { date, close: 1 }
    const history = rates[c] ?? []
    let lo = 0,
      hi = history.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (history[mid].date <= date) lo = mid + 1
      else hi = mid
    }
    return history[lo - 1]
  }
  const a = pln(from),
    b = pln(to)
  return a && b ? { close: a.close / b.close, date: a.date < b.date ? a.date : b.date } : null
}
export function exchange(date: string, from: Currency, to: Currency, rates: Rates) {
  return quoteFx(date, from, to, rates)?.close ?? null
}
