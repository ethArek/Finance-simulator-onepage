import type { z } from 'zod'
import type * as s from '../schemas'
export type Dataset = z.infer<typeof s.dataset> & { cached?: boolean }
export type Price = z.infer<typeof s.price>
export type Asset = z.infer<typeof s.asset>
export type Currency = Asset['currency']
export type Historical = z.infer<typeof s.historical>
export type Compound = z.infer<typeof s.compound>
export type Fire = z.infer<typeof s.fire>
export type Saved = z.infer<typeof s.saved>
export type Simulation = z.infer<typeof s.simulation>
export type Summary = Saved['summary']
