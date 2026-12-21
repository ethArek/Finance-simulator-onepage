import type { Currency, Price } from '../types'
export type Rates = Partial<Record<Currency, Price[]>>
export function exchange(date: string, from: Currency, to: Currency, rates: Rates): number | null {
  if (from === to) return 1
  function pln(c: Currency) {
    if (c === 'PLN') return 1
    const history = rates[c] ?? []
    let lo = 0,
      hi = history.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (history[mid].date <= date) lo = mid + 1
      else hi = mid
    }
    return history[lo - 1]?.close
  }
  const a = pln(from),
    b = pln(to)
  return a && b ? a / b : null
}
