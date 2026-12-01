import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons'
import { draftAnswer, type DraftKind } from '@/lib/api'

/**
 * The button that asks Kobby for the words.
 *
 * Staw: "make it so we can press on a button for kobby to give an answer
 * (keep it playful but a bit formal)" - for an appeal, for a reply to
 * somebody who reported something, for a support ticket.
 *
 * **It fills the box. It does not send anything and it does not decide
 * anything.** What comes back lands in the same textarea somebody would
 * have typed into, and the send button is the one it always was, under
 * their own name. On an appeal that means the outcome is chosen first and
 * handed to the draft, so the words match the decision a person took -
 * the other way round would be a machine deciding appeals and writing the
 * letter that justifies it.
 *
 * It refuses to overwrite work. Something already written is kept and the
 * draft is offered underneath it, because losing four paragraphs to a
 * mis-press is a worse bug than a second press.
 */
export function AskKobby({ kind, id, outcome, text, onDraft, disabled }: {
  kind: DraftKind
  id: string | number
  /** Which answer the draft is written for. An appeal needs one. */
  outcome?: string
  /** What is in the box now, so nothing already typed is thrown away. */
  text: string
  onDraft: (next: string) => void
  disabled?: boolean
}) {
  const say = useToast()
  const [asking, setAsking] = useState(false)

  const ask = async () => {
    setAsking(true)
    try {
      const drafted = await draftAnswer(kind, id, outcome)
      const had = text.trim()
      onDraft(had ? `${had}\n\n${drafted}` : drafted)
      say('Kobby wrote something. Read it before you send it.', 'success')
    } catch (wrong) {
      say(wrong instanceof Error ? wrong.message : 'Kobby had nothing to say.', 'error')
    } finally {
      setAsking(false)
    }
  }

  return (
    <Button
      size="sm"
      variant="subtle"
      loading={asking}
      disabled={disabled}
      onClick={() => void ask()}
      icon={faWandMagicSparkles}
    >
      {asking ? 'Kobby is writing' : 'Ask Kobby to draft it'}
    </Button>
  )
}
