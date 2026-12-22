import { useEffect, useMemo, useState } from 'react'
import { project } from '../../engines/compoundInterest'
import { plan } from '../../engines/fire'
import { useHistory } from '../../hooks/useHistory'
import { money } from '../../utils/format'
import type { Historical, Saved } from '../../types'
import Chart from '../../components/charts/LazyChart'
import { Table } from '../../components/ui/shared'
import type { Point } from '../../components/charts/Chart'

type Row = { x: string; v: number }
type Paths = Record<string, Row[]>
function Refresh({
  params,
  id,
  update,
}: {
  params: Historical
  id: string
  update: (f: (s: Paths) => Paths) => void
}) {
  const { loading, error, results } = useHistory(params)
  const current = error ? undefined : (results[params.focus ?? 0] ?? results[0])?.result
  useEffect(() => {
    if (loading || !current) return
    const path = current.days.map((d) => ({ x: d.date, v: d.value }))
    update((prev) => ({ ...prev, [id]: path }))
  }, [current, loading, id, update])
  return error ? <p className="notice">{error}</p> : null
}
export default function Compare({ items }: { items: Saved[] }) {
  const [paths, update] = useState<Paths>({})
  const group = items[0].type
  const currency = items[0].summary.currency
  const same = items.every((i) => i.type === group && i.summary.currency === currency)
  const dates = group === 'HISTORICAL'
  const rows = useMemo(() => {
    if (!same || items.length > 8) return []
    const map = new Map<string, Point>()
    for (const item of items) {
      const path =
        item.type === 'HISTORICAL'
          ? paths[item.id]
          : item.type === 'COMPOUND'
            ? project(item.params).rows.map((r) => ({ x: String(r.month), v: r.realAfterTax }))
            : plan(item.params, 0).points.map((r) => ({
                x: String(r.month),
                v: r.building ?? r.spending ?? 0,
              }))
      for (const { x, v } of path ?? []) {
        const row = map.get(x) ?? { x }
        row[item.id] = v
        map.set(x, row)
      }
    }
    const sorted = [...map.values()].sort((a, b) => (dates ? a.x.localeCompare(b.x) : +a.x - +b.x))
    for (const i of items) {
      let left = -1
      for (let j = 0; j < sorted.length; j++) {
        if (sorted[j][i.id] === undefined) continue
        if (left >= 0)
          for (let k = left + 1; k < j; k++) {
            const ratio = dates ? 0 : (+sorted[k].x - +sorted[left].x) / (+sorted[j].x - +sorted[left].x)
            const v = Number(sorted[left][i.id])
            sorted[k][i.id] = v + ratio * (Number(sorted[j][i.id]) - v)
          }
        left = j
      }
    }
    return dates ? sorted : sorted.map((r) => ({ ...r, x: r.x + ' mies.' }))
  }, [items, same, dates, paths])
  if (!same || items.length > 8)
    return (
      <p className="note pad">Wykres wymaga 2–8 planów z tego samego modułu i w tej samej walucie.</p>
    )
  return (
    <div className="grid gap-3 my-4">
      <Table
        title="Założenia scenariuszy"
        heads={['Nazwa', 'Start', 'Wpłata', 'Stopa / aktywa', 'Inflacja / okres']}
        rows={items.map(({ name, params: p }) => [
          name,
          money(p.initial, currency),
          money(
            'auto' in p && p.auto
              ? Math.max(0, p.income - p.expenses)
              : 'strategy' in p && p.strategy === 'once'
                ? 0
                : p.payment,
            currency,
          ),
          'rate' in p ? p.rate + '%' : p.symbols.join(', '),
          'inflation' in p ? p.inflation + '%' : p.start + ' – ' + p.end,
        ])}
      />
      {items.map(
        (i) =>
          i.type === 'HISTORICAL' && <Refresh key={i.id} id={i.id} params={i.params} update={update} />,
      )}
      {rows.length > 0 && (
        <Chart
          title="Ponowne przeliczenie"
          dates={dates}
          rows={rows}
          series={items.map((i) => ({ key: i.id, label: i.name }))}
          format={(n) => money(n, currency)}
        />
      )}
      <p className="note">
        {dates
          ? 'Aktualnie dostępne notowania, przed podatkiem. Każdy plan zachowuje własny zakres i częstotliwość.'
          : group === 'FIRE'
            ? 'Realne saldo od początku planu. Wartości między punktami rocznymi interpolowane.'
            : 'Saldo netto w dzisiejszych cenach od początku symulacji.'}{' '}
        Przeliczenie nie zmienia zapisów.
      </p>
    </div>
  )
}
