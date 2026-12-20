import { useState } from 'react'
import {
  faArrowLeft, faFolder, faFolderPlus, faImages, faLock, faPen, faTrash,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { makeMediaFolder, removeMediaFolder, renameMediaFolder, type MediaFolder } from '@/lib/api'

/**
 * Your folders, as a shelf of folders rather than a row of chips.
 *
 * The first go was chips over the grid and Staw said "for folders i
 * want another design". A chip is a filter; a folder is a place, and
 * a place has a cover and something in it. So each one is a tile the
 * size of a media tile, with the newest thing in it showing through
 * and the count on the corner, and opening one swaps the shelf for
 * that folder's own header: the way back, the name, and what you may
 * do to it.
 *
 * Deleting a folder does not delete what is in it, and the dialog
 * says so, because somebody tidying up should not have to find that
 * out afterwards.
 */
export function Folders({ folders, at, coverOf, onPick, onChanged }: {
  folders: MediaFolder[]
  /** The folder being shown, or null for the shelf. */
  at: string | null
  /** A picture for a folder's tile, or null to draw the empty one. */
  coverOf: (id: string) => string | null
  onPick: (id: string | null) => void
  onChanged: () => void
}) {
  const toast = useToast()
  const [making, setMaking] = useState(false)
  const [renaming, setRenaming] = useState<MediaFolder | null>(null)
  const [binning, setBinning] = useState<MediaFolder | null>(null)
  const [words, setWords] = useState('')
  const [busy, setBusy] = useState(false)

  const here = folders.find((one) => one.id === at) ?? null

  const run = async (job: () => Promise<unknown>, said: string) => {
    setBusy(true)
    try {
      await job()
      onChanged()
      toast(said, 'success')
      return true
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That did not work.', 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const dialogs = (
    <>
      <Dialog
        open={making}
        onClose={() => setMaking(false)}
        title="A new folder"
        description="Somewhere to put your clips and pictures."
        footer={
          <>
            <Button variant="ghost" onClick={() => setMaking(false)}>Never mind</Button>
            <Button
              disabled={busy || !words.trim()}
              onClick={async () => { if (await run(() => makeMediaFolder(words), 'Made it!')) setMaking(false) }}
            >
              Make it
            </Button>
          </>
        }
      >
        <Input
          label="Name"
          value={words}
          maxLength={40}
          placeholder="Best jumps"
          onChange={(e) => setWords(e.target.value)}
        />
      </Dialog>

      <Dialog
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Rename it"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenaming(null)}>Never mind</Button>
            <Button
              disabled={busy || !words.trim()}
              onClick={async () => {
                if (!renaming) return
                if (await run(() => renameMediaFolder(renaming.id, words), 'Renamed!')) setRenaming(null)
              }}
            >
              Save it
            </Button>
          </>
        }
      >
        <Input label="Name" value={words} maxLength={40} onChange={(e) => setWords(e.target.value)} />
      </Dialog>

      <Dialog
        open={!!binning}
        onClose={() => setBinning(null)}
        title="Delete this folder?"
        description="Everything inside stays in your media. It just will not be in a folder."
        footer={
          <>
            <Button variant="ghost" onClick={() => setBinning(null)}>Keep it</Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (!binning) return
                if (await run(() => removeMediaFolder(binning.id), 'Gone.')) {
                  onPick(null)
                  setBinning(null)
                }
              }}
            >
              Delete it
            </Button>
          </>
        }
      />
    </>
  )

  /* Inside one: the way back, its name, and its own two buttons. */
  if (here) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink-line bg-ink-raised p-3">
          <Button size="sm" variant="subtle" icon={faArrowLeft} onClick={() => onPick(null)}>
            All folders
          </Button>
          <p className="flex min-w-0 items-center gap-2">
            <Glyph icon={faFolder} className="text-lede" />
            <span className="truncate font-display text-lg font-extrabold">{here.name}</span>
            {here.auto && <Glyph icon={faLock} className="text-xs text-white/35" />}
            <span className="shrink-0 text-sm font-bold text-white/45">
              {here.items} {here.items === 1 ? 'thing' : 'things'}
            </span>
          </p>
          <span className="ml-auto flex items-center gap-2">
            {here.auto ? (
              <span className="text-xs font-semibold text-white/40">Kobblon keeps this one for you!</span>
            ) : (
              <>
                <Button
                  size="sm" variant="subtle" icon={faPen}
                  onClick={() => { setWords(here.name); setRenaming(here) }}
                >
                  Rename
                </Button>
                <Button size="sm" variant="subtle" icon={faTrash} onClick={() => setBinning(here)}>
                  Delete
                </Button>
              </>
            )}
          </span>
        </div>
        {dialogs}
      </>
    )
  }

  /* The shelf. */
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {folders.map((one) => {
          const cover = coverOf(one.id)
          return (
            <button
              key={one.id}
              type="button"
              onClick={() => onPick(one.id)}
              className="group relative block overflow-hidden kob-cut border-2 border-ink-line bg-ink-raised text-left transition-colors hover:border-brand/60"
            >
              <span className="relative block aspect-[4/3] overflow-hidden bg-ink-card">
                {cover ? (
                  <img
                    src={cover}
                    alt=""
                    draggable={false}
                    className="h-full w-full select-none object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center">
                    <Glyph icon={faImages} className="text-3xl text-white/12" />
                  </span>
                )}
                {/* The lip of a folder, over the picture, so a tile of
                    media and a tile of folder are never mistaken. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent"
                />
                <span className="absolute left-2 top-2 grid h-9 w-9 place-items-center rounded-xl bg-black/60 text-on-art backdrop-blur-md">
                  <Glyph icon={faFolder} />
                </span>
                {one.auto && (
                  <span className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-xl bg-black/60 text-on-art backdrop-blur-md">
                    <Glyph icon={faLock} className="text-xs" />
                  </span>
                )}
              </span>
              <span className="flex items-center justify-between gap-2 px-3 py-2.5">
                <span className="truncate text-sm font-bold">{one.name}</span>
                <span className="shrink-0 text-xs font-semibold text-white/45">{one.items}</span>
              </span>
            </button>
          )
        })}

        {/*
          * The same tile as a folder, with a plus where the pictures
          * would be. Staw: "i dont like how the new folder looks, it
          * seems out of place" - it was a dashed box of its own height
          * and its own shape sitting in a row of solid ones, so it read
          * as a hole in the shelf rather than the next thing along.
          */}
        <button
          type="button"
          onClick={() => { setWords(''); setMaking(true) }}
          className="group relative block overflow-hidden kob-cut border-2 border-ink-line bg-ink-raised text-left transition-colors hover:border-brand/60"
        >
          <span className="relative grid aspect-[4/3] place-items-center bg-ink-card">
            <span className="grid h-12 w-12 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-lg text-lede transition-colors group-hover:border-brand/60 group-hover:text-brand-bright">
              <Glyph icon={faFolderPlus} />
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 px-3 py-2.5">
            <span className="truncate text-sm font-bold">New folder</span>
          </span>
        </button>
      </div>
      {dialogs}
    </>
  )
}
