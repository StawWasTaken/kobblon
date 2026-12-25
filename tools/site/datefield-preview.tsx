/**
 * The limited dialog, as Staw photographed it.
 *
 * The calendar was sliced in half: its top showing above the dialog
 * and the TIME row and buttons gone. Not a position bug. The popup is
 * portalled to the body, so it is a sibling of the dialog, and at
 * `z-[80]` it was painted behind a dialog that is `z-[92]`.
 *
 * A real `Dialog` here, not a dialog-shaped div, because a div does
 * not have the dialog's stacking context and the bug would vanish.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog } from '@/components/ui/Dialog'
import { DateTimeField } from '@/components/ui/DateTimeField'
import { Select } from '@/components/ui/Select'
import '@/index.css'

function Limited() {
  const [when, setWhen] = useState('')
  const [pick, setPick] = useState('a')
  return (
    <div className="min-h-screen bg-ink">
      <Dialog
        open
        onClose={() => {}}
        title="Make Ol' Saint Kob Trousers a Limited"
        blurb="After this, nobody can buy it. Everybody who has one keeps it."
      >
        <div className="space-y-4">
          <DateTimeField label="Sells until" value={when} onChange={setWhen} withTime />
          <Select
            label="And a Select, which had the same bug"
            value={pick}
            onChange={setPick}
            options={[
              { value: 'a', label: 'The first one' },
              { value: 'b', label: 'The second one' },
              { value: 'c', label: 'The third one' },
            ]}
          />
        </div>
      </Dialog>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Limited />)
