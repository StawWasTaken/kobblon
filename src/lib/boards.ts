import { currency } from '@/lib/currency'
import type { OwnerBoard } from '@/types/db'

/**
 * What each board is called, in one place.
 *
 * The Leaderboards page and the rank in the top bar both say these, and
 * a board called two things in two windows is the drift `CLAUDE.md`
 * warns about in its own words.
 */
export const boardLabel: Record<OwnerBoard, string> = {
  brix: `${currency.plural} held`,
  spent: `${currency.plural} spent`,
  worth: 'Net worth',
  visits: 'World visits',
  sales: 'Catalog sales',
  assets: 'Assets made',
}
