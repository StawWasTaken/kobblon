import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/States'
import { PublishFlick } from '@/components/flicks/PublishFlick'
import { FlickScreen } from '@/components/flicks/FlickScreen'
import { useTitle } from '@/hooks/useTitle'
import { useAuth } from '@/hooks/useAuth'
import { flickFeed, oneFlick, type Flick } from '@/lib/api'
import { flickTag } from '@/lib/kinds'

/**
 * Flicks: what people made in a World, one at a time, all the way down.
 *
 * This was the sticker feed for a day. Staw kept the shape and changed
 * what is in it: "i want to turn it into something else rather than
 * deleting it, we could use it, same principle but for media". Keeping a
 * sticker moved to where it belonged - pressing one somebody sent you -
 * and the column it was browsed in turned out to be the right shape for
 * the pictures people were already taking and never showing anybody.
 *
 * The order is a shuffle of what this tab has not shown, not a ranking.
 * A platform a week old has no numbers to rank by honestly, and "most
 * watched first" means a flick posted today is never watched.
 *
 * `/flicks/:id` opens on one, which is what a link to a friend is and
 * what a report hands a moderator.
 */
export default function Flicks() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  useTitle('Flicks')

  const [pile, setPile] = useState<Flick[] | null>(null)
  const [posting, setPosting] = useState(false)
  const [done, setDone] = useState(false)
  /*
   * How loud, for the whole column. **On to begin with**, which Staw
   * asked for: "the sound is turned on by default".
   *
   * One level rather than one per flick, because somebody who turned it
   * up wants it up for the next one, and a number rather than a switch
   * because the button "can just lower ur audio & mute it".
   *
   * Worth knowing and not something this can override: a browser will
   * not let a page make a noise before the person has touched it, so
   * the first track may stay silent until the first press however this
   * is set. The attempt is made and the refusal is swallowed, so the
   * sound simply arrives on the first interaction rather than erroring.
   */
  const [loud, setLoud] = useState(0.7)
  const seen = useRef<string[]>([])
  const asking = useRef(false)

  const more = useCallback(async () => {
    if (asking.current || done) return
    asking.current = true
    try {
      const next = await flickFeed(seen.current, 8)
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      if (!next.length) setDone(true)
      setPile((had) => [...(had ?? []), ...next])
    } finally {
      asking.current = false
    }
  }, [done])

  useEffect(() => {
    let live = true
    void (async () => {
      const first = id ? await oneFlick(id) : null
      if (!live) return
      if (first) seen.current = [first.id]
      const next = await flickFeed(seen.current, 8)
      if (!live) return
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      setPile([...(first ? [first] : []), ...next])
      if (!next.length) setDone(true)
    })()
    return () => { live = false }
  }, [id])

  /*
   * The address follows the scroll.
   *
   * Staw: "when u go to the flick page itself its just the flick's own
   * page and when u scroll its another flick page". So scrolling to a
   * flick puts its number in the address bar, and the link in anybody's
   * bar is always the flick they are looking at.
   *
   * `replaceState` rather than a navigation: pushing one entry per
   * flick would turn the back button into "the one before", and
   * somebody who scrolled past thirty would have to press it thirty
   * times to leave. It is also done on `window.history` directly rather
   * than through the router, because a router navigation re-runs this
   * page's effects and the effect that fetches the feed would start
   * again under the person's thumb.
   */
  const arrived = useCallback((flick: string) => {
    setPile((had) => {
      const one = had?.find((row) => row.id === flick)
      if (one) {
        const to = `/flicks/${flickTag(one.content_id)}`
        if (window.location.pathname !== to) {
          window.history.replaceState(window.history.state, '', to)
        }
      }
      return had
    })
  }, [])

  /** The one just posted, put at the top of the column. */
  const showMine = useCallback(async () => {
    const next = await flickFeed([], 8)
    seen.current = next.map((one) => one.id)
    setPile(next)
    setDone(false)
  }, [])

  const forget = (which: string) =>
    setPile((had) => had?.filter((one) => one.id !== which) ?? had)

  /*
   * One flick, read again after it was edited.
   *
   * Not the whole column: re-asking the feed would reshuffle it under
   * somebody's thumb, which is a page that moved while they were
   * reading it. Only the row that changed is swapped in, and it keeps
   * its place.
   */
  const refresh = useCallback(async (which: string) => {
    const fresh = await oneFlick(which)
    if (!fresh) return
    setPile((had) => had?.map((one) => (one.id === which ? fresh : one)) ?? had)
  }, [])

  return (
    <Page width="narrow" className="pb-0">
      <div className="mb-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-black">
            {/* Staw's own mark. One picture for Flicks, wherever Flicks
                is named: the rail, this heading, and the button in the
                Library that posts into it. */}
            <Icon name="flicks" className="h-6 w-6" />
            Flicks!
          </h1>
          <p className="hidden text-note text-muted sm:block">
            Everything people made in a World. Scroll on!
          </p>
        </div>

        {/* One switch for the column, not one per flick. Somebody who
            turned the sound on wants it on for the next one too. */}
        {!!profile && (
          <Button onClick={() => setPosting(true)}>
            <Glyph icon={faPlus} className="mr-1.5 text-mini" />
            Post one
          </Button>
        )}
      </div>

      <div
        onScroll={(e) => {
          const box = e.currentTarget
          if (box.scrollTop + box.clientHeight * 2 >= box.scrollHeight) void more()
        }}
        /* A narrow column rather than a wide box, for the same reason a
           phone is the shape it is: one thing at a time, the next a flick
           away. */
        /*
         * No frame of its own any more.
         *
         * The flick is the card - black, rounded, with the button tab
         * coming off its side - and a second rounded border around the
         * pair made the tab look like something trapped inside a box
         * rather than attached to the thing. Staw drew the tab sticking
         * out past the edge; a frame is the one thing that cannot show.
         *
         * `overflow-y-auto` forces the other axis to hide, so nothing
         * may actually overhang this element - which is why the tab is
         * inside the column's width and the picture is narrower,
         * rather than the picture being full width and the tab hanging
         * off it.
         */
        /*
         * Wider than the card, because the tab lives in the difference,
         * and the screen gives the same width back on the left so the
         * **card** is centred rather than the card-and-tab pair.
         *
         * `overflow-y-auto` forces the other axis to hide, so the tab
         * cannot overhang the scroller - it sticks out of the card with
         * room left beside it.
         *
         * No bar: Staw, "hide the scroll bar (we still want to be able
         * to scroll but i dont wanna see the bar)". `kob-scroll-none` is
         * the house class for exactly that - the wheel, a finger and the
         * keyboard all still work.
         */
        /*
         * Tall enough to fill what is left, not tall enough to push
         * itself off the screen.
         *
         * It was `88vh`, which ignored the page's own header and
         * padding above it - so the column was taller than the room it
         * had, the window scrolled, and the flick sat with its top cut
         * off and its byline under the fold. Staw: "its not centered".
         * `calc` against the viewport, with the header's height taken
         * off, is what makes the one flick on screen actually be on
         * screen.
         */
        className="mx-auto h-[calc(100dvh-10rem)] max-h-[48rem] min-h-[26rem] w-full max-w-[52rem] snap-y snap-mandatory overflow-y-auto kob-scroll-none sm:h-[calc(100dvh-13rem)]"
      >
        {pile === null && (
          <p className="grid h-full place-items-center text-note text-muted">Looking…</p>
        )}

        {pile?.length === 0 && (
          <div className="grid h-full place-items-center p-6">
            <EmptyState
              mood="letsgo"
              title="Nothing in here yet!"
              body="Take a picture in a World and put it up. First one gets the whole feed."
              action={profile
                ? <Button onClick={() => setPosting(true)}>Post the first one</Button>
                : <Button to="/login">Sign in</Button>}
            />
          </div>
        )}

        {pile?.map((one) => (
          <FlickScreen
            key={one.id}
            one={one}
            loud={loud}
            onVolume={setLoud}
            onGone={() => forget(one.id)}
            onChanged={() => void refresh(one.id)}
            onHere={arrived}
          />
        ))}

        {!!pile?.length && done && (
          <p className="snap-start py-10 text-center text-note text-muted">
            That is the lot! Post one and it lands in here.
          </p>
        )}
      </div>

      <PublishFlick
        open={posting}
        onClose={() => setPosting(false)}
        /*
         * Straight into the feed rather than onto its own address.
         *
         * Staw: "its not the same design when u go to a direct flick
         * link ID and when u go to the flick page itself". They are one
         * page and always were - `/flicks/:id` is the feed opened on
         * one - so landing on `/flicks` with the new one at the top is
         * the same screen either way, and the only honest way to keep
         * them identical is to have one of them.
         */
        onPublished={() => { navigate('/flicks'); void showMine() }}
      />
    </Page>
  )
}
