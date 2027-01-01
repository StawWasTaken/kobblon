import * as THREE from 'three'
import type { Material } from './materials'

/**
 * What a material looks like.
 *
 * Materials that differ only in how shiny they are are coloured boxes with
 * different highlights. A material reads as itself because of the pattern on
 * it: brick is brick because you can see the courses.
 *
 * Two kinds of pattern, for two different reasons:
 *
 * - **Pictures**, for the materials whose whole point is a surface somebody
 *   recognises: grass, stons, brick, wood, planks. Drawing convincing grass
 *   on a canvas is a losing game, and these were made for Kobblon rather
 *   than taken from a texture site, so there is no licence to honour.
 * - **Drawn on a canvas**, for the rest. Sand, concrete and plastic are a
 *   noise and a direction, they cost nothing to download and there is no
 *   seam to get wrong.
 *
 * Glass carries no pattern at all, and that is the right answer for it: a
 * pane reads as a pane because you can see through it.
 *
 * Either way a pattern is greyscale and multiplies the colour the creator
 * chose, so brick in Kobblon blue is still recognisably brick.
 */

/**
 * Where the picture patterns are served from.
 *
 * The website serves them from its own `public`. An application shipping the
 * engine has its own copy on disk and says so once, at start up, rather than
 * every material asking where it is.
 */
let base = '/engine/textures/'

export function setTextureBase(where: string) {
  base = where.endsWith('/') ? where : `${where}/`
  // Anything already handed out was fetched from the old place.
  for (const [material, texture] of loaded) {
    texture?.dispose()
    loaded.delete(material)
  }
  for (const [material, texture] of bumps) {
    texture?.dispose()
    bumps.delete(material)
  }
}

export const PICTURED: Material[] = [
  'grass', 'stons', 'brick', 'cobble', 'wood', 'planks', 'plate', 'metal',
  'pebble', 'slate', 'marble', 'sand', 'concrete',
]

/** A repeatable random, so a pattern is the same every time it is drawn. */
function seeded(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 0x100000000
  }
}

const SIZE = 256

function sheet() {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const paint = canvas.getContext('2d')!
  paint.fillStyle = '#ffffff'
  paint.fillRect(0, 0, SIZE, SIZE)
  return { canvas, paint }
}

/** Grey, where 1 is the colour untouched and 0 is black. */
const grey = (level: number, alpha = 1) => {
  const at = Math.round(THREE.MathUtils.clamp(level, 0, 1) * 255)
  return `rgba(${at}, ${at}, ${at}, ${alpha})`
}

/** Speckle, drawn with wrap-around so the edges meet. */
function speckle(
  paint: CanvasRenderingContext2D,
  random: () => number,
  count: number,
  radius: number,
  dark: number,
) {
  for (let i = 0; i < count; i += 1) {
    const x = random() * SIZE
    const y = random() * SIZE
    const r = radius * (0.5 + random())
    paint.fillStyle = grey(1 - dark * random(), 0.5)
    for (const [ox, oy] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]]) {
      paint.beginPath()
      paint.arc(x + ox, y + oy, r, 0, Math.PI * 2)
      paint.fill()
    }
  }
}

const patterns: Partial<Record<Material, () => HTMLCanvasElement>> = {
  /*
   * Rubber borrows plastic's, and that is not laziness.
   *
   * Both want the same thing from a pattern: enough to stop a flat face
   * reading as a hole, and nothing anybody could name. What tells them
   * apart is `LOOKS`, where one answers light and the other does not.
   * Drawing rubber a pattern of its own would be inventing a surface to
   * justify a second canvas.
   */
  rubber() {
    return patterns.plastic!()
  },
  /*
   * Glazed squares with grout between them.
   *
   * Geometry, which is the half of this job a canvas does without
   * embarrassing itself. A drawn leaf looks drawn; a drawn straight
   * line is just a straight line. Each tile is shaded a hair
   * differently so a wall of them does not read as graph paper.
   */
  tile() {
    const { canvas, paint } = sheet()
    const random = seeded(71)
    const across = 4
    const cell = SIZE / across
    const grout = 5
    paint.fillStyle = grey(0.64)
    paint.fillRect(0, 0, SIZE, SIZE)
    for (let y = 0; y < across; y += 1) {
      for (let x = 0; x < across; x += 1) {
        paint.fillStyle = grey(0.93 + random() * 0.07)
        paint.fillRect(
          x * cell + grout / 2, y * cell + grout / 2, cell - grout, cell - grout,
        )
      }
    }
    // Enough grain that a glazed face is not a flat colour.
    speckle(paint, random, 500, 1.4, 0.04)
    return canvas
  },

  /*
   * Threads over and under, which is all a weave is.
   *
   * The checker is the weave: every other square runs one way. Two
   * passes, one per direction, so the crossings land where they should
   * rather than one set always sitting on top.
   */
  fabric() {
    const { canvas, paint } = sheet()
    const random = seeded(113)
    const thread = 16
    const across = SIZE / thread
    paint.fillStyle = grey(0.62)
    paint.fillRect(0, 0, SIZE, SIZE)
    for (let y = 0; y < across; y += 1) {
      for (let x = 0; x < across; x += 1) {
        const over = (x + y) % 2 === 0
        paint.fillStyle = grey(over ? 0.96 : 0.8)
        // A hair short, so the gap between threads stays visible.
        paint.fillRect(x * thread + 1, y * thread + 1, thread - 2, thread - 2)
      }
    }
    speckle(paint, random, 1400, 1.1, 0.07)
    return canvas
  },

  /*
   * Flutes and fibre.
   *
   * The ridges inside corrugated board, seen through the face of it. A
   * sine rather than drawn lines, because the whole point is that the
   * light rolls across it instead of stepping.
   */
  cardboard() {
    const { canvas, paint } = sheet()
    const random = seeded(199)
    const period = 32
    for (let x = 0; x < SIZE; x += 1) {
      const along = Math.sin((x / period) * Math.PI * 2)
      paint.fillStyle = grey(0.84 + along * 0.1)
      paint.fillRect(x, 0, 1, SIZE)
    }
    // Paper fibre, long and faint, lying across the flutes.
    for (let i = 0; i < 700; i += 1) {
      const x = random() * SIZE
      const y = random() * SIZE
      paint.strokeStyle = grey(0.8 + random() * 0.15, 0.35)
      paint.lineWidth = 1
      paint.beginPath()
      paint.moveTo(x, y)
      paint.lineTo(x + 4 + random() * 10, y + (random() - 0.5) * 2)
      paint.stroke()
    }
    return canvas
  },

  /*
   * Open cells, big and soft.
   *
   * Foam is the one of these five with no direction at all, so it is
   * noise at two sizes and nothing else: large cells to read as foam,
   * fine grain so the large ones do not look like bubbles painted on.
   */
  foam() {
    const { canvas, paint } = sheet()
    const random = seeded(233)
    paint.fillStyle = grey(0.97)
    paint.fillRect(0, 0, SIZE, SIZE)
    /*
     * Three sizes, and deeper than the first attempt.
     *
     * At a sixth of a shade the cells were there and invisible: beside
     * plastic it read as plastic, which is the same failure `ston2`
     * had. Foam has to be obviously pitted or it is not worth having.
     */
    speckle(paint, random, 120, 11, 0.42)
    speckle(paint, random, 420, 5, 0.3)
    speckle(paint, random, 1500, 2, 0.18)
    return canvas
  },

  /*
   * Matted fibre, pressed flat.
   *
   * Felt is not woven, which is the whole difference between it and
   * `fabric`: short fibres in every direction with no grid under them.
   * Drawn as strokes at random angles rather than as speckle, because
   * speckle reads as dust and this has to read as matted.
   */
  felt() {
    const { canvas, paint } = sheet()
    const random = seeded(307)
    // A darker bed than the fibres, so the fibres are what you see.
    paint.fillStyle = grey(0.72)
    paint.fillRect(0, 0, SIZE, SIZE)
    paint.lineWidth = 1
    for (let i = 0; i < 6000; i += 1) {
      const x = random() * SIZE
      const y = random() * SIZE
      const angle = random() * Math.PI * 2
      const long = 2 + random() * 5
      paint.strokeStyle = grey(0.62 + random() * 0.38, 0.62)
      // Drawn five times so a fibre crossing the edge comes back in.
      for (const [ox, oy] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]]) {
        paint.beginPath()
        paint.moveTo(x + ox, y + oy)
        paint.lineTo(x + ox + Math.cos(angle) * long, y + oy + Math.sin(angle) * long)
        paint.stroke()
      }
    }
    return canvas
  },

  plastic() {
    const { canvas, paint } = sheet()
    const random = seeded(29)
    paint.fillStyle = grey(0.985)
    paint.fillRect(0, 0, SIZE, SIZE)
    // Almost nothing: enough to stop a flat face reading as a hole.
    speckle(paint, random, 900, 1.6, 0.05)
    return canvas
  },
}

/**
 * How many times a pattern repeats across one ston.
 *
 * This is the number that decides whether a World looks right. A pattern
 * stretched to fit a part says how big the part is instead of what it is made
 * of, and a wall of four bricks beside a wall of four hundred is what makes a
 * World look wrong without anybody being able to say why.
 */
export const TILES_PER_STON: Record<Material, number> = {
  /*
   * Halved twice on the way out, and put back where they were on the way
   * in: at a quarter of these numbers a brick was the size of a door and
   * a cobble was a boulder. Grass is the exception and stays where the
   * halving left it, because a lawn is the one surface that wants to be
   * big enough to read as ground rather than as a pattern.
   */
  brick: 0.2,
  cobble: 0.18,
  wood: 0.14,
  planks: 0.112,
  metal: 0.14,
  plate: 0.18,
  grass: 0.05,
  sand: 0.14,
  pebble: 0.2,
  slate: 0.12,
  marble: 0.112,
  concrete: 0.14,
  plastic: 0.12,
  /** Nothing on it, so nothing to repeat. */
  smooth: 0,
  /*
   * A quarter of a tile per ston, and the picture holds four across, which
   * puts exactly one ston on every ston. That is the whole point of the
   * material: a part's size can be counted by looking at it.
   */
  stons: 0.25,
  glass: 0,
  neon: 0,
  /** The same fine speckle as plastic, at the same size. */
  rubber: 0.12,
  /** Four tiles across the picture, so a tile is about a third of a ston. */
  tile: 0.15,
  fabric: 0.3,
  felt: 0.25,
  cardboard: 0.14,
  foam: 0.2,
  /** Nothing on them, so nothing to repeat. */
  chrome: 0,
  ice: 0,
}

const loaded = new Map<Material, THREE.Texture | null>()
const pictures = new THREE.TextureLoader()

/**
 * How many samples a pattern gets when you look along it.
 *
 * Staw, on wood, planks and bricks: "it just does weird stuff". A floor
 * seen at a grazing angle is the case: across one screen pixel the
 * texture covers a long thin strip, and without enough samples the card
 * picks a blurrier mip and smears the grain into hairlines. It reads as
 * the pattern being wrong rather than as the sampling being cheap.
 *
 * Four was hardcoded. Cards do sixteen.
 *
 * Kept as a value that is **asked for at the moment of use**, and
 * pushed back over everything already made when it changes, because the
 * number comes from a renderer that may not exist when the first
 * texture is drawn. Reading it once at module load is this project's
 * oldest trap, and it would have presented as the first World of a
 * session looking worse than the second.
 */
let anisotropy = 4

/** Every pattern handed out so far, so a later answer reaches them. */
const dressed = new Set<THREE.Texture>()

/**
 * Tells the textures what the card can actually do.
 *
 * The engine calls this with `renderer.capabilities.getMaxAnisotropy()`
 * once it has a renderer. Anything drawn before then is corrected.
 */
export function setTextureQuality(most: number) {
  const want = Math.max(1, Math.min(16, Math.floor(most) || 1))
  if (want === anisotropy) return
  anisotropy = want
  for (const texture of dressed) {
    texture.anisotropy = want
    texture.needsUpdate = true
  }
}

/** Everything a pattern needs whether it was drawn or fetched. */
function dress(texture: THREE.Texture) {
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = anisotropy
  /*
   * Said rather than left to the default. The sheets are 256 and a power
   * of two, so three.js makes mipmaps for them - but a fetched picture
   * need not be, and a pattern with no mipmaps at this size is the
   * shimmering that looks like the material is broken.
   */
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  dressed.add(texture)
  return texture
}

/**
 * How far the surface stands out of the face, per material.
 *
 * The normal map says which way the surface points; this says how much to
 * believe it. A stud stands proud of a part and a polished slab barely
 * does, and the difference between them is what stops every material
 * looking like the same lumpy rubber.
 */
const RELIEF: Partial<Record<Material, number>> = {
  stons: 1,
  cobble: 0.95,
  plate: 0.9,
  pebble: 0.85,
  /*
   * Eased, with the ink. These three are drawn rather than
   * photographed, so a hard outline in the picture and a sharp normal
   * in the bump land on the same pixel and the groove goes black.
   * Staw: "it looks like the textures have HEAVY strokes". The art is
   * softened in tools/engine/soften.py; this is the other half.
   */
  brick: 0.55,
  planks: 0.5,
  grass: 0.6,
  slate: 0.55,
  sand: 0.5,
  wood: 0.3,
  marble: 0.25,
  concrete: 0.45,
  metal: 0.2,
  /*
   * The drawn ones. Until now a drawn material got no bump at all, so
   * every one of them caught light like paper next to thirteen
   * photographs that did not. That is most of why `ston2` read as
   * wrong: not the drawing, the flatness beside its neighbours.
   *
   * These are the one case where the height is not a guess, because
   * the pattern was drawn here and dark really does mean lower. So the
   * normals are worked out from the pattern itself, below.
   */
  tile: 0.7,
  cardboard: 0.6,
  fabric: 0.55,
  felt: 0.5,
  foam: 0.8,
  rubber: 0.15,
  plastic: 0.1,
}

/**
 * A drawn pattern, read as a height, turned into the directions a
 * surface points.
 *
 * For a photograph this has to be done ahead of time and carefully,
 * because a photograph's brightness is not its height: a pale stone and
 * a lit stone look the same to it. For something drawn on this canvas
 * it is simply true, because the drawing put the dark where the dip is.
 *
 * Sampled with wrap-around, so the normals tile exactly as the pattern
 * does and a wall has no seam down it.
 */
function normalsFrom(height: HTMLCanvasElement) {
  const from = height.getContext('2d')!.getImageData(0, 0, SIZE, SIZE).data
  const { canvas, paint } = sheet()
  const into = paint.createImageData(SIZE, SIZE)
  // Red is enough: the pattern is grey, so the three agree.
  const at = (x: number, y: number) =>
    from[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4] / 255

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const dx = at(x + 1, y) - at(x - 1, y)
      const dy = at(x, y + 1) - at(x, y - 1)
      /*
       * How steep to call a given step in brightness. Too high and
       * every material is corrugated iron; this is the number that was
       * looked at rather than reasoned about.
       */
      const steep = 2.4
      let nx = -dx * steep
      let ny = -dy * steep
      let nz = 1
      const long = Math.hypot(nx, ny, nz)
      nx /= long; ny /= long; nz /= long
      const i = (y * SIZE + x) * 4
      into.data[i] = Math.round((nx * 0.5 + 0.5) * 255)
      // Green is up in a normal map, and y runs down a canvas.
      into.data[i + 1] = Math.round((-ny * 0.5 + 0.5) * 255)
      into.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255)
      into.data[i + 3] = 255
    }
  }
  paint.putImageData(into, 0, 0)
  return canvas
}

const bumps = new Map<Material, THREE.Texture | null>()

/**
 * The bumps for a material: the same picture read as a height, worked out
 * ahead of time by tools/engine/bumps.py.
 *
 * This is the whole reason a brick wall looks like brick rather than like a
 * photograph of brick stuck to a flat face. Without it every surface in a
 * World catches light identically, which is what makes a blocky World look
 * like paper.
 */
export function bumpFor(material: Material): THREE.Texture | null {
  if (bumps.has(material)) return bumps.get(material) ?? null
  if (!RELIEF[material]) {
    bumps.set(material, null)
    return null
  }

  // Drawn here, so its height is known rather than guessed at.
  const draw = patterns[material]
  if (!PICTURED.includes(material) && draw) {
    const texture = dress(new THREE.CanvasTexture(normalsFrom(draw())))
    texture.colorSpace = THREE.NoColorSpace
    bumps.set(material, texture)
    return texture
  }
  if (!PICTURED.includes(material)) {
    bumps.set(material, null)
    return null
  }

  const texture = dress(pictures.load(`${base}${material}-bump.webp`))
  // A normal map is directions, not colour, and must not be gamma corrected.
  texture.colorSpace = THREE.NoColorSpace
  bumps.set(material, texture)
  return texture
}

/* ------------------------------------------------------- height maps */

/**
 * How deep a surface reads, for the parallax step, as a fraction of a
 * tile.
 *
 * Not `RELIEF`. That says how much to believe the normal map, which is
 * about how sharply the surface catches light. This says how far the
 * eye should slide across the texture when you look along it, which is
 * about how deep the hollows are. A brick wall catches light softly and
 * is genuinely deep; marble catches light softly and is flat.
 *
 * Kept small on purpose. Parallax on a box breaks down at a grazing
 * angle, and the depth is what decides where that happens: past about
 * 0.06 the mortar lines start swimming when you walk along a wall.
 */
const DEPTH: Partial<Record<Material, number>> = {
  /*
   * Measured by the studio off their own files, not guessed here.
   *
   * Each column of their table: how much of one tile the full nought
   * to 255 of that file is worth. They were stretched individually to
   * fill the greys, so there is no one number for the set, and the
   * ones that look contrasty are not the deep ones. Marble has strong
   * contrast only because it was stretched; it is the shallowest
   * surface there is.
   *
   * These are their depth multiplied by RELIEF, which is what they
   * asked for, so the parallax and the light agree about how deep a
   * surface is instead of arguing.
   */
  stons: 0.0815,
  plate: 0.0639,
  pebble: 0.0492,
  cobble: 0.0505,
  brick: 0.0325,
  planks: 0.0270,
  slate: 0.0257,
  metal: 0.0128,
  concrete: 0.0113,
  sand: 0.0112,
  grass: 0.0061,
  wood: 0.0052,
  marble: 0.0019,
}


const heights = new Map<Material, THREE.Texture | null>()

/** How deep to push this surface, 0 for no parallax at all. */
export function depthFor(material: Material) {
  return parallaxOn ? (DEPTH[material] ?? 0) : 0
}

/*
 * Off, and it has to stay off until the shader is right.
 *
 * The parallax step in `parallax.ts` compiles, runs, and visibly
 * wrecks a stone wall: the panels shred into noise and the relief
 * goes with them. Four causes were found and fixed and it is still
 * wrong, so this is not a flag waiting to be flipped, it is unfinished
 * work parked where the next person can pick it up.
 *
 * What was found and fixed, so nobody re-finds it:
 *
 * - `vNormal` is declared after `<common>`, so a patch injected there
 *   cannot read it. The face normal comes from the position
 *   derivatives instead.
 * - `vMapUv` is a varying and varyings are read-only, so it cannot be
 *   assigned. The moved UV goes in its own variable and a `#define`
 *   redirects the later chunks.
 * - a texture read inside the ray loop has no usable derivatives,
 *   because neighbouring fragments take different numbers of steps.
 *   Every read takes gradients taken once, outside the loop.
 * - three.js's own `map` and `normalMap` reads needed the same
 *   gradients, which meant resolving those two chunks by hand rather
 *   than leaving them as `#include`.
 *
 * What was ruled out: the depth. It is as wrong at a tenth of it.
 *
 * `tools/site/parallax-preview.html` is the comparison, a wall seen
 * along its length with `?off` for the current renderer.
 */
let parallaxOn = false

/**
 * Turn the parallax step on, for whoever finishes it.
 *
 * The depth is part of the material's cache key, so this makes the
 * next caller a different material rather than handing back one built
 * under the old setting.
 */
export function setParallax(on: boolean) { parallaxOn = on }

export function parallaxWanted() { return parallaxOn }

/**
 * The height field for a surface, or null.
 *
 * A height map is a greyscale depth, not a direction and not a colour,
 * so like the normal map it must not be gamma corrected. Only the
 * photographed materials have one; the drawn ones get their relief from
 * the pattern itself and have no depth to read.
 */
export function heightFor(material: Material): THREE.Texture | null {
  if (heights.has(material)) return heights.get(material) ?? null
  if (!PICTURED.includes(material) || !DEPTH[material]) {
    heights.set(material, null)
    return null
  }
  const texture = dress(pictures.load(`${base}${material}-height.webp`))
  texture.colorSpace = THREE.NoColorSpace
  heights.set(material, texture)
  return texture
}

/** How much of the bump to believe, for whoever is building the material. */
export function reliefFor(material: Material) {
  return RELIEF[material] ?? 0
}

/**
 * The pattern for a material, made once and then handed out.
 *
 * A picture is returned before it has arrived: three.js hands back the
 * texture immediately and fills it in when the file lands, so a World is
 * standing while its surfaces are still loading rather than after.
 */
export function textureFor(material: Material): THREE.Texture | null {
  if (loaded.has(material)) return loaded.get(material) ?? null

  if (PICTURED.includes(material)) {
    const texture = dress(pictures.load(`${base}${material}.webp`))
    loaded.set(material, texture)
    return texture
  }

  const draw = patterns[material]
  if (!draw || typeof document === 'undefined') {
    loaded.set(material, null)
    return null
  }

  const texture = dress(new THREE.CanvasTexture(draw()))
  loaded.set(material, texture)
  return texture
}
