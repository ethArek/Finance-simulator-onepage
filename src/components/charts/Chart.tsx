import { useId, useMemo, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import { IconButton, Modal, Tip } from '../ui/shared'
import { sample } from '../../utils/sample'
import { num, dateLabel } from '../../utils/format'
import type { ReactNode } from 'react'
export type Series = { key: string; label: string; color?: string; dash?: boolean; tip?: string }
export type Point = { x: string; [key: string]: string | number | undefined }
const palette = ['#976aff', '#31c6aa', '#f9af54', '#60a5fa', '#ed74b5', '#a3e635', '#ef706b', '#c4b5fd']
export default function Chart({
  rows,
  series,
  title,
  format,
  actions,
  stack,
  reference,
  dates = false,
  monthly = false,
}: {
  rows: Point[]
  series: Series[]
  title: string
  format: (v: number) => string
  actions?: ReactNode
  stack?: boolean
  reference?: number
  dates?: boolean
  monthly?: boolean
}) {
  const [from, left] = useState(0),
    [to, right] = useState(100)
  const [divisions, setDivisions] = useState(() => (window.innerWidth < 520 ? 3 : 6))
  const [full, expand] = useState(false),
    [hidden, hide] = useState<string[]>([])
  const id = useId().replaceAll(':', '') + (full ? 'full' : '')
  const lines = series.map((s, i) => ({ ...s, color: s.color ?? palette[i % palette.length] }))
  const shown = lines.filter((s) => !hidden.includes(s.key))
  const active = shown.length ? shown : lines
  const keys = active.map((s) => s.key).join(',')
  const data = useMemo(
    () =>
      sample(
        rows.slice(
          Math.floor((from * (rows.length - 1)) / 100),
          1 + Math.ceil((to * (rows.length - 1)) / 100),
        ),
        keys.split(','),
        Math.min(650, Math.max(260, divisions * 90)),
      ).map((pt) => ({ ...pt, time: dates ? Date.parse(pt.x) : 0 })),
    [rows, keys, dates, from, to, divisions],
  )
  const ticks = useMemo(() => {
    const count = Math.min(divisions, data.length - 1)
    if (count <= 0) return undefined
    return Array.from({ length: count + 1 }, (_, i) => {
      return dates
        ? data[0].time + Math.round(((data[data.length - 1].time - data[0].time) * i) / count)
        : data[Math.round(((data.length - 1) * i) / count)].x
    })
  }, [dates, data, divisions])
  const span = dates ? Date.parse(data.at(-1)?.x ?? '') - Date.parse(data[0]?.x ?? '') : 0
  const asDate = (n: string | number) => new Date(Number(n)).toISOString().slice(0, 10)
  const tick = (v: string) =>
    dates
      ? dateLabel(
          asDate(v),
          span > 126230400000
            ? 'yyyy'
            : span > 31536000000
              ? 'MMM yy'
              : span > 7900000000
                ? 'MMM'
                : 'd MMM',
        )
      : v
  function body() {
    return (
      <>
        <div className="chart-head">
          <h2>{title}</h2>
          <div className="flex items-center gap-2">
            {actions}
            {!full && (
              <IconButton label="Powiększ wykres" onClick={() => expand(true)}>
                <Maximize2 />
              </IconButton>
            )}
          </div>
        </div>
        <div className="legend">
          {series.map((s, i) => (
            <div className="legend-item" key={s.key}>
              <button
                aria-pressed={active.some((line) => line.key === s.key)}
                onClick={() =>
                  hide(
                    hidden.includes(s.key)
                      ? hidden.filter((k) => k !== s.key)
                      : active.length > 1
                        ? [...hidden, s.key]
                        : hidden,
                  )
                }
              >
                <i
                  className={s.dash ? 'dashed' : ''}
                  style={{ color: s.color ?? palette[i % palette.length] }}
                />
                {s.label}
              </button>
              {s.tip && <Tip label={s.label} text={s.tip} />}
            </div>
          ))}
        </div>
        <div className="plot">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            onResize={(width) => setDivisions(Math.max(2, Math.min(10, Math.floor((width - 60) / 95))))}
          >
            <AreaChart
              data={data}
              stackOffset={stack ? 'sign' : undefined}
              margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
            >
              <defs>
                {active.map((s, i) => (
                  <linearGradient key={s.key} id={id + i} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity={stack ? 0.82 : 0.4} />
                    <stop offset="100%" stopColor={s.color} stopOpacity={stack ? 0.55 : 0.015} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 5" />
              <XAxis
                dataKey={dates ? 'time' : 'x'}
                type={dates ? 'number' : 'category'}
                domain={dates ? ['dataMin', 'dataMax'] : undefined}
                ticks={ticks}
                interval="preserveStartEnd"
                tickFormatter={tick}
                minTickGap={24}
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                height={36}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
              />
              <YAxis
                width="auto"
                allowDecimals
                tickCount={6}
                tickFormatter={(v) =>
                  Math.abs(v) >= 1e6
                    ? num(v / 1e6, 1) + ' mln'
                    : Math.abs(v) >= 1000
                      ? num(v / 1000, Math.abs(v) % 1000 ? 1 : 0) + ' tys.'
                      : num(v, v % 1 ? 1 : 0)
                }
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
              />
              <Tooltip
                cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4' }}
                isAnimationActive={false}
                content={({ active: show, payload, label }) =>
                  show && payload?.length ? (
                    <div className="bubble">
                      <b>
                        {dates
                          ? dateLabel(asDate(String(label)), monthly ? 'LLLL yyyy' : 'd MMM yyyy')
                          : label}
                      </b>
                      {payload.map((item) => (
                        <div key={item.dataKey as string}>
                          <span style={{ color: item.color }}>● </span>
                          {item.name} <strong>{format(Number(item.value))}</strong>
                        </div>
                      ))}
                    </div>
                  ) : null
                }
              />
              {reference != null && (
                <ReferenceLine
                  y={reference}
                  ifOverflow="extendDomain"
                  stroke="var(--accent)"
                  strokeDasharray="6 4"
                  label={{ value: 'Cel FIRE', position: 'insideTopLeft', fill: 'var(--accent)' }}
                />
              )}
              {active.map((s, i) => (
                <Area
                  key={s.key}
                  name={s.label}
                  dataKey={s.key}
                  type="linear"
                  connectNulls={false}
                  stackId={stack ? 'all' : undefined}
                  stroke={s.color}
                  strokeWidth={s.dash ? 1.8 : 2.4}
                  strokeDasharray={s.dash ? '6 5' : undefined}
                  fill={s.dash ? 'none' : `url(#${id + i})`}
                  isAnimationActive={false}
                  activeDot={{ r: 5 }}
                  dot={data.length === 1}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {full && rows.length > 2 && (
          <div className="form-grid zoom">
            <label>
              Od · {data[0]?.x}
              <input
                type="range"
                min={0}
                max={99}
                value={from}
                onChange={(e) => left(Math.min(to - 1, +e.target.value))}
              />
            </label>
            <label>
              Do · {data.at(-1)?.x}
              <input
                type="range"
                min={1}
                max={100}
                value={to}
                onChange={(e) => right(Math.max(from + 1, +e.target.value))}
              />
            </label>
          </div>
        )}
      </>
    )
  }
  return (
    <section className="card chart">
      {!full ? body() : <div className="chart-loading" />}
      {full && (
        <Modal
          title="Pełny ekran"
          kind="full"
          close={() => {
            expand(false)
            left(0)
            right(100)
          }}
        >
          {body()}
        </Modal>
      )}
    </section>
  )
}
