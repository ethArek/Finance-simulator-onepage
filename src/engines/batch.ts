import { portfolio } from './portfolio'
import { simulate, type HistoryResult } from './historical'
import type { Rates } from './currency'
import type { Dataset, Historical } from '../types'
export type Job = { p: Historical; assets: Dataset[]; rates: Rates; benchmark?: Dataset }
export function batch({ p, assets, rates, benchmark }: Job) {
  const results: { name: string; symbol: string; basis: Dataset['basis']; result: HistoryResult }[] = [],
    errors: string[] = []
  if (p.portfolio) {
    try {
      for (const lump of p.strategy === 'compare' ? [false, true] : [false]) {
        const suffix = p.strategy === 'compare' ? (lump ? ' · Jednorazowo' : ' · DCA') : ''
        const { combined, reference } = portfolio(p, assets, rates, lump, benchmark)
        results.push({ name: 'Portfel' + suffix, symbol: 'Portfel', basis: undefined, result: combined })
        if (reference)
          results.push({
            name: 'S&P 500' + suffix,
            symbol: 'IVV',
            basis: 'MONTHLY_TOTAL_RETURN',
            result: reference,
          })
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : 'Błąd portfela')
    }
    return { results, errors }
  }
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
