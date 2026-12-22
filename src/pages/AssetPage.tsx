import { useEffect, useMemo, useRef, useState } from 'react'
import { Linkify } from '@/components/ui/Linkify'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faCopy, faLock, faLockOpen, faPen, faTrash, faShieldHalved,
  faTriangleExclamation, faClock, faFlag,
  faThumbsUp, faThumbsDown, faComment, faChevronRight, faTag, faLink, faBoxOpen,
} from '@fortawesome/free-solid-svg-icons'
import { BuyButton } from '@/components/money/BuyButton'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Folder } from '@/components/ui/Tabs'
import { Avatar } from '@/components/ui/Avatar'
import { Input, Textarea } from '@/components/ui/Input'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { Tooltip } from '@/components/ui/Tooltip'
import { useToast } from '@/components/ui/Toast'
import { contentTag, kindCodes, kindIcons, kindLabels } from '@/lib/kinds'
import { MeshView } from '@/components/create/MeshView'
import { MediaPlayer } from '@/components/ui/MediaPlayer'
import { MeshEdit } from '@/components/create/MeshEdit'
import { FontPreview } from '@/components/create/FontPreview'
import { AssetTile } from '@/components/create/AssetTile'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { ReportDialog } from '@/components/social/ReportDialog'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import {
  assetAnalytics, deleteAsset, getAsset, listAssetReviews, listSimilarAssets, rateAsset,
  recordAssetEvent, removeAssetReview, updateAsset, writeAssetReview, buyAsset, priceCeilings,
  ensureAssetPreview,
  dropFromInventory, listForSale, unlistForSale, listingFee, PLATFORM_SHARE,
} from '@/lib/api'
import { useSignedUrl, usePictureUrl } from '@/hooks/useSignedUrl'
import { useTitle } from '@/hooks/useTitle'
import { avatarOf } from '@/lib/avatars'
import { currency } from '@/lib/currency'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { AssetDay, AssetPageItem } from '@/types/db'
import { timeAgo } from '@/lib/format'
import { CurrencyMark } from '@/components/brand/Currency'
import { Verified, isVerified } from '@/components/brand/Verified'
import { By } from '@/components/brand/By'
import { BackLink } from '@/components/ui/BackLink'

const prefixes: Record<string, string> = {
  IMG: 'image', SND: 'audio', VID: 'video', FNT: 'font', MSH: 'mesh', BLD: 'build',
  // What a Build was called before it had its own name.
  MDL: 'build',
}

const sizeLabel = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

/**
 * Whether the person who made this carries the tick.
 *
 * Here rather than inline three times: this page asked `creator_is_admin` in
 * each of those places, which is a different question - it is about rights,
 * not about whether somebody has been verified. Staff showed a tick and a
 * verified creator did not.
 */
const ticked = (asset: AssetPageItem) => isVerified({
  is_admin: asset.creator_is_admin,
  is_verified: asset.creator_is_verified,
})

/**
 * The thing itself, on the left, shown the way that kind of thing wants to be
 * shown: a decal whole rather than cropped, a sound as its square cover with
 * the player beside it, a clip in its own shape, a font set in itself.
 */
function Stage({ asset, previewUrl, fileUrl, textureUrl, onTurn }: {
  asset: AssetPageItem
  previewUrl: string | null
  fileUrl: string | null
  textureUrl: string | null
  onTurn?: (angle: { yaw: number; pitch: number }) => void
}) {
  const [shape, setShape] = useState<{ w: number; h: number } | null>(null)

  /*
   * The cover that would not load.
   *
   * Staw: "when its music it doesnt show the music note on the
   * thumbnail of the item page". The note was there and the code was
   * right - the sound simply had a `preview_path`, so `previewUrl`
   * came back truthy and an `<img>` was drawn instead. The file is not
   * there, the image fails, and a failed `<img>` draws nothing at all.
   * An empty square, not a broken one, which is why it reads as a
   * missing icon rather than a missing picture.
   *
   * A url is not a picture. Only the load tells you that, so the mark
   * comes back when the load fails.
   */
  const [broke, setBroke] = useState(false)
  const cover = previewUrl && !broke ? previewUrl : null

  /*
   * A mesh is a shape, and one angle of a shape is not a shape. The card
   * picture stands in until the file itself has been signed for, so the
   * frame is never empty and never jumps size when the model arrives.
   */
  if (asset.kind === 'mesh') {
    /*
     * The one place that opens turning, because somebody asked for this
     * thing in particular rather than being shown a wall of them. The
     * picture is still a press away, and is what loads first while the
     * model is still being signed for.
     */
    return (
      <MeshView
        start="3d"
        labelled
        previewUrl={previewUrl}
        fileUrl={fileUrl}
        filePath={asset.file_path}
        textureUrl={textureUrl}
        onTurn={onTurn}
      />
    )
  }

  if (asset.kind === 'video') {
    return <MediaPlayer src={fileUrl} kind="video" poster={previewUrl} />
  }

  if (asset.kind === 'font') {
    return <FontPreview src={fileUrl} name={asset.name} />
  }

  if (asset.kind === 'audio') {
    return (
      <div className="grid aspect-square place-items-center overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-raised">
        {cover ? (
          <img
            src={cover}
            alt=""
            draggable={false}
            onError={() => setBroke(true)}
            onContextMenu={(e) => e.preventDefault()}
            className="h-full w-full select-none object-cover"
          />
        ) : (
          /*
           * Sized against the square rather than against the text, so
           * the mark keeps its proportions whatever the cover is worth.
           *
           * `aspect-square` and not `height: 'auto'`. Staw twice: "i
           * want that the sound note audio icon whatever be displayed
           * into the thumbnail". It was there both times. One of ours
           * paints as a mask on an **empty span**, which has no
           * intrinsic height, so `auto` resolved to zero and the note
           * was 38% wide and nothing tall. A Font Awesome `<svg>` has
           * a viewBox and would have been fine, which is why this
           * worked before the drawings landed and why nothing about
           * the call site looks wrong.
           */
          <Glyph
            icon={kindIcons.audio}
            className="aspect-square w-[38%] text-white/25"
          />
        )}
      </div>
    )
  }

  // A decal, whole: the frame takes the picture's shape, and the picture is
  // never cropped to fit a frame that is not its own.
  return (
    <div
      className={cn(
        'grid w-full place-items-center overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-raised',
        shape ? '' : 'aspect-square',
      )}
      style={shape ? { aspectRatio: `${shape.w} / ${shape.h}` } : undefined}
    >
      {cover ? (
        <img
          src={cover}
          alt={asset.name}
          draggable={false}
          onError={() => setBroke(true)}
          onLoad={(e) => setShape({
            w: e.currentTarget.naturalWidth,
            h: e.currentTarget.naturalHeight,
          })}
          onContextMenu={(e) => e.preventDefault()}
          className="h-full w-full select-none object-contain"
        />
      ) : (
        <Glyph
          icon={kindIcons[asset.kind]}
          className="aspect-square w-[34%] text-white/25"
        />
      )}
    </div>
  )
}

/** Thirty days of use, drawn from the numbers themselves rather than invented. */
function UseChart({ days }: { days: AssetDay[] }) {
  const peak = Math.max(1, ...days.map((d) => d.views + d.uses))
  const total = days.reduce((sum, d) => sum + d.views + d.uses, 0)

  if (!total) {
    return <p className="py-4 text-center text-sm text-muted">Nothing yet in the last 30 days.</p>
  }

  return (
    <div className="flex h-32 items-end gap-[3px]" role="img" aria-label="Use over the last 30 days">
      {days.map((day) => {
        const height = ((day.views + day.uses) / peak) * 100
        return (
          <Tooltip
            key={day.day}
            side="top"
            label={`${new Date(day.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${day.views} views, ${day.uses} uses`}
          >
            <div className="flex h-32 flex-1 items-end">
              <div
                className="w-full rounded-t-lg bg-brand transition-colors hover:bg-brand-bright"
                style={{ height: `${Math.max(height, 2)}%` }}
              />
            </div>
          </Tooltip>
        )
      })}
    </div>
  )
}


/**
 * How you come to own something: free or paid, you take it and it lands in
 * your inventory. After that the ID is yours to paste. The file is never
 * handed over either way.
 */
function UsePanel({ asset, onChanged }: { asset: AssetPageItem; onChanged: () => void }) {
  const { profile } = useAuth()
  const toast = useToast()
  const [pending, setPending] = useState(false)

  const tag = contentTag(asset.kind, asset.content_id)
  const mine = profile?.id === asset.creator_id

  const copy = () => {
    void navigator.clipboard?.writeText(tag)
    void recordAssetEvent(asset.id, 'use')
    toast(`${tag} copied. Paste it into your World.`, 'success')
    onChanged()
  }

  if (asset.i_can_use) {
    return (
      <div className="space-y-2">
        <Button block icon={faCopy} onClick={copy}>Copy ID</Button>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          {ticked(asset) ? (
            <Verified className="mt-0.5" />
          ) : (
            <Glyph icon={faShieldHalved} className="mt-0.5 shrink-0" />
          )}
          <span>
            {mine
              ? 'Yours, so you can use it anywhere.'
              : ticked(asset)
                ? 'In your inventory, and verified by Kobblon.'
                : 'In your inventory.'}
          </span>
        </p>
      </div>
    )
  }

  const paid = asset.price > 0

  return (
    <div className="space-y-2">
      <BuyButton
        block
        price={asset.price}
        freeLabel="Get"
        loading={pending}
        disabled={!profile || profile.is_guest}
        onClick={async () => {
          setPending(true)
          try {
            await buyAsset(asset.id)
            toast(
              paid ? `Bought. ${tag} is in your inventory.` : `${tag} is in your inventory.`,
              'success',
            )
            onChanged()
          } catch (err) {
            toast(err instanceof Error ? err.message : 'That did not go through.', 'error')
          } finally {
            setPending(false)
          }
        }}
      />
      <p className="text-xs leading-relaxed text-muted">
        {paid
          ? `The ${currency.plural} go to ${asset.creator_display_name}. You get the right to use ${tag}, not the file.`
          : `Free to take. It lands in your inventory and ${tag} is yours to paste.`}
      </p>
    </div>
  )
}

export default function AssetPage() {
  const { tag = '' } = useParams()
  const { profile, refreshProfile } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('0')
  const [pending, setPending] = useState(false)
  const [panel, setPanel] = useState<'Description' | 'Reviews' | 'Numbers'>('Description')

  /*
   * Where the owner has turned their model to, for taking the card from.
   * A ref and not state: it changes every frame while somebody is dragging,
   * and nothing on this page should redraw because of that - only the button
   * that reads it when it is pressed.
   */
  const turned = useRef<{ yaw: number; pitch: number } | null>(null)
  // The picture tells us its own proportions once it loads.
  const [dropping, setDropping] = useState(false)
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [erasing, setErasing] = useState(false)

  const [prefix, number] = useMemo(() => {
    const match = tag.toUpperCase().match(/^([A-Z]{3})-(\d+)$/)
    return match ? [match[1], Number(match[2])] : ['', NaN]
  }, [tag])

  const item = useAsync(
    async () => (Number.isFinite(number) ? getAsset(number) : null),
    [number],
  )
  const asset = item.data
  const mine = !!profile && asset?.creator_id === profile.id

  const stats = useAsync(
    async () => (mine && asset ? assetAnalytics(asset.id) : []),
    [mine, asset?.id],
  )

  const reviews = useAsync(
    async () => (asset ? listAssetReviews(asset.id) : []),
    [asset?.id],
  )
  const more = useAsync(
    async () => (asset ? listSimilarAssets(asset.id, 12) : []),
    [asset?.creator_id, asset?.id],
  )

  /*
   * The card drawn at upload, the older cover, or a Decal's own file. Three
   * places, two buckets, one hook that knows which is which - putting a
   * `previews` path through the signer for `uploads` is what broke every
   * picture on the site for a day.
   */
  const preview = usePictureUrl(asset ?? {})
  // Sound and video play from a signed URL that expires; there is no link to
  // keep, and the player is told not to offer a download.
  const file = useSignedUrl(
    asset && (asset.kind === 'audio' || asset.kind === 'video' || asset.kind === 'font'
      || asset.kind === 'mesh')
      ? asset.file_path
      : null,
  )
  /*
   * The Decal a mesh wears. `texture_path` is only set when the server has
   * decided this viewer may see that Decal, so asking for a signed address
   * here cannot be a way around the policies - there is nothing to sign
   * when the answer was no.
   */
  const texture = useSignedUrl(asset?.texture_path ?? null)

  useTitle(asset?.name, 'Creator Hub')

  // A view is recorded once the page has actually opened the item.
  useEffect(() => {
    if (asset) void recordAssetEvent(asset.id, 'view')
  }, [asset?.id])

  /*
   * A card picture for work that has none: everything uploaded before
   * previews existed, and anything put back into Create. Only you can draw
   * one for your own content, because only you are given the file, so it
   * happens the next time you open your own page.
   */
  useEffect(() => {
    if (!asset || !mine || !profile || !asset.is_public) return
    void ensureAssetPreview(
      {
        id: asset.id,
        kind: asset.kind,
        file_path: asset.file_path,
        texture_path: asset.texture_path,
      },
      profile.id,
    ).catch(() => null)
  }, [asset?.id, mine, asset?.is_public, profile?.id, asset?.texture_path])

  useEffect(() => {
    setName(asset?.name ?? '')
    setDescription(asset?.description ?? '')
    setPrice(String(asset?.price ?? 0))
  }, [asset?.id])

  if (item.loading) {
    return <div className="space-y-4"><Skeleton className="h-96 w-full" /></div>
  }
  if (item.error) {
    return <ErrorState message={item.error} onRetry={item.reload} />
  }
  if (!asset || (prefix && prefixes[prefix] !== asset.kind)) {
    return (
      <Card>
        <EmptyState
            mood="noResults"
            title="Nothing carries that number!"
            body={`There is no item at ${tag}. It may have been taken down, or it may not be listed.`}
          action={<Button to="/create">Creator Hub</Button>}
        />
      </Card>
    )
  }

  const previewUrl = preview
  const fileUrl = file

  const save = async () => {
    if (!name.trim()) { toast('It needs a name.', 'error'); return }
    setPending(true)
    try {
      const asked = Math.max(0, Math.round(Number(price) || 0))
      if (asked > priceCeilings[asset.kind]) {
        toast(`The most you can charge is ${currency.amount(priceCeilings[asset.kind])}.`, 'error')
        return
      }
      await updateAsset(asset.id, {
        name: name.trim(),
        description: description.trim() || null,
      })

      /*
       * The price is not an ordinary field: putting something up for sale
       * costs something and taking it down hands a quarter of that back, so it
       * goes through its own doors rather than being written to the row.
       */
      if (asked !== asset.price) {
        if (asked > 0) {
          const fee = await listForSale(asset.id, asked)
          toast(`Up for sale at ${asked}. Putting it up cost ${currency.amount(fee)}.`, 'success')
        } else {
          const back = await unlistForSale(asset.id)
          toast(
            back > 0 ? `Off sale. ${currency.amount(back)} came back.` : 'Off sale.',
            'success',
          )
        }
        refreshProfile()
      } else {
        toast('Saved.', 'success')
      }
      setEditing(false)
      item.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not save.', 'error')
    } finally {
      setPending(false)
    }
  }

  const setListed = async (listed: boolean) => {
    try {
      await updateAsset(asset.id, { is_public: listed })
      if (listed && profile) {
        await ensureAssetPreview(
          { id: asset.id, kind: asset.kind, file_path: asset.file_path },
          profile.id,
        ).catch(() => null)
      }
      toast(listed ? 'Back in the Creator Hub.' : 'Taken out of the Creator Hub.', 'success')
      item.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  const sizeText = sizeLabel(asset.byte_size)
  const stamp = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <BackLink to="/create/marketplace">Back to the marketplace</BackLink>

      {/* The head of an item: what it is, who made it, and what you may do
          with it. The file itself is never one of the options. */}
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          {editing ? (
            <Input
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              className="max-w-md"
            />
          ) : (
            <h1 className="font-display text-3xl font-extrabold leading-tight">{asset.name}</h1>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <By
              person={{ username: asset.creator_username, is_verified: ticked(asset) }}
              to={`/create/marketplace?by=${asset.creator_username}`}
            />
            <span className="h-3.5 w-px bg-ink-line" aria-hidden="true" />
            {asset.score === null ? (
              <span className="italic">Not enough ratings</span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Glyph icon={faThumbsUp} className="text-space-bright" />
                <span className="font-bold text-white">{asset.score}%</span>
                <span>({formatCount(asset.votes)} {asset.votes === 1 ? 'vote' : 'votes'})</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Glyph icon={faComment} />
              {formatCount(asset.review_count)} {asset.review_count === 1 ? 'review' : 'reviews'}
            </span>
            <span className="font-mono text-link">{contentTag(asset.kind, asset.content_id)}</span>
            <span>{formatCount(asset.download_count)} uses</span>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <div className="w-56">
            <UsePanel asset={asset} onChanged={item.reload} />
          </div>
          <Menu
            label="More"
            align="right"
            trigger={<MoreButton className="shrink-0" />}
            items={[
              {
                label: 'Copy link',
                icon: faLink,
                onSelect: () => {
                  void navigator.clipboard?.writeText(window.location.href)
                  toast('Link copied.', 'success')
                },
              },
              /*
               * Reportable, like everything else somebody made. The
               * Catalog had this and the Create marketplace did not,
               * which meant the half of the platform where people upload
               * models had no way to say a model was a problem.
               */
              ...(!mine
                ? [{
                    label: 'Report it',
                    icon: faFlag,
                    danger: true,
                    onSelect: () => setReporting(true),
                  }]
                : []),
              ...(asset.i_can_use && !mine
                ? [{
                    label: 'Remove from my inventory',
                    icon: faBoxOpen,
                    danger: true,
                    onSelect: () => setDropping(true),
                  }]
                : []),
              ...(mine
                ? [
                    {
                      label: 'Edit',
                      icon: faPen,
                      /*
                       * The description panel too, because that is where the
                       * form is: choosing Edit from the Reviews tab used to
                       * turn editing on somewhere the person could not see.
                       */
                      onSelect: () => { setEditing(true); setPanel('Description') },
                    },
                    {
                      label: asset.is_public ? 'Take out of the Creator Hub' : 'List in the Creator Hub again',
                      icon: asset.is_public ? faLock : faLockOpen,
                      onSelect: () => setListed(!asset.is_public),
                    },
                    {
                      label: 'Delete',
                      icon: faTrash,
                      danger: true,
                      onSelect: () => setDeleting(true),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </header>

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="asset"
        targetId={asset.id}
        targetName={asset.name}
      />

      {/* Deleting is asked about, and when it cannot go the reason is shown
          here rather than disappearing into the console. */}
      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${asset.name}?`}
        description="The file goes too. Anything using it stops working."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(false)}>Keep it</Button>
            <Button
              variant="danger"
              loading={erasing}
              onClick={async () => {
                setErasing(true)
                try {
                  await deleteAsset(asset.id)
                  toast('Deleted.', 'success')
                  setDeleting(false)
                  navigate('/create/uploads')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'That could not be deleted.', 'error')
                } finally {
                  setErasing(false)
                }
              }}
            >
              Delete it
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          If an ad of yours is using this, take that ad out of its campaign first: it would be
          left pointing at nothing otherwise.
        </p>
      </Dialog>

      <Dialog
        open={dropping}
        onClose={() => setDropping(false)}
        title="Remove this from your inventory?"
        description={
          asset.price > 0
            ? `You paid ${currency.amount(asset.price)} for this. Removing it does not refund them, and taking it again would cost the same.`
            : 'Any World already using it keeps working. You would have to take it again to use it somewhere new.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDropping(false)}>Keep it</Button>
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await dropFromInventory(asset.id)
                  toast('Out of your inventory.', 'info')
                  setDropping(false)
                  item.reload()
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'That did not work.', 'error')
                }
              }}
            >
              Remove it
            </Button>
          </>
        }
      />

      {mine && asset.status !== 'approved' && (
        <p className={cn(
          'flex items-start gap-2 rounded-xl px-4 py-3 text-sm',
          asset.status === 'pending'
            ? 'bg-warn/10 text-warn-bright'
            : 'bg-danger/10 text-danger',
        )}>
          <Glyph
            icon={asset.status === 'pending' ? faClock : faTriangleExclamation}
            className="mt-0.5"
          />
          {asset.status === 'pending'
            ? 'In review. Nobody else can see it until it passes.'
            : asset.review_note ?? 'This was turned down.'}
        </p>
      )}

      {/* The thing on the left, what there is to say about it on the right.
          A clip is given more of the width, because a player squeezed into a
          column is no use to anybody. */}
      <div className={cn(
        'grid gap-4 sm:items-start',
        asset.kind === 'video'
          ? 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'
          : asset.kind === 'audio'
            // A cover is a cover: big enough to see, not a wall.
            ? 'sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]'
            : 'sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]',
      )}>
        <div className="space-y-3">
          <Stage
            key={asset.id}
            asset={asset}
            previewUrl={previewUrl}
            fileUrl={fileUrl}
            textureUrl={texture}
            onTurn={(angle) => { turned.current = angle }}
          />

          <Link
            to={`/create/marketplace?by=${asset.creator_username}`}
            className="flex items-center gap-2 text-sm font-bold hover:text-link"
          >
            <Avatar
              src={avatarOf({ avatar_url: asset.creator_avatar_url })}
              personId={asset.creator_id}
              name={asset.creator_display_name}
              size="xs"
            />
            {/* The handle, like every byline since round 350. */}
            <span className="truncate">@{asset.creator_username}</span>
          </Link>

          {/*
            * Under the thing it changes, so the result is in view while you
            * change it. Only a mesh, and only its owner's.
            *
            * Behind Edit, which is Staw's call and the right one: changing a
            * model or its Decal costs Brix, and a panel with a file picker
            * and a charge on it does not belong open on a page somebody came
            * to in order to look at a shape. Edit is the thing you choose
            * when you came to change something.
            */}
          {mine && editing && asset.kind === 'mesh' && profile && (
            <MeshEdit
              asset={asset}
              userId={profile.id}
              angle={turned}
              onChanged={item.reload}
            />
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {asset.kind === 'audio' && <MediaPlayer src={fileUrl} kind="audio" />}

          {/*
            * What the mesh is wearing, with a way to get to it. A Decal is a
            * piece of content with its own page and its own owner, and a
            * mesh wearing somebody else's should credit them somewhere a
            * person can actually see and follow.
            *
            * Shown whenever there is a Decal at all, including one this
            * viewer may not see the picture of - "it wears something you
            * cannot open" is true and useful, where silence reads as bare.
            */}
          {asset.kind === 'mesh' && asset.texture_content_id && (
            <Link
              to={`/create/${kindCodes.image}-${asset.texture_content_id}`}
              className="flex items-center gap-3 kob-cut border-2 border-ink-line bg-ink-raised px-3 py-2.5 hover:border-brand"
            >
              <Glyph icon={kindIcons.image} className="text-white/40" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-tiny uppercase tracking-wider text-muted">
                  Wearing
                </span>
                <span className="block truncate text-sm font-bold">
                  {asset.texture_name ?? 'A Decal'}
                </span>
              </span>
              <span className="shrink-0 font-mono text-xs text-muted">
                {contentTag('image', asset.texture_content_id)}
              </span>
            </Link>
          )}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Type', value: kindLabels[asset.kind] },
              { label: 'Created', value: stamp(asset.created_at) },
              { label: 'Updated', value: stamp(asset.updated_at) },
              { label: 'Size', value: sizeText },
              {
                label: 'Price',
                value: asset.price > 0
                  ? <span className="inline-flex items-center gap-1.5"><CurrencyMark />{formatCount(asset.price)}</span>
                  : 'Free',
              },
            ].map((fact) => (
              <div key={fact.label}>
                <p className="text-xs text-muted">{fact.label}</p>
                <p className="text-sm font-bold">{fact.value}</p>
              </div>
            ))}
          </div>

          <div>
            <Folder
              label="What to read about this"
              value={panel}
              onChange={setPanel}
              options={[
                { value: 'Description' as const, label: 'Description' },
                { value: 'Reviews' as const, label: 'Reviews', count: asset.review_count || null },
                ...(mine ? [{ value: 'Numbers' as const, label: 'Numbers' }] : []),
              ]}
            >
            {panel === 'Description' && (
              <div>
                {editing ? (
                  <div className="space-y-3">
                    <Textarea
                      label="Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={400}
                    />
                    <Input
                      label={`Price ${currency.inWord}`}
                      type="number"
                      min={0}
                      max={priceCeilings[asset.kind]}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      icon={faTag}
                      hint={`0 means free. The most you can charge for ${kindLabels[asset.kind].toLowerCase()} is ${currency.amount(priceCeilings[asset.kind])}.`}
                      className="max-w-xs"
                    />

                    {/* What it costs to sell, said before it is agreed to. */}
                    {(() => {
                      const asked = Math.max(0, Math.round(Number(price) || 0))
                      if (asked === asset.price) return null

                      if (asked > 0) {
                        const fee = listingFee(asked)
                        const keeps = asked - Math.round((asked * PLATFORM_SHARE) / 100)
                        return (
                          <p className="kob-cut border-2 border-ink-line bg-ink-raised p-3 text-xs leading-relaxed text-muted">
                            Listing costs <span className="font-bold text-white">{fee}</span>{' '}
                            {currency.plural} now, a quarter back if you take it off sale. You keep{' '}
                            <span className="font-bold text-white">{keeps}</span> of every {asked};
                            Kobblon's share is {PLATFORM_SHARE}%.
                          </p>
                        )
                      }

                      return (
                        <p className="kob-cut border-2 border-ink-line bg-ink-raised p-3 text-xs leading-relaxed text-muted">
                          Taking it off sale hands back a quarter of what putting it up cost.
                          Anybody who has already bought it keeps it.
                        </p>
                      )
                    })()}
                    <div className="flex gap-2">
                      <Button variant="yes" loading={pending} onClick={save}>Save</Button>
                      <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                    </div>
                    <p className="text-xs text-muted">
                      A new name goes back through the same check the upload went through.
                    </p>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                    {asset.description
                      ? <Linkify>{asset.description}</Linkify>
                      : 'No description.'}
                  </p>
                )}
              </div>
            )}


            {panel === 'Reviews' && (
              <div className="space-y-5">
                {!mine && (
                  <ReviewBox
                    asset={asset}
                    onDone={() => { item.reload(); reviews.reload() }}
                  />
                )}

                {reviews.loading && <Skeleton className="h-20" />}

                {!reviews.loading && !reviews.data?.length && (
                  <p className="text-sm text-muted">
                    No reviews yet.{mine ? '' : ' Say what you made with it.'}
                  </p>
                )}

                <ul className="space-y-4">
                  {reviews.data?.map((review) => (
                    <li key={review.id} className="flex gap-3">
                      <Avatar src={avatarOf(review)} personId={review.user_id} name={review.display_name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                          <Link to={`/u/${review.username}`} className="font-bold hover:underline">
                            {review.display_name}
                          </Link>
                          {review.up !== null && (
                            <Glyph
                              icon={review.up ? faThumbsUp : faThumbsDown}
                              className={cn('text-xs', review.up ? 'text-space-bright' : 'text-white/40')}
                            />
                          )}
                          <span className="text-xs text-muted">{timeAgo(review.created_at)}</span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                          <Linkify>{review.body}</Linkify>
                        </p>
                      </div>
                      {(mine || review.user_id === profile?.id) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={faTrash}
                          aria-label={`Remove the review by ${review.display_name}`}
                          onClick={async () => {
                            await removeAssetReview(review.id)
                            item.reload()
                            reviews.reload()
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {panel === 'Numbers' && (
              <div>
                {stats.loading ? <Skeleton className="h-32" /> : <UseChart days={stats.data ?? []} />}
                <p className="mt-3 text-xs text-muted">
                  Views and uses over the last 30 days, counted as they happen.
                </p>
              </div>
            )}
            </Folder>
          </div>
        </div>
      </div>

      {!!more.data?.length && (
        <section>
          {/* Their work first, then things like this one: the same kind,
              called something similar, put up around the same time. */}
          <h2 className="kob-stroke mb-3 flex items-center gap-2 font-display text-lg font-extrabold">
            More from {asset.creator_display_name}, and more like this
            <Link
              to={`/create/marketplace?by=${asset.creator_username}`}
              aria-label={`Everything by ${asset.creator_display_name}`}
              className="text-sm text-white/40 transition-colors hover:text-white"
            >
              <Glyph icon={faChevronRight} />
            </Link>
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
            {more.data.map((other) => <AssetTile key={other.id} item={other} />)}
          </div>
        </section>
      )}
    </div>
  )
}

/** Your thumb and your words about somebody else's work. */
function ReviewBox({ asset, onDone }: { asset: AssetPageItem; onDone: () => void }) {
  const { profile } = useAuth()
  const toast = useToast()
  const [body, setBody] = useState('')
  const [pending, setPending] = useState(false)

  const vote = async (up: boolean) => {
    try {
      await rateAsset(asset.id, asset.my_vote === up ? null : up)
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not save.', 'error')
    }
  }

  if (!profile || profile.is_guest) {
    return <p className="text-sm text-muted">Sign in to rate this or leave a review.</p>
  }

  /*
   * A rating from somebody who has never had the thing says nothing about
   * it, so it has to be in your inventory first. Taking a free one costs
   * nothing but the press.
   */
  if (!asset.i_can_use) {
    return (
      <p className="kob-cut border-2 border-ink-line bg-ink-raised px-4 py-3 text-sm text-muted">
        {asset.price > 0
          ? 'Buy it to rate it or write a review.'
          : 'Take it to rate it or write a review. It is free.'}
      </p>
    )
  }

  return (
    <div className="space-y-3 kob-cut border-2 border-ink-line bg-ink-raised p-4">
      <div className="flex items-center gap-2">
        {[true, false].map((up) => (
          <button
            key={String(up)}
            onClick={() => vote(up)}
            aria-pressed={asset.my_vote === up}
            aria-label={up ? 'Rate this up' : 'Rate this down'}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-bold transition-colors',
              asset.my_vote === up
                ? up ? 'bg-space text-on-art' : 'bg-ink-hover text-white'
                : 'bg-ink-card text-white/60 hover:bg-ink-hover hover:text-white',
            )}
          >
            <Glyph icon={up ? faThumbsUp : faThumbsDown} />
            {up ? 'Good' : 'Not for me'}
          </button>
        ))}
      </div>

      <Textarea
        label="Review"
        labelNote="optional"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={600}
        placeholder="What did you build with it?"
      />

      <div className="flex justify-end">
        <Button
          size="sm"
          loading={pending}
          disabled={!body.trim()}
          onClick={async () => {
            setPending(true)
            try {
              await writeAssetReview(asset.id, body)
              setBody('')
              toast('Posted.', 'success')
              onDone()
            } catch (err) {
              toast(err instanceof Error ? err.message : 'That did not post.', 'error')
            } finally {
              setPending(false)
            }
          }}
        >
          Post review
        </Button>
      </div>
    </div>
  )
}
