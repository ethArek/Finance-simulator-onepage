import { useMemo, useState } from 'react'
import { Pencil, Plus, SlidersHorizontal, CalendarDays, Flag, Target } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Seg, Stats, Tip } from '../../components/ui/shared'
import Chart from '../../components/charts/LazyChart'
import { dateLabel, signed, money, num, tone, percent, period } from '../../utils/format'
import { elapsed, overview } from '../../engines/journal'
import type { Journal } from '../../schemas/plan'
import { monthLabel } from './Editor'
import { Goals, Allocation, HistoryList, type Show } from './Panels'
import { OpenCalculator } from './Calculators'
const fmt = (n: number) => money(n, 'PLN', 0)

export function Dashboard({ data, today, show }: { data: Journal; today: string; show: Show }) {
  const report = useMemo(() => overview(data), [data])
  const { current: r, previous, goal, projection, history, deadline, required, eta, timing } = report
  const last = data.entries.at(-1)!
  const [mode, switchMode] = useState(history.length > 1 ? 'plan' : 'forecast')
  const change = r.netChange
  const shift =
    timing === null
      ? 'Brak porównania'
      : !timing
        ? 'W terminie'
        : period(Math.abs(timing)) + (timing > 0 ? ' później' : ' wcześniej')
  const added = last.month === today
  const isFuture = mode === 'forecast'
  const historic = history.map((v) => ({
    x: v.month + '-01',
    actual: v.capital,
    expected: v.expected,
    assets: v.assets,
    debt: v.debt,
    net: v.net,
  }))
  const lag = elapsed(last.month, today)
  const gap = goal - r.capital
  return (
    <>
      <div className="plan-actions plan-top">
        <Button onClick={() => show({ kind: 'entry', month: added ? today : undefined })}>
          {added ? <Pencil /> : <Plus />}
          {added ? 'Edytuj miesiąc' : 'Dodaj miesiąc'}
        </Button>
        <Button variant="outline" onClick={() => show({ kind: 'settings' })}>
          <SlidersHorizontal />
          Założenia
        </Button>
      </div>
      <div className="plan-grid">
        <div className="plan-main">
          <section className="card plan-hero">
            <div className="plan-tag">
              <CalendarDays size={16} />
              {monthLabel(last.month)}
            </div>
            <div className="plan-label">
              Majątek netto
              <Tip
                label="Majątek netto"
                text="Wartość wszystkich aktywów pomniejszona o zobowiązania. Zmiana dotyczy różnicy między dwoma ostatnimi wpisami, łącznie z wpłatami."
              />
            </div>
            <div className="plan-amount">{money(r.net)}</div>
            {change !== null && (
              <span className={tone(change)}>
                {signed(change)} od {dateLabel(previous!.month + '-01', 'MM.yyyy')}
              </span>
            )}
            <div className="plan-split">
              <span>
                Kapitał FIRE<b>{money(r.capital)}</b>
              </span>
              <span>
                Postęp do FIRE<b>{percent(r.progress)}</b>
              </span>
            </div>
            <progress aria-label="Realizacja planu FIRE" value={Math.min(r.progress, 1)} max={1} />
            <div className="plan-line">
              <span>Cel {fmt(goal)}</span>
              <b>{gap <= 0 ? 'Osiągnięty' : eta ? monthLabel(eta) : 'Poza prognozą'}</b>
            </div>
          </section>
          {lag > 0 && (
            <div className="plan-reminder">
              <CalendarDays />
              <span>
                Ostatnie saldo pochodzi z {dateLabel(last.month + '-01', 'MM.yyyy')}. Dodaj wpis za
                bieżący miesiąc.
              </span>
            </div>
          )}
          <Chart
            title={
              isFuture ? 'Droga do FIRE' : mode === 'plan' ? 'Plan a wykonanie' : 'Majątek w czasie'
            }
            dates
            monthly
            rows={isFuture ? projection : historic}
            format={(n) => money(n)}
            series={
              isFuture
                ? [
                    { key: 'value', label: 'Prognoza kapitału' },
                    { key: 'goal', label: 'Cel FIRE', color: '#2ec79b', dash: true },
                  ]
                : mode === 'plan'
                  ? [
                      { key: 'actual', label: 'Kapitał FIRE' },
                      { key: 'expected', label: 'Plan', color: '#2ec79b', dash: true },
                    ]
                  : [
                      { key: 'net', label: 'Majątek netto' },
                      { key: 'assets', label: 'Aktywa' },
                      { key: 'debt', label: 'Długi', color: '#fa6a82' },
                    ]
            }
            actions={
              <Seg
                label="Widok planu"
                value={mode}
                onChange={switchMode}
                options={[
                  ['plan', 'Plan'],
                  ['net', 'Majątek'],
                  ['forecast', 'Prognoza'],
                ]}
              />
            }
          />
          <p className="note">
            {isFuture
              ? 'Prognoza w cenach ostatniego wpisu. Zakładamy dalsze wpłaty do końca wykresu i stałą realną stopę zwrotu.'
              : history.length === 1
                ? 'Dodaj kolejny miesiąc, aby zobaczyć zmianę w czasie.'
                : 'Salda nominalne. Linie łączą dostępne wpisy, także przy przerwach.'}
          </p>
          <Stats
            items={[
              [
                'Względem planu',
                signed(r.delta),
                tone(r.delta),
                'Różnica między saldem FIRE a prognozą dla tego miesiąca od pierwszego wpisu. Zmiany założeń przeliczają również punkt odniesienia.',
              ],
              [
                'Wpłaty netto',
                money(r.flow),
                tone(r.flow),
                'Wpłaty pomniejszone o wypłaty w ostatnim wpisie. Są już częścią salda.',
              ],
              [
                'Wynik FIRE w miesiącu',
                r.performance === null ? '—' : signed(r.performance),
                tone(r.performance),
                'Zmiana salda kapitału FIRE po odjęciu wpłat netto. Wymaga dwóch kolejnych miesięcy. Zmiana klasyfikacji pozycji wpływa na wynik.',
              ],
              [
                'Stopa oszczędności',
                percent(r.savings),
                tone(r.savings),
                'Dochód netto pomniejszony o wydatki i podzielony przez dochód. Dla zerowego dochodu pomijamy wskaźnik.',
              ],
              [
                'Nadwyżka',
                money(r.surplus),
                tone(r.surplus),
                'Dochód minus wydatki przed inwestowaniem.',
              ],
              [
                'Rezerwa',
                report.reserve === null ? '—' : num(report.reserve, 1) + ' mies.',
                undefined,
                'Gotówka i lokaty podzielone przez wydatki z ostatniego wpisu.',
              ],
            ]}
          />
          <section className="card plan-panel">
            <h2>
              Tempo inwestowania
              <Tip
                label="Tempo inwestowania"
                text="Porównujemy wpłaty netto z planem od pierwszego wpisu. Do średniej bierzemy najwyżej trzy kolejne miesiące po starcie, w cenach ostatniego wpisu. Pomijamy nieznane przepływy w przerwach."
              />
            </h2>
            {report.pace ? (
              <>
                <div className="plan-line">
                  <span>Wpłata według planu</span>
                  <b>{money(report.pace.planned)}</b>
                </div>
                <div className="plan-line">
                  <span>Wpłata netto w tym miesiącu</span>
                  <b>{money(r.flow)}</b>
                </div>
                <div className="plan-line">
                  <span>Średnia netto · {report.pace.count} mies.</span>
                  <b>{money(report.pace.average)}</b>
                </div>
                <div className="plan-line">
                  <span>FIRE w tym tempie</span>
                  <b>{report.pace.date ? monthLabel(report.pace.date) : 'Poza prognozą'}</b>
                </div>
                <small>
                  Wariant zakłada utrzymanie średniej wpłaty netto i jej wzrost z inflacją. Przy ujemnej
                  średniej przyjmujemy zerowe wpłaty.
                </small>
              </>
            ) : (
              <small>
                Dodaj następny wpis z kwotą wpłat i wypłat, by oszacować termin FIRE przy swoim tempie
                inwestowania.
              </small>
            )}
          </section>
          <HistoryList data={data} report={report} show={show} />
        </div>
        <div className="plan-main">
          <section className="card plan-panel">
            <h2>
              <Flag />
              Termin FIRE
            </h2>
            <div className="plan-date">
              {gap <= 0 ? 'Cel osiągnięty' : eta ? monthLabel(eta) : 'Poza prognozą'}
            </div>
            <small>Wobec prognozy startowej · {shift}</small>
            {r.months !== null && (
              <div className="plan-line">
                <span>Wiek osiągnięcia celu</span>
                <b>{num(report.targetAge!, 1)} lat</b>
              </div>
            )}
            {r.months !== null && (
              <div className="plan-line">
                <span>Pozostały czas</span>
                <b>{period(r.months)}</b>
              </div>
            )}
            <div className="plan-line">
              <span>Wybrany termin</span>
              <b>{monthLabel(deadline)}</b>
            </div>
            <div className="plan-line">
              <span>Brakuje</span>
              <b>{money(Math.max(0, gap))}</b>
            </div>
            <div className="plan-line">
              <span>
                Dochód z SWR
                <Tip
                  label="Dochód z SWR"
                  text="Miesięczna kwota wynikająca z obecnego kapitału i rocznej stopy wypłat. Nie uwzględnia podatku ani ryzyka wyczerpania środków."
                />
              </span>
              <b>{money(report.passive)}</b>
            </div>
            <div className="plan-line">
              <span>Kolejna wpłata</span>
              <b>{money(report.nextPayment)}</b>
            </div>
            <div className="plan-line">
              <span>
                Wymagana wpłata
                <Tip
                  label="Wymagana wpłata"
                  text="Wpłata w cenach ostatniego wpisu, która przy wzroście o inflację pozwoli osiągnąć cel w wybranym terminie. Wpłacasz na koniec miesiąca."
                />
              </span>
              <b>{required === null ? 'Termin minął' : money(required)}</b>
            </div>
            {required !== null && required > data.settings.payment * r.scale + 0.005 && (
              <p className="plan-reminder">
                Do planowanej wpłaty dodaj {money(required - data.settings.payment * r.scale)}{' '}
                miesięcznie w cenach ostatniego wpisu, aby zdążyć przy tych założeniach.
              </p>
            )}
            {report.nextPayment > r.surplus && (last.income > 0 || last.expenses > 0) && (
              <p className="negative">
                Planowana wpłata przekracza ostatnią nadwyżkę o {money(report.nextPayment - r.surplus)}.
              </p>
            )}
            <small>
              Cel to 12 miesięcznych wydatków podzielonych przez SWR ({num(data.settings.swr)}%).
              Wliczamy wybrane aktywa. Długi pomniejszają majątek netto. Raty uwzględnij w wydatkach.
              Prognoza pomija podatki i zmienność.
            </small>
          </section>
          <section className="card plan-panel">
            <h2>
              <Target />
              Etapy FIRE
            </h2>
            {[0.25, 0.5, 0.75, 1].map((fraction) => {
              const first = history.find((r) => r.progress >= fraction)
              return (
                <div key={fraction} className="plan-line">
                  <span>
                    {fraction * 100}% · {fmt(goal * fraction)}
                  </span>
                  <b>
                    {first
                      ? '✓ ' + dateLabel(first.month + '-01', 'MM.yyyy')
                      : 'Brakuje ' + fmt(Math.max(0, goal * fraction - r.capital))}
                  </b>
                </div>
              )
            })}
            <small>Pierwszy wpis powyżej danego progu lub aktualna brakująca kwota.</small>
          </section>
          <Goals report={report} show={show} />
          <Allocation data={data} />
          <OpenCalculator report={report} data={data} />
        </div>
      </div>
    </>
  )
}
