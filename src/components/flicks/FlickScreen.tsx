import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faFlag, faTrash, faPen, faMusic, faChevronLeft, faChevronRight,
  faComment, faEyeSlash, faLink, faPlay, faEarthAmericas,
} from '@fortawesome/free-solid-svg-icons'
import { FACE_COLOUR } from '@/components/social/Reactions'
import { Icon } from '@/components/brand/Icon'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { NameMarks } from '@/components/brand/Verified'
import { Menu } from '@/components/ui/Menu'
import { Button } from '@/components/ui/Button'
import { MoreButton } from '@/components/ui/MoreButton'
import { Confirm } from '@/components/ui/Confirm'
import { Volume } from '@/components/ui/Volume'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { FlickTalk } from '@/components/flicks/FlickTalk'
import { ShareFlick } from '@/components/flicks/ShareFlick'
import { EditFlick } from '@/components/flicks/EditFlick'
import { ShareMark } from '@/components/flicks/ShareMark'
import { Cropped } from '@/components/media/Cropped'
import { useAuth } from '@/hooks/useAuth'
import { startSound } from '@/lib/sound'
import { play } from '@/lib/app'
import { profileLink, worldLink } from '@/lib/links'
import { flickTag, contentTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'
import {
  assetUrl, dropFlick, FACES, flickItemPoster, flickItemUrl, hideFlick,
  react, takeDown, type Flick, type Face,
} from '@/lib/api'

/** What a double press leaves. Staw: "the default reaction a heart". */
const DEFAULT_FACE: Face = 'heart'

/**
 * One flick, filling the column.
 *
 * **Nothing here stops anybody saving a picture**, and the comment is
 * here so nobody reads the code and thinks it does. `user-select`, a
 * blocked right click, `draggable={false}` and `nodownload` are a
 * deterrent: they stop the accidental drag and the idle right click and
 * do nothing at all against a screenshot or the network tab. The files
 * are in a public bucket because a feed cannot work any other way.
 */
export function FlickScreen({ one, loud, onVolume, onGone, onChanged, onHere }: {
  one: Flick
  loud: number
  onVolume: (next: number) => void
  onGone: () => void
  onChanged: () => void
  /**
   * Told when this flick is the one on screen.
   *
   * The page uses it for two things: the address bar, and knowing
   * which flick is current. This component uses it for the sound -
   * **only the one you are looking at plays.** Every flick starting
   * its own track the moment it was built meant a column of them all
   * playing at once, which is what a feed of music sounds like when
   * nobody is watching which one is on screen.
   */
  onHere?: (id: string) => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [at, setAt] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [asking, setAsking] = useState(false)
  const [takingDown, setTakingDown] = useState(false)
  const [talking, setTalking] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [editing, setEditing] = useState(false)
  const [talk, setTalk] = useState(one.talk)
  /**
   * A heart drawn over the picture for a moment after a double press.
   *
   * It is a count rather than a flag so a second double press restarts
   * the animation - `key={thump}` remounts the element - and it is put
   * back to zero on a timer, because the first version only ever went
   * up. The heart appeared, finished animating, and **stayed on the
   * picture for ever**. Staw: "heart anim stays stuck".
   */
  const [thump, setThump] = useState(0)
  useEffect(() => {
    if (!thump) return
    const timer = window.setTimeout(() => setThump(0), 700)
    return () => window.clearTimeout(timer)
  }, [thump])
  /** The twelve faces, held open by a long press on the rail's heart. */
  const [tray, setTray] = useState(false)
  /**
   * Stopped, by a press on the picture.
   *
   * Staw: "for flicks make that we can pause pictures too like click on
   * it and it stops the music and the picture caroussel". A clip has
   * its own controls; a picture had nothing, so a track kept going over
   * a picture somebody wanted to sit and look at.
   */
  const [held, setHeld] = useState(false)
  const sound = useRef<HTMLAudioElement | null>(null)
  const loudNow = useRef(loud)
  loudNow.current = loud
  /** Whether this one is the one on screen. */
  const [here, setHere] = useState(false)
  const mine_box = useRef<HTMLElement | null>(null)
  /** The single press waiting to see whether a second one lands. */
  const tap = useRef<number | null>(null)
  useEffect(() => () => { if (tap.current) window.clearTimeout(tap.current) }, [])

  /*
   * Which flick is on screen, watched rather than worked out from the
   * scroll position: the column snaps, the screens are all the same
   * height, and an observer says so without this having to know any of
   * that.
   */
  useEffect(() => {
    const box = mine_box.current
    if (!box) return
    const watch = new IntersectionObserver(
      ([seen]) => {
        const on = seen.intersectionRatio > 0.6
        setHere(on)
        if (on) onHere?.(one.id)
      },
      { threshold: [0, 0.6, 1] },
    )
    watch.observe(box)
    return () => watch.disconnect()
  }, [one.id, onHere])

  /*
   * The faces, kept here rather than read off the row every render.
   *
   * The rail's reaction is one button and one number now, not the
   * platform's reaction tray: Staw, "what did i mean by 'i hate the
   * buttons' i didnt talk about the icons, i talked about the design!
   * not uniformized". A tray with its own pills beside two bare marks
   * was three designs in a column of three buttons.
   */
  const [faces, setFaces] = useState(one.faces ?? [])
  useEffect(() => { setFaces(one.faces ?? []) }, [one.faces])

  const hearts = faces.reduce((sum, face) => sum + face.how_many, 0)
  /** The one you left, if any. `react` allows one face per person here. */
  const myFace = faces.find((face) => face.mine)?.face ?? null
  /**
   * The faces people left, most used first, for the corner.
   *
   * Staw: "for the reaction u put it replaced the add reaction button
   * and then for every peoples reaction we put it in a corner". So the
   * button is only ever about you, and what everybody else pressed is
   * its own thing on the picture.
   */
  const others = [...faces].sort((a, b) => b.how_many - a.how_many)

  const item = one.items[Math.min(at, one.items.length - 1)]
  const several = one.items.length > 1
  const tag = flickTag(one.content_id)

  useEffect(() => {
    /* Nothing is fetched, let alone played, until this is the flick on
       screen. A column of eight would otherwise be eight signed
       addresses and eight tracks going at once. */
    if (!one.audio_path || !here) return
    let live = true
    let stop: (() => void) | null = null

    void assetUrl(one.audio_path).then((url) => {
      if (!live || !url) return
      const audio = new Audio(url)
      audio.loop = true
      audio.volume = loudNow.current
      sound.current = audio
      if (loudNow.current > 0) stop = startSound(audio)
    })

    return () => {
      live = false
      stop?.()
      sound.current?.pause()
      sound.current = null
    }
  }, [one.audio_path, here])

  useEffect(() => {
    const audio = sound.current
    if (!audio) return
    audio.volume = loud
    if (loud > 0 && !held && audio.paused) startSound(audio)
    if (loud === 0 || held) audio.pause()
  }, [loud, held])

  /*
   * Pictures turn themselves, and stop when the flick is held.
   *
   * A flick of ten pictures that only moves when somebody finds the
   * little arrow is ten pictures nobody sees. Four seconds each, round
   * and round, and only while this is the flick on screen - the same
   * rule the track follows.
   */
  useEffect(() => {
    if (one.items.length < 2 || !here || held) return
    const turn = window.setInterval(
      () => setAt((n) => (n + 1) % one.items.length),
      4000,
    )
    return () => window.clearInterval(turn)
  }, [one.items.length, here, held])

  /* Leaving the screen lets go, so a flick is never found stopped. */
  useEffect(() => { if (!here) setHeld(false) }, [here])

  if (!item) return null

  const mine = one.mine
  const boss = profile?.is_superadmin === true

  /**
   * The heart, from the rail or from a double press on the picture.
   *
   * Moved before the answer, because a feed cannot wait a round trip to
   * show that somebody pressed something, and put back if the server
   * disagrees.
   */
  /** Put a particular face on, or take yours off by sending it again. */
  const putFace = async (face: Face) => {
    if (!profile) return
    const before = faces
    const taking = myFace === face
    setFaces(taking
      ? faces.filter((f) => !f.mine)
      : [...faces.filter((f) => !f.mine), { face, how_many: 1, mine: true }])
    try {
      await react('flick' as 'post', one.id, face)
      onChanged()
    } catch (err) {
      setFaces(before)
      toast((err as Error).message, 'error')
    }
  }

  /**
   * The heart, from a double press on the picture.
   *
   * Only ever the heart: the rail is where the other eleven are, and a
   * double press that left whatever you used last would be a gesture
   * nobody could predict.
   */
  /**
   * One press holds the flick, two press a heart.
   *
   * The press waits out the double-press window before it does
   * anything, or every heart would stop the music on its way in.
   */
  const press = () => {
    if (tap.current) return
    tap.current = window.setTimeout(() => {
      tap.current = null
      setHeld((on) => !on)
    }, 260)
  }

  const heart = async (force?: boolean) => {
    if (tap.current) { window.clearTimeout(tap.current); tap.current = null }
    if (!profile) return
    const pressed = !!myFace
    const want = force ?? !pressed
    if (want === pressed) {
      /* Already hearted and the picture was pressed again: the thump is
         the whole feedback, and taking it off would be a double press
         undoing itself. */
      setThump((n) => n + 1)
      return
    }
    /* The same face again is how one comes off - `react` toggles and
       refuses a null outright ("That is not one of the faces"). Taking
       off a face that is not the heart means sending *that* one. */
    void putFace(want ? DEFAULT_FACE : (myFace ?? DEFAULT_FACE))
    if (want) setThump((n) => n + 1)
  }

  return (
    <section ref={mine_box} className="flex h-full snap-start items-center justify-center py-3">
      {/*
        * The flick, and whatever is hanging off its right edge.
        *
        * `w-fit` and `mx-auto`: the row is as wide as what is in it and
        * centred on that. With the comments shut that is the flick and
        * its button tab, so the flick sits in the middle. With them
        * open the pair is centred together and the flick moves left,
        * which is what Staw drew - video on the left, comments beside
        * it.
        *
        * The tab's width is given back on the left so the *flick* is
        * centred rather than the flick-and-tab pair.
        */}
      {/*
        * On a phone the flick *is* the screen. Staw: "for mobile the
        * flicks should be in big screen". The buttons stop being a
        * column beside it - which left the picture about two hundred
        * pixels wide - and lie on the picture instead, the way they do
        * in every feed held in one hand.
        */}
      <div className="relative flex h-full min-h-0 w-full max-w-full items-stretch sm:w-fit sm:gap-3">
        <div
          onContextMenu={(e) => e.preventDefault()}
          /* Pictures only. A clip has its own play button, and a
             press that landed on it would stop the flick and start the
             video in the same gesture. */
          onClick={(e) => {
            if (item.kind !== 'shot') return
            if (e.target === e.currentTarget || e.currentTarget.firstElementChild?.contains(e.target as Node)) press()
          }}
          onDoubleClick={() => void heart(true)}
          /*
           * The card. `z-10` and a solid fill, because the tab is drawn
           * behind it and tucked under this edge - `Pen`'s lid, turned
           * on its side.
           */
          /* A width of its own rather than `flex-1`, so opening the
             comments beside it does not squash it. */
          className="relative w-full shrink-0 select-none overflow-hidden rounded-2xl border-2 border-ink-line bg-ink [-webkit-touch-callout:none] sm:w-[min(24rem,calc(100vw-12rem))]"
        >
          {/*
            * The pictures, side by side, slid one width at a time.
            *
            * Staw: "when theres a slide its a slide animation to the
            * left thats a bit slow". It was a swap: the next picture
            * simply replaced the one before it, which reads as a
            * glitch rather than as turning a page. Now every item is
            * in a track and the track moves, slowly, inside the card
            * - the card is already `overflow-hidden`, so nothing
            * leaves it.
            *
            * A clip only gets its `<video>` while it is the one on
            * screen. Eight items in a flick would otherwise be eight
            * videos fetching metadata at once, which is the cost the
            * old swap was accidentally avoiding.
            */}
          <div
            className="flex h-full w-full transition-transform duration-[900ms] ease-[cubic-bezier(0.22,0.85,0.25,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(-${at * 100}%)` }}
          >
            {one.items.map((each, n) => (
              <div key={n} className="h-full w-full shrink-0">
                <Cropped crop={each.crop}>
                  {each.kind === 'clip' ? (
                    n === at ? (
                      <video
                        src={flickItemUrl(each)}
                        poster={flickItemPoster(each) ?? undefined}
                        controls
                        controlsList="nodownload noplaybackrate"
                        disablePictureInPicture
                        muted={loud === 0}
                        playsInline
                        preload="metadata"
                        onContextMenu={(e) => e.preventDefault()}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <img
                        src={flickItemPoster(each) ?? flickItemUrl(each)}
                        alt=""
                        draggable={false}
                        className="pointer-events-none h-full w-full select-none object-contain"
                      />
                    )
                  ) : (
                    <img
                      src={flickItemUrl(each)}
                      alt={one.caption ?? 'A picture from a World'}
                      loading="lazy"
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="pointer-events-none h-full w-full select-none object-contain"
                    />
                  )}
                </Cropped>
              </div>
            ))}
          </div>

          {/*
            * Held: a play mark over the picture, the way a stopped
            * video says so. Pressing it is the same press again.
            */}
          {held && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-white/15 bg-ink/65 backdrop-blur-md">
                <Glyph icon={faPlay} className="ml-0.5 text-2xl" />
              </span>
            </span>
          )}

          {/* The heart a double press leaves, for a moment. */}
          {thump > 0 && (
            <span
              key={thump}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid animate-pop-in place-items-center"
            >
              <Icon name="reaction-heart" className="h-24 w-24 drop-shadow-2xl" />
            </span>
          )}

          {/* One row across the top: the sound on the left, More on the
              right, and the World's name between them. */}
          <div className="absolute inset-x-2 top-2 flex items-center gap-2">
            {!!one.audio_path && (
              <Volume level={loud} onLevel={onVolume} className="rounded-lg bg-ink/80 px-1.5" />
            )}

            <span className="ml-auto flex items-center gap-1.5">
              <Menu
                label="More"
                align="right"
                trigger={
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink/80 text-sm transition-colors hover:bg-ink">
                    <MoreButton variant="ghost" size="sm" />
                  </span>
                }
                items={[
                  /* Staw: "i dont want the ID of the flick 'FLK-1474'
                     directly there but idk u could add to the more
                     button something like 'copy id'". */
                  {
                    label: `Copy ${tag}`,
                    icon: faLink,
                    onSelect: () => {
                      void navigator.clipboard.writeText(tag)
                      toast('Number copied!', 'success')
                    },
                  },
                  ...(mine
                    ? [
                        { label: 'Edit it', icon: faPen, onSelect: () => setEditing(true) },
                        { label: 'Take it down', icon: faTrash, danger: true, onSelect: () => setAsking(true) },
                      ]
                    : [
                        {
                          label: 'Not interested',
                          icon: faEyeSlash,
                          onSelect: () => void (async () => {
                            try {
                              await hideFlick(one.id)
                              toast('Right you are. You will not see that one again.', 'success')
                              onGone()
                            } catch (err) { toast((err as Error).message, 'error') }
                          })(),
                        },
                        { label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) },
                      ]),
                  ...(boss && !mine
                    ? [{ label: 'Take it down', icon: faTrash, danger: true, onSelect: () => setTakingDown(true) }]
                    : []),
                ]}
              />
            </span>
          </div>

          {/*
            * Everything about the flick, inside the flick.
            *
            * Staw: "i want the text and stuff to be inside of the
            * flick". It was under the card, which made the card a
            * picture with a caption beside it rather than one thing.
            * On a scrim, because a caption over a bright screenshot is
            * unreadable and a solid bar would hide the bottom of it.
            */}
          <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-ink via-ink/80 to-transparent px-3 pb-3 pt-10">
            {several && (
              /*
               * One control, in the middle, the way Staw's reference
               * has it: a round bar with the way back, the dots and
               * the way on. The arrows were pinned to the sides of
               * the picture where, in his words, "we cant see them" -
               * a dark chevron on whatever the screenshot happens to
               * be behind it.
               */
              <div className="mb-2 flex justify-center">
                <div className="flex items-center gap-2 rounded-full bg-black/55 p-1 backdrop-blur-md">
                  <Turn
                    icon={faChevronLeft}
                    label="The one before"
                    off={at === 0}
                    onPress={() => setAt((n) => Math.max(0, n - 1))}
                  />
                  <span className="flex items-center gap-1.5 px-1">
                    {one.items.map((_, n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAt(n)}
                        aria-label={`Picture ${n + 1}`}
                        aria-current={n === at}
                        className={cn(
                          'h-1.5 w-1.5 rounded-full transition-all duration-300',
                          n === at ? 'w-4 bg-on-art' : 'bg-on-art/45 hover:bg-on-art/80',
                        )}
                      />
                    ))}
                  </span>
                  <Turn
                    icon={faChevronRight}
                    label="The next one"
                    off={at >= one.items.length - 1}
                    onPress={() => setAt((n) => Math.min(one.items.length - 1, n + 1))}
                  />
                </div>
              </div>
            )}

            {/*
              * What everybody pressed, in the corner of the picture.
              * The faces themselves, so you can see what people
              * thought without counting pills.
              */}
            {!!hearts && (
              <p className="mb-1.5 flex w-fit items-center gap-1.5 rounded-full bg-ink/70 py-1 pl-1.5 pr-2.5">
                <span className="flex items-center -space-x-1">
                  {others.slice(0, 4).map((face) => (
                    <Icon
                      key={face.face}
                      name={`reaction-${face.face}`}
                      tone={FACE_COLOUR[face.face]}
                      className="h-5 w-5 drop-shadow"
                    />
                  ))}
                </span>
                <span className="text-xs font-black tabular-nums">
                  {hearts} {hearts === 1 ? 'reaction' : 'reactions'}
                </span>
              </p>
            )}

            {!!one.caption && (
              <p className="text-note font-bold leading-snug">{one.caption}</p>
            )}

            <p className="flex min-w-0 items-center gap-1.5 text-note text-white/70">
              <span className="shrink-0">by</span>
              <Link
                to={profileLink({ username: one.owner_username })}
                className="flex min-w-0 items-center gap-1.5 hover:text-white"
              >
                <PersonAvatar
                  person={{
                    id: one.owner_id,
                    display_name: one.owner_display_name || one.owner_username,
                    avatar_url: one.owner_avatar_url,
                  }}
                  size="xs"
                />
                <span className="truncate font-bold text-white">
                  {one.owner_display_name || one.owner_username}
                </span>
              </Link>
              <NameMarks id={one.owner_id} username={one.owner_username} className="text-mini" />
            </p>

            {!!one.audio_name && (
              <Link
                to={`/create/${contentTag('audio', one.audio_content_id)}`}
                className="flex min-w-0 items-center gap-1.5 truncate text-xs text-white/60 hover:text-white"
              >
                <Glyph icon={faMusic} className="shrink-0" />
                <span className="truncate">
                  {one.audio_name}
                  {!!one.audio_maker && ` · ${one.audio_maker}`}
                </span>
              </Link>
            )}
            {/*
              * The World, and the way in, set apart from the rest.
              *
              * Staw: "the join button should actually make u join the
              * world immediately and i want the name of the world to
              * be next to the join button and with the world emblem
              * too (and i want them to be separated from the rest)".
              * So it is its own band under a rule: emblem, name, and a
              * green door. The name still opens the World's page for
              * anybody who wants to read about it first.
              */}
            {!!item.world_id && !!item.world_name && (
              <div className="mt-2 flex items-center gap-2.5 border-t border-white/15 pt-2.5">
                <Link
                  to={item.world_content_id
                    ? worldLink({ content_id: item.world_content_id, name: item.world_name })
                    : '/discover'}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-white/75 hover:text-white"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-ink-line bg-ink-raised">
                    {item.world_emblem_url
                      ? <img src={item.world_emblem_url} alt="" className="h-full w-full object-cover" />
                      : <Glyph icon={faEarthAmericas} className="text-sm text-white/40" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-note font-black text-white">
                      {item.world_name}
                    </span>
                    <span className="block text-mini text-white/50">Where this is from</span>
                  </span>
                </Link>

                {/*
                  * Straight in, not to the World's page. `play` mints a
                  * sign-in code and hands the Launcher a
                  * `kobblon://play/<id>`, and if nothing takes the
                  * screen it says where to get it - the same call the
                  * friends list uses to drop you next to somebody.
                  */}
                <Button
                  variant="enter"
                  size="sm"
                  onClick={() => void play(item.world_id!, () => {
                    toast('Kobblon is not on this machine. The download page has it.', 'info')
                  })}
                >
                  Join
                </Button>
              </div>
            )}
          </div>

        {/*
          * One row, and that is the whole picker.
          *
          * Staw, with a picture of what he meant: "i like the
          * animation but i want something simpler, more like that".
          * So: one slim bar of all twelve, no grid, no border, no
          * shadow. The faces are small because twelve of them have to
          * fit across a flick, which is the same reason it was a grid
          * before - a row wins because it is one gesture to read.
          *
          * They still deal themselves out, left to right, each tile on
          * `strip-out` and its face landing after on `face-land`, the
          * pair a World's reactions use.
          */}
        {tray && (
          <>
            {/* A press anywhere else shuts it. Staw: "and that when u
                click somewhere else then it closes". */}
            <button
              type="button"
              aria-label="Shut the faces"
              onClick={() => setTray(false)}
              className="absolute inset-0 z-30 cursor-default"
            />
            <div className="pointer-events-none absolute inset-x-2 bottom-[12.5rem] z-40 flex justify-center">
              <div
                role="menu"
                onDoubleClick={(e) => e.stopPropagation()}
                /*
                  * A pill that ends where the faces end.
                  *
                  * Staw: "fix that its quite ugly". It ran the whole
                  * width of the flick and sat flat on the caption, so
                  * it read as a black bar across the picture rather
                  * than as something that had opened. Smaller faces,
                  * an edge of its own, lifted clear of the words.
                  */
                className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border-2 border-white/15 bg-ink/90 px-2 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-md"
              >
                {FACES.map((face, nth) => (
                  <button
                    key={face}
                    type="button"
                    role="menuitem"
                    style={{ animationDelay: `${nth * 25}ms` }}
                    onClick={() => { setTray(false); void putFace(face) }}
                    aria-label={face.replace('-', ' ')}
                    title={face.replace('-', ' ')}
                    className={cn(
                      'grid h-6 w-6 shrink-0 animate-strip-out place-items-center rounded-full transition-transform hover:scale-125 active:scale-95',
                      myFace === face && 'bg-brand/35',
                    )}
                  >
                    {/* Every face in colour: this is where somebody
                        chooses between them, and twelve grey faces is
                        a row nobody can choose from. */}
                    <span
                      className="grid animate-face-land place-items-center"
                      style={{ animationDelay: `${nth * 25 + 150}ms` }}
                    >
                      <Icon name={`reaction-${face}`} tone={FACE_COLOUR[face]} className="h-5 w-5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* The three step aside while the faces are out: they sit
            right under the tray and their edges read through the gaps
            between the tiles, which is two sets of buttons at once. */}
        <div className={cn(
          'absolute bottom-[8.5rem] right-2 z-20 flex w-14 flex-col items-center gap-4 transition-opacity',
          tray && 'pointer-events-none opacity-0',
        )}>
          {/*
            * Press for a heart, hold for all twelve.
            *
            * Staw: "i still want all reactions (but the heart is the
            * default one)". A tray that is the only way in makes the
            * common thing two presses, and a heart that is the only
            * thing makes the other eleven unreachable. So the press is
            * the default and the hold is the choice - which is also
            * what a double press on the picture does.
            */}
          <div className="w-full">
            {/* No number under this one: the count lives in the
                corner of the picture now, with the faces it is made
                of. Two of the same number beside each other is one
                too many. */}
            <Rail
              label={myFace ? 'Take it back' : 'React to it'}
              on={!!myFace}
              onPress={() => (myFace ? void putFace(myFace) : setTray((open) => !open))}
              onHold={() => setTray((open) => !open)}
            >
              {myFace ? (
                <Icon name={`reaction-${myFace}`} tone={FACE_COLOUR[myFace]} className="h-6 w-6" />
              ) : (
                <Icon name="add-reaction" className="h-6 w-6" />
              )}
            </Rail>
          </div>

          <Rail label="Comments" count={talk} onPress={() => setTalking(true)}>
            <Glyph icon={faComment} name="chatbubble" className="text-[1.3rem]" />
          </Rail>

          <Rail label="Send it" onPress={() => setSharing(true)}>
            <ShareMark className="h-6 w-6" />
          </Rail>

        </div>
        </div>

        {/*
          * Beside the flick, in Staw's order: VIDEO | COMMENTS |
          * BUTTONS.
          *
          * Nothing is tucked under anything any more. The comments are
          * their own card with the flick's own border and the flick's
          * height, and the buttons are three discs standing on their
          * own in the gap - no grey slab, no lip, no shape that only
          * exists to look attached. Staw: "we need to rebuild the
          * design from scratch".
          */}
        {talking && (
          <FlickTalk
            onClose={() => setTalking(false)}
            flick={one.id}
            ownerId={one.owner_id}
            onCount={setTalk}
          />
        )}

      </div>

      <ShareFlick
        open={sharing}
        onClose={() => setSharing(false)}
        tag={tag}
        caption={one.caption}
      />

      <EditFlick open={editing} onClose={() => setEditing(false)} one={one} onSaved={onChanged} />

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="flick"
        targetId={one.id}
        targetName={one.caption ?? tag}
      />

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title="Take it out of Flicks?"
        lead="Your pictures stay in your Library. Only the post goes."
        confirmText="Take it down"
        tone="danger"
        onConfirm={async () => {
          try {
            await dropFlick(one.id)
            toast('Gone!', 'success')
            onGone()
          } catch (err) { toast((err as Error).message, 'error') }
        }}
      />

      <Confirm
        open={takingDown}
        onClose={() => setTakingDown(false)}
        title="Take this flick down?"
        lead="Whoever posted it is told, and it leaves the feed for everybody."
        confirmText="Take it down"
        tone="danger"
        onConfirm={async () => {
          try {
            await takeDown('flick', one.id, 'Taken down from the feed.')
            toast('Down it comes.', 'success')
            onGone()
          } catch (err) { toast((err as Error).message, 'error') }
        }}
      />
    </section>
  )
}

/**
 * One button on the flick: a frosted tile, and a number under it.
 *
 * Rounded like every other card on Kobblon rather than a circle, and
 * **frosted**: a dark translucent fill with a blur behind it, so the
 * mark holds up over a white screenshot as well as a night sky. Staw:
 * "hard to see on a bright picture ... i also want a new design for
 * these buttons". The count wears the same fill for the same reason -
 * a bare white digit vanished into a bright picture.
 */
function Rail({ children, label, count, on, onPress, onHold }: {
  children: React.ReactNode
  label: string
  count?: number
  /** Yours, so the mark wears the colour of the thing it did. */
  on?: boolean
  onPress: () => void
  /**
   * Held down, or right-clicked. Where there is one, a plain press
   * still does the ordinary thing - the hold is the way to the rest,
   * never the only way to anything.
   */
  onHold?: () => void
}) {
  const held = useRef<number | null>(null)
  const fired = useRef(false)

  const start = () => {
    if (!onHold) return
    fired.current = false
    held.current = window.setTimeout(() => { fired.current = true; onHold() }, 400)
  }
  const stop = () => {
    if (held.current) window.clearTimeout(held.current)
    held.current = null
  }

  return (
    <button
      type="button"
      onClick={() => { if (!fired.current) onPress() }}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onContextMenu={(e) => { if (onHold) { e.preventDefault(); onHold() } }}
      title={label}
      aria-label={label}
      aria-pressed={on}
      className="group flex w-full flex-col items-center gap-1.5"
    >
      <span className={cn(
        'grid h-12 w-12 place-items-center rounded-2xl border-2 backdrop-blur-md transition-colors',
        on
          ? 'border-brand bg-brand text-on-art'
          : 'border-white/15 bg-ink/65 text-white group-hover:border-white/35 group-hover:bg-ink/85',
      )}>
        {children}
      </span>
      <span className="h-4 rounded-full bg-ink/65 px-1.5 text-[0.7rem] font-black leading-4 tabular-nums text-white backdrop-blur-md empty:hidden">
        {count === undefined ? '' : count}
      </span>
    </button>
  )
}

/** One end of the picture control: a round button, dimmed at the end. */
function Turn({ icon, label, off, onPress }: {
  icon: typeof faChevronLeft
  label: string
  off: boolean
  onPress: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={off}
      aria-label={label}
      className={cn(
        'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs text-on-art transition-colors',
        off ? 'opacity-25' : 'hover:bg-on-art/20',
      )}
    >
      <Glyph icon={icon} />
    </button>
  )
}
