import { useEffect, useRef, useState } from 'react'
import type { monte, Trial } from '../../engines/monte'
import { Button } from '../ui/button'
import { Stats } from '../ui/shared'
import { Field } from '../forms/fields'
import { money, percent } from '../../utils/format'
import Chart from './LazyChart'
export default function Monte(model: Trial) {
  const [volatility, set] = useState(15)
  const [result, finish] = useState<ReturnType<typeof monte> | string>()
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    finish(undefined)
    return () => worker.current?.terminate()
  }, [model.params, volatility])
  function run() {
    worker.current?.terminate()
    finish('Obliczanie 10 000 ścieżek…')
    try {
      const w = new Worker(new URL('../../engines/monte.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onmessage = (e) => {
        finish(e.data)
        w.terminate()
      }
      w.onerror = () => finish('Nie udało się uruchomić symulacji.')
      w.postMessage({ model, volatility })
    } catch {
      finish('Przeglądarka zablokowała obliczenia w tle.')
    }
  }
  return (
    <details className="card">
      <summary>Monte Carlo · 10 000 scenariuszy</summary>
      <div className="toolbox">
        <Field
          label="Zmienność roczna"
          min={0}
          range={60}
          max={60}
          suffix="%"
          value={volatility}
          set={set}
        />
        <p className="note">
          Niezależne roczne stopy zwrotu o rozkładzie lognormalnym dla mnożnika kapitału, rozłożone
          równomiernie na miesiące. Stała inflacja i ziarno losowania. Zmienność dotyczy logarytmu
          mnożnika.{' '}
          {model.model === 'fire'
            ? 'Wypłaty zaczynają się w bazowym terminie FIRE, nawet przy niedoborze. Ostatni punkt może oznaczać część roku.'
            : 'Cel w dzisiejszych cenach po podatku ustalisz w kalkulatorze odwrotnym.'}{' '}
          Wyniki zależą od modelu i nie dają gwarancji.
        </p>
        <Button onClick={run}>Uruchom symulację</Button>
        {typeof result === 'string' ? (
          <p role="status">{result}</p>
        ) : (
          result && (
            <>
              <Stats
                items={[
                  [
                    money(result.target) + ' lub więcej',
                    percent(result.prob),
                    undefined,
                    model.model === 'fire'
                      ? 'Odsetek symulacji, w których kapitał w planowanym dniu zakończenia pracy wystarczał na cel FIRE.'
                      : 'Odsetek symulacji, które pokryły zaplanowane wypłaty i osiągnęły cel po podatku w dzisiejszych cenach.',
                  ],
                  [
                    'Mediana na koniec',
                    money(result.rows.at(-1)!.median),
                    undefined,
                    'Połowa końcowych sald jest niższa lub równa tej wartości.',
                  ],
                  model.model === 'fire'
                    ? [
                        'Ryzyko braku środków',
                        percent(result.risk),
                        undefined,
                        'Odsetek scenariuszy, w których zabrakło środków na co najmniej jedną wypłatę.',
                      ]
                    : [
                        'Dolny decyl',
                        money(result.rows.at(-1)!.low),
                        undefined,
                        'W około 10% scenariuszy końcowy wynik był równy tej kwocie lub niższy.',
                      ],
                ]}
              />
              <Chart
                title="Rozkład wyników"
                format={(v) => money(v)}
                rows={result.rows}
                series={[
                  { key: 'high', label: '90. percentyl' },
                  { key: 'median', label: 'Mediana' },
                  { key: 'low', label: '10. percentyl' },
                ]}
              />
              <p className="note">
                Między dolną i górną linią mieści się środkowe 80% wyników w każdym okresie.
              </p>
            </>
          )
        )}
      </div>
    </details>
  )
}
