import { faWindows, faApple, faLinux } from '@fortawesome/free-brands-svg-icons'
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { cn } from '@/lib/cn'
import { Glyph } from '@/components/brand/Glyph'
import { AboutShell } from '@/components/layout/AboutShell'
import { Slab } from '@/components/ui/Slab'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button, buttonLook } from '@/components/ui/Button'
import { useAtTitle, useSocialCard } from '@/hooks/useTitle'
import { useLatestRelease, LAUNCHER_RELEASES } from '@/hooks/useLatestRelease'
import { asset } from '@/lib/asset'

/*
 * Where the two programs come from.
 *
 * Staw, about an older version of this page: "why are you making the
 * download page like it needs headers and presentation, its just a
 * download page." Still the rule. What changed is that it only ever had
 * half of what it is for - it listed the Launcher, while What is Kobblon
 * sends anybody who wants to build here for Kobblon Workspace, which this
 * page had never mentioned.
 *
 * Two doors, side by side, each wearing the icon that app actually has on
 * a desktop and its own light behind it: brand blue for the one you play
 * in, red for the one you build in, which is what the Workspace and the
 * Creator Hub are now.
 *
 * Nothing here is a button until there is a file behind it, and the state
 * is said once on each rather than three times down a list.
 */

const platforms: { name: string; icon: IconDefinition }[] = [
  { name: 'Windows', icon: faWindows },
  { name: 'macOS', icon: faApple },
  { name: 'Linux', icon: faLinux },
]

/**
 * One door: an app, what it is for, and what it runs on.
 *
 * A panel like every other block on this side, so the download page
 * belongs to the same site as What is Kobblon rather than being two dark
 * boxes of its own. What is particular to this page is the mascot stuck
 * over the corner - one for playing, one for building - and the state
 * line, which is said once, plainly, where a button would be if there
 * were a file behind it.
 */
function Door({ icon, name, who, what, mascot, mascotWide, runs, out, className }: {
  /** The app's own icon, the one on a desktop. */
  icon: string
  name: string
  who: string
  what: string
  /** Who is stuck over the corner of it. */
  mascot: string
  /*
   * How wide the mascot hangs, because they are not the same shape.
   * `w-20` suits a tall drawing; a wide one at the same width is half
   * the height and reads as an afterthought stuck to the corner.
   */
  mascotWide?: string
  /** What it runs on. The Workspace is not a macOS program. */
  runs: string[]
  /*
   * The download, when there is one.
   *
   * Left out for a door that is still a sign: the Workspace is not out,
   * and a button there would be the fake functionality rule broken on
   * the one page where it costs somebody a click and a shrug.
   */
  out?: { href: string; version: string | null; megabytes: number | null }
  className?: string
}) {
  /* `spill` so the mascot on the corner is not clipped away, and
     `relative` so it has something to hang off. */
  return (
    <Slab title={who} spill className={cn('relative', className)}>
      <img
        src={asset(mascot)}
        alt=""
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -top-12 -right-4 z-20 -rotate-6 select-none',
          mascotWide ?? 'w-20',
        )}
      />

      <img
        src={asset(icon)}
        alt=""
        aria-hidden="true"
        /*
         * No cut, no border.
         *
         * Staw: "make that the images arent rounded cuz if they are then
         * we cant see the stroke that is naturally into the images". Both
         * marks are drawn with their own rounded corner and their own dark
         * outline, so `kob-cut-lg` was shaving that outline off and a
         * second border was being drawn outside it.
         */
        className="h-20 w-20 select-none drop-shadow-lg sm:h-24 sm:w-24"
      />
      <h2 className="mt-4 font-display text-2xl font-extrabold leading-none sm:text-3xl">{name}</h2>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{what}</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {platforms.filter((one) => runs.includes(one.name)).map((one) => (
          <span
            key={one.name}
            className="inline-flex items-center gap-2 rounded-full border-2 border-ink-line bg-ink-raised px-3 py-1.5 text-xs font-bold text-muted"
          >
            <Glyph icon={one.icon} />
            {one.name}
          </span>
        ))}
      </div>

      {/*
        * The state, said once, where a button would be - or the button
        * itself, now one of them is out.
        */}
      <div className="mt-5 border-t-2 border-ink-line pt-5">
        {out ? (
          <>
            {/*
              * A plain anchor wearing the button's look, not `Button`.
              *
              * `Button`'s `to` goes through `Hop`, which inside the site
              * is a router Link: right for a page on Kobblon, wrong for
              * a 331MB file on GitHub. `buttonLook` is what the design
              * system exports for exactly this.
              */}
            <a
              href={out.href}
              className={buttonLook('yes')}
              rel="noreferrer"
            >
              <Glyph icon={faDownload} />
              Download for Windows
            </a>
            {/*
              * Version and size under it, and only when they are known.
              * If GitHub could not be asked the button still works, so
              * there is no reason to say anything went wrong.
              */}
            <p className="mt-3 text-xs font-bold text-muted">
              {out.version ? `Version ${out.version}` : 'Newest build'}
              {out.megabytes ? ` · ${out.megabytes} MB` : ''}
            </p>
          </>
        ) : (
          <p className="flex items-center gap-2.5 text-sm font-bold text-muted">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-warn" />
            Not out yet!
          </p>
        )}
      </div>
    </Slab>
  )
}

export default function Download() {
  useAtTitle('Get Kobblon')
  useSocialCard({
    title: 'Get Kobblon',
    description: 'The Launcher is out! Play Worlds on Windows. Workspace is still coming.',
    image: null,
  })

  /*
   * Asked every visit rather than written down, so a new release is
   * live here the moment Staw publishes it and nobody has to edit
   * this file.
   */
  const { release } = useLatestRelease()

  return (
    <AboutShell
      top={
        /*
          * pt-48 because the shell pulls a `top` up by the whole
          * height of the floating bar on purpose. AtTop carried its
          * own clearance; a PageHeader has none.
          */
        <div className="mx-auto max-w-5xl px-5 pb-2 pt-48 sm:px-8 sm:pt-52">
          <PageHeader
            title="Get Kobblon!"
            lead="Two programs: one to play Worlds in, one to build them in. The Launcher is out now!"
          />
        </div>
      }
    >
      <div className="relative z-10">
        <div className="mx-auto max-w-5xl space-y-7 px-5 pb-12 sm:px-8">
          <div className="grid gap-9 pt-6 md:grid-cols-2">
            <Door
              icon="/brand/favicon.png"
              who="To play!"
              name="Kobblon Launcher"
              what="Worlds run in the Launcher, not in a browser tab. It is what opens when somebody presses Play, and it is how you end up in one with your friends."
              mascot="/mascot/newbie.png"
              /*
               * Windows only, and said so.
               *
               * This listed Windows, macOS and Linux while it was a
               * sign saying "not out yet", which cost nobody anything.
               * Now there is a real button beside it, and the release
               * has one installer in it: Kobblon-Setup-x.y.z.exe. A
               * Mac badge over a download that cannot run is the fake
               * functionality rule broken in the worst place, because
               * somebody finds out after 331MB.
               */
              runs={['Windows']}
              /*
               * The releases page when GitHub could not be asked. It is
               * always right, so the door never stops working.
               */
              out={{
                href: release?.url ?? LAUNCHER_RELEASES,
                version: release?.version ?? null,
                megabytes: release?.megabytes ?? null,
              }}
              className="md:mt-3"
            />
            <Door
              /*
               * `favicon-creator.png`, not `favicon-create.png`.
               *
               * There are two files of the same mark in `public/brand/` and
               * only one of them is current: the Creator Hub's tab icon is
               * the newer drawing, with the burst behind the K, and
               * `favicon-create.png` is the flat one it replaced. Staw
               * spotted the older one here: "when i go to the download page
               * it seems like youre using an older version of this favicon".
               * Nothing draws the flat one any more.
               */
              icon="/brand/favicon-creator.png"
              who="To build!"
              name="Kobblon Workspace"
              what="Where a World is made: parts, scripts, sounds, the lot. Publish from here and the World is on the site two minutes later."
              /*
               * The fox at a desk, Kobblon on the monitor, drawn for this
               * door. It replaces construction-worker.gif, which was a hard
               * hat and 692KB: this says "a World is made here" instead of
               * "something is being built somewhere", and weighs 64KB.
               */
              mascot="/mascot/kobdoge_at_computer.png"
              /* 1200x640, so it needs about twice the width of a
                 standing mascot to stand as tall as one. */
              mascotWide="w-44"
              runs={['Windows']}
              className="md:-mt-2"
            />
          </div>


          {/* Was "Until then!", which only made sense while both doors
              were signs. The Launcher is out, so this is the thing to do
              first rather than the thing to do instead. */}
          <Slab title="Need an account!">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <img
                src={asset('/mascot/wave.png')}
                alt=""
                aria-hidden="true"
                className="h-28 w-24 shrink-0 select-none object-contain"
              />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
                The Launcher needs an account to play. Make one here, then pick
                a World and press Play!
              </p>
              <Button to="/signup" variant="yes">Make an account!</Button>
            </div>
          </Slab>
        </div>
      </div>
    </AboutShell>
  )
}
