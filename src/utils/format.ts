import type { Currency } from '../types'
import { format, parseISO } from 'date-fns'
import { pl } from 'date-fns/locale/pl'
const formatters = new Map<number, Intl.NumberFormat>()
function formatter(d: number) {
  let fmt = formatters.get(d)
  if (!fmt) {
    fmt = new Intl.NumberFormat('pl-PL', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
      useGrouping: 'always',
    })
    formatters.set(d, fmt)
  }
  return fmt
}
export const num = (v: number, d = 2) =>
  Number.isFinite(v)
    ? Math.abs(v) >= 1e15
      ? v.toExponential(2).replace('.', ',')
      : formatter(d).format(v)
    : '—'
export const units = { PLN: 'zł', USD: 'USD', EUR: 'EUR' }
export const money = (v: number, c: Currency = 'PLN', d = 2) => num(v, d) + ' ' + units[c]
export const percent = (v: number | null, sign = false) =>
  v === null || !Number.isFinite(v) ? '—' : (sign && v > 0 ? '+' : '') + num(v * 100) + '%'
export const tone = (v: number | null) => (!v ? '' : v > 0 ? 'positive' : 'negative')
export const dateLabel = (date: string, pattern = 'd MMM yyyy') =>
  format(parseISO(date), pattern, { locale: pl })
const yearCount = (n: number) =>
  n +
  (n === 1 ? ' rok' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? ' lata' : ' lat')
export const period = (months: number | null) =>
  months === null
    ? 'Poza horyzontem'
    : months === 0
      ? 'Teraz'
      : [
          months >= 12 ? yearCount(Math.floor(months / 12)) : '',
          months % 12 ? (months % 12) + ' mies.' : '',
        ]
          .join(' ')
          .trim()
export function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function csv(rows: (string | number)[][]) {
  const cells = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = typeof cell === 'number' ? String(cell).replace('.', ',') : cell
          return (
            '"' +
            (typeof cell === 'string' && /^\s*[=+@-]/.test(s) ? "'" : '') +
            s.replaceAll('"', '""') +
            '"'
          )
        })
        .join(';'),
    )
    .join('\r\n')
  download('finora.csv', '\uFEFF' + cells, 'text/csv;charset=utf-8')
}

export const signed = (n: number) => (n > 0.004 ? '+' : '') + money(n)
