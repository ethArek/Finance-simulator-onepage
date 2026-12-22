import { useMemo, useState } from 'react'
import { project, solveGoal, deposit } from '../../engines/compoundInterest'
import { Field, Choice } from '../../components/forms/fields'
import { Stats, Table } from '../../components/ui/shared'
import { Button } from '../../components/ui/button'
import { money, num } from '../../utils/format'
import { useStore } from '../../stores'
import type { Compound } from '../../types'
import Chart from '../../components/charts/LazyChart'
type Props = { p: Compound; set: (patch: Partial<Compound>) => void }
export function Tools({ p, set }: Props) {
  const list = p.events ?? []
  return (
    <details className="advanced">
      <summary>Zdarzenia, koszty i konto</summary>
      <div className="toolbox">
        <Field
          label="Koszt roczny (TER)"
          suffix="%"
          max={10}
          step={0.05}
          range={5}
          value={p.ter ?? 0}
          set={(ter) => set({ ter })}
          tip="Koszt jest potrącany co miesiąc. Wpisz 0, jeśli zakładana stopa już uwzględnia opłaty funduszu."
        />
        <Choice
          label="Rodzaj konta"
          value={p.account ?? 'standard'}
          set={(account) => set({ account })}
          options={[
            ['standard', 'Zwykłe'],
            ['ike', 'IKE'],
            ['ikze', 'IKZE'],
          ]}
        />
        {p.account && p.account !== 'standard' && (
          <>
            <p className="note">
              Zakładamy spełnienie warunków preferencyjnej wypłaty. IKE bez podatku, IKZE z ryczałtem 10%
              od całej wypłaty. Kapitał początkowy to środki zgromadzone wcześniej. Bez wcześniejszych
              zwrotów.
            </p>
            <Field
              label="Roczny limit wpłat"
              value={p.limit ?? 0}
              set={(limit) => set({ limit })}
              tip="Wpisz limit właściwy dla danego roku i rodzaju działalności. Przyjmujemy tę samą kwotę na kolejne lata. Zero wyłącza kontrolę i ulgę."
            />
            {p.account === 'ikze' && (
              <Field
                label="Stawka PIT do ulgi"
                suffix="%"
                max={50}
                value={p.bracket ?? 12}
                set={(bracket) => set({ bracket })}
              />
            )}
          </>
        )}
        <h3>Harmonogram zmian</h3>
        <p className="note">
          Miesiąc 1 oznacza początek symulacji. Kwoty powtarzają się w każdym miesiącu zakresu. Przy
          nakładających się stopach wygrywa ostatnia.
        </p>
        {list.map((e, i) => {
          const change = (x: Partial<typeof e>) =>
            set({ events: list.map((a, j) => (i === j ? { ...a, ...x } : a)) })
          return (
            <div key={i} className="event toolbox">
              <select
                aria-label={'Zdarzenie ' + (i + 1)}
                className="box"
                value={e.kind}
                onChange={(v) => change({ kind: v.target.value as typeof e.kind })}
              >
                <option value="add">Dopłata na początku</option>
                <option value="withdraw">Wypłata brutto na końcu</option>
                <option value="pause">Przerwa we wpłatach</option>
                <option value="rate">Zmiana rocznej stopy</option>
              </select>
              <div className="dates">
                <Field
                  label="Od mies."
                  suffix=""
                  integer
                  min={1}
                  max={p.years * 12}
                  value={e.from}
                  set={(from) => change({ from, to: Math.max(from, e.to) })}
                />
                <Field
                  label="Do mies."
                  suffix=""
                  integer
                  min={e.from}
                  max={Math.max(e.from, p.years * 12)}
                  value={e.to}
                  set={(to) => change({ to })}
                />
              </div>
              {e.to > p.years * 12 && <p className="note">Część zakresu wypada poza symulacją.</p>}
              {e.kind === 'rate' ? (
                <Field
                  label="Nowa stopa"
                  suffix="%"
                  min={-50}
                  max={50}
                  value={e.rate}
                  set={(rate) => change({ rate })}
                />
              ) : e.kind !== 'pause' ? (
                <Field label="Kwota" value={e.amount} set={(amount) => change({ amount })} />
              ) : null}
              <Button variant="outline" onClick={() => set({ events: list.filter((_, j) => i !== j) })}>
                Usuń zdarzenie
              </Button>
            </div>
          )
        })}
        <Button
          variant="outline"
          disabled={list.length >= 60}
          onClick={() =>
            set({ events: [...list, { kind: 'add', from: 1, to: 1, rate: p.rate, amount: 1000 }] })
          }
        >
          Dodaj zdarzenie
        </Button>
      </div>
    </details>
  )
}
export function Reverse({ p, set }: Props) {
  const [active, toggle] = useState(false)
  const values = useMemo(
    () => (active ? (['payment', 'initial', 'rate'] as const).map((k) => solveGoal(p, k)) : []),
    [p, active],
  )
  const fire = useStore((s) => s.FIRE)
  const surplus = fire.income - fire.expenses
  return (
    <details className="card" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Kalkulator odwrotny</summary>
      <div className="toolbox">
        <Field
          label="Cel w dzisiejszych cenach po podatku"
          value={p.goal ?? 1e6}
          set={(goal) => set({ goal })}
          range={5e6}
          step={10000}
        />
        <p className="note">
          Horyzont wynosi {p.years} lat. Każdy wariant zmienia tylko jeden parametr. Uwzględniamy pełne
          wypłaty z harmonogramu. Limity kont sprawdź po zastosowaniu.
        </p>
        {values.map((v, i) => (
          <div className="result-row" key={i}>
            <span>
              {['Miesięczna wpłata', 'Kapitał początkowy', 'Roczna stopa zwrotu'][i]}
              <strong>{v === null ? 'Poza zakresem' : i === 2 ? num(v) + '%' : money(v)}</strong>
            </span>
            {v !== null && (
              <Button variant="outline" onClick={() => set({ [['payment', 'initial', 'rate'][i]]: v })}>
                Zastosuj
              </Button>
            )}
          </div>
        ))}
        {values[0] != null && (
          <p className="note">
            Po wymaganej wpłacie z miesięcznej nadwyżki z FIRE pozostałoby {money(surplus - values[0])}.
          </p>
        )}
        <Button
          onClick={() => {
            useStore.getState().open({
              type: 'FIRE',
              params: {
                ...fire,
                initial: p.initial,
                payment: p.payment,
                auto: false,
                rate: p.rate,
                inflation: p.inflation,
              },
            })
          }}
        >
          Przenieś do FIRE
        </Button>
        <small>
          Przenosisz kapitał, początkową wpłatę miesięczną, stopę i inflację. FIRE stosuje własną
          kapitalizację i stałe wpłaty realne.
        </small>
      </div>
    </details>
  )
}
export function Delays({ p }: { p: Compound }) {
  const rows = useMemo(
    () =>
      [0, 5, 10]
        .filter((delay) => delay < p.years)
        .map((delay) => {
          const end = project({
            ...p,
            years: p.years - delay,
            events: p.events
              ?.filter((e) => e.to > delay * 12)
              .map((e) => ({ ...e, from: Math.max(1, e.from - delay * 12), to: e.to - delay * 12 })),
          }).end
          return [
            delay ? 'Za ' + delay + ' lat' : 'Dzisiaj',
            money(end.capital),
            money(end.netValue),
            money(end.netValue / (1 + p.inflation / 100) ** p.years),
          ]
        }),
    [p],
  )
  return (
    <Table
      title="Koszt odłożenia startu"
      heads={['Start', 'Wpłaty', 'Netto', 'Realnie netto']}
      rows={rows}
      tip="Wspólny termin końca. Kapitał czeka bez odsetek, a regularne wpłaty i ich wzrost zaczynają się później. Warianty 5 i 10 lat wymagają dłuższego horyzontu."
    />
  )
}
export function Bonds() {
  const [first, F] = useState(5),
    [margin, M] = useState(1.5),
    [inflation, I] = useState(3),
    [principal, P] = useState(10000),
    [years, Y] = useState(10),
    [fixed, T] = useState(4.5),
    [bank, B] = useState(4)
  const series = (['EDO', 'COI', 'TOS', 'Lokata'] as const).map((key) => ({
    key,
    label: key,
    values: deposit(
      principal,
      years,
      key === 'Lokata' ? bank : key === 'TOS' ? fixed : first,
      margin,
      inflation,
      key,
    ),
  }))
  return (
    <details className="card">
      <summary>Obligacje detaliczne i lokata</summary>
      <div className="toolbox">
        <p className="note">
          Oddzielna symulacja przykładowa. Wpisz stawki swojej oferty. Zakup jednorazowy i odnawianie na
          identycznych warunkach, bez premii, opłat i zaokrąglania liczby obligacji. Podatek 19%.
        </p>
        <div className="form-grid">
          <Field label="Kwota inwestycji" value={principal} set={P} />
          <Field label="Okres" min={1} max={50} integer suffix="lat" value={years} set={Y} />
          <Field label="EDO i COI · pierwszy rok" suffix="%" value={first} max={50} set={F} />
          <Field label="Marża od 2. roku" suffix="p.p." value={margin} set={M} max={20} />
          <Field label="Inflacja" suffix="%" value={inflation} min={-10} max={30} set={I} />
          <Field label="TOS · stałe" suffix="%" value={fixed} set={T} max={50} />
          <Field label="Lokata roczna" suffix="%" max={50} value={bank} set={B} />
        </div>
        <Stats items={series.map((s) => [s.key + ' netto', money(s.values.at(-1)!.value)])} />
        <Chart
          title="Po podatku"
          series={series}
          format={(v) => money(v)}
          rows={Array.from({ length: years + 1 }, (_, i) => ({
            x: 'Rok ' + i,
            ...Object.fromEntries(series.map((s) => [s.key, i ? s.values[i - 1].value : principal])),
          }))}
        />
        <Table
          title="Wynik końcowy"
          open
          heads={['Produkt', 'Podatek', 'Realnie netto', 'Kupony netto']}
          rows={series.map((s) => {
            const r = s.values.at(-1)!
            return [
              s.key,
              money(r.tax),
              money(r.value / (1 + inflation / 100) ** years),
              money(r.coupons),
            ]
          })}
        />
        <p className="note">
          EDO kapitalizuje rocznie przez 10 lat, COI przez 4 lata wypłaca odsetki do gotówki. Po
          pierwszym roku obie serie stosują marżę plus dodatnią inflację. TOS kapitalizuje przez 3 lata.
          Uwzględniamy szacowany podatek również przed wykupem.
        </p>
      </div>
    </details>
  )
}
