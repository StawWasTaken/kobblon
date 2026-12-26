import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Tooltip } from '@/components/ui/Tooltip'
import {
  faArrowUpRightFromSquare, faBell, faCheck, faCopy, faLink, faPlus,
  faTrash, faPlay, faCircleCheck, faCircleXmark, faCircleDot, faPen,
  faEye, faBookmark, faThumbsUp, faCircleExclamation,
  faArrowLeft, faArrowRight, faPenToSquare, faImage, faRectangleList,
  faDesktop, faRocket, faTrophy,
} from '@fortawesome/free-solid-svg-icons'
import { worldIcon } from '@/lib/naming'
import {
  Stat, Head, Sheet, Chip, Flag, LiveFlag,
} from '@/components/create/HubShapes'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Desks } from '@/components/ui/Desks'
import { Input, Textarea } from '@/components/ui/Input'
import { MakeThings } from '@/components/worlds/MakeThings'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { ImageDrop } from '@/components/ui/ImageDrop'
import { DEFAULT_WORLD_EMBLEM, DEFAULT_WORLD_THUMBNAIL } from '@/lib/worldart'
import { previewOf, PREVIEW_EXTENSION, PREVIEW_TYPE } from '@/lib/preview'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle, CREATE_ICON, useFavicon } from '@/hooks/useTitle'
import {
  addWorldMedium, announceWorldUpdate, configureWorld, myWorlds, publishWorld,
  removeWorldMedium, setWorldMediaOrder, uploadWorldFile, worldFileUrl,
  worldGenres, worldMedia,
} from '@/lib/api'
import { worldLink } from '@/lib/links'
import { deviceIcons, deviceLabels, everyDevice, worldTag, worldNumber } from '@/lib/kinds'
import { formatCount } from '@/lib/format'
import { HubBar } from '@/components/create/HubShell'
import { cn } from '@/lib/cn'
import type { WorldDevice, WorldMaturity } from '@/types/db'

/*
 * Setting a World up, on the website.
 *
 * The same job Creator does on the desktop, through the same function, so
 * that a World is not one thing here and another thing there. What Creator
 * writes is the scene; what this writes is everything else about it.
 */

const maturities: { value: WorldMaturity; label: string; note: string }[] = [
  { value: 'everyone', label: 'Everyone', note: 'Nothing anybody needs warning about' },
  { value: 'mild', label: 'Mild', note: 'A little cartoon violence, mild fright' },
  { value: 'moderate', label: 'Moderate', note: 'Repeated violence, or frightening scenes' },
  { value: 'strong', label: 'Strong', note: 'Strong violence or themes for older players' },
]

/*
 * The six desks of a World's settings, in the order somebody fills them.
 *
 * A list rather than six `&&`s inline, so the strip across the top and
 * the sections below cannot drift apart.
 */
type Desk = 'what' | 'art' | 'gallery' | 'runs' | 'things' | 'out'


export default function CreateWorld() {
  /*
   * `WLD-1069`, a bare `1069`, or the row's uuid. The uuid is what this
   * page was addressed by for its whole life, so links already sent still
   * land; everything the site writes now says the number, which is what
   * the rest of the product calls a World.
   */
  const { id = '' } = useParams()
  const navigate = useNavigate()
  /*
   * The add tile on the World page comes here with `?make=badge` or
   * `?make=pass`, so a plus pressed over there opens the right form rather
   * than dropping somebody on a settings page to go looking for it.
   */
  const [asked] = useSearchParams()
  const make = asked.get('make')
  const { profile } = useAuth()
  const toast = useToast()
  useFavicon(CREATE_ICON)

  const worlds = useAsync(async () => (profile ? myWorlds() : []), [profile?.id])
  const wanted = worldNumber(id)
  const world = worlds.data?.find(
    (one) => one.id === id || (wanted !== null && one.content_id === wanted),
  ) ?? null
  const genres = useAsync(worldGenres, [])
  const media = useAsync(async () => (world ? worldMedia(world.id) : []), [world?.id])

  useTitle(world?.name ?? 'World', 'Creator Hub')

  const [name, setName] = useState('')
  const [about, setAbout] = useState('')
  const [genre, setGenre] = useState('')
  const [maturity, setMaturity] = useState<WorldMaturity>('everyone')
  /*
   * What it runs on. Everything published before the column existed says
   * all four, so a World that has never been asked the question starts here
   * saying yes to everything rather than being quietly unfindable.
   */
  const [devices, setDevices] = useState<WorldDevice[]>(everyDevice)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  /* Which desk is in front of you. `what` is where everybody starts. */
  const [desk, setDesk] = useState<Desk>('what')
  const [announcement, setAnnouncement] = useState('')
  /*
   * An emblem is drawn square everywhere it appears, so something has to
   * cut it. Better the person who chose the picture decides which part
   * survives than the browser deciding for them.
   */

  const shotInput = useRef<HTMLInputElement>(null)

  // The form starts as what the World already says, not as blanks that would
  // wipe it the moment somebody pressed Save.
  useEffect(() => {
    if (!world) return
    setName(world.name)
    setAbout(world.description ?? '')
    setGenre(world.genre ?? '')
    setMaturity((world.maturity as WorldMaturity) ?? 'everyone')
    setDevices(world.devices?.length ? world.devices : everyDevice)
  }, [world?.id])

  if (worlds.loading) return <Skeleton className="h-64" />
  if (worlds.error) return <ErrorState message={worlds.error} onRetry={worlds.reload} />

  if (!world) {
    return (
      <Card className="p-8 text-center">
        <Glyph icon={worldIcon} className="text-2xl text-white/25" />
        <h1 className="mt-3 font-display text-lg font-extrabold">No World of yours here</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Either that number is not one of yours, or it has been taken down.
        </p>
        <Button className="mt-5" variant="subtle" to="/create/worlds">Back to my Worlds</Button>
      </Card>
    )
  }

  const here = worldLink(world)
  const address = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${here}`

  /** Copying is offered, and told plainly when the browser refuses it. */
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast('Your browser would not let Kobblon copy that. Select it and copy it yourself.')
    }
  }

  const run = async (what: () => Promise<unknown>, said: string) => {
    setBusy(true)
    try {
      await what()
      await Promise.all([worlds.reload(), media.reload()])
      toast(said)
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const save = () => run(
    () => configureWorld(world.id, {
      name: name.trim(),
      description: about,
      genre: genre || null,
      maturity,
      devices,
    }),
    'Saved.',
  )

  /*
   * Two pictures, two shapes, two columns.
   *
   * This page used to cut one picture square and save it to `cover_url`,
   * the wide slot, while `emblem_url` - which every reader coalesces to
   * first - was never written by anything. So a square was being stretched
   * across every 16/9 cover on Kobblon. 0367 gave `configure_world` the
   * second argument; this gives the page the second uploader.
   */
  const setArt = (file: File, slot: 'emblem' | 'cover') => run(async () => {
    const path = await uploadWorldFile(world.id, file, slot)
    await configureWorld(world.id, slot === 'emblem' ? { emblem: path } : { cover: path })
  }, slot === 'emblem' ? 'Emblem set.' : 'Thumbnail set.')

  const clearArt = (slot: 'emblem' | 'cover') => run(
    () => configureWorld(world.id, slot === 'emblem' ? { emblem: '' } : { cover: '' }),
    'Taken off.',
  )

  /** Moving one picture along the row it is shown in. */
  const shift = (at: number, by: number) => {
    const order = (media.data ?? []).map((one) => one.id)
    const to = at + by
    if (to < 0 || to >= order.length) return
    const moved = [...order]
    const [one] = moved.splice(at, 1)
    moved.splice(to, 0, one)
    void run(() => setWorldMediaOrder(moved), 'Moved.')
  }

  /*
   * A video is added with a still drawn from it, a quarter of the way in -
   * the same frame the Creator Hub draws for its cards, and for the same
   * reason: the first frame of a video is so often black that a still of
   * it tells nobody anything.
   *
   * That frame is what every page except this World's own shows (0370), so
   * nothing but the player has to cope with a film. If the frame will not
   * draw - a codec the browser will not open - the video still goes up and
   * the pages fall back to it; a World whose picture is missing is worse
   * than a card that has to try.
   */
  const addShot = (file: File) => run(async () => {
    const kind = file.type.startsWith('video/') ? 'video' : 'image'
    const path = await uploadWorldFile(world.id, file, 'shot')

    let poster: string | null = null
    if (kind === 'video') {
      const still = await previewOf(file, 'video').catch(() => null)
      if (still) {
        poster = await uploadWorldFile(
          world.id,
          new File([still], `poster.${PREVIEW_EXTENSION}`, { type: PREVIEW_TYPE }),
          'poster',
        ).catch(() => null)
      }
    }

    await addWorldMedium(world.id, kind, path, (media.data?.length ?? 0), poster)
  }, 'Added.')

  const art = {
    emblem: world.emblem_url,
    // Worlds set up before 0367 have their one picture in the cover.
    cover: world.cover_url,
  }

  /*
   * Each need carries the desk that fixes it.
   *
   * Without that the checklist is a list of complaints with nowhere to
   * go: it told somebody a thumbnail was missing and left them to find
   * which of five sections holds thumbnails. Now the rail marks the
   * section and the line is a way in.
   */
  const needs = [
    { done: !!world.name.trim(), what: 'A name', desk: 'what' as Desk },
    { done: (world.description ?? '').trim().length >= 20, what: 'A description people can read before deciding', desk: 'what' as Desk },
    { done: !!world.genre, what: 'A genre, so Discover knows where to put it', desk: 'what' as Desk },
    { done: !!art.emblem, what: 'An emblem, for lists and tiles', desk: 'art' as Desk },
    { done: (media.data?.length ?? 0) > 0, what: 'At least one picture of it, the first being its thumbnail', desk: 'art' as Desk },
    /* Null, not empty, is what a World published before the column says,
       and that means all four - so it is not a thing anybody has to fix. */
    { done: (world.devices?.length ?? everyDevice.length) > 0, what: 'At least one thing it runs on', desk: 'runs' as Desk },
  ]
  const left = needs.filter((one) => !one.done).length
  const wants = (key: Desk) => needs.some((one) => !one.done && one.desk === key)

  return (
    <div className="space-y-7">
      <HubBar
        icon={worldIcon}
        title={world.name}
        action={(
          <Button variant="white" size="sm" icon={faArrowUpRightFromSquare} onClick={() => navigate(here)}>
            Open its page
          </Button>
        )}
      />

      {/* Where it stands, and the thing people come to this page for. */}
      <div className="flex flex-wrap items-center gap-2">
        {world.is_published
          ? <LiveFlag />
          : <Flag tone="bg-ink-raised text-white/60" icon={faPen}>Not published</Flag>}
        {world.content_id
          ? <Flag tone="bg-ink-raised text-white/60" icon={worldIcon}>{worldTag(world.content_id)}</Flag>
          : null}

        <span className="ml-auto flex min-w-0 items-center gap-2">
          <Glyph icon={faLink} className="text-muted" />
          <code className="min-w-0 truncate rounded-lg border-2 border-ink-line bg-ink-raised px-3 py-1.5 text-xs text-white/80">
            {address}
          </code>
          <Button
            size="sm"
            variant="subtle"
            icon={copied ? faCheck : faCopy}
            onClick={() => void copy()}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </span>
        {!world.is_published && (
          <p className="w-full text-xs text-muted">
            That address only answers for you until the World is published.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={faEye} label="Visits" value={formatCount(world.visit_count ?? 0)} />
        <Stat
          mark={<Glyph icon={faThumbsUp} on className="text-brand-bright" />}
          label="Likes"
          value={formatCount(world.like_count ?? 0)}
        />
        <Stat icon={faBookmark} label="Saved" value={formatCount(world.favourite_count ?? 0)} />
        <Stat
          icon={faCircleCheck}
          label="Runs on"
          value={String((world.devices?.length ? world.devices : everyDevice).length)}
          note={(world.devices?.length ? world.devices : everyDevice)
            .map((one) => deviceLabels[one]).join(', ')}
        />
      </div>

      {/*
        * One desk at a time.
        *
        * Staw, and this is the note the whole Hub is being rebuilt
        * against: "the issues i have with the whole website ... is that
        * theres too much infos/frames, buttons, etc at the same place but
        * like just like being a mess while for example we could make it
        * so that suff can stack up together and that u click on one to be
        * able to bring it infront of u and modify it".
        *
        * This page was the worst of it on the site: six open boxes, every
        * field of every one of them on screen at once, two and a half
        * thousand pixels of form before the save button at the bottom. It
        * is six desks now and you are at one of them. Nothing was taken
        * away and nothing was folded into a drawer you have to guess at -
        * the six are named across the top with the red one being the one
        * in front of you, which is how the rest of the Hub already says
        * where you are.
        */}
      {/* ----------------------------------------------------------- what */}
      <Desks
        rail
        label="What to set up"
        value={desk}
        onChange={(key) => setDesk(key as Desk)}
        /*
         * What is left, beside the sections rather than at the bottom
         * of the last one.
         *
         * It was the final block of the longest desk, which is the one
         * place a creator looking for "why can I not publish" will not
         * look. Under the rail it is on screen whichever section they
         * are in, and every line walks them to the field.
         */
        aside={(
          <div className="kob-cut border-2 border-ink-line bg-ink-raised p-3">
            {left > 0 ? (
              <>
                <p className="text-xs font-bold uppercase tracking-wide text-muted">
                  {left} left before it goes out
                </p>
                <ul className="mt-2 space-y-1">
                  {needs.filter((one) => !one.done).map((one) => (
                    <li key={one.what}>
                      <button
                        type="button"
                        onClick={() => setDesk(one.desk)}
                        className="flex w-full items-start gap-2 rounded-lg px-1 py-1 text-left text-xs text-white/70 transition-colors hover:bg-ink-hover hover:text-white"
                      >
                        <Glyph icon={faCircleDot} className="mt-0.5 h-3 w-3 shrink-0 text-warn" />
                        <span className="min-w-0">{one.what}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="flex items-center gap-2 text-xs font-bold text-space-bright">
                <Glyph icon={faCircleCheck} className="h-3.5 w-3.5" />
                Everything is set. Send it out!
              </p>
            )}
          </div>
        )}
        desks={[
          {
            key: 'what',
            label: 'What it is',
            warn: wants('what'),
            icon: faPenToSquare,
            body: (
            <section>
              <Sheet plain bodyClassName="space-y-4">
                <Input
                  label="Name"
                  value={name}
                  maxLength={48}
                  onChange={(e) => setName(e.target.value)}
                />

                <Textarea
                  label="Description"
                  labelNote="What somebody reads before deciding"
                  rows={5}
                  maxLength={600}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                />

                {/*
                  * Two dropdowns where there were sixteen chips and four
                  * cards.
                  *
                  * Staw, pointing at a form that does this: "its easy,
                  * its simple, its good looking, it puts all the messy
                  * LIST into a dropdown menu its BEAUTIFUL". Ours laid
                  * every genre out flat, so picking one meant reading
                  * sixteen, and the four audience cards each carried a
                  * sentence whether or not it was the one chosen.
                  *
                  * A list you read once and then never again is a list
                  * that belongs behind a closed menu.
                  *
                  * The audience notes are not lost. SelectOption takes a
                  * note, so they sit against their own option inside the
                  * menu, where somebody choosing can see them and
                  * somebody who already chose does not have to.
                  */}
                {/* Select draws no label of its own - it is an
                    aria-label, because a Select is also used bare as a
                    filter. Inside a form every other field is labelled,
                    so these two say what they are too. */}
                <div>
                  <p className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-muted">Genre</p>
                  {genres.loading
                  ? <Skeleton className="h-9 w-64" />
                  : (
                    <Select
                      label="Genre"
                      value={genre}
                      onChange={setGenre}
                      options={[
                        { value: '', label: 'Pick one' },
                        ...(genres.data ?? []).map((one) => ({ value: one.id, label: one.label })),
                      ]}
                    />
                  )}
                </div>

                <div>
                  <p className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-muted">Who it is for</p>
                <Select
                  label="Who it is for"
                  value={maturity}
                  /* The select hands back a plain string; the state is
                     the narrower WorldMaturity. Every option here comes
                     from `maturities`, so the value is always one of
                     them. */
                  onChange={(v) => setMaturity(v as WorldMaturity)}
                  options={maturities}
                />
                </div>

                <div className="flex justify-end">
                  <Button variant="yes" onClick={save} disabled={busy || !name.trim()}>Save</Button>
                </div>
              </Sheet>
            </section>
            ),
          },
          {
            key: 'art',
            label: 'How it looks',
            warn: wants('art'),
            icon: faImage,
            body: (
            <section className="space-y-4">
              <Sheet plain>
                <div className="grid gap-5 sm:grid-cols-2">
                  {/*
                    * The same piece a Community sets its emblem with: drag it in
                    * or pick it, cut to shape, a GIF kept whole so it keeps
                    * moving. Two ways of choosing a picture on one site is two
                    * products, and this one was already the better of them.
                    */}
                  <ImageDrop
                    label="Emblem"
                    note="Square."
                    /*
                      * No list of where it turns up.
                      *
                      * "Lists · tiles · the Launcher · your Worlds" was
                      * four places nobody can act on. Somebody setting
                      * an emblem wants to know it is square, which the
                      * note says, and then wants to set it.
                      */
                    file={null}
                    existing={art.emblem ?? DEFAULT_WORLD_EMBLEM}
                    busy={busy}
                    onChange={(chosen) => {
                      if (chosen) void setArt(chosen, 'emblem')
                      else if (art.emblem) void clearArt('emblem')
                    }}
                  />

                  {/* Shown rather than set: it is the first of the pictures below. */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
                      Thumbnail
                    </p>

                    <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-ink-line bg-ink-raised p-4 sm:flex-row">
                      <span className="h-20 w-40 shrink-0 overflow-hidden rounded-lg bg-ink-hover">
                        {art.cover && world.cover_is_video ? (
                          <video
                            src={art.cover}
                            muted
                            autoPlay
                            loop
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={art.cover ?? DEFAULT_WORLD_THUMBNAIL}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        )}
                      </span>
                      {/* The one sentence this block needs. The same
                          fact was written three times on this tab: here,
                          above the picture, and again over the row of
                          pictures underneath. */}
                      <p className="flex-1 text-center text-sm text-white/70 sm:text-left">
                        {art.cover
                          ? 'The first picture below. Move another one first to change it.'
                          : 'Add a picture below and it becomes this.'}
                      </p>
                    </div>
                  </div>
                </div>
              </Sheet>
              <Sheet plain title="What its page shows" icon={faRectangleList}>
                {/*
                  * Staw: "we dont need to upload a main thumbnail separatedly but
                  * in the all the thumbnails, the one thats first is the main
                  * thumbnail". So there is no second uploader - the first of
                  * these is what the World wears everywhere it is drawn wide, and
                  * a trigger keeps `cover_url` in step with it (0368).
                  */}
                <p className="mb-3 text-xs text-muted">
                  Up to twelve. The first one is the thumbnail.
                </p>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(media.data ?? []).map((one, at) => (
                    <div
                      key={one.id}
                      className="group relative aspect-video overflow-hidden rounded-xl border-2 border-ink-line bg-media"
                    >
                      <img
                        src={worldFileUrl(one.poster_path ?? one.path)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      {one.kind === 'video' && (
                        <span className="pointer-events-none absolute inset-0 grid place-items-center">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-black/60 text-xs text-white/90">
                            <Glyph icon={faPlay} />
                          </span>
                        </span>
                      )}

                      <span className="absolute bottom-1.5 left-1.5 rounded-lg bg-ink/80 px-1.5 text-mini font-bold tabular-nums">
                        {at === 0 ? 'Thumbnail' : at + 1}
                      </span>

                      <div className="absolute inset-x-1.5 top-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <button
                          onClick={() => shift(at, -1)}
                          disabled={busy || at === 0}
                          aria-label="Move this one earlier"
                          className="grid h-7 w-7 place-items-center rounded-lg bg-ink/80 text-tiny text-white/70 hover:text-white disabled:opacity-30"
                        >
                          <Glyph icon={faArrowLeft} />
                        </button>
                        <button
                          onClick={() => shift(at, 1)}
                          disabled={busy || at === (media.data?.length ?? 0) - 1}
                          aria-label="Move this one later"
                          className="grid h-7 w-7 place-items-center rounded-lg bg-ink/80 text-tiny text-white/70 hover:text-white disabled:opacity-30"
                        >
                          <Glyph icon={faArrowRight} />
                        </button>
                        <button
                          onClick={() => void run(() => removeWorldMedium(one), 'Taken off.')}
                          disabled={busy}
                          aria-label="Take this off the page"
                          className="ml-auto grid h-7 w-7 place-items-center rounded-lg bg-ink/80 text-tiny text-white/70 hover:bg-danger hover:text-white"
                        >
                          <Glyph icon={faTrash} />
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    onClick={() => shotInput.current?.click()}
                    disabled={busy || (media.data?.length ?? 0) >= 12}
                    className="grid aspect-video place-items-center rounded-xl border-2 border-dashed border-ink-line bg-ink-raised text-sm text-muted transition-colors hover:border-brand/60 hover:text-white disabled:opacity-40"
                  >
                    <span className="flex flex-col items-center gap-1">
                      <Glyph icon={faPlus} />
                      Add
                    </span>
                  </button>
                </div>

                <input
                  ref={shotInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void addShot(file)
                  }}
                />
              </Sheet>
            </section>
            ),
          },
          {
            key: 'runs',
            label: 'What it runs on',
            warn: wants('runs'),
            icon: faDesktop,
            body: (
            <section>
              <Sheet plain>
                {/*
                  * Four yes-or-nos rather than a dropdown, and the last one
                  * cannot be turned off: a World that runs on nothing is a World
                  * nobody can find, and the database refuses it anyway (0343).
                  */}
                <div className="flex flex-wrap gap-2">
                  {everyDevice.map((one) => {
                    const on = devices.includes(one)
                    const last = on && devices.length === 1
                    return (
                      <Tooltip key={one} label={last ? 'It has to run on something' : deviceLabels[one]}>
                        <Chip
                          on={on}
                          icon={deviceIcons[one]}
                          onClick={() => {
                            if (last) return
                            setDevices((was) => (
                              was.includes(one) ? was.filter((x) => x !== one) : [...was, one]
                            ))
                          }}
                        >
                          {deviceLabels[one]}
                        </Chip>
                      </Tooltip>
                    )
                  })}
                </div>
                <p className="mt-2 text-xs text-muted">
                  Discover lets people keep the Worlds that run on what they are holding. Save when you
                  have changed it.
                </p>
              </Sheet>
            </section>
            ),
          },
          {
            key: 'things',
            label: 'Badges and passes',
            icon: faTrophy,
            body: (
            <section>
              <Head>Badges and gamepasses</Head>
              <MakeThings worldId={world.id} kind="badge" opened={make === 'badge'} />
              <MakeThings worldId={world.id} kind="pass" opened={make === 'pass'} />
            </section>
            ),
          },
          {
            key: 'out',
            label: 'Putting it out',
            icon: faRocket,
            body: (
            <section>
              <Sheet plain flush>
                <div className="flex flex-wrap items-center gap-4 border-b-2 border-ink-line p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-extrabold">
                      {world.is_published ? 'This World is out' : 'This World is not out yet'}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {world.is_published
                        ? 'Anybody can find it and play it. Taking it back in hides the page and stops the Launcher opening it.'
                        : 'Nobody but you can see it. Publishing puts it on Kobblon and lets the Launcher open it.'}
                    </p>
                  </div>
                  <Button
                    variant={world.is_published ? 'ghost' : 'primary'}
                    disabled={busy}
                    onClick={() => void run(
                      () => publishWorld(world.id, !world.is_published),
                      world.is_published ? 'Taken back in.' : 'Published.',
                    )}
                  >
                    {world.is_published ? 'Take it back in' : 'Publish'}
                  </Button>
                </div>

                {/*
                  * The checklist, which the page did not have: publishing was one
                  * press that said nothing about what a World needs first, and
                  * Worlds went out with no description, no genre and no picture.
                  * It does not block the button - a World can go out half-dressed
                  * if somebody means it to - it just stops that being a surprise.
                  */}
                <div className="border-b-2 border-ink-line">
                  <p className="flex items-center gap-2 px-4 pb-1 pt-3 font-display text-tiny font-extrabold uppercase tracking-[0.18em] text-white/40">
                    Before it goes out
                    {left > 0 && (
                      <Flag tone="bg-warn/15 text-warn-bright" icon={faCircleExclamation}>
                        {left} left
                      </Flag>
                    )}
                  </p>
                  <ul>
                    {needs.map((one) => (
                      <li
                        key={one.what}
                        className="flex items-center gap-2.5 border-b border-ink-line px-4 py-2.5 text-sm last:border-0"
                      >
                        <span className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2',
                          one.done
                            ? 'border-space/40 bg-space/15 text-space-bright'
                            : 'border-ink-line bg-ink-raised text-white/30',
                        )}>
                          <Glyph icon={one.done ? faCircleCheck : faCircleXmark} className="text-tiny" />
                        </span>
                        <span className={one.done ? 'text-white/70' : 'font-bold text-white'}>
                          {one.what}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {world.is_published && (
                  <div className="space-y-3 p-4">
                    <p className="font-display text-sm font-extrabold">Tell people it changed</p>
                    <p className="text-xs leading-relaxed text-muted">
                      Everybody who pressed Notify on this World gets one notification, and it takes
                      them here. Once every six hours, because a World that announces itself all day is
                      a World people switch off.
                    </p>
                    <Input
                      label="What changed"
                      labelNote="Left empty, it just says the World was updated"
                      value={announcement}
                      maxLength={200}
                      onChange={(e) => setAnnouncement(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button
                        icon={faBell}
                        variant="subtle"
                        disabled={busy}
                        onClick={() => void run(async () => {
                          const told = await announceWorldUpdate(world.id, announcement)
                          setAnnouncement('')
                          return told
                        }, 'Everybody watching has been told.')}
                      >
                        Announce an update
                      </Button>
                    </div>
                  </div>
                )}
              </Sheet>
            </section>
            ),
          },
        ]}
      />


    </div>
  )
}
