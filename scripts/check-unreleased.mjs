/*
 * Nothing belonging to an unreleased bundle may sit on `main`.
 *
 * The one-time removal is not the protection. This is.
 *
 * What was got wrong, and is worth writing down: `publish-k6-bundles.mjs`
 * keeps unreleased bundles out of `public/k6`, and that was mistaken for
 * keeping them off the internet. It is not. GitHub Pages publishes this
 * repository's root from `main` and there is a `.nojekyll`, so every file
 * on `main` is served at the domain - `art/` included, whatever the build
 * step copies or does not copy. An unreleased character's models sat at a
 * guessable URL on the live site.
 *
 * So the rule is about the branch, not about the build: if a bundle is not
 * released, none of its limb files and no preview naming it may be on
 * `main` at all. They live on `art-unreleased`, which Pages does not serve.
 *
 * This fails the build rather than warning, because a warning in a build
 * log is a thing nobody reads until after the leak.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ART = 'art/k6'
const here = JSON.parse(readFileSync(join(ART, 'bundles.json'), 'utf8'))

const held = Object.entries(here.bundles)
  .filter(([, one]) => !one.released)
  .map(([id]) => id)

if (!held.length) {
  console.log('No unreleased bundles to keep off this branch.')
  process.exit(0)
}

const found = []

/* Their limb files, by the names the bundle itself gives. */
for (const id of held) {
  for (const file of new Set(Object.values(here.bundles[id].limbs))) {
    for (const detail of ['high', 'low']) {
      const at = join(ART, 'models', detail, file)
      if (existsSync(at)) found.push(at)
    }
  }
}

/*
 * And anything else that names one. A preview of an unreleased body is
 * the same leak as the model, and `mixed_kobella_torso_kobblete_arms.png`
 * is the case that proves it: not one of its limb files, and a picture of
 * it all the same.
 */
const sweep = (dir) => {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = join(dir, entry.name)
    if (entry.isDirectory()) sweep(at)
    else if (held.some((id) => entry.name.toLowerCase().includes(id))) found.push(at)
  }
}
sweep(join(ART, 'models'))
sweep(join(ART, 'previews'))
sweep('public')

if (found.length) {
  console.error(
    `\nThese belong to an unreleased bundle (${held.join(', ')}) and are on this branch:\n`
    + [...new Set(found)].map((one) => `  ${one}`).join('\n')
    + '\n\nEverything on `main` is served at the domain. Move them to the\n'
    + '`art-unreleased` branch, or mark the bundle released.\n',
  )
  process.exit(1)
}

console.log(`Kept off this branch: ${held.join(', ')}.`)
