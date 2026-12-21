import { useState, type ReactNode } from 'react'
import { num } from '../../utils/format'
import { Seg } from '../ui/shared'
export function Field({
  label,
  value,
  set,
  suffix = 'zł',
  min = 0,
  max = 1e10,
  step = 1,
  range,
  integer = false,
  children,
}: {
  label: string
  value: number
  set: (n: number) => void
  suffix?: string
  min?: number
  max?: number
  step?: number
  range?: number
  integer?: boolean
  children?: ReactNode
}) {
  const [edit, change] = useState<string | null>(null)
  const limit = range ?? max
  const valid = (n: number) => Math.max(min, Math.min(max, integer ? Math.round(n) : n))
  return (
    <div className="field">
      <label className="caption">
        {label}
        <span className="box">
          <input
            inputMode={integer ? 'numeric' : 'decimal'}
            aria-label={label}
            value={edit ?? num(value, Number.isInteger(value) ? 0 : 2)}
            onFocus={(e) => {
              change(String(value).replace('.', ','))
              e.target.select()
            }}
            onBlur={() => change(null)}
            onChange={(e) => {
              const s = e.target.value.replace(/\s/g, '')
              if (!/^-?\d*([.,]\d{0,2})?$/.test(s)) return
              change(s)
              const n = Number(s.replace(',', '.'))
              if (Number.isFinite(n)) set(valid(n))
            }}
          />
          {!children && <span>{suffix}</span>}
        </span>
      </label>
      {children}
      {range !== undefined && (
        <input
          type="range"
          min={min}
          max={limit}
          step={step}
          value={Math.min(limit, value)}
          aria-label={'Suwak · ' + label}
          style={
            {
              '--fill': ((Math.min(limit, value) - min) / Math.max(1, limit - min)) * 100 + '%',
            } as React.CSSProperties
          }
          onChange={(e) => set(+e.target.value)}
        />
      )}
    </div>
  )
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string
  value: boolean
  set: (b: boolean) => void
}) {
  return (
    <button role="switch" aria-checked={value} className="toggle" onClick={() => set(!value)}>
      {label}
      <span />
    </button>
  )
}
export function Choice<T extends string>({
  label,
  value,
  set,
  options,
}: {
  label: string
  value: T
  set: (v: T) => void
  options: [T, string][]
}) {
  return (
    <div className="caption">
      {label}
      <Seg label={label} value={value} onChange={set} options={options} />
    </div>
  )
}
export function Tax({ value, set }: { value: 0 | 19; set: (v: 0 | 19) => void }) {
  return (
    <Choice
      label="Podatek od zysku"
      value={String(value)}
      set={(v) => set(v === '0' ? 0 : 19)}
      options={[
        ['0', 'Bez podatku'],
        ['19', 'Belka 19%'],
      ]}
    />
  )
}
