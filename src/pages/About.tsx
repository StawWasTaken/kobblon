import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { listWorlds } from '@/lib/api'
import { WorldCard } from '@/components/worlds/WorldCard'
import type { World } from '@/types/db'
import { Button } from '@/components/ui/Button'
import { AboutShell } from '@/components/layout/AboutShell'
import { AtTop } from '@/components/about/AtTop'
import { Kobby } from '@/components/brand/Kobby'
import { Slab } from '@/components/ui/Slab'
import { useAtTitle, useSocialCard } from '@/hooks/useTitle'
import { asset } from '@/lib/asset'

/**
 * What is Kobblon, for somebody who has never heard of it.
 *
 * The page before this one was correct and dead: equal dark rounded
 * rectangles, evenly spaced, each opening with a bold line, every
 * sentence written the way a company writes. Staw, repeatedly and in the
 * end in capitals: it felt too recent, too perfect, too geometrical, and
 * the words read as written by a machine.
 *
 * What it is built on now:
 *
 *   * **panels, not cards.** Each block is named on a pill that leans
 *     and hangs off its top edge, its corners are four different radii,
 *     and no two sit at the same width or the same height.
 *   * **the page starts on the banner.** The first panel is pulled up
 *     over the picture rather than beginning underneath it, so the art
 *     is cut by the page instead of ending at a line.
 *   * **the words are spoken.** "Who made all this?" / "People did! All
 *     of it!". Headings and buttons end in "!", the body does not, and
 *     nothing on here is a sentence nobody would say out loud.
 *
 * Two rules for anybody editing it:
 *
 *   * **Everything on it has to be true today.** The claims come out of
 *     `docs/vision.md`: made by people, no bots, free. Nothing
 *     aspirational.
 *   * **Do not add a panel.** If something new has to be said, something
 *     already here says it less well and should go.
 */
/**
 * Three Worlds people are actually playing, on the About page.
 *
 * Staw asked for real thumbnails here rather than the painted banner,
 * and `WorldCard` is drawn rather than a row of covers because that
 * component's own note says there is one way a World is drawn and this
 * is not going to be a second one.
 *
 * The banner stays as the fallback and is not decoration: this page is
 * the one a stranger lands on, it renders signed out, and a new or
 * quiet Kobblon can answer with nothing. `docs/vision.md` says we would
 * rather look empty than make numbers up, so an empty answer shows the
 * painting and not three grey rectangles pretending to be Worlds.
 */
function PopularWorlds() {
  const [worlds, setWorlds] = useState<World[] | null>(null)

  useEffect(() => {
    /*
     * The flag, not the value. Leaving this page while the read is in
     * the air would otherwise set state on a gone component, which is
     * the oldest trap in this repository wearing its React clothes.
     */
    let wanted = true
    void listWorlds({ sort: 'popular', limit: 3 })
      .then((found) => { if (wanted) setWorlds(found) })
      .catch(() => { if (wanted) setWorlds([]) })
    return () => { wanted = false }
  }, [])

  if (worlds && worlds.length > 0) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {worlds.map((one) => <WorldCard key={one.id} world={one} />)}
      </div>
    )
  }

  return (
    <Link to="/discover" className="group block">
      <img
        src={asset('/about/worlds-banner.webp')}
        alt=""
        aria-hidden="true"
        className="h-56 w-full select-none rounded-[1.4rem] border-2 border-ink-line object-cover"
      />
    </Link>
  )
}

export default function About() {
  useAtTitle('What is Kobblon')
  useSocialCard({
    title: 'What is Kobblon',
    description: 'Worlds built by the people who play them. Made by people, no bots, free.',
    image: null,
  })

  return (
    <AboutShell
      top={
        <AtTop
          art="/about/towers-sunset.webp"
          tall
          className="pb-10"
          title={
            <>
              People build things here!
              <br />
              Then they stand inside them.
            </>
          }
        >
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button to="/signup" variant="yes" size="lg">Make an account!</Button>
            <Button to="/discover" variant="subtle" size="lg">Look around first</Button>
          </div>

          {/*
            * The little reaction faces that used to be dropped on the
            * picture are gone with the rest of the decoration. The
            * opening keeps its photograph, which is content rather
            * than ornament: this is the page that has to show somebody
            * what Kobblon looks like.
            */}
        </AtTop>
      }
    >
      {/* The page begins on top of the banner, not under it. */}
      <div className="relative z-10 -mt-12 bg-transparent sm:-mt-16">
        <div className="mx-auto max-w-5xl space-y-7 px-5 pb-12 sm:px-8">

          {/* ------------------------------------------------ who made it */}
          <Slab title="Who made all this?" spill className="relative">
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
              {/* Somebody waving, because the claim is about people. */}
              <img
                src={asset('/mascot/wave.png')}
                alt=""
                aria-hidden="true"
                className="h-32 w-28 shrink-0 select-none object-contain"
              />
              <div className="min-w-0">
                <p className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                  People did! All of it!
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  Every World, every hat, every face, every word on here was made
                  by somebody. Nothing is generated. Nothing ever will be. That is
                  the whole point of us.
                </p>
              </div>
            </div>
            <Kobby mood="newbie" size="sm" className="pointer-events-none absolute -top-10 right-2 z-20 hidden -rotate-12 sm:block" />
          </Slab>


          {/* ----------------------------------------------------- worlds */}
          <Slab title="Worlds!" spill className="relative">
            <PopularWorlds />
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
                Obbies, tycoons, hangouts, and about nine things nobody has a word
                for. Walk into any of them. The quiet ones are the good ones.
              </p>
              <Button to="/discover" variant="yes">Go and look!</Button>
            </div>
          </Slab>

          {/* ---------------------------------------------- two small ones */}
          <div className="grid gap-7 sm:grid-cols-2">
            <Slab title="No bots!">
              <p className="text-sm leading-relaxed text-muted">
                None. Not one. If it says four people are in there, it is four
                people. We would rather look empty than make numbers up.
              </p>
            </Slab>
            <Slab title="It is free!">
              <p className="text-sm leading-relaxed text-muted">
                Properly free. Make an account, build something, put it out.
                Nothing is locked behind a wall on the way in.
              </p>
            </Slab>
          </div>


          {/* ------------------------------------------------ communities */}
          <Slab title="Hang about with people" spill className="relative">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {/* Five of them on a build site, cropped onto the people.
                  It replaces `banner3.png`, a painted face burst, whose
                  note here asked for exactly this: a picture that is
                  about people rather than about a place. The crop is
                  1.75:1 because that is the w-56 by h-32 it is drawn in,
                  and it starts above the fox's ears so nothing is
                  beheaded by object-cover. */}
              <img
                src={asset('/about/people-banner.webp')}
                alt=""
                aria-hidden="true"
                className="h-32 w-full shrink-0 select-none rounded-[1.4rem] border-2 border-ink-line object-cover sm:w-56"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-relaxed text-muted">
                  Fan clubs, build teams, and a lot of groups about one in-joke.
                  Every one of them gets a wall to shout on and a bank to put Brix
                  in.
                </p>
                <div className="mt-4">
                  <Button to="/communities" variant="subtle">Have a look</Button>
                </div>
              </div>
              {/* Clear of the corner: a sticker sitting on the radius is
                  a sticker the corner cuts in half. */}
              <Kobby mood="letsgo" size="sm" className="pointer-events-none absolute -top-10 right-2 z-20 hidden rotate-12 sm:block" />
            </div>
          </Slab>

          {/* ----------------------------------------------------- safety */}
          <Slab title="Somebody reads it" spill className="relative">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <img
                src={asset('/mascot/construction_worker.png')}
                alt=""
                aria-hidden="true"
                className="h-28 w-24 shrink-0 select-none object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-extrabold leading-tight">
                  Report anything, anywhere. A person reads it!
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Your name never goes with it. The people who sort it out are
                  people; a machine only points them at the thing.
                </p>
              </div>
              <Button to="/policies" variant="subtle">The rules</Button>
            </div>
          </Slab>

          {/* --------------------------------------------------- build one */}
          <Slab title="Go on then!" className="relative" spill>
            <div className="relative overflow-hidden rounded-[1.6rem] border-2 border-ink-line">
              <img
                src={asset('/brand/waves.png')}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/55" />
              <div className="relative flex flex-col items-center gap-5 p-5 sm:flex-row sm:p-6">
                <img
                  src={asset('/about/can.png')}
                  alt=""
                  aria-hidden="true"
                  className="w-28 shrink-0 select-none drop-shadow-2xl"
                  style={{ transform: 'rotate(-7deg)' }}
                />
                <div className="min-w-0">
                  <p className="font-display text-xl font-extrabold text-on-art">Build one yourself!</p>
                  <p className="mt-2 text-sm leading-relaxed text-on-art/80">
                    You make Worlds in Kobblon Workspace, on a desktop. Put one out
                    and it is here two minutes later, ready for whoever walks in.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button to="/download" variant="primary">Get Workspace!</Button>
                    <Link
                      to="/create"
                      className="text-sm font-bold text-on-art/70 underline underline-offset-4 transition-colors hover:text-on-art"
                    >
                      or start in the Creator Hub
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Slab>

          {/* Two of them on their way in, which is what the page has just
              spent a screen asking somebody to do. */}
          <div className="relative pb-2 pt-6 text-center">
            <img
              src={asset('/mascot/letsgo.png')}
              alt=""
              aria-hidden="true"
              className="pointer-events-none mx-auto w-44 select-none"
            />
            <p className="mt-3 font-display text-xl font-extrabold">See you in there!</p>
          </div>
        </div>
      </div>
    </AboutShell>
  )
}
