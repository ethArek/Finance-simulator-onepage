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
  const monthly = item?.basis === 'MONTHLY_TOTAL_RETURN'
  const hasMonthly = assets.some((a) => a.basis === 'MONTHLY_TOTAL_RETURN')
  const hasQuarterly = assets.some((a) => a.basis === 'QUARTERLY_NAV')
  const label =
    item?.basis || results.length > 1
      ? 'Wartość portfela · ' + (p.strategy === 'compare' ? item.name : item.symbol)
      : 'Wartość portfela'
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
          label,
          value: r.value,
          capital: r.capital,
          currency,
          detail:
            item.name.slice(0, 54) +
            (item.basis ? ' (' + item.symbol + ')' : '') +
            ' · ' +
            r.days[0].date +
            ' – ' +
            r.days.at(-1)!.date,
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
      sim={{ type: 'HISTORICAL', params: p }}
      form={form}
      summary={summary}
      onReset={reset}
      hero={
        r ? (
          <Hero
            tip={`Wartość wybranej inwestycji po prowizjach, przed podatkiem przy sprzedaży. Procent to ROI za cały okres. Zysk netto uwzględnia podatek w wysokości ${fmt(r.tax)}.`}
            summary={{
              label,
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
          {(hasMonthly || hasQuarterly) && (
            <div className="card etf-info note">
              {hasMonthly && (
                <p>
                  <b>ETF-y akcyjne i obligacyjne</b> · Miesięczne stopy zwrotu z reinwestycją dywidend.
                  Zakupy na koniec miesiąca.
                </p>
              )}
              {hasQuarterly && (
                <p>
                  <b>GLD · złoto</b> · Kwartalna wycena aktywów netto na jednostkę. Wpłaty z kwartału są
                  inwestowane razem na jego koniec.
                </p>
              )}
              <p>
                Wykres zachowuje ostatnią wycenę do kolejnej obserwacji. Obsunięcia między wycenami nie
                są widoczne.
              </p>
            </div>
          )}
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
                tip="Każdy wiersz to osobna inwestycja. Sprawdź daty pierwszego zakupu i ostatniej wyceny, bo aktywa mogą mieć różne zakresy danych. ROI pokazuje wynik przed podatkiem."
                heads={['Aktywo', 'Zakres wycen', 'Wpłacono', 'Wartość', 'Zysk netto', 'ROI (%)']}
                raw={results.map(({ name, result: a }) => [
                  name,
                  a.days[0].date + ' – ' + a.days.at(-1)!.date,
                  a.capital,
                  a.value,
                  a.net,
                  a.roi * 100,
                ])}
                rows={results.map(({ name, result: a }) => [
                  name,
                  dateLabel(a.days[0].date, 'dd.MM.yy') +
                    ' – ' +
                    dateLabel(a.days.at(-1)!.date, 'dd.MM.yy'),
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
                'Łączna stopa zwrotu za cały okres. Dzielimy zysk brutto przez sumę wpłat. Przykładowo 200 zł zysku przy 1 000 zł wpłat daje 20% ROI.',
              ],
              [
                'CAGR',
                percent(r.cagr, true),
                tone(r.cagr),
                'Stała roczna stopa, która dałaby taki sam wzrost inwestycji od pierwszej wpłaty. Pomija wpływ dopłat, więc pozwala porównać tempo wzrostu aktywów.',
              ],
              [
                'XIRR',
                percent(r.xirr, true),
                tone(r.xirr),
                'Roczna stopa zwrotu Twoich pieniędzy przed podatkiem. Uwzględnia kwoty i daty zakupów, więc przy regularnych wpłatach może się różnić od CAGR.',
              ],
              [
                'Maks. obsunięcie',
                percent(r.maxDrawdown),
                'negative',
                'Największy spadek od wcześniejszego szczytu po wyłączeniu wpływu wpłat. Spadek ze 100 do 80 oznacza obsunięcie o 20%.',
              ],
              [
                'Zysk brutto',
                fmt(r.gross),
                tone(r.gross),
                'Końcowa wartość portfela minus wszystkie wpłaty. Uwzględnia już prowizje od zakupów. Podatek odejmujemy dopiero przy wyliczaniu zysku netto.',
              ],
              [
                'Podatek',
                fmt(r.tax),
                undefined,
                'Szacowany podatek od dodatniego zysku przy sprzedaży całej inwestycji na koniec wybranego okresu.',
              ],
              ['Prowizje', fmt(r.fees)],
              monthly
                ? ['Dane', 'Miesięczne']
                : [
                    'Śr. cena zakupu',
                    fmt(r.average),
                    undefined,
                    'Suma wpłat po potrąceniu prowizji podzielona przez końcową liczbę jednostek. Reinwestycja dywidend może obniżyć tę średnią.',
                  ],
              monthly
                ? [
                    'Dywidendy',
                    'Wliczone',
                    undefined,
                    'Miesięczne stopy zwrotu obejmują reinwestycję wypłat funduszu. Nie doliczamy ich ponownie.',
                  ]
                : [
                    'Jednostki',
                    num(r.units, 6),
                    undefined,
                    'Liczba jednostek na koniec inwestycji. Symulacja dopuszcza zakupy ułamkowe i uwzględnia podziały jednostek zapisane w danych.',
                  ],
              ['Pierwszy zakup', dateLabel(r.days[0].date)],
              ['Ostatnia wycena', dateLabel(r.days.at(-1)!.date)],
              ['Najlepszy rok · ' + best.year, percent(best.rate, true), tone(best.rate)],
              ['Najgorszy rok · ' + worst.year, percent(worst.rate, true), tone(worst.rate)],
            ]}
          />
          <Table
            title="Roczne stopy zwrotu"
            tip="Zmiana wartości inwestycji po wyłączeniu wpływu dopłat. Pierwszy i ostatni rok obejmują tylko miesiące i dni z wybranego okresu."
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
                {a.name} ({a.symbol}) · {a.source} · aktualizacja {dateLabel(a.lastUpdated)} · notowania
                do {dateLabel(a.prices.at(-1)!.date)}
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
              {monthly
                ? 'Stopy zwrotu z raportów SEC przeliczono na indeks o wartości początkowej 100. Nie odzwierciedla on ceny jednostki ETF.'
                : item.basis === 'QUARTERLY_NAV'
                  ? 'Wyceny GLD pochodzą ze sprawozdań kwartalnych i rocznych.'
                  : r.adjusted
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
