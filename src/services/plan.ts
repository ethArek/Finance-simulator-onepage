import { journal, type Journal } from '../schemas/plan'

export const planKey = 'finora.plan.v1'
export const unavailable = Symbol('storage unavailable')
export function readPlan() {
  try {
    return localStorage.getItem(planKey)
  } catch {
    return unavailable
  }
}
export function listenPlan(notify: () => void) {
  const listener = (e: StorageEvent) => {
    if (!e.key || e.key === planKey) notify()
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
export function parsePlan(raw: string, today: string) {
  const data = journal.parse(JSON.parse(raw))
  if (data.entries.at(-1)!.month > today) throw Error('Przyszła data wpisu')
  return data
}
export async function savePlan(
  expected: ReturnType<typeof readPlan>,
  value: Journal | null,
  today: string,
) {
  function commit() {
    if (expected === unavailable) return 'Przeglądarka zablokowała dostęp do pamięci.'
    if (readPlan() !== expected)
      return 'Plan zmieniono w innej karcie. Zamknij okno i sprawdź najnowsze dane przed kolejną edycją.'
    if (value) {
      const result = journal.safeParse(value)
      if (!result.success || result.data.entries.at(-1)!.month > today)
        return 'Sprawdź zakresy kwot, daty i nazwy pozycji. Łączna wartość pozycji może wynosić do 10 mld zł.'
      localStorage.setItem(planKey, JSON.stringify(result.data))
    } else localStorage.removeItem(planKey)
    window.dispatchEvent(new StorageEvent('storage', { key: planKey }))
    return ''
  }
  try {
    return navigator.locks ? await navigator.locks.request(planKey, commit) : commit()
  } catch {
    return 'Nie zapisano zmian. Sprawdź dostęp do pamięci i wolne miejsce w przeglądarce.'
  }
}
