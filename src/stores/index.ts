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
  custom: {},
  persist(patch) {
    const error = initial.error || writeState({ ...get(), ...patch })
    set({ ...patch, error })
  },
  open(s) {
    set({ [s.type]: s.params })
    window.location.hash = { HISTORICAL: 'historia', COMPOUND: 'kapital', FIRE: 'fire' }[s.type]
  },
}))
