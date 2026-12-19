import { useState } from 'react'
import { faFolder, faFolderOpen, faFolderPlus, faLock, faPen, faTrash } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { makeMediaFolder, removeMediaFolder, renameMediaFolder, type MediaFolder } from '@/lib/api'
import { cn } from '@/lib/cn'

/**
 * The folders across the top of your media, and the making of them.
 *
 * Staw: "make it so u can create & edit & delete folders (except the
 * ones automatically created like brixbacks)". So every folder is a
 * chip, the chip you are on is the filter, and the one you are on
 * carries its own rename and delete - unless the platform made it,
 * which is what the little lock says.
 *
 * Deleting a folder does not delete what is in it, and the dialog
 * says so, because somebody tidying up should not have to find that
 * out afterwards.
 */
export function Folders({ folders, all, at, onPick, onChanged }: {
  folders: MediaFolder[]
  /** How many pieces of media there are in total, for the All chip. */
  all: number
  /** The folder being shown, or null for everything. */
  at: string | null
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

  const chip = (on: boolean) => cn(
    'flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-bold transition-colors',
    on
      ? 'border-brand bg-brand/15 text-white'
      : 'border-ink-line bg-ink-raised text-white/70 hover:border-brand/50 hover:text-white',
  )

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onPick(null)} className={chip(at === null)}>
        <Glyph icon={at === null ? faFolderOpen : faFolder} className="text-lede" />
        Everything
        <span className="text-xs font-semibold text-white/45">{all}</span>
      </button>

      {folders.map((one) => (
        <button
          key={one.id}
          type="button"
          onClick={() => onPick(one.id)}
          className={chip(at === one.id)}
        >
          <Glyph icon={at === one.id ? faFolderOpen : faFolder} className="text-lede" />
          <span className="max-w-[12rem] truncate">{one.name}</span>
          {one.auto && <Glyph icon={faLock} className="text-tiny text-white/35" />}
          <span className="text-xs font-semibold text-white/45">{one.items}</span>
        </button>
      ))}

      <Button
        size="sm"
        variant="subtle"
        icon={faFolderPlus}
        onClick={() => { setWords(''); setMaking(true) }}
      >
        New folder
      </Button>

      {/* The one you are in, and what you may do to it. An `auto`
          folder gets neither button rather than two that refuse. */}
      {!!here && !here.auto && (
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

      {!!here?.auto && (
        <p className="text-xs font-semibold text-white/40">
          Kobblon keeps this one for you!
        </p>
      )}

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
        <Input
          label="Name"
          value={words}
          maxLength={40}
          onChange={(e) => setWords(e.target.value)}
        />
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
    </div>
  )
}
