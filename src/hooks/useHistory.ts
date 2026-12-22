import { useEffect, useMemo, useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { historical } from '../schemas'
import { catalog, quotes } from '../services/marketData'
import { batch, type Job } from '../engines/batch'
import { useStore } from '../stores'
import type { Dataset, Historical } from '../types'
export function useHistory(params: Historical) {
  const custom = useStore((s) => s.custom)
  const [p, defer] = useState(params)
  useEffect(() => {
    const t = setTimeout(() => defer(params), 140)
    return () => clearTimeout(t)
  }, [params])
  const list = useQuery({ queryKey: ['manifest'], queryFn: catalog })
  const all = list.data ?? []
  const find = (s: string) => all.find((a) => a.symbol === s)
  const track = p.portfolio && p.benchmark
  const currencies = new Set(
    p.symbols.flatMap((s) => {
      const c = (custom[s] ?? find(s))?.currency
      return c && c !== p.currency ? [c, p.currency] : []
    }),
  )
  if (track && p.currency !== 'USD') {
    currencies.add('USD')
    currencies.add(p.currency)
  }
  const needed = all.filter(
    (a) =>
      (track && a.symbol === 'IVV') ||
      (p.symbols.includes(a.symbol) && !p.privateSymbols.includes(a.symbol)) ||
      ['USD', 'EUR'].some((c) => currencies.has(c as 'USD' | 'EUR') && a.symbol === c + 'PLN'),
  )
  const files = useQueries({
    queries: needed.map((a) => ({ queryKey: ['prices', a.file, a.endDate], queryFn: () => quotes(a) })),
    combine: (q) => ({
      data: q.map((x) => x.data),
      pending: q.some((x) => x.isPending),
      error: q.some((x) => x.isError),
    }),
  })
  const valid = historical.safeParse(p).success
  const job = useMemo(() => {
    if (files.pending || files.error || !list.data || !valid) return
    const bySymbol = (s: string) => files.data.find((d) => d?.symbol === s)
    const assets = p.symbols
      .map((s) => (p.privateSymbols.includes(s) ? custom[s] : bySymbol(s)))
      .filter((v): v is Dataset => !!v)
    if (assets.length !== p.symbols.length) return
    return {
      p,
      assets,
      benchmark: p.portfolio && p.benchmark ? bySymbol('IVV') : undefined,
      rates: { USD: bySymbol('USDPLN')?.prices, EUR: bySymbol('EURPLN')?.prices },
    }
  }, [files, list.data, p, custom, valid])
  const heavy =
    job &&
    job.assets.reduce((n, a) => n + a.prices.length, 0) * (p.strategy === 'compare' ? 2 : 1) > 14000
  const immediate = useMemo(() => (job && !heavy ? batch(job) : undefined), [job, heavy])
  const [done, finish] = useState<{ job: Job; output: ReturnType<typeof batch> }>()
  useEffect(() => {
    if (!job || !heavy) return
    const worker = new Worker(new URL('../engines/batch.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => finish({ job, output: e.data })
    worker.onerror = () => finish({ job, output: batch(job) })
    worker.postMessage(job)
    return () => worker.terminate()
  }, [job, heavy])
  const output = immediate ?? (done?.job === job ? done?.output : undefined)
  const loading = list.isPending || files.pending || p !== params || !!(heavy && !output)
  const error =
    list.isError || files.error
      ? 'Brak danych. Sprawdź połączenie lub odśwież notowania w ustawieniach.'
      : !valid
        ? 'Sprawdź zakres dat.'
        : !job
          ? 'Zaimportuj ponownie brakujący plik notowań.'
          : output?.errors.join(' ')
  return {
    cached: files.data.some((d) => d?.cached),
    all,
    custom,
    currency: p.currency,
    assets: job?.assets ?? [],
    results: output?.results ?? [],
    loading,
    error,
  }
}
