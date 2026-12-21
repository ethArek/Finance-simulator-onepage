import { z } from 'zod'
import { saved } from '../schemas'
import type { Saved } from '../types'
export const stateSchema = z.object({ version: z.literal(1), light: z.boolean(), items: z.array(saved) })
export type State = z.infer<typeof stateSchema>
const key = 'finora.v1'
export function readState(): State & { error?: string } {
  try {
    return stateSchema.parse(
      JSON.parse(localStorage.getItem(key) ?? '{"version":1,"light":false,"items":[]}'),
    )
  } catch {
    return {
      version: 1,
      items: [],
      light: false,
      error:
        'Nie można odczytać danych. Zapis trwały wstrzymany. Wyeksportuj nowe symulacje przed zamknięciem.',
    }
  }
}
export function writeState(state: State): string {
  try {
    localStorage.setItem(key, JSON.stringify(stateSchema.parse(state)))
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
    .max(1000)
    .parse(Array.isArray(raw) ? raw : [raw])
    .map((item) => ({ ...item, id: crypto.randomUUID() }))
}
