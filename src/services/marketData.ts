import { annualCPI, dataset, manifest } from '../schemas'
import type { Asset, Dataset } from '../types'
export function verify(asset: Asset, raw: unknown): Dataset {
  const data = dataset.parse(raw)
  if (
    data.symbol !== asset.symbol ||
    data.currency !== asset.currency ||
    data.basis !== asset.basis ||
    data.prices[0].date !== asset.startDate ||
    data.prices.at(-1)?.date !== asset.endDate
  )
    throw Error('Niezgodność z katalogiem: ' + asset.symbol)
  return data
}
// Cache only validated public files, including those read before SW activation.
async function load<T>(file: string, validate: (v: unknown, cached: boolean) => T): Promise<T> {
  const url = import.meta.env.BASE_URL + 'data/' + file
  const cache = await window.caches
    ?.open('finora-data-' + import.meta.env.BASE_URL)
    .catch(() => undefined)
  try {
    if (!navigator.onLine) throw Error('Brak sieci')
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) throw Error('Nie udało się wczytać pliku ' + file)
    const text = await response.text()
    const result = validate(JSON.parse(text), false)
    await cache?.put(url, new Response(text)).catch(() => undefined)
    return result
  } catch (e) {
    const previous = await cache?.match(url)
    if (previous) return validate(await previous.json(), true)
    throw e
  }
}
export const cpi = () => load('inflation.json', (raw) => annualCPI.parse(raw))
export const catalog = () => load('assets.json', (raw) => manifest.parse(raw))
export const quotes = (asset: Asset) =>
  load(asset.file, (raw, cached) => {
    if (cached) {
      const prior = dataset.parse(raw)
      if (
        prior.symbol === asset.symbol &&
        prior.currency === asset.currency &&
        prior.basis === asset.basis
      )
        return { ...prior, cached: true }
    }
    return verify(asset, raw)
  })
