# For the applications (draft)

### 0420 is applied

Staw has run it, so it is live: an unanswered warning refuses the next
join, and a suspension no longer lifts itself when somebody tries to
play. Nothing waiting on the database for this one any more.

### ston2 is gone

Staw: "i hate ston2 its ugly, doesnt look like the materials we have rn."
He is right. Thirteen of our materials are photographs and I drew a
cartoon next to them, so it stood out instead of fitting in. Removed
from `Material`, `MATERIALS`, `LOOKS`, `TILES_PER_STON` and `patterns`.

Nothing to take out of your material picker if you never added it. The
round that introduced it said not to depend on it, which still stands.

The lesson for the next one: a new material has to sit next to the
thirteen photographs without being spotted. Drawing one is not the
problem, drawing one in a different style is.

### Your manifest fields all survive, proved

From your seats and vehicles round: "a reader that does not know a field
must keep it and carry on." It does, and I checked rather than assumed.
Round-tripped through `readManifest` then `writeManifest`:

- Top level: `starterTeams`, `chat`, `characterScripts` and
  `materialVariants` all come back byte-identical.
- On a part: `seat`, `vehicle`, `weld`, `team` and `wheel` all come back
  inside `properties`.
- `shape: 'cylinder'` survives, so a wheel stays a cylinder.

One spelling to watch, because it cost me a false alarm: `kind` is the
node type (`box`, `decal`, `sound`, `light`, `group`, `script`,
`prompt`) and `shape` is the geometry. A wheel is
`kind: 'box', shape: 'cylinder'`. Writing `kind: 'cylinder'` silently
reads as a part with the default box shape.
