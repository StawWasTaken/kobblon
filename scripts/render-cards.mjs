/*
 * Every Catalog card, drawn once at build time and served from the site.
 *
 * Staw wanted previews everywhere and the Catalog had none: not one item
 * of 132 has a `preview_path`, so every card anybody has ever seen was
 * drawn in their own browser at the moment they looked at it. That is
 * fine for a page and no use at all to a link preview, where there is no
 * browser to do the drawing - which is how a pasted Catalog link ended up
 * showing the garment's UV template, the only picture a robot could fetch.
 *
 * These are written into the repository and served from kobblon.com
 * rather than uploaded, because nothing here can write to storage and a
 * build that needs a service key is a build that only runs by hand.
 *
 * The name carries a hash of the picture, for the reason
 * `stamp-card-picture.mjs` already learned the hard way: every platform
 * that builds link previews keys its copy on the address it fetched, and
 * there is no refresh button we control. A card at a fixed address is a
 * card Discord will show the first version of for ever. A card named
 * after its own contents changes address exactly when it changes, and
 * never otherwise, so a rebuild that draws the same picture costs nobody
 * a re-fetch.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.env.VITE_SUPABASE_URL
/* The same pair write-item-pages reads: the key was renamed to
   PUBLISHABLE and the old name still works in some setups. */
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
if (!url || !key) {
  console.log('No Supabase details, so no cards were drawn.')
  process.exit(0)
}

const into = 'public/cards'
const port = Number(process.env.CARD_PORT || 5361)

/** The letters each kind wears in an address, read from the one list. */
const codes = (() => {
  const source = readFileSync(new URL('../src/lib/kinds.ts', import.meta.url), 'utf8')
  const line = source.match(/avatarCodes[^=]*=\s*\{([^}]*)\}/)
  if (!line) throw new Error('avatarCodes is not where render-cards expects it')
  return Object.fromEntries(
    [...line[1].matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map(([, kind, code]) => [kind, code]),
  )
})()

const ask = async (table, query) => {
  const got = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!got.ok) throw new Error(`${table} answered ${got.status}`)
  return got.json()
}

/*
 * A signed address for a private file.
 *
 * The meshes live in `uploads`, which is not public, so an accessory
 * cannot be drawn from a plain address. The signature only has to outlive
 * this run: the picture is what gets kept, not the link to its parts.
 */
const signed = async (bucket, path) => {
  if (!path) return null
  const got = await fetch(`${url}/storage/v1/object/sign/${bucket}/${path}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: 3600 }),
  })
  if (!got.ok) return null
  const { signedURL } = await got.json()
  return signedURL ? `${url}/storage/v1${signedURL}` : null
}

const publicUrl = (bucket, path) => (
  path ? `${url}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}` : null
)

const items = await ask('avatar_items',
  'select=content_id,kind,slot,name,shape,bundle_key,fit,image_path,image_bucket,'
  + 'mesh:assets!avatar_items_mesh_id_fkey(file_path),'
  + 'texture:assets!avatar_items_texture_id_fkey(file_path)'
  + '&is_public=eq.true&is_removed=eq.false&status=eq.approved&limit=5000')

console.log(`${items.length} items to draw.`)

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 1700, height: 1700 } })
page.on('pageerror', (e) => console.log('  page threw:', String(e).slice(0, 160)))

/*
 * The factory is served by the dev server, because it imports the site's
 * own source. Start one first:
 *
 *   npx vite --port 5361 &
 *   npm run cards
 *
 * Said plainly rather than left as a connection error, because the error
 * a refused connection gives names a port and not the reason.
 */
try {
  await page.goto(`http://localhost:${port}/tools/site/card-factory.html`, { waitUntil: 'networkidle' })
} catch {
  console.log(`Nothing is serving the factory on ${port}. Start \`npx vite --port ${port}\` first.`)
  await browser.close()
  process.exit(1)
}
await page.waitForFunction(() => window.factoryReady === true, { timeout: 120000 })

mkdirSync(into, { recursive: true })
/* Cleared each run: a card whose item is gone, or whose picture changed,
   must not be left behind under its old name. */
for (const old of readdirSync(into)) rmSync(`${into}/${old}`)

const manifest = {}
let drawn = 0
let skipped = 0
let failed = 0

for (const item of items) {
  const code = codes[item.kind]
  if (!code) { skipped += 1; continue }

  const ask = {
    kind: item.kind,
    slot: item.slot,
    imageUrl: publicUrl(item.image_bucket || 'catalog', item.image_path),
    meshUrl: await signed('uploads', item.mesh?.file_path),
    meshFormat: item.mesh?.file_path?.split('.').pop() ?? null,
    textureUrl: await signed('uploads', item.texture?.file_path),
    shape: item.shape ?? null,
    bundleKey: item.bundle_key ?? null,
    fit: item.fit ?? null,
  }

  let base64 = null
  try {
    base64 = await page.evaluate((one) => window.makeCard(one), ask)
  } catch (e) {
    console.log(`  ${code}-${item.content_id} ${item.name}: ${String(e).slice(0, 110)}`)
    failed += 1
    continue
  }
  /* A face draws no card on purpose: the face IS the picture, and a body
     drawn to show one would hide it. Not a failure. */
  if (!base64) { skipped += 1; continue }

  /* Already 512, brought down from 1536 by the factory itself. */
  const png = Buffer.from(base64, 'base64')
  const stamp = createHash('sha256').update(png).digest('hex').slice(0, 8)
  const name = `${code}-${item.content_id}-${stamp}.png`
  writeFileSync(`${into}/${name}`, png)
  manifest[`${code}-${item.content_id}`] = name
  drawn += 1
}

await browser.close()

writeFileSync(`${into}/cards.json`, `${JSON.stringify(manifest, null, 1)}\n`)
console.log(`Drew ${drawn}, skipped ${skipped}, failed ${failed}. Manifest has ${Object.keys(manifest).length}.`)
if (failed > items.length / 4) {
  console.log('Too many failed to trust this run.')
  process.exit(1)
}
