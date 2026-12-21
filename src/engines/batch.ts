import { simulate, type HistoryResult } from './historical'
import type { Rates } from './currency'
import type { Dataset, Historical } from '../types'
export type Job = { p: Historical; assets: Dataset[]; rates: Rates }
export function batch({ p, assets, rates }: Job) {
  const results: { name: string; symbol: string; basis: Dataset['basis']; result: HistoryResult }[] = [],
    errors: string[] = []
  for (const asset of assets) {
    try {
      const { symbol, basis } = asset
      const compare = p.strategy === 'compare'
      results.push({
        symbol,
        basis,
        name: asset.name + (compare ? ' · DCA' : ''),
        result: simulate(p, asset, rates),
      })
      if (compare)
        results.push({
          symbol,
          basis,
          name: asset.name + ' · Jednorazowo',
          result: simulate(p, asset, rates, true),
        })
    } catch (e) {
      errors.push(asset.name + ' · ' + (e instanceof Error ? e.message : 'Błąd obliczeń'))
    }
  }
  return { results, errors }
}
