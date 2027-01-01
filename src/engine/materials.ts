import * as THREE from 'three'
import { bumpFor, depthFor, heightFor, reliefFor, textureFor } from './textures'
import { addParallax } from './parallax'

/**
 * What a part is made of.
 *
 * An enum rather than a texture library, on purpose: a creator picks from a
 * list they can hold in their head, every World costs the same to load, and
 * nothing here has to be moderated. A material decides how a colour responds
 * to light, and the colour stays the creator's.
 */
export type Material =
  | 'smooth' | 'plastic' | 'rubber' | 'foam' | 'stons' | 'wood' | 'planks'
  | 'cardboard' | 'metal' | 'plate' | 'chrome' | 'brick' | 'tile'
  | 'cobble' | 'grass' | 'sand' | 'pebble' | 'slate' | 'marble'
  | 'concrete' | 'fabric' | 'felt' | 'glass' | 'ice' | 'neon'

export const MATERIALS: Material[] = [
  'smooth', 'plastic', 'rubber', 'foam', 'stons', 'wood', 'planks',
  'cardboard', 'metal', 'plate', 'chrome', 'brick', 'tile', 'cobble',
  'grass', 'sand', 'pebble', 'slate', 'marble', 'concrete', 'fabric',
  'felt', 'glass', 'ice', 'neon',
]

/**
 * What a material looks like when nobody has chosen a colour.
 *
 * Staw, on wood, planks and bricks: "it just does weird stuff". This is
 * it, and it is not the sampling or the tiling. **Every picture in this
 * set is greyscale** - measured, saturation 0.0 across all thirteen -
 * because a pattern multiplies the colour the creator chose, so brick
 * in Kobblon blue is still recognisably brick. That part is right and
 * stays.
 *
 * What was wrong is the other half: a part with no colour fell back to
 * `#6c7080`, a slate blue, for every material alike. So picking wood
 * gave blue-grey grain, picking brick gave blue-grey bricks, and the
 * only way to get wood-coloured wood was to know to go and set a brown.
 * A material that has a real colour in the world now brings it.
 *
 * Nothing here applies when the creator has chosen a colour. These are
 * only the fallback, and the ones with no natural colour of their own -
 * plastic, smooth, glass, neon, and `stons`, which is a ruler rather
 * than a surface - keep the slate blue on purpose.
 */
export const TINTS: Partial<Record<Material, string>> = {
  wood: '#9b6a43',
  planks: '#a87f54',
  brick: '#a65a47',
  cobble: '#8a8782',
  slate: '#5e6670',
  marble: '#e6e4de',
  concrete: '#9a978f',
  metal: '#b3b7bc',
  plate: '#9da2a7',
  grass: '#6ba23f',
  sand: '#d5bf89',
  pebble: '#9b958b',
  rubber: '#3a3c3f',
  chrome: '#d8dce0',
  ice: '#bcd8e4',
  tile: '#cfd4d6',
  fabric: '#8d8f94',
  cardboard: '#b08a5e',
  foam: '#ded9cf',
  felt: '#7a7d86',
}

/** The slate blue a part is when nothing else decides. */
export const PLAIN = '#6c7080'

type Look = {
  roughness: number
  metalness: number
  /** Lifts the colour so a material reads without a texture behind it. */
  emissive?: number
  /** What the material does on its own, before a part asks for it. */
  transparency?: number
}

/*
 * Numbers chosen by looking at them, not by copying a reference chart: these
 * have to tell each other apart at a glance on a blocky avatar's world, which
 * is a different job from being physically right.
 */
const LOOKS: Record<Material, Look> = {
  /*
   * Plastic with nothing on it. Not an oversight: a clean face is a thing
   * somebody wants, and the way to get it is a material that says so rather
   * than a texture everybody has to remember to turn off.
   */
  smooth: { roughness: 0.38, metalness: 0 },
  plastic: { roughness: 0.55, metalness: 0 },
  /*
   * Plastic that has given up shining.
   *
   * The same speckle underneath and nothing else, because rubber has no
   * pattern anybody could name: it is a tyre, a mat, a grip, and what
   * makes it read is that light does not come back off it. Fully rough
   * and fully not metal, which is the only corner of this table nothing
   * else was in.
   */
  rubber: { roughness: 1, metalness: 0 },
  /** Open cells. Rougher than rubber is not possible, so: lighter and softer. */
  foam: { roughness: 1, metalness: 0 },
  /*
   * Plastic with a ston on every ston.
   *
   * The same plastic underneath, and a surface you can count. A part made of
   * this says how big it is without anybody having to click it, and that is
   * what the unit is named after: a ston is the square you can see.
   */
  stons: { roughness: 0.5, metalness: 0 },
  wood: { roughness: 0.82, metalness: 0 },
  /** Boards, laid and nailed, rather than one piece of grain. */
  planks: { roughness: 0.85, metalness: 0 },
  /*
   * Not fully metal on purpose. A metal with nothing to reflect renders
   * black, and a World is not guaranteed to have a sky. This keeps the
   * highlight and the colour; a World with a sky gets the reflection too,
   * because the engine hands the sky to the scene as its environment.
   */
  metal: { roughness: 0.35, metalness: 0.55 },
  /** Tread plate. The same metal, rougher, because it is made not to be slid on. */
  plate: { roughness: 0.5, metalness: 0.5 },
  /*
   * Metal, actually metal.
   *
   * `metal` is deliberately held at half, so a World with no sky still
   * has a colour rather than a black part. This is the other answer for
   * the World that does have one: a mirror, no pattern at all, and
   * black if you hang it in the void. Both are wanted and neither is a
   * setting on the other.
   */
  chrome: { roughness: 0.08, metalness: 1 },
  brick: { roughness: 0.95, metalness: 0 },
  /*
   * Glazed, which is the only reason to have it next to brick.
   *
   * Brick and cobble are the rough answers to "a wall of small
   * rectangles". This is the one that answers light, so a bathroom and
   * a chimney are not the same surface in two colours.
   */
  tile: { roughness: 0.25, metalness: 0.03 },
  /** Set stones with mortar between them. Rougher than brick and never flat. */
  cobble: { roughness: 1, metalness: 0 },
  grass: { roughness: 1, metalness: 0 },
  sand: { roughness: 0.98, metalness: 0 },
  /** Small stones set in something. Rough, and never shiny. */
  pebble: { roughness: 1, metalness: 0 },
  /** Split stone. Flat, matte, and darker in its hollows than marble is. */
  slate: { roughness: 0.88, metalness: 0.04 },
  /** Polished stone: the one rough material that answers light. */
  marble: { roughness: 0.22, metalness: 0.1 },
  concrete: { roughness: 0.9, metalness: 0.05 },
  /** Threads over and under. Soft, and never shiny. */
  fabric: { roughness: 0.9, metalness: 0 },
  /** The same fibre, matted rather than woven, and flatter still. */
  felt: { roughness: 1, metalness: 0 },
  /** Paper with ridges in it. Dry, and the one material that looks cheap. */
  cardboard: { roughness: 0.95, metalness: 0 },
  glass: { roughness: 0.08, metalness: 0.1, transparency: 0.75 },
  /*
   * Glass that is not quite sure about it.
   *
   * Frosted rather than clear, and less see-through, which is the whole
   * difference between a window and a frozen pond. No pattern: the
   * roughness does the work, and a drawn frost would be a drawn frost.
   */
  ice: { roughness: 0.3, metalness: 0.05, transparency: 0.55 },
  neon: { roughness: 0.4, metalness: 0, emissive: 0.9 },
}

export const isMaterial = (value: unknown): value is Material =>
  typeof value === 'string' && (MATERIALS as string[]).includes(value)

export type PartLook = {
  colour: string
  material: Material
  /** 0 is solid, 1 is invisible. */
  transparency: number
  /** 0 is flat, 1 is a mirror. Read on top of what the material does. */
  reflectance: number
}

/**
 * One material per combination rather than one per part: a World of ten
 * thousand bricks should not hold ten thousand materials that are all the
 * same brick.
 */
export function materialFor(look: PartLook, cache: Map<string, THREE.Material>) {
  /*
   * The depth is in the key, not only the look.
   *
   * Without it, turning parallax off gave the next caller a material
   * built while it was on, because the cache answered before anything
   * read the setting. That is this project's oldest trap: a value
   * captured before the thing that decides it exists. Keying on the
   * depth means the toggle makes a different material rather than
   * quietly returning the old one.
   */
  const key = `${look.colour}|${look.material}|${look.transparency}|${look.reflectance}|${depthFor(look.material)}`
  const had = cache.get(key)
  if (had) return had

  const base = LOOKS[look.material] ?? LOOKS.plastic
  const clear = Math.max(look.transparency, base.transparency ?? 0)

  /*
   * The pattern is what makes a material read as itself. It is greyscale and
   * multiplies the colour the creator chose, so brick in Kobblon blue is
   * still recognisably brick.
   */
  const pattern = textureFor(look.material)

  /*
   * And the bumps. A picture on a flat face is a flat face with a picture on
   * it; the normal map is what makes the hollows catch light differently
   * from the faces, which is the whole difference between a brick wall and a
   * photograph of one.
   */
  const bumps = bumpFor(look.material)
  const relief = reliefFor(look.material)
  const height = heightFor(look.material)
  const depth = depthFor(look.material)

  const material = new THREE.MeshStandardMaterial({
    color: look.colour,
    roughness: THREE.MathUtils.clamp(base.roughness * (1 - look.reflectance * 0.85), 0.02, 1),
    /*
     * The material's own metalness is kept moderate so that metal is not
     * black in a World with nothing to reflect. Reflectance is different:
     * a creator asking for a mirror gets one, and a mirror in a dark room
     * being dark is correct rather than broken.
     */
    metalness: THREE.MathUtils.clamp(base.metalness + look.reflectance * 0.7, 0, 0.95),
    transparent: clear > 0.001,
    opacity: 1 - clear,
    /*
     * All the way through is not drawn at all.
     *
     * The applications: "A part at transparency 1 is still drawn. It
     * writes depth, so it cuts a hole in any flame behind it, and it
     * throws a shadow." Right. `opacity: 0` only makes a surface
     * contribute no colour; it is still a surface, so it still fills
     * the depth buffer and is still handed to the shadow pass. An
     * invisible part was punching holes in whatever stood behind it.
     *
     * Here rather than on the mesh, because transparency is a property
     * of how a part looks and this is where that is decided. A part
     * doing it for itself is what `clearInvisible` had to be.
     */
    visible: clear < 0.999,
    // A pane you can see through should still be a pane from behind.
    side: clear > 0.001 ? THREE.DoubleSide : THREE.FrontSide,
    ...(pattern ? { map: pattern } : {}),
    ...(bumps ? { normalMap: bumps, normalScale: new THREE.Vector2(relief, relief) } : {}),
  })

  if (base.emissive) {
    material.emissive = new THREE.Color(look.colour)
    material.emissiveIntensity = base.emissive
  }

  /*
   * The parallax step, last, because it patches the shader the settings
   * above decide. Only the photographed surfaces have a height field, so
   * this is a no-op on the drawn ones.
   *
   * It goes on the cached material rather than per mesh on purpose: the
   * patch is part of what this material is, and a World's parts share
   * one. Patching at draw time would recompile the shader for every
   * part that used it.
   */
  if (height && depth > 0) addParallax(material, height, depth)

  cache.set(key, material)
  return material
}
