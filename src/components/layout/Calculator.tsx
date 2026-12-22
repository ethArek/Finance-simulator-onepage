import { useEffect, useState, type ReactNode } from 'react'
import {
  Undo2,
  Printer,
  Bookmark,
  RotateCcw,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { undoChange, useStore, defaults } from '../../stores'
import { money, tone } from '../../utils/format'
import { Button } from '../ui/button'
import { IconButton, Modal, Tip } from '../ui/shared'
import type { Simulation, Summary } from '../../types'
import Artwork from './Artwork'
export function Hero({
  summary,
  gain,
  badge,
  tip,
  children,
}: {
  summary: Summary
  gain: number
  badge: string
  tip: string
  children: ReactNode
}) {
  const Trend = gain >= 0 ? TrendingUp : TrendingDown
  const amount = money(summary.value, summary.currency)
  return (
    <section className="card hero">
      <Artwork />
      <div className="relative">
        <div className="hero-label">
          {summary.label}
          <Tip label={summary.label} text={tip} />
        </div>
        <div className="big">
          <strong className={amount.length > 16 ? 'long' : ''}>{amount}</strong>
          <span className={'badge ' + tone(gain)}>
            <Trend size={17} />
            {badge}
          </span>
        </div>
        <div className="hero-info">{children}</div>
      </div>
    </section>
  )
}
export function Calculator({
  sim,
  summary,
  form,
  hero,
  chart,
  children,
  onReset,
}: {
  sim: Simulation
  summary?: Summary
  form: ReactNode
  hero: ReactNode
  chart?: ReactNode
  children?: ReactNode
  onReset?: () => void
}) {
  const [desktop, display] = useState(() => window.matchMedia('(min-width: 960px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(min-width: 960px)')
    const resize = () => display(media.matches)
    const print = () => display(true)
    media.addEventListener('change', resize)
    window.addEventListener('beforeprint', print)
    window.addEventListener('afterprint', resize)
    return () => {
      media.removeEventListener('change', resize)
      window.removeEventListener('beforeprint', print)
      window.removeEventListener('afterprint', resize)
    }
  }, [])
  const [edit, show] = useState(false),
    [saving, save] = useState(false),
    [name, rename] = useState('')
  const persist = useStore((s) => s.persist)
  const [toast, message] = useState('')
  function reset() {
    useStore.setState({ [sim.type]: defaults[sim.type] })
    onReset?.()
  }
  return (
    <>
      <div className="title">
        <Button
          disabled={!summary}
          onClick={() => {
            rename('')
            save(true)
          }}
          aria-label="Zapisz symulację"
        >
          <Bookmark />
          <span>Zapisz symulację</span>
        </Button>
      </div>
      {toast && (
        <div role="status" className="notice">
          {toast}
        </div>
      )}
      <div className="dashboard">
        {desktop && (
          <aside className="card">
            <div className="panel-title">
              <SlidersHorizontal />
              <h2>Parametry</h2>
              <IconButton label="Cofnij zmianę" onClick={() => undoChange(sim.type)}>
                <Undo2 />
              </IconButton>
              <IconButton label="Przywróć domyślne" onClick={reset}>
                <RotateCcw />
              </IconButton>
            </div>
            {form}
          </aside>
        )}
        <div className="results">
          {hero}
          {chart}
          <Button className="edit-mobile" onClick={() => show(true)}>
            <SlidersHorizontal /> Zmień parametry
          </Button>
          {children}
          <Button
            variant="outline"
            onClick={() => {
              window.dispatchEvent(new Event('beforeprint'))
              window.setTimeout(() => window.print(), 250)
            }}
          >
            <Printer />
            Drukuj lub zapisz PDF
          </Button>
        </div>
      </div>
      {edit && (
        <Modal kind="sheet" title="Zmień parametry" close={() => show(false)}>
          <div className="summary-bar">
            <span>{summary?.label ?? 'Sprawdź parametry'}</span>
            <strong>{summary && money(summary.value, summary.currency)}</strong>
          </div>
          <div className="form-scroll">{form}</div>
          <div className="flex gap-2 pt-3">
            <IconButton label="Cofnij zmianę" onClick={() => undoChange(sim.type)}>
              <Undo2 />
            </IconButton>
            <IconButton label="Przywróć domyślne" onClick={reset}>
              <RotateCcw />
            </IconButton>
            <Button className="grow" onClick={() => show(false)}>
              Pokaż wyniki
            </Button>
          </div>
        </Modal>
      )}
      {saving && summary && (
        <Modal title="Zapisz symulację" close={() => save(false)}>
          <form
            className="grid gap-4 pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              const now = new Date().toISOString()
              persist({
                items: [
                  {
                    ...sim,
                    name: name.trim(),
                    summary,
                    createdAt: now,
                    updatedAt: now,
                    id: crypto.randomUUID(),
                    schemaVersion: 1,
                  },
                  ...useStore.getState().items,
                ],
              })
              save(false)
              message(
                useStore.getState().error
                  ? 'Sprawdź ostrzeżenie o zapisie i wyeksportuj kopię.'
                  : 'Dodano do zapisanych symulacji.',
              )
              setTimeout(() => message(''), 3000)
            }}
          >
            <label className="caption">
              Nazwa symulacji
              <input
                className="box"
                maxLength={100}
                value={name}
                onChange={(e) => rename(e.target.value)}
                required
                placeholder="Mój plan"
              />
            </label>
            {sim.type === 'HISTORICAL' && sim.params.privateSymbols.length > 0 && (
              <p>Po odświeżeniu strony trzeba ponownie zaimportować prywatne pliki notowań.</p>
            )}
            <Button disabled={!name.trim()}>Zapisz</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
