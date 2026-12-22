import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Calculator, Hero } from '../../components/layout/Calculator'
import { Seg, Stats, Table } from '../../components/ui/shared'
import { useStore, defaults } from '../../stores'
import { useHistory } from '../../hooks/useHistory'
import { money, percent, num, tone, dateLabel } from '../../utils/format'
import Inflation from './Inflation'
import { HistoryForm, iso } from './Form'
import type { Point, Series } from '../../components/charts/Chart'
import type { Summary } from '../../types'
import { Button } from '../../components/ui/button'
import Chart from '../../components/charts/LazyChart'
export default function History() {
  const p = useStore((s) => s.HISTORICAL)
  const { cached, all, custom, currency, assets, results, error, loading } = useHistory(p)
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
    r && !loading && !error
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
  const mismatch =
    new Set(results.map(({ result: v }) => [v.days[0].date, v.days.at(-1)?.date, v.capital].join()))
      .size > 1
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
            <span className="asof">
              Wycena {dateLabel(r.days.at(-1)!.date)}
              {r.fxDate && ' · kurs ' + dateLabel(r.fxDate)}
              {cached && ' · kopia offline'}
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
                  : [
                      ...series,
                      {
                        key: 'capital',
                        label: mismatch ? 'Wpłaty · ' + item.symbol : 'Suma wpłat',
                        color: '#9aa9c3',
                        dash: true,
                      },
                    ]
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
          {assets.some((a) => a.prices.length < 10) && (
            <p className="notice">
              Bardzo krótka historia. Wyniki roczne przeliczone z kilku obserwacji mogą być mylące.
            </p>
          )}
          {mismatch && (
            <p className="notice">
              Różne okresy lub wpłaty. Linia wpłat dotyczy wybranej serii. Ustaw wspólny okres w
              parametrach i sprawdź daty zakupów.
            </p>
          )}
          {results.some((s) => s.result.stale) && (
            <p className="notice">
              Luka w kursach przekracza 7 dni. Wyniki mogą być zniekształcone. Skróć okres lub odśwież
              dane.
            </p>
          )}
          {results.some((s) => s.result.missingAdjusted) && (
            <p className="notice">
              Niepełne ceny skorygowane. Użyto zwykłych cen i dostępnych dywidend w całej niepełnej
              serii.
            </p>
          )}
          {results
            .filter((a) => a.result.pending > 0)
            .map((a) => (
              <p className="notice" key={a.name}>
                {a.name} · oczekuje na zakup {fmt(a.result.pending)}. Kwota poza wynikiem z powodu braku
                kolejnej wyceny.
              </p>
            ))}
          {r.allocation && (
            <section className="card toolbox">
              <h2>Skład portfela</h2>
              <div className="allocation">
                <div
                  className="ring"
                  style={{
                    background:
                      'conic-gradient(' +
                      r.allocation
                        .map(
                          (_, i) =>
                            ['#9167fb', '#10b981', '#edab39', '#4898f5'][i] +
                            ' ' +
                            (100 * r.allocation!.slice(0, i).reduce((s, t) => s + t.value, 0)) /
                              r.value +
                            '% ' +
                            (100 * r.allocation!.slice(0, i + 1).reduce((s, t) => s + t.value, 0)) /
                              r.value +
                            '%',
                        )
                        .join() +
                      ')',
                  }}
                />
                <div>
                  {r.allocation.map((a, i) => (
                    <p key={a.symbol}>
                      <b
                        style={{
                          borderLeft: '4px solid ' + ['#9167fb', '#10b981', '#edab39', '#4898f5'][i],
                          paddingLeft: 8,
                        }}
                      >
                        {a.symbol}
                      </b>{' '}
                      · {a.weight}% → {percent(a.value / r.value)} · {fmt(a.value)}
                    </p>
                  ))}
                </div>
              </div>
              <p className="note">
                Cel → udział końcowy. Kupujemy tylko na wspólnych sesjach. Prowizje za przywrócenie wag
                wyniosły {fmt(r.rebalanceFees ?? 0)}.
              </p>
            </section>
          )}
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
                  <b>GLD i SLV · metale</b> · Kwartalna wycena aktywów netto na jednostkę. Wpłaty z
                  kwartału są inwestowane razem na jego koniec.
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
              ['Po sprzedaży netto', fmt(r.value - r.tax)],
              r.allocation
                ? ['Liczba aktywów', r.allocation.length]
                : monthly
                  ? ['Dane', 'Miesięczne']
                  : [
                      'Śr. cena zakupu',
                      fmt(r.average),
                      undefined,
                      'Suma wpłat po potrąceniu prowizji podzielona przez końcową liczbę jednostek. Reinwestycja dywidend może obniżyć tę średnią.',
                    ],
              r.allocation
                ? ['Wspólne wyceny', r.days.length]
                : monthly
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
              [
                'Najlepszy rok · ' + (best?.year ?? '—'),
                percent(best?.rate ?? null, true),
                tone(best?.rate ?? null),
              ],
              [
                'Najgorszy rok · ' + (worst?.year ?? '—'),
                percent(worst?.rate ?? null, true),
                tone(worst?.rate ?? null),
              ],
            ]}
          />
          <Table
            title="Wykaz wpłat i zakupów"
            tip="Data planowana i pierwsza dostępna sesja. Jednostki przy korektach w przeliczeniu na koniec okresu. Dla portfela pokazujemy łączną wpłatę, a dla indeksów zwrotu nie znamy rzeczywistej liczby jednostek."
            heads={['Plan', 'Zakup', 'Wpłata', 'Prowizja', 'Kurs', 'Jednostki']}
            rows={r.trades.map((t) => [
              t.planned,
              t.date,
              fmt(t.amount),
              fmt(t.fee),
              r.allocation || p.portfolio ? '—' : num(t.fx, 6),
              monthly || r.allocation ? '—' : num(t.units, 6),
            ])}
            raw={r.trades.map((t) => [
              t.planned,
              t.date,
              t.amount,
              t.fee,
              p.portfolio ? '' : t.fx,
              monthly || r.allocation ? '' : t.units,
            ])}
          />
          <Table
            title="Roczne stopy zwrotu"
            tip="Zmiana wartości inwestycji po wyłączeniu wpływu dopłat. Pierwszy i ostatni rok obejmują tylko miesiące i dni z wybranego okresu."
            heads={['Rok', 'Zwrot w okresie (%)']}
            raw={r.years.map((y) => [y.year, y.rate * 100])}
            rows={r.years.map((y) => [y.year, percent(y.rate, true)])}
          />
          {currency === 'PLN' && <Inflation result={r} />}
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
              {p.portfolio
                ? 'Jeden budżet dzielony według wag.'
                : 'Każde aktywo otrzymuje osobny budżet.'}{' '}
              Portfel i stopy zwrotu są przed podatkiem przy sprzedaży.{' '}
              {monthly
                ? 'Stopy zwrotu z raportów SEC przeliczono na indeks o wartości początkowej 100. Nie odzwierciedla on ceny jednostki ETF.'
                : item.basis === 'QUARTERLY_NAV'
                  ? 'Wyceny metali pochodzą ze sprawozdań kwartalnych i rocznych.'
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
