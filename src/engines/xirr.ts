export type Flow = { date: string; amount: number }
export function xirr(flows: Flow[]): number | null {
  if (flows.length < 2 || flows.at(-1)!.date === flows[0].date) return null
  const t0 = Date.parse(flows[0].date)
  const terms = flows.map((f) => ({ ...f, t: (Date.parse(f.date) - t0) / 31536000000 }))
  // Solve in log space. Grow contributions to the liquidation date.
  const end = terms.at(-1)!.t
  const balance = (r: number) => terms.reduce((s, f) => s + f.amount * Math.exp(r * (end - f.t)), 0)
  let lo = -36,
    hi = 300
  if (!(balance(lo) >= 0 && balance(hi) <= 0)) return null
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (balance(mid) > 0) lo = mid
    else hi = mid
  }
  return Math.expm1((lo + hi) / 2)
}
