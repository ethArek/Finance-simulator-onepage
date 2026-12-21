import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Calculator, Hero } from '../../components/layout/Calculator'
import { Seg, Stats, Table } from '../../components/ui/shared'
import { useStore, defaults } from '../../stores'
import { useHistory } from '../../hooks/useHistory'
import { money, percent, num, tone, dateLabel } from '../../utils/format'
import { HistoryForm, iso } from './Form'
import type { Point, Series } from '../../components/charts/Chart'
import type { Summary } from '../../types'
import { Button } from '../../components/ui/button'
import Chart from '../../components/charts/LazyChart'
export default function History() {
  const p = useStore((s) => s.HISTORICAL)
  const { all, custom, currency, assets, results, error, loading } = useHistory(p)
  const client = useQueryClient()
  const [mode, change] = useState('value')
  const focus = p.focus ?? 0
  const select = (focus: number) => useStore.setState({ HISTORICAL: { ...p, focus } })
  const pct = mode === 'percent'
  const btc = all.find((a) => a.symbol === 'BTC-USD')
  function reset() {
    if (btc)
      useStore.setState({
        HISTORICAL: { ...defaults.HISTORICAL, start: iso(btc.endDate, 3), end: btc.endDate },
      })
  }
  useEffect(() => {
    if (p === defaults.HISTORICAL && btc && p.end !== btc.endDate)
      useStore.setState({ HISTORICAL: { ...p, start: iso(btc.endDate, 3), end: btc.endDate } })
  }, [p, btc])
  const item = results[focus] ?? results[0],
    r = item?.result
  const fmt = (n: number) => money(n, currency)
  const { rows, series } = useMemo(() => {
    const map = new Map<string, Point>(),
      series: Series[] = []
    results.forEach(({ name, result }, i) => {
      const key = 'line' + i
      series.push({ key, label: name })
      for (const d of result.days) {
        const row = map.get(d.date) ?? { x: d.date }
        row[key] = pct ? d.roi * 100 : d.value
        row['dd' + i] = d.drawdown * 100
        if (result === r) row.capital = d.capital
        map.set(d.date, row)
      }
    })
    const rows = [...map.values()].sort((a, b) => a.x.localeCompare(b.x))
    // Carry the last known valuation on closed sessions, never past the series end.
    results.forEach(({ result }, i) => {
      const key = 'line' + i
      for (let j = 1; j < rows.length && rows[j].x <= result.days.at(-1)!.date; j++) {
        for (const k of [key, 'dd' + i, ...(result === r ? ['capital'] : [])])
          rows[j][k] ??= rows[j - 1][k]
      }
    })
    return { rows, series }
  }, [results, pct, r])
  const summary: Summary | undefined =
    r && !loading
      ? {
          label: 'Wartość portfela',
          value: r.value,
          capital: r.capital,
          currency,
          detail: item.name.slice(0, 65) + ' · ' + p.start + ' – ' + p.end,
        }
      : undefined
  const sorted = r?.years.toSorted((a, b) => a.rate - b.rate) ?? []
  const best = sorted[sorted.length - 1],
    worst = sorted[0]
  const form = <HistoryForm p={p} all={all} custom={custom} />
  const status = error && (
    <div className="card notice" role="alert">
      {error}{' '}
      <Button variant="outline" onClick={() => client.invalidateQueries()}>
        Spróbuj ponownie
      </Button>
    </div>
  )
  return (
    <Calculator
      title="Symulator historyczny"
      sim={{ type: 'HISTORICAL', params: p }}
      form={form}
      summary={summary}
      onReset={reset}
      hero={
        r ? (
          <Hero
            summary={{
              label: 'Wartość portfela',
              value: r.value,
              capital: r.capital,
              currency,
              detail: item.name,
            }}
            gain={r.roi}
            badge={percent(r.roi, true)}
          >
            <span>
              Wpłacono <b>{fmt(r.capital)}</b>
            </span>
            <span>
              Zysk netto{' '}
              <b className={tone(r.net)}>
                {r.net > 0 ? '+' : ''}
                {fmt(r.net)}
              </b>
            </span>
          </Hero>
        ) : loading ? (
          <div className="card skeleton" role="status">
            Wczytywanie danych…
          </div>
        ) : (
          status
        )
      }
      chart={
        !r && loading ? (
          <div className="card skeleton chart-loading" />
        ) : (
          r && (
            <Chart
              dates
              title="Wartość w czasie"
              format={pct ? (v) => num(v) + '%' : fmt}
              rows={rows}
              series={
                pct
                  ? series
                  : [...series, { key: 'capital', label: 'Suma wpłat', color: '#9aa9c3', dash: true }]
              }
              actions={
                <Seg
                  label="Jednostka wykresu"
                  value={mode}
                  options={[
                    ['value', p.currency],
                    ['percent', '%'],
                  ]}
                  onChange={change}
                />
              }
            />
          )
        )
      }
    >
      {r && (
        <>
          {status}
          {results.length > 1 && (
            <>
              <label className="card caption pad">
                Wyniki dla serii
                <select
                  className="box"
                  value={results[focus] ? focus : 0}
                  onChange={(e) => select(+e.target.value)}
                >
                  {results.map((a, i) => (
                    <option value={i} key={i}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <Table
                open
                title="Porównanie inwestycji"
                heads={['Aktywo', 'Wpłacono', 'Wartość', 'Zysk netto', 'ROI']}
                raw={results.map(({ name, result: a }) => [
                  name,
                  a.capital,
                  a.value,
                  a.net,
                  a.roi * 100,
                ])}
                rows={results.map(({ name, result: a }) => [
                  name,
                  fmt(a.capital),
                  fmt(a.value),
                  fmt(a.net),
                  percent(a.roi),
                ])}
              />
            </>
          )}
          {r.partial && (
            <p className="notice">Niepełny zakres notowań. Obliczenia dotyczą dostępnych sesji.</p>
          )}
          <Stats
            items={[
              [
                'ROI',
                percent(r.roi, true),
                tone(r.roi),
                'Zysk brutto podzielony przez sumę wpłat, bez uwzględnienia ich terminów.',
              ],
              [
                'CAGR',
                percent(r.cagr, true),
                tone(r.cagr),
                'Roczna geometryczna stopa zwrotu od pierwszej inwestycji bez wpływu dopłat.',
              ],
              [
                'XIRR',
                percent(r.xirr, true),
                tone(r.xirr),
                'Roczna stopa zwrotu ważona rzeczywistymi kwotami i datami przepływów, przed podatkiem.',
              ],
              [
                'Maks. obsunięcie',
                percent(r.maxDrawdown),
                'negative',
                'Największy spadek od szczytu po wyłączeniu dopłat.',
              ],
              ['Zysk brutto', fmt(r.gross), tone(r.gross)],
              ['Podatek', fmt(r.tax)],
              ['Prowizje', fmt(r.fees)],
              ['Śr. cena zakupu', fmt(r.average)],
              ['Jednostki', num(r.units, 6)],
              ['Pierwszy zakup', dateLabel(r.days[0].date)],
              ['Najlepszy rok · ' + best.year, percent(best.rate, true), tone(best.rate)],
              ['Najgorszy rok · ' + worst.year, percent(worst.rate, true), tone(worst.rate)],
            ]}
          />
          <Table
            title="Roczne stopy zwrotu"
            heads={['Rok', 'Zwrot w okresie (%)']}
            raw={r.years.map((y) => [y.year, y.rate * 100])}
            rows={r.years.map((y) => [y.year, percent(y.rate, true)])}
          />
          <Chart
            dates
            title="Obsunięcie kapitału"
            format={(v) => num(v) + '%'}
            rows={rows}
            series={series.map((s, i) => ({ ...s, key: 'dd' + i, color: i ? undefined : '#f45b79' }))}
          />
          <div className="card pad note">
            <h2>Źródła i założenia</h2>
            {assets.map((a) => (
              <p key={a.symbol}>
                {a.name} · {a.source} · aktualizacja {dateLabel(a.lastUpdated)} · notowania do{' '}
                {dateLabel(a.prices.at(-1)!.date)}
              </p>
            ))}
            {assets.some((a) => a.currency !== p.currency) && (
              <p>
                Przewalutowanie według kursów referencyjnych EBC z dnia sesji lub ostatnich dostępnych
                wcześniej.
              </p>
            )}
            <p>
              Każde aktywo otrzymuje osobny budżet. Portfel i stopy zwrotu są przed podatkiem przy
              sprzedaży.{' '}
              {r.adjusted
                ? 'Skorygowane ceny obejmują reinwestycję.'
                : p.reinvest
                  ? 'Dywidendy są reinwestowane według danych pliku.'
                  : 'Dywidendy pozostają w gotówce.'}{' '}
              Wykres procentowy pokazuje ROI. Skrajne lata mogą być niepełne.
            </p>
          </div>
        </>
      )}
    </Calculator>
  )
}
