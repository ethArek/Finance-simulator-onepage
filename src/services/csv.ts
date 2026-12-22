import { dataset } from '../schemas'
export const columns = ['date', 'close', 'adjustedClose', 'dividend', 'split', 'currency'] as const
export type Mapping = Record<(typeof columns)[number], number>
export function parseCSV(source: string) {
  const lines = source
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.trim())
  const delim = lines[0]?.includes(';') ? ';' : lines[0]?.includes('\t') ? '\t' : ','
  const split = (line: string) => {
    const row: string[] = []
    let field = '',
      quoted = false
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (c === '"') {
        if (quoted && line[i + 1] === '"') {
          field += c
          i++
        } else quoted = !quoted
      } else if (!quoted && c === delim) {
        row.push(field.trim())
        field = ''
      } else field += c
    }
    if (quoted) return []
    return [...row, field.trim()]
  }
  const headers = split(lines[0] ?? '')
  const patterns = [
    /^(date|data|dzień)$/i,
    /^(close|zamkn.*|cena|kurs|value)$/i,
    /^(adj.*|skoryg.*)$/i,
    /^(dividend.*|dywidenda)$/i,
    /^split.*$/i,
    /^(waluta|currency)$/i,
  ]
  const mapping = Object.fromEntries(
    columns.map((key, i) => [key, headers.findIndex((h) => patterns[i].test(h))]),
  ) as Mapping
  return { headers, mapping, rows: lines.slice(1).map(split) }
}
export function csvData(
  file: ReturnType<typeof parseCSV>,
  map: Mapping,
  symbol: string,
  currency: string,
  format: string,
) {
  const prices = file.rows
    .map((row, i) => {
      const text = row[map.date] ?? ''
      const [a, b, c] = text.split(/[./-]/)
      const date =
        a.length === 4
          ? text.replace(/[./]/g, '-')
          : [c, format === 'US' ? a : b, format === 'US' ? b : a]
              .map((x) => x?.padStart(2, '0'))
              .join('-')
      const n = (j: number) => (row[j] ? Number(row[j].replace(/\s/g, '').replace(',', '.')) : undefined)
      if (
        row.length !== file.headers.length ||
        map.close === map.date ||
        (map.currency >= 0 && row[map.currency]?.toUpperCase() !== currency)
      )
        throw Error('Sprawdź walutę i kolumny w wierszu ' + (i + 2))
      return {
        date,
        close: n(map.close),
        adjustedClose: n(map.adjustedClose),
        dividend: n(map.dividend),
        split: n(map.split),
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  return dataset.parse({
    symbol,
    name: symbol,
    currency,
    source: 'Prywatny CSV',
    lastUpdated: new Date().toISOString().slice(0, 10),
    prices,
  })
}
