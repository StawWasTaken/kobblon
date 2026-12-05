import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faBolt, faCheck, faKey, faPlus, faSpinner, faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { Tooltip } from '@/components/ui/Tooltip'
import { useAuth } from '@/hooks/useAuth'
import { forgetAccount, rememberedAccounts } from '@/lib/accounts'
import type { RememberedAccount } from '@/lib/accounts'
import { cn } from '@/lib/cn'

/**
 * Who you are at the moment, as the top of the card rather than as the
 * first row of a list.
 *
 * The old card drew the account you are signed in to as one more row with a
 * tick on it, which made the one thing you already know look like one of
 * the things you might press. A card about becoming somebody else should
 * open by saying who you are now.
 */
function Signed({ account }: { account: RememberedAccount | null }) {
  return (
    <div className="relative bg-brand/10 px-5 pb-4 pt-5">
      <div className="flex items-center gap-3.5 pr-10">
        <Avatar
          src={account?.avatarUrl}
          name={account?.displayName ?? 'You'}
          personId={account?.id}
          size="lg"
          className="shrink-0 kob-cut-lg border-2 border-b-4 border-brand/40"
        />
        <div className="min-w-0 flex-1">
          <p className="text-mini font-extrabold uppercase tracking-wide text-brand-bright">
            You, right now
          </p>
          <h2 className="mt-0.5 truncate font-display text-xl font-extrabold leading-tight">
            {account?.displayName ?? 'Signed in'}
          </h2>
          {account && (
            <p className="truncate text-xs text-muted">@{account.username}</p>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * A state pill: whether pressing this row is the whole action.
 *
 * Staw's rule about controls that imply things the runtime does not do
 * applies to a list of accounts as much as to anything else. A row whose
 * session has expired is going to stop and ask for a password, and a row
 * that looks identical to the instant one until you press it is a small
 * lie told four times a day.
 */
function State({ ready, busy, current }: { ready: boolean; busy: boolean; current?: boolean }) {
  if (busy) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-tiny font-extrabold uppercase tracking-wide text-white/50">
        <Glyph icon={faSpinner} className="animate-spin" />
        Going
      </span>
    )
  }
  if (current) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 kob-cut border-2 border-space/50 bg-space/15 px-2 py-0.5 text-tiny font-extrabold uppercase tracking-wide text-space-bright">
        <Glyph icon={faCheck} className="text-mini" />
        This one
      </span>
    )
  }
  return ready ? (
    <span className="flex shrink-0 items-center gap-1.5 kob-cut border-2 border-space/40 bg-space/10 px-2 py-0.5 text-tiny font-extrabold uppercase tracking-wide text-space-bright">
      <Glyph icon={faBolt} className="text-mini" />
      One press
    </span>
  ) : (
    <span className="flex shrink-0 items-center gap-1.5 kob-cut border-2 border-ink-line bg-ink-raised px-2 py-0.5 text-tiny font-extrabold uppercase tracking-wide text-muted">
      <Glyph icon={faKey} className="text-mini" />
      Password
    </span>
  )
}

/** One account on this device, as a tile you press to become it. */
function AccountRow({
  account, busy, onUse, onForget,
}: {
  account: RememberedAccount
  busy: boolean
  onUse: () => void
  onForget: () => void
}) {
  return (
    <li className="group relative">
      <button
        onClick={onUse}
        disabled={busy}
        className={cn(
          'kob-face kob-cut-lg flex w-full items-center gap-3 border-2 border-b-4 border-ink-line bg-ink-raised p-2.5 pr-11 text-left transition-colors',
          'hover:border-brand/60 hover:bg-ink-hover',
          busy && 'opacity-60',
        )}
      >
        <Avatar
          src={account.avatarUrl}
          name={account.displayName}
          personId={account.id}
          size="md"
          className="shrink-0 rounded-xl"
        />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{account.displayName}</span>
          <span className="block truncate text-xs text-muted">@{account.username}</span>
        </span>

        <State ready={!!account.session} busy={busy} />
      </button>

      {/*
        * Forgetting sits inside the tile's own bounds rather than hanging
        * off its corner: it used to be pinned a pixel outside the top
        * right, which put it over the tile above and off the card entirely
        * on the first row.
        *
        * It is the only thing in the reserved right-hand slot, because the
        * pill beside it already says what pressing the tile does. An arrow
        * there as well left three marks fighting over one corner.
        */}
      <Tooltip label={`Forget ${account.displayName}`} side="left">
        <button
          onClick={onForget}
          aria-label={`Forget ${account.displayName}`}
          className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-white/25 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Glyph icon={faXmark} />
        </button>
      </Tooltip>
    </li>
  )
}

/**
 * The accounts you use on this device, and becoming one of them.
 *
 * Switching does not ask for anything: the session for each account is kept
 * here, so pressing a row is the whole action. A password is only ever asked
 * for when the stored session has actually expired, and it is asked for here
 * rather than by throwing you out to the login page.
 *
 * The redesign, which is a change of surface and not of behaviour: the
 * account you are on is the card's head rather than a row; the others are
 * the moulded tiles the rest of the platform is made of, each saying
 * whether it will ask for anything; and the two ways to get a new one are
 * the footer, because they are what you do when none of the list is what
 * you wanted.
 */
export function SwitchAccounts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, switchTo, signOut, signInWithName } = useAuth()
  const navigate = useNavigate()

  const [accounts, setAccounts] = useState(rememberedAccounts)
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState<RememberedAccount | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setAccounts(rememberedAccounts())
    setAsking(null)
    setPassword('')
    setError(null)
  }, [open])

  useEffect(() => {
    if (asking) field.current?.focus()
  }, [asking])

  const arrive = () => {
    onClose()
    navigate('/home')
  }

  const use = async (account: RememberedAccount) => {
    setError(null)
    if (!account.session) {
      setAsking(account)
      return
    }

    setBusy(account.id)
    try {
      if (await switchTo(account)) {
        arrive()
        return
      }
      // The stored session was refused, so this one does need a password.
      setAsking(account)
      setAccounts(rememberedAccounts())
    } finally {
      setBusy(null)
    }
  }

  const sign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!asking) return
    setBusy(asking.id)
    setError(null)
    try {
      await signInWithName(asking.username, password)
      setPassword('')
      arrive()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong password.')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Adding an account steps aside rather than logging out: the account you
   * are leaving keeps its tokens, so coming back to it is one press.
   */
  const addAnother = async (path: string) => {
    onClose()
    await signOut({ keep: true })
    navigate(path)
  }

  const here = accounts.find((account) => account.id === profile?.id) ?? null
  const others = accounts.filter((account) => account.id !== profile?.id)

  /*
   * The password step is its own card: a head naming whose password this
   * is, and no list behind it. Leaving the list up while asking made it
   * look like the question was about all of them.
   */
  if (asking) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title={`Switch to ${asking.displayName}`}
        size="sm"
        head={
          <div className="relative bg-ink-raised px-5 pb-4 pt-5">
            <div className="flex items-center gap-3.5 pr-10">
              <Avatar
                src={asking.avatarUrl}
                name={asking.displayName}
                personId={asking.id}
                size="lg"
                className="shrink-0 kob-cut-lg border-2 border-b-4 border-ink-line"
              />
              <div className="min-w-0 flex-1">
                <p className="text-mini font-extrabold uppercase tracking-wide text-muted">
                  Locked itself
                </p>
                <h2 className="mt-0.5 truncate font-display text-xl font-extrabold leading-tight">
                  {asking.displayName}
                </h2>
                <p className="truncate text-xs text-muted">@{asking.username}</p>
              </div>
            </div>
          </div>
        }
      >
        <form onSubmit={sign} className="space-y-4">
          <p className="text-sm leading-relaxed text-muted">
            This one got signed out on this device, so it wants its password
            one more time. After that it is back to a single press!
          </p>

          <Input
            ref={field}
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            error={error}
            required
          />

          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => { setAsking(null); setPassword(''); setError(null) }}
            >
              Back
            </Button>
            <Button type="submit" className="flex-1" loading={busy === asking.id}>
              Be {asking.displayName}
            </Button>
          </div>
        </form>
      </Dialog>
    )
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Switch accounts"
      size="sm"
      head={<Signed account={here} />}
      footer={
        <div className="flex w-full gap-2">
          <Button
            variant="subtle"
            icon={faPlus}
            className="flex-1"
            onClick={() => addAnother('/login')}
          >
            Add one
          </Button>
          <Button variant="ghost" onClick={() => addAnother('/signup')}>
            Make a new one
          </Button>
        </div>
      }
    >
      <p className="text-mini font-extrabold uppercase tracking-wide text-muted">
        Also on this machine
      </p>

      {others.length ? (
        <ul className="mt-2.5 space-y-2">
          {others.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              busy={busy === account.id}
              onUse={() => use(account)}
              onForget={() => {
                forgetAccount(account.id)
                setAccounts(rememberedAccounts())
              }}
            />
          ))}
        </ul>
      ) : (
        /* Said rather than left blank. An empty area under a heading reads
           as something that failed to load. */
        <p className="mt-2.5 kob-cut-lg border-2 border-dashed border-ink-line px-4 py-6 text-center text-sm leading-relaxed text-muted">
          Just you in here so far! Add another and the pair of them live side
          by side — swapping takes one press and no password.
        </p>
      )}
    </Dialog>
  )
}
