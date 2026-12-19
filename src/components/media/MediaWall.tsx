import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faCircleMinus, faEye, faEyeSlash, faGlobe, faImages, faLock, faPen, faPlay,
  faTrash, faUserGroup, faComment, faFilm, faCropSimple, faFolder,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Picture } from '@/components/brand/Picture'
import { NameMarks } from '@/components/brand/Verified'
import { Button } from '@/components/ui/Button'
import { PublishFlick } from '@/components/flicks/PublishFlick'
import { WallPostDialog } from '@/components/social/WallPostDialog'
import { CropMedia } from '@/components/media/CropMedia'
import { Cropped } from '@/components/media/Cropped'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Confirm } from '@/components/ui/Confirm'
import { Lightbox } from '@/components/forum/Lightbox'
import { useToast } from '@/components/ui/Toast'
import { formatCount, timeAgo } from '@/lib/format'
import { profileLink, worldLink } from '@/lib/links'
import { overlayChip } from '@/lib/overlay'
import { cn } from '@/lib/cn'
import {
  captionScreenshot, mediaPoster, mediaUrl, publishScreenshot, removeClip,
  removeScreenshot, sawScreenshot, screenshotOffWorld, setClipPrivacy,
  putMediaInFolder,
  type Media, type MediaFolder,
} from '@/lib/api'

/** mm:ss, because a clip is never long enough for anything else. */
function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * A wall of media: the clips and the pictures somebody kept, together.
 *
 * Staw: "for pictures make it so actually its called media and its clips &
 * screenshots from the launcher". One grid, one viewer, one byline - a
 * person who took a picture and kept a clip in the same minute has no
 * reason to find them in two places under two headings.
 *
 * The grid stays what Staw asked for when it was only pictures: the things
 * themselves and nothing else. No avatar under each tile, no title where
 * there usually is none. What a tile does say is only what a still frame
 * cannot - that this one moves, and how long for.
 *
 * Opening one is the platform's own `Lightbox`, which already plays a video
 * as readily as it shows a picture: same arrows, same escape, same
 * no-new-tab rule, and a clip and a picture in one list can be stepped
 * through without the viewer changing under you.
 *
 * It takes rows and draws them. `addressOf` is the only thing that reaches
 * outside and it has a default, so a window with no Supabase to ask can
 * hand its own.
 */
export function MediaGallery({
  items, mine, onWorld, onChanged, addressOf, posterOf, className, folders,
}: {
  items: Media[]
  /** Yours: publish, caption, who sees it, delete. */
  mine?: boolean
  /**
   * Your folders, where there are any. Given them, each of yours
   * offers a way into one. Left out, nothing about folders is drawn:
   * a wall on somebody's profile has no business filing their media.
   */
  folders?: MediaFolder[]
  /** You keep the World it came out of: take a picture off your page. */
  onWorld?: boolean
  onChanged?: () => void
  /** The file itself, for the viewer. */
  addressOf?: (one: Media) => string
  /** The still for a tile. A clip with no poster has none, and says so. */
  posterOf?: (one: Media) => string | null
  className?: string
}) {
  const [at, setAt] = useState<number | null>(null)
  const address = addressOf ?? mediaUrl
  const still = posterOf ?? mediaPoster

  if (!items.length) return null

  return (
    <>
      <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4', className)}>
        {items.map((one, i) => (
          <button
            key={`${one.kind}-${one.id}`}
            type="button"
            onClick={() => setAt(i)}
            aria-label={one.title || (one.kind === 'clip' ? `Clip ${i + 1}` : `Picture ${i + 1}`)}
            className="group relative block aspect-video w-full overflow-hidden rounded-xl border-2 border-ink-line bg-ink-raised transition-colors hover:border-brand/60"
          >
            {/* Through the crop, so a tile shows what its owner framed
                rather than what the camera caught. */}
            <Cropped crop={one.crop}>
              <Picture
                src={still(one)}
                alt={one.title ?? ''}
                why={one.kind === 'clip' ? 'Clip' : undefined}
                className="h-full w-full"
                pictureClassName="transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </Cropped>

            {/* The one thing a still frame cannot say: that it moves, and
                for how long. A clip with no poster has nothing else at all,
                so the badge is also what makes it readable as a clip. */}
            {one.kind === 'clip' && (
              <>
                <span className="pointer-events-none absolute inset-0 grid place-items-center">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white/90 transition-transform duration-200 group-hover:scale-110">
                    <Glyph icon={faPlay} className="ml-0.5 text-sm" />
                  </span>
                </span>
                <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-tiny font-extrabold tabular-nums text-white">
                  {clock(one.seconds)}
                </span>
              </>
            )}

            {/*
              * Said only where it is worth saying. On a World's page
              * everything there is public by definition, so the chip would
              * be the same word under all twelve.
              */}
            {mine && (
              <span className={cn(overlayChip, 'absolute left-1.5 top-1.5 flex items-center gap-1')}>
                <Glyph
                  icon={one.privacy === 'friends' ? faUserGroup : one.mine_only ? faLock : faGlobe}
                  className="text-tiny"
                />
                {one.privacy === 'friends' ? 'Mates' : one.mine_only ? 'Yours' : 'Out there'}
              </span>
            )}

            {/* The one state a thumbnail cannot otherwise explain:
                published, and still not on the World it came out of. */}
            {mine && one.off_world && (
              <span className={cn(overlayChip, 'absolute right-1.5 top-1.5 flex items-center gap-1')}>
                <Glyph icon={faCircleMinus} className="text-tiny" />
                Off that World
              </span>
            )}
          </button>
        ))}
      </div>

      <Lightbox
        paths={items.map((one) => one.path)}
        at={at}
        onMove={setAt}
        onClose={() => setAt(null)}
        label="Something kept out of a World"
        urlOf={(path) => {
          const one = items.find((row) => row.path === path)
          return one ? address(one) : path
        }}
        /* Decided by the row rather than by the ending of a filename. The
           extension rule the forum uses is as true as whoever uploaded it;
           here the table already knows which of the two this is. */
        clipAt={(i) => items[i]?.kind === 'clip'}
        under={(i) => (
          <Underneath
            one={items[i]}
            mine={mine}
            onWorld={onWorld}
            folders={folders}
            onChanged={onChanged}
            onGone={() => setAt(null)}
          />
        )}
      />
    </>
  )
}

/**
 * The line under it: by whom, out of where, and what can be done about it.
 *
 * Staw: "with a by [username][badges] like usual". So the marks come from
 * `NameMarks`, which asks about the person rather than reading what a row
 * claims they wear - the same rule every other name on this platform
 * follows.
 *
 * What can be done differs by kind, because the two rows differ: a picture
 * is published or not and can carry a caption; a clip is out there or
 * mates-only and is named when it is kept. Only the owner's own buttons are
 * drawn, and every one of them is a function that checks again on the
 * server - a button nobody drew is not a permission check.
 */
function Underneath({ one, mine, onWorld, folders, onChanged, onGone }: {
  one: Media
  mine?: boolean
  onWorld?: boolean
  folders?: MediaFolder[]
  onChanged?: () => void
  onGone: () => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState(false)
  const [words, setWords] = useState(one.title ?? '')
  const [binning, setBinning] = useState(false)
  /** Putting this one somewhere: your wall, or the Flicks feed. */
  const [walling, setWalling] = useState(false)
  /* The ones a person made. Kobblon's own are left out of the picker:
     Staw: "make it so you cant put images & videos put into a
     kobblon-made folder, so including brixbacks". The server refuses it
     too, which is the half that counts. */
  const mine_folders = (folders ?? []).filter((where) => !where.auto)
  const kept = (folders ?? []).some((where) => where.id === one.folder_id && where.auto)

  /** Filing it. Staw asked for folders, and this is how one is used. */
  const [filing, setFiling] = useState(false)
  const [flicking, setFlicking] = useState(false)
  const [cropping, setCropping] = useState(false)
  const shot = one.kind === 'shot'

  /* Counted when it is actually looked at, not when the grid is drawn - a
     wall of twelve is not twelve views. A clip counts its own when it
     plays, which is the player's business and not this line's. */
  useEffect(() => {
    if (shot && !one.mine_only) void sawScreenshot(one.id)
  }, [one.id, shot, one.mine_only])

  useEffect(() => { setWords(one.title ?? '') }, [one.title, one.id])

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

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      {one.title && (
        <p className="max-w-2xl text-center text-sm font-bold text-white/90">{one.title}</p>
      )}

      <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-white/55">
        by
        <Link
          to={profileLink({ username: one.owner_username })}
          className="flex items-center gap-1.5 font-bold text-white transition-colors hover:text-link"
        >
          {one.owner_display_name ?? one.owner_username}
          <NameMarks id={one.owner_id} username={one.owner_username} className="text-tiny" />
        </Link>

        {/* Where it came out of. A clip somebody sends you is an advert for
            a World with no advert in it, so the World is a link. */}
        {one.world_name && one.world_content_id && (
          <>
            <span className="text-white/35">in</span>
            <Link
              to={worldLink({
                content_id: one.world_content_id,
                slug: one.world_slug,
                name: one.world_name,
              })}
              className="font-bold text-white/80 transition-colors hover:text-link"
            >
              {one.world_name}
            </Link>
          </>
        )}

        {!one.mine_only && (
          <span className="ml-1 flex items-center gap-1 text-xs text-white/35">
            <Glyph icon={faEye} className="text-tiny" />
            {formatCount(one.view_count)}
          </span>
        )}
        <span className="text-xs text-white/35">· {timeAgo(one.at)}</span>
      </p>

      {(mine || (onWorld && shot)) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {mine && shot && (
            <>
              <Button
                size="sm"
                variant={one.mine_only ? 'yes' : 'subtle'}
                icon={one.mine_only ? faGlobe : faEyeSlash}
                disabled={busy}
                onClick={() => run(
                  () => publishScreenshot(one.id, one.mine_only),
                  one.mine_only ? 'Published.' : 'Taken back. Only you can see it now.',
                )}
              >
                {one.mine_only ? 'Publish it' : 'Take it back'}
              </Button>
              <Button
                size="sm" variant="subtle" icon={faPen} disabled={busy}
                onClick={() => setNaming(true)}
              >
                Caption
              </Button>
            </>
          )}

          {/* A clip has no published state - it is out the moment it is
              kept - so what its owner gets is who may see it. */}
          {mine && !shot && (
            <Button
              size="sm"
              variant="subtle"
              icon={one.privacy === 'friends' ? faGlobe : faUserGroup}
              disabled={busy}
              onClick={() => run(
                () => setClipPrivacy(one.id, one.privacy === 'friends' ? 'everyone' : 'friends'),
                one.privacy === 'friends' ? 'Everyone can see it now.' : 'Mates only.',
              )}
            >
              {one.privacy === 'friends' ? 'Let everyone see it' : 'Mates only'}
            </Button>
          )}

          {/*
            * The two other places a media can go.
            *
            * Staw, to the other session, about what a media is for:
            * "the publish button publishes it as a wall post on ur
            * profile ... but you can also choose to use one as an
            * attachment into a profile wall post or just post on a
            * community, or just post ofc and u can also go to flicks
            * and publish it to flicks".
            *
            * Publishing to a World's page is the button above and
            * always was. These two are the rest of it, from the thing
            * itself rather than from a composer somebody has to go and
            * find.
            */}
          {mine && (
            <>
              <Button
                size="sm" variant="subtle" icon={faComment} disabled={busy}
                onClick={() => setWalling(true)}
              >
                Post on your wall
              </Button>
              <Button
                size="sm" variant="subtle" icon={faFilm} iconName="flicks" disabled={busy}
                onClick={() => setFlicking(true)}
              >
                Put it in Flicks
              </Button>
              {/* Staw: "make it so we can crop the clips & pictures and
                  when u save them it actually updates in the database so
                  that we can also see the modifications on the
                  launcher". Both kinds, because the crop is four numbers
                  on the row rather than a new file. */}
              <Button
                size="sm" variant="subtle" icon={faCropSimple} disabled={busy}
                onClick={() => setCropping(true)}
              >
                {one.crop ? 'Reframe' : 'Frame it'}
              </Button>
              {/* Only where the page handed over the folders: on a
                  profile wall there are none and this is not drawn. */}
              {!!folders && (
                /* Kobblon's own folders are closed: it fills them and
                   nobody moves anything in or out. So where this is in
                   one, the button says where it is and does nothing. */
                <Button
                  size="sm" variant="subtle" icon={faFolder}
                  disabled={busy || kept}
                  onClick={() => setFiling(true)}
                >
                  {one.folder_name ? `In ${one.folder_name}` : 'Put in a folder'}
                </Button>
              )}
            </>
          )}

          {mine && (
            <Button
              size="sm" variant="subtle" icon={faTrash} disabled={busy}
              onClick={() => setBinning(true)}
            >
              Delete
            </Button>
          )}

          {/* A World's owner decides what is on their own page, and that is
              pictures only: nothing gives them a say over a clip, and a
              button implying otherwise would be a control the runtime does
              not have. */}
          {onWorld && shot && (
            <Button
              size="sm" variant="subtle" icon={faCircleMinus} disabled={busy}
              onClick={() => run(
                () => screenshotOffWorld(one.id, true),
                'Off your World page. It is still theirs.',
              )}
            >
              Not on my World
            </Button>
          )}
        </div>
      )}

      {/* The one thing the owner of this has to be told, because nothing
          else would explain why it is missing from a World it is plainly
          published to. */}
      {mine && one.off_world && (
        <p className="max-w-md text-center text-xs leading-relaxed text-white/40">
          The owner of that World took this off their page. It is still yours
          and still published everywhere else.
        </p>
      )}

      <Dialog
        open={filing}
        onClose={() => setFiling(false)}
        title="Put it in a folder"
        description="One folder at a time. Out of a folder is fine too."
        footer={<Button variant="ghost" onClick={() => setFiling(false)}>Done</Button>}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={one.folder_id ? 'subtle' : 'yes'}
            disabled={busy}
            onClick={async () => {
              await run(() => putMediaInFolder(one.kind, one.id, null), 'Out of its folder.')
              setFiling(false)
            }}
          >
            No folder
          </Button>
          {mine_folders.map((where) => (
            <Button
              key={where.id}
              size="sm"
              variant={one.folder_id === where.id ? 'yes' : 'subtle'}
              icon={faFolder}
              disabled={busy}
              onClick={async () => {
                await run(() => putMediaInFolder(one.kind, one.id, where.id), `In ${where.name}!`)
                setFiling(false)
              }}
            >
              {where.name}
            </Button>
          ))}
          {!mine_folders.length && (
            <p className="text-sm text-muted">No folders yet. Make one above the grid!</p>
          )}
        </div>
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
                await run(() => captionScreenshot(one.id, words), 'Said.')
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

      {/* Straight into the feed, with this one already picked. */}
      <PublishFlick
        open={flicking}
        onClose={() => setFlicking(false)}
        onPublished={() => toast('Up it goes! Have a look at Flicks.', 'success')}
        start={one}
      />

      <WallPostDialog
        open={walling}
        onClose={() => setWalling(false)}
        media={one}
      />

      <CropMedia
        open={cropping}
        onClose={() => setCropping(false)}
        one={one}
        onSaved={onChanged}
      />

      <Confirm
        open={binning}
        onClose={() => setBinning(false)}
        title={shot ? 'Delete this picture?' : 'Delete this clip?'}
        lead="It goes from your Library and from any World page it is on."
        confirmText="Delete it"
        onConfirm={async () => {
          await run(() => (shot ? removeScreenshot(one.id) : removeClip(one.id)), 'Gone.')
          setBinning(false)
          onGone()
        }}
      />
    </div>
  )
}

/**
 * The wall with its own loading and empty states, for a place that has a
 * tab for media whether or not there is any.
 *
 * Staw: "it appears even if theres none". A tab that vanishes when it is
 * empty is a tab somebody looks for and decides is broken.
 */
export function MediaWall({
  items, loading, mine, onWorld, onChanged, addressOf, posterOf, empty,
}: {
  items: Media[]
  loading?: boolean
  mine?: boolean
  onWorld?: boolean
  onChanged?: () => void
  addressOf?: (one: Media) => string
  posterOf?: (one: Media) => string | null
  empty: { title: string; body: string }
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-video animate-pulse rounded-xl bg-ink-raised" />
        ))}
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="grid place-items-center rounded-2xl border-2 border-dashed border-ink-line px-4 py-5 text-center">
        <Glyph icon={faImages} className="text-2xl text-white/15" />
        <p className="mt-3 font-display text-base font-extrabold">{empty.title}</p>
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{empty.body}</p>
      </div>
    )
  }

  return (
    <MediaGallery
      items={items}
      mine={mine}
      onWorld={onWorld}
      onChanged={onChanged}
      addressOf={addressOf}
      posterOf={posterOf}
    />
  )
}
