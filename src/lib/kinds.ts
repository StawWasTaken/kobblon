import {
  faImage, faMusic, faVideo, faFont, faCube, faShapes,
  faDesktop, faMobileScreenButton, faTabletScreenButton, faGamepad,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { AssetKind, WorldDevice, WorldRegion } from '@/types/db'

/*
 * What each kind of content is called, everywhere.
 *
 * One file, because Kobblon Workspace and the Create pages must not disagree
 * about this. A kind called "Model" in one window and "Mesh" in the other is
 * two products; and the version of that which actually bites is subtler - a
 * list of accepted extensions copied into the Workspace, then a format added
 * here and not there, so a file Kobblon accepts is refused by Kobblon.
 *
 * So the words, the icons, the codes and the accepted extensions live here
 * and nowhere else. The Workspace imports this module rather than a
 * component, because a name is not a component.
 */

export const kindIcons: Record<AssetKind, IconDefinition> = {
  image: faImage,
  audio: faMusic,
  video: faVideo,
  font: faFont,
  build: faShapes,
  mesh: faCube,
}

export const kindLabels: Record<AssetKind, string> = {
  image: 'Decal',
  audio: 'Audio',
  video: 'Video',
  font: 'Font',
  build: 'Build',
  mesh: 'Mesh',
}

/** The letters in front of the number every piece of content carries. */
export const kindCodes: Record<AssetKind, string> = {
  image: 'IMG', audio: 'SND', video: 'VID', font: 'FNT', build: 'BLD', mesh: 'MSH',
}

/**
 * The letters in front of a Catalog item's number.
 *
 * Its own table rather than an extension of `kindCodes`: an avatar item is
 * not an asset, the two numbering runs are separate, and a shirt and a mesh
 * can both be 104 without either being wrong. The apps read this too, so a
 * link to a Catalog item means the same thing in all three places.
 */
export const avatarCodes: Record<string, string> = {
  shirt: 'SHRT', trousers: 'TRSR', tdecal: 'TDCL',
  accessory: 'ACCS', hair: 'HAIR', face: 'FACE', bodypart: 'BODY',
}

/**
 * What each kind of wearable is called, in the singular.
 *
 * Here because this file is where the words live, and because there were
 * three copies of this list - the item page, the create page and the shelf -
 * which is how one of them ends up saying "Decal" while the others say
 * "T-decal". The applications read this too.
 */
export const avatarKindLabels: Record<string, string> = {
  shirt: 'Shirt', trousers: 'Trousers', tdecal: 'T-decal',
  accessory: 'Accessory', hair: 'Hair', face: 'Face',
  /*
   * Said as two words where somebody reads it. The code and the column say
   * `bodypart`, because that is one kind and not two.
   */
  bodypart: 'Body part',
}

/**
 * A saved outfit's number, with its own code in front.
 *
 * Outfits are not `avatar_items` and never were - they are an arrangement
 * of them - so they get their own code rather than borrowing one and
 * reading as a kind of hat in every address they appear in.
 */
export const outfitTag = (id: number | null | undefined) =>
  id ? `OUTF-${id}` : ''

/** A Catalog item's number, with its kind in front. */
export const avatarTag = (kind: string, id: number | null | undefined) =>
  id ? `${avatarCodes[kind] ?? 'ITEM'}-${id}` : ''

/** The number out of such a tag, or out of a bare number. */
export const avatarNumber = (tag: string): number | null => {
  const found = Number(String(tag).trim().replace(/^[A-Za-z]+-/, ''))
  return Number.isFinite(found) && found > 0 ? found : null
}

/**
 * A World's number, the way the rest of the product says it.
 *
 * The Hub's setup page used to be addressed by the row's uuid, which is
 * the only place on Kobblon that did: an asset is `/create/DCL-88120` and
 * a World's own page is `/worlds/1069/…`. `worldNumber` reads WLD-1069, a
 * bare 1069, or neither, so links already sent still land.
 */
export const worldTag = (id: number | null | undefined) => (id ? `WLD-${id}` : '')

/**
 * A flick's number, with its own code in front.
 *
 * Staw: "i want that each flick has its own ID, like what we did for
 * items". Its own code rather than borrowing one, for the same reason an
 * outfit has `OUTF`: a flick is not an asset and the two numbering runs
 * are separate, so `FLK-12` and `IMG-12` can both exist without either
 * being wrong.
 */
export const flickTag = (id: number | null | undefined) => (id ? `FLK-${id}` : '')

/** The number out of `FLK-12`, or out of a bare 12. */
export const flickNumber = (ref: string): number | null => {
  const found = Number(String(ref).trim().replace(/^[Ff][Ll][Kk]-/, ''))
  return Number.isFinite(found) && found > 0 ? found : null
}

export const worldNumber = (ref: string): number | null => {
  const found = Number(String(ref).trim().replace(/^[Ww][Ll][Dd]-/, ''))
  return Number.isFinite(found) && found > 0 ? found : null
}

/** The number every piece of content carries, with its kind in front. */
export const contentTag = (kind: AssetKind, id: number | null) =>
  id ? `${kindCodes[kind]}-${id}` : ''

/**
 * What a file picker offers for each kind.
 *
 * Kobblon's own part file is `.kbfl`, which is JSON under a name no browser
 * has a type for, so the extension has to be offered explicitly or the
 * picker greys it out.
 */
export const kindAccepts: Record<AssetKind, string> = {
  image: 'image/png,image/jpeg,image/gif,image/webp,image/avif',
  audio: 'audio/mpeg,audio/ogg,application/ogg,audio/wav,audio/aac,audio/flac,.mp3,.ogg,.wav,.flac,.aac',
  video: 'video/mp4,video/webm,video/ogg,.mp4,.webm',
  font: 'font/woff2,font/woff,font/ttf,font/otf,.woff2,.woff,.ttf,.otf',
  // `.obj` is plain text and no browser has a type for it, so the
  // extension has to be offered explicitly the same way `.kbfl` is.
  mesh: 'model/gltf-binary,model/gltf+json,.glb,.gltf,.obj',
  build: '.kbfl,application/json',
}

/**
 * The most a file of each kind may weigh, in bytes.
 *
 * Staw: "uploading anything 3d accepts large files basically 100MB would be
 * cool". A hair card with a texture set and a couple of levels of detail
 * does not fit in twenty-five megabytes, and everything else still should.
 *
 * This is a **copy** of `upload_limit(text)` in the database, and the
 * database is the one that decides: the dialog has to know before it starts
 * uploading, and asking the server whether a file may be picked is a round
 * trip for every file picker. If these two ever disagree, the upload is
 * refused on insert and the dialog looks broken - so they change together,
 * in the same round.
 */
export const kindMaxBytes: Record<AssetKind, number> = {
  image: 25 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
  video: 25 * 1024 * 1024,
  font: 25 * 1024 * 1024,
  build: 25 * 1024 * 1024,
  mesh: 100 * 1024 * 1024,
}

/** The same number as a round word, for the line under a file picker. */
export const kindMaxLabel = (kind: AssetKind) =>
  `${Math.round(kindMaxBytes[kind] / 1024 / 1024)} MB`

/**
 * Kinds that are made rather than uploaded.
 *
 * A Build is an arrangement of parts, and the thing that arranges parts is
 * the Workspace, which publishes it from there. A file picker for one would
 * be a file picker for a file nothing can make.
 */
export const madeElsewhere: AssetKind[] = ['build']

/** The kinds somebody can actually choose in an upload dialog. */
export const uploadableKinds = (Object.keys(kindLabels) as AssetKind[])
  .filter((one) => !madeElsewhere.includes(one))

// ------------------------------------------------- what a World runs on

/**
 * The four machines a World can say it plays on, with the words and the
 * drawings for them.
 *
 * Here rather than in either page because Discover filters by them and the
 * Creator Hub sets them, and a World that says "Computer" in one place and
 * "Desktop" in the other is two products. The applications import this for
 * the same reason.
 */
export const deviceLabels: Record<WorldDevice, string> = {
  computer: 'Computer',
  phone: 'Phone',
  tablet: 'Tablet',
  console: 'Console',
}

export const deviceIcons: Record<WorldDevice, IconDefinition> = {
  computer: faDesktop,
  phone: faMobileScreenButton,
  tablet: faTabletScreenButton,
  console: faGamepad,
}

export const everyDevice = Object.keys(deviceLabels) as WorldDevice[]

/**
 * Where a server can be, in words.
 *
 * Regions and not countries: a filter whose options mostly find nothing is
 * a filter that lies, and a server lives in a datacentre rather than in a
 * country. The list matches the check on `world_servers.region` (0342), and
 * Discover only offers the ones actually reported as live.
 */
export const regionLabels: Record<WorldRegion, string> = {
  'eu-west': 'Western Europe',
  'eu-central': 'Central Europe',
  'na-east': 'North America, east',
  'na-west': 'North America, west',
  'south-america': 'South America',
  asia: 'Asia',
  oceania: 'Oceania',
  africa: 'Africa',
}
