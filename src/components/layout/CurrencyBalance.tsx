import { Menu } from '@/components/ui/Menu'
import { CurrencyMark } from '@/components/brand/Currency'
import { currency } from '@/lib/currency'
import { formatCount } from '@/lib/format'
import { faReceipt, faGift } from '@fortawesome/free-solid-svg-icons'

/**
 * What you have, and what you can do about it.
 *
 * Pressing the number used to drop you in settings, which is where the
 * balance happened to live rather than where somebody looking at their money
 * wants to be. It opens what you can do about it instead: where to earn it,
 * where it went, how to redeem a code, and where everybody stands.
 *
 * Quests leads, because it is the only one of the four that answers "how do
 * I get more", which is what somebody pressing their own balance is usually
 * asking.
 *
 * Staw took "Spend Brix" off it: it went to the Style shop, which is one of
 * several places Brix are spent and not the obvious one, so the entry was a
 * guess dressed as a destination. The Leaderboard took its place.
 *
 * The blue dot is a real count - quests that went up since this account last
 * opened the board - so it goes out by looking rather than by being pressed.
 */
export function CurrencyBalance({ amount }: { amount: number }) {
  /*
   * No dot any more. It counted quests that had gone up since this
   * account last looked, and the quests are on the homepage now - a
   * dot on the money that means "there is something on another page"
   * is a signal pointing nowhere.
   */
  return (
    <Menu
      label={`Your ${currency.plural}`}
      align="right"
      arrow
      trigger={
        /*
         * Shown on a phone too, which it was not.
         *
         * okayCooki3, on the forum: "technically they are accessible
         * through the link but not on the home page for mobile, like you
         * cant find leaderboards, codes, quests and even more." This was
         * the whole of it - the balance was `hidden sm:flex`, and this menu
         * is the only way into Quests, Leaderboards, transactions and
         * redeeming a code from anywhere in the shell. Hiding the balance
         * hid four pages with it, which is not what hiding a number is for.
         *
         * It keeps the count on a phone rather than shrinking to the mark
         * alone: the number is the reason somebody looks, and the bar has
         * the room now that the search field asks for what is left instead
         * of for all of it.
         */
        <span
          className="flex items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-sm font-bold text-onbrand transition-colors hover:bg-onbrand/15 sm:px-2"
          aria-label={currency.amount(amount)}
        >
          <CurrencyMark />
          {formatCount(amount)}
        </span>
      }
      /*
        * Two entries, both about the money.
        *
        * Staw: "when u click on brix it should be only my transactions
        * & redeem a code". Quests live on the homepage now and have no
        * page to point at, and the Leaderboards broke out into their
        * own entry beside this one, with your rank on it.
        */
      items={[
        { label: 'My transactions', icon: faReceipt, to: '/transactions' },
        { label: 'Redeem a code', icon: faGift, to: '/transactions/codes' },
        /* Brixback closed when the year finished. Kept in the repository
           and still reachable by its own link; simply not offered. */
      ]}
    />
  )
}
