import { endOfMonth, endOfQuarter, formatISO, parseISO, subMonths, subQuarters } from 'date-fns'
import type { Asset, Dataset } from '../../types'

type Instrument = Asset | Dataset
export const comparison = ['IVV', 'QQQ', 'ACWI', 'GLD']
export function findInstrument(a: Instrument, query: string) {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replaceAll('ł', 'l')
      .normalize('NFD')
      .replace(/[^a-z0-9]/g, '')
  const description = 'description' in a ? a.description : ''
  return norm([a.symbol, a.name, description, 'type' in a ? a.type : ''].join(' ')).includes(norm(query))
}
export function rangeFor(items: Instrument[]) {
  if (!items.length) return
  const start = items
    .map((a) => ('prices' in a ? a.prices[0].date : a.startDate))
    .sort()
    .at(-1)!
  const end = items.map((a) => ('prices' in a ? a.prices.at(-1)!.date : a.endDate)).sort()[0]
  if (!items.some((a) => a.basis)) return start <= end ? { start, end } : undefined
  const quarterly = items.some((a) => a.basis === 'QUARTERLY_NAV')
  const finish = quarterly ? endOfQuarter : endOfMonth
  const last = parseISO(end)
  const iso = (d: Date) => formatISO(d, { representation: 'date' })
  const from = iso(finish(parseISO(start)))
  const to =
    iso(finish(last)) === end ? end : iso(finish(quarterly ? subQuarters(last, 1) : subMonths(last, 1)))
  if (from < to) return { start: from, end: to }
}
export function frequencyLabel(item?: Instrument) {
  return item?.basis === 'MONTHLY_TOTAL_RETURN'
    ? 'miesięcznie'
    : item?.basis === 'QUARTERLY_NAV'
      ? 'kwartalnie'
      : ''
}
