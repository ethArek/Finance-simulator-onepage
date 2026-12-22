import { useMemo } from 'react'
import { Calculator, Hero } from '../../components/layout/Calculator'
import { Field, Toggle } from '../../components/forms/fields'
import { Stats, Table } from '../../components/ui/shared'
import { useStore } from '../../stores'
import { plan, realReturn } from '../../engines/fire'
import type { Fire } from '../../types'
import { money, percent, period, num } from '../../utils/format'
import Chart from '../../components/charts/LazyChart'
export default function FireView() {
  const p = useStore((s) => s.FIRE)
  const set = (patch: Partial<Fire>) =>
    useStore.setState({
      FIRE: { ...p, ...patch, coastAge: Math.max(patch.age ?? p.age, patch.coastAge ?? p.coastAge) },
    })
  const r = useMemo(() => {
    const now = new Date()
    return plan(p, now.getFullYear(), now.getMonth())
  }, [p])
  const summary = {
    value: r.goal,
    currency: 'PLN' as const,
    capital: p.initial,
    label: 'Cel FIRE',
    detail: 'Do celu · ' + period(r.months),
  }
  const swrTip = `SWR to część kapitału, którą planujesz wypłacić w pierwszym roku. Przy ${percent(p.swr / 100)} z każdego 1 mln zł przypada ${money((1000000 * p.swr) / 1200)} miesięcznie. Kolejne wypłaty zachowują siłę nabywczą. Portfel może się wyczerpać.`
  const tips: Partial<Record<keyof Fire, string>> = {
    target:
      'Miesięczny budżet po zakończeniu pracy w dzisiejszych cenach. Na jego podstawie wyliczamy potrzebny kapitał i późniejsze wypłaty.',
    rate: `Zakładany roczny zwrot przed inflacją w okresie oszczędzania. Po uwzględnieniu inflacji wynosi ${percent(realReturn(p.rate, p.inflation))} rocznie.`,
    retirementRate: `Roczny zwrot z kapitału, który pozostaje zainwestowany po osiągnięciu FIRE. Po uwzględnieniu inflacji wynosi ${percent(realReturn(p.retirementRate, p.inflation))} rocznie.`,
    inflation:
      'Zakładany roczny wzrost cen. Pokazujemy kwoty w dzisiejszych cenach, więc zakładamy, że wpłaty i wypłaty rosną wraz z cenami.',
    swr: swrTip,
    coastAge: `W tym wieku chcesz osiągnąć standardowy cel bez nowych wpłat. Przy tych założeniach potrzebujesz dziś ${money(r.variants.Coast.goal)}, aby sam wzrost portfela wystarczył.`,
    duration:
      'Liczba lat wypłat od osiągnięcia celu. Zmienia okres, w którym sprawdzamy, czy wystarczy pieniędzy. Sam cel zależy od wydatków i SWR.',
  }
  function field(
    key: Exclude<keyof Fire, 'auto'>,
    label: string,
    range: number,
    min = 0,
    max = 1e10,
    suffix = 'zł',
    step = 100,
  ) {
    return (
      <Field
        label={label}
        tip={tips[key]}
        value={p[key]}
        set={(v) => set({ [key]: v })}
        suffix={suffix}
        min={min}
        max={max}
        range={range}
        step={step}
        integer={suffix === 'lat'}
      />
    )
  }
  const form = (
    <>
      {field('age', 'Obecny wiek', 100, 1, 100, 'lat', 1)}
      {field('initial', 'Obecny kapitał', 1000000, 0, 1e10, 'zł', 5000)}
      {field('income', 'Miesięczny dochód netto', 30000)}
      {field('expenses', 'Miesięczne wydatki', 20000)}
      {field('target', 'Wydatki na emeryturze', 20000, 1)}
      <Toggle
        label="Inwestuj całą nadwyżkę"
        tip="Inwestujesz różnicę między dochodem a wydatkami. Gdy miesięczne saldo jest ujemne, przyjmujemy zerową wpłatę."
        value={p.auto}
        set={(auto) => set({ auto })}
      />
      {!p.auto && field('payment', 'Miesięczna inwestycja', 20000)}
      {field('rate', 'Zwrot podczas akumulacji', 50, -50, 50, '%', 0.1)}
      {field('retirementRate', 'Zwrot podczas wypłat', 50, -50, 50, '%', 0.1)}
      {field('inflation', 'Inflacja', 30, -10, 30, '%', 0.1)}
      {field('swr', 'Roczna stopa wypłat (SWR)', 6, 2.5, 6, '%', 0.1)}
      {field('coastAge', 'Wiek docelowy Coast FIRE', 100, p.age, 100, 'lat', 1)}
      {field('duration', 'Okres wypłat', 50, 30, 50, 'lat', 1)}
    </>
  )
  return (
    <Calculator
      sim={{ type: 'FIRE', params: p }}
      form={form}
      summary={summary}
      hero={
        <Hero
          summary={summary}
          tip={`Aby pokryć wydatki bez pracy, potrzebujesz ${money(r.goal)} w dzisiejszych cenach. To roczne wydatki (${money(p.target * 12)}) podzielone przez stopę wypłat (${percent(p.swr / 100)}). Masz już ${percent(r.progress)} celu.`}
          gain={r.progress}
          badge={percent(r.progress)}
        >
          <span>
            Do celu <b>{period(r.months)}</b>
          </span>
          <span>
            Brakuje <b>{money(r.gap)}</b>
          </span>
          <progress aria-label="Realizacja celu" max={1} value={Math.min(1, r.progress)} />
        </Hero>
      }
      chart={
        <Chart
          title="Droga do FIRE"
          series={[
            { key: 'building', label: 'Akumulacja' },
            { key: 'spending', label: 'Wypłaty' },
          ]}
          reference={r.goal}
          format={(v) => money(v)}
          rows={r.points.map((pt) => ({
            ...pt,
            x: num(p.age + pt.month / 12, pt.month % 12 ? 1 : 0) + ' lat',
          }))}
        />
      }
    >
      {r.surplus < 0 ? (
        <p className="notice negative">
          Ujemne saldo miesięczne. Brakuje {money(-r.surplus)} przed inwestycjami.
        </p>
      ) : (
        r.payment > r.surplus && (
          <p className="notice negative">Wpłata przekracza nadwyżkę miesięczną.</p>
        )
      )}
      {r.depletion !== null && (
        <p className="notice negative">Ryzyko wyczerpania portfela w wieku {num(r.depletion, 1)} lat.</p>
      )}
      {r.months === null && (
        <p className="notice">Cel nieosiągalny do 120. roku życia przy tych założeniach.</p>
      )}
      <Stats
        items={[
          [
            'Wiek FIRE',
            r.age === null ? '—' : num(r.age, 1) + ' lat',
            undefined,
            'Wiek osiągnięcia standardowego celu. Część dziesiętna oznacza ułamek roku, np. 45,5 to 45 lat i 6 miesięcy.',
          ],
          ['Rok FIRE', r.year ?? '—'],
          [
            'Stopa oszczędności',
            percent(r.savings),
            undefined,
            'Część dochodu netto, która zostaje po opłaceniu wydatków, nawet jeśli inwestujesz tylko część nadwyżki. Przy zerowym dochodzie wskaźnik jest nieokreślony.',
          ],
          [
            'Dochód pasywny / mies.',
            money(r.passive),
            undefined,
            `Szacowana miesięczna wypłata z obecnego kapitału (${money(p.initial)}) przy stopie ${percent(p.swr / 100)} rocznie. Może wymagać sprzedaży części inwestycji.`,
          ],
          ['Wpłata / mies.', money(r.payment)],
          [
            'Saldo / mies.',
            money(r.surplus),
            undefined,
            'Dochód netto pomniejszony o bieżące wydatki, przed odjęciem wpłaty na inwestycje.',
          ],
        ]}
      />
      <Table
        open
        title="Warianty FIRE"
        tip="Lean zakłada 75% planowanych wydatków, Standard 100%, a Fat 150%. Coast pokazuje, ile trzeba mieć dziś, by osiągnąć standardowy cel w wybranym wieku bez dalszych wpłat."
        heads={['Wariant', 'Cel', 'Realizacja', 'Do celu']}
        rows={Object.entries(r.variants).map(([k, v]) => [
          k + ' FIRE',
          money(v.goal),
          percent(v.progress),
          period(v.months),
        ])}
      />
      <p className="note">
        Coast FIRE to kwota potrzebna dziś, aby bez kolejnych wpłat osiągnąć standardowy cel w wieku{' '}
        {Math.max(p.age, p.coastAge)} lat. Termin w tabeli dotyczy osiągnięcia dzisiejszego progu.
      </p>
      <Table
        open
        title="Analiza wrażliwości"
        tip="Każdy wiersz zmienia jedno założenie względem bieżącego planu. Brak porównania oznacza, że w co najmniej jednym wariancie cel jest poza horyzontem symulacji."
        heads={['Zmiana', 'Różnica w terminie FIRE']}
        rows={r.sensitivity.map(({ label, delta }) => [
          label,
          delta === null
            ? 'Brak porównania'
            : delta === 0
              ? 'Bez zmian'
              : period(Math.abs(delta)) + (delta > 0 ? ' później' : ' wcześniej'),
        ])}
      />
      <p className="note">
        Wyniki w dzisiejszych cenach. Oszczędności z cięcia wydatków trafiają na inwestycje. Model
        zakłada stałe realne wpłaty i wypłaty na koniec miesiąca.
      </p>
    </Calculator>
  )
}
