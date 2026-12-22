import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { cpi } from '../../services/marketData'
import { Table } from '../../components/ui/shared'
import { percent, money } from '../../utils/format'
import type { HistoryResult } from '../../engines/historical'
import { priceFactor } from '../../engines/inflation'

export default function Inflation({ result: r }: { result: HistoryResult }) {
  const [active, toggle] = useState(false)
  const { data, error } = useQuery({ queryKey: ['cpi'], queryFn: cpi, enabled: active })
  const start = r.days[0].date,
    end = r.days.at(-1)!.date
  const factor = data && priceFactor(data, start, end)
  return (
    <details className="card" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Siła nabywcza · inflacja w Polsce</summary>
      <div className="toolbox">
        <p className="note">
          Przybliżenie na podstawie średniorocznej zmiany CPI dla Polski. Rozkładamy zmianę równomiernie
          w roku. Nie uzupełniamy brakujących lat prognozą. Źródło ·{' '}
          <a
            href="https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG?locations=PL"
            target="_blank"
            rel="noreferrer"
          >
            Bank Światowy, WDI / MFW
          </a>
          , CC BY 4.0.
        </p>
        {error ? (
          'Brak danych CPI. Odśwież notowania online.'
        ) : !data ? (
          'Wczytywanie…'
        ) : (
          <>
            {factor ? (
              <p>
                Po sprzedaży w cenach z dnia pierwszego zakupu ·{' '}
                <b>{money((r.value - r.tax) / factor)}</b>. Realny zysk netto ·{' '}
                <b>
                  {money(
                    (r.value - r.tax) / factor -
                      r.trades.reduce((s, t) => s + t.amount / priceFactor(data, start, t.date)!, 0),
                  )}
                </b>
                .
              </p>
            ) : (
              <p>
                Brak pełnego CPI dla wybranego okresu. Ostatni dostępny rok ·{' '}
                {Object.keys(data).sort().at(-1)}.
              </p>
            )}
            <Table
              open
              title="Zwroty po inflacji"
              heads={['Rok', 'Zwrot brutto', 'CPI w okresie', 'Realnie brutto']}
              rows={r.years.map(({ year, rate }) => {
                const d = priceFactor(
                  data,
                  year === start.slice(0, 4) ? start : String(+year - 1) + '-12-31',
                  year === end.slice(0, 4) ? end : year + '-12-31',
                )
                return [
                  year,
                  percent(rate),
                  percent(d ? d - 1 : null),
                  percent(d ? (1 + rate) / d - 1 : null),
                ]
              })}
            />
          </>
        )}
      </div>
    </details>
  )
}
