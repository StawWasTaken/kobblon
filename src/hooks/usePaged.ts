import { useEffect, useMemo, useState } from 'react'

/**
 * One page of a list that is already in hand.
 *
 * Most lists on Kobblon arrive whole - your Library, your letters, what a
 * moderator has written down about you - because they are tens of rows
 * rather than thousands and a second query to count them would cost more
 * than fetching them did. For those, paging is a decision about what to
 * draw, not a decision about what to ask for, and that is all this does.
 *
 * It matters that the total is known: `Pages` draws the numbered row Staw
 * asked for only when something has counted, and falls back to a bare
 * "page 3 of unknown" when nothing has. A list in hand has been counted by
 * definition.
 *
 * The page resets whenever the list changes, which is the bug this exists
 * to not have: somebody on page four searches, four rows come back, and
 * the grid is empty with no hint that there is anything above it.
 */
export function usePaged<T>(all: T[] | null | undefined, perPage: number) {
  const [page, setPage] = useState(0)
  const rows = all ?? []
  const pages = Math.max(1, Math.ceil(rows.length / perPage))

  /* Not `rows.length` alone: a search that swaps forty rows for forty
     different ones is still a different list. The first row's identity is
     the cheapest honest signal that it changed. */
  const mark = `${rows.length}:${String((rows[0] as { id?: unknown })?.id ?? '')}`
  useEffect(() => { setPage(0) }, [mark])

  const here = Math.min(page, pages - 1)
  const slice = useMemo(
    () => rows.slice(here * perPage, here * perPage + perPage),
    [all, here, perPage],
  )

  return { slice, page: here, pages, go: setPage, total: rows.length }
}
