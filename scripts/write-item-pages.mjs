/*
 * A file for every address that points at something.
 *
 * The robots that build a link preview do not run routers, and GitHub Pages
 * cannot tell a robot from a person, so the only way an address like
 * /c/1016/attic-club or /create/SND-1033 can carry its own card is for that
 * address to be a real file. This writes one for every Space, Community,
 * person, event and marketplace upload that is already public, with its name,
 * its words and its picture written in.
 *
 * It reads with the same publishable key the browser carries, so it sees
 * exactly what a stranger sees and nothing more. The deploy runs it again on
 * a schedule, which is how a new Space gets its file.
 *
 * With no network, or with the key missing, it writes nothing and says so:
 * a preview is never worth failing a build over.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { describe, SITE } from './site-pages.mjs'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

/*
 * The prefix in a marketplace address, and what a kind is called in a
 * sentence.
 *
 * `kindCodes` is read out of `src/lib/kinds.ts` rather than written again
 * here, because this file kept its own copy and the copy went stale the day
 * `model` became `build` and `mesh` arrived: a mesh uploaded that afternoon
 * previewed as `IMG-1122`, which is a different thing entirely. Node cannot
 * import the TypeScript directly, so the one line that matters is read out
 * of it - badly, on purpose, so that it breaks loudly if the shape changes
 * rather than silently going back to a copy.
 */
const kindCodes = (() => {
  const source = readFileSync(new URL('../src/lib/kinds.ts', import.meta.url), 'utf8')
  const line = source.match(/kindCodes[^=]*=\s*\{([^}]*)\}/)
  if (!line) throw new Error('kindCodes is not where write-item-pages expects it in src/lib/kinds.ts')
  return Object.fromEntries(
    [...line[1].matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map(([, kind, code]) => [kind, code]),
  )
})()

/** What that kind is called in a sentence. A card reads as English. */
const kindWords = {
  image: 'A decal', audio: 'A sound', video: 'A video', font: 'A font',
  mesh: 'A mesh', build: 'A build',
}

const count = (n, one, many = `${one}s`) =>
  `${Number(n ?? 0).toLocaleString('en-GB')} ${Number(n ?? 0) === 1 ? one : many}`

/**
 * A card reads best as one sentence saying what the thing is, then whatever
 * its owner wrote about it. Roblox does this and it is the reason their
 * previews say something while ours said the name twice.
 */
const lines = (...parts) => parts.filter(Boolean).join(' ')

const slug = (value) => encodeURIComponent(value)

/** The same shape of address the site writes: lowercase, dashes, nothing else. */
const slugify = (value) => (String(value ?? '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-+|-+$)/g, '') || 'untitled')

/** A card picture has to be somewhere a robot can fetch, over https. */
const picture = (value) => (value && /^https:\/\//.test(value) ? value : null)

/*
 * A preview lives in the one bucket that is public, so it has a plain address
 * with no signature on it and nothing to expire. It is a small picture of the
 * work, not the work: the file itself is in the private bucket and stays
 * there.
 */
/** Anything in a public bucket, by its plain address. */
const pictureIn = (bucket, path) => (
  path
    ? picture(`${url}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`)
    : null
)

const preview = (path) => (
  path ? picture(`${url}/storage/v1/object/public/previews/${path.split('/').map(encodeURIComponent).join('/')}`) : null
)

/*
 * Each kind is asked for on its own: one table refusing to answer should
 * cost that kind its cards, not every kind its cards.
 */
let refused = 0

/*
 * Asking for a column the database has not got yet fails the whole request,
 * which would leave every card for that kind untouched until a migration
 * lands. So a query that mentions something new is asked twice: once as
 * written, and once without it.
 */
async function readOr(table, query, fallback) {
  const rows = await read(table, query, true)
  if (rows) return rows
  console.warn(`Asking ${table} the newer way did not work, so the older one was used.`)
  return read(table, fallback)
}

async function read(table, query, quiet = false) {
  try {
    const response = await fetch(`${url}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`)
    return await response.json()
  } catch (error) {
    if (quiet) return null
    refused += 1
    console.warn(`No cards for ${table}: ${error.message}`)
    return []
  }
}

const shorten = (text, limit = 200) => {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

export async function writeItemPages(into = 'dist') {
  if (!url || !key) {
    rmSync(`${into}/.item-pages`, { force: true })
    console.log('No Supabase details, so no item pages were written.')
    return []
  }

  // A mark left by an earlier run says nothing about this one.
  rmSync(`${into}/.item-pages`, { force: true })

  const document = readFileSync(`${into}/index.html`, 'utf8')
  const pages = []

  const add = (path, page) => pages.push({ path, ...page })

  const [worlds, communities, people, topics, events, wearables, assets] = await Promise.all([
    /*
     * Worlds, which were Spaces and are read from `worlds` under their own
     * names now. The address moved too: a World lives at /worlds/:id/:slug,
     * and /s/:id/:slug redirects to Discover - so every card written at the
     * old address promised a World and delivered a list, which is worse
     * than no card.
     */
    read('worlds', 'select=content_id,slug,name,description,cover_url,emblem_url,visit_count,like_count,dislike_count,owner:profiles!worlds_owner_id_fkey(username,display_name)&is_published=eq.true&is_removed=eq.false&limit=5000'),
    read('communities', 'select=content_id,slug,name,description,icon_url,banner_url,member_count,owner:profiles!communities_owner_id_fkey(username,display_name)&is_public=eq.true&is_removed=eq.false&limit=5000'),
    read('profiles', 'select=id,content_id,username,display_name,bio,avatar_url,created_at&is_suspended=eq.false&limit=5000'),
    /*
     * Forum topics, so a thread pasted into Discord unfurls with its own
     * title and its first words rather than the site's card.
     *
     * Staw: "i want the link to be embeddable when sending it on discord or
     * somewhere else, like an X/Twitter post". That is this file's whole
     * job - a robot building a preview does not run a router, so the
     * address has to be a real file with the card written into it.
     *
     * Read with the publishable key, which means the anon policy on
     * `forum_topics` decides what is here. A topic in a hidden category or
     * one that has been taken down is not readable by a stranger and so
     * gets no card, which is the behaviour we want and not a thing to
     * filter for twice.
     */
    read('forum_topics', 'select=id,title,body,images,created_at,reply_count,view_count,category:forum_categories!forum_topics_category_fkey(name,is_hidden),author:profiles!forum_topics_author_id_fkey(username,display_name)&is_removed=eq.false&order=last_post_at.desc&limit=5000'),
    read('community_events', 'select=content_id,title,subtitle,description,cover_url,starts_at,attending_count,community:communities(name,icon_url,banner_url)&is_cancelled=eq.false&limit=5000'),
    /*
     * Catalog items, which were Style items and are `avatar_items` now.
     *
     * This read still named `style_items` - a table that has not existed
     * since 0115 - so every card it wrote was for an address the site no
     * longer has, and the Catalog, which is the thing people actually paste
     * links to, had none at all. A read that fails quietly writes nothing
     * and nobody notices, which is how a whole section of the site ends up
     * with no previews.
     *
     * The mesh's own drawn card comes along for an accessory, which has no
     * picture of its own - the same fallback `cardFor` does in the browser.
     */
    read('avatar_items', 'select=content_id,kind,slot,name,description,price,image_path,image_bucket,preview_path,mesh:assets!avatar_items_mesh_id_fkey(preview_path),creator:profiles!avatar_items_creator_id_fkey(username,display_name)&is_public=eq.true&is_removed=eq.false&status=eq.approved&limit=5000'),
    readOr(
      'assets',
      'select=content_id,kind,name,description,download_count,created_at,is_public,preview_path,creator:profiles!assets_creator_id_fkey(username,display_name,avatar_url)&status=eq.approved&limit=5000',
      'select=content_id,kind,name,description,download_count,created_at,is_public,creator:profiles!assets_creator_id_fkey(username,display_name,avatar_url)&status=eq.approved&limit=5000',
    ),
  ])

  for (const space of worlds) {
    const by = space.owner?.username ? `@${space.owner.username}` : 'somebody'
    const votes = (space.like_count ?? 0) + (space.dislike_count ?? 0)
    const liked = votes ? `${Math.round(((space.like_count ?? 0) / votes) * 100)}% liked` : null
    const wide = picture(space.cover_url)

    const page = {
      type: 'website',
      title: space.name,
      description: lines(
        `A World on Kobblon by ${by}.`,
        `${count(space.visit_count, 'visit')}${liked ? `, ${liked}` : ''}.`,
        shorten(space.description, 160),
      ),
      image: wide ?? picture(space.emblem_url),
      square: !wide && !!picture(space.emblem_url),
      imageAlt: space.name,
    }
    if (space.content_id) add(`worlds/${space.content_id}/${slug(space.slug)}`, page)
    if (space.owner?.username) add(`u/${slug(space.owner.username)}/${slug(space.slug)}`, page)
  }

  for (const group of communities) {
    const owner = group.owner?.username ? `@${group.owner.username}` : 'somebody'
    // The banner is wide, so it makes the big card; the emblem is square and
    // makes the small one rather than being cut into a stripe.
    const wide = picture(group.banner_url)

    const page = {
      type: 'website',
      title: group.name,
      description: lines(
        `${group.name} is a community on Kobblon, run by ${owner}, with ${count(group.member_count, 'member')}.`,
        shorten(group.description, 160),
      ),
      image: wide ?? picture(group.icon_url),
      square: !wide && !!picture(group.icon_url),
      imageAlt: group.name,
    }
    if (group.content_id) add(`c/${group.content_id}/${slug(group.slug)}`, page)
    add(`c/${slug(group.slug)}`, page)
  }

  for (const person of people) {
    const since = person.created_at
      ? new Date(person.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : null

    const page = {
      type: 'profile',
      title: `${person.display_name} (@${person.username})`,
      description: lines(
        `${person.display_name} is on Kobblon${since ? `, here since ${since}` : ''}.`,
        shorten(person.bio, 160),
      ),
      image: picture(person.avatar_url),
      square: !!picture(person.avatar_url),
      imageAlt: person.display_name,
    }
    if (person.content_id) add(`u/${person.content_id}/${slug(person.username)}`, page)
    add(`u/${slug(person.username)}`, page)
  }

  for (const topic of topics) {
    if (topic.category?.is_hidden) continue

    const who = topic.author?.display_name ?? topic.author?.username
    const page = {
      type: 'article',
      title: `${topic.title} | Kobblon Forum`,
      description: lines(
        shorten(topic.body, 180),
        /*
         * The counts go after the words rather than instead of them. A
         * preview whose whole description is "12 replies" tells somebody
         * nothing about whether to click it.
         */
        who ? `Posted by ${who} in ${topic.category?.name ?? 'the Kobblon Forum'}.` : null,
      ),
      imageAlt: topic.title,
    }

    /*
     * The first attached picture, where there is one. Wide rather than
     * square, because a screenshot of somebody's World is a landscape and
     * a square card would crop the middle out of it.
     *
     * The first *picture*, not the first attachment: a post can carry a
     * clip now, and an `og:image` pointing at an mp4 is a card that shows
     * a broken image everywhere it is pasted. A post that is nothing but a
     * clip gets no picture and falls back to the plain card, which is less
     * than it could be and is at least not wrong.
     */
    const stills = (Array.isArray(topic.images) ? topic.images : [])
      .filter((path) => !/\.(mp4|webm|ogv|ogg|mov|m4v)$/i.test(String(path)))
    const shot = stills.length ? pictureIn('forum', stills[0]) : null
    if (shot) page.image = shot

    add(`forum/t/${topic.id}`, page)
  }

  /*
   * The forum bios that have been written, where one has. A forum profile
   * whose bio is null means "the one on my Kobblon profile", so this is a
   * map of the overrides rather than a bio per person.
   *
   * Asked quietly on purpose: this table is newer than the deploy script,
   * and a 404 from a database that has not had 0282 applied yet would
   * otherwise count as a table refusing to answer and leave every
   * published card on the site untouched. Not knowing the overrides costs
   * one line of one preview; getting that wrong costs all of them.
   */
  const forumBios = new Map(
    ((await read('forum_profiles', 'select=user_id,bio&bio=not.is.null&limit=5000', true)) ?? [])
      .map((row) => [row.user_id, row.bio]),
  )

  for (const person of people) {
    /*
     * The same name again, on the forum's own page for them - with their
     * forum bio if they have written one, because the card and the page it
     * is a preview of saying two different things about somebody is worse
     * than the card saying less.
     */
    const page = {
      type: 'profile',
      title: `${person.display_name} | Kobblon Forum`,
      description: lines(
        `${person.display_name} on the Kobblon Community Forum.`,
        shorten(forumBios.get(person.id) ?? person.bio, 160),
      ),
      image: picture(person.avatar_url),
      square: !!picture(person.avatar_url),
      imageAlt: person.display_name,
    }
    add(`forum/u/${slug(person.username)}`, page)
  }

  for (const event of events) {
    if (!event.content_id) continue
    const when = event.starts_at
      ? new Date(event.starts_at).toLocaleDateString('en-GB', {
          weekday: 'long', day: 'numeric', month: 'long',
        })
      : null
    const wide = picture(event.cover_url) ?? picture(event.community?.banner_url)

    const page = {
      type: 'article',
      title: event.title,
      description: lines(
        `An event in ${event.community?.name ?? 'a community'} on Kobblon${when ? `, ${when}` : ''}.`,
        event.attending_count ? `${count(event.attending_count, 'person', 'people')} going.` : null,
        shorten(event.subtitle || event.description, 160),
      ),
      image: wide ?? picture(event.community?.icon_url),
      square: !wide && !!picture(event.community?.icon_url),
      imageAlt: event.title,
    }

    add(`e/${event.content_id}`, page)
    add(`e/${event.content_id}/${slug(slugify(event.title).slice(0, 40) || 'event')}`, page)
  }

  /*
   * Things to wear, at the address the Catalog actually uses: /catalog/TAG,
   * where the tag is the kind's letters and the number - ACCS-1195.
   *
   * The letters are read out of `src/lib/kinds.ts` for the same reason
   * `kindCodes` is: a second copy of that table here is a copy that goes
   * stale the day a kind is added, and the card then promises an address
   * nothing serves.
   */
  const avatarCodes = (() => {
    const source = readFileSync(new URL('../src/lib/kinds.ts', import.meta.url), 'utf8')
    const line = source.match(/avatarCodes[^=]*=\s*\{([^}]*)\}/)
    if (!line) throw new Error('avatarCodes is not where write-item-pages expects it in src/lib/kinds.ts')
    return Object.fromEntries(
      [...line[1].matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map(([, kind, code]) => [kind, code]),
    )
  })()

  /*
   * The cards `render-cards.mjs` drew, if it has run.
   *
   * These are the first choice for every item, ahead of anything in the
   * database, because they are the site's own drawing of the thing and
   * nothing on the platform has a stored preview to prefer instead: not
   * one item of 132. Without them a garment link has no picture at all,
   * and the only picture it COULD have had was the template.
   *
   * Missing is fine and means the cards have not been drawn for this
   * build. Every page falls back exactly as it did before.
   */
  const drawnCards = (() => {
    try {
      return JSON.parse(readFileSync('public/cards/cards.json', 'utf8'))
    } catch {
      return {}
    }
  })()

  /** What each kind is called at the start of a sentence. */
  const kindIs = {
    shirt: 'A shirt', trousers: 'Trousers', tdecal: 'A t-decal',
    accessory: 'An accessory', hair: 'Hair', face: 'A face',
  }

  /** Where it is worn, for the kinds where that is not already the name. */
  const wornWords = {
    hat: 'on the head', front: 'on the front', back: 'on the back',
    neck: 'round the neck', waist: 'round the waist',
    leftHand: 'in the left hand', rightHand: 'in the right hand',
  }

  for (const item of wearables) {
    if (!item.content_id) continue
    const code = avatarCodes[item.kind]
    // A kind with no letters is a kind this script has not been told about.
    // Writing `ITEM-1195` would be writing an address nothing serves.
    if (!code) continue

    const by = item.creator?.username ? `@${item.creator.username}` : 'somebody'
    const where = item.kind === 'accessory' ? wornWords[item.slot] : null

    /*
     * The drawn card first, then the model's own, then the thing's own
     * picture - `cardFor`'s order, because a card that disagrees with the
     * page it links to is worse than no card. An accessory has no picture
     * of its own at all, which is why the middle one exists.
     */
    const bucket = item.image_bucket || 'catalog'

    /*
     * A shirt's own file is its UV template, not a picture of it.
     *
     * Staw pasted three Catalog links into Staff chat and the cards came
     * back showing the flat template sheets: the sleeves and the front and
     * the back laid out in a row on a grey field. Every person in that
     * channel, and every person any of those links is ever pasted to, was
     * shown the garment's working file.
     *
     * The fallback is right for a face or a t-decal, where the file IS the
     * thing you are buying. For a shirt or trousers it is the one file a
     * person should never be handed, and it was last in a chain whose
     * earlier two links are empty for every item on the platform, so it
     * was not a fallback at all. It was the preview.
     *
     * No card is better than this card. A link with no picture is dull; a
     * link that hands out the template is a different thing entirely.
     *
     * And the rule already existed. `cardFor` in `@/lib/api` has had this
     * exact guard for as long as the Catalog has, quoting Staw on why:
     * "i want the previews for both trousers & shirts to be on dummies
     * even in 2d instead of the template cuz then people can steal it and
     * reupload it". The browser honoured it and this script never did, so
     * the Catalog page was safe and the link to it was not. Keep the two
     * in step: a change to one is a change to both.
     */
    const ownFileIsTheThing = item.kind !== 'shirt' && item.kind !== 'trousers'
    const drawn = drawnCards[`${code}-${item.content_id}`]
    const shown = (drawn ? picture(`https://kobblon.com/cards/${drawn}`) : null)
      ?? pictureIn('catalog', item.preview_path)
      ?? preview(item.mesh?.preview_path)
      ?? (ownFileIsTheThing ? pictureIn(bucket, item.image_path) : null)

    add(`catalog/${code}-${item.content_id}`, {
      type: 'website',
      title: item.name,
      description: lines(
        `${kindIs[item.kind] ?? 'Something to wear'}${where ? ` worn ${where}` : ''}`
        + ` by ${by} in the Kobblon Catalog,`
        + ` ${item.price > 0 ? `${item.price} Brix` : 'free'}.`,
        shorten(item.description, 160),
      ),
      image: shown,
      square: !!shown,
      imageAlt: item.name,
    })
  }

  for (const asset of assets) {
    if (!asset.content_id) continue
    const tag = kindCodes[asset.kind] ?? 'IMG'
    // The file itself is protected, so the card says what it is and who made
    // it and shows none of it.
    const by = asset.creator?.username ? `@${asset.creator.username}` : 'somebody'

    const shot = asset.is_public ? preview(asset.preview_path) : null
    const made = asset.created_at
      ? new Date(asset.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : null

    add(`create/${tag}-${asset.content_id}`, {
      type: 'website',
      title: asset.name,
      description: lines(
        `${kindWords[asset.kind] ?? 'Something'} by ${by} on the Kobblon Marketplace, ${tag}-${asset.content_id}${made ? `, up since ${made}` : ''}.`,
        asset.download_count ? `${count(asset.download_count, 'use')}.` : null,
        shorten(asset.description, 160),
      ),
      // The work itself where there is a picture of it: a decal shrunk down,
      // a frame out of a video, drawn by the browser that uploaded it and
      // kept only while the content is listed. The file behind it stays
      // private, and a sound or a font falls back to whoever made it.
      image: shot ?? picture(asset.creator?.avatar_url),
      /*
       * Small card for a mesh, wide for everything else.
       *
       * A mesh render is square and transparent; in a wide card it is
       * letterboxed with bars down both sides and the model ends up a
       * thumbnail in the middle of nothing. A decal or a video frame keeps
       * whatever shape it was drawn in and is better off wide. Same rule as
       * `link_preview` applies for the addresses the database serves, so the
       * two kinds of page do not disagree about one item.
       */
      square: shot ? asset.kind === 'mesh' : !!picture(asset.creator?.avatar_url),
      imageAlt: shot
        ? asset.name
        : asset.creator?.display_name
          ? `${asset.creator.display_name} on Kobblon`
          : asset.name,
    })
  }

  for (const page of pages) {
    let html = describe(document, page)
    if (page.image) {
      html = html
        .replace(
          /<meta property="og:image" content="[^"]*" \/>/,
          `<meta property="og:image" content="${page.image}" />`,
        )
        .replace(
          /<meta name="twitter:image" content="[^"]*" \/>/,
          `<meta name="twitter:image" content="${page.image}" />`,
        )
        // An emblem or somebody's picture is square, so a wide card would cut
        // it into a stripe.
        .replace(
          /<meta name="twitter:card" content="[^"]*" \/>/,
          `<meta name="twitter:card" content="${page.square ? 'summary' : 'summary_large_image'}" />`,
        )
      // The size in the template belongs to the brand card. Nobody knows how
      // big somebody's banner is, and a wrong size is worse than none.
      html = html.replace(
        /<meta property="og:image:width" content="[^"]*" \/>\s*<meta property="og:image:height" content="[^"]*" \/>/,
        '',
      )
    }

    const file = `${into}/${page.path}/index.html`
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
  }

  /*
   * A mark for the publish step: with it, this build knows every card there
   * should be and may clear the old ones out. It is only left when every
   * table answered, because a run that could not read one of them does not
   * know what is missing, and must not delete what it cannot see.
   */
  if (refused === 0) {
    writeFileSync(`${into}/.item-pages`, `${pages.length}\n`)
  } else {
    console.warn(`${refused} of the tables did not answer, so published cards are left alone.`)
  }

  console.log(`Wrote ${pages.length} item pages under ${SITE}.`)
  return pages
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeItemPages().catch((error) => {
    console.warn(`No item pages written: ${error.message}`)
  })
}
