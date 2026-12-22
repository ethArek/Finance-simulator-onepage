import { preference, prefer } from '../../stores'
import { useState } from 'react'
import {
  Bitcoin,
  Star,
  Boxes,
  ChartNoAxesCombined,
  ChevronRight,
  Cpu,
  Earth,
  Gem,
  Landmark,
  Plus,
  Search,
} from 'lucide-react'
import type { Asset, Dataset } from '../../types'
import { Import, Modal, IconButton } from '../../components/ui/shared'
import { findInstrument, frequencyLabel, comparison } from './instruments'

export function Coin({ symbol }: { symbol: string }) {
  const etfs: Record<string, [typeof Earth, string]> = {
    QQQM: [Cpu, 'tech'],
    SLV: [Gem, 'global'],
    SMH: [Cpu, 'us'],
    COPX: [Boxes, 'gold'],
    XLE: [Boxes, 'us'],
    EPOL: [Earth, 'global'],
    IVV: [ChartNoAxesCombined, 'us'],
    QQQ: [Cpu, 'tech'],
    ACWI: [Earth, 'global'],
    IOO: [Earth, 'us'],
    GLD: [Gem, 'gold'],
    GDX: [Boxes, 'gold'],
    URTH: [Earth, 'tech'],
    IEMG: [Earth, 'global'],
    IWM: [Boxes, 'us'],
    TLT: [Landmark, 'tech'],
    SHY: [Landmark, 'global'],
  }
  const [Icon, style] = etfs[symbol] ?? []
  return (
    <span aria-hidden="true" className={'coin ' + (symbol === 'BTC-USD' ? 'btc' : (style ?? ''))}>
      {symbol === 'BTC-USD' ? (
        <Bitcoin size={24} strokeWidth={2.6} />
      ) : symbol === 'ETH-USD' ? (
        '♦'
      ) : Icon ? (
        <Icon size={20} />
      ) : (
        symbol.slice(0, 1)
      )}
    </span>
  )
}
type Instrument = Asset | Dataset
const categories = [
  ['', 'Wszystkie'],
  ['ETF', 'ETF-y'],
  ['CRYPTO', 'Krypto'],
  ['CURRENCY', 'Waluty'],
]
const order: string[] = [
  ...comparison,
  'IOO',
  'URTH',
  'IEMG',
  'IWM',
  'TLT',
  'SHY',
  'GDX',
  'SMH',
  'XLE',
  'COPX',
  'EPOL',
  'QQQM',
  'SLV',
  'BTC-USD',
  'XRP-USD',
  'SOL-USD',
  'BNB-USD',
  'ETH-USD',
  'USDPLN',
  'EURPLN',
]
export function Picker({
  items,
  add,
  close,
  onFile,
  onCSV,
  replace,
}: {
  items: Instrument[]
  add: (a: Instrument, replace: boolean) => void
  close: () => void
  onFile: (text: string) => void
  onCSV: (text: string) => void
  replace: boolean
}) {
  const [query, search] = useState(''),
    [category, filter] = useState('')
  const [stars, mark] = useState(() => preference('stars').split(',').filter(Boolean))
  const rank = (s: string) => order.indexOf(s) - (stars.includes(s) ? 100 : 0)
  const matches = items
    .filter((a) => (!category || ('type' in a && a.type === category)) && findInstrument(a, query))
    .sort((a, b) => rank(a.symbol) - rank(b.symbol))
  return (
    <Modal title={replace ? 'Zmień aktywo' : 'Dodaj aktywo'} kind="picker" close={close}>
      <label className="box">
        <Search size={18} />
        <input
          placeholder="Nazwa, indeks lub symbol"
          aria-label="Szukaj aktywa"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="categories">
        {categories.map(([id, text]) => (
          <button key={id} aria-pressed={id === category} onClick={() => filter(id)}>
            {text}
          </button>
        ))}
      </div>
      <div className="choices" key={category + query}>
        {matches.map((a) => (
          <div key={a.symbol} className="instrument">
            <button
              className="instrument-name"

              onClick={() => add(a, replace)}
            >
              <Coin symbol={a.symbol} />
              <span>
                <b>{a.name}</b> <span className="ticker">{a.symbol}</span>
                {'description' in a && a.description && <small>{a.description}</small>}
                <small>
                  {a.currency}
                  {frequencyLabel(a) && ' · ' + frequencyLabel(a)} · od{' '}
                  {('prices' in a ? a.prices[0].date : a.startDate).slice(0, 4)}
                </small>
              </span>
            </button>
            {'type' in a && (
              <IconButton
                label={
                  (stars.includes(a.symbol) ? 'Usuń z ulubionych ' : 'Dodaj do ulubionych ') + a.symbol
                }
                onClick={() => {
                  const next = stars.includes(a.symbol)
                    ? stars.filter((s) => s !== a.symbol)
                    : [...stars, a.symbol]
                  mark(next)
                  prefer('stars', next.join(','))
                }}
              >
                <Star fill={stars.includes(a.symbol) ? 'currentColor' : 'none'} />
              </IconButton>
            )}
            {replace ? (
              <IconButton label={'Zastąp przez ' + a.name} onClick={() => add(a, true)}>
                <ChevronRight />
              </IconButton>
            ) : (
              <>
                <button className="swap" onClick={() => add(a, true)}>
                  Zastąp
                </button>
                <IconButton label={'Dodaj ' + a.name} onClick={() => add(a, false)}>
                  <Plus />
                </IconButton>
              </>
            )}
          </div>
        ))}
        {!matches.length && (
          <p className="note py-5">Brak pasujących aktywów. Sprawdź nazwę lub zmień kategorię.</p>
        )}
      </div>
      <Import label="Importuj notowania JSON / CSV" onFile={onFile} onCSV={onCSV} />
      <small>
        {replace ? 'Import zastępuje wybór.' : 'Import dodaje aktywo.'} Plik pozostaje w pamięci karty.
      </small>
    </Modal>
  )
}
