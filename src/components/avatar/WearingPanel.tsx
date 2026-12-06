/*
 * Somebody, standing there, and everything they have on beside them.
 *
 * Laid out like the page Staw sent: the figure in a panel on the left with a
 * 2D/3D switch over it, and the things themselves in a grid to the right -
 * pictures, not names, because a grid of names is a list and he asked for
 * the cards.
 *
 * Its own component rather than markup inside the profile page, for the
 * reason everything else here is: a panel inside a page can only be looked
 * at by having the page, an account and a database, and this one is the part
 * most likely to come out wrong, being a figure and a grid sharing a row.
 * `tools/site/face-preview.html` mounts it with nothing around it.
 *
 * No provider of its own, and a router only because the tiles are links.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { faCube, faImage } from '@fortawesome/free-solid-svg-icons'
import { Skeleton } from '@/components/ui/States'
import { AvatarStage, type AvatarLook } from '@/components/avatar/AvatarStage'
import { Studio } from '@/components/avatar/Studio'
import { WornPicture } from '@/components/catalog/WornPicture'
import { ViewSwitch } from '@/components/avatar/ViewSwitch'
import { useFlatPicture } from '@/components/avatar/useFlatPicture'
import { avatarTag, avatarKindLabels } from '@/lib/kinds'
import { CurrencyMark } from '@/components/brand/Currency'
import { formatCount } from '@/lib/format'
import type { PortraitLook } from '@/lib/portrait'


export function WearingPanel({ look, loading }: {
  look: PortraitLook | null
  loading?: boolean
}) {
  /*
   * The figure first. The flat one is for when somebody wants it to hold
   * still while they read the grid beside it.
   */
  const [mode, setMode] = useState<'picture' | 'body'>('body')
  const flat = useFlatPicture(look, mode === 'picture')

  // Only the pieces that have a page to go to. A thing taken down is still
  // worn and no longer has one.
  const wearing = (look?.pieces ?? []).filter((piece) => piece.contentId)
  const worth = wearing.reduce((sum, piece) => sum + (piece.price ?? 0), 0)

  return (
    // The figure gets room, and not more than it can fill: a square, because
    // a tall frame is tall empty space above and below a standing body.
    /*
     * No card of its own, and no stroke round the stage.
     *
     * Staw, counting them on the profile: "theres 4 frames btw thats too
     * much". The tab's panel, the box's border, this card and the stage
     * all drew one, nested, around the same figure. The box is the box;
     * this is just its contents, and the stage is a picture with its own
     * fill rather than a framed one.
     */
    <div className="grid gap-4 sm:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Studio className="relative aspect-square kob-cut-lg">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <>
            {/* The Catalog's switch, which is the same control doing the
                same job - "just use the same design we had for the catalog". */}
            <ViewSwitch
              ways={[
                { value: 'picture' as const, icon: faImage, label: '2D' },
                { value: 'body' as const, icon: faCube, label: '3D' },
              ]}
              value={mode}
              onChange={setMode}
            />
            {mode === 'body' ? (
              /*
               * `h-full w-full`, and it is not decoration. The stage sizes
               * its canvas and its camera's aspect from this element - so
               * with no height of its own it measured something other than
               * what the browser then stretched the canvas to, and the
               * figure was drawn off centre and cropped at the top.
               */
              <AvatarStage look={look as AvatarLook | null} handled className="h-full w-full" />
            ) : flat ? (
              <img src={flat} alt="" className="h-full w-full object-contain" />
            ) : (
              <div className="grid h-full w-full place-items-center text-sm text-muted">
                Drawing…
              </div>
            )}
          </>
        )}
      </Studio>

      {wearing.length === 0 ? (
        <p className="self-center text-sm text-muted">
          {loading ? 'Looking…' : 'Nothing on.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {/*
            * What the lot comes to, over the things it is counting.
            *
            * It was in the corner of the profile card and it is here now:
            * "soo i wanted the total avatar value in this area somewhere",
            * and he is right - a total belongs beside what it adds up
            * rather than two sections away from it. It counts what is on,
            * so a piece that has been taken down and is still worn counts
            * for nothing rather than for its old price.
            */}
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="font-display text-xs uppercase tracking-wider text-muted">
              {wearing.length} {wearing.length === 1 ? 'thing' : 'things'} on
            </span>
            <span className="flex items-center gap-1 text-sm font-bold">
              <span className="text-white/55">Worth</span>
              {worth > 0
                ? <><CurrencyMark className="ml-0.5" />{formatCount(worth)}</>
                : <span className="text-white/70">nothing - it is all free</span>}
            </span>
          </p>

          <div className="grid auto-rows-min grid-cols-3 gap-2.5 sm:grid-cols-4">
          {wearing.map((piece) => (
            <Link
              key={piece.itemId ?? piece.contentId}
              to={`/catalog/${avatarTag(piece.kind ?? '', piece.contentId)}`}
              title={piece.name ?? undefined}
              className="kob-cut border-2 border-ink-line bg-ink-raised p-2 transition-colors hover:border-brand/60"
            >
              <span className="relative block aspect-square overflow-hidden rounded-lg bg-ink-card">
                {/*
                  * Staw: "the avatar previews in the profile page dont
                  * always appear". They always appeared in the Catalog, and
                  * that is the whole of the bug: `cardFor` returns null on
                  * purpose for a shirt, a pair of trousers or a body part
                  * with no saved card - a garment's own picture is the
                  * template sheet and showing that at card size is handing
                  * it over - and the Catalog answers that null by drawing
                  * the mannequin in the browser. This panel answered it
                  * with a grey shirt, so the three kinds that are *never*
                  * shown as themselves were the three that showed nothing.
                  *
                  * `WornPicture` is that answer, used here rather than
                  * copied: one place decides what a thing looks like when
                  * there is no card for it.
                  */}
                <WornPicture
                  saved={piece.cardUrl}
                  item={{
                    id: piece.itemId ?? String(piece.contentId),
                    kind: piece.kind,
                    slot: piece.slot,
                    /* Already an address by the time a look is built, so it
                       goes in as one; there is no path left to give. */
                    imageUrl: piece.imageUrl,
                    /* Signed when the look was built, so an accessory with
                       no saved card can be drawn here too. */
                    meshUrl: piece.meshUrl,
                    textureUrl: piece.textureUrl,
                    mesh_format: piece.meshFormat,
                    shape: piece.shape,
                  }}
                  alt={piece.name ?? ''}
                />

                {/*
                  * A limited says so here too. Staw: "we dont show the
                  * limited badge outside of the catalog" - and a profile
                  * is the one page where somebody is deliberately showing
                  * off what they own, so it is the page where the rarest
                  * thing they have should not look like the commonest.
                  */}
                {piece.sellsUntil && (
                  <span className={cn(
                    'absolute bottom-1 left-1 rounded-lg px-1 py-0.5 text-nib font-extrabold uppercase tracking-wide backdrop-blur-sm',
                    new Date(piece.sellsUntil).getTime() <= Date.now()
                      ? 'bg-ink/85 text-white/60'
                      : 'bg-warn/90 text-ink',
                  )}>
                    Limited
                  </span>
                )}
              </span>
              <span className="mt-1.5 block truncate text-mini font-bold">{piece.name}</span>
              <span className="flex items-center justify-between gap-1">
                <span className="truncate text-tiny uppercase tracking-wide text-muted">
                  {avatarKindLabels[piece.kind ?? ''] ?? piece.kind}
                </span>
                {/* What it goes for. Free is said in words; a price is said
                    with the mark, never with the word "Brix". */}
                <span className="shrink-0 text-tiny font-bold text-white/70">
                  {piece.price
                    ? <><CurrencyMark className="mr-0.5" />{formatCount(piece.price)}</>
                    : 'Free'}
                </span>
              </span>
            </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
