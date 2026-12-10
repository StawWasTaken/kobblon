import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Icon } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import { faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import { Pen, PenTab } from '@/components/ui/Pen'
import '@/index.css'

function App() {
  const [card, setCard] = useState<string | null>(null)
  return (
    <div className="space-y-8 bg-ink-base p-8">
      <Pen
        lit
        boxClassName="p-3 pr-12 min-h-[6rem]"
        tools={<>
          <PenTab label="Stickers" on={card === 's'} onPress={() => setCard('s')}><Icon name="reaction-happy-grin" className="h-5 w-5" /></PenTab>
          <PenTab label="GIFs" on={card === 'g'} onPress={() => setCard('g')}><Icon name="gif" className="h-5 w-5" /></PenTab>
          <PenTab label="Emoji" on={card === 'e'} onPress={() => setCard('e')}><Icon name="reaction-smile" className="h-5 w-5" /></PenTab>
        </>}
        send={<button className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-on-art"><Glyph icon={faPaperPlane} className="text-note" /></button>}
      >
        <p className="text-white/40">Say something...</p>
      </Pen>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
