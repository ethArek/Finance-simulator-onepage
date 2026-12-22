import { useState } from 'react'
import { Button, IconButton } from '../../components/ui/button'
import { Download, Pencil, Trash2, Plus } from 'lucide-react'
import { groups, type Journal } from '../../schemas/plan'
import { totals, type overview } from '../../engines/journal'
import { money, percent, csv, signed } from '../../utils/format'
import { monthLabel, type Edit } from './Editor'
export type Show = (action: Edit['action']) => void
const colors = [
  '#9670fc',
  '#27c2a1',
  '#639cf7',
  '#edb259',
  '#dc83be',
  '#4eb9d9',
  '#d4c361',
  '#b09af8',
  '#8ca3b8',
]
const byKind = { capital: 'Kapitał FIRE', cash: 'Gotówka i lokaty', net: 'Majątek netto' }
export function Allocation({ data }: { data: Journal }) {
  const last = data.entries.at(-1)!,
    { assets, debt } = totals(last)
  const mix = Object.entries(groups)
    .map(([key, name], i) => ({
      key,
      name,
      color: colors[i],
      value: last.positions.filter((a) => a.group === key).reduce((s, a) => s + a.value, 0),
    }))
    .filter((a) => a.key !== 'debt' && a.value > 0)
  return (
    <section className="card plan-panel">
      <h2>Struktura majątku</h2>
      <div className="plan-split">
        <span>
          Aktywa<b>{money(assets)}</b>
        </span>
        <span>
          Zobowiązania<b>{money(debt)}</b>
        </span>
      </div>
      {assets > 0 && (
        <>
          <div className="plan-track" aria-hidden="true">
            {mix.map((a) => (
              <div key={a.key} style={{ width: (100 * a.value) / assets + '%', background: a.color }} />
            ))}
          </div>
          {mix.map((a) => (
            <div key={a.key} className="plan-line">
              <span>
                <i style={{ background: a.color }} />
                {a.name}
              </span>
              <b>{percent(a.value / assets)}</b>
            </div>
          ))}
        </>
      )}
      <details>
        <summary>Wszystkie pozycje ({last.positions.length})</summary>
        {last.positions.map((a, i) => (
          <div className="plan-line" key={i}>
            <span>
              {a.name}
              <small>
                {groups[a.group]}
                {a.fire ? ' · FIRE' : ''}
              </small>
            </span>
            <b>{money(a.group === 'debt' ? -a.value : a.value)}</b>
          </div>
        ))}
      </details>
    </section>
  )
}
export type Report = ReturnType<typeof overview>
export function HistoryList({ data, report, show }: { data: Journal; report: Report; show: Show }) {
  const [limit, more] = useState(12)
  const rows = report.history
  const gaps = rows.some((r, i) => i > 0 && r.offset > rows[i - 1].offset + 1)
  return (
    <section className="card plan-panel">
      <div className="plan-heading">
        <h2>Historia wpisów</h2>
        <Button
          variant="outline"
          onClick={() =>
            csv([
              [
                'Miesiąc',
                'Aktywa',
                'Długi',
                'Majątek netto',
                'Kapitał FIRE',
                'Plan FIRE',
                'Dochód',
                'Wydatki',
                'Wpłata',
                'Wypłata',
                'Wynik FIRE',
                'Notatka',
              ],
              ...rows.map((r, i) => {
                const entry = data.entries[i]
                return [
                  r.month,
                  r.assets,
                  r.debt,
                  r.net,
                  r.capital,
                  r.expected,
                  entry.income,
                  entry.expenses,
                  entry.deposit,
                  entry.withdrawal,
                  r.performance ?? '',
                  entry.note,
                ]
              }),
            ])
          }
        >
          <Download />
          CSV
        </Button>
      </div>
      {gaps && (
        <Button variant="outline" onClick={() => show({ kind: 'entry' })}>
          <Plus />
          Uzupełnij brakujący miesiąc
        </Button>
      )}
      {rows
        .slice(-limit)
        .reverse()
        .map((r, i) => {
          const entry = data.entries[data.entries.length - i - 1]
          return (
            <div key={r.month} className="plan-record">
              <div className="plan-heading">
                <span>
                  <strong>{monthLabel(r.month)}</strong>
                  <small>{money(r.net)} netto</small>
                </span>
                <div className="flex">
                  <IconButton
                    label={'Edytuj ' + monthLabel(r.month)}
                    onClick={() => show({ kind: 'entry', month: r.month })}
                  >
                    <Pencil />
                  </IconButton>
                  {rows.length > 1 && (
                    <IconButton
                      label={'Usuń ' + monthLabel(r.month)}
                      onClick={() => show({ kind: 'remove', month: r.month })}
                    >
                      <Trash2 />
                    </IconButton>
                  )}
                </div>
              </div>
              <details>
                <summary>Kapitał FIRE · {money(r.capital)}</summary>
                {entry.positions.map((p, j) => (
                  <div key={j} className="plan-line">
                    <span>
                      {p.name}
                      {p.fire ? ' · FIRE' : ''}
                    </span>
                    <b>{money(p.group === 'debt' ? -p.value : p.value)}</b>
                  </div>
                ))}
                <p className="note">
                  Wpłata {money(entry.deposit)} · wypłata {money(entry.withdrawal)} · wynik{' '}
                  {r.performance === null ? 'brak pełnego okresu' : signed(r.performance)}
                </p>
                <p className="note">
                  Dochód {money(entry.income)} · wydatki {money(entry.expenses)} · oszczędności{' '}
                  {percent(r.savings)}
                </p>
                <p className="note">
                  Planowane saldo {money(r.expected)} · odchylenie {signed(r.delta)}
                </p>
                {entry.note && <p>{entry.note}</p>}
              </details>
            </div>
          )
        })}
      {limit < rows.length && (
        <Button variant="outline" onClick={() => more(limit + 12)}>
          Pokaż starsze wpisy
        </Button>
      )}
    </section>
  )
}
export function Goals({ report, show }: { report: Report; show: Show }) {
  return (
    <section className="card plan-panel">
      <div className="plan-heading">
        <h2>Moje cele</h2>
        <Button
          variant="outline"
          disabled={report.goals.length >= 30}
          onClick={() => show({ kind: 'goal' })}
        >
          <Plus />
          Dodaj cel
        </Button>
      </div>
      {!report.goals.length && (
        <p className="note">
          Dodaj np. poduszkę finansową albo pierwszy milion. Postęp zaktualizuje się po każdym wpisie.
        </p>
      )}
      {report.goals.map((g) => (
        <article key={g.id} className="plan-record">
          <div className="plan-heading">
            <div>
              <h3>{g.name}</h3>
              <small>
                {byKind[g.kind]} · {monthLabel(g.by)}
              </small>
            </div>
            <div className="flex">
              <IconButton label={'Edytuj cel ' + g.name} onClick={() => show({ kind: 'goal', goal: g })}>
                <Pencil />
              </IconButton>
              <IconButton label={'Usuń cel ' + g.name} onClick={() => show({ kind: 'remove', goal: g })}>
                <Trash2 />
              </IconButton>
            </div>
          </div>
          <progress aria-label={g.name} max={1} value={Math.min(1, Math.max(0, g.balance / g.amount))} />
          <div className="plan-line">
            <span>
              {money(g.balance)} z {money(g.amount)}
            </span>
            <b>{percent(g.balance / g.amount)}</b>
          </div>
          <small>
            {g.gap === 0
              ? 'Cel osiągnięty'
              : g.monthly === null
                ? 'Termin minął lub przypada teraz. Brakuje ' + money(g.gap)
                : 'Potrzeba ' + money(g.monthly) + ' miesięcznie od ostatniego wpisu, bez odsetek.'}
          </small>
        </article>
      ))}
    </section>
  )
}
