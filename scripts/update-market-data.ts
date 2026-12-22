import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { secData } from './sec'
import { assets, read } from './validate-data'
import { annualCPI, dataset, manifest, price } from '../src/schemas'
import type { Asset, Dataset, Price } from '../src/types'
const download = (url: string) =>
  execFileSync('curl', ['--max-time', '90', '--retry', '2', '-fsSL', url], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
const rebuild = process.argv[2] === '--sec'
const correction = rebuild ? undefined : process.argv[2]
const today = new Date().toISOString().slice(0, 10)
function save(file: string, value: unknown) {
  const path = 'public/data/' + file
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path + '.new', JSON.stringify(value) + '\n')
  renameSync(path + '.new', path)
}
function update(
  info: Pick<Asset, 'symbol' | 'name' | 'currency' | 'file' | 'type'>,
  source: string,
  incoming: Price[],
) {
  const current = assets.find((a) => a.symbol === info.symbol)
  const old: Dataset | undefined = current ? dataset.parse(read(current.file)) : undefined
  const rows = new Map(old?.prices.map((p) => [p.date, p]))
  let added = 0,
    changed = 0
  if (!correction && incoming.length < (info.symbol === 'SOL-USD' ? 7 : 300))
    throw Error('Niepełna odpowiedź źródła')
  for (const raw of incoming) {
    const row = price.parse(raw)
    if (row.date > today) throw Error('Data z przyszłości')
    const previous = rows.get(row.date)
    // Corrections replace supplied fields and retain corporate actions absent from a partial response.
    const next = { ...previous, ...row }
    if (!previous) added++
    else if (JSON.stringify(previous) !== JSON.stringify(next)) changed++
    rows.set(row.date, next)
  }
  const prices = Array.from(rows.values()).sort((a, b) => a.date.localeCompare(b.date))
  const data = dataset.parse({ ...info, lastUpdated: today, source, prices })
  const entry = { ...info, startDate: prices[0].date, endDate: prices.at(-1)!.date }
  const next = manifest.parse([...assets.filter((a) => a.symbol !== info.symbol), entry])
  if (added || changed || source !== old?.source) {
    save(entry.file, data)
    save('assets.json', next)
    assets.splice(0, assets.length, ...next)
  }
  console.log(info.symbol, 'nowe', added, 'korekty', changed, 'do', entry.endDate)
}
function attempt(task: () => void) {
  try {
    task()
  } catch (e) {
    console.error('Pominięto aktualizację.', String(e).slice(0, 500))
    console.warn('::warning::Zachowano poprzednią serię. Sprawdź raport źródła.')
  }
}
function updateFunds() {
  const changes = secData(
    assets,
    today,
    rebuild ? process.argv[3] : undefined,
    rebuild || today.endsWith('-01'),
  )
  const next = manifest.parse([
    ...assets.filter((a) => !changes.some((c) => c.entry.symbol === a.symbol)),
    ...changes.map((c) => c.entry),
  ])
  let changed = false
  for (const { entry, data } of changes) {
    const prior = assets.find((a) => a.symbol === entry.symbol)
    if (
      prior &&
      JSON.stringify(prior) === JSON.stringify(entry) &&
      JSON.stringify(read(prior.file).prices) === JSON.stringify(data.prices)
    )
      continue
    save(entry.file, data)
    changed = true
    console.log(entry.symbol, entry.startDate, entry.endDate, data.prices.length, 'wycen')
  }
  if (changed) save('assets.json', next)
  else console.log('SEC · brak zmian')
}
if (rebuild) updateFunds()
else if (correction) {
  // Only use this option for data cleared for publication.
  const patch = dataset.parse(JSON.parse(readFileSync(correction, 'utf8')))
  const asset = assets.find((a) => a.symbol === patch.symbol)
  if (!asset || asset.currency !== patch.currency) throw Error('Nieznane aktywo lub waluta')
  if (asset.basis) throw Error('Serie SEC są odbudowywane przez npm run update-data -- --sec')
  if (read(asset.file).source !== patch.source) throw Error('Niezgodne źródło korekty')
  update(asset, patch.source, patch.prices)
} else {
  for (const [coin, name] of [
    ['btc', 'Bitcoin'],
    ['eth', 'Ethereum'],
    ['sol', 'Solana'],
    ['xrp', 'XRP'],
    ['bnb', 'BNB'],
  ])
    attempt(() => {
      const csv = download(
        'https://raw.githubusercontent.com/coinmetrics/data/master/csv/' + coin + '.csv',
      )
        .trim()
        .split(/\r?\n/)
      const field = coin === 'sol' ? 'ReferenceRateUSD' : 'PriceUSD'
      const index = csv.shift()!.split(',').indexOf(field)
      if (index < 0) throw Error('Brak PriceUSD')
      const prices = csv
        .map((line) => line.split(','))
        .filter((r) => r[index] && Number(r[index]) !== 0)
        .map((r) => ({ date: r[0], close: Number(r[index]) }))
      const symbol = coin.toUpperCase() + '-USD'
      update(
        { symbol, name, type: 'CRYPTO', currency: 'USD', file: 'crypto/' + symbol + '.json' },
        'Coin Metrics, Inc. · ' + field + ' · CC BY-NC 4.0',
        prices,
      )
    })
  attempt(() => {
    const xml = download('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml')
    const rates = [...xml.matchAll(/<Cube time=["']([\d-]+)["']>([\s\S]*?)<\/Cube>/g)].map(
      ([, date, values]) => {
        const rate = (code: string) =>
          Number(values.match(new RegExp(code + '["\'] +rate=["\']([.0-9]+)'))?.[1])
        return { date, pln: rate('PLN'), usd: rate('USD') }
      },
    )
    for (const code of ['USD', 'EUR']) {
      const symbol = code + 'PLN'
      update(
        {
          symbol,
          name: code === 'USD' ? 'Dolar amerykański' : 'Euro',
          type: 'CURRENCY',
          currency: 'PLN',
          file: 'currencies/' + symbol + '.json',
        },
        'Europejski Bank Centralny · kursy referencyjne EUR',
        rates.map((r) => ({ date: r.date, close: code === 'USD' ? r.pln / r.usd : r.pln })),
      )
    }
  })
  attempt(() => {
    const source = JSON.parse(
      download(
        'https://api.worldbank.org/v2/country/POL/indicator/FP.CPI.TOTL.ZG?format=json&per_page=100',
      ),
    )
    const rates = annualCPI.parse(
      Object.fromEntries(
        source[1]
          .filter((r: { value: unknown }) => r.value != null)
          .map((r: { date: string; value: number }) => [r.date, r.value]),
      ),
    )
    const previous = annualCPI.parse(read('inflation.json'))
    if (Object.keys(previous).some((k) => !(k in rates))) throw Error('Niepełny szereg CPI')
    save('inflation.json', rates)
  })
  attempt(updateFunds)
}

for (const a of manifest.parse(read('assets.json'))) {
  const delay = Math.round((Date.parse(today) - Date.parse(a.endDate)) / 86400000)
  console.log(a.symbol, '· ostatnia wycena', a.endDate, '· dni od wyceny', delay)
}
