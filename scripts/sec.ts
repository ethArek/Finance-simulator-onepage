import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { crc32, inflateRawSync } from 'node:zlib'
import { z } from 'zod'
import type { Asset, Dataset, Price } from '../src/types'
import { dataset, asset } from '../src/schemas'

export const funds = [
  ['IVV', 'S000004310', 'S&P 500', 'iShares Core S&P 500 ETF · duże spółki USA'],
  ['QQQ', '549300VY6FEJBCIMET58', 'Nasdaq-100', 'Invesco QQQ Trust · 100 spółek niefinansowych'],
  ['ACWI', 'S000021461', 'MSCI ACWI', 'iShares · cały świat, rynki rozwinięte i wschodzące'],
  ['IOO', 'S000004326', 'S&P Global 100', 'iShares Global 100 · największe spółki świata'],
  ['URTH', 'S000035395', 'MSCI World', 'iShares · rynki rozwinięte'],
  ['IEMG', 'S000038923', 'MSCI Emerging Markets', 'iShares Core · rynki wschodzące'],
  ['IWM', 'S000004344', 'Russell 2000', 'iShares · małe spółki USA'],
  ['TLT', 'S000004360', 'Obligacje USA 20+ lat', 'iShares 20+ Year Treasury Bond ETF'],
  ['SHY', 'S000004357', 'Obligacje USA 1–3 lata', 'iShares 1–3 Year Treasury Bond ETF'],
  ['GDX', 'S000009191', 'Spółki wydobywające złoto', 'VanEck Gold Miners ETF · górnictwo'],
  ['SMH', 'S000034411', 'Półprzewodniki', 'VanEck Semiconductor ETF'],
  ['EPOL', 'S000028556', 'MSCI Poland', 'iShares MSCI Poland ETF · akcje polskie'],
  ['XLE', 'S000006410', 'Energetyka USA', 'Energy Select Sector SPDR · spółki naftowe'],
  ['COPX', 'S000028727', 'Producenci miedzi', 'Global X Copper Miners ETF'],
  ['QQQM', 'S000069448', 'Nasdaq-100 • QQQM', 'Invesco NASDAQ 100 ETF'],
] as const
const folder = 'https://www.sec.gov/files/dera/data/form-n-port-data-sets/'
const listing = 'https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets'
const trust = 'https://data.sec.gov/api/xbrl/companyfacts/CIK0001222333.json'
function request(url: string, range = false) {
  const limit = 6500000
  return execFileSync(
    'curl',
    [
      '-fsSL',
      '--max-time',
      '90',
      '--retry',
      '2',
      '--max-filesize',
      String(limit),
      '-A',
      'Finora ethArek@users.noreply.github.com',
      ...(range ? ['--range', '0-' + (limit - 1)] : []),
      url,
    ],
    { maxBuffer: limit + 1024 },
  )
}

// The SEC places these three small tables before the much larger holdings file.
// Read local ZIP headers only. Reject an unknown layout instead of using partial data.
export function reportTables(buffer: Buffer) {
  const required = ['SUBMISSION', 'FUND_REPORTED_INFO', 'MONTHLY_TOTAL_RETURN']
  const tables: Record<string, string> = {}
  let offset = 0
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18)
    const start = offset + 30,
      end = start + buffer.readUInt16LE(offset + 26)
    const name = buffer.toString('utf8', start, end).replace(/\.tsv$/, '')
    const payload = end + buffer.readUInt16LE(offset + 28)
    if (payload + size > buffer.length) break
    if (required.includes(name)) {
      const source = buffer.subarray(payload, payload + size)
      const method = buffer.readUInt16LE(offset + 8)
      const raw = method === 8 ? inflateRawSync(source, { maxOutputLength: 16 * 1024 * 1024 }) : source
      if (crc32(raw) !== buffer.readUInt32LE(offset + 14)) throw Error('Niepoprawna suma kontrolna SEC')
      tables[name] = raw.toString('utf8')
      if (required.every((n) => tables[n])) return tables
    }
    offset = payload + size
  }
  throw Error('Niepełne tabele N-PORT')
}
function records(tsv: string, columns: string[]) {
  const [header, ...lines] = tsv.trimEnd().split(/\r?\n/)
  const names = header.replace(/^\uFEFF/, '').split('\t')
  const indexes = columns.map((c) => names.indexOf(c))
  if (indexes.includes(-1)) throw Error('Zmiana kolumn N-PORT')
  return lines.map((line) => {
    const cells = line.split('\t')
    return indexes.map((i) => cells[i])
  })
}
function secDate(text: string) {
  const [day, mon, year] = text.split('-')
  const month = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(mon) + 1
  return z.iso.date().parse([year, String(month).padStart(2, '0'), day].join('-'))
}
function monthEnd(date: string, offset: number) {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month + offset, 0)).toISOString().slice(0, 10)
}
type Report = { symbol: string; date: string; filing: string; pct: number }
export function readReturns(tables: Record<string, string>): Report[] {
  const ids = new Map<string, string>(funds.map(([symbol, id]) => [id, symbol]))
  const matches = new Map<string, string>()
  for (const [key, series, lei] of records(tables.FUND_REPORTED_INFO, [
    'ACCESSION_NUMBER',
    'SERIES_ID',
    'SERIES_LEI',
  ])) {
    // QQQ kept its legal entity identifier when its series ID changed.
    const symbol = ids.get(series) ?? ids.get(lei)
    if (symbol) matches.set(key, symbol)
  }
  const dates = new Map<string, { date: string; filing: string }>()
  for (const [key, report, filed] of records(tables.SUBMISSION, [
    'ACCESSION_NUMBER',
    'REPORT_DATE',
    'FILING_DATE',
  ])) {
    if (matches.has(key)) dates.set(key, { date: secDate(report), filing: secDate(filed) + '/' + key })
  }
  const out: Report[] = []
  for (const [key, ...rates] of records(tables.MONTHLY_TOTAL_RETURN, [
    'ACCESSION_NUMBER',
    'MONTHLY_TOTAL_RETURN1',
    'MONTHLY_TOTAL_RETURN2',
    'MONTHLY_TOTAL_RETURN3',
  ])) {
    const symbol = matches.get(key),
      report = dates.get(key)
    if (!symbol || !report) continue
    rates.forEach((value, i) => {
      if (symbol === 'QQQM' && monthEnd(report.date, i - 2) <= '2020-10-31') return
      if (!value?.trim()) throw Error('Brak wyniku ' + symbol)
      const pct = z.number().gt(-100).lt(100).parse(Number(value))
      out.push({ symbol, filing: report.filing, date: monthEnd(report.date, i - 2), pct })
    })
  }
  return out
}
export function totalReturnIndex(reports: Report[]): Price[] {
  const byMonth = new Map<string, Report>()
  for (const r of reports) {
    const previous = byMonth.get(r.date)
    if (!previous || previous.filing < r.filing) byMonth.set(r.date, r)
  }
  const sorted = [...byMonth.values()].sort((a, b) => a.date.localeCompare(b.date))
  if (!sorted.length) throw Error('Brak miesięcznych zwrotów')
  const prices: Price[] = [{ date: monthEnd(sorted[0].date, -1), close: 100 }]
  for (const row of sorted) {
    const prev = prices.at(-1)!
    if (monthEnd(prev.date, 1) !== row.date)
      throw Error('Luka w serii ' + row.symbol + ' przed ' + row.date)
    prices.push({ date: row.date, close: prev.close * (1 + row.pct / 100), monthlyReturnPct: row.pct })
  }
  return prices
}
export function goldPrices(raw: unknown, cik = 1222333): Price[] {
  const root = z
    .object({
      cik: z.literal(cik),
      facts: z.object({
        'us-gaap': z.object({
          NetAssetValuePerShare: z.object({
            units: z.object({
              'USD/shares': z.array(
                z.object({ end: z.iso.date(), filed: z.iso.date(), val: z.number().positive() }),
              ),
            }),
          }),
        }),
      }),
    })
    .parse(raw)
  const rows = root.facts['us-gaap'].NetAssetValuePerShare.units['USD/shares']
  const byDate = new Map<string, number>()
  for (const r of rows.sort((a, b) => a.filed.localeCompare(b.filed))) {
    if (r.end >= '2016-03-31' && /-(03-31|06-30|09-30|12-31)$/.test(r.end)) byDate.set(r.end, r.val)
  }
  const prices = [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, close]) => ({ date, close }))
  if (
    prices.length < (cik === 1222333 ? 40 : 8) ||
    prices.some((r, i) => i > 0 && monthEnd(prices[i - 1].date, 3) !== r.date)
  )
    throw Error('Niepełne wyceny trustu ' + cik)
  return prices
}
type File = { entry: Asset; data: Dataset }
export function secData(current: Asset[], today: string, local?: string, force = false): File[] {
  const get = (path: string, url: string, range = false) =>
    local ? readFileSync(local + '/' + path) : request(url, range)
  function isolate(name: string, fn: () => void) {
    try {
      fn()
    } catch (e) {
      if (local) throw e
      console.warn(
        '::warning::SEC ' + name + ' · pozostawiono poprzednie dane. ' + String(e).slice(0, 200),
      )
    }
  }
  const output: File[] = []
  let latest: string | undefined
  isolate('N-PORT', () => {
    const html = get('sec', listing).toString()
    const quarters = [
      ...new Set(Array.from(html.matchAll(/(20\d\dq[1-4])_nport\.zip/g), (m) => m[1])),
    ].sort()
    latest = quarters.at(-1)
    if (!latest || quarters[0] !== '2019q4') throw Error('Niepełny katalog SEC')
    if (force || funds.some(([s]) => current.find((a) => a.symbol === s)?.archive !== latest)) {
      const reports = quarters.flatMap((q) =>
        readReturns(reportTables(get(q + '.bin', folder + q + '_nport.zip', true))),
      )
      for (const [symbol, , name, description] of funds) {
        isolate(symbol, () =>
          file(
            symbol,
            name,
            description,
            totalReturnIndex(reports.filter((r) => r.symbol === symbol)),
            true,
          ),
        )
      }
    }
  })
  function file(symbol: string, name: string, description: string, prices: Price[], monthly: boolean) {
    const basis = monthly ? 'MONTHLY_TOTAL_RETURN' : 'QUARTERLY_NAV'
    const identity = { symbol, name, currency: 'USD', basis }
    const entry = asset.parse({
      ...identity,
      description,
      type: 'ETF',
      archive: monthly ? latest : undefined,
      file: 'etfs/' + symbol + '.json',
      startDate: prices[0].date,
      endDate: prices.at(-1)!.date,
    })
    const old = current.find((a) => a.symbol === symbol)
    if (
      entry.endDate > today ||
      (old && (entry.endDate < old.endDate || entry.startDate > old.startDate))
    )
      throw Error('Niepełny zakres ' + symbol)
    const source = monthly
      ? 'SEC · N-PORT · indeks całkowitego zwrotu (start 100)'
      : symbol === 'SLV'
        ? 'SEC · iShares Silver Trust · wartość aktywów netto na jednostkę'
        : 'SEC · SPDR Gold Trust · wartość aktywów netto na jednostkę'
    output.push({ entry, data: dataset.parse({ ...identity, lastUpdated: today, source, prices }) })
  }
  isolate('GLD', () =>
    file(
      'GLD',
      'Złoto',
      'SPDR Gold Shares · fizyczne złoto',
      goldPrices(JSON.parse(get('gld', trust).toString())),
      false,
    ),
  )
  isolate('SLV', () =>
    file(
      'SLV',
      'Srebro',
      'iShares Silver Trust · fizyczne srebro',
      goldPrices(JSON.parse(get('slv', trust.replace('1222333', '1330568')).toString()), 1330568),
      false,
    ),
  )
  return output
}
