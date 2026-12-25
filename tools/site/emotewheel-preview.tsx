/**
 * The emote wheel with your own avatar in every slot instead of a number.
 *
 * This is the website's copy, for seeing that the pictures are readable
 * at the size a slot actually is. The wheel in the game belongs to the
 * applications; what they take from here is `emoteCardUrl`.
 *
 * Mounted bare: no provider, no router.
 */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EMOTES } from '@/engine/k6emotes'
import { emoteCardUrl } from '@/lib/emotecards'
import type { WornLook } from '@/engine/dress'
import '@/index.css'

/* The real shape of a look: body colours, and the things worn. */
const LOOK: WornLook = {
  body: {
    Head: '#f2c9a0', Torso: '#6b8ef2',
    LeftArm: '#f2c9a0', RightArm: '#f2c9a0',
    LeftLeg: '#3c4254', RightLeg: '#3c4254',
  },
  pieces: [],
}

const RING = 232
const SLOT = 96

function Wheel({ rig }: { rig: 'blocky' | 'k6' }) {
  const [pics, setPics] = useState<Record<string, string | null>>({})

  useEffect(() => {
    let on = true
    void (async () => {
      for (const name of EMOTES) {
        const url = await emoteCardUrl(LOOK, name, {
          rig,
          onTrouble: (why) => console.error(name, why),
        })
        if (!on) return
        setPics((had) => ({ ...had, [`${rig}:${name}`]: url }))
      }
      if (on) (window as unknown as { shot: boolean }).shot = true
    })()
    return () => { on = false }
  }, [rig])

  return (
    <div className="relative" style={{ width: RING * 2 + SLOT, height: RING * 2 + SLOT }}>
      <div
        className="absolute rounded-full border-[26px] border-black/70"
        style={{ inset: SLOT / 2 }}
      />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                      font-mono text-xs text-white/70">
        {rig}
      </div>
      {EMOTES.map((name, i) => {
        const turn = (i / EMOTES.length) * Math.PI * 2 - Math.PI / 2
        const left = RING + SLOT / 2 + Math.cos(turn) * RING - SLOT / 2
        const top = RING + SLOT / 2 + Math.sin(turn) * RING - SLOT / 2
        const url = pics[`${rig}:${name}`]
        return (
          <div key={name} className="absolute" style={{ left, top, width: SLOT }}>
            <div className="grid h-[96px] w-[96px] place-items-center rounded-full
                            bg-white shadow-lg">
              {url
                ? <img src={url} alt={name} className="h-[86px] w-[86px] object-contain" />
                : <span className="text-[10px] text-black/40">none</span>}
            </div>
            <p className="mt-1 text-center font-mono text-[11px] text-white">{name}</p>
          </div>
        )
      })}
    </div>
  )
}

function Demo() {
  return (
    <div className="bg-space min-h-screen p-8 text-white">
      <p className="mb-4 font-mono text-sm">
        Your own avatar in every slot. Left: the new rig, all twelve.
        Right: the blocky rig, which only has six.
      </p>
      <div className="flex flex-wrap gap-10">
        <Wheel rig="k6" />
        <Wheel rig="blocky" />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
