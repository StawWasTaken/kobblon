import { useEffect, useMemo, useRef, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faUpload, faImages, faShapes, faSpinner,
} from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Cropper } from '@/components/ui/Cropper'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import {
  makeSticker, myMedia, mediaPoster, listInventory, assetUrl,
  type Media,
} from '@/lib/api'
import type { OwnedAsset } from '@/types/db'
import { kindAccepts } from '@/lib/kinds'

/**
 * Making one.
 *
 * Staw named four places a sticker can come from: "library image, upload,
 * Creator Hub thing, creator marketplace". Three tabs, not four, and the
 * reason is that the last two are one list - `my_inventory` already holds
 * what you made *and* what you took off the marketplace, with a word
 * saying which. Two tabs over one list, split by a column, would be two
 * places to look for the same decal.
 *
 * Whatever is chosen ends up as a `File`, goes through the Cropper, and is
 * re-encoded as a 512 square. Nothing points at the original: see the note
 * at the top of 0392.
 */
export function MakeSticker({ open, onClose, onMade }: {
  open: boolean
  onClose: () => void
  onMade: () => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [from, setFrom] = useState<'upload' | 'library' | 'things'>('upload')

  /** The picture chosen, before it is cut. */
  const [raw, setRaw] = useState<File | null>(null)
  /** The picture after it is cut, which is what goes up. */
  const [cut, setCut] = useState<File | null>(null)
  const [cutting, setCutting] = useState(false)
  const [label, setLabel] = useState('')
  const [source, setSource] = useState<'upload' | 'library' | 'thing' | 'market'>('upload')
  const [ref, setRef] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** Fetching the bytes of something that is already on Kobblon. */
  const [fetching, setFetching] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  /* Both lists are asked for only when their tab is opened: most people
     upload, and two round trips for a drawer nobody opened is two round
     trips. */
  const [shots, setShots] = useState<Media[] | null>(null)
  const [things, setThings] = useState<OwnedAsset[] | null>(null)

  useEffect(() => {
    if (!open) return
    if (from === 'library' && !shots) {
      void myMedia(60).then((all) => setShots(all.filter((one) => one.kind === 'shot')))
    }
    if (from === 'things' && !things) {
      void listInventory('image').then(setThings)
    }
  }, [open, from, shots, things])

  /* Everything back the way it was, so the card does not open holding the
     last person's picture. */
  useEffect(() => {
    if (open) return
    setRaw(null); setCut(null); setLabel(''); setRef(null)
    setSource('upload'); setFrom('upload'); setBusy(false); setFetching(null)
  }, [open])

  const preview = useMemo(() => (cut ? URL.createObjectURL(cut) : null), [cut])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  /** A picture already on Kobblon, fetched so the Cropper can hold it. */
  const take = async (url: string | null, how: typeof source, said: string, name: string) => {
    if (!url) { toast('That picture would not open.', 'error'); return }
    setFetching(name)
    try {
      const answer = await fetch(url)
      if (!answer.ok) throw new Error('That picture would not open.')
      const bytes = await answer.blob()
      setSource(how)
      setRef(said)
      if (!label.trim()) setLabel(name.slice(0, 40))
      setRaw(new File([bytes], 'picked.png', { type: bytes.type || 'image/png' }))
      setCutting(true)
    } catch {
      toast('That picture would not open. Try another one.', 'error')
    } finally {
      setFetching(null)
    }
  }

  const send = async () => {
    if (!profile || !cut || !label.trim() || busy) return
    setBusy(true)
    try {
      await makeSticker(profile.id, {
        label: label.trim(), file: cut, source, sourceRef: ref,
      })
      toast('Sticker made! Go send it to somebody.', 'success')
      onMade()
      onClose()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog
        open={open && !cutting}
        onClose={onClose}
        title="Make a sticker"
        description="Any picture of yours. It turns into a square you can send anywhere."
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Not now</Button>
            <Button onClick={send} disabled={!cut || !label.trim() || busy}>
              {busy ? 'Making…' : 'Make it'}
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          {/* What it will look like, and what it is called. Above the
              sources, because once a picture is chosen this is the only
              part left to do. */}
          <div className="flex items-center gap-3">
            <div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl border-2 border-ink-line bg-ink/40">
              {preview
                ? <img src={preview} alt="" className="h-full w-full object-contain p-1" />
                : <Glyph icon={faImages} className="text-xl text-muted" />}
            </div>
            <div className="min-w-0 flex-1">
              <Input
                label="Name it"
                value={label}
                onChange={(e) => setLabel(e.target.value.slice(0, 40))}
                placeholder="Plunk being smug"
              />
              {!cut && <p className="mt-1.5 text-xs text-muted">Pick a picture below!</p>}
              {!!cut && (
                <button
                  type="button"
                  onClick={() => setCutting(true)}
                  className="mt-1.5 text-xs font-bold text-brand-bright hover:underline"
                >
                  Cut it again
                </button>
              )}
            </div>
          </div>

          {/* The tray, not the Folder: these three narrow one list of
              pictures rather than switching between three different
              things. `Tabs.tsx` holds that rule. */}
          <Tabs
            label="Where the picture comes from"
            options={[
              { value: 'upload', label: 'Upload', icon: faUpload },
              { value: 'library', label: 'Library', icon: faImages },
              { value: 'things', label: 'Your things', icon: faShapes },
            ]}
            value={from}
            onChange={setFrom}
          />

          {from === 'upload' && (
            <div className="rounded-xl border-2 border-dashed border-ink-line p-6 text-center">
              <input
                ref={file}
                type="file"
                accept={kindAccepts.image}
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0]
                  e.target.value = ''
                  if (!chosen) return
                  setSource('upload')
                  setRef(null)
                  if (!label.trim()) setLabel(chosen.name.replace(/\.[^.]+$/, '').slice(0, 40))
                  setRaw(chosen)
                  setCutting(true)
                }}
              />
              <Glyph icon={faUpload} className="text-2xl text-muted" />
              <p className="mt-2 text-note font-bold">Any picture from this device.</p>
              <Button className="mt-3" variant="ghost" onClick={() => file.current?.click()}>
                Choose a picture
              </Button>
            </div>
          )}

          {from === 'library' && (
            <Grid
              empty="Nothing in your Library yet! Take a picture in a World."
              loading={!shots}
              items={(shots ?? []).map((one) => ({
                id: one.id,
                name: one.title || (one.world_name ? `In ${one.world_name}` : 'A picture'),
                face: mediaPoster(one),
                busy: fetching === one.id,
                pick: () => take(
                  mediaPoster(one), 'library',
                  one.world_name ? `Library, in ${one.world_name}` : 'Library',
                  one.title || one.world_name || 'A picture',
                ),
              }))}
            />
          )}

          {from === 'things' && (
            <Grid
              empty="No decals yet! Make one in the Creator Hub or take one off the marketplace."
              loading={!things}
              items={(things ?? []).map((one) => ({
                id: one.id,
                name: one.name,
                /* A decal's own file is the picture, and it lives in a
                   private bucket, so the address is signed for at the
                   moment it is wanted rather than held. */
                signed: one.file_path,
                busy: fetching === one.id,
                pick: async () => {
                  const url = await assetUrl(one.file_path)
                  await take(
                    url, one.source === 'collected' ? 'market' : 'thing',
                    `${one.name}${one.source === 'collected' ? ', off the marketplace' : ''}`,
                    one.name,
                  )
                },
              }))}
            />
          )}
        </div>
      </Dialog>

      <Cropper
        file={raw}
        aspect={1}
        open={cutting}
        onCancel={() => { setCutting(false); if (!cut) setRaw(null) }}
        onDone={(square) => { setCut(square); setCutting(false) }}
      />
    </>
  )
}

/** The grid both of the two lists are drawn as. */
function Grid({ items, loading, empty }: {
  items: {
    id: string
    name: string
    face?: string | null
    /** A path in the private asset bucket, signed for when it is drawn. */
    signed?: string
    busy?: boolean
    pick: () => void | Promise<void>
  }[]
  loading: boolean
  empty: string
}) {
  if (loading) {
    return <p className="py-8 text-center text-note text-muted">Looking…</p>
  }
  if (!items.length) {
    return <p className="py-8 text-center text-note text-muted">{empty}</p>
  }

  return (
    <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2 overflow-y-auto kob-scroll">
      {items.map((one) => (
        <button
          key={one.id}
          type="button"
          onClick={() => { void one.pick() }}
          title={one.name}
          className="group relative grid aspect-square place-items-center overflow-hidden rounded-lg border-2 border-ink-line bg-ink/40 transition-colors hover:border-brand"
        >
          <Face face={one.face} signed={one.signed} name={one.name} />
          {one.busy && (
            <span className="absolute inset-0 grid place-items-center bg-ink/70">
              <Glyph icon={faSpinner} className="animate-spin text-sm" />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 truncate bg-ink/80 px-1.5 py-1 text-[0.65rem] font-bold">
            {one.name}
          </span>
        </button>
      ))}
    </div>
  )
}

/** A cell's picture, asking for a signed address only if it needs one. */
function Face({ face, signed, name }: { face?: string | null; signed?: string; name: string }) {
  const [url, setUrl] = useState<string | null>(face ?? null)

  useEffect(() => {
    if (face) { setUrl(face); return }
    if (!signed) return
    let live = true
    void assetUrl(signed).then((got) => { if (live) setUrl(got) })
    return () => { live = false }
  }, [face, signed])

  if (!url) return <Glyph icon={faImages} className="text-base text-muted" />
  return <img src={url} alt={name} loading="lazy" className="h-full w-full object-contain p-1" />
}
