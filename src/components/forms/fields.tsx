import { useId, useState, type ReactNode } from 'react'
import { num } from '../../utils/format'
import { Seg, Tip } from '../ui/shared'
export function Field({
  label,
  tip,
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
  tip?: string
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
  const id = useId()
  const [edit, change] = useState<string | null>(null)
  const limit = range ?? max
  const valid = (n: number) => Math.max(min, Math.min(max, integer ? Math.round(n) : n))
  return (
    <div className="field">
      <div className="caption">
        <div>
          <label htmlFor={id}>{label}</label>
          {tip && <Tip label={label} text={tip} />}
        </div>
        <span className="box">
          <input
            id={id}
            inputMode={integer ? 'numeric' : 'decimal'}
            aria-label={label}
            value={edit ?? num(value, Number.isInteger(value) ? 0 : 2)}
            onFocus={(e) => e.target.select()}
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
      </div>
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
  tip,
  value,
  set,
}: {
  label: string
  tip?: string
  value: boolean
  set: (b: boolean) => void
}) {
  return (
    <div className="toggle-row">
      <button role="switch" aria-checked={value} className="toggle" onClick={() => set(!value)}>
        {label}
        <span />
      </button>
      {tip && <Tip label={label} text={tip} />}
    </div>
  )
}
export function Choice<T extends string>({
  label,
  tip,
  value,
  set,
  options,
}: {
  label: string
  tip?: string
  value: T
  set: (v: T) => void
  options: [T, string][]
}) {
  return (
    <div className="caption">
      <div>
        {label}
        {tip && <Tip label={label} text={tip} />}
      </div>
      <Seg label={label} value={value} onChange={set} options={options} />
    </div>
  )
}
export function Tax({ value, set }: { value: 0 | 19; set: (v: 0 | 19) => void }) {
  return (
    <Choice
      label="Podatek od zysku"
      tip="Symulacja nalicza podatek Belki raz, przy wypłacie, tylko od dodatniego zysku. Wybierz 0%, jeśli zakładasz zwolnienie z podatku."
      value={String(value)}
      set={(v) => set(v === '0' ? 0 : 19)}
      options={[
        ['0', 'Bez podatku'],
        ['19', 'Belka 19%'],
      ]}
    />
  )
}
