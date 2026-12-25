/** The body-colour picker, on its own, with the new silhouette. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BodyPicker, BODY_LABELS } from '@/components/avatar/BodyPicker'
import type { BodyPart } from '@/engine'
import '@/index.css'

const START: Record<string, string> = {
  Head: '#f2c9a0', Torso: '#4a5bd6', LeftArm: '#f2c9a0',
  RightArm: '#f2c9a0', LeftLeg: '#2f3550', RightLeg: '#2f3550',
}

function Demo() {
  const [chosen, setChosen] = useState<BodyPart[]>(['LeftArm'])
  return (
    <div className="mx-auto max-w-xs p-6">
      <BodyPicker
        colours={START}
        chosen={chosen}
        onChoose={(p) => setChosen((was) =>
          was.includes(p) ? was.filter((o) => o !== p) : [...was, p])}
      />
      <p className="mt-3 text-center text-xs text-muted">
        {chosen.map((c) => BODY_LABELS[c]).join(', ') || 'nothing picked'}
      </p>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
