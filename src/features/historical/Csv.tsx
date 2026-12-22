import { useMemo, useState } from 'react'
import { Modal } from '../../components/ui/shared'
import { Button } from '../../components/ui/button'
import { columns, parseCSV, csvData } from '../../services/csv'
export default function Csv({
  source,
  close,
  save,
}: {
  source: string
  close: () => void
  save: (s: string) => void
}) {
  const file = useMemo(() => parseCSV(source), [source])
  const [mapping, set] = useState(file.mapping),
    [symbol, name] = useState(''),
    [currency, change] = useState('PLN'),
    [error, warn] = useState(''),
    [format, choose] = useState('PL')
  return (
    <Modal title="Kolumny CSV" close={close}>
      <div className="toolbox">
        <p className="note">
          {file.rows.length} wierszy. Plik pozostaje w pamięci. Przy zajętym symbolu katalogu dodamy
          .LOCAL.
        </p>
        <label>
          Symbol
          <input
            className="box"
            placeholder="np. VWCE.DE"
            value={symbol}
            onChange={(e) => name(e.target.value.trim().toUpperCase())}
          />
        </label>
        <div className="form-grid">
          <label>
            Waluta cen
            <select className="box" value={currency} onChange={(e) => change(e.target.value)}>
              {['PLN', 'EUR', 'USD'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Porządek dat
            <select className="box" value={format} onChange={(e) => choose(e.target.value)}>
              <option value="PL">DMR lub ISO</option>
              <option value="US">MDR lub ISO</option>
            </select>
          </label>
          {columns.map((key, i) => (
            <label key={key}>
              {
                ['Data *', 'Zamknięcie *', 'Cena skorygowana', 'Dywidenda', 'Split', 'Kontrola waluty'][
                  i
                ]
              }
              <select
                className="box"
                value={mapping[key]}
                onChange={(e) => set({ ...mapping, [key]: +e.target.value })}
              >
                <option value={-1}>—</option>
                {file.headers.map((h, j) => (
                  <option key={j} value={j}>
                    {h} · {file.rows[0]?.[j]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        <Button
          disabled={!symbol || mapping.date < 0 || mapping.close < 0}
          onClick={() => {
            try {
              save(JSON.stringify(csvData(file, mapping, symbol, currency, format)))
              close()
            } catch (e) {
              warn(
                e instanceof Error && e.message.startsWith('Sprawdź')
                  ? e.message
                  : 'Sprawdź unikalność dat i symbolu, format dat i dodatnie ceny.',
              )
            }
          }}
        >
          Wczytaj notowania
        </Button>
      </div>
    </Modal>
  )
}
