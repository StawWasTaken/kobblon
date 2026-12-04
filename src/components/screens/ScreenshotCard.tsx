import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faCamera, faEye, faEyeSlash, faGlobe, faLock, faPen, faTrash, faUpRightAndDownLeftFromCenter,
  faCircleMinus,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Confirm } from '@/components/ui/Confirm'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { useToast } from '@/components/ui/Toast'
import { formatCount, timeAgo } from '@/lib/format'
import { profileLink, worldLink } from '@/lib/links'
import { overlayChip } from '@/lib/overlay'
import { cn } from '@/lib/cn'
import {
  captionScreenshot, publishScreenshot, removeScreenshot, sawScreenshot, screenshotOffWorld, screenshotUrl, type Screenshot,
} from '@/lib/api'

/**
 * A picture somebody took in a World.
 *
 * It takes a row and nothing else - no fetching, no router assumed beyond
 * the links it draws - so it mounts on a World's page, in the Library and in
 * the applications alike.
 *
 * What it can do depends on who is looking, and that is decided by the page
 * rather than here: `mine` for the person who took it, `onWorld` for the
 * owner of the World it was taken in. Neither is a permission - the
 * functions behind these buttons check the caller themselves. They are only
 * what is worth drawing.
 */
export function ScreenshotCard({ shot, mine, onWorld, onChanged, pictureOf, className }: {
  shot: Screenshot
  /** Yours: publish, caption, delete. */
  mine?: boolean
  /** You keep the World it came out of: take it off your page. */
  onWorld?: boolean
  onChanged?: () => void
  /**
   * How a row becomes an address. The bucket is public and the default is
   * the obvious one - this is here so the card can be mounted somewhere
   * that has no Supabase to ask, which is the rule for everything shared
   * with the applications.
   */
  pictureOf?: (shot: Screenshot) => string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const picture = (pictureOf ?? ((one: Screenshot) => screenshotUrl(one.path)))(shot)

  const world = shot.world_name && shot.world_content_id
    ? worldLink({
        content_id: shot.world_content_id,
        slug: shot.world_slug,
        name: shot.world_name,
      })
    : null

  return (
    <>
      <article className={cn('group min-w-0', className)}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={shot.caption || 'Open this picture'}
          className="relative block aspect-video w-full overflow-hidden rounded-xl border-2 border-b-4 border-ink-line bg-ink-raised transition-colors hover:border-brand/60"
        >
          <img
            src={picture}
            alt={shot.caption ?? ''}
            loading="lazy"
            className="h-full w-full object-cover"
          />

          {/* Only said where it is worth saying. On a World's page every
              picture there is published by definition, so the chip would be
              the same word under all of them. */}
          {mine && (
            <span className={cn(overlayChip, 'absolute left-1.5 top-1.5 flex items-center gap-1')}>
              <Glyph icon={shot.is_public ? faGlobe : faLock} className="text-tiny" />
              {shot.is_public ? 'Out there' : 'Yours'}
            </span>
          )}

          {/* The one state the thumbnail cannot otherwise explain: published,
              and still not on the World it came out of. Without it the
              Library says "Out there" about a picture that is nowhere. */}
          {mine && shot.off_world && shot.is_public && (
            <span className={cn(overlayChip, 'absolute right-1.5 top-1.5 flex items-center gap-1')}>
              <Glyph icon={faCircleMinus} className="text-tiny" />
              Off that World
            </span>
          )}

          <span className="absolute bottom-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-lg bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Glyph icon={faUpRightAndDownLeftFromCenter} className="text-tiny" />
          </span>
        </button>

        <div className="mt-2 flex items-start gap-2">
          <Link to={profileLink({ username: shot.owner_username })} className="shrink-0">
            <Avatar
              src={shot.owner_avatar_url ?? undefined}
              personId={shot.owner_id}
              name={shot.owner_display_name ?? shot.owner_username}
              size="sm"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="block max-w-full truncate text-left text-sm font-bold hover:text-link"
            >
              {shot.caption || 'A picture'}
            </button>
            <p className="truncate text-xs text-muted">
              {world ? (
                <Link to={world} className="font-bold text-white/60 hover:text-link">
                  {shot.world_name}
                </Link>
              ) : (
                <span className="text-white/40">A World that is gone</span>
              )}
              {' · '}
              {timeAgo(shot.published_at ?? shot.created_at)}
            </p>
          </div>
          {shot.is_public && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
              <Glyph icon={faEye} className="text-tiny" />
              {formatCount(shot.view_count)}
            </span>
          )}
        </div>
      </article>

      <ScreenshotViewer
        shot={shot}
        open={open}
        onClose={() => setOpen(false)}
        mine={mine}
        onWorld={onWorld}
        onChanged={onChanged}
        picture={picture}
      />
    </>
  )
}

/**
 * The picture, big, with whatever can be done to it underneath.
 *
 * A screenshot is the one kind of content on this platform whose whole point
 * is how it looks, so it gets the width rather than a column of facts beside
 * it: the picture, then the person, then the buttons.
 */
function ScreenshotViewer({ shot, open, onClose, mine, onWorld, onChanged, picture }: {
  shot: Screenshot
  open: boolean
  onClose: () => void
  mine?: boolean
  onWorld?: boolean
  onChanged?: () => void
  picture: string
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState(false)
  const [words, setWords] = useState(shot.caption ?? '')
  const [binning, setBinning] = useState(false)

  /* Counted when it is actually looked at, not when the card is drawn -
     a shelf of twelve is not twelve views. */
  useEffect(() => {
    if (open && shot.is_public) void sawScreenshot(shot.id)
  }, [open, shot.id, shot.is_public])

  useEffect(() => { setWords(shot.caption ?? '') }, [shot.caption, open])

  const run = async (what: () => Promise<void>, said: string) => {
    setBusy(true)
    try {
      await what()
      toast(said, 'success')
      onChanged?.()
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const world = shot.world_name && shot.world_content_id
    ? worldLink({
        content_id: shot.world_content_id,
        slug: shot.world_slug,
        name: shot.world_name,
      })
    : null

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        size="lg"
        title={shot.caption || 'A picture'}
        head={
          <div className="-mx-5 -mt-5 overflow-hidden rounded-t-2xl border-b-2 border-ink-line bg-black">
            <img
              src={picture}
              alt={shot.caption ?? ''}
              className="max-h-[60vh] w-full object-contain"
            />
          </div>
        }
        footer={
          <div className="flex w-full flex-wrap items-center gap-2">
            {mine && (
              <>
                <Button
                  size="sm"
                  variant={shot.is_public ? 'subtle' : 'yes'}
                  icon={shot.is_public ? faEyeSlash : faGlobe}
                  disabled={busy}
                  onClick={() => run(
                    () => publishScreenshot(shot.id, !shot.is_public),
                    shot.is_public ? 'Taken back. Only you can see it now.' : 'Published.',
                  )}
                >
                  {shot.is_public ? 'Take it back' : 'Publish it'}
                </Button>
                <Button
                  size="sm"
                  variant="subtle"
                  icon={faPen}
                  disabled={busy}
                  onClick={() => setNaming(true)}
                >
                  Caption
                </Button>
              </>
            )}

            {onWorld && (
              <Button
                size="sm"
                variant="subtle"
                icon={faCircleMinus}
                disabled={busy}
                onClick={() => run(
                  () => screenshotOffWorld(shot.id, true),
                  'Off your World page. It is still theirs.',
                )}
              >
                Not on my World
              </Button>
            )}

            <div className="ml-auto flex items-center gap-2">
              {mine && (
                <Menu
                  label="More for this picture"
                  trigger={<MoreButton size="sm" />}
                  items={[{
                    label: 'Delete it',
                    icon: faTrash,
                    danger: true,
                    onSelect: () => setBinning(true),
                  }]}
                />
              )}
              <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            to={profileLink({ username: shot.owner_username })}
            className="flex min-w-0 items-center gap-2"
          >
            <Avatar
              src={shot.owner_avatar_url ?? undefined}
              personId={shot.owner_id}
              name={shot.owner_display_name ?? shot.owner_username}
              size="sm"
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">
                {shot.owner_display_name ?? shot.owner_username}
              </span>
              <span className="block truncate text-xs text-muted">@{shot.owner_username}</span>
            </span>
          </Link>

          <span className="flex items-center gap-2 text-xs text-muted">
            <Glyph icon={faCamera} className="text-tiny text-brand-bright" />
            {world ? (
              <>
                Taken in{' '}
                <Link to={world} className="font-bold text-white/70 hover:text-link">
                  {shot.world_name}
                </Link>
              </>
            ) : (
              'Taken in a World that is gone'
            )}
            {' · '}
            {timeAgo(shot.published_at ?? shot.created_at)}
          </span>

          {shot.is_public && (
            <span className="ml-auto flex items-center gap-1.5 text-xs text-muted">
              <Glyph icon={faEye} className="text-tiny" />
              {formatCount(shot.view_count)} looked
            </span>
          )}
        </div>

        {/* The one thing the owner of this picture has to be told, because
            nothing else on the page would explain why it is missing from a
            World it is plainly published to. */}
        {mine && shot.off_world && (
          <p className="mt-3 rounded-xl border-2 border-b-4 border-ink-line bg-ink-raised px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            The owner of that World took this off their page. It is still
            yours and still published everywhere else.
          </p>
        )}
      </Dialog>

      <Dialog
        open={naming}
        onClose={() => setNaming(false)}
        title="Say something about it"
        description="A line under the picture. Leave it empty for none."
        footer={
          <>
            <Button variant="ghost" onClick={() => setNaming(false)}>Never mind</Button>
            <Button
              disabled={busy}
              onClick={async () => {
                await run(() => captionScreenshot(shot.id, words), 'Said.')
                setNaming(false)
              }}
            >
              Save it
            </Button>
          </>
        }
      >
        <Input
          label="Caption"
          value={words}
          maxLength={160}
          placeholder="The jump that worked"
          onChange={(e) => setWords(e.target.value)}
        />
      </Dialog>

      <Confirm
        open={binning}
        onClose={() => setBinning(false)}
        title="Delete this picture?"
        lead="It goes from your Library and from any World page it is on."
        confirmText="Delete it"
        onConfirm={async () => {
          await run(() => removeScreenshot(shot.id), 'Gone.')
          setBinning(false)
          onClose()
        }}
      />
    </>
  )
}

/** A row of them, the shape every shelf on this site uses. */
export function ScreenshotShelf({ shots, mine, onWorld, onChanged, pictureOf, className }: {
  shots: Screenshot[]
  mine?: boolean
  onWorld?: boolean
  onChanged?: () => void
  pictureOf?: (shot: Screenshot) => string
  className?: string
}) {
  if (!shots.length) return null
  return (
    <div className={cn(
      'grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
      className,
    )}>
      {shots.map((one) => (
        <ScreenshotCard
          key={one.id}
          shot={one}
          mine={mine}
          onWorld={onWorld}
          onChanged={onChanged}
          pictureOf={pictureOf}
        />
      ))}
    </div>
  )
}
