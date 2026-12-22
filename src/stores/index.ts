import { historical, compound, fire } from '../schemas'
import { create } from 'zustand'
import { readState, writeState, type State } from '../services/storage'
import type { Compound, Historical, Fire, Simulation, Dataset } from '../types'
export const defaults: { HISTORICAL: Historical; COMPOUND: Compound; FIRE: Fire } = {
  HISTORICAL: {
    symbols: ['BTC-USD'],
    privateSymbols: [],
    initial: 10000,
    payment: 500,
    strategy: 'once',
    frequency: 'month',
    start: '2023-05-23',
    end: '2026-05-23',
    fee: 0,
    tax: 0,
    currency: 'PLN',
    reinvest: true,
  },
  COMPOUND: {
    initial: 10000,
    payment: 2000,
    years: 20,
    rate: 8,
    inflation: 3,
    growth: 'none',
    increase: 5,
    tax: 19,
    advance: false,
    annual: false,
    spread: 2,
  },
  FIRE: {
    age: 30,
    initial: 100000,
    income: 10000,
    expenses: 5000,
    target: 5000,
    payment: 3000,
    auto: true,
    rate: 8,
    retirementRate: 5,
    inflation: 3,
    swr: 4,
    coastAge: 60,
    duration: 40,
  },
}
const initial = readState()
const modules = { HISTORICAL: historical, COMPOUND: compound, FIRE: fire }
type Module = keyof typeof modules
const keys = Object.keys(modules) as Module[]
function restore() {
  try {
    if (preference('remember') !== 'yes') return {}
    const drafts = JSON.parse(localStorage.getItem('finora.drafts.v1') || '{}')
    const result: Partial<typeof defaults> = {}
    for (const k of keys) {
      const parsed = modules[k].safeParse(drafts[k])
      if (parsed.success) Object.assign(result, { [k]: parsed.data })
    }
    return result
  } catch {
    return {}
  }
}
export function preference(key: string, fallback = '') {
  try {
    return localStorage.getItem('finora.' + key) ?? fallback
  } catch {
    return fallback
  }
}
export function prefer(key: string, val: string) {
  try {
    localStorage.setItem('finora.' + key, val)
  } catch {
    useStore.setState({ error: 'Nie udało się zapisać ustawienia na urządzeniu.' })
  }
}

type Store = State &
  typeof defaults & {
    error?: string
    custom: Record<string, Dataset>
    persist: (patch: Partial<State>) => void
    open: (s: Simulation) => void
  }
export const useStore = create<Store>((set, get) => ({
  ...defaults,
  ...initial,
  ...restore(),
  custom: {},
  persist(patch) {
    const issue = writeState({ ...get(), ...patch }, get())
    if (issue?.startsWith('Konflikt') || issue?.startsWith('Ten zapis')) {
      set({ ...readState(), error: issue })
      return
    }
    const error = issue || get().error || undefined
    set({ ...patch, error })
  },
  open(s) {
    set({ [s.type]: s.params })
    window.location.hash = { HISTORICAL: 'historia', COMPOUND: 'kapital', FIRE: 'fire' }[s.type]
  },
}))

const undo = new Map<Module, (typeof defaults)[Module]>()
export function undoChange(key: Module) {
  const prev = undo.get(key)
  if (prev) useStore.setState({ [key]: prev })
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith('finora.theme') || e.key?.startsWith('finora.item') || e.key === null) {
      const latest = readState()
      if (!useStore.getState().error?.startsWith('Brak miejsca'))
        useStore.setState({ ...latest, error: latest.error })
    }
  })
  let last = 0
  let active: Module | undefined
  useStore.subscribe((next, prev) => {
    for (const key of keys) {
      if (next[key] === prev[key]) continue
      const now = Date.now()
      if (key !== active || now - last > 350 || !undo.has(key)) undo.set(key, prev[key])
      last = now
      active = key
      if (preference('remember') !== 'yes') continue
      try {
        const drafts = JSON.parse(preference('drafts.v1', '{}'))
        if (key === 'HISTORICAL' && next.HISTORICAL.privateSymbols.length) delete drafts[key]
        else if (modules[key].safeParse(next[key]).success) drafts[key] = next[key]
        prefer('drafts.v1', JSON.stringify(drafts))
      } catch {
        prefer('drafts.v1', '{}')
      }
    }
  })
}
