import { useMemo } from 'react'
import { Calculator, Hero } from '../../components/layout/Calculator'
import { Field, Toggle } from '../../components/forms/fields'
import { Stats, Table } from '../../components/ui/shared'
import { useStore } from '../../stores'
import Monte from '../../components/charts/Monte'
import { Choice } from '../../components/forms/fields'
import { plan, realReturn, required } from '../../engines/fire'
import type { Fire } from '../../types'
import { money, percent, period, num } from '../../utils/format'
import Chart from '../../components/charts/LazyChart'
export default function FireView() {
  const p = useStore((s) => s.FIRE)
  const set = (patch: Partial<Fire>) =>
    useStore.setState({
      FIRE: {
        ...p,
        ...patch,
        ...(patch.age
          ? {
              retirementAge: Math.max(patch.age, p.retirementAge ?? 45),
              life: Math.max(patch.age + 1, p.life ?? 100),
            }
          : {}),
        coastAge: Math.max(patch.age ?? p.age, patch.coastAge ?? p.coastAge),
      },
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
      'Liczba lat wypłat od osiągnięcia celu. Zmienia okres, w którym sprawdzamy, czy wystarczy pieniędzy. Przy regule SWR cel zależy od wydatków i SWR.',
  }
  function field(
    key: Exclude<keyof Fire, 'auto' | 'spendMode'>,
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
        value={
          p[key] ??
          (
            {
              lowerAge: 60,
              pensionAge: 65,
              stopWork: 65,
              life: 100,
              retirementAge: Math.max(p.age, 45),
            } as Partial<Record<typeof key, number>>
          )[key] ??
          0
        }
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
      <Choice
        label="Strategia wypłat"
        value={p.spendMode ?? 'swr'}
        options={[
          ['swr', 'SWR'],
          ['keep', 'Zachowaj'],
          ['use', 'Wykorzystaj'],
        ]}
        set={(spendMode) => set({ spendMode })}
        tip="SWR stosuje wybraną stopę wypłat. Zachowaj dąży do utrzymania realnego kapitału na koniec okresu, a Wykorzystaj planuje zejście do zera w wybranym wieku."
      />
      {p.spendMode === 'use'
        ? field('life', 'Wiek końcowy', 120, p.age + 1, 120, 'lat', 1)
        : field('duration', 'Okres wypłat', 50, 30, 50, 'lat', 1)}
      {field('retirementAge', 'Chcę osiągnąć FIRE w wieku', 120, p.age, 120, 'lat', 1)}
      <details className="advanced">
        <summary>ZUS i dodatkowe dochody</summary>
        <div className="toolbox">
          <small>
            Miesięcznie netto w dzisiejszych cenach, po przejściu na FIRE. Nadwyżka ponad wydatki
            pozostaje poza portfelem.
          </small>
          {field('pension', 'Emerytura z ZUS', 15000)}
          {field('pensionAge', 'Wiek rozpoczęcia emerytury', 100, 1, 120, 'lat', 1)}
          {field('rent', 'Najem', 15000)}
          {field('business', 'Działalność', 20000)}
          {field('other', 'Pozostałe dochody', 15000)}
          {field('work', 'Praca na część etatu', 15000)}
          {field('stopWork', 'Wiek zakończenia pracy', 100, 1, 120, 'lat', 1)}
          {field('lowerBy', 'Spadek wydatków po spłacie kredytu', 10000)}
          {field('lowerAge', 'Wiek obniżenia wydatków', 120, 1, 120, 'lat', 1)}
        </div>
      </details>
    </>
  )
  return (
    <Calculator
      sim={{ type: 'FIRE', params: p }}
      form={form}
      summary={
        Number.isFinite(r.goal) && !(p.spendMode === 'use' && (p.life ?? 100) <= p.age)
          ? summary
          : undefined
      }
      hero={
        !Number.isFinite(r.goal) || (p.spendMode === 'use' && (p.life ?? 100) <= p.age) ? (
          <p className="notice">
            Sprawdź wiek końcowy. Zachowanie kapitału przy wypłatach wymaga dodatniego realnego zwrotu.
          </p>
        ) : (
          <Hero
            summary={summary}
            tip={
              p.lowerBy ||
              p.pension ||
              p.work ||
              p.rent ||
              p.other ||
              p.business ||
              (p.spendMode && p.spendMode !== 'swr')
                ? 'Wartość potrzebna w momencie przejścia na FIRE po uwzględnieniu dodatkowych dochodów i wybranej strategii wypłat.'
                : `Aby pokryć wydatki bez pracy, potrzebujesz ${money(r.goal)} w dzisiejszych cenach. To roczne wydatki (${money(p.target * 12)}) podzielone przez stopę wypłat (${percent(p.swr / 100)}). Masz już ${percent(r.progress)} celu.`
            }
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
        )
      }
      chart={
        <Chart
          title="Droga do FIRE"
          series={[
            { key: 'building', label: 'Akumulacja' },
            { key: 'spending', label: 'Wypłaty' },
          ]}
          reference={Number.isFinite(r.goal) ? r.goal : undefined}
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
      {r.months === null && <p className="notice">Cel poza horyzontem przy tych założeniach.</p>}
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
            'Potrzebna wpłata do ' + (p.retirementAge ?? Math.max(p.age, 45)) + ' lat',
            Number.isFinite(required(p)) ? money(required(p)) : 'Poza zakresem',
            undefined,
            'Miesięczna inwestycja w dzisiejszych cenach potrzebna do osiągnięcia niezależności w wybranym wieku.',
          ],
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
        tip="Lean zakłada 75% wydatków, Standard 100%, Chubby 125%, Fat 150%. Barista dolicza pracę na część etatu (domyślnie 2 000 zł). Coast pokazuje, ile trzeba mieć dziś, by osiągnąć standardowy cel w wybranym wieku bez dalszych wpłat."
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
        {Math.max(p.age, p.coastAge)} lat. Termin uwzględnia coraz krótszy czas do tego wieku. Barista
        zakłada dochód z pracy {money(p.work || 2000)} miesięcznie do {p.stopWork ?? 65} lat. Przy ZUS
        finansujemy też okres przed pierwszą emeryturą.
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
      {r.months !== null && (
        <Table
          title="Testy odporności"
          open
          heads={['Scenariusz', 'Saldo końcowe', 'Wyczerpanie']}
          rows={r.shocks.map(({ label, result }) => [
            label,
            money(result?.balance ?? 0),
            result?.depletion ? num(result.depletion, 1) + ' lat' : 'Brak',
          ])}
          tip="Warianty zaczynają się w bazowym terminie FIRE. Spadek jest jednorazowy. Symulacja utrzymuje realny budżet wypłat."
        />
      )}
      <Monte model="fire" params={p} />
      <p className="note">
        Wyniki w dzisiejszych cenach. Oszczędności z cięcia wydatków trafiają na inwestycje. Model
        zakłada stałe realne wpłaty i wypłaty na koniec miesiąca.
      </p>
    </Calculator>
  )
}
