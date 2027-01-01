# The studio's height maps

Thirteen greyscale height fields at 256x256, one per world surface, from
the same delivery as the textures in `public/engine/textures/`.

**They are not shipped and nothing loads them.** They are here so they
are not lost, not because they are wired up.

They were in `public/engine/textures/` for a while, because the
parallax attempt needed them served and nothing took them out again.
Both desktop apps shipped 376KB that nothing read, and the letter
describing all this said they were only here. The apps session found
it. If the shader is ever finished, `heightFor` fetches them from
`public/engine/textures/`, so they go back there with that work and
not before.

## Why they are not in `public/`

The engine already has a relief input and it is a different thing. The
`-bump.webp` files are **normal maps**: measured, they average about
r127 g127 b249 with a colourfulness of 135, which is what a normal map
looks like, and `materials.ts` hands them to `normalMap`. These are
greyscale, R=G=B, colourfulness 0, which is what a height map looks
like. Both are correct and they are not interchangeable.

So a height map would have to go somewhere new, and in three.js that is
`displacementMap`, which moves vertices. Measured on this engine's own
geometry:

- a world part is a `BoxGeometry` with **24 vertices**
- there is nothing between its corners to displace, so the map does
  nothing except push the eight corners out and bend the box
- making it work needs a subdivided box: a 64-segment one is **25,350
  vertices, 1056 times the cost**, per part, in a World made of hundreds
- and the box is what collision uses, so moving its surface moves what
  you can stand on

The other real use is parallax occlusion mapping, which fakes depth in
the fragment shader at no geometry cost. That is not in three.js's
standard material and means a custom shader on every world surface.

Either way it is engine work with a performance question attached, not a
file to drop in. Until somebody does that work, these sit here.

## They are good files

Contrast runs 21 to 52, against 3.8 to 29 for the normal maps, and they
are genuinely different data: compared pixel for pixel against the
normal maps, 0 to 1 per cent match.

Worth noting if the parallax work ever happens: `marble-height` is 21.3
where `marble-bump` is the weakest of the normal maps at 3.8. Marble is
the one surface the height map would most obviously improve.
