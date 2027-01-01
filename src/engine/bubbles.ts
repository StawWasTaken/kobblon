import * as THREE from 'three'
import type { ChatLine } from './chat'
import { K6_HEIGHT } from './units'
import { ZOOM_FAR } from './experience'

/**
 * The gap between the top of somebody and the bottom of their bubble.
 *
 * It was `K6_HEIGHT * 1.05` measured from the feet, which is the top of a
 * *bare* head - so anybody in a tall hat wore their own bubble. Staw, who
 * wears one: "if theres accessories ontop of the head then we make sure
 * the gap between the chatbubble and the head is the same we have between
 * the chatbubble and the accessories." Same gap, measured from whatever is
 * actually up there.
 */
const ABOVE = K6_HEIGHT * 0.05

/** How often the top of somebody is measured again. */
const RE_MEASURE = 500

/**
 * What somebody just said, over their head.
 *
 * Roblox's system: the last few things a person said stack above them, the
 * oldest drifting up and away, and they go on their own after a few seconds.
 * A bubble is readable at a distance and gone before it becomes clutter,
 * which is the whole job.
 *
 * Drawn as ordinary elements over the canvas rather than as sprites in the
 * scene. Text in a 3D texture is either blurry or expensive, and neither is
 * worth it for something that always faces the camera anyway: projecting a
 * point and putting a div there is sharper, cheaper, and styled with CSS
 * like the rest of Kobblon. The cost is that bubbles do not hide behind
 * walls, which is the same trade Roblox makes.
 */

/**
 * How long a bubble stays.
 *
 * Fifteen seconds, which is what Staw asked for twice. It was the ceiling
 * before, and a ceiling is not what he asked for: at 45ms a character a
 * line needed 245 of them to reach fifteen seconds, so "eee" got four. The
 * reasoning for the scale was sound and the arithmetic made it a different
 * feature from the one requested.
 *
 * So it is the floor now. Fifteen seconds for anything, longer for
 * something long enough to need it, and a hard stop at twenty so one
 * enormous line cannot sit over somebody's head for most of a minute.
 */
const LEAST = 15000
const PER_CHARACTER = 45
const MOST = 20000

/** How many one person can have over them at once. */
const STACKED = 3

/** Past this, far enough away that a bubble is noise rather than news. */
const HEARD_WITHIN = 140

/**
 * How a bubble shrinks with distance.
 *
 * It did not, and that was the whole of "they feel like theyre on the
 * screen but they dont feel like they are hover the player heads in the
 * space of the world". The apps measured it: 107 by 38 at six stons and
 * 107 by 38 at sixty. A thing in a World gets smaller as you walk away
 * from it and a thing stuck to the glass does not, and that one property
 * was all that was left reading as furniture.
 *
 * Inside `PLAIN_WITHIN` it is full size, because a bubble growing as
 * somebody walks towards you is its own kind of wrong. Past that it falls
 * off with distance and stops at `SMALLEST`, so a bubble across a World is
 * small but still a thing you can read. The last quarter of the range is
 * spent fading, rather than a bubble blinking out of existence on a
 * threshold - which is what Roblox does and why nobody notices the
 * threshold.
 *
 * **`PLAIN_WITHIN` is `ZOOM_FAR` and must stay that way.** It was 14 while
 * the camera starts at 34, so `14/34 = 0.41` was already under the floor:
 * every bubble anybody saw was at `SMALLEST`, and Staw's "TOO SMALL TOO
 * SMALL" was the scaling working perfectly over a band nobody plays in.
 * Written as the constant rather than as the number so the two cannot drift
 * apart again - the default camera is the reference, not a figure somebody
 * picked.
 *
 * So: full size anywhere between first person and the default zoom, which
 * is where almost all play happens, and pulling the camera back is the only
 * thing that shrinks a bubble. That is the better story anyway - asking to
 * see more World is asking to see less of its furniture.
 *
 * `SMALLEST` is 0.55 rather than 0.42 because the floor is now reached only
 * by somebody who deliberately zoomed out, and at 0.42 a bubble is 15px
 * tall, which is not reading a message. It is noticing that somebody spoke.
 *
 * The size is deliberately not touched. `600 1rem/1.35` is the one
 * number the Workspace and the Launcher both read as "the size of chat",
 * and a bubble that is bigger because its type is bigger has stopped being
 * the same drawing.
 */
const PLAIN_WITHIN = ZOOM_FAR
const SMALLEST = 0.55
const FADES_FROM = HEARD_WITHIN * 0.75

/**
 * How a bubble looks, in one place and overridable.
 *
 * Every property here is set with `Object.assign(element.style, ...)`, and
 * inline beats a class - which is why restyling this from outside with CSS
 * does not work, and why the knobs are handed over instead. The Launcher
 * asked twice; this is the answer. Pass what you want changed, keep the
 * rest.
 */
export type BubbleLook = {
  /**
   * How see-through the bubble is. 0 is solid, 0.9 is nearly gone.
   *
   * The applications asked for this by name. Clamped at 0.9 rather than
   * 1 on purpose: a bubble nobody can read is not a setting anybody
   * wants, it is a bug report waiting to happen. The tail goes with the
   * bubble, because a solid arrow on a ghost is worse than either.
   */
  clear: number
  background: string
  color: string
  /** The hairline. White over a snow level is invisible without one. */
  edge: string
  shadow: string
  radius: string
  font: string
  padding: string
  maxWidth: string
  /**
   * The tail, in pixels, and how far across the bubble it sits.
   *
   * Three numbers rather than one, because one made the half-base and the
   * depth the same - so a border triangle was always as deep as it was
   * wide, and could not round its point. The mark's nub is wide, shallow
   * and round, and at a bubble's width the triangle read as a pin stuck in
   * the bottom edge. Drawn as a path now, so it can be all three.
   *
   * `wide: 0` turns it off.
   */
  tail: { wide: number; deep: number; round: number }
  tailAt: string
}

/**
 * Staw's chat mark, as a bubble.
 *
 * White, text `#101012`, a rounded square that is not too rounded, and a
 * tail below and slightly left of centre. The dark version never needed an
 * edge; this one does, because a white bubble over a bright World has
 * nothing to end it against.
 */
/**
 * Measured off the mark rather than guessed at, which is what the last
 * version was.
 *
 * `ChatMark` is drawn in a 24 box: a body 20 wide by 13.85 tall, a corner
 * of 2.1, and a tail 8 wide and 3.26 deep centred on the body with a 1.06
 * arc rounding its point. So:
 *
 *   - the corner is 15.2% of the body's *height*. `0.55rem` on a bubble
 *     34px tall was nearer 26%, which is a pill where the mark is a
 *     rounded square, and that was most of "ugly".
 *   - the tail is centred. It was at 42%, and nobody could tell that was
 *     deliberate, which is the honest test for an off-centre detail.
 *   - the type is the platform's text face, not `system-ui`. Every other
 *     word in this product is that face and the operating system's font
 *     was the odd one out.
 *
 *     It said `Inter` until the apps session caught it: the website moved
 *     to Fredoka and this line did not, so every bubble over a head would
 *     have drawn in `system-ui` while the window round it was Fredoka -
 *     the exact bug this note exists to prevent, inverted. Their words,
 *     and they were right. **A face named here is named in a file the
 *     applications vendor, so it has to move when the preset does.**
 *
 * The corner is in `em` so it stays 15.2% of the line box whatever size the
 * bubble is set to, rather than being right at one size.
 */
export const BUBBLE_LOOK: BubbleLook = {
  clear: 0,
  background: '#ffffff',
  color: '#101012',
  edge: '1px solid rgba(16, 16, 18, 0.12)',
  shadow: '0 10px 24px -14px rgba(0, 0, 0, 0.55)',
  radius: '0.32em',
  font: '600 1rem/1.35 Fredoka, Kobmoji, system-ui, sans-serif',
  padding: '0.45rem 0.75rem',
  maxWidth: '22rem',
  /*
   * The mark's own share, not three quarters of it.
   *
   * The apps measured the first version at 0.73 of the nub's real size and
   * asked which I wanted. The mark is what Staw asked the bubble to look
   * like, and he had already seen and accepted the full-size nub, so it is
   * the full-size nub: 57.8% of the body's height rather than 42%.
   */
  tail: { wide: 22, deep: 9, round: 2.9 },
  tailAt: '50%',
}

/**
 * What goes inside a bubble.
 *
 * Nodes rather than a string, so a window that draws emoji as pictures can
 * hand over text nodes and `<img>` elements. Nothing here ever touches
 * `innerHTML`, and this hook does not change that: whatever it returns is
 * appended, so a renderer that builds markup out of a message has to have
 * built the nodes itself.
 */
export type BubbleContents = (line: ChatLine) => Node[]

/**
 * A mark over somebody's head: not something they said, something they are
 * doing.
 *
 * Staw, twice: "we still dont see the voicechat bubblechat ontop of your
 * head when making noise." The Launcher asked for this in rounds 51 and 53
 * and was right to ask here rather than build it: this board already owns
 * the projection. It holds the object, it walks it to screen space inside
 * `update`, it measures how high somebody reaches rather than assuming a
 * bare head, and it knows to draw nothing when the camera is inside the
 * head it is drawing over. A second projector beside this one would read
 * the same camera a frame late and disagree with it about hats.
 *
 * Three rules, which are the ones the Launcher set out:
 *
 * - **A mark sits above the stack, not inside it.** It is placed over
 *   whatever bubbles are there, and it does not expire with them.
 * - **It never pushes a bubble down.** Marks are positioned off the stack's
 *   height and add nothing to it, so switching a microphone on cannot move
 *   somebody's words.
 * - **It stays until it is taken off.** `unmark` is the only thing that
 *   ends one, because the thing it stands for - a live microphone - ends
 *   when the device does and not on a timer.
 *
 * The glyph is drawn here rather than handed in, for the same reason the
 * bubble is: a microphone over a head is part of how a person looks in a
 * World, so it is one drawing in one place. A window that needs a kind this
 * build cannot draw asks `MARK_KINDS` first - the same shape as the
 * Launcher's own `emotes` ask, and for the same reason. An unknown kind is
 * ignored rather than drawn blank.
 */
export type MarkLook = {
  /** The glyph's side, in pixels. The bubble around it is drawn off this. */
  size: number
  background: string
  color: string
  /**
   * The level rising inside the glyph. Brand blue.
   *
   * Staw: "theres blue stuff going up and down inside of the icon as the
   * user does sound". So it is a fill clipped to the microphone itself
   * rather than a bar beside it - the drawing is the meter.
   */
  level: string
  radius: string
  /** Round the glyph, so the mark is a bubble and not a chip. */
  padding: string
  edge: string
  shadow: string
  /** The nub, same shape as a bubble's and smaller. `wide: 0` turns it off. */
  tail: { wide: number; deep: number; round: number }
}

/*
 * A mark is the chat bubble with a microphone in it, not a chip.
 *
 * Round 67 from the applications, quoting Staw: "it must also have the same
 * design as other bubbles (with an arrow, and a lil bigger) and it must be
 * the same voice icon used on there". It was a 26px rounded square with a
 * static glyph and no nub, which read as a status dot rather than as the
 * same piece of furniture a bubble is. Everything shared with `BUBBLE_LOOK`
 * is taken from it rather than restated, so the two cannot drift: the only
 * numbers here are the ones that are genuinely the mark's own - how big the
 * glyph is, what sits around it, and the nub at a narrow bubble's scale
 * rather than a wide one's.
 */
export const MARK_LOOK: MarkLook = {
  /*
   * A one-character bubble, which is what Staw asked for after seeing it
   * over a head: "the mic icon in the bubble is too big, and the bubble
   * itself it too big too, i want it to be as big as if there was one
   * character in it".
   *
   * So it is not a number picked to look right. The glyph is the chat
   * bubble's own line box - 1rem at 1.35 is 21.6px - and the
   * padding is that bubble's vertical padding on all four sides, which is
   * what makes the box square where a letter's would be a little wider. A
   * bubble with a letter in it and this one are the same height by
   * construction, so they stay the same height if the font ever changes.
   */
  size: 22,
  background: BUBBLE_LOOK.background,
  color: BUBBLE_LOOK.color,
  level: '#3A50FF',
  radius: BUBBLE_LOOK.radius,
  padding: '0.45rem',
  edge: BUBBLE_LOOK.edge,
  shadow: BUBBLE_LOOK.shadow,
  tail: { wide: 14, deep: 6, round: 1.9 },
}

/** The gap over the top bubble, which is the gap between two bubbles. */
const MARK_GAP = 6

/**
 * The drawing for each kind, as one of Staw's own icons.
 *
 * It was Font Awesome's solid microphone as a path, and it should never
 * have been: Staw draws the interface icons and this is one of them - "use
 * OUR MIC ICON". The same file the rest of the product uses, so the mark
 * over a head and the button in the HUD are one drawing.
 *
 * Drawn as a mask rather than as an `<img>`, which is how `Icon` does it on
 * the website too. A mask takes its colour from the element, so the same
 * file gives both the quiet microphone and the blue filling up inside it,
 * and nothing has to be redrawn in a second colour.
 *
 * Paths are resolved against the bundle's base, so a window serving the
 * site from a subpath finds them; a window that keeps its icons somewhere
 * else passes `pictures` to the constructor.
 */
export const MARK_PICTURES: Record<string, string> = {
  voice: '/icons/ui/microphone.png',
}

/**
 * The same kinds, switched off.
 *
 * Round 68, Staw: "when you mute yourself then the mic in your vc bubble
 * gets into a muted mic and less than one sec later disappears." A bubble
 * that simply vanishes says "they stopped talking", and muting is not that
 * - it is the one state a voice control must never be ambiguous about. So
 * the drawing swaps, it is held long enough to be read, and then it goes.
 *
 * A kind with no muted drawing keeps its own and still leaves, rather than
 * staying up because half the pair is missing.
 */
export const MARK_MUTED_PICTURES: Record<string, string> = {
  voice: '/icons/ui/mute-microphone.png',
}

/** How long the slashed microphone is held before the bubble goes. */
const MUTED_HELD = 700

/** The kinds this build can draw, so a caller can refuse rather than guess. */
export const MARK_KINDS = Object.keys(MARK_PICTURES)


/**
 * One mark, and the piece of it a level moves.
 *
 * The element alone was enough while a mark was a static glyph. A level
 * needs the rect inside it and the glyph's own box to scale against, and
 * finding both again by query every twentieth of a second is work for
 * nothing when they never change.
 */
type Mark = {
  element: HTMLElement
  /** The window over the blue drawing, or null for a kind without one. */
  level: HTMLElement | null
  /** The glyph's side in pixels, which is what a level is a share of. */
  tall: number
  /** Both masked layers, so muting can swap the drawing in one place. */
  layers: HTMLElement[]
  /** The timer that takes a muted mark away, so it is only started once. */
  going: ReturnType<typeof setTimeout> | null
}

type Bubble = {
  line: ChatLine
  element: HTMLElement
  until: number
}

export class BubbleBoard {
  private over = new Map<THREE.Object3D, Bubble[]>()
  private layer: HTMLElement
  private middle = new THREE.Vector3()
  private toward = new THREE.Vector3()

  private look: BubbleLook
  private contents: BubbleContents | null
  /*
   * How high each subject reaches, and when that was last worked out.
   *
   * Measured rather than assumed, and measured again on a timer rather
   * than once: a hat put on halfway through a session changes the answer,
   * and a value read once and kept is the mistake this project makes most.
   * Cheap at a couple of times a second for the handful of people in
   * earshot.
   */
  private tops = new Map<THREE.Object3D, { up: number; at: number }>() // `up` is height above the feet, not a world y: see `topOf`.
  private box = new THREE.Box3()

  /** What is marked over each person, by kind. Nothing here expires. */
  private marked = new Map<THREE.Object3D, Map<string, Mark>>()
  private markLook: MarkLook
  /** Where each kind's drawing lives, resolved. */
  private pictures: Record<string, string>
  private mutedPictures: Record<string, string>

  /**
   * The layer sits over the canvas and never takes a click: a bubble is
   * something you read, not something you press, and one landing over a
   * door you were about to open must not stop you opening it.
   */
  constructor(private canvas: HTMLCanvasElement, options: {
    look?: Partial<BubbleLook>
    contents?: BubbleContents
    mark?: Partial<MarkLook>
    /** Where this window keeps the mark drawings, if not beside the site. */
    pictures?: Record<string, string>
    /** And the switched-off ones. */
    mutedPictures?: Record<string, string>
  } = {}) {
    this.look = { ...BUBBLE_LOOK, ...options.look }
    this.markLook = { ...MARK_LOOK, ...options.mark }
    /*
     * Resolved once, against the bundle's base, so a site served from a
     * subpath finds the file. A window that keeps its icons elsewhere hands
     * over whole urls and nothing is prefixed onto them.
     */
    const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '')
    const whole = (given: Record<string, string>) => Object.fromEntries(Object.entries(given)
      .map(([kind, where]) => [kind, /^\w+:|^\/\//.test(where) ? where : base + where]))
    this.pictures = whole(options.pictures ?? MARK_PICTURES)
    this.mutedPictures = whole(options.mutedPictures ?? MARK_MUTED_PICTURES)
    this.contents = options.contents ?? null

    this.layer = document.createElement('div')
    this.layer.className = 'kob-bubbles'
    this.layer.setAttribute('aria-hidden', 'true')
    Object.assign(this.layer.style, {
      position: 'absolute', inset: '0', overflow: 'hidden',
      pointerEvents: 'none', zIndex: '5',
    })

    const holder = canvas.parentElement
    if (holder) {
      if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative'
      holder.appendChild(this.layer)
    }
  }

  /**
   * How far up the world somebody reaches, hat and all.
   *
   * Falls back to a bare head's height if the object has nothing to
   * measure - an empty peg, or a body whose meshes have not landed yet.
   */
  private topOf(who: THREE.Object3D, now: number): number {
    /*
     * The feet every frame, the height above them twice a second.
     *
     * What was cached before was the whole world height, feet included,
     * so for up to half a second after somebody jumped their bubble was
     * still over where they had been standing. The applications saw it
     * exactly: "on a jump they stay behind and then catch up", and drew
     * their own instead.
     *
     * How tall somebody is only changes when they put a hat on, so that
     * is the half worth caching. Where they are changes every frame and
     * is a single read, so it is not worth caching and never was.
     */
    const floor = who.getWorldPosition(new THREE.Vector3()).y
    const known = this.tops.get(who)
    if (known && now - known.at < RE_MEASURE) return floor + known.up

    this.box.setFromObject(who)
    const up = Number.isFinite(this.box.max.y) && this.box.max.y > floor
      ? this.box.max.y - floor
      : K6_HEIGHT
    this.tops.set(who, { up, at: now })
    return floor + up
  }

  /**
   * Change how bubbles look, after the thing has been built.
   *
   * The applications were handed this only in the constructor, which is
   * no use to a World that says what its chat should look like: by the
   * time the manifest is read the engine is already up. So they drew
   * their own bubbles instead. This is the way to hand one in.
   *
   * Partial, so a caller changes the two things it cares about and the
   * rest stays. Bubbles already on screen are restyled too: a setting
   * that only applies to the next thing somebody says reads as broken.
   */
  setLook(look: Partial<BubbleLook>) {
    this.look = { ...this.look, ...look }
    /*
     * Clamped where it is stored, not only where it is used. A getter
     * that hands back the 5 somebody passed while the bubble is drawn
     * at 0.9 is an API telling a small lie, and small lies here are how
     * an application ends up with its own copy of the clamp.
     */
    this.look.clear = Math.min(0.9, Math.max(0, this.look.clear))
    const solid = String(1 - Math.min(0.9, Math.max(0, this.look.clear)))
    for (const element of this.layer.querySelectorAll<HTMLElement>('.kob-bubble')) {
      Object.assign(element.style, {
        maxWidth: this.look.maxWidth,
        padding: this.look.padding,
        borderRadius: this.look.radius,
        background: this.look.background,
        border: this.look.edge,
        color: this.look.color,
        font: this.look.font,
        boxShadow: this.look.shadow,
      })
      // Only the ones that have finished fading in, or this undoes the fade.
      if (element.style.opacity !== '0') element.style.opacity = solid
    }
  }

  /** What bubbles look like now. */
  get looks(): BubbleLook { return { ...this.look } }

  /** Put one over somebody. `who` is whatever object follows their head. */
  add(who: THREE.Object3D, line: ChatLine) {
    const look = this.look
    const element = document.createElement('div')
    element.className = 'kob-bubble'
    // textContent, never innerHTML: a message is text, and a message that
    // could become markup is the whole of this class of bug. A renderer
    // handing over nodes is the same promise kept differently.
    if (this.contents) element.append(...this.contents(line))
    else element.textContent = line.text
    Object.assign(element.style, {
      position: 'absolute',
      // Measured from the layer's own corner, since the position lives in
      // the transform now.
      left: '0',
      top: '0',
      transform: 'translate(-50%, -100%)',
      maxWidth: look.maxWidth,
      padding: look.padding,
      borderRadius: look.radius,
      background: look.background,
      border: look.edge,
      color: look.color,
      font: look.font,
      textAlign: 'center',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
      boxShadow: look.shadow,
      /*
       * Opacity only. The transform is written every frame now, and a
       * transition on a property set every frame is sliding by
       * construction: each move would be animated over 180ms and the
       * bubble would always trail the head it belongs to.
       */
      transition: 'opacity 180ms ease',
      opacity: '0',
    })

    /*
     * The tail, as a drawn path rather than a border triangle.
     *
     * A border triangle's half-base and depth are the same number, so it
     * cannot be wide and shallow, and it cannot round its point. The
     * mark's nub is both. An `<svg>` under the bubble can be all three,
     * and it is its own element rather than a pseudo-element because
     * there is no stylesheet here to put one in.
     */
    if (look.tail.wide > 0) element.appendChild(this.nub(look.tail, look.background, look.tailAt))

    this.layer.appendChild(element)
    // Next frame, so the transition has something to move from.
    const solid = String(1 - Math.min(0.9, Math.max(0, look.clear)))
    requestAnimationFrame(() => { element.style.opacity = solid })

    const stack = this.over.get(who) ?? []
    stack.push({
      line,
      element,
      until: Date.now() + Math.min(Math.max(LEAST, line.text.length * PER_CHARACTER), MOST),
    })

    // The oldest goes when a fourth arrives, rather than growing a column
    // of text up the screen.
    while (stack.length > STACKED) this.drop(stack.shift()!)
    this.over.set(who, stack)
  }

  /**
   * The nub under a bubble, as a drawn path rather than a border triangle.
   *
   * A border triangle's half-base and depth are the same number, so it
   * cannot be wide and shallow, and it cannot round its point. The mark's
   * nub is both. An `<svg>` under the bubble can be all three, and it is
   * its own element rather than a pseudo-element because there is no
   * stylesheet here to put one in.
   *
   * One builder for both, because round 67 asked for the mark to carry the
   * same arrow a bubble does and two drawings of one shape is how the two
   * stop matching.
   */
  private nub(tail: { wide: number; deep: number; round: number }, background: string, at: string) {
    const { wide, deep, round } = tail
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', String(wide))
    svg.setAttribute('height', String(deep))
    svg.setAttribute('viewBox', `0 0 ${wide} ${deep}`)
    svg.dataset.tail = 'yes'
    Object.assign(svg.style, {
      position: 'absolute',
      left: at,
      top: '100%',
      // Up by a pixel, so the hairline along the bubble's bottom edge does
      // not show through where the two meet.
      marginTop: '-1px',
      transform: 'translateX(-50%)',
      display: 'block',
      filter: 'drop-shadow(0 1px 0 rgba(16, 16, 18, 0.10))',
    })

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('fill', background)
    path.setAttribute('d', [
      `M 0 0`,
      `L ${wide} 0`,
      `L ${wide / 2 + round} ${deep - round * 0.75}`,
      `Q ${wide / 2} ${deep} ${wide / 2 - round} ${deep - round * 0.75}`,
      'Z',
    ].join(' '))
    svg.appendChild(path)
    return svg
  }

  /**
   * Put a mark over somebody, and leave it there.
   *
   * `who` is the same object a bubble goes over. `kind` is one of
   * `MARK_KINDS`; anything else is ignored, because a chip with nothing in
   * it is worse than no chip. Marking the same kind twice does nothing, so
   * a caller may say it every frame if that is easier than tracking it.
   */
  mark(who: THREE.Object3D, kind: string, how?: { level?: number; muted?: boolean }) {
    const picture = this.pictures[kind]
    if (!picture) return

    const already = this.marked.get(who)
    const standing = already?.get(kind)
    if (standing) {
      // Said again rather than put on again. A caller may say it every
      // frame, and with a level it is expected to: this is the cheap path.
      if (how?.muted !== undefined) this.setMuted(who, kind, standing, how.muted)
      if (how?.level !== undefined && !standing.going) this.setLevel(standing, how.level)
      return
    }

    const look = this.markLook
    const element = document.createElement('div')
    element.className = `kob-mark kob-mark-${kind}`
    Object.assign(element.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      display: 'grid',
      placeItems: 'center',
      padding: look.padding,
      borderRadius: look.radius,
      background: look.background,
      border: look.edge,
      boxShadow: look.shadow,
      font: BUBBLE_LOOK.font,
      transform: 'translate(-50%, -100%)',
      transition: 'opacity 180ms ease',
      opacity: '0',
    })

    /*
     * The icon, and the level inside it.
     *
     * Two layers of the same file, each masked by it: the microphone drawn
     * quiet, and over it the same shape in brand blue with only the bottom
     * share of it showing. So a level is Staw's own drawing filling up
     * rather than a bar standing next to it, which is what he described -
     * "blue stuff going up and down inside of the icon".
     *
     * The blue layer's mask is pinned to the glyph's own box while the
     * layer itself is scaled, which is the whole trick: scaling a masked
     * element would squash the drawing instead of uncovering it. So the
     * mask sits on the child and the scale on the parent.
     */
    const side = Math.round(look.size)
    const glyph = document.createElement('div')
    Object.assign(glyph.style, {
      position: 'relative',
      width: `${side}px`,
      height: `${side}px`,
      overflow: 'hidden',
    })

    const masked = (colour: string) => {
      const layer = document.createElement('div')
      Object.assign(layer.style, {
        position: 'absolute',
        left: '0',
        top: '0',
        width: `${side}px`,
        height: `${side}px`,
        backgroundColor: colour,
        maskImage: `url(${picture})`,
        WebkitMaskImage: `url(${picture})`,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      })
      return layer
    }

    const quiet = masked(look.color)
    quiet.style.opacity = '0.35'
    glyph.appendChild(quiet)
    const loud = masked(look.level)

    /*
     * A window on the drawing rather than a drawing that stretches. The
     * window is what moves and the icon inside it stays the size it is, so
     * a half-full microphone is the bottom half of the microphone.
     */
    const level = document.createElement('div')
    Object.assign(level.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: `${side}px`,
      height: `${side}px`,
      overflow: 'hidden',
      transition: 'clip-path 100ms linear',
    })
    level.appendChild(loud)
    glyph.appendChild(level)
    element.appendChild(glyph)

    // The same arrow a bubble has. Round 67: "with an arrow".
    if (look.tail.wide > 0) element.appendChild(this.nub(look.tail, look.background, '50%'))

    this.layer.appendChild(element)
    requestAnimationFrame(() => { element.style.opacity = '1' })

    const made: Mark = { element, level, tall: side, layers: [quiet, loud], going: null }
    this.setLevel(made, how?.level ?? 0)
    if (how?.muted) this.setMuted(who, kind, made, true)

    const marks = already ?? new Map<string, Mark>()
    marks.set(kind, made)
    this.marked.set(who, marks)
  }

  /**
   * Switched off: the slashed drawing, held, and then gone.
   *
   * Round 68. The hold lives here rather than in the caller because the
   * fade does: a `setTimeout` on their side racing `fadeOut` on ours is
   * two clocks deciding one thing, and the bubble would blink or linger
   * depending on which won. They say `muted: true` once and this owns the
   * rest of it.
   *
   * Unmuting before the timer is up puts the microphone back and cancels
   * the leaving, which is somebody who tapped the wrong key.
   */
  private setMuted(who: THREE.Object3D, kind: string, mark: Mark, muted: boolean) {
    const picture = muted ? (this.mutedPictures[kind] ?? this.pictures[kind]) : this.pictures[kind]
    for (const layer of mark.layers) {
      layer.style.maskImage = `url(${picture})`
      layer.style.webkitMaskImage = `url(${picture})`
    }

    /*
     * Drawn solid while it is muted, not at the quarter the live
     * microphone sits at. That third is a backdrop for the blue rising
     * through it; with nothing rising there is no backdrop, only the
     * statement, and a statement at a third reads as a thing fading rather
     * than a thing being said.
     */
    const [quiet] = mark.layers
    if (quiet) quiet.style.opacity = muted ? '0.85' : '0.35'

    if (!muted) {
      if (mark.going) { clearTimeout(mark.going); mark.going = null }
      mark.element.style.opacity = '1'
      return
    }
    if (mark.going) return

    // Nothing is coming out of a muted microphone, so nothing rises in it.
    if (mark.level) mark.level.style.clipPath = 'inset(100% 0% 0% 0%)'
    mark.going = setTimeout(() => { this.unmark(who, kind) }, MUTED_HELD)
  }

  /**
   * How full the glyph is, from a level between 0 and 1.
   *
   * `sqrt(level)`, with a floor, and no multiplier. Round 67 asked for
   * stronger than the HUD's and this was `level ** 0.45 * 1.7`; with it
   * running, Staw's verdict was the other direction and the applications
   * did the arithmetic: a tenth of full was already past half the glyph
   * and a fifth was at the ceiling, so an ordinary speaking voice spent
   * all of its time pinned. A thing that does not move does not read as a
   * voice, which is the same fault a flat fill has at the other end.
   *
   * So it is the curve they use, which is the point - one drawing of this
   * and not two that disagree. The square root opens out the bottom of the
   * range because `voice.level` is RMS, an average, and speech sits around
   * a third of the way up. The gain is the part that had to go either way:
   * an exponent with a multiplier on top compresses the top of the range
   * into nothing, and the top of the range is what says somebody is
   * shouting.
   *
   * The floor stays. A microphone that is on and drawn completely empty
   * looks broken, and the mark is only up while somebody is making sound.
   */
  private setLevel(mark: Mark, level: number) {
    if (!mark.level) return
    const loud = Math.max(0, Math.min(1, level))
    const share = Math.max(0.12, Math.min(1, Math.sqrt(loud)))
    mark.level.style.clipPath = `inset(${((1 - share) * 100).toFixed(1)}% 0% 0% 0%)`
  }

  /** Take one off. The only thing that ends a mark. */
  unmark(who: THREE.Object3D, kind: string) {
    const marks = this.marked.get(who)
    const mark = marks?.get(kind)
    if (!marks || !mark) return
    if (mark.going) { clearTimeout(mark.going); mark.going = null }
    this.fadeOut(mark.element)
    marks.delete(kind)
    if (!marks.size) this.marked.delete(who)
  }

  /** Which marks are on somebody right now. */
  marksOn(who: THREE.Object3D): string[] {
    return [...(this.marked.get(who)?.keys() ?? [])]
  }

  /**
   * Position every bubble, once a frame.
   *
   * `hide` is how first person works: your own bubbles are not drawn over
   * your own eyes. Somebody else's still are.
   */
  update(camera: THREE.Camera, hide?: THREE.Object3D) {
    const now = Date.now()
    const width = this.canvas.clientWidth
    const height = this.canvas.clientHeight
    camera.getWorldPosition(this.toward)

    /*
     * Both maps, because a mark does not come with a bubble. Somebody with
     * a live microphone and nothing said is not in `over` at all, and a
     * loop over bubbles alone is how a mark would be placed once and then
     * left behind by the head it belongs to.
     */
    const subjects = new Set<THREE.Object3D>([...this.over.keys(), ...this.marked.keys()])

    for (const who of subjects) {
      const stack = this.over.get(who) ?? []
      for (const bubble of [...stack]) {
        if (now > bubble.until) {
          this.drop(bubble)
          stack.splice(stack.indexOf(bubble), 1)
        }
      }
      if (!stack.length) {
        this.over.delete(who)
        // A mark holds the measurement open: it is still being drawn over
        // this head whether or not anything was said.
        if (!this.marked.has(who)) {
          this.tops.delete(who)
          continue
        }
      }

      who.getWorldPosition(this.middle)
      const away = this.middle.distanceTo(this.toward)
      // Above whatever is on top of them, not above where a bare head
      // would have been.
      this.middle.y = this.topOf(who, now) + ABOVE

      const at = this.middle.clone().project(camera)
      // Behind the camera, too far to matter, or hidden because it is you.
      const shown = at.z < 1 && away < HEARD_WITHIN && who !== hide

      // Smaller the further off, and thinner over the last stretch.
      const near = Math.max(SMALLEST, Math.min(1, PLAIN_WITHIN / Math.max(away, 0.001)))
      const heard = away > FADES_FROM
        ? Math.max(0, 1 - (away - FADES_FROM) / (HEARD_WITHIN - FADES_FROM))
        : 1

      let lift = 0
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        const bubble = stack[i]
        const style = bubble.element.style
        if (!shown) { style.opacity = '0'; continue }

        // Older ones sit higher, smaller and fainter, so the newest reads
        // first without anything jumping when one goes.
        const age = stack.length - 1 - i
        // The two multiply, so an old bubble on somebody far away is
        // smaller than a new one on somebody standing next to you - which
        // it was not, and nobody had noticed yet.
        const size = (1 - age * 0.12) * near
        const fading = Math.max(0, Math.min(1, (bubble.until - now) / 600))

        /*
         * Everything in the transform, nothing in `left` and `top`.
         *
         * Those two make the browser lay out and paint every bubble every
         * frame, on the main thread, beside a canvas the GPU is
         * compositing - which is the usual reason a DOM overlay swims
         * against the scene it is meant to be stuck to. The same numbers
         * in a `translate3d` cost no layout at all.
         */
        const x = (at.x * 0.5 + 0.5) * width
        const y = (-at.y * 0.5 + 0.5) * height - lift
        style.transform =
          `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
          + ` translate(-50%, -100%) scale(${size.toFixed(3)})`
        style.opacity = `${(fading * heard * (1 - age * 0.25)).toFixed(3)}`

        /*
         * Only the newest keeps its tail. Three arrows pointing at one
         * head point at nothing, and a stack reads as a stack when the
         * ones above are plain.
         */
        const tail = bubble.element.querySelector('[data-tail]') as SVGElement | null
        if (tail) tail.style.display = age === 0 ? 'block' : 'none'

        lift += bubble.element.offsetHeight * size + 6
      }

      /*
       * The marks, over the top of all of it.
       *
       * `lift` is read rather than added to, which is the rule: a mark is
       * placed above whatever height the stack reached and contributes
       * nothing to it, so switching a microphone on never moves anybody's
       * words. Several sit in a row rather than a column, because a column
       * of chips over a head is a tower and there are only ever a couple.
       */
      const marks = this.marked.get(who)
      if (marks?.size) {
        const x = (at.x * 0.5 + 0.5) * width
        const y = (-at.y * 0.5 + 0.5) * height - lift - (lift > 0 ? MARK_GAP : 0)
        /*
         * Measured rather than assumed, now that a mark is a bubble with
         * padding and a nub: `markLook.size` is the glyph inside it and not
         * the width of the thing being placed. Two marks laid out off that
         * number would overlap by their padding.
         */
        const gap = 4
        const row = [...marks.values()]
        const widths = row.map((mark) => mark.element.offsetWidth || this.markLook.size)
        const total = widths.reduce((sum, one) => sum + one, 0) + gap * (row.length - 1)
        let across = -total / 2
        row.forEach((mark, i) => {
          const style = mark.element.style
          const centre = (across + widths[i] / 2) * near
          across += widths[i] + gap
          if (!shown) { style.opacity = '0'; return }
          style.transform =
            `translate3d(${(x + centre).toFixed(1)}px, ${y.toFixed(1)}px, 0)`
            + ` translate(-50%, -100%) scale(${near.toFixed(3)})`
          style.opacity = heard.toFixed(3)
        })
      }
    }
  }

  /** Everything over one person, gone. They left, or the World closed. */
  forget(who: THREE.Object3D) {
    for (const bubble of this.over.get(who) ?? []) this.drop(bubble)
    this.over.delete(who)
    this.tops.delete(who)
    // Marks too. A mark never expires, so leaving somebody out of this is
    // a microphone drawn for ever over a head that has gone.
    for (const mark of this.marked.get(who)?.values() ?? []) {
      if (mark.going) clearTimeout(mark.going)
      this.fadeOut(mark.element)
    }
    this.marked.delete(who)
  }

  clear() {
    for (const stack of this.over.values()) for (const bubble of stack) this.drop(bubble)
    this.over.clear()
    this.tops.clear()
    for (const marks of this.marked.values()) {
      for (const mark of marks.values()) {
        // A timer that outlives the World would take a mark off somebody
        // who is not there, which is the sound service's bug in another
        // coat: a thing started before the clear, landing after it.
        if (mark.going) clearTimeout(mark.going)
        this.fadeOut(mark.element)
      }
    }
    this.marked.clear()
  }

  private drop(bubble: Bubble) {
    this.fadeOut(bubble.element)
  }

  private fadeOut(element: HTMLElement) {
    element.style.opacity = '0'
    // Let it fade rather than blink out. Removing the node is what matters;
    // when that happens is not.
    setTimeout(() => element.remove(), 200)
  }

  dispose() {
    this.clear()
    this.layer.remove()
  }
}
