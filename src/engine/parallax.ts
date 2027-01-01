/*
 * Parallax occlusion mapping for world surfaces.
 *
 * What it is for: a normal map makes a brick wall catch light like a
 * brick wall, and it still looks painted on, because the mortar never
 * goes behind the brick when you move. This walks a ray through the
 * height field and moves the texture lookup, so the hollows sit below
 * the faces and the faces hide them at an angle.
 *
 * Why it is a shader patch and not `displacementMap`. Displacement
 * moves vertices, and a world part is a `BoxGeometry` with twenty-four
 * of them: there is nothing between the corners to move. Subdividing
 * to 64 segments is 25,350 vertices, about a thousand times the cost,
 * per part, in a World made of hundreds of them - and the box is also
 * what collision uses, so moving its surface moves what you can stand
 * on. This costs no geometry and no collision, only fragments.
 */
import * as THREE from 'three'

/**
 * How many steps the ray takes.
 *
 * The cost is this many texture reads per fragment, so it is the whole
 * performance question. Eight is where the mortar stops stepping
 * visibly on a brick wall at a normal angle; the range exists because
 * a surface seen face-on needs almost none and one seen along its
 * length needs all of them, and mixing on the view angle spends the
 * reads where they show.
 */
const FEWEST = 6
const MOST = 20

/* The loop bound has to be a constant in GLSL, so MOST is written into
   the source rather than passed as a uniform. */

/*
 * The patch.
 *
 * `vMapUv` is the UV three.js has already worked out for this fragment
 * and the chunks below read it, so moving it moves the colour, the
 * normal and everything else together. That is the reason this is
 * injected before `<map_fragment>` rather than after: afterwards the
 * colour has already been sampled.
 */
const LOOKUP = /* glsl */`
uniform sampler2D kobHeight;
uniform float kobDepth;

/*
 * The gradients of the unmoved UV, kept so the chunks below can read
 * their own textures with them. Set by kobParallax before anything
 * else samples.
 */
vec2 kobGx = vec2(0.0);
vec2 kobGy = vec2(0.0);

/*
 * The surface's own axes, worked out from how the UV changes across
 * the screen.
 *
 * Three.js does the same thing in its normal map chunk when a mesh
 * has no tangent attribute, and world parts have none: a box is built
 * from positions, normals and UVs. Deriving it costs four derivatives
 * and means no geometry has to change.
 */
mat3 kobSurface(vec3 eye, vec2 uv) {
  vec3 dpx = dFdx(-eye);
  vec3 dpy = dFdy(-eye);
  vec2 duvx = dFdx(uv);
  vec2 duvy = dFdy(uv);

  /*
   * The face's own normal, from how position changes across the
   * screen, rather than the vNormal varying: that is declared after
   * <common> where this is injected, and not declared at all on a
   * flat shaded material.
   */
  vec3 n = normalize(cross(dpx, dpy));

  /*
   * Three.js's own formulation, from its normal map chunk, rather
   * than a hand-rolled one.
   *
   * The first attempt here used t = dpx * duvy.y - dpy * duvx.y,
   * which looks equivalent and is not: it loses the handedness, so
   * the ray walked sideways across the surface instead of into it and
   * smeared a stone wall into hatching. Projecting each position
   * derivative perpendicular to the normal first is what keeps the
   * basis square and the right way round.
   */
  vec3 perpY = cross(dpy, n);
  vec3 perpX = cross(n, dpx);
  vec3 t = perpY * duvx.x + perpX * duvy.x;
  vec3 b = perpY * duvx.y + perpX * duvy.y;

  /*
   * A face whose UV does not change across the screen gives a zero
   * tangent, and normalize() of that is NaN, which paints the surface
   * black. It happens on a part scaled to nothing and on a polygon
   * exactly edge-on. Parallax is meaningless there, and meaningless
   * is better than black.
   */
  float len = max(dot(t, t), dot(b, b));
  if (len < 1e-16) return mat3(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), n);

  float scale = inversesqrt(len);
  return mat3(t * scale, b * scale, n);
}

vec2 kobParallax(vec2 uv, vec3 eye) {
  if (kobDepth <= 0.0) return uv;

  mat3 surface = kobSurface(eye, uv);
  /* transpose() of an orthonormal basis is its inverse, which is how
     the view direction gets into the surface's own space. */
  vec3 look = normalize(transpose(surface) * normalize(eye));

  /*
   * look.z is the cosine of the angle to the surface. Straight on the
   * ray barely moves and one step would do; along the surface it
   * moves furthest and needs every step. Mixing on it spends the
   * texture reads where they show.
   */
  float face = abs(look.z);
  float steps = mix(${MOST}.0, ${FEWEST}.0, clamp(face, 0.0, 1.0));
  float stepSize = 1.0 / steps;

  /*
   * Guard the divide. look.z goes to zero exactly edge-on and the
   * offset per step goes to infinity, which tears the texture into
   * streaks across the whole face. The sign is kept, because it is
   * which way the ray leans.
   */
  vec2 whole = look.xy * (kobDepth / max(face, 0.15));
  vec2 perStep = whole * stepSize;

  /*
   * The gradients, taken once, before the loop.
   *
   * This is the whole reason the first working version still looked
   * wrong. A texture read inside a loop has no usable derivatives:
   * neighbouring fragments take different numbers of steps, so the
   * hardware's idea of how fast the UV is changing is nonsense and it
   * picks a nonsense mip level. On a tiled stone wall that came out
   * as hatching, and the normal map inherited it and went flat.
   *
   * Taking the gradients of the unmoved UV outside the loop and
   * handing them to every read fixes it: the ray moves, the idea of
   * how big a pixel is does not.
   */
  vec2 gx = dFdx(uv);
  vec2 gy = dFdy(uv);
  kobGx = gx;
  kobGy = gy;

  /*
   * Flat is 128, not white. The studio: "128 is the face of the box.
   * Brighter stands out of it, darker goes into it." The ray still
   * marches down from the highest point the map reaches, which is
   * what one minus the sample gives, and the depth below is scaled
   * to the full nought-to-255 range the same way their table is.
   */
  float depth = 0.0;
  vec2 at = uv;
  float here = 1.0 - textureGrad(kobHeight, at, gx, gy).r;

  for (int i = 0; i < ${MOST}; i++) {
    if (depth >= here) break;
    at -= perStep;
    here = 1.0 - textureGrad(kobHeight, at, gx, gy).r;
    depth += stepSize;
  }

  /*
   * The ray stopped one step past the surface. Where between the last
   * two steps it actually crossed is a line-line crossing, and taking
   * it removes the stair-stepping a plain step-until-you-hit leaves
   * on anything sloped.
   */
  vec2 before = at + perStep;
  float after = here - depth;
  float prior = (1.0 - textureGrad(kobHeight, before, gx, gy).r) - depth + stepSize;
  return mix(at, before, after / max(after - prior, 1e-5));
}
`

/**
 * Give a standard material the parallax step.
 *
 * Call it once, when the material is made. It replaces
 * `onBeforeCompile`, so a material that already had one is not handled
 * and does not need to be: nothing else in this engine sets one.
 */
export function addParallax(
  material: THREE.MeshStandardMaterial,
  height: THREE.Texture,
  depth: number,
) {
  if (depth <= 0) return

  material.onBeforeCompile = (shader) => {
    shader.uniforms.kobHeight = { value: height }
    shader.uniforms.kobDepth = { value: depth }

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LOOKUP}`)
      /*
       * Before the colour is read, and vMapUv is overwritten rather
       * than a new variable introduced, so every later chunk that
       * reads it - the normal map above all - moves with it. A colour
       * that parallaxes and a normal that does not is worse than
       * neither.
       */
      /*
       * vMapUv cannot be assigned. It is a varying, and a varying is
       * read-only in the fragment shader, so the obvious
       * `vMapUv = kobParallax(...)` does not compile.
       *
       * So the moved UV goes in a new variable and the name is
       * redirected with a define. The preprocessor rewrites every
       * later mention, which is the point: the colour chunk below and
       * the normal map chunk after it both follow the same moved UV.
       * A colour that parallaxes and a normal that does not is worse
       * than neither.
       *
       * The define has to come after the call, or it would rewrite
       * the argument too and the function would take its own output.
       */
      /*
       * The moved UV goes only where a texture is read, and nowhere
       * near the tangent frame.
       *
       * The first version did `#define vMapUv kobMovedUv`, which the
       * preprocessor then applied to everything below it, including
       * `getTangentFrame( -vViewPosition, normal, vNormalMapUv )` in
       * normal_fragment_begin. That builds the surface basis from
       * dFdx of the UV it is handed, so handing it a UV that jumps
       * per fragment makes the basis jump with it, and the relief
       * flattens out. The studio had tested exactly this and named it
       * first on their list of things to check.
       *
       * So: no defines. The two chunks are resolved by hand and only
       * their texture2D calls are rewritten, which also lets them
       * take the gradients of the unmoved UV for the mip level.
       */
      .replace(
        '#include <map_fragment>',
        'vec2 kobMovedUv = kobParallax(vMapUv, vViewPosition);\n#include <map_fragment>',
      )

    for (const [chunk, sampler] of [
      ['map_fragment', 'map'],
      ['normal_fragment_maps', 'normalMap'],
    ] as const) {
      /* textureGrad takes the UV first and the two gradients after
         it, which is not the order a careless split produces. */
      const body = THREE.ShaderChunk[chunk].replace(
        new RegExp(`texture2D\\(\\s*${sampler},\\s*[A-Za-z0-9_]+\\s*\\)`, 'g'),
        `textureGrad( ${sampler}, kobMovedUv, kobGx, kobGy )`,
      )
      shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, body)
    }
  }

  /*
   * Materials are cached by their program, and two that differ only in
   * an injected uniform would otherwise share one. This is what tells
   * three.js they are different shaders.
   */
  material.customProgramCacheKey = () => `kob-parallax-${depth.toFixed(3)}`
}
