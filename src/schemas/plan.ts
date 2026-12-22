import { z } from 'zod'
export const groups = {
  funds: 'ETF-y i fundusze',
  stocks: 'Akcje',
  bonds: 'Obligacje',
  cash: 'Gotówka i lokaty',
  retirement: 'IKE, IKZE i PPK',
  crypto: 'Kryptowaluty',
  metal: 'Metale',
  property: 'Nieruchomości',
  other: 'Pozostałe',
  debt: 'Zobowiązania',
}
const amount = z.number().min(0).max(1e10)
const month = z.string().regex(/^(19\d{2}|20\d{2}|21\d{2})-(0[1-9]|1[0-2])$/)
const label = z.string().trim().min(1).max(70)
const position = z
  .object({
    name: label,
    group: z.enum(Object.keys(groups) as [keyof typeof groups, ...(keyof typeof groups)[]]),
    value: amount,
    fire: z.boolean(),
  })
  .refine((a) => a.group !== 'debt' || !a.fire)
export const snapshot = z
  .object({
    month,
    positions: z.array(position).min(1).max(100),
    income: amount,
    expenses: amount,
    deposit: amount,
    withdrawal: amount,
    note: z.string().trim().max(250),
  })
  .refine((s) => s.positions.reduce((sum, a) => sum + a.value, 0) <= 1e10)
export const settings = z.object({
  payment: amount,
  rate: z.number().min(-50).max(50),
  inflation: z.number().min(-10).max(30),
  target: amount.min(1),
  swr: z.number().min(2.5).max(6),
  age: z.int().min(1).max(100),
  years: z.int().min(1).max(50),
})
export const goal = z.object({
  id: z.uuid(),
  name: label,
  amount: amount.min(1),
  by: month,
  kind: z.enum(['net', 'cash', 'capital']),
})
export const journal = z
  .object({
    schemaVersion: z.literal(1),
    type: z.literal('FINORA_PLAN'),
    settings,
    entries: z.array(snapshot).min(1).max(1200),
    goals: z.array(goal).max(30),
  })
  .refine(
    (p) =>
      new Set(p.entries.map((s) => s.month)).size === p.entries.length &&
      new Set(p.goals.map((g) => g.id)).size === p.goals.length,
  )
  .transform((p) => ({ ...p, entries: p.entries.toSorted((a, b) => a.month.localeCompare(b.month)) }))
export type Position = z.infer<typeof position>
export type Snapshot = z.infer<typeof snapshot>
export type Assumptions = z.infer<typeof settings>
export type Goal = z.infer<typeof goal>
export type Journal = z.infer<typeof journal>
