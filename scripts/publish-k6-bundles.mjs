/*
 * Publishes the avatar bundles that are released, and only those.
 *
 * The models live in `art/k6`, which is not served. This copies the
 * released ones into `public/k6/bundles`, which is, and writes a
 * `bundles.json` beside them with the unreleased ones taken out.
 *
 * Why a copy rather than serving `art/` directly: an unreleased bundle
 * is not a secret kept by a name nobody guesses, it is a file that is
 * not on the server. Kobblete has no URL at all, so no amount of
 * poking at the site finds it.
 *
 * The output folder is emptied first, every time. That is the part
 * that actually protects anything: a developer who ran this with
 * `--all` to look at an unreleased bundle would otherwise leave it
 * sitting in `public/` for the next deploy to publish. Both outputs
 * are in `.gitignore` for the same reason.
 *
 * Run by `npm run build`, so it cannot be forgotten.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const FROM = 'art/k6'
const INTO = 'public/k6/bundles'
const everything = process.argv.includes('--all')

if (!existsSync(join(FROM, 'bundles.json'))) {
  console.log('No avatar bundles to publish.')
  process.exit(0)
}

const all = JSON.parse(readFileSync(join(FROM, 'bundles.json'), 'utf8'))

const bundles = {}
for (const [id, bundle] of Object.entries(all.bundles)) {
  if (bundle.released || everything) bundles[id] = bundle
}

// Every limb the published bundles actually point at. A bundle that
// reuses Kobbert's arms adds nothing here, which is the whole reason
// the save format is one limb per slot rather than one bundle.
const limbs = new Set()
for (const bundle of Object.values(bundles)) {
  for (const limb of Object.values(bundle.limbs)) limbs.add(limb)
}

rmSync(INTO, { recursive: true, force: true })
for (const detail of ['high', 'low']) mkdirSync(join(INTO, detail), { recursive: true })

let copied = 0
const missing = []
for (const limb of [...limbs].sort()) {
  const file = `${limb.replace('.', '_')}.glb`
  for (const detail of ['high', 'low']) {
    const from = join(FROM, 'models', detail, file)
    if (!existsSync(from)) { missing.push(`${detail}/${file}`); continue }
    copyFileSync(from, join(INTO, detail, file))
    copied += 1
  }
}
if (missing.length) {
  console.error(`Missing avatar limb files: ${missing.join(', ')}`)
  process.exit(1)
}

writeFileSync(join('public/k6', 'bundles.json'), `${JSON.stringify({ ...all, bundles }, null, 1)}\n`)

const held = Object.keys(all.bundles).filter((id) => !bundles[id])
console.log(`Published ${Object.keys(bundles).length} avatar bundles, ${copied} files.`
  + (held.length ? ` Held back: ${held.join(', ')}.` : ''))
