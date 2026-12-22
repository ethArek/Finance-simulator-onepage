import { addMonths, addWeeks, parseISO, formatISO } from 'date-fns'
import type { Historical, Dataset } from '../types'
import { quoteFx, exchange, type Rates } from './currency'
import { cagr, drawdown, taxDue } from './portfolioMetrics'
import { xirr, type Flow } from './xirr'
export function schedule(p: Historical): Flow[] {
  const start = parseISO(p.start)
  const flows: Flow[] = []
  for (let i = 0; ; i++) {
    const date = formatISO(
      p.frequency === 'month' || p.frequency === 'quarter'
        ? addMonths(start, i * (p.frequency === 'quarter' ? 3 : 1))
        : addWeeks(start, i * (p.frequency === 'week' ? 1 : 2)),
      { representation: 'date' },
    )
    if (date > p.end || (i && p.strategy === 'once')) break
    const amount = i ? p.payment : p.initial
    if (amount > 0) flows.push({ date, amount })
  }
  return flows
}
type Day = { cash: number; date: string; value: number; capital: number; roi: number; drawdown: number }
export type HistoryResult = {
  days: Day[]
  years: { year: string; rate: number }[]
  value: number
  capital: number
  net: number
  gross: number
  tax: number
  fees: number
  roi: number
  cagr: number | null
  xirr: number | null
  maxDrawdown: number
  units: number
  average: number
  adjusted: boolean
  partial: boolean
  pending: number
  stale: boolean
  fxDate?: string
  missingAdjusted: boolean
  trades: { planned: string; date: string; amount: number; fee: number; fx: number; units: number }[]
  allocation?: { symbol: string; weight: number; value: number }[]
  rebalanceFees?: number
}
export function simulate(
  p: Historical,
  data: Dataset,
  rates: Rates = {},
  lump = false,
  basket?: (date: string, deposit: number) => { before: number; fee: number },
  startedBefore?: boolean,
): HistoryResult {
  const sessions = data.prices
    .filter((r) => r.date >= p.start && r.date <= p.end)
    .map((row) => ({ row, fx: quoteFx(row.date, data.currency, p.currency, rates) }))
    .filter((s) => s.fx !== null)
  if (!sessions.length) throw Error('Brak sesji lub kursów walut w tym okresie.')
  const first = sessions[0].row.date,
    last = sessions.at(-1)!.row.date
  // Never collect a backlog of deposits from before the asset existed.
  const available =
    startedBefore === undefined
      ? data.prices[0].date > p.start || exchange(p.start, data.currency, p.currency, rates) === null
      : !startedBefore
  const planned = schedule(p)
  const pending = planned.reduce((s, f) => s + (f.date > last ? f.amount : 0), 0)
  const plan = planned.filter(
    (f) => f.date <= last && (!available || f.date >= first || f.date === p.start),
  )
  if (!plan.length) throw Error('Brak wpłat w wybranym okresie.')
  const orders = lump ? [{ date: first, amount: plan.reduce((s, f) => s + f.amount, 0) }] : plan
  const adjusted = p.reinvest && sessions.every((s) => s.row.adjustedClose != null)
  const flows: Flow[] = [],
    days: Day[] = []
  const trades: HistoryResult['trades'] = []
  const annual = new Map<string, number>()
  let capital = 0,
    units = 0,
    cash = 0,
    fees = 0,
    value = 0,
    peak = 1,
    index = 1,
    maxDrawdown = 0,
    next = 0
  for (const { row, fx } of sessions) {
    const { date, close } = row
    const price = (adjusted ? row.adjustedClose! : close) * fx!.close
    if (!adjusted) {
      units *= row.split ?? 1
      const payout = units * (row.dividend ?? 0) * fx!.close
      if (p.reinvest) units += payout / price
      else cash += payout
    }
    let deposit = 0
    while (next < orders.length && orders[next].date <= date) {
      const order = orders[next++]
      deposit += order.amount
      const fee = (order.amount * p.fee) / 100
      trades.push({
        date,
        planned: order.date,
        fee,
        amount: order.amount,
        fx: fx!.close,
        units: (order.amount - fee) / price,
      })
    }
    if (!capital && !deposit) continue
    const fee = (deposit * p.fee) / 100
    if (deposit) flows.push({ date, amount: -deposit })
    const holding = basket?.(date, deposit - fee)
    const before = holding?.before ?? units * price + cash
    const growth = (value ? before / value : 1) * (1 - fee / (before + deposit))
    index *= growth
    const year = date.slice(0, 4)
    if (value || fee) annual.set(year, (annual.get(year) ?? 1) * growth)
    peak = Math.max(peak, index)
    const dd = drawdown(index, peak)
    maxDrawdown = Math.min(maxDrawdown, dd)
    units += (deposit - fee) / price
    capital += deposit
    fees += fee + (holding?.fee ?? 0)
    value = before + deposit - fee
    if (![index, value, units].every(Number.isFinite)) throw Error('Wartości poza zakresem obliczeń.')
    days.push({ cash, date, value, capital, roi: value / capital - 1, drawdown: dd })
  }
  if (adjusted) {
    const scale = sessions.at(-1)!.row.adjustedClose! / sessions.at(-1)!.row.close
    units *= scale
    for (const trade of trades) trade.units *= scale
  }
  const stale = sessions.some((s) => Date.parse(s.row.date) - Date.parse(s.fx!.date) > 7 * 86400000)
  const gross = value - capital,
    tax = taxDue(gross, p.tax)
  return {
    days,
    years: [...annual].map(([year, r]) => ({ year, rate: r - 1 })),
    value,
    capital,
    net: gross - tax,
    gross,
    tax,
    fees,
    roi: gross / capital,
    cagr: cagr(index, flows[0].date, last),
    xirr: xirr([...flows, { date: last, amount: value }]),
    maxDrawdown,
    units,
    average: (capital - fees) / units,
    adjusted,
    trades,
    stale,
    pending,
    fxDate: data.currency === p.currency ? undefined : sessions.at(-1)!.fx!.date,
    missingAdjusted: p.reinvest && !adjusted && sessions.some((s) => s.row.adjustedClose != null),
    partial: stale || pending > 0 || available || p.end > data.prices.at(-1)!.date,
  }
}
