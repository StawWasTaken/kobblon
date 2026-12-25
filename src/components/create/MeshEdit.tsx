/*
 * Changing a mesh after it was uploaded.
 *
 * Until now the only way to put a Decal on a mesh, or to fix a model that
 * came out wrong, was to upload the whole thing again - which gives it a new
 * number and loses the uses, the reviews, and every id anybody had already
 * pasted into a World. Staw asked for both, at ten Brix each.
 *
 * The price is shown before the press, not after, and the two sit apart
 * because they are two decisions: a picture can be swapped as often as
 * somebody likes, and a new model changes what every World already using
 * this id is drawing.
 */
import { useRef, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faImage, faCube, faXmark, faRotate } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { CurrencyMark } from '@/components/brand/Currency'
import { useToast } from '@/components/ui/Toast'
import { kindAccepts } from '@/lib/kinds'
import {
  MESH_EDIT_PRICE, decalBehind, redressMesh, replaceMeshFile, redrawMesh,
  itemsUsingMesh,
} from '@/lib/api'
import type { AssetPageItem, AvatarItem } from '@/types/db'

export function MeshEdit({ asset, userId, angle, onChanged }: {
  asset: AssetPageItem
  userId: string
  /**
   * Where the viewer above has been turned to, if anywhere.
   *
   * A ref rather than a value: it changes on every frame of a drag, and a
   * panel that re-rendered each of those would fight the drag it is reading.
   */
  angle?: { current: { yaw: number; pitch: number } | null }
  onChanged: () => void
}) {
  /*
   * What this model is worn as, once it has been swapped.
   *
   * Asked for only after a replace, not on mount: before the swap there
   * is nothing to warn about, and a panel that queries the Catalog every
   * time somebody opens their own mesh is a request nobody asked for.
   */
  const [placed, setPlaced] = useState<AvatarItem[] | null>(null)
  const say = useToast()
  const model = useRef<HTMLInputElement>(null)
  const [tag, setTag] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (what: string, doIt: () => Promise<number>) => {
    setBusy(what)
    try {
      const paid = await doIt()
      /*
       * The card is redrawn too, or the Marketplace keeps showing the model
       * as it was: the picture is taken once at upload, so changing the
       * Decal or the file afterwards used to leave a card that no longer
       * matched the thing on its own page.
       *
       * Best effort, and after the change rather than before. A card that
       * failed to redraw is worth far less than a change that failed to
       * save, so this never turns a successful edit into an error.
       */
      await redrawMesh(asset.id, userId).catch(() => null)
      say(paid > 0 ? `Done. ${paid} Brix.` : 'Done.', 'success')
      onChanged()
    } catch (error) {
      // The server's own words: it says why, and why is the useful part.
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Deliberately not part of `run`: there is nothing to pay and nothing on
   * the server to change, so it says its own words rather than "Done. 0
   * Brix." - which reads as a charge that happened to be free.
   */
  const redraw = async () => {
    setBusy('redraw')
    try {
      const drawn = await redrawMesh(asset.id, userId, angle?.current)
      say(
        drawn
          ? angle?.current ? 'Card taken from this angle.' : 'Card redrawn.'
          : 'That could not be drawn.',
        drawn ? 'success' : 'error',
      )
      if (drawn) onChanged()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const dress = async () => {
    const found = await decalBehind(tag.trim()).catch(() => null)
    if (!found) {
      say('No Decal with that id, or not one you can use.', 'error')
      return
    }
    await run('dress', () => redressMesh(asset.id, found.id))
    setTag('')
  }

  return (
    <div className="space-y-4 rounded-xl border-2 border-ink-line bg-ink-raised p-4">
      <h2 className="font-display text-sm uppercase tracking-wider">Change this mesh</h2>

      {/* --------------------------------------------------- the picture */}
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Glyph icon={faImage} className="text-white/40" />
          {asset.texture_content_id ? 'Wearing a Decal' : 'No Decal on it'}
        </p>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[10rem] flex-1">
            <Input
              label="Decal id"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="IMG-1042"
            />
          </div>
          <Button
            size="sm"
            disabled={!!busy || !tag.trim()}
            onClick={() => void dress()}
          >
            Buy for <CurrencyMark className="mx-0.5" />{MESH_EDIT_PRICE}
          </Button>
          {asset.texture_content_id && (
            <Button
              size="sm"
              variant="subtle"
              disabled={!!busy}
              onClick={() => run('undress', () => redressMesh(asset.id, null))}
            >
              <Glyph icon={faXmark} />
              Take it off
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">
          Any Decal of yours, or one that is listed. Taking one off is free.
        </p>
      </div>

      {/* ------------------------------------------------------ the card */}
      <div className="space-y-2 border-t border-ink-line pt-4">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Glyph icon={faImage} className="text-white/40" />
          The card picture
        </p>
        <Button
          size="sm"
          variant="subtle"
          loading={busy === 'redraw'}
          disabled={!!busy}
          onClick={() => void redraw()}
        >
          <Glyph icon={faRotate} />
          Take the card from this angle
        </Button>
        <p className="text-xs text-muted">
          Free. Turn the model above to the side you want people to see, then
          press this. A mesh file does not say which way it faces, so Kobblon
          has to guess at first; you are the only one who actually
          knows. It also takes the Decal into account, which the picture taken
          at upload may predate.
        </p>
      </div>

      {/* ----------------------------------------------------- the model */}
      <div className="space-y-2 border-t border-ink-line pt-4">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Glyph icon={faCube} className="text-white/40" />
          The model
        </p>

        <input
          ref={model}
          type="file"
          accept={kindAccepts.mesh}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) {
              void run('model', async () => {
                const was = await replaceMeshFile(asset.id, userId, file)
                /* Best effort: a warning that fails to load must not
                   turn a successful replace into an error. */
                setPlaced(await itemsUsingMesh(asset.id).catch(() => []))
                return was
              })
            }
          }}
        />
        <Button size="sm" disabled={!!busy} onClick={() => model.current?.click()}>
          <CurrencyMark />
          {MESH_EDIT_PRICE}
        </Button>
        <p className="text-xs text-muted">
          Keeps {asset.content_id ? `MSH-${asset.content_id}` : 'the same id'}, so
          every World already using it gets the new model. It goes back for
          checking, like any new upload.
        </p>

        {/*
          * The placement does not come with the model.
          *
          * An item's `fit` survives a mesh swap on purpose, so a tuned
          * placement is not thrown away by a re-upload. The cost is that
          * a new model of a different size inherits the old one's
          * scaling and comes out wrong while nothing anywhere fails.
          *
          * Naming the items and their scale rather than saying "check
          * the placement": a creator can act on "Hard Hat, scaled 1.3",
          * and cannot act on a reminder.
          */}
        {placed && placed.length > 0 && (
          <div className="kob-cut border-2 border-warn/60 bg-warn-soft p-3 text-xs">
            <p className="font-extrabold text-warn-bright">
              Check the placement!
            </p>
            <p className="mt-1 text-muted">
              The new model kept the old one&apos;s placement. If it is a
              different size, these will look wrong.
            </p>
            <ul className="mt-2 space-y-0.5">
              {placed.map((one) => {
                const fit = one.fit as { s?: number } | null
                const scaled = typeof fit?.s === 'number' && fit.s !== 1
                return (
                  <li key={one.id} className="flex items-center gap-2">
                    <span className="font-bold">{one.name}</span>
                    {scaled && (
                      <span className="kob-cut border-2 border-warn/60 px-1 font-extrabold text-warn-bright">
                        scaled {fit?.s}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
