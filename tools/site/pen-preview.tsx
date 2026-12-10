import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { Icon } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import { faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import { Pen, PenTab } from '@/components/ui/Pen'
import { EmojiCard } from '@/components/chat/EmojiCard'
import { Linkify } from '@/components/ui/Linkify'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'

function App() {
  const [card, setCard] = useState<string | null>(null)
  return (
    <div className="space-y-8 bg-ink-base p-8 pt-80">
      <MemoryRouter>
        <p className="max-w-xl whitespace-pre-wrap text-sm text-white/75">
          <Linkify>{'come say hi at discord.gg/kobblon or www.youtube.com/@kobblon. my page is kobblon.com/u/staw, rated 3.5 and https://example.com/x!'}</Linkify>
        </p>
      </MemoryRouter>
      <div className="w-[22rem]">
      <Pen
        lit
        card={<EmojiCard onPick={() => {}} onClose={() => {}} />}
        
        tools={<>
          <PenTab label="Stickers" on={card === 's'} onPress={() => setCard('s')}><Icon name="sticker" className="h-5 w-5" /></PenTab>
          <PenTab label="GIFs" on={card === 'g'} onPress={() => setCard('g')}><Icon name="gif" className="h-5 w-5" /></PenTab>
          <PenTab label="Emoji" on={card === 'e'} onPress={() => setCard('e')}><Icon name="reaction-smile" className="h-5 w-5" /></PenTab>
        </>}
        send={<button className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-hover text-white/50"><Glyph icon={faPaperPlane} className="text-note" /></button>}
      >
        <p className="py-0.5 text-white/55">Send a message</p>
      </Pen>

      </div>
      <div className="w-[22rem] overflow-hidden rounded-2xl bg-ink-card">
        <EmojiCard onPick={() => {}} onClose={() => {}} />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
