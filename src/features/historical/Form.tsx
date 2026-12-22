import { useState } from 'react'
import { formatISO, parseISO, subYears } from 'date-fns'
import { Plus, X, ChevronDown, ChartNoAxesCombined } from 'lucide-react'
import { equal } from '../../engines/portfolio'
import Csv from './Csv'
import { dataset } from '../../schemas'
import type { Asset, Historical, Dataset } from '../../types'
import { useStore } from '../../stores'
import { Choice, Field, Tax, Toggle } from '../../components/forms/fields'
import { IconButton, Import, Tip } from '../../components/ui/shared'
import { Coin, Picker } from './Picker'
import { comparison, rangeFor, frequencyLabel } from './instruments'
export const iso = (end: string, n: number) =>
  formatISO(subYears(parseISO(end), n), { representation: 'date' })
export function HistoryForm({
  p,
  all,
  custom,
}: {
  p: Historical
  all: Asset[]
  custom: Record<string, Dataset>
}) {
  const [csv, readCsv] = useState('')
  const weights = p.weights ?? equal(p.symbols.length)
  const [picker, show] = useState<'add' | 'replace' | null>(null)
  const set = (patch: Partial<Historical>) =>
    useStore.setState({
      HISTORICAL: {
        ...p,
        ...(patch.symbols
          ? { weights: undefined, portfolio: p.portfolio && patch.symbols.length > 1 }
          : {}),
        ...patch,
      },
    })
  const items = [...Object.values(custom), ...all]
  const selected = p.symbols.map((s) => items.find((a) => a.symbol === s))
  const first = selected[0]
  const chosen = selected.filter((a): a is Asset | Dataset => !!a)
  const benchmark = p.portfolio && p.benchmark && all.find((a) => a.symbol === 'IVV')
  const common = rangeFor(benchmark ? [...chosen, benchmark] : chosen)
  const limits = common ?? (first && rangeFor([first]))
  const { start, end } = limits ?? {}
  const basket = comparison.map((s) => all.find((a) => a.symbol === s)).filter((a): a is Asset => !!a)
  const period = basket.length === 4 ? rangeFor(basket) : undefined
  const monthly = chosen.some((a) => a.basis === 'MONTHLY_TOTAL_RETURN')
  const quarterly = chosen.some((a) => a.basis === 'QUARTERLY_NAV')
  function add(a: Asset | Dataset, replace = false) {
    const symbols = replace ? [a.symbol] : [...p.symbols, a.symbol]
    const local = 'prices' in a
    const from = local ? a.prices[0].date : a.startDate,
      to = local ? a.prices.at(-1)!.date : a.endDate
    const shared = !replace && rangeFor([...chosen, a])
    const align =
      shared && (a.basis || quarterly || monthly) && p.start <= shared.end && p.end >= shared.start
    set({
      symbols,
      focus: 0,
      privateSymbols: symbols.filter((s) => custom[s] || (local && s === a.symbol)),
      ...(replace || to < p.start || from > p.end
        ? { start: from, end: to }
        : align
          ? {
              start: p.start < shared.start ? shared.start : p.start,
              end: p.end > shared.end ? shared.end : p.end,
            }
          : {}),
    })
    show(null)
  }
  function importFile(text: string) {
    const d = dataset.parse(JSON.parse(text))
    if (all.some((a) => a.symbol === d.symbol)) d.symbol = d.symbol.slice(0, 24) + '.LOCAL'
    if (custom[d.symbol]) throw Error()
    useStore.setState({ custom: { ...custom, [d.symbol]: d } })
    if (!p.symbols.includes(d.symbol)) add(d, picker !== 'add')
    else show(null)
  }
  return (
    <>
      <div className="asset-list">
        <div className="flex justify-between">
          <span>
            Aktywa
            <Tip
              label="Aktywa"
              text="W porównaniu każde aktywo otrzymuje cały budżet. Portfel dzieli wpłaty według wag. Możesz porównać do czterech osobnych inwestycji. ETF to fundusz notowany na giełdzie."
            />
          </span>
          <span className="sub">{p.symbols.length} / 4</span>
        </div>
        {p.symbols.map((s, i) => (
          <div className="asset" key={s}>
            <Coin symbol={s} />
            <button
              className="grow text-left"
              title={'Wybierz zamiast ' + s}
              onClick={() => show('replace')}
              disabled={p.symbols.length > 1}
            >
              <b>{selected[i]?.name ?? s}</b>
              <small>
                {s}
                {frequencyLabel(selected[i]) && ' · ' + frequencyLabel(selected[i])}
              </small>
            </button>
            {p.symbols.length > 1 ? (
              <IconButton
                label={'Usuń ' + s}
                onClick={() =>
                  set({
                    symbols: p.symbols.filter((a) => a !== s),
                    focus: 0,
                    privateSymbols: p.privateSymbols.filter((a) => a !== s),
                  })
                }
              >
                <X />
              </IconButton>
            ) : (
              <IconButton
                label="Zmień aktywo"
                onClick={() => {
                  show('replace')
                }}
              >
                <ChevronDown />
              </IconButton>
            )}
          </div>
        ))}
        {p.symbols.length < 4 && (
          <button
            className="add"
            onClick={() => {
              show('add')
            }}
          >
            <Plus size={18} /> Dodaj aktywo
          </button>
        )}

        {period && p.symbols.join() !== comparison.join() && (
          <button
            className="basket"

            onClick={() =>
              set({
                symbols: [...comparison],
                portfolio: false,
                privateSymbols: [],
                focus: 0,
                start: iso(period.end, 5) > period.start ? iso(period.end, 5) : period.start,
                end: period.end,
              })
            }
          >
            <ChartNoAxesCombined size={18} />
            <span>
              Porównaj ETF-y<small>S&P 500 · Nasdaq-100 · Świat · Złoto</small>
            </span>
          </button>
        )}
      </div>
      {picker && (
        <Picker
          items={items.filter((a) => !p.symbols.includes(a.symbol))}
          replace={picker === 'replace'}
          add={add}
          close={() => show(null)}
          onFile={importFile}
          onCSV={readCsv}
        />
      )}
      {chosen.length > 1 && (
        <>
          <Toggle
            label="Portfel z wagami"
            value={!!p.portfolio}
            set={(portfolio) => set({ portfolio, focus: 0 })}
            tip="Jeden budżet dzielony według wag. Zakupy odbywają się na wspólnych sesjach wszystkich aktywów i ewentualnego indeksu odniesienia."
          />
          {p.portfolio && (
            <>
              {p.symbols.map((s, i) => (
                <Field
                  key={s}
                  label={'Waga ' + s}
                  suffix="%"
                  value={weights[i] ?? 0}
                  max={100}
                  range={100}
                  step={1}
                  set={(v) => set({ weights: weights.map((w, j) => (i === j ? v : w)) })}
                />
              ))}
              <p className="note">Suma wag · {Number(weights.reduce((a, b) => a + b, 0).toFixed(2))}%</p>
              <button className="add" onClick={() => set({ weights: equal(p.symbols.length) })}>
                Podziel równo
              </button>
              <Choice
                label="Przywrócenie wag"
                value={p.rebalance ?? 'none'}
                set={(rebalance) => set({ rebalance })}
                options={[
                  ['none', 'Brak'],
                  ['quarter', 'Kwartał'],
                  ['year', 'Rok'],
                ]}
                tip="Na pierwszej wspólnej sesji nowego okresu wracamy do wag docelowych. Prowizję od dokupienia potrącamy z portfela. Podatek szacujemy dopiero na końcu."
              />
              <Toggle
                label="Porównaj z S&P 500 (IVV)"
                value={!!p.benchmark}
                set={(benchmark) => set({ benchmark, focus: 0 })}
                tip="IVV ograniczy wspólne daty do miesięcznych wycen funduszu."
              />
            </>
          )}
        </>
      )}
      {monthly && (
        <p className="note">
          Miesięczne wyniki ETF-ów obejmują reinwestycję dywidend. Zakupy odbywają się na koniec
          miesiąca.
        </p>
      )}
      {quarterly && (
        <p className="note">
          Fundusze metali fizycznych mają wyceny kwartalne. Wpłaty z kwartału trafiają do funduszu razem
          przy najbliższej wycenie.
        </p>
      )}
      <Choice
        label="Strategia"
        tip="Jednorazowo inwestujesz całą kwotę na początku. DCA oznacza regularne zakupy za ustaloną kwotę. Opcja „Porównaj” zestawia oba sposoby przy tej samej sumie wpłat."
        options={[
          ['once', 'Jednorazowo'],
          ['dca', 'DCA'],
          ['compare', 'Porównaj'],
        ]}
        value={p.strategy}
        set={(strategy) => set({ strategy })}
      />
      <div className="with-select">
        <Field
          label="Kapitał początkowy"
          tip="Pierwsza wpłata w wybranej walucie. Gdy aktywo jest wyceniane w innej walucie, na wynik wpływa też zmiana kursu. Używamy ostatniego dostępnego kursu z dnia wyceny lub wcześniejszego."
          value={p.initial}
          set={(initial) => set({ initial })}
        >
          <select
            aria-label="Waluta"
            value={p.currency}
            onChange={(e) => set({ currency: e.target.value as Historical['currency'] })}
          >
            {['PLN', 'USD', 'EUR'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      {p.strategy !== 'once' && (
        <>
          <Field
            label="Regularna wpłata"
            tip="Pierwsza dopłata przypada po jednym pełnym okresie. Jeśli w tym dniu nie ma wyceny, zakup czeka na najbliższą dostępną. Daty kolejnych dopłat pozostają bez zmian."
            value={p.payment}
            set={(payment) => set({ payment })}
            suffix={p.currency}
          />
          <label className="caption">
            Częstotliwość
            <select
              className="box"
              value={p.frequency}
              onChange={(e) => set({ frequency: e.target.value as Historical['frequency'] })}
            >
              <option value="week">Co tydzień</option>
              <option value="biweek">Co dwa tygodnie</option>
              <option value="month">Co miesiąc</option>
              <option value="quarter">Co kwartał</option>
            </select>
          </label>
        </>
      )}
      <div className="caption">
        <div>
          Okres inwestycji
          <Tip
            label="Okres inwestycji"
            text="1Y oznacza ostatni rok danych, 3Y ostatnie trzy lata. Max wybiera pełny dostępny zakres. Zakupy i wycena końcowa korzystają tylko z danych w wybranym okresie."
          />
        </div>
        <div className="presets">
          {[1, 3, 5, 10, 0].map((n) => {
            const from = n && end ? iso(end, n) : start
            return (
              <button
                key={n}
                disabled={!end || !!(n && from && start && from < start && (monthly || quarterly))}
                aria-pressed={p.start === from && p.end === end}
                onClick={() => set({ start: from, end })}
              >
                {n ? n + 'Y' : 'Max'}
              </button>
            )
          })}
        </div>
        <div className="dates">
          {(['start', 'end'] as const).map((key, i) => (
            <label key={key}>
              {i ? 'Do' : 'Od'}
              <input
                type="date"
                min="1800-01-01"
                max="2200-12-31"
                aria-label={i ? 'Data końcowa' : 'Data początkowa'}
                value={p[key]}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>
      {chosen.length > 1 && common && (
        <button className="add" onClick={() => set(common)}>
          Ustaw wspólny okres
        </button>
      )}
      <Tax value={p.tax} set={(tax) => set({ tax })} />
      {chosen.some((a) => !a.basis) && (
        <Toggle
          label={monthly ? 'Reinwestuj dywidendy pozostałych aktywów' : 'Reinwestuj dywidendy'}
          tip="Reinwestycja przeznacza dywidendę na zakup kolejnych jednostek. Jeśli ją wyłączysz, dywidendy z pliku pozostają w gotówce. Miesięczne wyniki ETF-ów już zawierają reinwestycję."
          value={p.reinvest}
          set={(reinvest) => set({ reinvest })}
        />
      )}
      <Field
        label="Prowizja od zakupu"
        tip="Prowizję potrącamy z każdej wpłaty przed zakupem. Przy 1% prowizji z 1 000 zł inwestujesz 990 zł."
        suffix="%"
        max={20}
        value={p.fee}
        set={(fee) => set({ fee })}
      />
      <Import label="Importuj notowania JSON / CSV" onFile={importFile} onCSV={readCsv} />
      {csv && <Csv source={csv} close={() => readCsv('')} save={importFile} />}
    </>
  )
}
