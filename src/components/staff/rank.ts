/*
 * What rank the person reading the console holds.
 *
 * One context, in a file of its own, because two is what broke it.
 *
 * `Staff.tsx` made a `RankContext` and provided it. `Admin.tsx` made
 * its OWN `RankContext` with the same name and the same default, and
 * the six panels that live there read that one. Two `createContext`
 * calls are two different contexts however alike they look, so the
 * provider in the live console fed a context nobody read, and every
 * `useStaffRank()` in those panels fell through to the default,
 * `'moderator'`.
 *
 * What that cost: every control written `rank === 'superadmin'` was
 * hidden from everybody, superadmins included. Verifying an account,
 * taking the tick back, and appointing a moderator or an admin all
 * disappeared from the console and stayed gone. Nothing threw. The
 * rank was read, it was a real rank, and it was the wrong one.
 *
 * Admin.tsx's own provider still existed, which is what made it
 * survive: it sat inside `ConsolePage`, the old console page, which
 * nothing has routed for weeks. The code read as handled.
 *
 * So the rule this file exists to hold: a context is shared state,
 * and shared state is declared once, where both sides import it.
 * Never beside the component that happens to provide it.
 */
import { createContext, useContext } from 'react'
import type { StaffRank } from '@/lib/api'

/*
 * The default is the lowest rank, not the highest, so a panel rendered
 * without a provider shows less rather than more. It is still a bug
 * when it happens; it should not also be a way in.
 */
export const RankContext = createContext<StaffRank>('moderator')

/** The rank of whoever is reading, for deciding what to draw. */
export const useStaffRank = () => useContext(RankContext)
