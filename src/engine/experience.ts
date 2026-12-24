import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { loadMesh, releaseMesh } from './meshes'
import type { Solid } from './controller'
import { Physics } from './physics'
import { isShape, tiledGeometry, type Shape } from './shapes'
import { isMaterial, materialFor, PLAIN, TINTS, type Material } from './materials'
import { TILES_PER_STON } from './textures'

/**
 * What a World is.
 *
 * Content and data, executed by the engine. Not a program, not a bundle, and
 * not something that needs a new Launcher when it changes: an experience is a
 * manifest the runtime already knows how to read, which is the whole reason
 * the Launcher can stay still while experiences move.
 *
 * This is V1 and is meant to grow. Everything in it is declarative on
 * purpose, so that the same file can be written by Creator, checked on a
 * server, and read by a runtime that does not trust whoever wrote it.
 */

export type Vec3 = [number, number, number]

/** Which side of a part a picture goes on. */
export type Face = 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right'

export const FACES: Face[] = ['top', 'bottom', 'front', 'back', 'left', 'right']

export type WorldBlock = {
  /** A name a script can look it up by, later. */
  id?: string
  kind: 'box'
  /** What it is. A box when a World does not say. */
  shape?: Shape
  at: Vec3
  size: Vec3
  /** Turn around Y, in degrees, because a person is going to type this. */
  turn?: number
  colour?: string
  /** How the colour answers light. Plastic when a World does not say. */
  material?: Material
  /** 0 is solid, 1 is invisible. */
  transparency?: number
  /** 0 is flat, 1 is a mirror. */
  reflectance?: number
  /** False for decoration you can walk through. */
  solid?: boolean
  /**
   * Whether this part is held in place.
   *
   * **Acted on.** `false` and the part falls, lands on whatever is under
   * it, stacks and comes to rest. See `physics.ts`, including the things
   * it deliberately does not do: a part does not tumble.
   *
   * **Left out means anchored**, and that is the half that matters for
   * anything already saved. Every World written before parts could fall
   * says nothing here, and every one of them opens exactly as it did.
   * Only `anchored: false` is let go.
   */
  anchored?: boolean
  /**
   * The name of the weld group this part is in.
   *
   * The applications write this per part, which is easier to author than
   * `manifest.welds` and says the same thing. Both are read and the two
   * are merged, so a part named in either is in the same one body.
   *
   * A group with an anchored part in it is anchored, all of it. That is
   * the whole point of welding a thing to the floor.
   */
  weld?: string
  /**
   * Somewhere to sit.
   *
   * The engine gives a seat its own prompt, so a seat works the moment
   * somebody puts one in a World rather than waiting for a script. The
   * applications write this; `vehicle` beside it is theirs for now and
   * is carried, not understood.
   */
  seat?: boolean
  /**
   * Anything in the file this engine has not learned, carried rather than
   * understood. See `keepUnknown`: it exists so that opening and saving a
   * World in an application built against an older engine does not quietly
   * delete what a newer one wrote.
   */
  more?: Record<string, unknown>
  /**
   * A model from the Catalog, by content id, such as `MDL-1042`.
   *
   * A field rather than a kind of its own, so that everything already
   * written keeps working on it with no special case: it is placed, sized,
   * turned, coloured, made solid and carries decals exactly like any other
   * part, and `size` scales the loaded geometry to fill that box. A part
   * that names a model nobody can fetch is still a part - it is drawn as
   * its shape, which is the honest answer and not an empty space where
   * somebody's building used to be.
   *
   * Resolved through `resolveAsset` like every other piece of content. A
   * World never names an address.
   */
  mesh?: string

  /**
   * The Decal this MeshPart wears, overriding whatever the mesh itself
   * carries. A Decal id, exactly like `mesh`.
   *
   * An override, never a replacement: absent means the mesh's own default,
   * so two MeshParts of the same mesh look the same until somebody says
   * otherwise. The fallback is resolved here at draw time rather than
   * written into the manifest, so the manifest says only what somebody
   * actually chose - and a mesh whose default changes tomorrow changes
   * every part that never overrode it, which is what a default is for.
   *
   * Only meaningful beside `mesh`. A texture on a part that names no mesh
   * is ignored rather than refused, because a manifest is somebody's file
   * and the runtime is not the place to argue with it.
   */
  texture?: string
  /**
   * What is on this part. Decals, today.
   *
   * A picture is a thing in its own right rather than a field, because that
   * is what it is: it has a face, it will have a colour and a transparency
   * and an offset, and somebody has to be able to see it in the tree, select
   * it, and delete it without deleting the wall. A field can hold one
   * picture and cannot be selected.
   */
  /*
   * A part may hold parts.
   *
   * Staw wants to drag anything onto anything. A nested part is placed
   * from the parent's middle and turns with it, and is **not scaled by
   * the parent's size** - a wall ten stons long does not make the box
   * on it ten stons long.
   *
   * That last one is why a part with part children gets a holder: the
   * mesh carries its size as a scale, so anything parented straight to
   * it would be stretched by it. Decals are parented to the mesh on
   * purpose, because writing on a wall should stretch with the wall.
   */
  children?: (WorldDecal | WorldSound | WorldLight | WorldScript
    | WorldPrompt | WorldBlock | WorldGroup)[]
}

/**
 * A picture on one face of a part.
 *
 * Named by Catalog id, never by address, for the same reason the sky is: a
 * World that can name any host is a World that can make every player fetch
 * anything.
 */
export type WorldDecal = {
  id?: string
  kind: 'decal'
  /** The Catalog id of the picture. */
  picture: string
  face: Face
  /** 0 is solid, 1 is invisible. */
  transparency?: number
  /** Tints the picture. White leaves it alone. */
  colour?: string
  /**
   * How big the picture is on the face, as a multiple of the face itself.
   *
   * A decal covers the face it is on, whatever shape either of them is: a
   * picture on a wall forty stons by eight is forty stons by eight. One is
   * the whole face, two is twice that and hangs over the edges, `[2, 1]` is
   * wider than the wall and the right height.
   */
  scale?: [number, number]
  /** Where it sits on the face, in face widths. 0 is the middle. */
  offset?: [number, number]
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
  /**
   * How many times the picture repeats across the face, and up it.
   *
   * This is the whole of the difference between a Decal and a Texture:
   * absent means once, which is a decal, and present means the picture
   * tiles. A Texture is a decal that repeats - one node, one field, rather
   * than a second kind that would have to learn everything a decal already
   * knows about faces, offsets, tints and transparency.
   *
   * It is a count rather than a size on purpose: `[4, 2]` is four across
   * and two up whatever the part is scaled to, so a wall that is stretched
   * gets bigger bricks rather than more of them. A World that wants the
   * other behaviour multiplies by the part's size itself, where it knows
   * what it meant.
   */
  repeat?: [number, number]
}

/**
 * A sound.
 *
 * As a child of a part it comes from that part and fades with distance. In a
 * World's own list it is everywhere at once, which is what ambience is.
 */
export type WorldSound = {
  id?: string
  kind: 'sound'
  /** The Catalog id, such as SND-1064. */
  sound: string
  /** 0 is silent, 1 is as recorded. */
  volume?: number
  loop?: boolean
  /**
   * Whether it should be playing once it has loaded.
   *
   * Loaded and playing are deliberately two things. A World fetches what it
   * needs when it opens; what is audible at a given moment is a separate
   * question, and it is the one a script will answer later. Bolting that
   * split on afterwards means every sound in every World is already wrong.
   */
  playing?: boolean
  /**
   * How far away it can still be heard, in stons. Positional sounds only.
   *
   * This is the far end. `near` is the other one, and having only this was
   * most of why Kobblon's sounds did not feel like Roblox's: one distance
   * cannot say both "loud until here" and "gone by there".
   */
  reach?: number
  /**
   * How close you have to be for it to be at full volume, in stons.
   *
   * Everything nearer is as loud as the recording; past it the sound falls
   * away until `reach`. Absent is a quarter of `reach`, which is what the
   * engine used to assume for everybody - a guess that was standing in for
   * a field, so it is a field now and the guess is only the default.
   */
  near?: number
  /**
   * How it falls away between `near` and `reach`.
   *
   * `inverse` is how sound behaves in air and is what Roblox calls Inverse.
   * `linear` fades evenly and reaches silence exactly at `reach`, which is
   * easier to place a boundary with.
   */
  falloff?: 'inverse' | 'linear'
  /**
   * How fast it plays, as a multiple. 1 is as recorded, 2 is twice the speed
   * and an octave up - the same knob Roblox calls PlaybackSpeed, and the one
   * that makes an engine note or a sped-up voice possible at all.
   */
  speed?: number
  /** Where to start from, in seconds. */
  from?: number
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
}

/**
 * A light.
 *
 * One kind with a `light` on it rather than three kinds, because a person
 * setting one up is changing what a light *is*, not deleting one thing and
 * inserting another. Properties shows the fields the chosen sort uses and
 * leaves the rest alone.
 *
 * A light belongs to a part the way a sound does: it sits where the part is,
 * turns when the part turns, and goes when the part goes. In a World's own
 * list it is the World's light rather than anybody's.
 */
export type WorldLight = {
  id?: string
  kind: 'light'
  /**
   * `point` throws light in every direction. `spot` throws a cone the way
   * `turn` is pointing. `surface` is the face of the part it is on, glowing
   * - a panel or a strip rather than a bulb.
   */
  light: 'point' | 'spot' | 'surface'
  colour?: string
  /** How hard it burns. 1 is a lamp; 0 is off without being off. */
  brightness?: number
  /** How far it carries, in stons. */
  range?: number
  /** The width of a spot's cone, in degrees. Ignored by the others. */
  angle?: number
  /** Which way a spot or a surface faces. */
  turn?: Vec3
  /** Which face a surface sits on. */
  face?: Face
  /**
   * Off is off. A light that is off still exists, still has its colour and
   * its place, and costs nothing until a script turns it on.
   */
  on?: boolean
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
}

/**
 * A thing made of things.
 *
 * A group has its own place and turn, and everything inside it is placed
 * relative to that. Move the group and the whole thing moves; save the group
 * and the whole thing saves. It is what an Explorer shows as one row and what
 * a creator exports as one file.
 *
 * Groups may contain groups. The depth is capped, because a file that nests
 * a thousand deep is a file that was written to break a reader.
 */
export type WorldGroup = {
  id?: string
  kind: 'group'
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
  at: Vec3
  turn?: number
  /**
   * Weld everything in this group into one body.
   *
   * A shorthand for naming every part in `welds`, which is what the
   * applications wanted: a vehicle is a group, and a vehicle is one
   * thing. Anchored wins here too, so a group holding one anchored part
   * does not move.
   */
  welded?: boolean
  parts: WorldPart[]
}

/**
 * Somebody's code, kept in the World that runs it.
 *
 * Three kinds rather than one, because the difference between them is who
 * is allowed to run them and that is not a detail to add later:
 *
 * - `script` is the World's own. It owns what the World owns - moving
 *   parts, deciding what happened - and in a Kobblon with a server it is
 *   the one that would run there.
 * - `local` is the player's. It may read the World and own what belongs to
 *   the person at the keyboard: their camera, their interface, their input.
 * - `module` runs nowhere by itself. It is required by the other two.
 *
 * Said plainly because it is not true yet: **there is no server.** A
 * `script` today runs on the player's machine like everything else. Staw
 * has confirmed that is fine for a first version, and the apps session is
 * right that it is only fine if it is said out loud - a Script claiming
 * authority while running on the player's machine is a lie that becomes a
 * security model later. So the seam is drawn where the real one goes: a
 * `local` must not touch what a `script` owns even though it physically
 * could today, and nothing is rewritten when a server exists.
 *
 * The runtime that runs these does not exist yet either. This is the
 * manifest knowing what a script is, so one can be written, saved, read
 * back and shown in a tree - which is everything the Workspace needs
 * before there is anything to run it with.
 */
/**
 * How long one script may be, in characters.
 *
 * Roughly four thousand lines, which is far more than anything anybody
 * should keep in one script and still a limit - a World has to refuse a
 * file that is one script of a megabyte, or opening it is the attack.
 */
export const MOST_SOURCE = 200_000

export type WorldScript = {
  id?: string
  kind: 'script'
  /** Which of the three this is. */
  runs: 'script' | 'local' | 'module'
  /** The Lua itself. Text, carried as text; nothing here reads it. */
  source: string
  /**
   * Off means it is in the World and not run. A script somebody is halfway
   * through writing should not take the World down every time it is opened.
   */
  enabled?: boolean
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
}

/**
 * Something to walk up to and press.
 *
 * The shape is the applications', from Round 119, and it was being kept
 * on a part as an extra field until there was a class. There is one now,
 * so it is a child of the part like a decal or a sound: a thing in its
 * own right that can be seen in a tree, selected, renamed and deleted
 * without deleting the part it is on.
 *
 * What the engine does with it is decide which one you are near enough
 * to, and tell whoever is drawing. **Drawing it is not the engine's.**
 * The applications have the HUD and it stays theirs.
 */
/** A prompt and the node it hangs on, which is what says where it is. */
export type Placed = { prompt: WorldPrompt; on: THREE.Object3D }

export type WorldPrompt = {
  id?: string
  kind: 'prompt'
  /** The verb, shown large. "Open". */
  action: string
  /** What it is, shown under the verb. "Door". */
  object?: string
  /**
   * A `KeyboardEvent.code`, never a letter.
   *
   * The applications were explicit: "`key` is a `code`, never a letter.
   * E is only the default." A letter is the wrong thing to store because
   * it is the keyboard layout's answer, not the key's: `KeyE` is the
   * same physical key on azerty, where the letter is Z.
   */
  key: string
  /** Seconds to hold it down. 0 is a press. */
  hold?: number
  /**
   * Made by the engine rather than read from the World's file.
   *
   * A seat's prompt is the only one today. Marked so the engine can tell
   * its own prompts from a creator's, and so nothing synthesised here is
   * ever written back out as though somebody had placed it.
   */
  madeHere?: 'seat'
  /** How close you have to be, in stons. */
  reach: number
  /**
   * Whether a wall between you and it hides it.
   *
   * Absent means yes, it hides, which is why `false` is the value that
   * gets stored and `true` is the one that is dropped. Writing it the
   * other way round quietly loses `sight: false` on every save.
   */
  sight?: boolean
  /** Absent means on. */
  on?: boolean
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
}

export type WorldPart =
  WorldBlock | WorldGroup | WorldDecal | WorldSound | WorldLight | WorldScript
  | WorldPrompt

/** The old name, while anything still says it. */
export type ExperienceBlock = WorldBlock

export type WorldManifest = {
  /** The format this file was written for, so an old file can be recognised. */
  format: 1
  id: string
  name: string
  by?: string
  /** Where K6 arrives, in stons. */
  spawn: { at: Vec3; facing?: number }
  sky?: {
    colour?: string
    /**
     * How far you can see, in stons. Absent or zero is a clear day.
     *
     * A distance rather than an amount, which is worth being exact about
     * because it reads backwards otherwise: a bigger number is *less* fog.
     * Anything showing this to a person should say "how far you can see"
     * rather than "fog", or somebody will drag it up expecting soup.
     *
     * Fog begins a quarter of the way out and is total at this distance.
     */
    fog?: number
    /**
     * A Catalog id for a sky, resolved by whoever is running this. The
     * manifest never holds an address: a file that can name any host is a
     * file that can point every player at anything.
     */
    decal?: string
  }
  light?: { sun?: number; ambient?: number; from?: Vec3 }
  /**
   * How far a player may pull the camera back.
   *
   * A World decides how much of itself is seen at once: a corridor is not a
   * hillside. The near end is the engine's, because it is where the camera
   * enters somebody's head and that is not a creative decision.
   */
  camera?: {
    zoom?: { most?: number }
    /**
     * Whether players may use shiftlock in this World.
     *
     * Absent means yes: shiftlock is on by default, per Staw, and a World
     * saved before this field existed should behave the way it did. A
     * creator setting it to `false` turns it off for everybody - which is
     * the only reason the field exists, because a player's own preference
     * belongs in their settings and not in somebody's World file.
     */
    shiftlock?: boolean
  }
  /**
   * Whether players may use emotes in this World.
   *
   * Absent means yes, the way `camera.shiftlock` does: a World saved before
   * this field existed behaves the way it did, and only an explicit `false`
   * turns them off. The Launcher drew "Emotes are disabled in this
   * experience" on its wheel in round 77 and had nothing that could ever
   * make it true; this is the thing that can.
   *
   * Top-level rather than under `camera`, because an emote is not a camera
   * decision - it is what a creator lets a body do. A player's own
   * preference about emotes, if there is ever one, belongs in their
   * settings and not in somebody's World file.
   */
  emotes?: boolean
  /** Sounds that are not anywhere in particular. Ambience. */
  sounds?: WorldSound[]
  blocks: WorldPart[]
  /**
   * Parts that move as one thing.
   *
   * Each group is a list of part ids. A weld is the one thing here that is
   * not a field on a part, because it is a relationship between two of them
   * rather than a property of either.
   *
   * **Acted on.** A welded group of unanchored parts is one body: it
   * falls together and keeps its shape all the way down. That is what
   * this field was agreed for rounds before anything could use it, and
   * a welded pair that came apart the day physics arrived would have
   * made the promise worthless.
   *
   * A group whose parts are anchored still does nothing, because an
   * anchored part does not move.
   */
  welds?: string[][]
  /** Anything this engine has not learned, carried rather than understood. */
  more?: Record<string, unknown>
}

/** The old name, while anything still says it. */
export type ExperienceManifest = WorldManifest

/** What a Catalog id is allowed to look like. Never an address. */
const NAMED = /^[A-Za-z0-9_-]{1,64}$/

/** A sound out of a file, believing none of it. */
function readSound(raw: any): WorldSound | null {
  if (!raw || typeof raw !== 'object') return null
  const sound = typeof raw.sound === 'string' ? raw.sound : null
  if (!sound || !NAMED.test(sound)) return null
  const number = (value: unknown, fallback: number) =>
    (Number.isFinite(value) ? Number(value) : fallback)
  return {
    id: raw.id ? String(raw.id) : undefined,
    kind: 'sound',
    sound,
    volume: THREE.MathUtils.clamp(number(raw.volume, 1), 0, 1),
    loop: raw.loop === true,
    // Silent until something says otherwise: a World that opens shouting is
    // a World nobody keeps open.
    playing: raw.playing === true,
    reach: THREE.MathUtils.clamp(number(raw.reach, 40), 1, 4000),
    /*
     * Absent rather than defaulted, deliberately. `near` left out means "a
     * quarter of reach", and writing that quarter down here would turn a
     * default into a decision - so a World whose reach changed later would
     * keep a near distance nobody chose.
     */
    near: Number.isFinite(raw.near)
      ? THREE.MathUtils.clamp(Number(raw.near), 0.1, 4000)
      : undefined,
    falloff: raw.falloff === 'linear' ? 'linear' : undefined,
    // Floored rather than clamped to 1: half speed is a real thing to want,
    // and zero is a sound that never advances.
    speed: Number.isFinite(raw.speed)
      ? THREE.MathUtils.clamp(Number(raw.speed), 0.05, 8)
      : undefined,
    from: Number.isFinite(raw.from) ? Math.max(Number(raw.from), 0) : undefined,
    more: keepUnknown(raw, [
      'id', 'kind', 'sound', 'volume', 'loop', 'playing', 'reach',
      'near', 'falloff', 'speed', 'from', 'children', 'parts',
    ]),
  }
}

/**
 * How many real lights a World may have burning at once.
 *
 * Every one of them costs every material that might be lit by it, so this
 * is not a taste limit, it is the difference between a World that runs and
 * one that does not. Said out loud here so the Workspace can show it and
 * refuse the two hundred and first rather than shipping a World that
 * crawls on somebody else's machine.
 */
export const MOST_LIGHTS = 32

/**
 * What one unit of `brightness` is worth to three.js.
 *
 * A ston is a fifth of a metre and three.js falls off over its own
 * units, so a number that reads as a lamp in a World arrived as a
 * candle. Five squared, because the falloff is by distance squared and
 * the unit is off by five.
 */
export const LAMP = 25

/** A light out of a file, believing none of it. */
function readLight(raw: any): WorldLight | null {
  if (!raw || typeof raw !== 'object') return null
  const sorts = ['point', 'spot', 'surface']
  const light = sorts.includes(raw.light) ? raw.light as WorldLight['light'] : 'point'
  const number = (value: unknown, fallback: number) =>
    (Number.isFinite(value) ? Number(value) : fallback)
  const turn = Array.isArray(raw.turn) && raw.turn.length === 3
    && raw.turn.every((one: unknown) => Number.isFinite(one))
    ? [raw.turn[0], raw.turn[1], raw.turn[2]] as Vec3
    : undefined
  return {
    id: raw.id ? String(raw.id) : undefined,
    kind: 'light',
    light,
    colour: typeof raw.colour === 'string' ? raw.colour : '#ffffff',
    brightness: THREE.MathUtils.clamp(number(raw.brightness, 1), 0, 20),
    range: THREE.MathUtils.clamp(number(raw.range, 40), 0.1, 2000),
    angle: THREE.MathUtils.clamp(number(raw.angle, 45), 1, 89),
    turn,
    face: FACES.includes(raw.face) ? raw.face as Face : 'front',
    // On unless the file says otherwise: somebody who adds a light wants a
    // light.
    on: raw.on !== false,
    more: keepUnknown(raw, [
      'id', 'kind', 'light', 'colour', 'brightness', 'range', 'angle', 'turn',
      'face', 'on', 'children', 'parts',
    ]),
  }
}

/**
 * Whatever a file said that this reader has not learned.
 *
 * The reader rebuilds a manifest out of the fields it knows, which means a
 * field it does not know is gone the moment a World is opened and saved. For
 * an application that opens and saves Worlds all day that is not a missing
 * feature, it is silent data loss: somebody's work disappears and nothing
 * says so.
 *
 * So anything unrecognised is kept to one side and handed back. It is never
 * read, never executed, never given to three.js - it is carried. The caps
 * are because this is user content like everything else here: a file cannot
 * make the reader hold a megabyte of nonsense per part.
 *
 * Values are copied rather than referenced, so nothing downstream can reach
 * back into the file's own objects.
 */
const MOST_UNKNOWN_KEYS = 32
const DEEPEST_UNKNOWN = 6

/**
 * The carried bag, with the old prompt field taken out of it.
 *
 * Once prompts are read into `children` a copy left in `more` is read
 * again on the next opening, and the World gains a set of prompts
 * every time it is saved.
 */
function withoutPrompts(more: Record<string, unknown> | undefined) {
  if (!more) return more
  const { prompts: _gone, ...rest } = more
  const inner = rest.more
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    const { prompts: _also, ...kept } = inner as Record<string, unknown>
    rest.more = Object.keys(kept).length ? kept : undefined
    if (rest.more === undefined) delete rest.more
  }
  return Object.keys(rest).length ? rest : undefined
}

function keepUnknown(raw: any, known: string[]): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined

  const copy = (value: unknown, depth: number): unknown => {
    if (depth > DEEPEST_UNKNOWN) return undefined
    if (value === null) return null
    if (['string', 'number', 'boolean'].includes(typeof value)) {
      // A string long enough to be a payload is not a property.
      return typeof value === 'string' && value.length > 4096 ? undefined : value
    }
    if (Array.isArray(value)) {
      return value.slice(0, 256).map((one) => copy(one, depth + 1)).filter((one) => one !== undefined)
    }
    if (typeof value === 'object') {
      const out: Record<string, unknown> = {}
      let count = 0
      for (const [key, one] of Object.entries(value as object)) {
        if (count >= MOST_UNKNOWN_KEYS) break
        // Nothing that could reach a prototype travels.
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
        const kept = copy(one, depth + 1)
        if (kept === undefined) continue
        out[key] = kept
        count += 1
      }
      return out
    }
    // Functions, symbols and anything else a parser cannot have produced.
    return undefined
  }

  const out: Record<string, unknown> = {}
  let count = 0
  for (const [key, value] of Object.entries(raw)) {
    if (known.includes(key)) continue
    if (count >= MOST_UNKNOWN_KEYS) break
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    const kept = copy(value, 0)
    if (kept === undefined) continue
    out[key] = kept
    count += 1
  }

  return Object.keys(out).length ? out : undefined
}

/**
 * The shape a World is written in from now on.
 *
 * `{ class, properties, children }` - one shape for everything, rather than a
 * `kind` on a part, a `parts` list on a group, a `children` list on a part and
 * a `sounds` list on the World. A tree walker written once works on all of
 * it, a Properties panel is "show the properties of the selected node", and a
 * new class is a name rather than a new branch in every tool that touches a
 * World.
 *
 * Today's format still opens, and is not deprecated in any sense that matters
 * to somebody with a World saved on their disk. It is read into the same
 * thing the new one is read into, by the same checks, and there is exactly
 * one validation path because two would eventually disagree and the
 * disagreement would be the security hole.
 */
export type WorldNode = {
  class: WorldClass
  properties?: Record<string, unknown>
  children?: WorldNode[]
}

export type WorldClass =
  'Part' | 'Group' | 'Decal' | 'Sound' | 'Light' | 'ProximityPrompt'
  | 'Script' | 'LocalScript' | 'ModuleScript'

/** What each class is called in the old format, and the other way round. */
export const CLASSES: Record<WorldClass, string> = {
  Part: 'box',
  Group: 'group',
  Decal: 'decal',
  Sound: 'sound',
  Light: 'light',
  ProximityPrompt: 'prompt',
  /*
   * Three classes over one runtime kind, the same way a Light is one kind
   * with a `light` on it. Everything that places, names, groups and saves a
   * node works on all three with no special case, and `runs` is the one
   * field that differs - which is also the field that will decide where
   * each one executes once there is more than one place to execute.
   */
  Script: 'script',
  LocalScript: 'script',
  ModuleScript: 'script',
}

/** Which class a script node is written back as, by what it runs as. */
const SCRIPT_CLASS = {
  script: 'Script', local: 'LocalScript', module: 'ModuleScript',
} as const

const CLASS_OF: Record<string, WorldClass> = {
  box: 'Part', group: 'Group', decal: 'Decal', sound: 'Sound', light: 'Light',
  prompt: 'ProximityPrompt',
  // Overridden per node by `runs`; this is only the fallback for a script
  // that somehow has none.
  script: 'Script',
}

/**
 * A new-shape node, flattened into the shape the reader already validates.
 *
 * Deliberately a translation rather than a second reader. Everything a file
 * can say still goes through one set of checks, one set of clamps and one set
 * of refusals; this only decides which of two spellings it arrived in.
 *
 * A node's own children go where that class keeps them: a Group's in `parts`,
 * everything else's in `children`. Bounded the same way the reader is,
 * because a file that nests ten thousand deep is a file written to break
 * something.
 */
function flatten(node: any, depth = 0): any {
  if (!node || typeof node !== 'object') return null
  if (depth > 16) return null

  const kind = CLASSES[node.class as WorldClass]
  if (!kind) return null

  /*
   * Three class names share one runtime kind, so the name is the only thing
   * that says which of the three it is. Put onto the properties before the
   * reader sees them, which keeps one reader rather than a second one that
   * knows about classes.
   */
  const runsAs = node.class === 'LocalScript' ? 'local'
    : node.class === 'ModuleScript' ? 'module'
    : node.class === 'Script' ? 'script'
    : null

  const properties = node.properties && typeof node.properties === 'object'
    ? node.properties as Record<string, unknown>
    : {}

  const inside = Array.isArray(node.children)
    ? node.children.slice(0, 20000).map((one: unknown) => flatten(one, depth + 1)).filter(Boolean)
    : []

  // `class`, `properties` and `children` are the shape; everything else a
  // node says is a property, so a file written slightly wrong still opens.
  const { class: _class, properties: _properties, children: _children, ...loose } = node

  /*
   * An empty list is not written. A decal has no children and never did;
   * handing it `children: []` made the reader see a field it did not know
   * and dutifully carry it, so the same World read two different ways
   * depending on which spelling it arrived in.
   */
  const held = inside.length
    ? (kind === 'group' ? { parts: inside } : { children: inside })
    : {}

  /*
   * The class name wins over a `runs` written in the properties. The name
   * is what the Explorer shows and what somebody chose when they inserted
   * it; a properties field saying otherwise is a file disagreeing with
   * itself, and the visible half should be the half that is true.
   */
  return { ...loose, ...properties, kind, ...(runsAs ? { runs: runsAs } : {}), ...held }
}

/** Whether anything in this file is written the new way. */
const isNodes = (list: unknown[]) =>
  list.some((one) => one && typeof one === 'object' && typeof (one as any).class === 'string')

/** Nothing here trusts the file: a manifest is user content like any other. */
export function readManifest(raw: unknown): WorldManifest {
  const data = raw as Partial<WorldManifest>
  if (!data || typeof data !== 'object') throw new Error('That World is not readable.')
  /*
   * 1 is the old shape, 2 is `{ class, properties, children }`. Both open,
   * and a file that says 2 while holding old-shaped parts, or the other way
   * round, opens too: the spelling is decided per node rather than by what
   * the header claims, because the header is the part somebody hand-edits.
   */
  if (data.format !== 1 && data.format !== 2) {
    throw new Error('That World was made for another version of Kobblon.')
  }

  // `parts` is what the new shape calls the World's own children. `blocks`
  // is what the old one called them, and still works.
  const top: unknown[] = Array.isArray((data as any).parts) ? (data as any).parts
    : Array.isArray(data.blocks) ? data.blocks
    : []
  if (!top.length) throw new Error('That World has nothing in it.')

  const written: any[] = isNodes(top) ? top.map((one) => flatten(one)).filter(Boolean) : top

  const vec = (value: unknown, fallback: Vec3): Vec3 => (
    Array.isArray(value) && value.length === 3 && value.every((n) => Number.isFinite(n))
      ? [value[0], value[1], value[2]] as Vec3
      : fallback
  )

  const number = (value: unknown, fallback: number) =>
    (Number.isFinite(value) ? Number(value) : fallback)

  /** Everything in a manifest is somebody else's writing, so nothing is believed. */
  let counted = 0
  const MOST = 20000
  const DEEP = 8

  /**
   * A script, read as text and nothing more.
   *
   * Nothing here parses Lua or tries to decide whether it is any good. The
   * source is somebody's file: it is bounded so a World cannot be a
   * megabyte of one script, and otherwise carried exactly as written,
   * because a reader that tidies code is a reader that silently changes
   * what somebody wrote.
   */
  /**
   * A prompt, from a file.
   *
   * Everything is clamped here rather than trusted: `reach` is how far
   * a World can reach into a player's screen, and `hold` is how long it
   * can make somebody wait. Neither is the World's to choose freely.
   */
  const readPrompt = (raw: any): WorldPrompt | null => {
    if (!raw || typeof raw !== 'object') return null
    const action = typeof raw.action === 'string' ? raw.action.slice(0, 40) : ''
    if (!action) return null
    /*
     * A code, never a letter. `KeyE` is the same physical key whatever
     * the layout calls it, which is the whole reason the applications
     * asked for a code. A file saying "e" gets the default rather than
     * a key nobody can press.
     */
    const key = typeof raw.key === 'string' && /^[A-Za-z0-9]{1,24}$/.test(raw.key)
      && raw.key.length > 1 ? raw.key : 'KeyE'
    return {
      id: raw.id ? String(raw.id) : undefined,
      kind: 'prompt',
      action,
      object: typeof raw.object === 'string' ? raw.object.slice(0, 40) : undefined,
      key,
      // Five seconds is already a long time to hold a button.
      hold: THREE.MathUtils.clamp(number(raw.hold, 0), 0, 5),
      // Beyond this a prompt is on screen for something across the map.
      reach: THREE.MathUtils.clamp(number(raw.reach, 20), 1, 200),
      sight: raw.sight === false ? false : undefined,
      on: raw.on === false ? false : undefined,
      more: keepUnknown(raw, [
        'id', 'kind', 'action', 'object', 'key', 'hold', 'reach', 'sight',
        'on', 'children', 'parts',
      ]),
    }
  }

  const readScript = (raw: any): WorldScript | null => {
    if (!raw || typeof raw !== 'object') return null
    const runs = raw.runs === 'local' || raw.runs === 'module' ? raw.runs : 'script'
    const source = typeof raw.source === 'string' ? raw.source : ''
    return {
      id: raw.id ? String(raw.id) : undefined,
      kind: 'script',
      runs,
      // Generous, and a limit all the same: a World is not a place to keep
      // a library, and something has to refuse a file that is all one line.
      source: source.slice(0, MOST_SOURCE),
      enabled: raw.enabled === false ? false : undefined,
      more: keepUnknown(raw, ['id', 'kind', 'runs', 'source', 'enabled', 'children', 'parts']),
    }
  }

  const readPart = (part: any, depth: number): WorldPart | null => {
    if (!part || typeof part !== 'object') return null
    counted += 1
    if (counted > MOST) throw new Error('That World is too big to open.')

    if (part.kind === 'sound') return readSound(part)
    if (part.kind === 'light') return readLight(part)
    if (part.kind === 'script') return readScript(part)
    if (part.kind === 'prompt') return readPrompt(part)

    if (part.kind === 'group') {
      if (depth >= DEEP) return null
      const parts = Array.isArray(part.parts)
        ? part.parts.map((one: unknown) => readPart(one, depth + 1)).filter(Boolean) as WorldPart[]
        : []
      return {
        id: part.id ? String(part.id) : undefined,
        kind: 'group',
        at: vec(part.at, [0, 0, 0]),
        turn: number(part.turn, 0),
        welded: part.welded === true ? true : undefined,
        parts,
        more: keepUnknown(part, ['id', 'kind', 'at', 'turn', 'parts', 'children', 'welded']),
      }
    }

    const held = (value: unknown) => THREE.MathUtils.clamp(number(value, 0), 0, 1)

    /** Two numbers, or nothing, which is not the same as two zeroes. */
    const pair = (value: unknown, least: number, most: number): [number, number] | undefined => {
      if (!Array.isArray(value) || value.length !== 2) return undefined
      if (!value.every((one) => Number.isFinite(one))) return undefined
      return [
        THREE.MathUtils.clamp(Number(value[0]), least, most),
        THREE.MathUtils.clamp(Number(value[1]), least, most),
      ]
    }

    /*
     * A decal used to be a field on the part. Files written that way still
     * open: it is read as the one child it always meant.
     */
    type Child = WorldDecal | WorldSound | WorldLight | WorldScript
      | WorldPrompt | WorldBlock | WorldGroup

    const asChild = (raw: any): Child | null => {
      if (!raw || typeof raw !== 'object') return null
      if (raw.kind === 'sound') return readSound(raw)
      if (raw.kind === 'light') return readLight(raw)
      if (raw.kind === 'script') return readScript(raw)
      if (raw.kind === 'prompt') return readPrompt(raw)
      /*
       * A part inside a part, through the same reader as a part
       * anywhere else: one set of checks, one set of clamps, one set
       * of refusals. `depth` is why the recursion is safe - a World
       * that nests for ever stops at DEEP like a group does.
       */
      if (raw.kind === 'box' || raw.kind === 'group') {
        if (depth >= DEEP) return null
        const inside = readPart(raw, depth + 1)
        return inside && (inside.kind === 'box' || inside.kind === 'group')
          ? inside : null
      }

      const picture = typeof raw.picture === 'string' ? raw.picture
        : typeof raw.id === 'string' ? raw.id
        : null
      if (!picture || !NAMED.test(picture)) return null
      if (!FACES.includes(raw.face)) return null
      return {
        // An old file's `id` was the picture, not a name for the decal.
        id: typeof raw.picture === 'string' && raw.id ? String(raw.id) : undefined,
        kind: 'decal',
        picture,
        face: raw.face as Face,
        transparency: THREE.MathUtils.clamp(number(raw.transparency, 0), 0, 1),
        colour: typeof raw.colour === 'string' ? raw.colour : '#ffffff',
        scale: pair(raw.scale, 0.01, 20),
        offset: pair(raw.offset, -10, 10),
        /*
         * Capped at 512 across and up. A tile count is a number a person
         * types, and a thousand of them across a wall is a moire pattern
         * and a graphics card doing nothing useful.
         */
        repeat: pair(raw.repeat, 0.01, 512),
        more: keepUnknown(raw, [
          'id', 'kind', 'picture', 'face', 'transparency', 'colour', 'scale',
          'offset', 'repeat', 'children', 'parts',
        ]),
      }
    }

    /*
     * The old spelling, kept so saved Worlds keep their prompts.
     *
     * The applications held prompts in `more.prompts` while there was
     * no class, and asked: "Please read the old field when the class
     * lands, so saved Worlds keep theirs." Read here and turned into
     * children, so from this point on there is one kind of prompt in
     * the engine and nothing downstream has to know there were two.
     */
    const older = Array.isArray(part.more?.prompts) ? part.more.prompts
      : Array.isArray(part.prompts) ? part.prompts : []

    const children = [
      ...(Array.isArray(part.children) ? part.children : []),
      ...older.map((one: any) => ({ ...one, kind: 'prompt' })),
      ...(part.decal ? [part.decal] : []),
    ]
      .map(asChild)
      .filter(Boolean)
      .slice(0, 12) as Child[]

    /*
     * At most four prompts on one part, the applications' number. More
     * than that on a single thing is a menu, and a menu is a GUI.
     */
    let kept = 0
    const capped = children.filter((one) => {
      if (one.kind !== 'prompt') return true
      kept += 1
      return kept <= 4
    })

    return {
      id: part.id ? String(part.id) : undefined,
      kind: 'box',
      shape: isShape(part.shape) ? part.shape : 'box',
      at: vec(part.at, [0, 0, 0]),
      size: vec(part.size, [1, 1, 1]),
      turn: number(part.turn, 0),
      /*
       * The material's own colour when the creator chose none.
       *
       * This line decided the colour before the material was looked at
       * and gave every part the same slate blue, so wood came out as
       * blue-grey grain and brick as blue-grey bricks. It is the reader
       * rather than the builder because the reader is what stamps a
       * colour on, and a fallback further down can never fire once this
       * has written a string.
       *
       * Read in this order on purpose: what the creator said wins, the
       * material's own colour is only the default, and `PLAIN` is for
       * the materials that have no colour in the world.
       */
      colour: typeof part.colour === 'string' ? part.colour
        : TINTS[isMaterial(part.material) ? part.material as Material : 'plastic'] ?? PLAIN,
      material: isMaterial(part.material) ? part.material as Material : 'plastic',
      transparency: held(part.transparency),
      reflectance: held(part.reflectance),
      solid: part.solid !== false,
      // A Catalog id, never an address. Same rule as a decal, a sound and
      // the sky.
      mesh: typeof part.mesh === 'string' && NAMED.test(part.mesh) ? part.mesh : undefined,
      // The Decal this MeshPart wears instead of the mesh's own. Also an id,
      // checked the same way, and absent means the mesh's default rather
      // than none.
      texture: typeof part.texture === 'string' && NAMED.test(part.texture)
        ? part.texture
        : undefined,
      // Kept, not acted on. See the field.
      anchored: part.anchored === undefined ? undefined : part.anchored !== false,
      weld: typeof part.weld === 'string' && part.weld ? String(part.weld) : undefined,
      seat: part.seat === true ? true : undefined,
      children: capped,
      /*
       * `prompts` is dropped, because it has just been read.
       *
       * The applications: "They are read into `children` and also stay
       * in `more.prompts`, so the next opening reads them again. Our
       * test World has 6. Opened, saved and opened again: 12, then 18."
       * Exactly right, and it is the plainest kind of mistake: a thing
       * migrated into its new home while the old home kept its copy,
       * so every round trip reads both.
       *
       * Dropped at the top level and inside a carried `more`, because
       * the old spelling was found in both.
       */
      more: withoutPrompts(keepUnknown(part, [
        'id', 'kind', 'shape', 'at', 'size', 'turn', 'colour', 'material',
        'transparency', 'reflectance', 'solid', 'mesh', 'texture', 'anchored',
        'weld', 'seat',
        'children', 'decal', 'prompts',
      ])),
    }
  }

  return {
    format: 1,
    id: String(data.id ?? 'untitled'),
    name: String(data.name ?? 'Untitled'),
    by: data.by ? String(data.by) : undefined,
    spawn: {
      at: vec(data.spawn?.at, [0, 4, 0]),
      facing: number(data.spawn?.facing, 0),
    },
    sky: {
      colour: typeof data.sky?.colour === 'string' ? data.sky.colour : undefined,
      fog: Number.isFinite(data.sky?.fog) ? Number(data.sky?.fog) : undefined,
      // An id, never an address. The runtime resolves it.
      decal: typeof data.sky?.decal === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(data.sky.decal)
        ? data.sky.decal
        : undefined,
    },
    light: data.light ?? {},
    camera: {
      zoom: {
        // A World may pull the camera further back, never further in.
        most: Number.isFinite(data.camera?.zoom?.most)
          ? THREE.MathUtils.clamp(Number(data.camera?.zoom?.most), ZOOM_NEAR, 400)
          : undefined,
      },
      // Absent means allowed: only an explicit false turns it off.
      shiftlock: data.camera?.shiftlock === false ? false : undefined,
    },
    // Absent means allowed: only an explicit false turns it off.
    emotes: data.emotes === false ? false : undefined,
    sounds: (Array.isArray(data.sounds) ? data.sounds : [])
      .map((one: any) => (one && typeof one.class === 'string' ? flatten(one) : one))
      .map((one) => readSound(one))
      .filter(Boolean)
      .slice(0, 32) as WorldSound[],
    blocks: written.map((one) => readPart(one, 0)).filter(Boolean) as WorldPart[],
    /*
     * Groups of part ids that move as one. Read and kept; nothing acts on
     * them, because nothing falls yet. A group of fewer than two parts is
     * not a weld, and the counts are capped for the same reason everything
     * else here is: a file is somebody else's writing.
     */
    welds: (Array.isArray(data.welds) ? data.welds : [])
      .filter((group: unknown) => Array.isArray(group))
      .map((group: unknown[]) => group
        .filter((one) => typeof one === 'string' && NAMED.test(one))
        .slice(0, 256) as string[])
      .filter((group: string[]) => group.length > 1)
      .slice(0, 1024),
    more: keepUnknown(data, [
      'format', 'id', 'name', 'by', 'spawn', 'sky', 'light', 'camera',
      'sounds', 'blocks', 'parts', 'welds',
    ]),
  }
}

/**
 * A World, written back out in the new shape.
 *
 * The reader takes either spelling; this is the one that is written, so that
 * a World opened from the old format and saved comes out as nodes, and the
 * migration happens by people using their own Worlds rather than by a flag
 * day nobody can schedule.
 *
 * Whatever was carried in `more` goes back into the node's properties, which
 * is the whole point of having carried it: a field this engine never learned
 * was written by something, and saving must not be how it disappears.
 *
 * Only what a part actually said is written. A reader fills in defaults, and
 * writing those back would turn every open-and-save into a diff of a hundred
 * lines nobody typed.
 */
export function writeManifest(manifest: WorldManifest): Record<string, unknown> {
  const properties = (part: WorldPart): Record<string, unknown> => {
    const { kind, more, ...rest } = part as Record<string, unknown> & { kind: string }
    delete (rest as any).children
    delete (rest as any).parts
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) out[key] = value
    }
    return { ...out, ...(more ?? {}) }
  }

  const node = (part: WorldPart): WorldNode => {
    const children = part.kind === 'group' ? part.parts
      : part.kind === 'box' ? part.children ?? []
      : []
    return {
      class: part.kind === 'script'
        ? SCRIPT_CLASS[part.runs] ?? 'Script'
        : CLASS_OF[part.kind] ?? 'Part',
      properties: properties(part),
      ...(children.length ? { children: children.map(node) } : {}),
    }
  }

  const { blocks, sounds, more, format: _format, ...rest } = manifest

  return {
    format: 2,
    ...rest,
    ...(sounds?.length ? { sounds: sounds.map(node) } : {}),
    parts: blocks.map(node),
    ...(more ?? {}),
  }
}

export type BuiltWorld = {
  manifest: WorldManifest
  group: THREE.Group
  solids: Solid[]
  /** Parts that were given an id, for scripts and for Creator to select. */
  named: Map<string, THREE.Object3D>
  /**
   * Which part each object came from.
   *
   * An editor raycasts the scene and gets a mesh back; this says what it is.
   * Counting on the order of `group.children` matching the manifest happens
   * to work today and is not something the engine promises.
   */
  partOf: Map<THREE.Object3D, WorldPart>
  /** A prompt and where it is, so `Prompts` can measure the distance. */
  prompts: Placed[]
  /**
   * The wall a part puts in the world, for the parts that have one.
   *
   * The applications need this to turn a part over against the things
   * around it, and were working it out by matching boxes. `partOf`
   * goes from a mesh to what the World said; this goes from the same
   * mesh to the `Solid` in `solids` that it owns. A part that is not
   * solid is simply absent.
   */
  solidOf: Map<THREE.Object3D, Solid>
  /**
   * The parts that are not held in place, and the floor they land on.
   *
   * Empty in a World where everything is anchored, which is most of them
   * and every World built before this existed: `anchored` left out means
   * anchored, so nothing anybody has already made starts falling.
   */
  physics: Physics
}

/** The old name, while anything still says it. */
export type BuiltExperience = BuiltWorld

/** One plane, shared by every decal: they differ by where they are put. */
const DECAL_FACE = new THREE.PlaneGeometry(1, 1)

/** How far off the surface a picture sits, in stons. */
const GAP = 0.02

/**
 * How close the camera may come, and how far it goes when a World is quiet.
 *
 * The near end is the engine's rather than the World's: it is the distance
 * at which the camera is inside somebody's head, and that is arithmetic, not
 * a creative decision.
 */
export const ZOOM_NEAR = 0.5
export const ZOOM_FAR = 34

/**
 * Puts a decal against one side of the part that owns it, at the size it
 * should be.
 *
 * Just off the surface rather than on it, because two surfaces in the same
 * place fight over which is in front and the loser disappears. The gap is a
 * fixed distance in the World, not a fraction of the part: a part is scaled,
 * so the same local offset on a thin part is a thousandth of a ston, which
 * is below what a depth buffer can tell apart. Dividing by the part's own
 * size is what keeps the gap the same wherever it is used.
 *
 * A decal covers the face it is on. The plane is a unit square parented to
 * the part, so the part's own scale already stretches it across the whole
 * face: a scale of one by one is exactly the face, whatever shape the face
 * is and whatever shape the picture is.
 *
 * It used to counter-scale that away and hold the picture at its original
 * proportions, which meant a sign stopped being a sign the moment somebody
 * resized the thing it was painted on. A decal on a long wall is meant to
 * come out long. `scale` multiplies the face, and `offset` slides it across
 * in face widths.
 */
export function layDecal(picture: THREE.Mesh, decal: WorldDecal, size: Vec3) {
  const [sx, sy, sz] = size.map((one) => Math.max(Math.abs(one), 0.001))
  const half = Math.PI / 2

  picture.position.set(0, 0, 0)
  picture.rotation.set(0, 0, 0)

  const face = decal.face
  if (face === 'front') picture.position.z = 0.5 + GAP / sz
  else if (face === 'back') {
    picture.position.z = -(0.5 + GAP / sz)
    picture.rotation.y = Math.PI
  } else if (face === 'right') {
    picture.position.x = 0.5 + GAP / sx
    picture.rotation.y = half
  } else if (face === 'left') {
    picture.position.x = -(0.5 + GAP / sx)
    picture.rotation.y = -half
  } else if (face === 'top') {
    picture.position.y = 0.5 + GAP / sy
    picture.rotation.x = -half
  } else {
    picture.position.y = -(0.5 + GAP / sy)
    picture.rotation.x = half
  }

  // One is the whole face. Anything else is somebody asking for it.
  const [times, tall] = decal.scale ?? [1, 1]
  picture.scale.set(times, tall, 1)

  const [right, above] = decal.offset ?? [0, 0]
  // In the picture's own frame, so that it slides across the face it is on
  // rather than along the World.
  if (right) picture.translateX(right)
  if (above) picture.translateY(above)
}

/**
 * One light, of whichever sort it says it is.
 *
 * `surface` has no direct equivalent in three.js's forward renderer, so it
 * is a RectAreaLight: a lit panel rather than a bulb, which is what somebody
 * asking for a glowing face means. It is the one sort that ignores range,
 * because an area light falls off by its own arithmetic.
 *
 * A light that is off, or past the World's budget, comes back as an empty in
 * the same place. Nothing downstream has to know which it got.
 */
let areaLightsReady = false

function lightFor(part: WorldLight, allowed: boolean): THREE.Object3D {
  /*
   * An area light is the one sort three.js will not draw without being
   * handed its lookup tables first. Done once, and only if a World asks for
   * one, because it is a couple of hundred kilobytes of numbers nobody who
   * has not used a surface light should pay for.
   */
  if (part.light === 'surface' && !areaLightsReady) {
    RectAreaLightUniformsLib.init()
    areaLightsReady = true
  }

  const colour = new THREE.Color(part.colour ?? '#ffffff')

  /*
   * Scaled, because a ston is a fifth of a metre.
   *
   * The applications: "A point light at 20, the most `readManifest`
   * allows, only lights the ground right beside it: the number goes to
   * three.js as it is, and stons are small." Right, and the cause is
   * the unit. three.js falls off over its own distance units, a World
   * is measured in stons, so a lamp a person would stand under is five
   * times further away in the numbers than it looks. `LAMP` is what
   * makes `brightness: 1` a lamp you can see by.
   *
   * On the brightness rather than the range, so a World that set a
   * range in stons still reaches exactly as far as it says.
   */
  const brightness = (part.brightness ?? 1) * LAMP
  const range = part.range ?? 40

  /*
   * Switched off is a real light turned down, not an empty object.
   *
   * The applications: "A light that opens with `on: false` is also
   * built as a plain Object3D, so a script cannot turn it on;
   * intensity 0 would do." Right, and it is the difference between a
   * light being off and a light not existing - a script holding the
   * second one can set whatever it likes and nothing happens.
   *
   * **It costs a slot now**, and that is the trade rather than an
   * oversight: three.js compiles for the lights in the scene whether
   * they are burning or not, so one that can be switched on has to be
   * counted when the budget is handed out. See the caller.
   */
  const dark = part.on === false || brightness <= 0
  const lit = dark ? 0 : brightness

  const here: THREE.Object3D = !allowed ? new THREE.Object3D()
    : part.light === 'spot' ? new THREE.SpotLight(
      colour, lit, range, ((part.angle ?? 45) * Math.PI) / 180, 0.4, 1.4)
    : part.light === 'surface' ? new THREE.RectAreaLight(colour, lit, 4, 4)
    : new THREE.PointLight(colour, lit, range, 1.4)

  here.name = part.id ?? 'Light'

  /*
   * A spot and a panel both point somewhere. three.js aims a spot at a
   * target object rather than by rotation, so it gets one, parented to
   * itself so it travels with the part.
   */
  if (part.turn) {
    here.rotation.set(
      (part.turn[0] * Math.PI) / 180,
      (part.turn[1] * Math.PI) / 180,
      (part.turn[2] * Math.PI) / 180,
    )
  }
  /*
   * `.isSpotLight`, not `instanceof`. The engine is vendored into hosts
   * that resolve three.js themselves - the Workspace hit this three times
   * in one session - and two copies of three means every `instanceof`
   * against it answers false while the object is plainly the right thing.
   * The `is*` flags are there precisely for this and survive it.
   */
  const spot = here as THREE.SpotLight
  if (spot.isSpotLight) {
    spot.target.position.set(0, 0, -1)
    spot.add(spot.target)
  }

  return here
}

/**
 * Decides what falls, and builds the bodies.
 *
 * `anchored` left out means anchored. That is the quiet half of this and
 * the important one: every World saved before parts could fall said
 * nothing about it, and every one of them has to open exactly as it did.
 * Only a part that says `anchored: false` is let go.
 *
 * A welded group becomes **one** body carrying several meshes. The field
 * was written down rounds ago with nothing acting on it, and a welded
 * pair that fell apart the day physics arrived would make the promise
 * that it meant something a lie.
 */
function loosen(
  placed: { part: WorldPart; mesh: THREE.Object3D; solid: Solid | null }[],
  manifest: WorldManifest,
  solids: Solid[],
): Physics {
  const physics = new Physics()

  // A decal is a `WorldPart` too, and a picture on a wall does not fall
  // off it: it is part of the wall and moves when the wall does.
  const loose = placed.filter((one) => one.part.kind === 'box' && one.part.anchored === false)
  if (!loose.length) {
    physics.setStatics(solids)
    return physics
  }

  /*
   * Every part, not only the ones that fall.
   *
   * This is the fix the applications asked for. The old map held the
   * loose parts alone, so a weld naming an anchored part quietly dropped
   * it and the rest of the group fell anyway. Welding a thing to the
   * floor is the main reason anybody welds, and it did nothing.
   */
  const everyone = new Map<string, typeof placed[number]>()
  for (const one of placed) if (one.part.id) everyone.set(one.part.id, one)

  /*
   * Three ways to say the same thing, merged.
   *
   * `manifest.welds` is the list of lists the engine has always read.
   * `part.weld` is a group name per part, which is what the applications
   * write because it is far easier to author. `welded: true` on a group
   * welds everything inside it, which is how a vehicle is one thing.
   *
   * Union-find rather than three separate passes, because the three can
   * overlap: a part named in `welds` and also carrying a `weld` name has
   * to end up in **one** body, not two that fight over the same mesh.
   */
  const parent = new Map<string, string>()
  const find = (id: string): string => {
    let at = id
    while (parent.get(at) !== at) {
      const up = parent.get(at)
      if (up === undefined) { parent.set(at, at); return at }
      parent.set(at, parent.get(up) ?? up)
      at = parent.get(at)!
    }
    return at
  }
  const seed = (id: string) => { if (!parent.has(id)) parent.set(id, id) }
  const join = (a: string, b: string) => {
    seed(a); seed(b)
    const ra = find(a); const rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }

  for (const weld of manifest.welds ?? []) {
    for (let i = 1; i < weld.length; i += 1) join(weld[0], weld[i])
  }

  const named = new Map<string, string>()
  for (const one of placed) {
    if (one.part.kind !== 'box') continue
    const name = one.part.weld
    if (!name || !one.part.id) continue
    const first = named.get(name)
    if (first === undefined) named.set(name, one.part.id)
    else join(first, one.part.id)
  }

  /* `welded: true` on a group welds every part under it, however deep. */
  const weldWhole = (parts: WorldPart[], ids: string[]) => {
    for (const one of parts) {
      if (one.id) ids.push(one.id)
      if (one.kind === 'group') weldWhole(one.parts, ids)
      else if (one.kind === 'box') weldWhole(one.children ?? [], ids)
    }
  }
  const walk = (parts: WorldPart[]) => {
    for (const one of parts) {
      if (one.kind === 'group') {
        if (one.welded) {
          const ids: string[] = []
          weldWhole(one.parts, ids)
          for (let i = 1; i < ids.length; i += 1) join(ids[0], ids[i])
        }
        walk(one.parts)
      } else if (one.kind === 'box') walk(one.children ?? [])
    }
  }
  walk(manifest.blocks)

  /* The welded sets, by the id they settled on. */
  const sets = new Map<string, string[]>()
  for (const id of parent.keys()) {
    const root = find(id)
    const had = sets.get(root)
    if (had) had.push(id)
    else sets.set(root, [id])
  }

  /* The real, box-shaped members of a welded set. Ids naming nothing,
     and decals, are not members: a decal on a car must not nail it down. */
  const membersOf = (ids: string[]) => {
    const out: typeof placed = []
    for (const id of ids) {
      const one = everyone.get(id)
      if (one && one.part.kind === 'box') out.push(one)
    }
    return out
  }
  const anchors = (ids: string[]) => {
    const real = membersOf(ids)
    return real.length > 0
      && real.some((one) => one.part.kind === 'box' && one.part.anchored !== false)
  }

  const group = new Map<typeof loose[number], number>()
  const groups: (typeof loose)[] = []
  for (const ids of sets.values()) {
    /*
     * Anchored wins, and it wins over the whole set.
     *
     * A part is anchored unless it says `anchored: false`, so an id that
     * names nothing real cannot anchor a group by accident: it is not in
     * `everyone` and is skipped. Only real parts vote, and only parts,
     * because a decal welded to a car should not nail the car down.
     */
    const real = membersOf(ids)
    if (!real.length) continue
    if (anchors(ids)) continue

    const members = real.filter((one) => loose.includes(one))
    if (members.length < 2) continue
    const at = groups.length
    groups.push(members)
    for (const member of members) group.set(member, at)
  }

  /*
   * And whatever is welded to something anchored falls out here: it was
   * never put in a group, so it never becomes a body, so it stays in the
   * statics the controller walks on. Which is exactly what welding it to
   * the floor was supposed to mean.
   */
  const anchoredByWeld = new Set<typeof loose[number]>()
  for (const ids of sets.values()) {
    if (!anchors(ids)) continue
    for (const one of membersOf(ids)) if (loose.includes(one)) anchoredByWeld.add(one)
  }

  for (const one of loose) {
    if (group.has(one) || anchoredByWeld.has(one)) continue
    group.set(one, groups.length)
    groups.push([one])
  }

  for (const members of groups) {
    // Built from the meshes rather than from `at` and `size`, so a part
    // inside a turned group lands where it is drawn and not where its own
    // numbers say it is.
    const span = new THREE.Box3()
    for (const member of members) {
      member.mesh.updateWorldMatrix(true, false)
      span.union(new THREE.Box3().setFromObject(member.mesh))
    }
    if (span.isEmpty()) continue

    const at = span.getCenter(new THREE.Vector3())
    const half = span.getSize(new THREE.Vector3()).multiplyScalar(0.5)

    physics.add({
      part: members[0].part,
      pieces: members.map((member) => ({
        object: member.mesh,
        offset: member.mesh.position.clone().sub(at),
      })),
      half,
      at,
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      turn: new THREE.Quaternion(),
      /* However each piece was already turned. The tumble multiplies
         this rather than replacing it, so a part built at an angle keeps
         its angle while it rolls. */
      built: members.map((member) => member.mesh.quaternion.clone()),
      rest: half.clone(),
      /*
       * One collision box for the group, on the first member that has
       * one. The rest keep their own boxes out of the controller's way:
       * two boxes for one body means a person standing on a welded pair
       * is standing on whichever the loop reached first, at the height it
       * had before the thing fell.
       */
      solid: members.find((member) => member.solid)?.solid ?? null,
      asleep: false,
      still: 0,
      dropped: false,
    })

    for (const member of members) {
      if (!member.solid) continue
      const keeps = physics.bodies[physics.bodies.length - 1].solid === member.solid
      if (!keeps) {
        const at2 = solids.indexOf(member.solid)
        if (at2 >= 0) solids.splice(at2, 1)
      }
    }
  }

  // What a falling part lands on: everything that is not itself falling.
  const moving = new Set(physics.bodies.map((body) => body.solid))
  physics.setStatics(solids.filter((one) => !moving.has(one)))

  return physics
}

/** Turns a manifest into something in a scene. */
export function buildWorld(manifest: WorldManifest): BuiltWorld {
  const root = new THREE.Group()
  root.name = manifest.name
  const solids: Solid[] = []
  /** Every prompt in the World, with the node it hangs on. */
  const prompts: Placed[] = []
  const named = new Map<string, THREE.Object3D>()
  const partOf = new Map<THREE.Object3D, WorldPart>()

  /*
   * One geometry per shape and one material per combination, shared by every
   * part that wants them. A World of ten thousand bricks holds one brick.
   */
  const materials = new Map<string, THREE.Material>()

  /** How many are actually burning, against MOST_LIGHTS. */
  let lit = 0

  /** Every part that reached the scene, with its mesh and its solid. */
  const placed: { part: WorldPart; mesh: THREE.Object3D; solid: Solid | null }[] = []

  const place = (part: WorldPart, into: THREE.Object3D) => {
    if (part.kind === 'group') {
      const group = new THREE.Group()
      group.position.set(...part.at)
      if (part.turn) group.rotation.y = (part.turn * Math.PI) / 180
      into.add(group)
      partOf.set(group, part)
      if (part.id) named.set(part.id, group)
      for (const inside of part.parts) place(inside, group)
      return
    }

    // A decal is placed by its part, below, because it belongs to one.
    if (part.kind === 'decal') return

    /*
     * A prompt has nothing to draw.
     *
     * It still gets a node, because a script has to be able to find it
     * by name and because the Explorer has to be able to show it. What
     * it looks like on screen is the applications' HUD and stays
     * theirs; the engine's part is deciding which one you are near
     * enough to, which `Prompts` does.
     */
    if (part.kind === 'prompt') {
      const here = new THREE.Object3D()
      here.name = part.id ?? 'ProximityPrompt'
      into.add(here)
      partOf.set(here, part)
      if (part.id) named.set(part.id, here)
      prompts.push({ prompt: part, on: here })
      return
    }

    /*
     * A sound is not a shape. It is still somewhere: an empty that rides the
     * part it belongs to, so that whatever ends up making the noise has a
     * position to read and moves when the part moves.
     */
    if (part.kind === 'sound') {
      const here = new THREE.Object3D()
      here.name = part.id ?? 'Sound'
      into.add(here)
      partOf.set(here, part)
      if (part.id) named.set(part.id, here)
      return
    }

    /*
     * A script is a thing in the World without being a thing you can see.
     * It gets an empty where it sits so the tree, selection, grouping and
     * saving all work on it exactly as they do on everything else - and so
     * `script.Parent` means something when there is a runtime to ask.
     */
    if (part.kind === 'script') {
      const here = new THREE.Object3D()
      here.name = part.id ?? 'Script'
      into.add(here)
      partOf.set(here, part)
      if (part.id) named.set(part.id, here)
      return
    }

    if (part.kind === 'light') {
      /*
       * Past the budget a light is still in the tree, still selectable,
       * still saved - it simply is not burning. Dropping it would lose
       * somebody's work; drawing it would lose everybody's frame rate.
       */
      /*
       * Counted whether it is burning or not. A light that opens off is
       * a real light at intensity 0 now, so a script can switch it on -
       * and three.js has already compiled for it, so it was costing a
       * slot from the moment it was built. Counting only the lit ones
       * let a World of thirty-two off lamps turn them all on and go
       * over the budget it was given.
       */
      const here = lightFor(part, lit < MOST_LIGHTS)
      if (lit < MOST_LIGHTS) lit += 1
      into.add(here)
      partOf.set(here, part)
      if (part.id) named.set(part.id, here)
      return
    }

    const material = materialFor({
      // Already decided by the reader, which is where the default lives.
      colour: part.colour ?? PLAIN,
      material: part.material ?? 'plastic',
      transparency: part.transparency ?? 0,
      reflectance: part.reflectance ?? 0,
    }, materials)

    const shape = part.shape ?? 'box'
    const mesh = new THREE.Mesh(
      tiledGeometry(shape, part.size, TILES_PER_STON[part.material ?? 'plastic'] ?? 0),
      material,
    )
    mesh.position.set(...part.at)
    mesh.scale.set(...part.size)
    if (part.turn) mesh.rotation.y = (part.turn * Math.PI) / 180
    mesh.castShadow = true
    mesh.receiveShadow = true
    into.add(mesh)

    partOf.set(mesh, part)
    if (part.id) named.set(part.id, mesh)

    /*
     * Pictures, as things sitting on the part rather than as its material.
     *
     * Parenting is the whole point: a child of the part inherits the part's
     * scale, so resizing a wall resizes what is written on it. A material
     * cannot do that, and a material can hold one picture per face, and a
     * material cannot be selected, renamed or deleted in an Explorer.
     */
    /*
     * A holder for anything that must NOT take the part's size.
     *
     * `mesh.scale` is the part's size, so a child parented to the mesh
     * is stretched by it. For a decal that is the point - writing on a
     * wall stretches with the wall. For a part inside a part it is
     * wrong, and Staw's ask was explicit: placed from the parent's
     * middle, turned with it, not scaled by it.
     *
     * Made only when something needs it, so a World without nested
     * parts has exactly the tree it had before.
     */
    let holder: THREE.Object3D | null = null
    const holding = () => {
      if (holder) return holder
      holder = new THREE.Object3D()
      holder.name = `${part.id ?? 'Part'}:inside`
      /*
       * Inside the mesh, with the mesh's scale undone.
       *
       * The first version put the holder beside the mesh, which got
       * the geometry right and the behaviour wrong: the applications
       * move parts by name all the time, and `named` gives the mesh,
       * so moving a part left its children where they were. Their
       * words: "Please do it before we take nested parts."
       *
       * Parenting it to the mesh and inverting the scale fixes that
       * without changing what `named` returns. And it does not shear,
       * which is the thing to check rather than assume: the mesh's
       * matrix is T x Ry x S and the holder's is S-inverse, so the two
       * scales meet with no rotation between them and cancel exactly,
       * leaving T x Ry. A turned child inside a long thin parent comes
       * out square.
       */
      const [sx, sy, sz] = part.size
      holder.scale.set(
        1 / (Math.abs(sx) > 1e-6 ? sx : 1),
        1 / (Math.abs(sy) > 1e-6 ? sy : 1),
        1 / (Math.abs(sz) > 1e-6 ? sz : 1),
      )
      mesh.add(holder)
      return holder
    }

    /*
     * A seat gets its own prompt, made here rather than asked of the
     * person who placed it.
     *
     * Staw's rule for this project: build the thing, do not build a
     * skeleton of the thing. A `seat: true` that needed a hand-written
     * ProximityPrompt beside it to do anything would be a flag, not a
     * seat. `madeHere` marks it as the engine's own, so the engine knows
     * to sit somebody down when it fires and so it is never written back
     * into the World's file.
     */
    if (part.seat) {
      const sitHere = new THREE.Object3D()
      sitHere.name = `${part.id ?? 'Seat'}:sit`
      mesh.add(sitHere)
      prompts.push({
        on: sitHere,
        prompt: {
          kind: 'prompt', action: 'Sit', object: part.id ? undefined : 'Seat',
          key: 'KeyE', hold: 0, reach: 8, madeHere: 'seat',
        },
      })
    }

    for (const child of part.children ?? []) {
      if (child.kind === 'sound' || child.kind === 'light' || child.kind === 'script'
        || child.kind === 'prompt') {
        place(child, mesh)
        continue
      }
      // A part or a group inside a part: from the middle, turned with
      // it, and its own size rather than the parent's.
      if (child.kind === 'box' || child.kind === 'group') {
        place(child, holding())
        continue
      }
      const decal = child
      const picture = new THREE.Mesh(
        DECAL_FACE,
        new THREE.MeshStandardMaterial({
          transparent: true,
          opacity: 1 - (decal.transparency ?? 0),
          color: decal.colour ?? '#ffffff',
          // It sits on a surface, so it must win the depth test against it
          // without being pushed into the part behind.
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      )
      // Nothing to show until its picture arrives. On the mesh rather than
      // the material: hiding the material and revealing the mesh is two
      // different flags, and the picture never appears.
      picture.visible = false
      picture.name = decal.id ?? 'Decal'
      layDecal(picture, decal, part.size)
      mesh.add(picture)

      partOf.set(picture, decal)
      if (decal.id) named.set(decal.id, picture)
    }

    let solid: Solid | null = null
    if (part.solid) {
      // A group's transform is in here too, which is why this waits until
      // the mesh is in the scene rather than reading the numbers.
      mesh.updateWorldMatrix(true, false)
      const middle = new THREE.Vector3()
      const facing = new THREE.Quaternion()
      mesh.getWorldPosition(middle)
      mesh.getWorldQuaternion(facing)
      solid = {
        box: new THREE.Box3().setFromObject(mesh),
        // A truss is solid to walk into and climbable from any side. Its
        // bars are not each a solid: a tower would be hundreds of them.
        climb: part.shape === 'truss' ? true : undefined,
        /*
         * And the real shape beside it, so an anchored ramp is a ramp.
         * The box is the box around the turned part; these are the
         * part's own numbers, which is what the collider wants.
         */
        real: {
          shape: part.shape ?? 'box',
          at: middle,
          half: new THREE.Vector3(...part.size).multiplyScalar(0.5),
          turn: facing,
        },
      }
      solids.push(solid)
    }

    // Kept so the physics pass below can find what it is allowed to drop.
    placed.push({ part, mesh, solid })
  }

  for (const part of manifest.blocks) place(part, root)

  const physics = loosen(placed, manifest, solids)

  const solidOf = new Map<THREE.Object3D, Solid>()
  for (const one of placed) if (one.solid) solidOf.set(one.mesh, one.solid)

  return { manifest, group: root, solids, named, partOf, solidOf, prompts, physics }
}

/**
 * Puts the models on.
 *
 * A separate pass for the same reason the pictures are: a World appears and
 * then its models arrive, rather than a blank screen while a megabyte of
 * geometry is fetched. A part that names a model keeps its shape until the
 * model is there, and keeps it for ever if the model never comes.
 *
 * The loaded geometry is scaled into the part's box, so a model resizes with
 * the same gizmo as everything else and a decal on it still lands on the
 * face it was put on. The part keeps its own material: a Kobblon part is
 * coloured by its part, which is what makes a hundred of the same model in a
 * hundred colours one download.
 */
/**
 * Asking for the same thing twice, once.
 *
 * Both passes below used to call `resolveAsset` and then a loader once per
 * part. Twenty parts wearing one Decal meant twenty resolves, twenty
 * downloads and twenty textures on the card for one picture - and a World
 * is mostly parts sharing a handful of pictures, so that was nearly all of
 * the work. Per-part textures would have multiplied it again.
 *
 * So each id is resolved once and each address loaded once, and every part
 * that asked waits on the same promise. Failures are remembered too: a
 * Decal that has been deleted should be asked for once, not once per part.
 */
function askOnce<T>(work: (key: string) => Promise<T>) {
  const seen = new Map<string, Promise<T>>()
  return (key: string) => {
    const already = seen.get(key)
    if (already) return already
    const fresh = work(key)
    seen.set(key, fresh)
    return fresh
  }
}

/**
 * Puts the models on.
 *
 * A separate pass for the same reason decals are: building a World does not
 * wait for the network, so a World appears and then its models arrive.
 *
 * Reads glTF and OBJ, through the same `loadMesh` the upload card and the
 * item page use. It used to reach for `GLTFLoader` directly, which meant a
 * World could name an OBJ that Kobblon had happily accepted and then draw
 * it as a plain box.
 */
export async function applyMeshes(
  built: BuiltWorld,
  resolveAsset?: (id: string) => Promise<string | null>,
  /*
   * Whether the World these are for is still the one on screen. A model can
   * take a while to arrive, and a player who has already left for another
   * World should not have this one's geometry written into objects nothing
   * is looking at.
   */
  stillWanted: () => boolean = () => true,
) {
  if (!resolveAsset) return

  const address = askOnce((id: string) => resolveAsset(id).catch(() => null))

  /*
   * The finished geometry, shared. Every part of the same model gets the
   * same squeezed-into-a-unit-box geometry, because the squeeze depends
   * only on the model - the part's own scale is applied afterwards by the
   * object's transform, not baked in here.
   */
  const shape = askOnce(async (url: string) => {
    const model = await loadMesh(url).catch(() => null)
    if (!model) return null

    /*
     * Everything in the file as one geometry, in the file's own space,
     * and then squeezed into the unit box the part's scale expands. A
     * model that came out of Blender at two hundred units tall and one
     * that came out at 0.4 both end up the size of the part, which is the
     * only behaviour a person placing one expects.
     */
    const pieces: THREE.BufferGeometry[] = []
    model.updateMatrixWorld(true)
    model.traverse((one) => {
      const mesh = one as THREE.Mesh
      if (!mesh.isMesh) return
      const piece = mesh.geometry.clone()
      piece.applyMatrix4(mesh.matrixWorld)
      pieces.push(piece)
    })
    releaseMesh(model)
    if (!pieces.length) return null

    const whole = mergeGeometries(pieces)
    for (const piece of pieces) piece.dispose()
    if (!whole) return null

    whole.computeBoundingBox()
    const box = whole.boundingBox!
    const span = new THREE.Vector3()
    box.getSize(span)
    const middle = new THREE.Vector3()
    box.getCenter(middle)

    whole.translate(-middle.x, -middle.y, -middle.z)
    whole.scale(
      1 / Math.max(span.x, 1e-6),
      1 / Math.max(span.y, 1e-6),
      1 / Math.max(span.z, 1e-6),
    )
    if (!whole.attributes.normal) whole.computeVertexNormals()

    return whole
  })

  const skin = askOnce(async (url: string) => {
    const picture = await new THREE.TextureLoader().loadAsync(url).catch(() => null)
    if (!picture) return null
    picture.flipY = false
    picture.colorSpace = THREE.SRGBColorSpace
    return picture
  })

  const jobs: Promise<void>[] = []

  for (const [object, part] of built.partOf) {
    if (part.kind !== 'box' || !part.mesh) continue
    const mesh = object as THREE.Mesh

    jobs.push((async () => {
      /*
       * The model and its picture are fetched together rather than one
       * after the other. They do not depend on each other, and a World full
       * of textured MeshParts would otherwise take twice as many round
       * trips as it needs.
       */
      const [modelUrl, textureUrl] = await Promise.all([
        address(part.mesh!),
        part.texture ? address(part.texture) : Promise.resolve(null),
      ])
      if (!modelUrl) return

      const [whole, picture] = await Promise.all([
        shape(modelUrl),
        textureUrl ? skin(textureUrl) : Promise.resolve(null),
      ])
      if (!whole || !stillWanted()) return

      mesh.geometry = whole

      /*
       * The part's own Decal, if it named one. Absent means the mesh keeps
       * whatever it already had, which is the per-mesh default the site
       * resolved when the World was written - an override, not a
       * replacement.
       *
       * The texture is shared between every part using it, so the material
       * is not: writing `map` onto a material two parts happen to share
       * would dress both.
       */
      if (picture) {
        const worn = (mesh.material as THREE.MeshStandardMaterial).clone()
        worn.map = picture
        worn.needsUpdate = true
        mesh.material = worn
      }
    })())
  }

  await Promise.all(jobs)
}

/**
 * Puts the pictures on.
 *
 * A separate pass because a decal has to be fetched and building a World does
 * not wait for the network: a World appears, then its pictures arrive. An
 * editor calls this too, with its own resolver, so a decal shows before it
 * has been published.
 */
export async function applyDecals(
  built: BuiltWorld,
  resolveAsset?: (id: string) => Promise<string | null>,
  /** Whether the World these are for is still the one on screen. */
  stillWanted: () => boolean = () => true,
) {
  if (!resolveAsset) return

  const loader = new THREE.TextureLoader()
  loader.setCrossOrigin('anonymous')

  const address = askOnce((id: string) => resolveAsset(id).catch(() => null))

  /*
   * One download per picture, however many parts wear it.
   *
   * Shared as the loaded texture rather than as the finished one, because
   * `repeat` is a property of the texture object: two parts wearing one
   * picture at different tile counts would otherwise overwrite each other,
   * last one winning, and the wrong part would end up tiled. So a part that
   * tiles clones - which shares the uploaded image, the expensive half -
   * and a part that does not use the shared texture as it stands.
   */
  const download = askOnce(async (url: string) => {
    const image = await loader.loadAsync(url).catch(() => null)
    if (!image) return null
    image.colorSpace = THREE.SRGBColorSpace
    return image
  })

  const jobs: Promise<void>[] = []

  for (const [object, part] of built.partOf) {
    if (part.kind !== 'decal') continue
    const picture = object as THREE.Mesh

    jobs.push((async () => {
      /*
       * An id is whatever the Catalog calls a thing. That is a content tag
       * like IMG-1070 on the site, and a row's uuid underneath, and the
       * engine takes either: resolving one is the client's business, and the
       * client is the only thing that knows which it has.
       */
      const url = await address(part.picture)
      if (!url) return

      const shared = await download(url)
      if (!shared || !stillWanted()) return

      /*
       * A Texture is a decal that repeats. Without a count the picture is
       * laid once and clamped, which is a decal; with one it tiles, and
       * clamping has to be turned off or the edge pixel smears instead of
       * the picture starting again.
       */
      const [across, up] = part.repeat ?? [1, 1]
      const tiles = across !== 1 || up !== 1
      const image = tiles ? shared.clone() : shared
      if (tiles) {
        image.needsUpdate = true
        image.wrapS = THREE.RepeatWrapping
        image.wrapT = THREE.RepeatWrapping
        image.repeat.set(Math.max(across, 0.001), Math.max(up, 0.001))
      }

      const material = picture.material as THREE.MeshStandardMaterial
      material.map = image
      material.needsUpdate = true

      /*
       * Only now is the picture's shape known, so only now can it be fitted.
       * The part's scale is on the parent mesh, which is where the stretch
       * this undoes comes from.
       */
      /*
       * The picture's own proportions are no longer anybody's business:
       * it covers the face it is on. This still re-lays it, because a
       * decal is hidden until its picture arrives.
       */
      const size = (picture.parent?.scale.toArray() ?? [1, 1, 1]) as Vec3
      layDecal(picture, part, size)
      // Nothing was shown while it loaded, rather than a blank white square.
      picture.visible = true
    })())
  }

  await Promise.all(jobs)
}
/** The old name, while anything still says it. */
export const buildExperience = buildWorld
