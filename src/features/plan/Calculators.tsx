import { useState } from 'react'
import { ArrowRight, ChartNoAxesCombined, Flame, History } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Modal } from '../../components/ui/shared'
import { money } from '../../utils/format'
import { defaults, useStore } from '../../stores'
import type { Simulation } from '../../types'
import type { Journal } from '../../schemas/plan'
import type { Report } from './Panels'
export function OpenCalculator({ data, report }: { data: Journal; report: Report }) {
  const [next, set] = useState<Simulation>()
  const { current: v, age, remaining, nextPayment, goal } = report
  const p = data.settings,
    last = data.entries.at(-1)!
  const latestAge = Math.min(100, Math.floor(age))
  const common = {
    initial: v.capital,
    payment: Math.round(nextPayment * 100) / 100,
    rate: p.rate,
    inflation: p.inflation,
  }
  const valid = common.payment <= 1e10 && (goal * p.swr) / 1200 <= 1e10
  return (
    <section className="card plan-panel">
      <h2>Sprawdź inne scenariusze</h2>
      <p className="note">
        Przenieś ostatnie saldo i założenia do kalkulatora. Eksperymenty w kalkulatorze pozostaną poza
        planem.
      </p>
      <div className="plan-actions">
        <Button
          variant="outline"
          disabled={!valid}
          onClick={() =>
            set({
              type: 'COMPOUND',
              params: {
                ...defaults.COMPOUND,
                ...common,
                years: Math.max(1, Math.ceil(remaining / 12)),
                annual: true,
                growth: 'inflation',
                tax: 0,
              },
            })
          }
        >
          <ChartNoAxesCombined />
          Kapitał
        </Button>
        <Button
          variant="outline"
          disabled={!valid || age > 100 || p.payment * v.scale > 1e10}
          onClick={() =>
            set({
              type: 'FIRE',
              params: {
                ...defaults.FIRE,
                ...common,
                age: latestAge,
                retirementAge: Math.min(120, latestAge + Math.max(0, Math.ceil(remaining / 12))),
                coastAge: Math.max(latestAge, 60),
                income: last.income,
                expenses: last.expenses,
                swr: p.swr,
                target: Math.max(1, Math.round(p.target * v.scale * 100) / 100),
                payment: Math.round(p.payment * v.scale * 100) / 100,
                auto: false,
              },
            })
          }
        >
          <Flame />
          FIRE
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            set({
              type: 'HISTORICAL',
              params: { ...useStore.getState().HISTORICAL, initial: v.capital, currency: 'PLN' },
            })
          }
        >
          <History />
          Historia
        </Button>
      </div>
      {next && (
        <Modal title="Przenieść do kalkulatora?" close={() => set(undefined)}>
          <div className="toolbox">
            <p>Zmienisz bieżące ustawienia kalkulatora. Zapisane scenariusze pozostaną bez zmian.</p>
            <p>
              Kapitał początkowy · <b>{money(next.params.initial)}</b>
            </p>
            <p>
              {next.type === 'HISTORICAL'
                ? 'Zmieniamy wyłącznie kwotę początkową i walutę na PLN. Sprawdź aktywa, okres oraz dopłaty w Historii. To hipotetyczny zakup.'
                : next.type === 'FIRE'
                  ? 'Kopiujemy też wiek w pełnych latach, ostatni budżet, realną wpłatę, stopę, inflację, wydatki docelowe i SWR. Pozostałe wartości domyślne.'
                  : 'Kopiujemy też wpłatę, stopę i inflację. Lata zaokrąglamy w górę, minimum rok. Przyjmujemy roczną kapitalizację, wzrost wpłat z inflacją i brak podatku. Pozostałe wartości domyślne.'}
            </p>
            <Button onClick={() => useStore.getState().open(next)}>
              Przenieś i otwórz
              <ArrowRight />
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}
