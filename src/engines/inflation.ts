export function priceFactor(rates: Record<string, number>, start: string, end: string): number | null {
  let factor = 1
  let date = Date.parse(start)
  const until = Date.parse(end)
  while (date < until) {
    const y = new Date(date + 86400000).getUTCFullYear()
    if (rates[y] == null) return null
    const last = Date.UTC(y, 11, 31)
    const next = Math.min(until, last)
    factor *= (1 + rates[y] / 100) ** ((next - date) / (last - Date.UTC(y - 1, 11, 31)))
    date = next
  }
  return factor
}
