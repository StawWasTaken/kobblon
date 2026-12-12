import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import {
  faXmark, faPenToSquare,
  faGear, faArrowLeft, faPen, faRightFromBracket, faCheck,
} from '@fortawesome/free-solid-svg-icons'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingMark } from '@/components/ui/Loading'
import { Skeleton } from '@/components/ui/States'
import { Tooltip } from '@/components/ui/Tooltip'
import { NewGroupDialog } from './NewGroupDialog'
import { Composer } from '@/components/chat/Composer'
import { MessageRow, DeletedRun } from './MessageRow'
import { SafetyNote } from './SafetyNote'
import { usePersonActions } from '@/components/social/personActions'
import { TimeSeparator } from './TimeSeparator'
import { ReportDialog } from '@/components/social/ReportDialog'
import { MakeSticker } from '@/components/stickers/MakeSticker'
import { useStickerPeek } from '@/components/stickers/StickerPeek'
import { forgetOwnStickers } from '@/components/chat/StickerCard'
import { useAuth } from '@/hooks/useAuth'
import { useNarrow } from '@/hooks/useWidth'
import {
  chatRoster, conversationName, myPartyChat, leaveParty, deleteMessage, editMessage, ignorePerson, listMessages,
  markConversationRead, sendMessage, startConversation, unignorePerson,
  myChatStanding, chatCardSeen, renameConversation, leaveConversation,
  type ChatStanding,
} from '@/lib/api'
import { ChatSuspended } from '@/components/chat/ChatSuspended'
import { ChatLockedBar } from '@/components/chat/ChatLockedBar'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/cn'
import type { Conversation, Message } from '@/types/db'
import { avatarOf, nameOf } from '@/lib/avatars'
import { profileLink } from '@/lib/links'
import { LivePresenceLabel } from '@/components/ui/PersonAvatar'
import { useWhereabouts } from '@/hooks/usePresenceStore'
import { useThoughts } from '@/hooks/useThoughtStore'
import { useParty } from '@/hooks/useParty'
import { useNickname } from '@/hooks/useNicknames'
import { PartyWiring } from '@/components/social/PartyDock'

/*
 * The phone's party screen, as an id the roster can never hold.
 *
 * `phone` is a conversation id or 'list'; a party with no chat is
 * neither, so it gets a name of its own rather than a third piece of
 * state that could disagree with this one.
 */
const PARTY_SCREEN = 'party:none'
import { FriendsWindow } from '@/components/chat/FriendsWindow'
import { ConversationFace, soloOf } from '@/components/chat/ConversationFace'

/*
 * The standing lives here, once.
 *
 * It used to be a hook called in two places - the dock, and every open
 * conversation - which is two separate answers to one question. The card
 * is rendered by the dock and the only thing that pokes a standing awake
 * on a refusal is a conversation's failed send, so a suspension handed out
 * mid-sentence locked the bar and never raised the card: the copy that
 * learned it was not the copy that draws it. One standing, shared.
 */
type Quiet = ReturnType<typeof useChatStanding>
type ChatValue = {
  openConversation: (id: string) => void
  quiet: Quiet
  /**
   * Open the chat on a phone. The bottom bar carries the chat now, so the
   * thing that opens it is no longer inside this file.
   */
  openChat: () => void
  /** Whether the phone sheet is showing, so the bar can say it is on. */
  chatOpen: boolean
  /** Unread across every conversation, for the bar's number. */
  chatUnread: number
}

/*
 * A default, and it matters: `useChatDock` is read by things that mount
 * outside this provider - the Workspace's panels among them - and a context
 * with no default throws there. `useAuth` does throw, and that has taken a
 * panel down twice.
 */
const ChatContext = createContext<ChatValue>({
  openConversation: () => {},
  quiet: { standing: null, left: '', read: () => {}, ask: () => {}, again: false, reopen: () => {} },
  openChat: () => {},
  chatOpen: false,
  chatUnread: 0,
})

/** Lets any page pop a conversation open in the dock. */
export const useChatDock = () => useContext(ChatContext)

/*
 * Two windows, not three.
 *
 * The windows are the width the applications' chat card is now - a line of
 * chat wants to sit on one line - and three of those plus the list is
 * wider than most screens. Two and the list is 1248 pixels, which is a
 * laptop. Staw asked for the dock to carry the card's design; this is the
 * one number that had to move to let it.
 */
const MAX_OPEN = 2
const LIST_STATE = 'kobblon.chat.listOpen'

/**
 * How wide every window in the corner is, and how tall when it is open.
 *
 * Written once because there are two kinds of window down there - the
 * friends list and however many conversations - and they stand on the same
 * line. Staw asked for them to be the same size, and the way a pair like
 * that comes apart is not somebody disagreeing about the number: it is one
 * of them being changed for a good reason and the other not being found.
 * Here there is nothing to find.
 *
 * `20rem` across and `26rem` tall, which is portrait by a comfortable
 * margin and is the shape the list already was.
 */
const DOCK_SHAPE = 'w-80'
const DOCK_TALL = 'h-[26rem]'

/** The dock remembers whether it was left open, per device. */
function useRemembered(key: string, fallback: boolean) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored === null ? fallback : stored === 'true'
    } catch {
      return fallback
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, String(value))
    } catch {
      // Blocked storage just means it does not persist.
    }
  }, [key, value])

  return [value, setValue] as const
}

function Window({
  conversation, onClose, onOpened, full, unattended, onAttend,
}: {
  conversation: Conversation
  onClose: () => void
  onOpened: (conversationId: string) => void
  /**
   * This window opened itself because something arrived, not because
   * anybody asked for it.
   *
   * It matters for one thing: an opened window marks the conversation
   * read, and a window that opened while you were reading another page
   * has not been read by anybody. So an unattended one leaves the count
   * alone until it is touched - a press, a focus, or writing in it.
   */
  unattended?: boolean
  /** Touched, so it counts as read from here on. */
  onAttend?: () => void
  /**
   * Filling the screen instead of sitting in the corner.
   *
   * Staw: "the chat docks for mobile isnt convenient and we cant see the
   * chat docks". A 288-pixel window pinned to the bottom right of a phone
   * is a desktop idea, and the dock was `hidden md:flex` anyway - so on a
   * phone there was no chat at all. The same component, given the whole
   * screen, rather than a second chat written for small windows.
   */
  full?: boolean
}) {
  /*
   * Redrawn when a private nickname changes, so the name over a chat and
   * the name on every line in it follow at once rather than on the next
   * navigation. One subscription for the window, not one per message.
   */
  useNickname()
  const { profile } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [details, setDetails] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [reporting, setReporting] = useState(false)
  /** The make-a-sticker card, opened from the plus in the sticker picker. */
  const [making, setMaking] = useState(false)
  /*
   * Pressing a sticker somebody sent you opens the keep-it card. Staw:
   * "if somebody uses a sticker in a chat ... u basically have access to
   * it if u see it".
   */
  const peek = useStickerPeek()
  /* Renaming the group, from the details panel. `null` while nobody is. */
  const [naming, setNaming] = useState<string | null>(null)
  /* What the server says it is called, once somebody has renamed it here.
     The row in the list is refreshed on its own poll; this is so the
     window's own header changes the moment the name takes. */
  const [renamed, setRenamed] = useState<string | null | undefined>(undefined)
  const [leaving, setLeaving] = useState(false)
  /* A card open under the box, so the window can make room for it. */
  const [card, setCard] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)

  /*
   * Who can be mentioned here, and whose `@name` lights up in what has
   * already been said. The members of this conversation and nobody else:
   * on a dock that list is whoever you can talk to, which is the website's
   * rule rather than the World's "whoever is in the room".
   */
  const talking = useMemo(
    () => new Set(conversation.members.map((one) => one.username.toLowerCase())
      .concat(profile?.username ? [profile.username.toLowerCase()] : [])),
    [conversation.members, profile?.username],
  )

  /* What they are thinking, which is what the line under a name says. */
  useThoughts(conversation.members)
  /* And where they are, which the channel cannot see for anybody in
     the Launcher. */
  useWhereabouts(conversation.members)

  const name = renamed === undefined
    ? conversationName(conversation)
    : conversationName({ ...conversation, title: renamed })
  /*
   * One other person, or a room.
   *
   * It used to count: one member meant a private chat. `members` is
   * everybody but you, so a party of two and a group of two both counted
   * as one - and got that person's face, that person's name, and the card
   * offering to block them, in a window that was not about them. `soloOf`
   * asks what the conversation is instead.
   */
  const solo = soloOf(conversation)

  // A row for a friend nobody has messaged yet carries no real conversation
  // until the first message opens one.
  const pending = conversation.id.startsWith('friend:')

  /*
   * Ignoring somebody from inside the chat itself, which is where you
   * usually decide you have had enough of it. Blocking asks first, because
   * it ends the friendship and empties the chat out of both lists.
   */
  const [covered, setCovered] = useState(Boolean(conversation.ignored))
  const people = usePersonActions(() => onClose())

  const toggleIgnore = async (targetId: string) => {
    try {
      if (covered) {
        await unignorePerson(targetId)
        setCovered(false)
      } else {
        await ignorePerson(targetId)
        setCovered(true)
      }
    } catch {
      setError('That did not work.')
    }
  }

  useEffect(() => {
    if (pending) {
      setLoading(false)
      return
    }
    let active = true
    listMessages(conversation.id)
      .then((rows) => active && setMessages(rows))
      .finally(() => active && setLoading(false))
    if (profile && !unattended) markConversationRead(conversation.id, profile.id)
    return () => { active = false }
  }, [conversation.id, profile, pending, unattended])

  useEffect(() => {
    if (pending) return
    const channel = supabase
      .channel(`dock:${conversation.id}`)
      .on('postgres_changes',
        {
          event: 'INSERT', schema: 'public', table: 'messages',
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const incoming = payload.new as Message
          setMessages((all) => (all.some((m) => m.id === incoming.id) ? all : [...all, incoming]))
        })
      /*
       * Edits and deletions, too.
       *
       * Only inserts were listened for, so an edit or a deletion reached
       * the other side on their next reload and not before - they sat
       * reading a sentence that had been taken back minutes ago. A delete
       * here is an update of `is_removed`, so both arrive as the same
       * event and the row is simply replaced by whatever the server now
       * holds.
       */
      .on('postgres_changes',
        {
          event: 'UPDATE', schema: 'public', table: 'messages',
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const changed = payload.new as Message
          setMessages((all) => all.map((m) => (m.id === changed.id ? changed : m)))
        })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [conversation.id, pending])

  useEffect(() => {
    if (!collapsed && !details) bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages, collapsed, details])

  const { quiet } = useChatDock()
  const locked = Boolean(quiet.standing && !quiet.standing.over)

  /**
   * Send something, which is usually what is in the box.
   *
   * A GIF is the one thing that is not: the card sends the address as the
   * whole message the moment one is picked, because a GIF *is* the
   * message - `gifIn` is the rule both sides already carry - and putting
   * an address in the box would be asking somebody to press send on a
   * line of text they cannot read.
   */
  const submit = async (e?: React.FormEvent, instead?: string) => {
    e?.preventDefault()
    const body = (instead ?? draft).trim()
    if (!body || !profile) return
    if (!instead) setDraft('')
    setError(null)
    try {
      const target = pending
        ? await startConversation(conversation.id.replace('friend:', ''))
        : conversation.id
      await sendMessage(target, profile.id, body)
      if (pending) onOpened(target)
    } catch (err) {
      if (!instead) setDraft(body)
      setError(err instanceof Error ? err.message : 'That did not send.')
      /*
       * A suspension given while somebody is sitting here was only ever
       * caught by this failing, and nothing then told the window - so the
       * box stayed typable and the card never came up. Asking again on any
       * refusal is one call and needs no guess at which refusal it was;
       * reading the error text to decide would be a window parsing English
       * the server is free to reword.
       */
      quiet.ask()
    }
  }

  /* Touched: read it, and tell the dock so the window stops being one
     that nobody has looked at. */
  const attend = () => {
    if (!unattended) return
    if (profile) markConversationRead(conversation.id, profile.id)
    onAttend?.()
  }

  return (
    <section
      onPointerDown={attend}
      onFocusCapture={attend}
      className={cn(
        'pointer-events-auto flex flex-col overflow-hidden border-ink-line bg-ink-card',
        /* A window that opened itself says so: the same lit edge the
           unread rows wear, until somebody looks at it. */
        unattended && !full && 'ring-2 ring-brand-bright/70',
        full
          ? 'h-full w-full'
          /*
            * The dock's own shape, rather than a card with a chat in it.
            * Staw: the docks should be "more unique". So: a wider window,
            * a deeper corner at the top, and a brand line along the head
            * of it - the same line the rail uses for where you are, which
            * is what makes a window that is open read as a place you are
            * rather than a panel lying on the page.
            */
          : cn(
              DOCK_SHAPE,
              'rounded-t-2xl border-2 border-b-0 border-t-0 shadow-pop',
              'before:absolute before:inset-x-0 before:top-0 before:h-[3px]',
              /* Blue is Kobblon and green is the party, which is the band
                 it has worn since it had a window of its own. */
              conversation.party_id ? 'before:bg-space' : 'before:bg-brand-bright',
              'relative transition-[height] duration-150 motion-reduce:transition-none',
              /*
               * One size for every window in the corner, and it is the
               * friends list's. Staw, with the two of them side by side:
               * "for the friends chat docks i want it to be the same
               * ratio and size as the 'Friends Chat' dock". They sit on
               * the same line at the foot of the page, and two windows
               * that are nearly but not quite the same shape read as one
               * of them being a different kind of thing - which is the
               * reason the list was given the conversation's chrome in
               * the first place. Measuring the window off the screen
               * while the list beside it was measured in rem is exactly
               * how they came apart: at `50vh` the conversation was
               * taller than the list on every screen and the same height
               * as it on none.
               *
               * So `DOCK_SHAPE` is written once, above, and both of them
               * take it.
               *
               * A card is the one thing that moves it. The grid is a
               * fixed 19rem whatever the screen is, and the window grows
               * by it rather than giving it the conversation's room - a
               * card that pushes the box off the bottom is a card you
               * cannot type beside. `85vh` catches the short screens,
               * where the conversation gives up the difference instead.
               */
              collapsed
                ? 'h-14'
                : card
                  ? 'h-[45rem] max-h-[85vh]'
                  : DOCK_TALL,
            ),
      )}
      aria-label={`Chat with ${name}`}
    >
      <header className={cn(
        'flex shrink-0 items-center gap-2 border-b border-ink-line bg-ink-card px-2',
        /*
         * Flat, like the applications' chat card. Staw, with three
         * pictures of the in-game one: adapt that design here. Its head
         * is a title and a way out and a hairline, and nothing else - a
         * *tinted* head reads as a second surface stacked on the window,
         * which is why this is a flat fill and not a gradient: darker
         * than the card under it, the same colour as it.
         *
         * `bg-ink` and not `bg-black/30`: black at a third over a white
         * card is a grey bar, so in daylight the head came out a dull
         * slab with the window's own white under it. The page colour is
         * darker than the card in the dark and lighter in daylight, which
         * is the same idea said in a way both themes can answer.
         */
        full ? 'h-12' : 'h-14',
      )}>
        {details ? (
          <>
            <button
              onClick={() => setDetails(false)}
              aria-label="Back to the conversation"
              className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
            >
              <Glyph icon={faArrowLeft} />
            </button>
            <h3 className="flex-1 truncate font-display text-sm font-extrabold tracking-wide">
              {conversation.party_id ? 'Party' : 'Chat details'}
            </h3>
          </>
        ) : (
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left transition-colors hover:bg-ink-hover"
            aria-expanded={!collapsed}
          >
            {/*
              * The picture and the name, and nothing under them.
              *
              * A line saying what they are doing went in here and came
              * straight back out; Staw, holding it up against the
              * Launcher: "for your friend theres no online under it, its
              * just your friends pfp + his displayname". The dot on the
              * picture already says whether they are around, and the row
              * in the list beside this window says the rest.
              *
              * The name is in the pixel face, like every other dock head.
              */}
            <ConversationFace conversation={conversation} size="sm" />
            <span className="truncate font-display text-note font-extrabold tracking-wide text-white">
              {name}
            </span>
          </button>
        )}

        {/*
          * A party has details too.
          *
          * It lost them for a round, when the panel was a chat's panel
          * wearing a party's name. It is not any more: it is who is in
          * here, you included, and the way out - which a party has as much
          * as a group does. Staw: the two should be "uniformized (kinda)".
          */}
        {!details && (
          <Tooltip label="Chat details" side="top">
            <button
              onClick={() => { setDetails(true); setCollapsed(false) }}
              aria-label="Chat details"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
            >
              <Glyph icon={faGear} />
            </button>
          </Tooltip>
        )}
        {/*
          * The way out is the player list's cross, to the pixel: round 53
          * named the size, the corner and the colour, and two crosses in
          * one product that are nearly the same is the kind of difference
          * nobody can defend.
          */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
        >
          <Glyph icon={faXmark} />
        </button>
      </header>

      {!collapsed && details && (
        <div className="flex-1 overflow-y-auto p-3 kob-scroll">
          {/*
            * A group can be renamed and walked out of; a chat between two
            * people can be neither. There is nothing to name - it is
            * called by who is in it - and leaving would mean the other
            * person writing into a room nobody is in, which is what
            * unfriending is for.
            */}
          {/* A party is called Party. It is the one group here that did
              not get its name from whoever made it. */}
          {conversation.is_group && !conversation.party_id && !pending && (
            <div className="mb-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Name</p>

              {naming === null ? (
                <button
                  onClick={() => setNaming((renamed === undefined ? conversation.title : renamed) ?? '')}
                  className="flex w-full items-center gap-2 rounded-lg border-2 border-ink-line bg-ink-raised px-2.5 py-2 text-left text-sm transition-colors hover:border-brand-bright/50"
                >
                  <span className="min-w-0 flex-1 truncate font-bold">{name}</span>
                  <Glyph icon={faPen} className="shrink-0 text-mini text-muted" />
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      const held = await renameConversation(conversation.id, naming)
                      setRenamed(held)
                      setNaming(null)
                      setError(null)
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'That name did not take.')
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    autoFocus
                    value={naming}
                    onChange={(e) => setNaming(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Escape') setNaming(null) }}
                    maxLength={48}
                    placeholder="Nothing, and it goes by who is in it"
                    aria-label="What this group is called"
                    className="h-8 min-w-0 flex-1 rounded-lg border-2 border-ink-line bg-ink-raised px-2.5 text-sm placeholder:text-white/25 focus:border-brand focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save the name"
                    title="Save the name"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-b-[5px] border-brand-deep bg-brand text-on-art transition-colors hover:bg-brand-bright active:mt-[3px] active:border-b-2"
                  >
                    <Glyph icon={faCheck} className="text-xs" />
                  </button>
                </form>
              )}

              {error && <p className="text-xs text-danger">{error}</p>}
            </div>
          )}

          {/*
            * Everybody in it, you included.
            *
            * `members` is everybody but you, so this list was the room
            * minus the person reading it - which in a chat between two
            * people is one name, and in a party of three is two. Staw: "in
            * chat details you should be able to see every member of a DM,
            * GC, Party (including you)". You go last, because a list of
            * people you know reads better with you at the end of it than
            * at the top.
            */}
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            Members
            <span className="ml-1.5 font-extrabold text-white/50">
              {conversation.members.length + (profile ? 1 : 0)}
            </span>
          </p>
          <ul className="space-y-1">
            {[...conversation.members, ...(profile ? [{
              id: profile.id,
              username: profile.username,
              display_name: profile.display_name,
              avatar_url: profile.avatar_url,
              is_online: true,
              last_seen_at: new Date().toISOString(),
              in_space_id: profile.in_space_id,
              closed_at: null,
              is_banned: false,
            } as typeof conversation.members[number]] : [])].map((member) => (
              <li key={member.id}>
                <Link
                  to={profileLink(member)}
                  className="flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-ink-hover"
                >
                  <Avatar src={avatarOf(member)} personId={member.id} name={nameOf(member)} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-bold">{nameOf(member)}</span>
                      {member.id === profile?.id && (
                        <span className="shrink-0 text-tiny font-extrabold uppercase tracking-wide text-brand-bright">
                          You
                        </span>
                      )}
                    </span>
                    <LivePresenceLabel person={member} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {conversation.is_group && !pending && (
            <button
              onClick={async () => {
                setLeaving(true)
                try {
                  /* The same button, because a party and a group are the
                     same window now - it is what is behind it that
                     differs. Walking out of a party chat is walking out of
                     the party; there is no chat left to stay in. */
                  if (conversation.party_id) await leaveParty()
                  else await leaveConversation(conversation.id)
                  onClose()
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'That did not work.')
                  setLeaving(false)
                }
              }}
              disabled={leaving}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-danger/40 px-2.5 py-2 text-sm font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            >
              <Glyph icon={faRightFromBracket} className="text-xs" />
              {conversation.party_id ? 'Leave the party' : 'Leave this group'}
            </button>
          )}
        </div>
      )}

      {!collapsed && !details && (
        <>
          {/*
            * The party, over its own chat.
            *
            * Staw: "the dock with the green band but under the members
            * theres the chat". So this is one window and not two - who you
            * are with, then what they are saying - rather than a party
            * panel beside a chat panel saying the same thing twice.
            */}
          {conversation.party_id && <PartyWiring compact />}

          {/*
            * Both axes are named. `overflow-y-auto` on its own is not one
            * axis - CSS turns the other from `visible` into `auto` the
            * moment either is anything else - so one unbreakable word puts
            * a scrollbar along the bottom and lets the whole window slide
            * sideways. The applications hit it first; Staw: "just make it
            * so we cant scroll to the right".
            */}
          {/*
            * No `space-y` here on purpose.
            *
            * Every message is wrapped in a div so the time separator can
            * ride above it, so a gap set on this container applied to the
            * wrapper **and** `MessageRow`'s own `mt-2` applied inside it -
            * two margins for one gap, plus the separator's own padding on
            * top of both. Staw: "why do we have big spaces in messages".
            * The run spacing belongs to the row, which is the only thing
            * that knows whether this message continues a run.
            */}
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-ink-card px-2.5 py-2.5 kob-scroll">
            {loading && (
              <div className="space-y-2">
                {[0, 1].map((i) => <Skeleton key={i} className="h-8 w-2/3" />)}
              </div>
            )}

            {/* Stays at the top of the history rather than only showing when
                the conversation is empty. */}
            {!loading && solo && (
              <SafetyNote
                className="mb-1"
                person={solo}
                ignored={covered}
                onIgnore={() => toggleIgnore(solo.id)}
                onBlock={() => people.askFor({ kind: 'block', person: solo })}
                onReport={() => setReporting(true)}
              />
            )}

            {!loading && !messages.length && !solo && (
              <p className="py-4 text-center text-xs text-muted">Say something to the group.</p>
            )}

            {messages.map((m, i) => {
              const before = messages[i - 1]
              const apart = before
                ? new Date(m.created_at).getTime() - new Date(before.created_at).getTime()
                : Infinity
              // A quarter of an hour of silence is worth marking.
              const gap = apart > 15 * 60_000

              /*
               * A run of deleted messages is one line.
               *
               * Staw, looking at six of them stacked up one side: "if
               * theres a lot then regroup the text". The run is counted
               * here rather than inside the row because this is the only
               * place that can see the messages either side of one - a
               * row drawing itself knows nothing about its neighbours,
               * which is why six of them each drew the same sentence.
               *
               * The first of a run draws the line and every other one
               * draws nothing. A time separator still breaks a run, so a
               * gap of an hour between two deletions is still an hour.
               */
              if (m.is_removed) {
                if (before?.is_removed && !gap) return null
                let count = 0
                for (let at = i; at < messages.length; at += 1) {
                  const one = messages[at]
                  if (!one.is_removed) break
                  if (at > i) {
                    const since = new Date(one.created_at).getTime()
                      - new Date(messages[at - 1].created_at).getTime()
                    if (since > 15 * 60_000) break
                  }
                  count += 1
                }
                return (
                  <div key={m.id}>
                    {gap && <TimeSeparator at={m.created_at} />}
                    <DeletedRun count={count} />
                  </div>
                )
              }

              const grouped = Boolean(
                before && before.sender_id === m.sender_id && !before.is_removed
                && !gap && apart < 5 * 60_000,
              )

              return (
                <div key={m.id}>
                  {gap && <TimeSeparator at={m.created_at} />}
                  <MessageRow
                    message={m}
                    onSticker={peek.onSticker}
                    mine={m.sender_id === profile?.id}
                    grouped={grouped}
                    covered={covered}
                    people={talking}
                    me={profile?.username}
                    sender={
                      m.sender_id === profile?.id
                        ? {
                            id: profile.id,
                            username: profile.username,
                            display_name: profile.display_name,
                            avatar_url: profile.avatar_url,
                            is_guest: profile.is_guest,
                            is_online: profile.is_online,
                            last_seen_at: profile.last_seen_at,
                            in_space_id: profile.in_space_id,
                          }
                        : conversation.members.find((member) => member.id === m.sender_id)
                    }
                    onEdit={async (body) => {
                      // The stored row, not the typed text: an edit can come
                      // back masked, and painting what was typed would hide
                      // that until a reload.
                      const saved = await editMessage(m.id, body)
                      setMessages((all) => all.map((x) => (x.id === m.id ? saved : x)))
                    }}
                    onDelete={async () => {
                      await deleteMessage(m.id)
                      setMessages((all) =>
                        all.map((x) => (x.id === m.id ? { ...x, is_removed: true } : x)))
                    }}
                  />
                </div>
              )
            })}
            <div ref={bottom} />
          </div>

          <form onSubmit={submit} autoComplete="off" className="flex shrink-0 flex-col">
            {error && !locked && (
              <p className="border-t border-ink-line px-3 py-1.5 text-xs text-danger">{error}</p>
            )}

            {/*
              * The panel replaces the box rather than greying it out. A
              * disabled input under a line of red reads as something that
              * went wrong; a panel that names the rule reads as a decision,
              * which is what it is - and it is what somebody sees for the
              * whole hour, so it carries the same account the card gave
              * once, and offers the card again.
              */}
            {locked ? (
              <div className="border-t border-ink-line p-2">
                <ChatLockedBar
                  until={quiet.standing!.until}
                  onOver={quiet.ask}
                  channels={quiet.standing!.channels}
                  ruleOrd={quiet.standing!.rule_ord}
                  ruleTitle={quiet.standing!.rule_title}
                  reason={quiet.standing!.reason}
                  source={quiet.standing!.source}
                  onDetails={quiet.reopen}
                />
              </div>
            ) : (
              <Composer
                id={`draft-${conversation.id}`}
                value={draft}
                onChange={setDraft}
                onSend={() => void submit()}
                onSendText={(body) => void submit(undefined, body)}
                members={conversation.members}
                me={profile?.username}
                onCard={setCard}
                onMakeSticker={() => setMaking(true)}
              />
            )}
          </form>
        </>
      )}

      {solo && (
        <ReportDialog
          open={reporting}
          onClose={() => setReporting(false)}
          targetType="profile"
          targetId={solo.id}
          targetName={nameOf(solo)}
        />
      )}

      {/* Making a sticker from the chat picker. Mounted here rather than
          in `Composer`: that one is the Workspace's too, and the card
          needs the signed-in account and a Cropper. */}
      <MakeSticker
        open={making}
        onClose={() => setMaking(false)}
        onMade={forgetOwnStickers}
      />

      {peek.dialog}

      {people.dialog}
    </section>
  )
}

function useChatStanding() {
  const mine = useId()
  const [standing, setStanding] = useState<ChatStanding | null>(null)
  const [left, setLeft] = useState('')
  /** Somebody pressed "what happened" on the locked panel. */
  const [again, setAgain] = useState(false)

  const ask = useCallback(() => { void myChatStanding().then(setStanding) }, [])
  useEffect(() => { ask() }, [ask])

  /*
   * Being told, rather than finding out.
   *
   * Asking on mount and at the end of the clock misses the one case that
   * matters most: a suspension handed out while somebody is sitting here.
   * Before this, the first they knew of it was a message of theirs
   * failing, which is the worst possible way to learn it.
   *
   * The row is heard, not read: realtime hands over a `chat_timeouts` row
   * and the card is worked out by `my_chat_standing` from it, so there is
   * one place that decides what a suspension means rather than a second
   * assembled here out of a payload. The row policy is what keeps this
   * private - realtime applies it, so somebody hears about their own
   * suspension and nobody else's.
   */
  useEffect(() => {
    /*
     * The topic carries the instance's own id, because this hook runs in
     * two places - the dock, and each open conversation - and two channels
     * on one topic is not two listeners. The second subscribe is refused,
     * and whichever panel unmounts first takes the other's down with it, so
     * the dock would quietly stop hearing anything the moment somebody
     * closed a conversation.
     */
    const channel = supabase
      .channel(`my-chat-standing:${mine}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_timeouts' },
        () => ask(),
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [ask, mine])

  /*
   * And a way that does not depend on the socket.
   *
   * Realtime only delivers once `chat_timeouts` is in the publication, and
   * a dropped socket is silent - the card simply never appears, which is
   * exactly how this read when it was broken. Asking again when the tab
   * comes back to the front, and every half minute while it is in front,
   * costs one small call and means the worst case is thirty seconds late
   * rather than "until you reload".
   */
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') ask() }
    document.addEventListener('visibilitychange', again)
    window.addEventListener('focus', again)
    const timer = setInterval(again, 30_000)
    return () => {
      document.removeEventListener('visibilitychange', again)
      window.removeEventListener('focus', again)
      clearInterval(timer)
    }
  }, [ask])

  useEffect(() => {
    if (!standing || standing.over) return
    const tick = () => {
      const ms = new Date(standing.until).getTime() - Date.now()
      if (ms <= 0) { ask(); return }
      const all = Math.ceil(ms / 1000)
      setLeft(`${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [standing, ask])

  const read = useCallback(() => {
    if (!standing) return
    setAgain(false)
    // Already marked read: this is somebody closing it a second time,
    // which the server has nothing to learn from.
    if (!standing.seen) void chatCardSeen(standing.id, standing.over)
    // Seen is seen: the card goes now rather than after a round trip, and
    // the row behind it is what stops it coming back.
    setStanding(standing.over ? null : { ...standing, seen: true })
  }, [standing])

  /*
   * Asking to read it again.
   *
   * The card is shown once and then the row says it has been seen, so the
   * reason, the rule and the evidence were readable for as long as somebody
   * left the card up and never again - while the suspension itself lasts an
   * hour. This is local on purpose: it re-opens the card without touching
   * `seen`, because pressing "what happened" is not the same event as being
   * told, and overwriting the row would mean a second suspension skipped
   * its own announcement.
   */
  const reopen = useCallback(() => setAgain(true), [])

  // Memoised because this now goes through a context: a fresh object every
  // render would hand every conversation a new value on every render of the
  // dock.
  return useMemo(
    () => ({ standing, left, read, ask, again, reopen }),
    [standing, left, read, ask, again, reopen],
  )
}

export function ChatDock({ children }: { children: ReactNode }) {
  const quiet = useChatStanding()
  const { profile } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [openIds, setOpenIds] = useState<string[]>([])
  /* Open the first time somebody sees it, and however they left it after. */
  const [listOpen, setListOpen] = useRemembered(LIST_STATE, true)
  const [making, setMaking] = useState(false)

  const load = useCallback(async () => {
    if (!profile) {
      setConversations([])
      setLoading(false)
      return
    }
    try {
      setConversations(await chatRoster())
    } catch {
      setConversations([])
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => { load() }, [load])

  /*
   * A party's chat is an ordinary conversation, so it appears in this list
   * the moment the party exists - but nothing here would hear about it
   * until the next message landed. The party provider already listens to
   * the three party tables, so the id of the party you are in is the
   * signal: it changes, the list is asked again.
   */
  const { party: myParty } = useParty()
  useEffect(() => { load() }, [myParty?.id, load])

  /*
   * The party window opens itself, once.
   *
   * It is what the panel beside the chats used to do - you are in a party,
   * there it is - and Staw wants that back with a way to put it away:
   * "you can close it and open it from the friends tab". So the party id
   * it was last closed on is remembered, and a party you shut stays shut
   * until you open it from the Party tab or until it is a different party.
   */
  const [shutParty, setShutParty] = useState<string | null>(null)
  /*
   * The party, with no party chat behind it.
   *
   * Pressing the party strip asked the database for the party's chat and
   * opened that - and somebody who has only been *asked* into a party has
   * no party and therefore no chat, so the press did nothing at all. That
   * strip is the one place an invitation is ever shown, so an invitation
   * could not be answered from anywhere on the website. Staw, who could
   * see it sitting there: "for party docks u cant open it if u click on
   * it".
   *
   * So the chat is the happy path and this is the rest of it: a small
   * window with the party panel in it - the invitation, Join and No, who
   * is with you, where you are going.
   */
  const [partyOpen, setPartyOpen] = useState(false)
  const openParty = useCallback(() => {
    setShutParty(null)
    void myPartyChat()
      .then((chat) => {
        if (chat) {
          /*
           * One party in the dock, never two.
           *
           * The party chat window already carries the party across its
           * top - the faces, where it is going, Join and No on an
           * invitation - so opening this panel beside it drew the same
           * party twice, side by side, which is what Staw photographed.
           * The chat wins whenever there is one; this panel is for the
           * case where there is no party and therefore no chat.
           */
          setPartyOpen(false)
          setOpenIds((all) => (all.includes(chat) ? all : [chat, ...all].slice(0, MAX_OPEN)))
        } else setPartyOpen(true)
      })
      /* A press that asks the database a question must not depend on the
         answer arriving: if the ask fails, the panel opens anyway, which
         is where the invitation is. A dead button is the bug being fixed
         here, and it would come straight back on a dropped request. */
      .catch(() => setPartyOpen(true))
  }, [])
  useEffect(() => {
    if (!myParty?.id || shutParty === myParty.id) return
    let wanted = true
    void myPartyChat().then((chat) => {
      if (wanted && chat) {
        /* A party exists now, so its chat is the one place it lives. */
        setPartyOpen(false)
        setOpenIds((all) => (all.includes(chat) ? all : [chat, ...all].slice(0, MAX_OPEN)))
      }
    })
    return () => { wanted = false }
  }, [myParty?.id, shutParty])

  /*
   * Windows that opened themselves, and have not been looked at.
   *
   * Kept apart from `openIds` because the difference is not "is it on
   * screen" but "did anybody ask for it": only these skip marking the
   * conversation read, and only these wear the lit edge.
   */
  const [unattended, setUnattended] = useState<string[]>([])
  /*
   * Read through refs, not captured.
   *
   * The subscription is set up once per sign-in; the width and the
   * standing both change while it is up. Closing over either would make
   * this effect re-subscribe every time somebody rotated a phone, and -
   * worse - the version that did not re-subscribe would be deciding with
   * whatever both were when the channel was opened. The trap this project
   * keeps falling into, in its usual disguise.
   */
  const narrowRef = useRef(false)
  const quietRef = useRef(false)
  const attend = useCallback((id: string) => {
    setUnattended((all) => all.filter((one) => one !== id))
  }, [])

  useEffect(() => {
    if (!profile) return
    const channel = supabase
      .channel('dock-conversations')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          load()

          /*
           * Somebody wrote to you, so their window is already there.
           *
           * Staw: "when you chat with someone then their dock about you
           * opens too (instantly)". The row only reaches this tab if the
           * policy on `messages` lets this account read it, which means a
           * conversation it is in - so there is nothing here deciding who
           * may make a window appear on somebody's screen; the database
           * decided that before the event was sent.
           *
           * Three things it deliberately does not do. It does not open on
           * a phone, where a window is the whole screen and this would be
           * a message taking over the page somebody was reading. It does
           * not open while chat is suspended, because the window would be
           * a locked bar and a box that refuses. And it does not mark
           * anything read - see `unattended` above.
           */
          const row = payload.new as Message
          if (!row?.conversation_id) return
          if (row.sender_id === profile.id) return
          if (narrowRef.current) return
          if (quietRef.current) return

          setOpenIds((all) => {
            if (all.includes(row.conversation_id)) return all
            setUnattended((was) => (was.includes(row.conversation_id)
              ? was
              : [...was, row.conversation_id]))
            return [row.conversation_id, ...all].slice(0, MAX_OPEN)
          })
        },
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [profile, load])

  /*
   * Opening a conversation from anywhere on the site.
   *
   * It used to set `openIds` and nothing else - and `openIds` is only ever
   * drawn by the docked windows, which are `hidden md:flex`. So on a phone,
   * every Chat button on the site did exactly nothing: the state changed,
   * the thing that draws it was not on the screen, and there was no error
   * to find. okayCooki3 reported it twice from two different pages, which
   * is what a silent bug looks like from outside.
   *
   * Both are set, and the width is not asked here at all any more. It used
   * to be read at this line to decide whether to open the sheet, which
   * worked and left the hidden desktop window mounted beside it: one
   * conversation, two live windows, both on the channel and both marking
   * the same messages read. The width now decides which tree is *mounted*,
   * once, below - so this says what was opened and nothing about where,
   * and rotating mid-conversation still lands on the same thread.
   */
  /*
   * What the phone is showing: nothing, the list, or one conversation by
   * id. One value rather than an "open" flag and a "which" - two pieces of
   * state that can disagree is how a sheet ends up open with nothing in it.
   */
  const [phone, setPhone] = useState<string | null>(null)

  const openConversation = useCallback((id: string) => {
    setOpenIds((all) => (all.includes(id) ? all : [id, ...all].slice(0, MAX_OPEN)))
    setPhone(id)
    load()
  }, [load])

  const unread = conversations.reduce((all, one) => all + (one.unread_count ?? 0), 0)

  const openChat = useCallback(() => setPhone('list'), [])

  /*
   * Which of the two chats exists, rather than which one is painted.
   *
   * `hidden md:flex` on the windows and `md:hidden` on the sheet drew the
   * right one and mounted both, so a phone carried the whole desktop dock
   * behind the page: the roster list, and a Window per open conversation,
   * each subscribed to `dock:<id>` alongside the one on screen. Mounting
   * one of them is also why the sheet can be the only thing that answers
   * for the phone - there is nothing hidden behind it to disagree with.
   */
  const narrow = useNarrow()
  const signedIn = !!profile && !profile.is_guest
  const docked = signedIn && !narrow

  /* Kept current for the subscription above, which must not close over
     either of them. */
  narrowRef.current = narrow
  quietRef.current = Boolean(quiet.standing && !quiet.standing.over)

  const value = useMemo(
    () => ({ openConversation, quiet, openChat, chatOpen: !!phone, chatUnread: unread }),
    [openConversation, quiet, openChat, phone, unread],
  )

  return (
    <ChatContext.Provider value={value}>
      {children}

      {docked && (
        <div className="pointer-events-none fixed bottom-0 right-0 z-40 flex items-end gap-2 px-4">
          {making && (
            <NewGroupDialog
              onClose={() => setMaking(false)}
              onCreated={(id) => {
                setMaking(false)
                load().then(() => openConversation(id))
              }}
            />
          )}

          {openIds.map((id) => {
            const conversation = conversations.find((c) => c.id === id)
            if (!conversation) return null
            return (
              <Window
                key={id}
                conversation={conversation}
                unattended={unattended.includes(id)}
                onAttend={() => attend(id)}
                onClose={() => {
                  if (conversation.party_id) setShutParty(conversation.party_id)
                  setOpenIds((all) => all.filter((open) => open !== id))
                  attend(id)
                }}
                onOpened={(real) => {
                  setOpenIds((all) => all.map((open) => (open === id ? real : open)))
                  load()
                }}
              />
            )
          })}

          {partyOpen && (
            <section
              className="pointer-events-auto flex h-96 w-72 flex-col overflow-hidden kob-face kob-cut-lg border-2 border-ink-line bg-ink-card shadow-2xl"
              aria-label="Party"
            >
              <header className="flex h-12 shrink-0 items-center gap-2 border-b-2 border-ink-line px-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-space/15 ring-2 ring-space/40">
                  <Icon name="party" tone="#1CAE71" className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate font-display text-sm font-extrabold tracking-wide">
                  Party
                </span>
                <button
                  type="button"
                  onClick={() => setPartyOpen(false)}
                  aria-label="Close the party"
                  className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
                >
                  <Glyph icon={faXmark} />
                </button>
              </header>

              <PartyWiring onOpenChat={openParty} />
            </section>
          )}

          <FriendsWindow
            conversations={conversations}
            loading={loading}
            onOpen={openConversation}
            onNewGroup={() => setMaking(true)}
            onOpenParty={openParty}
            open={listOpen}
            onToggle={() => setListOpen((v) => !v)}
          />
        </div>
      )}

      {/* ------------------------------------------------- chat, on a phone */}
      {signedIn && narrow && (
        <div>
          {/*
            * There is no floating button any more. The bottom bar has a
            * Chat slot, which is where Staw asked for it and where Roblox
            * puts it - and the round button had been sitting over the
            * bottom-right corner of every page, on People right on top of
            * somebody's Profile link.
            */}
          {/*
            * Naming a group, as a screen rather than as a corner panel.
            *
            * The pencil set `making`, and the only thing that drew it was
            * inside the docked corner - a 288 by 384 box positioned for the
            * bottom right of a desktop, inside a container a phone never
            * paints. So the button did nothing there, which is the same
            * silent shape as the Chat button okayCooki3 reported: state
            * changed, nothing on screen, no error.
            */}
          {making && (
            <div className="fixed inset-0 z-[65] flex flex-col bg-ink-card">
              <NewGroupDialog
                full
                onClose={() => setMaking(false)}
                onCreated={(id) => {
                  setMaking(false)
                  load().then(() => openConversation(id))
                }}
              />
            </div>
          )}

          {phone && (
            <div className="fixed inset-0 z-[60] flex flex-col bg-ink-card">
              <div className="flex h-12 shrink-0 items-center gap-2 border-b border-ink-line px-3">
                <button
                  type="button"
                  onClick={() => setPhone(phone === 'list' ? null : 'list')}
                  aria-label={phone === 'list' ? 'Close chat' : 'Back to your chats'}
                  className="grid h-9 w-9 place-items-center rounded-lg text-white/60 transition-colors hover:bg-ink-hover hover:text-white"
                >
                  <Glyph icon={phone === 'list' ? faXmark : faArrowLeft} />
                </button>
                {phone === 'list' && (
                  <Icon name="chatbubble" className="h-4 w-4" />
                )}
                <p className="flex-1 font-display text-sm font-bold tracking-wide">
                  {phone === 'list' ? 'Friends chat' : phone === PARTY_SCREEN ? 'Party' : 'Chat'}
                </p>
                {phone === 'list' && (
                  <button
                    type="button"
                    onClick={() => setMaking(true)}
                    aria-label="New chat group"
                    className="grid h-9 w-9 place-items-center rounded-lg text-white/60 transition-colors hover:bg-ink-hover hover:text-white"
                  >
                    <Glyph icon={faPenToSquare} />
                  </button>
                )}
              </div>

              <div className="min-h-0 flex-1">
                {phone === PARTY_SCREEN ? (
                  <PartyWiring />
                ) : phone === 'list' ? (
                  <FriendsWindow
                    full
                    open
                    onToggle={() => {}}
                    conversations={conversations}
                    loading={loading}
                    onOpen={(id) => { openConversation(id); setPhone(id) }}
                    onNewGroup={() => setMaking(true)}
                    onOpenParty={() => {
                      void myPartyChat().then((chat) => {
                        if (chat) { openConversation(chat); setPhone(chat) }
                        else setPhone(PARTY_SCREEN)
                      }).catch(() => setPhone(PARTY_SCREEN))
                    }}
                  />
                ) : (
                  (() => {
                    const conversation = conversations.find((c) => c.id === phone)
                    /*
                     * A conversation that is no longer in the roster - left,
                     * blocked, or opened by an id that has since changed -
                     * goes back to the list rather than showing an empty
                     * screen with no way out of it.
                     */
                    /*
                     * Not yet, and gone, are two different things. A
                     * conversation opened from a Chat button is in state
                     * before the roster that holds it has come back, so
                     * saying it is not here any more while it is still
                     * loading would be telling somebody their chat is gone
                     * every single time they pressed the button.
                     */
                    if (!conversation) return loading ? (
                      <div className="grid h-full place-items-center p-4">
                        <LoadingMark />
                      </div>
                    ) : (
                      <div className="grid h-full place-items-center p-4 text-center text-sm text-muted">
                        That conversation is not here any more.
                      </div>
                    )
                    return (
                      <Window
                        full
                        conversation={conversation}
                        onClose={() => setPhone('list')}
                        onOpened={(real) => { setPhone(real); load() }}
                      />
                    )
                  })()
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/*
        * The card, over everything, once each way.
        *
        * Shown when a suspension has not been read, and again when it has
        * run out and that has not been read - which is what Staw asked
        * for: "this popup will appear then it'll appear again once its
        * gone". Both facts are rows on the server, so closing the window
        * or coming back tomorrow shows whichever is still unread rather
        * than nothing.
        */}
      {quiet.standing && (quiet.standing.over || !quiet.standing.seen || quiet.again) && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/60 p-4">
          <ChatSuspended
            minutes={quiet.standing.minutes}
            until={quiet.standing.until}
            over={quiet.standing.over}
            reason={quiet.standing.reason}
            evidence={quiet.standing.evidence}
            ruleOrd={quiet.standing.rule_ord}
            ruleTitle={quiet.standing.rule_title}
            channels={quiet.standing.channels}
            source={quiet.standing.source}
            onUnderstand={quiet.read}
          />
        </div>
      )}
    </ChatContext.Provider>
  )
}
