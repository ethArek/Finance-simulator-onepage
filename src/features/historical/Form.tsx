import { useState } from 'react'
import { formatISO, parseISO, subYears } from 'date-fns'
import { Plus, X, Bitcoin, ChevronDown, Search } from 'lucide-react'
import { dataset } from '../../schemas'
import type { Asset, Historical, Dataset } from '../../types'
import { useStore } from '../../stores'
import { Choice, Field, Tax, Toggle } from '../../components/forms/fields'
import { IconButton, Import, Modal } from '../../components/ui/shared'
function Coin({ symbol }: { symbol: string }) {
  return (
    <span className={'coin ' + (symbol === 'BTC-USD' ? 'btc' : '')}>
      {symbol === 'BTC-USD' ? (
        <Bitcoin size={24} strokeWidth={2.6} />
      ) : symbol === 'ETH-USD' ? (
        '♦'
      ) : (
        symbol.slice(0, 1)
      )}
    </span>
  )
}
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
  const [adding, show] = useState(false),
    [search, query] = useState('')
  const set = (patch: Partial<Historical>) => useStore.setState({ HISTORICAL: { ...p, ...patch } })
  const items = [...Object.values(custom), ...all]
  const selected = p.symbols.map((s) => items.find((a) => a.symbol === s))
  const first = selected[0]
  const start = first && ('prices' in first ? first.prices[0].date : first.startDate)
  const end = first && ('prices' in first ? first.prices.at(-1)!.date : first.endDate)
  function add(a: Asset | Dataset, replace = false) {
    const symbols = replace ? [a.symbol] : [...p.symbols, a.symbol]
    const local = 'prices' in a
    const from = local ? a.prices[0].date : a.startDate,
      to = local ? a.prices.at(-1)!.date : a.endDate
    set({
      symbols,
      privateSymbols: symbols.filter((s) => custom[s] || (local && s === a.symbol)),
      ...(replace || to < p.start || from > p.end ? { start: from, end: to } : {}),
    })
    show(false)
    query('')
  }
  function importFile(text: string) {
    const d = dataset.parse(JSON.parse(text))
    if (items.some((a) => a.symbol === d.symbol)) throw Error()
    useStore.setState({ custom: { ...custom, [d.symbol]: d } })
    if (!p.symbols.includes(d.symbol)) add(d, true)
    else show(false)
  }
  const matches = items.filter(
    (a) =>
      !p.symbols.includes(a.symbol) &&
      (a.name + ' ' + a.symbol).toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <>
      <div className="asset-list">
        <div className="flex justify-between">
          <span>Aktywa</span>
          <span className="sub">{p.symbols.length} / 4</span>
        </div>
        {p.symbols.map((s, i) => (
          <div className="asset" key={s}>
            <Coin symbol={s} />
            <div className="grow">
              <b>{selected[i]?.name ?? s}</b>
              <small>{s}</small>
            </div>
            {p.symbols.length > 1 ? (
              <IconButton
                label={'Usuń ' + s}
                onClick={() =>
                  set({
                    symbols: p.symbols.filter((a) => a !== s),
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
                  query('')
                  show(true)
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
              query('')
              show(true)
            }}
          >
            <Plus size={18} /> Dodaj aktywo
          </button>
        )}
      </div>
      {adding && (
        <Modal title="Wybierz aktywo" close={() => show(false)}>
          <div className="grid gap-3 pt-3">
            <label className="box">
              <Search />
              <input
                placeholder="Szukaj nazwy lub symbolu"
                aria-label="Szukaj aktywa"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            {matches.map((a) => (
              <div className="asset" key={a.symbol}>
                <Coin symbol={a.symbol} />
                <div className="grow">
                  {a.name}
                  <small>{a.symbol}</small>
                </div>
                <button onClick={() => add(a, true)}>Zastąp</button>
                <IconButton label={'Dodaj ' + a.name} onClick={() => add(a)}>
                  <Plus />
                </IconButton>
              </div>
            ))}
            {!matches.length && <p>Brak innych pasujących aktywów.</p>}
            <Import label="Importuj notowania JSON" onFile={importFile} />
            <small>
              Import zastępuje wybór. Dodasz też inne aktywa z listy. Plik pozostaje w pamięci tej karty.
            </small>
          </div>
        </Modal>
      )}
      <Choice
        label="Strategia"
        options={[
          ['once', 'Jednorazowo'],
          ['dca', 'DCA'],
          ['compare', 'Porównaj'],
        ]}
        value={p.strategy}
        set={(strategy) => set({ strategy })}
      />
      <div className="with-select">
        <Field label="Kapitał początkowy" value={p.initial} set={(initial) => set({ initial })}>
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
        Okres inwestycji
        <div className="presets">
          {[1, 3, 5, 10, 0].map((n) => {
            const from = n && end ? iso(end, n) : start
            return (
              <button
                key={n}
                disabled={!end}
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
      <Tax value={p.tax} set={(tax) => set({ tax })} />
      <Toggle label="Reinwestuj dywidendy" value={p.reinvest} set={(reinvest) => set({ reinvest })} />
      <Field label="Prowizja od zakupu" suffix="%" max={20} value={p.fee} set={(fee) => set({ fee })} />
      <Import label="Importuj notowania JSON" onFile={importFile} />
    </>
  )
}
