import * as THREE from 'three'
import { resolveEmote, EMOTE_SECONDS } from './k6emotes'
import { clipsHere } from './k6clips'
import { Controller } from './controller'
import { Keyboard, stillIntent, type Intent } from './input'
import { type K6Look } from './k6'
import { makeAvatar, type Avatar } from './avatar'

/**
 * How far a K6's hips are above its feet, in stons.
 *
 * The leg box is 3.7 stons tall in `clothes.ts`, and the hip joint sits
 * at the top of it. Used to drop somebody onto a seat by a leg's length
 * so that their hips land on the surface rather than their soles.
 */
const LEG_HEIGHT = 3.7
import {
  applyDecals, applyMeshes, buildWorld, readManifest, ZOOM_FAR, ZOOM_NEAR,
  type BuiltWorld, type WorldManifest,
} from './experience'
import { setTextureQuality } from './textures'
import { buildSky, type ResolveAsset, type Skybox } from './sky'
import { K6_HEIGHT, K6_RADIUS } from './units'
import { SoundService } from './sound'
import { Prompts } from './prompts'
import { ChatService, LocalEcho, muted, type ChatTransport, type ScreenSay, type ChatMark } from './chat'
import { ChatWindow } from './chatui'
import { BubbleBoard, type BubbleLook, type BubbleContents, type MarkLook } from './bubbles'
import type { EquipSlot } from './k6rig'
import { Someone, type Person } from './people'

/**
 * The Kobblon Engine, the first useful slice of it.
 *
 * One runtime, used by whoever needs to run an experience: the Launcher to
 * play one and Creator to test one. Two runtimes would mean two sets of
 * behaviour and a creator who cannot trust their own test button, so there is
 * only ever this one.
 *
 * It does, today: load an experience, load and spawn K6, move, jump, collide,
 * animate, follow with a camera. It does not do: networking, scripting,
 * sound, shadows past one light. Those go in when they are the next thing
 * needed, not before.
 */

export type EngineOptions = {
  canvas: HTMLCanvasElement
  /** Where k6.glb is served from. */
  avatarUrl?: string
  /** Off for a test or a thumbnail, on for a player. */
  listen?: boolean
  look?: K6Look
  /**
   * Which bundle fills each limb of the PLAYER's own body.
   *
   * Round 125: `someoneElse` took these and this did not, so somebody
   * in Kobella was Kobella to everybody but themselves. The
   * applications were building the body by hand and pushing it into
   * `engine.avatar` before `open` looked, which is a race they should
   * not have been asked to win.
   */
  bundles?: Partial<Record<EquipSlot, string>> | null
  /**
   * Roll the top end off, or leave the colours exactly as lit.
   *
   * Round 125: with the neutral curve, cyan and white in Hazard Havoc
   * go grey, so the applications were setting `NoToneMapping` on the
   * renderer by hand. They are right that an option is cleaner, and
   * right about the look: Staw chose this light without tone mapping.
   *
   * Default stays `'neutral'`, because that is what every World on the
   * website has been looking at and changing it silently would be the
   * appearance change the handoff rules exist for. Pass `'none'` for
   * the colours as lit.
   */
  toneMapping?: 'neutral' | 'none'
  /**
   * How the bubbles over people's heads look, and what goes inside them.
   *
   * Passed straight to `BubbleBoard`. It exists because the hook did and
   * could not be reached: the Engine builds the board itself, so an
   * application drawing its emoji as pictures had its chat window reading
   * one way and the bubble over the speaker's head reading another, in
   * the same frame. An exported option nothing can reach is not an
   * option.
   */
  bubbles?: {
    look?: Partial<BubbleLook>
    contents?: BubbleContents
    /** How a mark over a head looks; see `BubbleBoard.mark`. */
    mark?: Partial<MarkLook>
  }
  /**
   * Turns a Catalog id into something the runtime can load.
   *
   * The engine never resolves an id itself and a manifest never carries an
   * address: whoever is running the World decides what an id means, checks
   * it, and hands back a URL. Creator can answer with a local file for
   * something not published yet.
   */
  resolveAsset?: ResolveAsset
  /**
   * Talking, in this World.
   *
   * `false` leaves chat out entirely, which is what a thumbnail or a test
   * wants. A transport is how a message reaches anybody else; without one
   * it is a local echo, and the window says so rather than implying a room
   * full of people who are not there.
   */
  chat?: false | {
    name?: string
    transport?: ChatTransport
    window?: boolean
    /**
     * Who decides what may be said. The website passes `screenSay`; a World
     * with nothing behind it screens nothing, which the service admits to
     * rather than hiding.
     */
    screen?: ScreenSay
    /**
     * The marks beside the speaker's own name, for the stand-in transport.
     * A value if the caller knows, a function if it has to ask - resolved
     * once. A real transport carries its own and ignores this.
     */
    marks?: ChatMark[] | (() => Promise<ChatMark[]>)
  }
}

/** Things the engine says happened, for a client to act on. */
export type EngineEvents = {
  /** The body left the World and was put back at its spawn. */
  died: { reason: 'void' }
  /** A World finished loading and is being run. */
  opened: { world: WorldManifest }
  /**
   * The camera changed what kind of camera it is.
   *
   * Said when `firstPerson` or `shiftlocked` turns over and at no other
   * time, so a window drawing something that depends on them - the dot
   * in the middle, a Settings row - can stop asking four times a second
   * and be right in the frame it happens instead of up to a quarter of a
   * second late each way. Neither is a thing the engine is told: first
   * person is the zoom arriving at the head, shiftlock is Shift. So this
   * is read at the end of a frame and said when it differs, rather than
   * raised at the handful of places that can cause it - one of which is
   * a wheel notch easing in over several frames.
   */
  camera: { firstPerson: boolean; shiftlock: boolean }
}

/*
 * How quickly the camera catches up with where it has been asked to be, and
 * how quickly it comes back out from behind something that was in the way.
 *
 * Both are the exponent of a decay, so they are "per second" rather than
 * "per frame": at 14, a zoom is three quarters done in a fifth of a second
 * and over before anybody would call it slow. Coming back out from a wall
 * is deliberately half that, because the camera that pops back the instant
 * a corner clears is worse than the one that takes a moment.
 */
const ZOOM_EASE = 20
const WALL_EASE = 7

/*
 * How a wheel notch feels, measured by the apps against the Launcher
 * rather than guessed at here.
 *
 * Staw: "its not fast enough, especially when youre about to pass into
 * first person view", and the smoothness had to stay. So the notch got
 * bigger and the easing got quicker, which are different things: the
 * step is how far one notch asks for, the easing is how fast the camera
 * answers. Raising only the step makes it lurch; raising only the
 * easing makes it snappy and still slow to cross the distance.
 *
 * ZOOM_EASE went 14 to 20 with those.
 *
 * The close range is the part he actually felt. A notch worth a third
 * of the distance still takes forever over the last few stons, because
 * a third of very little is very little, so inside ZOOM_SNAP the next
 * notch in goes the whole way and the first notch out lands at
 * ZOOM_BACK.
 *
 * That is 6 notches from 55 stons to first person: 55, 36.3, 23.96,
 * 15.81, 10.44, 6.89, in.
 *
 * It was 7 until Round 128. The snap asked whether the camera was
 * ALREADY inside ZOOM_SNAP, so the notch from 6.89 landed at 3.39 and
 * a second was needed to finish. Asking where the step would land
 * instead closes it in one, which is the count they measured against
 * their own version.
 */
const ZOOM_NOTCH = 0.34
const ZOOM_LEAST = 3.5
const ZOOM_SNAP = 4
const ZOOM_BACK = 6.5

/*
 * Shiftlock puts the camera over the right shoulder rather than straight
 * behind the head, which is the whole point of it: the body stops standing
 * in front of the thing it is aiming at. Roblox uses about 1.75 studs and
 * this World is drawn at twice that scale - a K6 is 10 stons where a Roblox
 * character is about five - so 3.5 is the same offset, not a guess.
 */
const SHOULDER = 3.5

/*
 * And it slides, it does not jump. Shift is pressed and released often
 * enough that snapping the camera sideways reads as the picture breaking;
 * eased, it reads as leaning. Faster than the wall ease because this one is
 * the player's own doing and a delay on your own input feels like lag.
 */
const SHOULDER_EASE = 11

export class Engine {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  /** What `setQuality` was last told, 0.25 to 1. Full until asked. */
  private quality = 1
  /** How far this World said you can see, before quality pulls it in. */
  private fogAsked = 0
  readonly controller = new Controller()

  /**
   * What you can walk up to and press.
   *
   * Public, because the applications draw it: this decides which prompt
   * is on offer and when it fires, and the HUD that shows it is theirs.
   */
  readonly prompts = new Prompts()

  /*
   * The sun, and where the World asked it to be.
   *
   * Held because its shadow camera has to follow the player. It is one
   * orthographic box a few tens of stons across, so parked at the origin
   * it means shadows stop existing once somebody walks away from the
   * middle of the World, which is most of the time in a big one. The
   * light keeps its direction and only the box travels.
   */
  private sun: THREE.DirectionalLight | null = null
  private readonly sunFrom = new THREE.Vector3(40, 80, 30)

  private renderer: THREE.WebGLRenderer
  private clock = new THREE.Clock()
  private keyboard: Keyboard | null = null
  private frame = 0
  private running = false

  private avatar: Avatar | null = null

  /*
   * The player's own bundles: what has been asked for, and what the
   * body on screen was actually built from.
   *
   * Two values rather than one, for the trap this project keeps
   * falling into. `wears` can be called while a body is still being
   * built, and a single field would be read after the await and look
   * satisfied. The pair makes "is the body on screen the body that was
   * asked for" a question that can be answered at the moment of use.
   */
  private wantedBundles: Partial<Record<EquipSlot, string>> | null = null
  private builtBundles = ''
  private avatarToken = 0

  /**
   * The seat somebody is on, or nothing.
   *
   * The node rather than the part, because the seat is a thing in the
   * scene that can be moved by physics or by a script: a seat bolted to
   * a car has to take its passenger with it. So where the player is gets
   * asked of the node every frame rather than worked out once when they
   * sat down, which is this project's oldest trap and would present as
   * somebody left sitting in mid-air where the car used to be.
   */
  private seat: THREE.Object3D | null = null

  /** Dropped when `clear` runs, so a stale watcher cannot sit anybody down. */
  private unwatchSeats: (() => void) | null = null

  /**
   * Listen for a seat's own prompt firing.
   *
   * One watcher for the life of the engine rather than one per World,
   * because `Prompts.clear` empties the list every time a World opens
   * and a watcher added per World would be dropped on the second one.
   */
  private watchSeats() {
    if (this.unwatchSeats) return
    this.unwatchSeats = this.prompts.onTriggered((prompt) => {
      if (prompt.madeHere !== 'seat') return
      /*
       * The prompt hangs on an empty inside the seat's mesh, and what
       * gets stored is the mesh. Both ways of sitting down then hold
       * the same node, so the one place that reads the seat's size
       * finds it. They did not, and the sitter ended up a ston low.
       */
      const on = this.prompts.nodeOf(prompt)
      if (on?.parent) this.seat = on.parent
    })
  }
  /**
   * The player's body, for anything that has to put something on it.
   *
   * Readable rather than private because dressing somebody is work the
   * engine does not do yet, and an application that cannot reach the body
   * cannot do it either. Null before a World is open.
   */
  get body(): Avatar | null {
    return this.avatar
  }

  /**
   * A body in this World that belongs to somebody else.
   *
   * The engine's whole part in multiplayer. It draws, dresses and animates
   * other people; it does not know how they got here. The Launcher calls
   * this when the wire says somebody joined, calls `placeAt` and `moving`
   * on what comes back, and calls `leave()` when they go.
   *
   * Asking twice for the same account returns the same handle rather than a
   * second body, because the same account arriving twice is a real case -
   * a reconnect, or a welcome overlapping a joined - and two bodies for one
   * person is the symptom that is hardest to read afterwards.
   *
   * Their body is built from the same cached `k6.glb` the player's own is,
   * so the thirtieth person in a room is no download at all. It takes a few
   * frames to arrive; `object` is there at once so a name can go over them
   * before it does.
   */
  /**
   * Put the player in a body, now or in the middle of a World.
   *
   * Round 125 asked for this beside `someoneElse`'s. Telling it the
   * body it already wears does nothing, so a frame loop may call it.
   */
  async wears(bundles: Partial<Record<EquipSlot, string>> | null) {
    const key = JSON.stringify(bundles ?? {})
    if (key === JSON.stringify(this.wantedBundles ?? {})) return
    this.wantedBundles = bundles
    /* Nothing built yet: `open` will use it when it builds. */
    if (!this.avatar) return
    if (key === this.builtBundles) return

    const mine = ++this.avatarToken
    const opening = this.opening
    const made = await makeAvatar(this.options.avatarUrl ?? '/k6/k6.glb', { bundles })

    /*
     * Asked at the moment of use, not captured before the await: a
     * second `wears` while this one was loading, or another World
     * opening, both mean this body is not wanted.
     */
    if (mine !== this.avatarToken || this.opening !== opening) {
      made.dispose()
      return
    }

    const old = this.avatar
    if (old) {
      made.object.position.copy(old.object.position)
      made.object.quaternion.copy(old.object.quaternion)
      this.scene.remove(old.object)
      old.dispose()
    }
    this.avatar = made
    this.builtBundles = key
    if (this.options.look) made.paint(this.options.look)
    this.scene.add(made.object)

    /* Asked again while this one was landing. */
    if (this.builtBundles !== JSON.stringify(this.wantedBundles ?? {})) {
      void this.wears(this.wantedBundles)
    }
  }

  /** Which bundles the body on screen is actually built from. */
  get wearing(): Partial<Record<EquipSlot, string>> | null {
    return this.builtBundles ? JSON.parse(this.builtBundles) : null
  }

  someoneElse(id: string, bundles: Partial<Record<EquipSlot, string>> | null = null): Person {
    const already = this.others.get(id)
    if (already && !already.gone) {
      /* Told again with a body this time, which is the usual order: the
         wire names somebody before it knows what they look like. */
      if (bundles) already.wears(bundles)
      return already
    }

    /*
     * The same `stillWanted` shape every other asynchronous thing in this
     * engine carries, and for the same reason: a body whose mesh lands
     * after another World has opened belongs to nowhere, and adding it to
     * the scene anyway is the sound bug with a mesh instead of a noise.
     */
    const opening = this.opening
    const made = new Someone(
      id, this.scene, this.options.avatarUrl ?? '/k6/k6.glb',
      () => this.opening === opening && this.others.get(id) === made,
    )
    if (bundles) made.wears(bundles)
    this.others.set(id, made)
    return made
  }

  /** Whoever else the engine is drawing right now. */
  get people(): readonly Person[] {
    return [...this.others.values()]
  }

  /** Everybody else goes. The player stays, and so does the World. */
  clearPeople() {
    for (const one of this.others.values()) {
      this.bubbles?.forget(one.object)
      one.leave()
    }
    this.others.clear()
  }

  /**
   * Everybody else in this World, by account.
   *
   * Keyed by account id and not by the wire's slot, because a slot means
   * something only inside one room and only until that person leaves, and
   * slots are reused. Anything that outlives a visit uses the id.
   */
  private others = new Map<string, Someone>()

  private world: BuiltWorld | null = null
  private sky: Skybox | null = null
  /** Everything this World makes a noise with. */
  readonly sound = new SoundService()
  /**
   * Talking. Null when chat was turned off, which a thumbnail does.
   *
   * The service is the whole of chat except carrying a message between two
   * people; that is a transport, and until Kobblon has a server it is a
   * local echo that says what it is.
   */
  readonly chat: ChatService | null = null
  private chatWindow: ChatWindow | null = null
  private bubbles: BubbleBoard | null = null

  /**
   * Change how chat bubbles look while the World is running.
   *
   * The applications draw their own today because the only way in was
   * the constructor, which is too early: a World says what its chat
   * should look like in its manifest, and by the time that is read the
   * engine is already up. Answers false when there is no board yet, so
   * a caller can tell the difference between "set" and "went nowhere".
   */
  setBubbles(look: Partial<BubbleLook>) {
    if (!this.bubbles) return false
    this.bubbles.setLook(look)
    return true
  }

  /** What bubbles look like now, or nothing if there is no board. */
  get bubbleLook() { return this.bubbles?.looks ?? null }
  private listeners = new Map<keyof EngineEvents, Set<(data: never) => void>>()
  /** What the last frame's camera was, for deciding whether to say so. */
  private cameraWas = { firstPerson: false, shiftlock: false }

  /**
   * Where the camera sits behind the avatar, dragged by the player.
   *
   * `distance` is where it has been asked to be. The camera does not go
   * there at once: `shown` chases it, and `held` is where it actually ends
   * up once whatever is in the way has had its say. Three numbers rather
   * than one is the whole of the smoothing, and it is why a wheel notch
   * reads as the camera moving rather than as the World jumping.
   */
  private orbit = { yaw: 0, pitch: 0.22, distance: ZOOM_FAR }
  /** How far over the shoulder the camera has slid, eased towards SHOULDER. */
  private shoulder = 0
  private shown = ZOOM_FAR
  private held = ZOOM_FAR
  /** How far back this World lets the camera go. */
  private zoomMost = ZOOM_FAR
  /** Whether this World permits shiftlock at all. A manifest may forbid it. */
  private shiftlockAllowed = true
  /** Whether this World permits emotes at all. A manifest may forbid them. */
  private emotesAllowed = true
  /** Whether the player has it switched on in their own settings. */
  private shiftlockWanted = true
  /** Whether it is engaged right now, which Shift toggles. */
  private shiftlockOn = false
  /**
   * Whether the pointer is wanted but has not been granted yet.
   *
   * It is the gap between asking and being allowed, and it has to be held
   * somewhere: the browser refuses the ask from a wheel, and the thing that
   * can grant it happens later and somewhere else.
   */
  private wantLock = false
  private onWheel: ((event: WheelEvent) => void) | null = null
  private onKey: ((event: KeyboardEvent) => void) | null = null
  /** How many Worlds have been opened, so a late arrival knows it is late. */
  private opening = 0
  private onClick: (() => void) | null = null
  /** Used every frame to ask what is between somebody and their camera. */
  private look = new THREE.Raycaster()

  constructor(private options: EngineOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas: options.canvas, antialias: true })

    /*
     * Off outside development, because it is not free.
     *
     * Three.js leaves this on by default and nobody here had turned it
     * off, so every new material asked the graphics card whether its
     * shader compiled and waited for the answer. The apps measured the
     * wait at up to 450 ms, in the middle of a round, whenever a World
     * first drew a surface it had not drawn yet.
     *
     * It is a synchronous round trip by design: that is what makes it
     * useful while writing a shader and what makes it a stall while
     * somebody is playing.
     */
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    /*
     * Tone mapping, which this renderer simply did not have.
     *
     * Without it every colour over full brightness clips flat to white,
     * so a lit wall and a very lit wall are the same white wall and a
     * neon part is a white blob. Neutral rather than ACES on purpose:
     * ACES is a film look and drags the saturation out of everything,
     * which is the wrong answer for a bright toy World. Neutral keeps
     * the hue and the punch and only rolls off the top end.
     *
     * This changes how every existing World looks. Nothing breaks, and
     * that is exactly why it has to be said out loud.
     */
    const curve = this.options.toneMapping ?? 'neutral'
    this.renderer.toneMapping = curve === 'none'
      ? THREE.NoToneMapping
      : THREE.NeutralToneMapping
    /*
     * 1.15 was measured against no tone mapping at all and came out 12%
     * darker across the frame, which is not an upgrade. 1.6 lands within
     * 1% of where the picture was, so nothing anybody built gets dimmer
     * and the only change is that the top end rolls off instead of
     * clipping. Measured, not guessed.
     */
    /* With no curve there is nothing to expose for: 1.6 on a straight
       pass is simply everything 60% brighter. */
    this.renderer.toneMappingExposure = curve === 'none' ? 1 : 1.6
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio ?? 1, 2))
    /*
     * What this card can actually do, rather than the four that was
     * written in. Told to the textures rather than read by them: they
     * are drawn before there is a renderer to ask.
     */
    setTextureQuality(this.renderer.capabilities.getMaxAnisotropy())

    this.camera = new THREE.PerspectiveCamera(58, 1, 0.5, 4000)
    this.scene.add(this.camera)

    /*
     * Chat is set up before the keyboard, because the keyboard has to be
     * able to ask whether somebody is typing before it decides that W means
     * walk.
     */
    if (options.chat !== false) {
      const asked = options.chat ?? {}
      this.chat = new ChatService(
        asked.transport ?? new LocalEcho(asked.name ?? 'You', asked.marks),
        { screen: asked.screen },
      )
      this.bubbles = new BubbleBoard(options.canvas, options.bubbles)
      this.chat.on('line', (line) => {
        // Only somebody's own words go over a head. A system line is the
        // client talking to you, and nobody said it out loud.
        if (line.kind === 'system' || !this.avatar) return
        this.bubbles?.add(this.avatar.object, line)
      })
      if (asked.window !== false && options.listen !== false) {
        this.chatWindow = new ChatWindow(this.chat, options.canvas)
      }
    }

    if (options.listen !== false) {
      this.keyboard = new Keyboard(options.canvas)
      /*
       * A release gives the pointer back - unless first person or
       * shiftlock is holding one of its own. Two owners and one of them
       * clearing the other's lock is round 270 again.
       *
       * This asks the two states directly rather than reading `wantLock`,
       * which it did until round 287. `wantLock` answers "is there an ask
       * outstanding", and `takeThePointer` clears it the moment the ask is
       * granted - so a holder that already has the pointer answered this
       * question with no. Shift pressed during a right drag set shiftlock,
       * found the pointer already held, cleared `wantLock`, and the
       * release then handed back a pointer shiftlock was holding: still
       * shiftlocked, no lock, mouse turning nothing.
       *
       * One field cannot answer two questions. The keeper asks the one it
       * actually means.
       */
      this.keyboard.setPointerKeeper(() => this.firstPerson || this.shiftlockOn)

      /*
       * The keyboard is told about typing by the service, so a window only
       * has to do the one documented thing. Asked for now as well as
       * subscribed to, because the service can already be open by the time
       * a keyboard exists - reading it once and only listening afterwards
       * is this project's oldest mistake.
       */
      this.keyboard.setTyping(this.chat?.typing ?? false)
      this.chat?.on('typing', ({ typing }) => this.keyboard?.setTyping(typing))
      this.onWheel = (event) => {
        event.preventDefault()
        /*
         * Wheel away from you (deltaY negative) pulls the camera in, wheel
         * towards you pushes it out. It was flipped, and the flip had a
         * comment defending it, which is how it survived three rounds of
         * Staw saying the scrolling was inverted.
         *
         * The step grows with the distance: a notch that moves the camera
         * two stons is a crawl at thirty stons out and a lurch at three,
         * and classic Roblox's wheel feels the way it does because it
         * takes a fraction of where you already are rather than a fixed
         * amount.
         */
        /*
         * A trackpad sends many small deltas where a wheel sends one
         * notch of about 100. Treating each as a whole notch makes a
         * two-finger nudge fly across the whole range, so anything
         * smaller than a notch moves its own fraction of one.
         */
        this.notch(event.deltaY > 0, Math.min(1, Math.abs(event.deltaY) / 100))
      }
      options.canvas.addEventListener('wheel', this.onWheel, { passive: false })

      /*
       * I and O zoom, the way they always have. Somebody on a trackpad,
       * or on a laptop whose wheel does something clever, still gets to
       * choose where the camera sits.
       */
      this.onKey = (event: KeyboardEvent) => {
        // A keypress is a gesture the browser will grant the pointer on,
        // and somebody in first person is pressing one every few hundred
        // milliseconds. Before the typing guard, because the lock is wanted
        // whether or not this particular key is a camera key - but not
        // while they are typing, because taking the pointer mid-sentence is
        // its own insult.
        if (!this.chat?.typing) this.takeThePointer()
        // Not while somebody is typing: "io" in a sentence is two letters,
        // not a camera.
        if (this.chat?.typing) return
        if (event.code === 'KeyI') this.zoom(-Math.max(1.5, this.orbit.distance * 0.22))
        else if (event.code === 'KeyO') this.zoom(Math.max(1.5, this.orbit.distance * 0.22))
      }
      window.addEventListener('keydown', this.onKey)

      /*
       * A browser only hands over the pointer on the back of something
       * somebody did, so first person asks for it on a click rather than
       * the moment the camera gets close enough.
       */
      this.onClick = () => {
        if (this.firstPerson) this.wantLock = true
        this.takeThePointer()
      }
      options.canvas.addEventListener('click', this.onClick)
    }
    this.resize()
  }

  /**
   * Ask for the pointer, if it is wanted and not already held.
   *
   * Called from the gestures a browser accepts, which is why it exists
   * rather than the ask being written at each of them.
   */
  private takeThePointer() {
    if (!this.wantLock) return
    // Already held: the ask is answered, so there is nothing outstanding.
    if (this.keyboard?.pointerLocked) { this.wantLock = false; return }
    this.keyboard?.setPointerLock(true)
  }

  /**
   * Whether the pointer is actually held.
   *
   * For an application drawing an aiming dot. Drawn from `firstPerson` it
   * says "the camera is in the head"; drawn from this it says "and the
   * mouse is aiming", which is the only one of the two worth a dot. In a
   * World with other people in it the difference is whether you are
   * looking at somebody or have lost them.
   */
  get pointerLocked() {
    return this.keyboard?.pointerLocked ?? false
  }

  resize() {
    const canvas = this.options.canvas
    const width = canvas.clientWidth || canvas.width
    const height = canvas.clientHeight || canvas.height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / Math.max(height, 1)
    this.camera.updateProjectionMatrix()
    /*
     * And draw, now, rather than leaving an empty canvas until the next
     * frame.
     *
     * The applications: "`resize()` empties the canvas until the next
     * frame, so a pane being dragged flickers." Setting the size clears
     * the drawing buffer, so anybody resizing faster than the frame rate
     * - which is what dragging a pane is - sees the World blink. The
     * Workspace was drawing again itself through `engine['renderer']`,
     * which is reaching past the front door for something resize should
     * have done.
     */
    this.renderer.render(this.scene, this.camera)
  }

  /** Somebody who wants to know when something happens. */
  on<K extends keyof EngineEvents>(event: K, listener: (data: EngineEvents[K]) => void) {
    const set = this.listeners.get(event) ?? new Set()
    set.add(listener as (data: never) => void)
    this.listeners.set(event, set)
    return () => set.delete(listener as (data: never) => void)
  }

  private say<K extends keyof EngineEvents>(event: K, data: EngineEvents[K]) {
    for (const listener of this.listeners.get(event) ?? []) {
      (listener as (d: EngineEvents[K]) => void)(data)
    }
  }

  /** Puts a World in the scene, replacing whatever was there. */
  async open(raw: unknown) {
    const manifest = readManifest(raw)

    /*
     * Which opening this is.
     *
     * A World's pictures, models, sounds and sky are all fetched after it is
     * standing, which is what lets it stand at all. That means every one of
     * them can come back after somebody has already left for another World,
     * and write into a World nobody is in - or, in the case of a sound,
     * start one playing on a service that has already been cleared and will
     * never be cleared again.
     *
     * A count rather than comparing the manifest, because opening the same
     * World twice is an ordinary thing to do and would defeat that.
     */
    const opening = (this.opening += 1)
    const stillWanted = () => this.opening === opening

    /*
     * Nobody else carries over. The people in the room that is closing are
     * not in the one that is opening, and a body left standing in the new
     * World is one nothing on either side has a handle to any more.
     */
    this.clearPeople()

    if (this.world) {
      this.scene.remove(this.world.group)
    }

    const built = buildWorld(manifest)
    this.world = built
    this.scene.add(built.group)
    this.controller.setSolids(built.solids)

    this.light(manifest)
    void this.dressSky(manifest, stillWanted)
    // A World decides how much of itself is seen at once: a corridor is not
    // a hillside. Pulling back further than it allows is not offered.
    this.zoomMost = manifest.camera?.zoom?.most ?? ZOOM_FAR
    this.shiftlockAllowed = manifest.camera?.shiftlock !== false
    if (!this.shiftlockAllowed) this.setShiftlock(false)
    /*
     * A World may forbid emotes outright. Read here and acted on here, so
     * that a World opened over the top of another one cannot leave the
     * previous World's answer standing - which is this project's oldest
     * trap and the reason this is not cached anywhere else.
     */
    this.emotesAllowed = manifest.emotes !== false
    if (!this.emotesAllowed) this.stopEmote()
    this.orbit.distance = Math.min(this.orbit.distance, this.zoomMost)
    // A new World starts with the camera where it belongs rather than
    // gliding in from wherever the last one left it.
    this.shown = this.orbit.distance
    this.held = this.orbit.distance
    void this.sound.load(built, this.camera, this.options.resolveAsset, stillWanted)
    // Rebuilt per World, never carried: prompts from a World somebody
    // has left must not be what the next one is measured against.
    /* Nobody stays sitting across a World change. */
    this.seat = null
    this.avatar?.sit(false)
    this.prompts.open(built)
    this.watchSeats()
    // The World is standing before its pictures arrive, rather than after.
    void applyDecals(built, this.options.resolveAsset, stillWanted)
    // Models arrive the same way pictures do: the World is open first.
    void applyMeshes(built, this.options.resolveAsset, stillWanted)

    if (!this.avatar) {
      /*
       * Whichever rig is wanted, asked for here rather than read into a
       * constant somewhere above: see `avatar.ts`. Blocky unless somebody
       * says otherwise, which today means `?rig=k6`.
       */
      this.wantedBundles = this.wantedBundles ?? this.options.bundles ?? null
      this.avatar = await makeAvatar(this.options.avatarUrl ?? '/k6/k6.glb',
        { bundles: this.wantedBundles })
      this.builtBundles = JSON.stringify(this.wantedBundles ?? {})
      if (this.options.look) this.avatar.paint(this.options.look)
      this.scene.add(this.avatar.object)
    }

    const { at, facing = 0 } = manifest.spawn
    this.controller.setSpawn(at[0], at[1], at[2], (facing * Math.PI) / 180)
    this.controller.respawn()
    this.orbit.yaw = this.controller.state.facing

    this.say('opened', { world: manifest })
    return built
  }

  /**
   * In and out, between the engine's near end and the World's far one.
   *
   * Public so that a Launcher's own controls, or a test, can do what the
   * wheel does without inventing a wheel event.
   */
  /*
   * One notch of zoom, in or out. The wheel and the I and O keys both
   * come through here.
   *
   * They did not, and drifted: the wheel was retuned in round 583 and
   * the keys kept the old 1.5 stons and 22%, so I and O crawled where
   * the wheel did not. Round 128 spotted it. Two copies of a feel is
   * two things to retune and one of them gets forgotten.
   *
   * `much` is how much of a notch this is, for a trackpad's small
   * deltas. A key is a whole one.
   */
  notch(out: boolean, much = 1) {
    const here = this.orbit.distance
    const step = Math.max(ZOOM_LEAST, here * ZOOM_NOTCH) * much

    /*
     * Inside the last few stons the proportional step stalls, so the
     * two ends are said outright: in goes all the way, out leaves
     * first person at a distance somebody can see from.
     *
     * Tested on where the notch LANDS and not where it starts. Round
     * 128: asking whether `here` is already inside ZOOM_SNAP means a
     * notch from 6.89 stons lands at 3.39 and needs a second to get
     * in, so 55 stons to first person took 7 notches. Asking where
     * the step would end closes it in one, which is the 6 they
     * measured.
     */
    if (here <= ZOOM_SNAP || (!out && here - step <= ZOOM_SNAP)) {
      this.zoom(out ? ZOOM_BACK - here : -here)
      return
    }

    this.zoom((out ? 1 : -1) * step)
  }

  zoom(by: number) {
    this.orbit.distance = Math.max(ZOOM_NEAR, Math.min(this.zoomMost, this.orbit.distance + by))

    /*
     * Zooming all the way in is how somebody asks for first person, and
     * zooming back out is how they ask to stop. The pointer follows that
     * rather than needing its own control.
     */
    /*
     * And the way in, which was missing - and then wrong.
     *
     * The lock was only ever asked for on a click, and nobody clicks after
     * zooming into their own head, so first person was entered with the
     * pointer still loose. That is the "cursor plus dot" Staw described.
     * Asking from here looked like the fix and is not: Chromium grants
     * pointer lock from keydown, mousedown, pointerdown, pointerup,
     * touchend and click, and `wheel` is on none of those lists. The
     * request was refused and the refusal was never read, because
     * `requestPointerLock?.()` is called for its effect.
     *
     * So this records that the lock is wanted, and `takeThePointer` asks on
     * the next gesture the browser will actually accept - which while
     * somebody is walking is the very next keypress. The guard is the
     * event that decides it and not the one that noticed.
     *
     * And the lock has two owners, not one. The line here read
     * `this.wantLock = this.firstPerson`, so every wheel notch let go of a
     * pointer that shiftlock was holding - the other session found it:
     * "when you zoom in or out the cursor isnt locked anymore (with
     * shiftlock)". `setShiftlock` had the rule right and this did not, which
     * is the whole of the bug. Both places now ask the same question.
     */
    this.wantLock = this.firstPerson || this.shiftlockOn
    if (this.wantLock) this.takeThePointer()
    else this.keyboard?.setPointerLock(false)
    return this.orbit.distance
  }

  /**
   * Shiftlock: the body faces where the camera looks, and strafes.
   *
   * Three facts decide whether it is engaged, and they are kept apart on
   * purpose. `shiftlockAllowed` is the World's - a creator may forbid it
   * for everybody with `camera.shiftlock: false` in the manifest.
   * `shiftlockWanted` is the player's own setting, which is what a
   * Launcher's Settings row writes, and it is on by default per Staw.
   * `shiftlockOn` is whether it is engaged this second, which Shift
   * toggles. Collapsing any two of them loses a real case: a player who
   * has it switched off should not get it by pressing Shift, and one who
   * likes it should not have to switch it on again in the next World.
   */
  setShiftlock(on: boolean) {
    this.shiftlockOn = on && this.shiftlockAllowed && this.shiftlockWanted
    this.controller.faceTowards(this.shiftlockOn ? this.orbit.yaw : null)
    if (this.shiftlockOn) { this.wantLock = true; this.takeThePointer() }
    else if (!this.firstPerson) { this.wantLock = false; this.keyboard?.setPointerLock(false) }
    return this.shiftlockOn
  }

  /** The player's own preference, from their settings. On by default. */
  setShiftlockWanted(wanted: boolean) {
    this.shiftlockWanted = wanted
    if (!wanted) this.setShiftlock(false)
  }

  /** Whether this World permits it, for a Settings row that should grey out. */
  get shiftlockPermitted() { return this.shiftlockAllowed }

  /** Whether it is engaged right now. */
  get shiftlocked() { return this.shiftlockOn }

  /** Whether the camera is inside the head rather than behind it. */
  get firstPerson() {
    return this.orbit.distance <= ZOOM_NEAR + 0.01
  }

  /** Where the camera is, for anybody who needs to know. */
  get distance() {
    return this.orbit.distance
  }

  /** The sky in the scene, for anybody who needs to look at it. */
  /**
   * The board that draws over people's heads, for `mark` and `unmark`.
   *
   * A getter rather than a field handed out at construction: the board is
   * built when a World opens and disposed when one closes, so anything that
   * held a reference would be holding a disposed board - this project's
   * oldest trap. Ask at the moment of use, every time.
   */
  /**
   * Play a named emote on this engine's avatar.
   *
   * The Launcher asked for this because `Intent.emote` is a boolean the
   * engine reads off its own keyboard inside `start()`, so a chat window had
   * no way to ask for an emote at all and no way to ask for a *named* one.
   * This is that way. False when there is no such clip, so `/emote` can say
   * which names exist instead of pretending it did something.
   */
  emote(name: string, options: { loop?: boolean } = {}): boolean {
    if (!this.emotesAllowed) return false
    return this.avatar?.emote(name, options) ?? false
  }

  /**
   * The emotes this build can play, for a command's own list.
   *
   * Still the full list in a World that forbids them. A wheel that wants to
   * say "emotes are disabled here" needs to know what it would have drawn,
   * and a caller that only wants to know whether to offer anything at all
   * asks `emotesPermitted`. Emptying this instead would make a World with
   * emotes off indistinguishable from a build that shipped no clips.
   */
  get emotes(): string[] {
    return this.avatar?.emotes ?? []
  }

  /**
   * How long one emote runs, in seconds.
   *
   * The clip's own length when the studio's clips have landed, and the
   * built-in length until then, so a caller that wants to land on the
   * same moment of a loop can ask instead of typing a number in. The
   * engine check used to type 1.95 and broke when a wave became 2.4.
   */
  emoteSeconds(name: string): number {
    const want = resolveEmote(name)
    if (!want) return 0
    return clipsHere()?.clips[want]?.seconds ?? EMOTE_SECONDS[want]
  }

  /**
   * Whether this World permits emotes at all. A manifest may forbid them
   * with `emotes: false`; absent means yes.
   */
  get emotesPermitted() { return this.emotesAllowed }

  /** Stop the emote playing, if one is. */
  stopEmote() { this.avatar?.stopEmote() }

  get board(): BubbleBoard | null {
    return this.bubbles
  }

  get skybox() {
    return this.sky
  }

  /** Back to where this World starts people. */
  respawn() {
    this.controller.respawn()
    this.orbit.yaw = this.controller.state.facing
  }

  /**
   * How good the World looks, nothing to 1.
   *
   * Staw: "when i meant the quality, i meant just like for roblox, like
   * the quality off the world, not the image, like with shadows, better
   * lighting, better render distance, etc".
   *
   * It used to be the pixel ratio and nothing else, which is how sharply
   * the same picture is drawn. The applications session was right that
   * this is not what was asked for, and right about where it lives. So
   * the number keeps its meaning and its range - the Launcher goes on
   * sending 0.5, 0.75 and 1 and nothing over there changes - and it now
   * moves four things:
   *
   * - **Shadows.** `experience.ts` has been setting `castShadow` and
   *   `receiveShadow` on meshes all along with `renderer.shadowMap`
   *   switched off, so every one of those flags was inert. This is the
   *   single most visible step between low and high.
   * - **How far you can see.** The camera's far plane, 4000 at the top
   *   and 1400 at the bottom.
   * - **The fog with it**, so a short draw distance reads as weather
   *   rather than as the World ending. The number the World asked for is
   *   the ceiling; low only ever pulls it in.
   * - **The pixel ratio**, as before.
   *
   * Antialias is the one that cannot join: it is a `WebGLRenderer`
   * constructor argument and cannot be changed afterwards. It would mean
   * telling the engine the quality before it is built. Left alone rather
   * than half-done.
   *
   * The value is kept, because `light()` runs again on every World and
   * has to know what was asked for before this World existed. Asked for
   * at the moment of use, not captured.
   */
  setQuality(quality: number) {
    const held = Math.max(0.25, Math.min(1, quality))
    this.quality = held

    /*
     * The resolution is NOT part of quality.
     *
     * Staw: it is "the World's graphics only, never the resolution".
     * This multiplied the pixel ratio, so turning the graphics down
     * made the whole picture soft, which is the one thing it must not
     * do. The pixel ratio stays where the constructor put it; quality
     * moves shadows, draw distance and the lights.
     */
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio ?? 1, 2))

    /*
     * Shadows off below a half. A soft shadow map on a machine that is
     * struggling costs more than it gives, and the bottom step exists
     * for exactly that machine.
     */
    this.renderer.shadowMap.enabled = held >= 0.5
    this.renderer.shadowMap.type = held >= 0.9
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap
    this.renderer.shadowMap.needsUpdate = true

    this.camera.far = this.seeing()
    this.camera.updateProjectionMatrix()
    this.applyQualityToLights()
    this.resize()
  }

  /** How far the camera sees at the quality asked for. */
  private seeing() {
    return 1400 + (4000 - 1400) * this.quality
  }

  /**
   * Keep the sun's shadow box over the player.
   *
   * The direction is the World's and never changes: the light is moved
   * to the player plus the same offset, and its target to the player, so
   * the shadows fall exactly where they did and simply exist out here
   * too.
   */
  private followSun(at: THREE.Vector3) {
    const sun = this.sun
    if (!sun || !sun.castShadow) return
    sun.position.set(at.x + this.sunFrom.x, at.y + this.sunFrom.y, at.z + this.sunFrom.z)
    sun.target.position.copy(at)
    sun.target.updateMatrixWorld()
  }

  /*
   * The sun casts, and the fog comes in with the draw distance.
   *
   * Split out from `light()` because quality can move after a World is
   * already up, and then nothing calls `light()` again.
   */
  private applyQualityToLights() {
    const shadows = this.renderer.shadowMap.enabled
    for (const child of this.scene.children) {
      const sun = child as THREE.DirectionalLight
      if (!sun.isDirectionalLight) continue
      // The fill never casts. Two sets of shadows from one sky is a tell.
      if (sun.userData.fill) continue
      sun.castShadow = shadows
      /*
       * A shadow camera that covers the World rather than the few stons
       * three.js defaults to. Orthographic, because the sun is a
       * direction and not a place.
       */
      const reach = Math.round(this.seeing() * 0.06)
      const box = sun.shadow.camera
      box.left = -reach
      box.right = reach
      box.top = reach
      box.bottom = -reach
      box.near = 0.5
      box.far = reach * 6
      box.updateProjectionMatrix()
      sun.shadow.mapSize.set(this.quality >= 0.9 ? 2048 : 1024, this.quality >= 0.9 ? 2048 : 1024)
      /* Shadow acne on a flat floor, which is every World's floor. */
      sun.shadow.bias = -0.0008
      sun.shadow.normalBias = 0.02
    }

    /*
     * Fog follows the draw distance, so what is cut off is hidden rather
     * than simply gone. The World's own number is the furthest it ever
     * goes: low pulls it in, high never pushes it out past what the
     * World asked for.
     */
    const fog = this.scene.fog as THREE.Fog | null
    if (fog && this.fogAsked > 0) {
      const far = Math.min(this.fogAsked, this.seeing() * 0.85)
      fog.near = far * 0.25
      fog.far = far
    }
  }

  /**
   * The sky, once whoever is running this has said what the id means.
   *
   * The cutting lives in sky.ts so that an editor drawing its own scene can
   * put up the same background without borrowing the whole engine.
   */
  private async dressSky(manifest: WorldManifest, stillWanted: () => boolean = () => true) {
    const sky = await buildSky(manifest, this.options.resolveAsset)
    /*
     * A World opened while this was loading has already set its own. This
     * used to compare the manifest, which misses the case of the same World
     * being opened twice - an ordinary thing to do, and the reload button.
     */
    if (!stillWanted()) {
      sky.box?.dispose()
      return
    }

    this.sky?.dispose()
    this.sky = sky.box

    this.scene.background = sky.colour
    if (sky.box) {
      sky.box.follow(this.camera)
      this.scene.add(sky.box.object)
    }

    /*
     * A sky is also the only thing in a World for metal to reflect. Without
     * this, anything shiny renders black and a creator thinks the material
     * is broken.
     *
     * The sky arrives after the World is already standing and already
     * drawn, and a material that was compiled without an environment does
     * not pick one up on its own. Every material in the scene is told to
     * build itself again, once, which is the difference between metal and
     * a dark grey box.
     */
    this.scene.environment = sky.environment
    this.scene.traverse((thing) => {
      const material = (thing as THREE.Mesh).material
      if (!material) return
      for (const one of Array.isArray(material) ? material : [material]) one.needsUpdate = true
    })
  }

  private light(manifest: WorldManifest) {
    this.scene.background = new THREE.Color(manifest.sky?.colour ?? '#0f1016')
    /*
     * Fog is how far you can see, in stons, and zero is a clear day.
     *
     * The near end used to be forty, whatever the far end was, so a World
     * that asked to see thirty stons got a range running backwards - fog
     * starting further away than it finished - and three.js draws that as
     * nonsense. Anything under forty was broken and nobody had asked for
     * one yet.
     *
     * A quarter of the distance instead: fog starts a quarter of the way
     * out and is total at the number somebody typed, at every size.
     */
    const seeing = manifest.sky?.fog ?? 0
    this.fogAsked = seeing
    /*
     * Always a fog, never null.
     *
     * Whether a scene has fog at all is baked into every material's
     * shader, so going from null to a Fog rebuilds all of them at once.
     * The apps caught it as a World stopping for a moment the first
     * time fog was switched on.
     *
     * A World that asked for none gets one pushed far enough away that
     * nothing reaches it, which costs nothing to draw and keeps every
     * shader the same shape from the start.
     */
    const colour = manifest.sky?.colour ?? '#0f1016'
    this.scene.fog = seeing > 0
      ? new THREE.Fog(colour, seeing * 0.25, seeing)
      : new THREE.Fog(colour, 1e6, 2e6)

    const old = this.scene.children.filter((child) => (child as THREE.Light).isLight)
    old.forEach((light) => this.scene.remove(light))

    const ambient = new THREE.HemisphereLight(0xdfe4ff, 0x23252d, manifest.light?.ambient ?? 1.5)
    this.scene.add(ambient)

    const sun = new THREE.DirectionalLight(0xffffff, manifest.light?.sun ?? 2)
    sun.position.set(...(manifest.light?.from ?? [40, 80, 30]))
    /* The sun is what meshes cast against, so it is the one that casts. */
    sun.castShadow = this.renderer.shadowMap.enabled
    this.scene.add(sun)
    this.scene.add(sun.target)
    this.sun = sun
    this.sunFrom.copy(sun.position)

    /*
     * A cold fill from the other side, at a fifth of the sun.
     *
     * One light and a hemisphere left every face that is not toward the
     * sun reading as one flat tone, so a box looked like a sticker of a
     * box. This is the oldest trick there is and it costs one light: the
     * dark side picks up a cool edge and the shape comes back.
     *
     * It never casts. Two sets of shadows from one sky is a giveaway.
     */
    const fill = new THREE.DirectionalLight(0xbcd2ff, (manifest.light?.sun ?? 2) * 0.22)
    fill.position.set(-sun.position.x, Math.abs(sun.position.y) * 0.4, -sun.position.z)
    fill.castShadow = false
    /* Marked, because `applyQualityToLights` turns on every directional
       light it finds and would have made this one cast a second set of
       shadows the moment quality moved. */
    fill.userData.fill = true
    this.scene.add(fill)

    /*
     * A World opened after the quality was chosen must wear it. This is
     * the trap: the setting was decided before this scene's lights and
     * fog existed, so the new ones have to go and ask.
     */
    this.applyQualityToLights()
  }

  /**
   * Sit somebody on a part, by its id.
   *
   * Public because a script will want it, and because the applications
   * asked for seats they can drive themselves. Answers whether it
   * worked: a name that is not in this World, or a part with no `seat`
   * on it, is a no rather than a throw.
   */
  sit(id: string) {
    const on = this.world?.named.get(id)
    if (!on) return false
    const part = this.world?.partOf.get(on)
    if (!part || part.kind !== 'box' || !part.seat) return false
    this.seat = on
    return true
  }

  /** Get up. Safe to call when nobody is sitting. */
  stand() {
    if (!this.seat) return false
    this.seat = null
    this.avatar?.sit(false)
    return true
  }

  /** Whether somebody is sitting, for a HUD that wants to say so. */
  get seated() { return this.seat !== null }

  /** One frame. Public so a test can step the world without a clock. */
  tick(dt: number, asked: Intent = stillIntent()) {
    const step = Math.min(dt, 1 / 20) // a slow frame must not teleport anybody

    /*
     * While somebody is typing, the keys are theirs. Without this, saying
     * "wasd" walks you off a roof, and saying anything at all turns the
     * camera. Applied to the intent rather than by unbinding keys, so a key
     * held down when the window opened does not stay held for ever.
     */
    const intent = this.chat?.typing ? muted(asked) : asked

    // Shift asks for shiftlock, if this World and this player both allow it.
    if (intent.lock) this.setShiftlock(!this.shiftlockOn)

    this.orbit.yaw += intent.turn

    /*
     * Every frame, not only when it was switched on. The yaw moves while
     * shiftlock is engaged - that is the entire point of it - so a facing
     * set once at the toggle is a value captured before the thing that
     * decides it changes, which is this project's oldest trap wearing a
     * fourth hat.
     */
    /*
     * First person as well as shiftlock, which was missing.
     *
     * Looking around in first person turned the camera and left the body
     * facing the way it was. Alone in a World that is invisible; with
     * somebody else watching, it is a person walking about with their head
     * on backwards, and nobody can tell what anybody is pointing at.
     */
    this.controller.faceTowards(
      this.shiftlockOn || this.firstPerson ? this.orbit.yaw : null)
    /*
     * Almost all the way up and almost all the way down, about seventy five
     * degrees each way. The old range let somebody look a little above the
     * horizon and no further, which is why the camera felt like it was on
     * rails; you cannot look up at a tower you are standing under.
     */
    this.orbit.pitch = Math.max(-1.3, Math.min(1.3, this.orbit.pitch + intent.pitch))

    /*
     * Standing up is the same key that sat you down, and jumping works
     * too, because that is what everybody tries.
     */
    if (this.seat && intent.jump) this.stand()

    const state = this.controller.step(intent, this.orbit.yaw, step)

    /*
     * Held to the seat, after the walk rather than instead of it.
     *
     * The controller still runs: it keeps gravity, the grounded flag and
     * everything else honest, and then the position is overwritten. Not
     * running it would mean standing up into a body that thinks it has
     * been falling for a minute.
     */
    if (this.seat) {
      if (!this.seat.parent) {
        // The World was swapped or the seat deleted underneath them.
        this.stand()
      } else {
        const on = new THREE.Vector3()
        this.seat.getWorldPosition(on)
        /*
         * On the seat, not inside it and not hovering over its middle.
         *
         * `position` is the soles of the feet. A seated K6's hips need
         * to be level with the top of the part, and the hips are a
         * leg's length up, so the feet go a leg below the top. Sitting
         * them at the part's own centre put the avatar floating well
         * above the chair, which is what the first screenshot showed.
         */
        const seatPart = this.world?.partOf.get(this.seat)
        const half = seatPart && seatPart.kind === 'box' ? seatPart.size[1] / 2 : 0
        state.position.set(on.x, on.y + half - LEG_HEIGHT, on.z)
        state.velocity.set(0, 0, 0)
        state.speed = 0
      }
    }
    this.avatar?.sit(this.seat !== null)

    /*
     * Parts fall after the person has moved, and are told where the
     * person ended up rather than where they started.
     *
     * Read every frame on purpose. A box handed over once is a value
     * captured before the thing that decides it changes - this
     * project's oldest trap - and it would present as a part dropping
     * through somebody who had walked under it.
     */
    if (this.world?.physics) {
      this.world.physics.setWalker(
        new THREE.Box3(
          new THREE.Vector3(
            state.position.x - K6_RADIUS, state.position.y, state.position.z - K6_RADIUS,
          ),
          new THREE.Vector3(
            state.position.x + K6_RADIUS,
            state.position.y + K6_HEIGHT,
            state.position.z + K6_RADIUS,
          ),
        ),
        /*
         * What the walk asked for, not what survived it. `velocity` is
         * zeroed on the axis that hit something - so using it here told
         * every part it had been walked into at nought stons a second,
         * and nothing ever moved. The guard was in the right place and
         * read the value after the thing it cared about had been erased.
         */
        state.wanted,
      )
      this.world.physics.step(step)
    }

    /*
     * What you can walk up to and press.
     *
     * From the player, and only the player. Measuring the wall test
     * from the camera let somebody swing it round a corner and see
     * what their body cannot.
     */
    this.prompts.step(step, state.position)
    this.followSun(state.position)

    // The fall and the correction both happen inside that step, so the only
    // way anybody hears about it is if the engine says so.
    if (this.controller.fellOut) {
      this.controller.fellOut = false
      this.orbit.yaw = state.facing
      this.say('died', { reason: 'void' })
    }

    if (this.avatar) {
      this.avatar.object.position.copy(state.position)
      this.avatar.object.rotation.y = state.facing
      this.avatar.settle({
        speed: state.speed,
        grounded: state.grounded,
        rising: state.rising,
        /*
         * The keyboard's own emote key goes through the same permission as
         * `emote()` does. Guarding only the named call would have left the
         * key working in a World that forbids emotes, which is the rule
         * being enforced at one door out of two.
         */
        emote: this.emotesAllowed && intent.emote,
      }, step)
      this.avatar.update(step)
    }

    /*
     * Everybody else, after the player and before the camera. They are
     * eased towards where the wire last put them, which is the engine's job
     * and not the Launcher's: only this side knows how long this frame was.
     */
    for (const [id, one] of this.others) {
      if (one.gone) {
        this.bubbles?.forget(one.object)
        this.others.delete(id)
        continue
      }
      one.step(step)
    }

    this.easeCamera(step)
    this.aimCamera(state.position, step)

    /*
     * Bubbles after the camera, because they are placed by projecting
     * through it: doing this first would put everything one frame behind
     * the head it belongs to, which reads as the bubbles sliding about.
     * Your own are not drawn over your own eyes in first person.
     */
    this.bubbles?.update(this.camera, this.firstPerson ? this.avatar?.object : undefined)
    this.chatWindow?.update()
    // The sky travels with whoever is looking, sitting below their eye.
    this.sky?.follow(this.camera)
    this.renderer.render(this.scene, this.camera)
    this.frame += 1

    /*
     * And last, whether the camera became a different kind of camera.
     * After the render rather than before it, so anything listening is
     * told about a frame that has already been drawn.
     */
    const kind = { firstPerson: this.firstPerson, shiftlock: this.shiftlockOn }
    if (kind.firstPerson !== this.cameraWas.firstPerson
      || kind.shiftlock !== this.cameraWas.shiftlock) {
      this.cameraWas = kind
      this.say('camera', kind)
    }
  }

  /**
   * How a camera moves when somebody has asked it to be somewhere else.
   *
   * Exponential rather than linear: it leaves quickly and arrives softly,
   * which is what every camera anybody has ever liked does, and it does not
   * care about the frame rate the way a fixed step per frame would. The
   * snap at the end is so that "all the way in" is exactly all the way in
   * rather than a thousandth of a ston short of it for ever.
   */
  private easeCamera(step: number) {
    const rate = 1 - Math.exp(-ZOOM_EASE * step)
    this.shown += (this.orbit.distance - this.shown) * rate
    if (Math.abs(this.shown - this.orbit.distance) < 0.01) this.shown = this.orbit.distance
  }

  private aimCamera(at: THREE.Vector3, step: number) {
    /*
     * The eye, not the chest. Zooming all the way in should put somebody
     * behind their own face rather than inside their ribcage.
     */
    const head = at.clone()
    head.y += K6_HEIGHT * 0.88

    const { yaw, pitch } = this.orbit

    const leaning = this.shiftlockOn ? SHOULDER : 0
    this.shoulder += (leaning - this.shoulder) * (1 - Math.exp(-SHOULDER_EASE * step))
    if (Math.abs(this.shoulder - leaning) < 0.01) this.shoulder = leaning

    /*
     * Over the shoulder, while shiftlock is on.
     *
     * The whole rig moves, not just where it points: the camera goes right
     * and keeps looking straight ahead, so the avatar sits on the left of
     * the picture and what it is facing is in the middle. Pointing a
     * centred camera sideways would aim at something nobody is facing.
     *
     * Scaled away as the zoom comes in, because at first person "over the
     * right shoulder" is out of somebody's ear. It reads `shown` rather
     * than the distance the wall allows: the wall check is cast from this
     * head, so the head has to be where it is going before that runs, and
     * a camera shoved sideways by a wall should not also lose its offset.
     */
    const over = this.shoulder * THREE.MathUtils.clamp((this.shown - ZOOM_NEAR) / 3.5, 0, 1)
    if (over) {
      head.x -= Math.cos(yaw) * over
      head.z += Math.sin(yaw) * over
    }

    /*
     * Behind the head by the yaw, and above it by the pitch.
     *
     * The two are not the same sign: back is the opposite of where the
     * player is looking, but up is up. Multiplying the whole vector by minus
     * the distance put the camera below the head, which is why every view
     * was taken from knee height.
     */

    /*
     * Where the camera would sit if nothing were in the way, and then where
     * it actually can. A camera that passes through a wall shows the inside
     * of the World, which is worse than being close to somebody's back.
     */
    /*
     * In at once, out slowly. A wall arriving between somebody and their
     * camera has to be obeyed on the frame it arrives, or the camera spends
     * that frame inside it; a wall leaving is nothing urgent, and easing
     * back out is the difference between a camera and a yo-yo.
     */
    const free = this.freeDistance(head, this.shown)
    this.held = free < this.held
      ? free
      : this.held + (free - this.held) * (1 - Math.exp(-WALL_EASE * step))
    if (Math.abs(this.held - free) < 0.01) this.held = free

    const wanted = this.held
    const flat = Math.cos(pitch) * wanted

    this.camera.position.set(
      head.x - Math.sin(yaw) * flat,
      head.y + Math.sin(pitch) * wanted,
      head.z - Math.cos(yaw) * flat,
    )
    this.camera.lookAt(head)

    /*
     * Fading out rather than blinking out. Coming in towards first person
     * the body thins as the camera reaches it and is gone before the camera
     * is inside it; only the person playing sees this, because only their
     * own avatar is being drawn from the inside.
     */
    if (this.avatar) {
      const fade = THREE.MathUtils.clamp((wanted - ZOOM_NEAR) / 3.5, 0, 1)
      this.avatar.object.visible = fade > 0.02
      this.avatar.fade(fade)
    }
  }

  /**
   * How far back the camera can actually go before something is in the way.
   *
   * Cast from the head outwards rather than from the camera inwards: a ray
   * that starts inside a wall finds nothing, which is exactly the case that
   * matters. What comes back is held a little short of whatever was hit, so
   * the near plane does not slice into it.
   */
  private freeDistance(head: THREE.Vector3, wanted: number) {
    if (!this.world) return wanted

    const { yaw, pitch } = this.orbit
    const away = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    ).normalize()

    this.look.set(head, away)
    this.look.far = wanted
    const hits = this.look.intersectObject(this.world.group, true)

    for (const hit of hits) {
      // A decal is a picture on a wall, not a wall.
      const part = this.world.partOf.get(hit.object)
      if (part && part.kind !== 'box') continue
      if (part && part.solid === false) continue
      return Math.max(ZOOM_NEAR, hit.distance - 0.6)
    }

    return wanted
  }

  start() {
    if (this.running) return
    this.running = true
    this.clock.start()

    const loop = () => {
      if (!this.running) return
      this.tick(this.clock.getDelta(), this.keyboard?.read())
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  stop() {
    this.running = false
  }

  /** What a test or a debug overlay wants to know. */
  get status() {
    return {
      frame: this.frame,
      position: this.controller.state.position.toArray(),
      grounded: this.controller.state.grounded,
      speed: Number(this.controller.state.speed.toFixed(2)),
      parts: this.avatar?.limbs ?? [],
      world: this.world?.manifest.name ?? null,
      people: this.others.size,
      distance: Number(this.orbit.distance.toFixed(2)),
      drawn: this.avatar?.object.visible ?? false,
      firstPerson: this.firstPerson,
      locked: this.keyboard?.pointerLocked ?? false,
    }
  }

  dispose() {
    this.stop()
    this.keyboard?.dispose()
    if (this.onWheel) this.options.canvas.removeEventListener('wheel', this.onWheel)
    if (this.onKey) window.removeEventListener('keydown', this.onKey)
    if (this.onClick) this.options.canvas.removeEventListener('click', this.onClick)
    this.sound.dispose()
    this.unwatchSeats?.()
    this.unwatchSeats = null
    this.seat = null
    this.prompts.dispose()
    this.chatWindow?.dispose()
    this.bubbles?.dispose()
    this.chat?.dispose()
    this.clearPeople()
    this.avatar?.dispose()
    /* The canvas back as well as what was drawn on it. A browser keeps
       about sixteen contexts and takes the oldest when a new one is
       asked for, so an engine that does not give its own back costs
       somebody else theirs. Round 125. */
    this.renderer.forceContextLoss()
    this.renderer.dispose()
  }
}
