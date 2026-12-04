import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Tickbox } from '@/components/ui/Tickbox'
import { useToast } from '@/components/ui/Toast'
import { setHomeShelves } from '@/lib/api'

/**
 * Every shelf Home can draw, in the order it draws them.
 *
 * The key is what is stored and the title is what the page already says, so
 * the dialog and the page cannot disagree about what somebody is switching
 * off. A shelf added to Home adds a line here and nothing else: it is on for
 * everybody until somebody turns it off, because what is saved is the off
 * list.
 */
export const HOME_SHELVES: { key: string; title: string; note: string }[] = [
  { key: 'played', title: 'Where you left off', note: 'Worlds you were last in' },
  { key: 'clips', title: 'Clips from friends', note: 'What the people you know have made' },
  { key: 'new', title: 'Brand new here', note: 'Worlds published in the last few days' },
  { key: 'mine', title: 'Yours to tinker with', note: 'The Worlds you are building' },
  { key: 'loved', title: 'People loved these', note: 'The best liked on Kobblon' },
  { key: 'saved', title: 'You kept these', note: 'Worlds you saved for later' },
  { key: 'communities', title: 'Your crowds', note: 'The Communities you are in' },
  { key: 'forum', title: 'People are talking', note: "What is going on in the forum" },
]

/**
 * Arranging your own Home.
 *
 * Staw, with Polytoria's beside ours: "we'd like to have a homepage
 * customization too". Theirs is a list of tick boxes and that is the right
 * shape - this is not a layout editor, it is "stop showing me that".
 *
 * A shelf that has nothing in it is already not drawn, so this is only ever
 * about the ones that *would* appear. Nothing here can empty the page of
 * the one thing that is always there - the greeting - because that is not a
 * shelf and is not on this list.
 */
export function ArrangeHome({ open, onClose, hidden, onSaved }: {
  open: boolean
  onClose: () => void
  /** The keys currently switched off. */
  hidden: string[]
  onSaved: (next: string[]) => void
}) {
  const say = useToast()
  const [off, setOff] = useState<string[]>(hidden)
  const [busy, setBusy] = useState(false)

  /* Opened again after a save elsewhere, or cancelled: start from what is
     actually stored rather than from whatever was ticked last time. */
  useEffect(() => { if (open) setOff(hidden) }, [open, hidden])

  const showing = (key: string) => !off.includes(key)
  const toggle = (key: string, on: boolean) =>
    setOff((was) => (on ? was.filter((one) => one !== key) : [...was, key]))

  const save = async () => {
    setBusy(true)
    try {
      await setHomeShelves(off)
      onSaved(off)
      say('Home is yours.', 'success')
      onClose()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not save.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Arrange your Home"
      description="Everything you want on it, and nothing you do not."
      footer={
        <>
          <Button variant="subtle" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="yes" loading={busy} onClick={() => void save()}>Save</Button>
        </>
      }
    >
      <div className="space-y-2">
        {HOME_SHELVES.map((shelf) => (
          <Tickbox
            key={shelf.key}
            on={showing(shelf.key)}
            onChange={(next) => toggle(shelf.key, next)}
            label={
              <span className="min-w-0">
                <span className="block font-bold">{shelf.title}</span>
                <span className="block text-xs text-muted">{shelf.note}</span>
              </span>
            }
          />
        ))}
      </div>
    </Dialog>
  )
}
