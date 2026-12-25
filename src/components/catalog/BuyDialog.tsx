/*
 * Asking before the Brix move.
 *
 * It was the site's generic `Confirm` with the price written into a bullet
 * list, which reads as a warning about a mistake rather than as a receipt
 * somebody is about to agree to. A purchase is worth its own card: the thing
 * being bought with its picture, what it costs, what that leaves, and one
 * button.
 *
 * It owns no money and makes no decision. The page hands it a thing and what
 * to do if yes, so it can be mounted anywhere - the item page, a shelf card,
 * the Workspace - and so the only place that spends Brix stays the server.
 */
import { Picture } from '@/components/brand/Picture'
import { Glyph } from '@/components/brand/Glyph'
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/brand/Icon'
import { CurrencyMark } from '@/components/brand/Currency'
import { formatCount } from '@/lib/format'
import { WornPicture } from '@/components/catalog/WornPicture'
import { cn } from '@/lib/cn'

export function BuyDialog({
  open, onClose, onBuy, busy, name, kind, price, picture, item, balance, note, klubPrice,
}: {
  open: boolean
  onClose: () => void
  onBuy: () => void | Promise<void>
  busy?: boolean
  name: string
  kind?: string
  price: number
  picture?: string | null
  /**
   * The thing itself, where the caller has it. A garment has no plain
   * address any more - its template is not its picture - so this card draws
   * it on the mannequin like every other shelf does, and falls back to
   * `picture` for anything that is its own picture.
   */
  item?: {
    id: string
    kind?: string | null
    slot?: string | null
    preview_path?: string | null
    mesh_preview_path?: string | null
    image_path?: string | null
    image_bucket?: string | null
  } | null
  /** What they hold now, so "what this leaves" is answered on the card. */
  balance: number
  /** One extra line, for a limited closing or anything else worth saying. */
  note?: string
  /*
   * What Klub Kobblon would make this cost, when that is less than the
   * person is being asked for. Left out, nothing is offered: avatar items
   * have no Klub price, and only a Gamepass passes this.
   */
  klubPrice?: number
}) {
  const short = balance < price
  const left = balance - price

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Buy ${name}?`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="yes" loading={busy} disabled={short} onClick={() => void onBuy()}>
            {short ? 'Not enough Brix' : 'Buy it'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden kob-cut border-2 border-ink-line bg-ink-raised">
            {item
              ? <WornPicture item={item} className="p-1" wholeBundle />
              : <Picture src={picture} alt={name} fit="contain" className="h-full w-full" pictureClassName="p-1" />}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-extrabold">{name}</p>
            {kind && <p className="text-xs capitalize text-muted">{kind}</p>}
            <p className="mt-1 inline-flex items-center gap-1 text-sm font-bold">
              {price > 0
                ? <><CurrencyMark />{formatCount(price)}</>
                : <span className="text-space-bright">Free</span>}
            </p>
          </div>
        </div>

        {/*
          * What it costs and what it leaves, as two lines of one sum. The
          * second is the one somebody actually wants and the one a price tag
          * never answers.
          */}
        <dl className="space-y-1.5 kob-cut border-2 border-ink-line bg-ink-raised p-3 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">You have</dt>
            <dd className="inline-flex items-center gap-1 font-semibold">
              <CurrencyMark />{formatCount(balance)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-ink-line pt-1.5">
            <dt className="text-muted">{short ? 'You are short' : 'This leaves'}</dt>
            <dd className={cn(
              'inline-flex items-center gap-1 font-bold',
              short ? 'text-danger' : 'text-white',
            )}>
              <CurrencyMark />{formatCount(Math.abs(left))}
            </dd>
          </div>
        </dl>

        {/*
          * The offer, under the sum, the way the World window puts it
          * under Buy. Only when it is really an offer: a member is
          * already paying the lower price above.
          */}
        {klubPrice !== undefined && klubPrice < price && (
          <Button to="/klub" variant="subtle" block>
            <Icon name="klub-badge" className="h-4 w-4" />
            Get it for {formatCount(klubPrice)} with Klub Kobblon
          </Button>
        )}

        {note && (
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Glyph icon={faTriangleExclamation} className="mt-0.5 text-warn-bright" />
            <span>{note}</span>
          </p>
        )}

        <p className="text-mini leading-relaxed text-muted">
          It is yours to keep and you can put it on straight away. Brix are
          spent the moment you press, and a purchase is not undone.
        </p>
      </div>
    </Dialog>
  )
}
