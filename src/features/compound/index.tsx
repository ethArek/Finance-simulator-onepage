import { Tools, Reverse, Delays, Bonds } from './Tools'
import Monte from '../../components/charts/Monte'
import { useMemo } from 'react'
import { Calculator, Hero } from '../../components/layout/Calculator'
import { Choice, Field, Tax } from '../../components/forms/fields'
import { Seg, Stats, Table } from '../../components/ui/shared'
import { useStore } from '../../stores'
import { project } from '../../engines/compoundInterest'
import type { Compound } from '../../types'
import { money, percent, period, tone } from '../../utils/format'
import Chart from '../../components/charts/LazyChart'
export default function Capital() {
  const p = useStore((s) => s.COMPOUND)
  const set = (patch: Partial<Compound>) => useStore.setState({ COMPOUND: { ...p, ...patch } })
  const real = !!p.real,
    mode = real ? 'real' : 'nominal'
  const change = (v: string) => set({ real: v === 'real' })
  const [low, base, high] = useMemo(
    () => [-p.spread, 0, p.spread].map((offset) => project(p, offset)),
    [p],
  )
  const r = base.end,
    key = real ? 'real' : 'value',
    capital = real ? 'realCapital' : 'capital',
    gain = real ? 'realGain' : 'interest'
  const summary = {
    value: r[key],
    currency: 'PLN' as const,
    capital: r[capital],
    label: real ? 'Realna wartość portfela' : 'Wartość portfela',
    detail:
      p.years +
      ' lat · ' +
      p.rate +
      '% rocznie' +
      (real ? ' · realnie' : '') +
      (p.account && p.account !== 'standard' ? ' · ' + p.account.toUpperCase() : ''),
  }
  const nominalTip =
    'Tyle wyniesie wartość portfela na koniec symulacji przed podatkiem, bez korekty o inflację.'
  const realTip = `Za końcowe ${money(r.value)} kupisz tyle, co dziś za ${money(r.real)}. To wartość przed podatkiem przy założonej inflacji ${percent(p.inflation / 100)} rocznie.`
  const gainTip = r.withdrawn
    ? `Wynik uwzględnia wypłaty w dzisiejszych cenach, łącznie ${money(r.realWithdrawn)} brutto. Wykres pokazuje saldo po wypłatach.`
    : `W dzisiejszych cenach portfel jest wart ${money(r.real)}, a suma wpłat to ${money(r.realCapital)}. Różnica wynosi ${money(r.realGain)} przed podatkiem. Każdą wpłatę przeliczamy według jej daty.`
  const interestTip =
    'Wartość portfela wraz z wcześniejszymi wypłatami brutto pomniejszona o kapitał początkowy i wszystkie dopłaty, przed podatkiem i bez korekty o inflację.'
  const spreadTip = `Różnicę podajesz w punktach procentowych. Dla tej symulacji roczne stopy zwrotu wynoszą od ${percent((p.rate - p.spread) / 100)} do ${percent((p.rate + p.spread) / 100)}, a bazowa to ${percent(p.rate / 100)}.`
  const form = (
    <>
      <Field
        label="Kapitał początkowy"
        value={p.initial}
        set={(initial) => set({ initial })}
        range={500000}
        step={1000}
      />
      <Field
        label="Wpłata miesięczna"
        value={p.payment}
        set={(payment) => set({ payment })}
        range={20000}
        step={100}
      />
      <Field
        label="Horyzont inwestycji"
        suffix="lat"
        value={p.years}
        set={(years) => set({ years })}
        min={1}
        max={50}
        range={50}
        integer
      />
      <Field
        label="Roczna stopa zwrotu"
        tip="Zakładany zwrot przed inflacją i podatkiem. Co miesiąc naliczamy 1/12 tej stopy. Przy miesięcznej kapitalizacji odsetki też zaczynają zarabiać."
        value={p.rate}
        set={(rate) => set({ rate })}
        min={-50}
        max={50}
        range={50}
        step={0.1}
        suffix="%"
      />
      <Field
        label="Inflacja"
        tip="Średnia roczna zmiana cen. Przy inflacji 10% za 1 100 zł za rok kupisz tyle, co dziś za 1 000 zł."
        value={p.inflation}
        set={(inflation) => set({ inflation })}
        min={-10}
        max={30}
        range={30}
        step={0.1}
        suffix="%"
      />
      <Choice
        label="Coroczny wzrost wpłaty"
        tip="Co 12 miesięcy zmieniamy wysokość kolejnych wpłat. Wybierz „Inflacja”, aby zachować ich siłę nabywczą z roku na rok."
        options={[
          ['none', 'Brak'],
          ['custom', 'Własny'],
          ['inflation', 'Inflacja'],
        ]}
        value={p.growth}
        set={(growth) => set({ growth })}
      />
      {p.growth === 'custom' && (
        <Field
          label="Wzrost wpłaty"
          value={p.increase}
          set={(increase) => set({ increase })}
          min={-50}
          max={50}
          range={50}
          step={0.1}
          suffix="%"
        />
      )}
      <Choice
        label="Kapitalizacja"
        tip="Określa, kiedy odsetki dołączają do kapitału i same zaczynają zarabiać. Przy rocznej kapitalizacji wpłaty w trakcie roku zarabiają za miesiące, w których były zainwestowane."
        options={[
          ['monthly', 'Miesięczna'],
          ['annual', 'Roczna'],
        ]}
        value={p.annual ? 'annual' : 'monthly'}
        set={(v) => set({ annual: v === 'annual' })}
      />
      <Choice
        label="Moment wpłaty w miesiącu"
        tip="Wpłata na początku miesiąca zarabia już w tym miesiącu. Wpłata na końcu zaczyna zarabiać w kolejnym."
        options={[
          ['start', 'Początek'],
          ['end', 'Koniec'],
        ]}
        value={p.advance ? 'start' : 'end'}
        set={(v) => set({ advance: v === 'start' })}
      />
      {(!p.account || p.account === 'standard') && <Tax value={p.tax} set={(tax) => set({ tax })} />}
      <Tools p={p} set={set} />
      <Field
        label="Różnica między scenariuszami"
        tip={spreadTip}
        value={p.spread}
        set={(spread) => set({ spread })}
        suffix="p.p."
        range={20}
        max={20}
        step={0.1}
      />
    </>
  )
  const series = [
    { key: 'start', label: 'Kapitał początkowy', color: '#638cfa' },
    { key: 'pay', label: 'Wpłaty', color: '#976aff' },
    {
      key: 'gain',
      label: real ? 'Wynik realny' : 'Odsetki',
      tip: real ? gainTip : interestTip,
      color: '#10b981',
    },
  ]
  const years = base.rows.filter((row) => row.month % 12 === 0)
  return (
    <Calculator
      sim={{ type: 'COMPOUND', params: p }}
      summary={summary}
      form={form}
      hero={
        <Hero
          summary={summary}
          tip={
            (real ? realTip : nominalTip) +
            (r[capital] ? ' Procent pokazuje łączny wynik względem wpłat w tym samym ujęciu.' : '')
          }
          gain={r[gain]}
          badge={r[capital] ? percent(r[gain] / r[capital], true) : '—'}
        >
          <span>
            Wpłaty <b>{money(r[capital])}</b>
          </span>
          <span>
            {real ? 'Realny zysk' : 'Odsetki'} <b className={tone(r[gain])}>{money(r[gain])}</b>
          </span>
        </Hero>
      }
      chart={
        <Chart
          title="Wzrost kapitału"
          actions={
            <Seg
              label="Wartość"
              options={[
                ['nominal', 'Nominalnie'],
                ['real', 'Realnie'],
              ]}
              value={mode}
              onChange={change}
            />
          }
          series={series}
          stack
          format={(v) => money(v)}
          rows={base.rows.map((row) => ({
            x: 'Rok ' + Number((row.month / 12).toFixed(2)).toLocaleString('pl'),
            start: p.initial,
            pay: row[capital] - p.initial,
            gain: row[gain] - (real ? row.realWithdrawn : row.withdrawn),
          }))}
        />
      }
    >
      {base.overLimit && (
        <p role="alert" className="notice negative">
          Wpłaty przekraczają podany limit. Wynik podatkowy zakłada preferencję dla całej kwoty. Zmniejsz
          wpłaty.
        </p>
      )}
      {base.shortfall > 0.005 && (
        <p className="notice negative">Zabrakło {money(base.shortfall)} na zaplanowane wypłaty.</p>
      )}
      {r.withdrawn > 0 && (
        <p className="note">
          Wypłaty brutto {money(r.withdrawn)}. Zysk obejmuje wcześniejsze wypłaty. Podatek przy wypłatach
          według proporcjonalnego kosztu. W IKE i IKZE model zakłada wyłącznie wypłaty kwalifikowane.
        </p>
      )}
      <Stats
        items={[
          [
            'Realnie po podatku',
            money(r.realAfterTax),
            undefined,
            'Końcowa kwota do wypłaty w dzisiejszych cenach po odliczeniu podatku.',
          ],
          [
            'Realny zysk netto',
            money(r.realNet),
            tone(r.realNet),
            'Realna wartość końcowa i wypłaty po podatku minus realna wartość wpłat. Ulga PIT jest pokazywana oddzielnie.',
          ],
          ['Do wypłaty netto', money(r.netValue)],
          [
            'Ulga IKZE',
            money(r.relief),
            undefined,
            'Suma nominalnych potencjalnych odliczeń PIT od wpłat w ramach ustawionego limitu, przy wystarczającej podstawie opodatkowania.',
          ],
          ['Nominalnie', money(r.value), undefined, nominalTip],
          ['Realnie', money(r.real), undefined, realTip],
          [
            'Zysk netto',
            money(r.net),
            tone(r.net),
            'Odsetki po odjęciu podatku. To kwota nominalna, więc jej siła nabywcza zależy od inflacji.',
          ],
          [
            'Podatek',
            money(r.tax),
            undefined,
            p.account === 'ikze'
              ? 'Ryczałt 10% od całej kwalifikowanej wypłaty.'
              : p.account === 'ike'
                ? 'Wypłata kwalifikowana z IKE bez podatku.'
                : p.tax
                  ? '19% dodatniego zysku nominalnego przy wypłacie. Zysk nominalny może podlegać opodatkowaniu nawet przy realnej stracie.'
                  : 'W tej symulacji wybrano zwolnienie z podatku od zysku.',
          ],
          ['Odsetki brutto', money(r.interest), undefined, interestTip],
          ['Realny zysk', money(r.realGain), tone(r.realGain), gainTip],
          [
            'Pierwszy milion',
            base.million === null ? 'Nie osiągnięto' : period(base.million),
            undefined,
            'Pierwszy moment, gdy portfel osiąga co najmniej milion złotych nominalnie, przed podatkiem. Zmiana widoku na realny nie zmienia tego terminu.',
          ],
          [
            'Suma wpłat',
            money(r.capital),
            undefined,
            `Kapitał początkowy i dopłaty w kwotach nominalnych. Po przeliczeniu każdej wpłaty na dzisiejsze ceny to ${money(r.realCapital)}.`,
          ],
        ]}
      />
      <Reverse p={p} set={set} />
      <Table
        title="Kamienie milowe"
        heads={['Próg nominalny', 'Pierwsze osiągnięcie']}
        rows={base.milestones.map((m) => [
          money(m.goal),
          m.month === null ? 'Poza horyzontem' : period(m.month),
        ])}
      />
      <Delays p={p} />
      <Monte model="capital" params={p} />
      <Bonds />
      <Table
        open
        title="Scenariusze"
        tip={
          spreadTip +
          (real ? ' Kwoty pokazujemy w dzisiejszych cenach.' : ' Kwoty pokazujemy nominalnie.')
        }
        heads={['Scenariusz', 'Stopa', 'Wartość końcowa']}
        rows={[low, base, high].map((s, i) => [
          ['Pesymistyczny', 'Bazowy', 'Optymistyczny'][i],
          percent((p.rate + (i - 1) * p.spread) / 100),
          money(s.end[key]),
        ])}
      />
      <Table
        title="Rok po roku"
        tip="Każdy wiersz pokazuje stan na koniec danego roku. Wpłaty i odsetki liczymy od początku inwestycji. Podatek dotyczy wypłaty całości w tym momencie."
        heads={['Rok', 'Suma wpłat', 'Odsetki', 'Nominalnie', 'Realnie', 'Podatek']}
        rows={years.map((v) => [
          v.month / 12,
          ...[v.capital, v.interest, v.value, v.real, v.tax].map((n) => money(n)),
        ])}
        raw={years.map((v) => [v.month / 12, v.capital, v.interest, v.value, v.real, v.tax])}
      />
      <p className="note">
        Wartości portfela są przed podatkiem przy wypłacie. Zysk netto uwzględnia ten podatek. W ujęciu
        realnym każda wpłata jest dyskontowana osobno. Przy stracie wykres pokazuje ją poniżej zera.
      </p>
    </Calculator>
  )
}
