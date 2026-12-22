import { useState } from 'react'
import { Plus, Trash2, ArrowRight } from 'lucide-react'
import { Field, Toggle } from '../../components/forms/fields'
import { Button, IconButton } from '../../components/ui/button'
import { Modal } from '../../components/ui/shared'
import { money, dateLabel } from '../../utils/format'
import { totals, shift } from '../../engines/journal'
import {
  groups,
  type Journal,
  type Assumptions,
  type Position,
  type Snapshot,
  type Goal,
} from '../../schemas/plan'
import { useStore } from '../../stores'
import type { Compound, Fire } from '../../types'
export const monthLabel = (m: string) => dateLabel(m + '-01', 'LLLL yyyy')
const emptyPosition: Position = { name: '', group: 'funds', value: 0, fire: true }
const emptySettings: Assumptions = {
  age: 30,
  years: 20,
  target: 5000,
  payment: 2000,
  rate: 8,
  inflation: 3,
  swr: 4,
}
type Action =
  | { kind: 'entry'; month?: string }
  | { kind: 'settings' }
  | { kind: 'goal'; goal?: Goal }
  | { kind: 'remove'; month?: string; goal?: Goal }
  | { kind: 'restore'; data: Journal }
export type Edit = { source: Journal | null; action: Action; version: string | null }
type Props = {
  today: string
  edit: Edit
  close: () => void
  save: (data: Journal | null) => Promise<string>
}
function Inputs({ p, set }: { p: Assumptions; set: (data: Assumptions) => void }) {
  const fire = useStore((s) => s.FIRE),
    capital = useStore((s) => s.COMPOUND),
    saved = useStore((s) => s.items)
  const [copy, select] = useState('')
  function take(v: Fire | Compound) {
    const common = {
      rate: v.rate,
      inflation: v.inflation,
      payment: 'auto' in v && v.auto ? Math.max(0, v.income - v.expenses) : v.payment,
    }
    if ('age' in v)
      set({
        ...p,
        ...common,
        target: v.target,
        swr: v.swr,
        age: v.age,
        years: Math.min(50, Math.max(1, (v.retirementAge ?? v.age + p.years) - v.age)),
      })
    else set({ ...p, ...common, years: v.years })
  }
  function field(
    key: keyof Assumptions,
    label: string,
    suffix: string,
    min: number,
    max: number,
    integer = false,
  ) {
    return (
      <Field
        label={label}
        suffix={suffix}
        min={min}
        max={max}
        integer={integer}
        value={p[key]}
        set={(n) => set({ ...p, [key]: n })}
      />
    )
  }
  return (
    <>
      <label className="caption">
        Skopiuj założenia z kalkulatora
        <select
          className="box"
          value={copy}
          onChange={(e) => {
            const v = e.target.value
            select(v)
            if (v === 'fire') take(fire)
            if (v === 'capital') take(capital)
            const source = saved.find((s) => s.id === v)
            if (source && source.type !== 'HISTORICAL') take(source.params)
          }}
        >
          <option value="">Wpiszę samodzielnie</option>
          <option value="fire">FIRE · bieżące ustawienia</option>
          <option value="capital">Kapitał · bieżące ustawienia</option>
          {saved
            .filter((i) => i.type !== 'HISTORICAL')
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.type === 'FIRE' ? 'FIRE' : 'Kapitał'} · {i.name}
              </option>
            ))}
        </select>
      </label>
      <small>
        Przenosisz kwotę wpłaty, roczną stopę, inflację i horyzont. Z FIRE także wiek, wydatki i SWR.
        Kapitał wynika wyłącznie z Twoich wpisów.
      </small>
      {field('age', 'Wiek na początku planu', 'lat', 1, 100, true)}
      {field('years', 'Czas na realizację od startu', 'lat', 1, 50, true)}
      {field('payment', 'Planowana wpłata miesięczna', 'zł', 0, 1e10)}
      {field('target', 'Wydatki miesięczne na FIRE', 'zł', 1, 1e10)}
      {field('swr', 'Roczna stopa wypłat (SWR)', '%', 2.5, 6)}
      {field('rate', 'Roczny zwrot przed inflacją', '%', -50, 50)}
      {field('inflation', 'Roczna inflacja', '%', -10, 30)}
      <p className="note">
        Kwoty podaj w cenach pierwszego wpisu. Wpłaty i wydatki rosną z inflacją. Zmiana założeń
        przelicza cały plan. Wartości wpisów pozostają bez zmian.
      </p>
    </>
  )
}

function Positions({ rows, set }: { rows: Position[]; set: (v: Position[]) => void }) {
  return (
    <>
      {rows.map((row, i) => {
        const change = (patch: Partial<Position>) =>
          set(rows.map((a, j) => (i === j ? { ...row, ...patch } : a)))
        return (
          <section className="plan-position" key={i}>
            <div className="flex items-center justify-between">
              <h3>Pozycja {i + 1}</h3>
              {rows.length > 1 && (
                <IconButton
                  label={'Usuń pozycję ' + (i + 1)}
                  onClick={() => set(rows.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </IconButton>
              )}
            </div>
            <label>
              Kategoria
              <select
                className="box"
                value={row.group}
                onChange={(e) => {
                  const group = e.target.value as Position['group']
                  change({ group, fire: !['property', 'cash', 'debt', 'other'].includes(group) })
                }}
              >
                {Object.entries(groups).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nazwa (opcjonalna)
              <input
                className="box"
                placeholder={groups[row.group]}
                maxLength={70}
                value={row.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <Field
              label={row.group === 'debt' ? 'Pozostały dług' : 'Wartość pozycji'}
              value={row.value}
              set={(value) => change({ value })}
            />
            {row.group !== 'debt' && (
              <Toggle
                label="Wliczaj do FIRE"
                value={row.fire}
                set={(fire) => change({ fire })}
                tip="Zaznacz tylko środki, które będą finansowały niezależność. Każde aktywo zwiększa majątek netto."
              />
            )}
          </section>
        )
      })}
      <Button
        variant="outline"
        disabled={rows.length >= 100}
        onClick={() => set([...rows, { ...emptyPosition }])}
      >
        <Plus />
        Dodaj pozycję
      </Button>
    </>
  )
}

export function Editor({ today, edit: { source, action }, close, save }: Props) {
  const list = source?.entries ?? [],
    last = list.at(-1)
  const existing =
    action.kind === 'entry' && action.month ? list.find((s) => s.month === action.month) : undefined
  const oldGoal = action.kind === 'goal' ? action.goal : undefined
  const [goal, update] = useState<Goal>(
    () =>
      oldGoal ?? {
        id: crypto.randomUUID(),
        amount: 100000,
        by: shift(today, 24),
        kind: 'capital',
        name: '',
      },
  )
  const [p, set] = useState(source?.settings ?? emptySettings)
  const [entry, change] = useState<Snapshot>(() => {
    if (existing) return existing
    const gap = list.find((s, i) => i > 0 && shift(list[i - 1].month, 1) < s.month)
    const month = last?.month === today && gap ? shift(gap.month, -1) : today
    const prior = list.filter((s) => s.month < month).at(-1)
    return {
      month,
      positions: prior?.positions ?? [{ ...emptyPosition }],
      income: prior?.income ?? 0,
      expenses: prior?.expenses ?? 0,
      deposit: 0,
      withdrawal: 0,
      note: '',
    }
  })
  const [step, advance] = useState(false),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const totalsNow = totals(entry)
  const { kind } = action
  const setup = kind === 'entry' && !source
  const duplicate = !existing && list.some((s) => s.month === entry.month)
  const removing = kind === 'remove'
  const title =
    kind === 'restore'
      ? 'Przywrócić kopię?'
      : kind === 'goal'
        ? oldGoal
          ? 'Edytuj cel'
          : 'Nowy cel'
        : kind === 'settings' || step
          ? 'Założenia planu'
          : removing
            ? action.month
              ? 'Usunąć wpis?'
              : action.goal
                ? 'Usunąć cel?'
                : 'Usunąć cały plan?'
            : setup
              ? 'Pierwszy wpis'
              : existing
                ? 'Edytuj miesiąc'
                : 'Dodaj miesiąc'
  function patch(data: Partial<Snapshot>) {
    change({ ...entry, ...data })
  }
  async function submit() {
    let next: Journal | null = source
    if (action.kind === 'restore') next = action.data
    else if (action.kind === 'remove' && source) {
      next = action.goal
        ? { ...source, goals: source.goals.filter((x) => x.id !== action.goal!.id) }
        : action.month
          ? { ...source, entries: list.filter((x) => x.month !== action.month) }
          : null
    } else if (action.kind === 'goal' && source) {
      if (!goal.name.trim() || !goal.by || (goal.by < list[0].month && goal.by !== oldGoal?.by)) {
        warn('Podaj nazwę i termin od pierwszego miesiąca planu.')
        return
      }
      next = { ...source, goals: [...source.goals.filter((x) => x.id !== goal.id), goal] }
    } else if (action.kind === 'settings' && source) next = { ...source, settings: p }
    else if (action.kind === 'entry') {
      if (
        !entry.month ||
        entry.month > today ||
        duplicate ||
        entry.month < (list[0]?.month ?? '1900-01')
      ) {
        warn('Wybierz wolny miesiąc od startu planu do dziś.')
        return
      }
      if (setup && !step) {
        warn('')
        advance(true)
        return
      }
      const clean = {
        ...entry,
        positions: entry.positions.map((a) => ({ ...a, name: a.name.trim() || groups[a.group] })),
      }
      next = {
        type: 'FINORA_PLAN',
        schemaVersion: 1,
        settings: p,
        entries: [...list.filter((e) => e.month !== entry.month), clean],
        goals: source?.goals ?? [],
      }
    }
    wait(true)
    const message = await save(next)
    wait(false)
    if (message) warn(message)
    else close()
  }
  return (
    <Modal title={title} kind="plan-modal" close={close}>
      {kind === 'entry' && (
        <div className="plan-summary">
          <small>Majątek netto</small>
          <strong>{money(totalsNow.net)}</strong>
          <small>Kapitał FIRE · {money(totalsNow.capital)}</small>
        </div>
      )}
      <div className="plan-scroll" key={String(step)}>
        {kind === 'entry' && !step && (
          <>
            <MonthPicker
              label="Miesiąc wpisu"
              value={entry.month}
              min={list[0]?.month ?? '1900-01'}
              max={today}
              locked={!!existing}
              set={(month) => {
                const base = list.filter((x) => x.month < month).at(-1)
                patch({
                  month,
                  ...(base && list.some((s) => entry.positions === s.positions)
                    ? { positions: base.positions }
                    : {}),
                })
              }}
            />
            {duplicate && (
              <p role="alert" className="negative">
                Masz już wpis za ten miesiąc. Edytuj go w historii lub wybierz inny miesiąc.
              </p>
            )}
            <small>
              {existing
                ? 'Popraw wartości dla tego miesiąca.'
                : last
                  ? 'Uzupełnij salda na koniec miesiąca. Sprawdź skopiowane pozycje i budżet.'
                  : 'Wpisz salda w złotych. Dodaj osobno inwestycje, oszczędności, nieruchomości i długi. Ten miesiąc wyznaczy początek planu.'}
            </small>
            <Positions rows={entry.positions} set={(positions) => patch({ positions })} />
            <h3>Przepływy w miesiącu</h3>
            <small>
              Wpłaty i wypłaty dotyczą kapitału FIRE i służą do obliczenia wyniku. Nie dodajemy ich
              ponownie do sald.
            </small>
            <Field
              label="Wpłacono na FIRE"
              value={entry.deposit}
              set={(deposit) => patch({ deposit })}
            />
            <Field
              label="Wypłacono z FIRE"
              value={entry.withdrawal}
              set={(withdrawal) => patch({ withdrawal })}
            />
            <Field label="Dochód netto" value={entry.income} set={(income) => patch({ income })} />
            <Field
              label="Wydatki bez inwestycji"
              value={entry.expenses}
              set={(expenses) => patch({ expenses })}
            />
            <label>
              Notatka
              <input
                className="box"
                maxLength={250}
                value={entry.note}
                onChange={(e) => patch({ note: e.target.value })}
              />
            </label>
          </>
        )}
        {(kind === 'settings' || step) && <Inputs p={p} set={set} />}
        {kind === 'goal' && (
          <>
            <label>
              Nazwa celu
              <input
                className="box"
                placeholder="np. Poduszka bezpieczeństwa"
                maxLength={70}
                value={goal.name}
                onChange={(e) => update({ ...goal, name: e.target.value })}
              />
            </label>
            <label>
              Źródło postępu
              <select
                className="box"
                value={goal.kind}
                onChange={(e) => update({ ...goal, kind: e.target.value as Goal['kind'] })}
              >
                <option value="capital">Kapitał FIRE</option>
                <option value="cash">Gotówka i lokaty</option>
                <option value="net">Majątek netto</option>
              </select>
            </label>
            <Field
              label="Kwota celu"
              min={1}
              value={goal.amount}
              set={(amount) => update({ ...goal, amount })}
            />
            <MonthPicker
              label="Termin"
              value={goal.by}
              min={oldGoal && oldGoal.by < list[0].month ? oldGoal.by : list[0].month}
              max="2199-12"
              set={(by) => update({ ...goal, by })}
            />
            <small>
              Cele obserwują wybrane saldo w złotych. Kilka celów może korzystać z tych samych pieniędzy.
              Nie rezerwujemy środków.
            </small>
          </>
        )}
        {action.kind === 'restore' && (
          <p>
            Kopia zawiera {action.data.entries.length} wpisów i {action.data.goals.length} celów. Ostatni
            miesiąc to {monthLabel(action.data.entries.at(-1)!.month)}. Zastąpisz bieżący plan na tym
            urządzeniu. Zapisane symulacje pozostaną bez zmian.
          </p>
        )}
        {action.kind === 'remove' && (
          <p>
            {action.month
              ? 'Usuniesz wpis za ' +
                monthLabel(action.month) +
                (list[0].month === action.month
                  ? '. Następny miesiąc stanie się początkiem planu. Sprawdź wiek, kwoty bazowe i termin po zmianie.'
                  : '.')
              : action.goal
                ? 'Usuniesz cel „' + action.goal.name + '”.'
                : 'Usuniesz wszystkie wpisy, cele i ustawienia planu z tej przeglądarki. Zapisane symulacje pozostaną bez zmian.'}{' '}
            Tej operacji nie można cofnąć.
          </p>
        )}
      </div>
      {error && (
        <p className="negative" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2 pt-3">
        <Button variant="outline" onClick={() => (step ? advance(false) : close())}>
          {step ? 'Wstecz' : 'Anuluj'}
        </Button>
        <Button
          className="grow"
          disabled={busy || (kind === 'entry' && duplicate)}
          variant={removing ? 'destructive' : 'default'}
          onClick={submit}
        >
          {removing ? (
            'Usuń trwale'
          ) : kind === 'restore' ? (
            'Przywróć plan'
          ) : setup && !step ? (
            <>
              Dalej
              <ArrowRight />
            </>
          ) : setup ? (
            'Utwórz plan'
          ) : kind === 'entry' ? (
            'Zapisz miesiąc'
          ) : (
            'Zapisz zmiany'
          )}
        </Button>
      </div>
    </Modal>
  )
}

function MonthPicker({
  label,
  value,
  min,
  max,
  locked,
  set,
}: {
  label: string
  value: string
  min: string
  max: string
  locked?: boolean
  set: (month: string) => void
}) {
  const [year, month] = value.split('-')
  const start = +min.slice(0, 4)
  const years = Array.from({ length: +max.slice(0, 4) - start + 1 }, (_, i) => start + i)
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="plan-month">
        <select
          className="box"
          aria-label={label}
          value={month}
          disabled={locked}
          onChange={(e) => set(year + '-' + e.target.value)}
        >
          {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => {
            const key = year + '-' + m
            return (
              <option key={m} value={m} disabled={key < min || key > max}>
                {dateLabel(key + '-01', 'LLLL')}
              </option>
            )
          })}
        </select>
        <select
          className="box"
          aria-label={'Rok · ' + label}
          value={year}
          disabled={locked}
          onChange={(e) => {
            const key = e.target.value + '-' + month
            set(key < min ? min : key > max ? max : key)
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
