import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { readReturns, totalReturnIndex, reportTables } from '../../scripts/sec'
import { manifest, dataset } from '../../src/schemas'
import { verify } from '../../src/services/marketData'
import { rangeFor, findInstrument, comparison } from '../../src/features/historical/instruments'
import { simulate } from '../../src/engines/historical'
import type { Historical } from '../../src/types'

const read = (file: string) => JSON.parse(readFileSync('public/data/' + file, 'utf8'))
const all = manifest.parse(read('assets.json'))
const asset = (s: string) => all.find((a) => a.symbol === s)!
const series = (s: string) => verify(asset(s), read(asset(s).file))
describe('Fundusze', () => {
  it('znajduje nazwy, symbole i opisy bez znaków specjalnych', () => {
    for (const [query, symbol] of [
      ['sp500', 'IVV'],
      ['nasdaq100', 'QQQ'],
      ['caly swiat', 'ACWI'],
      ['złoto', 'GLD'],
      ['ioo', 'IOO'],
    ])
      expect(findInstrument(asset(symbol), query)).toBe(true)
  })
  it('ogranicza okres do wspólnych końców kwartałów', () => {
    const selected = comparison.map(asset).map((a) => ({
      ...a,
      startDate: '2022-01-02',
      endDate: a.symbol === 'QQQ' ? '2025-08-31' : '2025-10-31',
    }))
    expect(rangeFor(selected)).toEqual({ start: '2022-03-31', end: '2025-06-30' })
  })
  it('uwzględnia najnowszą korektę, rok przestępny i wykrywa lukę', () => {
    const rows = readReturns({
      FUND_REPORTED_INFO: 'ACCESSION_NUMBER\tSERIES_ID\tSERIES_LEI\nb\tS000004310\t0\na\tS000004310\t0',
      SUBMISSION:
        'ACCESSION_NUMBER\tREPORT_DATE\tFILING_DATE\na\t31-MAR-2024\t01-MAY-2024\nb\t31-MAR-2024\t02-MAY-2024',
      MONTHLY_TOTAL_RETURN:
        'ACCESSION_NUMBER\tMONTHLY_TOTAL_RETURN1\tMONTHLY_TOTAL_RETURN2\tMONTHLY_TOTAL_RETURN3\nb\t1\t2\t3\na\t0\t0\t0',
    })
    const prices = totalReturnIndex(rows)
    expect(prices.map((p) => p.date)).toEqual(['2023-12-31', '2024-01-31', '2024-02-29', '2024-03-31'])
    expect(prices[3].close).toBeCloseTo(101 * 1.02 * 1.03)
    expect(() => totalReturnIndex(rows.filter((r) => r.date !== '2024-02-29'))).toThrow(/Luka/)
    expect(() => reportTables(Buffer.alloc(10))).toThrow(/Niepełne/)
  })
  it('odrzuca niespójny indeks, podwójne dywidendy i luki w NAV', () => {
    for (const s of ['IVV', 'GLD']) {
      const data = series(s)
      data.prices.splice(2, 1)
      expect(dataset.safeParse(data).success).toBe(false)
    }
    const ivv = series('IVV')
    ivv.prices[1].dividend = 1
    expect(dataset.safeParse(ivv).success).toBe(false)
    delete ivv.prices[1].dividend
    ivv.prices[1].close++
    expect(dataset.safeParse(ivv).success).toBe(false)
  })
  const p: Historical = {
    start: '2023-12-31',
    end: '2024-12-31',
    symbols: ['IVV'],
    privateSymbols: [],
    currency: 'USD',
    initial: 10000,
    payment: 100,
    fee: 0,
    tax: 0,
    frequency: 'month',
    strategy: 'once',
    reinvest: true,
  }
  it('odtwarza całkowity zwrot IVV w USD bez ponownego naliczania dywidend', () => {
    const data = series('IVV')
    const result = simulate(p, data)
    expect(result.roi).toBeCloseTo(0.2499, 3)
    expect(result.roi).toBe(simulate({ ...p, reinvest: false }, data).roi)
  })
  it('łączy wpłaty miesięczne przy kolejnej wycenie GLD', () => {
    const result = simulate({ ...p, symbols: ['GLD'], strategy: 'dca' }, series('GLD'))
    expect(result.days.map((d) => d.capital)).toEqual([10000, 10300, 10600, 10900, 11200])
  })
})
