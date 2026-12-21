import { z } from 'zod'
const date = z.iso
  .date()
  .min(10)
  .refine((v) => v >= '1800-01-01' && v <= '2200-12-31')
const money = z.number().min(0).max(1e10)
const positive = z.number().positive().max(1e16)
const currency = z.enum(['PLN', 'USD', 'EUR'])
const symbol = z
  .string()
  .regex(/^[A-Za-z0-9^][A-Za-z0-9.^=_-]{0,29}$/)
  .refine((s) => !Object.hasOwn(Object.prototype, s))
const name = z.string().trim().min(1).max(120)
const identity = {
  symbol,
  name,
  currency,
  basis: z.enum(['MONTHLY_TOTAL_RETURN', 'QUARTERLY_NAV']).optional(),
}
export const price = z.object({
  date,
  close: positive,
  monthlyReturnPct: z.number().gt(-100).optional(),
  open: positive.optional(),
  high: positive.optional(),
  low: positive.optional(),
  volume: z.number().nonnegative().optional(),
  adjustedClose: positive.optional(),
  dividend: money.optional(),
  split: positive.optional(),
})
export const dataset = z
  .object({ ...identity, source: name, lastUpdated: date, prices: z.array(price).min(1).max(100000) })
  .refine(
    (v) => v.prices.every((p, i, a) => !i || a[i - 1].date < p.date),
    'Daty muszą rosnąć i być unikalne',
  )
  .refine(({ basis, prices }) => {
    if (!basis) return true
    const monthly = basis === 'MONTHLY_TOTAL_RETURN'
    return prices.every((row, i) => {
      if (row.dividend != null || row.split != null || row.adjustedClose != null) return false
      const d = new Date(row.date + 'T00:00:00Z')
      const next = new Date(d)
      next.setUTCDate(d.getUTCDate() + 1)
      if (next.getUTCDate() !== 1 || (!monthly && (d.getUTCMonth() + 1) % 3 !== 0)) return false
      if (i) {
        next.setUTCMonth(next.getUTCMonth() - (monthly ? 1 : 3), 0)
        if (next.toISOString().slice(0, 10) !== prices[i - 1].date) return false
      }
      if (!monthly) return row.monthlyReturnPct == null
      if (!i) return row.close === 100 && row.monthlyReturnPct == null
      return (
        row.monthlyReturnPct != null &&
        Math.abs(row.close / prices[i - 1].close - 1 - row.monthlyReturnPct / 100) < 1e-9
      )
    })
  }, 'Niespójna seria wycen okresowych')
export const asset = z
  .object({
    ...identity,
    type: z.enum(['CRYPTO', 'STOCK', 'ETF', 'INDEX', 'COMMODITY', 'CURRENCY']),
    description: name.optional(),
    archive: z
      .string()
      .regex(/^20\d{2}q[1-4]$/)
      .optional(),
    file: z.string().regex(/^[\w-]+\/[\w.^=-]+\.json$/),
    startDate: date,
    endDate: date,
  })
  .refine((a) => a.startDate <= a.endDate)
export const manifest = z
  .array(asset)
  .refine(
    (a) =>
      new Set(a.map((x) => x.symbol)).size === a.length &&
      new Set(a.map((x) => x.file)).size === a.length,
  )
const rate = z.number().min(-50).max(50)
const inflation = z.number().min(-10).max(30)
const tax = z.union([z.literal(0), z.literal(19)])
export const historical = z
  .object({
    focus: z.int().min(0).max(7).optional(),
    symbols: z
      .array(symbol)
      .min(1)
      .max(4)
      .refine((s) => new Set(s).size === s.length),
    privateSymbols: z.array(symbol).max(4),
    initial: money,
    payment: money,
    frequency: z.enum(['week', 'biweek', 'month', 'quarter']),
    strategy: z.enum(['once', 'dca', 'compare']),
    start: date,
    end: date,
    currency,
    tax,
    fee: z.number().min(0).max(20),
    reinvest: z.boolean(),
  })
  .refine((p) => p.start <= p.end && p.privateSymbols.every((s) => p.symbols.includes(s)))
export const compound = z.object({
  real: z.boolean().optional(),
  initial: money,
  payment: money,
  years: z.int().min(1).max(50),
  rate,
  inflation,
  growth: z.enum(['none', 'inflation', 'custom']),
  increase: rate,
  annual: z.boolean(),
  tax,
  advance: z.boolean(),
  spread: z.number().min(0).max(20),
})
export const fire = z.object({
  age: z.int().min(1).max(100),
  initial: money,
  income: money,
  expenses: money,
  target: money.min(1),
  payment: money,
  auto: z.boolean(),
  rate,
  retirementRate: rate,
  inflation,
  swr: z.number().min(2.5).max(6),
  coastAge: z.int().min(1).max(100),
  duration: z.int().min(30).max(50),
})
export const simulation = z.discriminatedUnion('type', [
  z.object({ type: z.literal('HISTORICAL'), params: historical }),
  z.object({ type: z.literal('COMPOUND'), params: compound }),
  z.object({ type: z.literal('FIRE'), params: fire }),
])
export const saved = simulation.and(
  z.object({
    id: z.uuid(),
    name,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    schemaVersion: z.literal(1),
    summary: z.object({
      value: z.number(),
      capital: z.number().nonnegative(),
      currency,
      label: name,
      detail: name,
    }),
  }),
)
