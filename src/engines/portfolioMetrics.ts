export function cagr(factor: number, start: string, end: string): number | null {
  const days = (Date.parse(end) - Date.parse(start)) / 86400000
  const growth = days > 0 ? factor ** (365 / days) - 1 : NaN
  return Number.isFinite(growth) ? growth : null
}
export function drawdown(index: number, peak: number): number {
  return index / peak - 1
}
export function taxDue(gain: number, tax: number): number {
  return (Math.max(0, gain) * tax) / 100
}
