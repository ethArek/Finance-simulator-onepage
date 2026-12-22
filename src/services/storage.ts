import { z } from 'zod'
import { saved } from '../schemas'
import type { Saved } from '../types'
export const stateSchema = z.object({ version: z.literal(1), light: z.boolean(), items: z.array(saved) })
export type State = z.infer<typeof stateSchema>
const legacy = 'finora.v1'
const prefix = 'finora.item.v1.'
const theme = 'finora.theme.v1'
export function readState(): State & { error?: string } {
  const items = new Map<string, Saved>()
  let broken = 0,
    light = false
  try {
    const raw = localStorage.getItem(legacy)
    if (raw)
      try {
        const base = z
          .object({ version: z.literal(1), light: z.boolean().optional(), items: z.array(z.unknown()) })
          .parse(JSON.parse(raw))
        light = !!base.light
        for (const entry of base.items) {
          const r = saved.safeParse(entry)
          if (r.success) items.set(r.data.id, r.data)
          else broken++
        }
      } catch {
        broken++
      }
    const choice = localStorage.getItem(theme)
    if (choice !== null) light = choice === 'true'
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      try {
        const id = key.slice(prefix.length),
          raw = localStorage.getItem(key)
        if (raw === 'null') {
          items.delete(id)
          continue
        }
        const item = saved.parse(JSON.parse(raw ?? ''))
        if (item.id === id) items.set(id, item)
        else broken++
      } catch {
        broken++
      }
    }
  } catch {
    broken++
  }
  return {
    version: 1,
    items: [...items.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    light,
    ...(broken
      ? {
          error:
            'Problemy z odczytem (' +
            broken +
            '). Zachowano poprawne wpisy. Wyeksportuj kopię w Zapisanych.',
        }
      : {}),
  }
}
// Each scenario is independent. A tombstone prevents a deleted legacy entry from reappearing.
export function writeState(
  state: State,
  previous: State = { version: 1, items: [], light: false },
): string {
  try {
    const before = new Map(previous.items.map((item) => [item.id, item]))
    const after = new Map(state.items.map((i) => [i.id, i]))
    for (const [id, old] of before) {
      if (after.get(id) === old) continue
      const raw = localStorage.getItem(prefix + id)
      if (
        raw &&
        raw !== 'null' &&
        JSON.stringify(saved.parse(JSON.parse(raw))) !== JSON.stringify(saved.parse(old))
      )
        return 'Konflikt zmian w dwóch kartach. Wczytano ostatni zapis. Sprawdź dane przed ponowną edycją.'
    }
    if (state.light !== previous.light) localStorage.setItem(theme, String(state.light))
    for (const item of state.items) {
      if (before.get(item.id) !== item) {
        const key = prefix + item.id
        if (before.has(item.id) && localStorage.getItem(key) === 'null')
          return 'Ten zapis usunięto w innej karcie. Wczytano aktualną listę.'
        localStorage.setItem(key, JSON.stringify(saved.parse(item)))
      }
      before.delete(item.id)
    }
    for (const id of before.keys()) localStorage.setItem(prefix + id, 'null')
    return ''
  } catch {
    return 'Brak miejsca lub dostępu do pamięci. Zmiany są tylko w tej karcie. Wyeksportuj symulacje.'
  }
}
export const serialize = (items: Saved | Saved[]) => JSON.stringify(items, null, 2)
export function deserialize(text: string): Saved[] {
  const raw = JSON.parse(text)
  return z
    .array(saved)
    .min(1)
    .parse(Array.isArray(raw) ? raw : [raw])
    .map((item) => ({ ...item, id: crypto.randomUUID() }))
}
