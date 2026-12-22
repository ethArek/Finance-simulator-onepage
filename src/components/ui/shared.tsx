import { useId, useState, useRef, type ReactNode } from 'react'
import { Dialog, Tooltip } from 'radix-ui'
import { CircleHelp, Download, Upload, X } from 'lucide-react'
import { Button, IconButton } from './button'
import { csv } from '../../utils/format'
export { IconButton } from './button'
export function Modal({
  title,
  children,
  close,
  kind = '',
}: {
  title: string
  children: ReactNode
  close: () => void
  kind?: string
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={'modal ' + kind} aria-describedby={undefined}>
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title>{title}</Dialog.Title>
            <IconButton label="Zamknij" onClick={close}>
              <X />
            </IconButton>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Tip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false)
  const clicked = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)
  function change(next: boolean) {
    if (!next) clicked.current = false
    setOpen(next)
  }
  return (
    <Tooltip.Root open={open} onOpenChange={change}>
      <Tooltip.Trigger
        ref={trigger}
        type="button"
        className="tip"
        aria-label={'Wyjaśnij: ' + label}
        onPointerDown={(event) => {
          // Keep a hovered tooltip visible through the first click.
          if (open) event.preventDefault()
        }}
        onClick={(event) => {
          // Radix normally dismisses on click. A tap must also work without hover.
          event.preventDefault()
          clicked.current = !clicked.current
          change(clicked.current)
        }}
      >
        <CircleHelp size={16} aria-hidden="true" />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className="bubble explanation"
          sideOffset={1}
          collisionPadding={12}
          hideWhenDetached
          onPointerDownOutside={(event) => {
            // The trigger is outside the portal. Let its click handle the toggle once.
            if (event.target instanceof Node && trigger.current?.contains(event.target))
              event.preventDefault()
          }}
        >
          <strong>{label}</strong>
          {text}
          <Tooltip.Arrow width={12} height={6} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="seg">
      {options.map(([k, v]) => (
        <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>
          {v}
        </button>
      ))}
    </div>
  )
}
export function Import({
  label,
  onFile,
  onCSV,
  errorText,
}: {
  errorText?: string
  onCSV?: (text: string) => void
  label: string
  onFile: (text: string) => void
}) {
  const id = useId()
  const [err, set] = useState(false)
  return (
    <>
      <label className="btn file outline-button" htmlFor={id}>
        <Upload />
        {label}
        <input
          className="sr-only"
          type="file"
          id={id}
          accept={onCSV ? '.json,.csv,text/csv,application/json' : '.json,application/json'}
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              if (file.size > 25000000) throw Error()
              const text = await file.text()
              if (!text.trim()) throw Error()
              if (onCSV && file.name.toLowerCase().endsWith('.csv')) onCSV(text)
              else onFile(text)
              set(false)
            } catch {
              set(true)
            }
          }}
        />
      </label>
      {err && (
        <p role="alert" className="negative">
          {errorText ??
            'Niepoprawny plik. Sprawdź format JSON, unikalność symbolu, kolejność dat i rozmiar do 25 MB.'}
        </p>
      )}
    </>
  )
}
export type Metric = [string, ReactNode, string?, string?]
export function Stats({ items }: { items: Metric[] }) {
  return (
    <div className="stats">
      {items.map(([name, value, color, tip]) => (
        <div key={name}>
          <span className="sub">
            {name}
            {tip && <Tip label={name} text={tip} />}
          </span>
          <strong className={color}>{value}</strong>
        </div>
      ))}
    </div>
  )
}
export function Table({
  title,
  heads,
  rows,
  raw,
  open = false,
  tip,
}: {
  title: string
  heads: string[]
  rows: (string | number)[][]
  raw?: (string | number)[][]
  open?: boolean
  tip?: string
}) {
  const [limit, more] = useState(60)
  return (
    <details className={tip ? 'card explained-table' : 'card'} open={open}>
      <summary>{title}</summary>
      {tip && <Tip label={title} text={tip} />}
      <div className="table-box">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j} data-label={heads[j]}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {limit < rows.length && (
          <Button variant="outline" onClick={() => more(limit + 60)}>
            Pokaż dalsze wiersze ({rows.length - limit})
          </Button>
        )}
        <Button variant="outline" onClick={() => csv([heads, ...(raw ?? rows)])}>
          <Download />
          Eksport CSV
        </Button>
      </div>
    </details>
  )
}
