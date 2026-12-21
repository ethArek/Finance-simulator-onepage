// Retain temporal order and both extrema of each bucket, across visible series.
export function sample<T extends Record<string, number | string | undefined>>(
  rows: T[],
  keys: string[],
  limit = 650,
): T[] {
  if (rows.length <= limit || !keys.length) return rows
  const selected = new Set([0, rows.length - 1])
  const stride = Math.ceil((rows.length * keys.length * 2) / limit)
  for (let start = 0; start < rows.length; start += stride) {
    for (const key of keys) {
      let min = start,
        max = start
      for (let j = start + 1; j < Math.min(start + stride, rows.length); j++) {
        if (Number(rows[j][key]) < Number(rows[min][key])) min = j
        if (Number(rows[j][key]) > Number(rows[max][key])) max = j
      }
      selected.add(min)
      selected.add(max)
    }
  }
  return [...selected].sort((a, b) => a - b).map((i) => rows[i])
}
