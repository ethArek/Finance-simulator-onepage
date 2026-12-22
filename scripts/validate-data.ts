import { readFileSync } from 'node:fs'
import { annualCPI, manifest } from '../src/schemas'
import { verify } from '../src/services/marketData'
export const read = (file: string) => JSON.parse(readFileSync('public/data/' + file, 'utf8'))
annualCPI.parse(read('inflation.json'))
export const assets = manifest.parse(read('assets.json'))
for (const a of assets) {
  const d = verify(a, read(a.file))
  console.log(a.symbol, d.prices.length, a.startDate, a.endDate)
}
