import { useId, useState, type ReactNode, type ComponentProps } from 'react'
import { Dialog, Popover } from 'radix-ui'
import { CircleHelp, Download, Upload, X } from 'lucide-react'
import { Button } from './button'
import { csv } from '../../utils/format'
export function IconButton({
  label,
  children,
  ...rest
}: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Button size="icon" variant="ghost" title={label} aria-label={label} {...rest}>
      {children}
    </Button>
  )
}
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
export function Tip({ text }: { text: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label="Wyjaśnienie" className="tip">
        <CircleHelp size={15} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={4} collisionPadding={14} className="bubble">
          {text}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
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
export function Import({ label, onFile }: { label: string; onFile: (text: string) => void }) {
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
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              if (file.size > 25000000) throw Error()
              onFile(await file.text())
              set(false)
            } catch {
              set(true)
            }
          }}
        />
      </label>
      {err && (
        <p role="alert" className="negative">
          Niepoprawny plik. Sprawdź format JSON, unikalność symbolu, kolejność dat i rozmiar do 25 MB.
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
            {tip && <Tip text={tip} />}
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
}: {
  title: string
  heads: string[]
  rows: (string | number)[][]
  raw?: (string | number)[][]
  open?: boolean
}) {
  return (
    <details className="card" open={open}>
      <summary>{title}</summary>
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
            {rows.map((r, i) => (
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
        <Button variant="outline" onClick={() => csv([heads, ...(raw ?? rows)])}>
          <Download />
          Eksport CSV
        </Button>
      </div>
    </details>
  )
}
