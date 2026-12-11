/**
 * What a pile of Brix costs.
 *
 * Written here rather than in a table because nothing on the platform
 * reads it but the two pages that show it, and a four-row table with a
 * migration behind it buys nothing until there is a processor taking the
 * money. The day there is one, this becomes a table and these become its
 * first rows.
 *
 * The amounts and the prices are Staw's. `top` marks the one the shelf
 * points at, which is the middle of the range rather than the dearest -
 * a shop that recommends its most expensive thing is a shop nobody
 * believes.
 */
export type BrixPack = {
  code: string
  label: string
  brix: number
  /** In cents of euro, like `klub_plans`, so one currency and no floats. */
  cents: number
  top?: boolean
  /** The brightest one, drawn differently. */
  grand?: boolean
}

export const BRIX_PACKS: BrixPack[] = [
  { code: 'spare', label: 'Spare Brix', brix: 100, cents: 79 },
  { code: 'handful', label: 'Handful of Brix', brix: 550, cents: 429 },
  { code: 'stack', label: 'Stack of Brix', brix: 1150, cents: 849, top: true },
  { code: 'truckload', label: 'Truckload of Brix', brix: 3000, cents: 2199 },
  { code: 'mountain', label: 'Mountain of Brix', brix: 6250, cents: 4299 },
  { code: 'galaxy', label: 'Galaxy of Brix', brix: 13000, cents: 8499, grand: true },
]

export const packByCode = (code: string) => BRIX_PACKS.find((one) => one.code === code) ?? null

export const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`
