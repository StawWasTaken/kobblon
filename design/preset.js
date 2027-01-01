/**
 * Kobblon's design system, as a Tailwind preset.
 *
 * The website extends this, and so do the Launcher and Creator. Everything
 * that carries meaning is in here: brand blue, Space green, the one red, the
 * surfaces, the type, the shadows and the motion. A client that wants a
 * colour Kobblon does not have is a client that has stopped looking like
 * Kobblon, so it adds it here or it does without.
 *
 * The surfaces come from CSS variables defined in `design/tokens.css`, which
 * has to be imported too. Preset without tokens renders unstyled surfaces.
 */
export default {
  theme: {
    extend: {
      colors: {
        /*
         * The surfaces and the foreground come from variables so the whole
         * interface can be light or dark. Brand blue and Space green do not
         * move: they mean something.
         */
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          raised: 'rgb(var(--ink-raised) / <alpha-value>)',
          card: 'rgb(var(--ink-card) / <alpha-value>)',
          hover: 'rgb(var(--ink-hover) / <alpha-value>)',
          line: 'rgb(var(--ink-line) / <alpha-value>)',
          /*
           * The side face of a brick.
           *
           * Darker than the card it belongs to, and used as a solid
           * displaced edge rather than as a blur - see `shadow.lip` below
           * for why that distinction is the whole design.
           */
          edge: 'rgb(var(--ink-edge) / <alpha-value>)',
        },
        /*
         * What somebody else's chat bubble is filled with.
         *
         * `--bubble` and `--on-bubble` have been in the tokens since the
         * chat was built and were never exposed here, so `bg-bubble`
         * painted nothing at all - a class that does nothing leaves the
         * bubble the colour of whatever is behind it, which reads as "the
         * bubbles are gone" rather than as a missing token.
         */
        bubble: {
          DEFAULT: 'rgb(var(--bubble) / <alpha-value>)',
          ink: 'rgb(var(--on-bubble) / <alpha-value>)',
        },
        /** The fill of a thought bubble, and the edge under it. */
        thought: {
          DEFAULT: 'rgb(var(--thought) / <alpha-value>)',
          deep: 'rgb(var(--thought-deep) / <alpha-value>)',
          /** The words on it: dark on the white one, white on the dark one. */
          ink: 'rgb(var(--thought-ink) / <alpha-value>)',
        },
        white: 'rgb(var(--fg) / <alpha-value>)',
        /*
         * `white` is the theme's foreground: it is white in the dark and
         * near-black in daylight, which is what a page wants. Anything
         * standing on a picture or on a solid brand colour wants the other
         * thing - those surfaces do not flip, so `text-on-art` does not
         * either.
         */
        'on-art': 'rgb(var(--on-art) / <alpha-value>)',
        /* The dark that goes on a fixed white chip standing on art. */
        'art-ink': 'rgb(var(--art-ink) / <alpha-value>)',
        link: 'rgb(var(--link) / <alpha-value>)',
        /*
         * The bar and the rail. In the dark they are deep Kobbleston blue
         * with white on top; in daylight they are a pale blue with dark text,
         * the way the rest of the interface flips.
         */
        chrome: 'rgb(var(--chrome) / <alpha-value>)',
        /*
         * The toast in the corner, which is inverted on purpose: white on
         * the dark interface and black in daylight, so that something the
         * platform says is never mistaken for part of the page.
         */
        /* The inverted control: one step off the toast, so a button that
           sits on the page all day is not at full white. */
        invert: {
          DEFAULT: 'rgb(var(--invert) / <alpha-value>)',
          fg: 'rgb(var(--invert-fg) / <alpha-value>)',
        },
        toast: {
          DEFAULT: 'rgb(var(--toast) / <alpha-value>)',
          fg: 'rgb(var(--toast-fg) / <alpha-value>)',
        },
        /* What a picture or a player sits on before it has loaded. */
        media: 'rgb(var(--media) / <alpha-value>)',
        /* The search field that sits on the chrome. */
        field: 'rgb(var(--field) / <alpha-value>)',
        onbrand: 'rgb(var(--on-chrome) / <alpha-value>)',
        /* The entry you are on in the rail. Brand blue in the blue
           appearance and the season's own deep colour in the others. */
        pick: {
          DEFAULT: 'rgb(var(--pick) / <alpha-value>)',
          on: 'rgb(var(--on-pick) / <alpha-value>)',
        },
        brand: {
          DEFAULT: '#1B34E8',
          bright: '#3A50FF',
          deep: '#162382',
          ink: '#0d1349',
        },
        /*
         * Yes, and the thing you are buying.
         *
         * Two separate corrections landed on this scale. The first moved it
         * down a step so white on the resting fill passes AA - the buy
         * buttons used to be drawn on a green that scored 2.86 against
         * white, the only failing pair in the whole palette. The second is
         * below: the green it moved to was desaturated and read as washed.
         *
         * `bright` is the hover and nothing rests on it, because green has
         * no headroom above the AA ceiling: a hover that lightens, and Staw
         * wants green to behave like blue, necessarily lands under it. That
         * is a half second under a pointer during which nothing is decided;
         * a resting fill is where a label has to be readable, and that one
         * is.
         */
        /*
         * Green is yes.
         *
         * These are the values Staw drew and they are not to be retuned. A
         * round went and replaced them with a fully saturated green because
         * "the green buttons look semi transparent" was read as a problem
         * with the colour; it was not. Staw: "youve literally changed the
         * colours of the green - i want the old colour back, the
         * transparent issue is that when you dont hover them they look
         * transparent and dont anymore when you hover them." The fault was
         * which of these two the button rests on, and that is fixed in
         * `Button.tsx`, not here.
         */
        space: {
          /*
           * Staw, looking at the platform: "every green on the platform is
           * displayed as #148556 ... when it should be #1cae71 (the colour
           * of a green button)".
           *
           * He is right, and the reason it happened is that this scale had
           * two greens either side of the one everybody means. The deep one
           * sat on DEFAULT, so every plain `bg-space` and `text-space` on
           * the site - the online dot, a switch that is on, a success
           * toast, every green icon - took it, while the button beside
           * them rested on `bright`. Two greens, one meaning, and the
           * darker one winning everywhere nobody had thought about it.
           *
           * So the green is the green. `deep` below is still the lip under
           * a button, which is the one place a darker one belongs.
           */
          DEFAULT: '#1CAE71',
          /** The same green, for callers that name it rather than rest on it. */
          bright: '#1CAE71',
          /** Brighter still: the hover, so green lifts the way blue does. */
          lift: '#35C98C',
          /** The lip under a green button. */
          deep: '#0f6b45',
        },
        /*
         * The gem, and it is the whole of the reward language.
         *
         * One accent with one job: XP, levels, streaks, quests, anything
         * earned. Nothing that is merely important may wear it, which is
         * what stops a gamified interface turning into confetti - if it
         * glows, somebody earned it. Warm, because the rest of the base is
         * warm stone and a cool accent on warm stone reads as a different
         * product's colour.
         *
         * It is deliberately not `warn`: an amber that means "careful" and
         * an amber that means "you levelled up" cannot be the same amber,
         * so `warn` below is the deeper ochre and this one is the lit one.
         */
        gem: {
          DEFAULT: '#FFB224',
          bright: '#FFC85A',
          deep: '#B06E00',
          ink: '#4A2E00',
          soft: 'rgb(255 178 36 / 0.16)',
        },
        /*
         * The maker accent: violet, and it belongs to the workshop.
         *
         * Scripting, building, meshes and builds - the things somebody
         * makes rather than earns or is warned about. It exists because
         * the forum and the asset kinds both need a set of hues that can
         * be told apart at a glance, and before this the two of them were
         * reaching into Tailwind's own palette for fuchsia, cyan, violet
         * and emerald: four colours Kobblon does not have, in two places,
         * meaning nothing in either.
         *
         * One colour, one job, same as the rest.
         */
        craft: {
          DEFAULT: '#7A4BD8',
          bright: '#9B74F0',
          deep: '#4E2C94',
          soft: 'rgb(122 75 216 / 0.14)',
        },
        /*
         * The Workspace red: the Creator Hub and Kobblon Workspace, and
         * nothing else.
         *
         * Staw rebranded both away from black and white: "the kobblon
         * workspace & the creator hub, on the website, have been rebranded
         * to a more friendlier red & kobblue theme", and asked for "a new
         * friendlier, workspace-like red, that would be taken from the
         * actual workspace/creator hub icon". So these are that file's own
         * pixels rather than a red somebody picked: `public/brand/
         * favicon-creator.png` is `#ad1027` across its face, `#e81b26` on
         * the lit edge and `#7f0a17` in the deep of the burst.
         *
         * It is not `danger`. `#ff0033` means something went wrong, and a
         * whole half of the site cannot wear the colour of an error. This
         * one means "this is where you build", which is why the Hub's
         * buttons underneath it are still Space green: red says where you
         * are, green says go.
         */
        forge: {
          DEFAULT: '#AD1027',
          bright: '#E81B26',
          deep: '#7F0A17',
          ink: '#4A0610',
          soft: 'rgb(173 16 39 / 0.14)',
        },
        /* Careful, and nothing else. Never a button on its own. */
        warn: {
          DEFAULT: '#C2740A',
          bright: '#E08C17',
          deep: '#7A4705',
          soft: 'rgb(194 116 10 / 0.14)',
        },
        muted: 'rgb(var(--muted) / <alpha-value>)',
        /*
         * The one red on Kobbleston: danger, and nothing else.
         *
         * `bright` and `deep` so a red button can be built exactly like a
         * blue or a green one - same solid fill, same hover, same hard edge
         * underneath that the press takes away. It used to be the only
         * tinted outline button on the site, which made the one button that
         * should look most deliberate look the least like the others.
         */
        /*
         * The shine button, and nothing else yet.
         *
         * Staw handed this one over as a thing to keep rather than a
         * thing to use: "make sure you know we dont use it yet but its
         * like there as in a storage". A white face, a grey lip under
         * it and dark ink on top, all fixed rather than flipping with
         * the theme, the same way brand blue and Space green are
         * fixed. A white button that turned near-black in daylight
         * would not be this button any more.
         */
        shine: {
          DEFAULT: '#ffffff',
          /*
           * Deeper than the reference's `#c4c9d4`, on purpose.
           *
           * Staw: "make sure that its in 3d like other normal buttons".
           * Beside a blue one and a green one the pale grey lip barely
           * read: blue sits on `brand-deep` and green on `space-deep`,
           * both a long way under their faces, and a white face needs
           * the same distance to look like it is standing up. The
           * pressed shade is the old one, so the lip lightens as it
           * thins.
           */
          edge: '#9aa3b8',
          'edge-pressed': '#c4c9d4',
          ink: '#1b1f2a',
        },
        danger: {
          DEFAULT: '#ff0033',
          bright: '#ff3355',
          deep: '#a3001f',
          ink: '#5c0012',
          soft: 'rgb(255 0 51 / 0.14)',
        },
      },
      fontFamily: {
        /*
         * 'Kobmoji' sits after the text face and before the system in both
         * stacks. A text face has no emoji in it, so an emoji character
         * falls through to Kobmoji and a letter never reaches it - which is
         * how the whole site gets one set of emoji without anything being
         * wired to it. It has to be in every stack: one that leaves it out
         * is a corner of Kobblon drawing the operating system's emoji
         * beside Kobmojis elsewhere on the same screen.
         */
        display: ['bd-gravel-vf', 'Kobmoji', 'system-ui', 'sans-serif'],
        /*
         * Staw: "you keep every font except inter you change it by
         * Fredoka". Rounded, soft-cornered and a bit toy-like, which is
         * the platform rather than the neutral screen face every site
         * uses.
         *
         * **Its weight axis stops at 700.** Tailwind's `font-extrabold` is
         * 800 and there are four hundred and eighty-four of them in here:
         * a variable font clamps to the top of its range, so those all
         * land on 700 and nothing breaks, but bold and extrabold now look
         * the same in body text. Headings are `font-display`, which is BD
         * Gravel and has its own weights, so the place it shows is a bold
         * label beside an extrabold one.
         */
        sans: ['Fredoka', 'Kobmoji', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      /*
       * The small end of the scale, which Tailwind does not ship.
       *
       * Tailwind stops at 12px and Kobblon does not: a mark beside a name,
       * the count on a tab, the handle under a face card all live below it,
       * and for a long time every one of them was written as an arbitrary
       * `text-[11px]`. Four hundred and fifty-five of them, which is a type
       * scale that exists and is simply not written down - so two places
       * meaning the same thing could drift a pixel apart and nothing would
       * say so.
       *
       * These are sizes only, no line height. That is deliberate: it makes
       * the names a rename of what was already there rather than a change
       * to it, so the sweep that introduced them moved nothing on screen.
       * Leading stays where the component sets it.
       */
      fontSize: {
        /** A mark on a glyph: the smallest thing that is still a letter. */
        nib: '8px',
        /** A verified mark, a badge beside a name. */
        mark: '9px',
        /** A count on a tab, a caption under a thumbnail. */
        tiny: '10px',
        /** The handle under a display name, a label on a chip. */
        mini: '11px',
        /** A display name on a face card: one step under body text. */
        note: '13px',
        /** One step over body text, for a line that should carry. */
        lede: '15px',
      },
      borderRadius: { xl2: '1.25rem' },
      /*
       * Three, because two is not enough and Tailwind only ships 0, 1, 2,
       * 4 and 8. `border-2` is the house stroke; `border-[3px]` is the lip
       * under a button, which predates all of this and stays.
       *
       * The house stroke is the width, not a colour. The first pass only
       * thickened `border-ink-line` and left every `border-white/10` at a
       * hairline, which is most of the landing page and most of the At
       * Kobblon side - so the system was real on the app and absent on the
       * two pages a stranger sees first. Staw: "our new design system must
       * apply to everywhere, including landing page & at kobblon pages."
       * Every all-round stroke is 2px now whatever it is drawn in. Corners
       * are `xl` and `2xl`; there is no `3xl` and no arbitrary radius left
       * in the codebase.
       *
       * **The heavy bottom edge belongs to buttons and nothing else.**
       * Staw: "i want to keep the 3d thing ONLY for buttons while frames
       * and others keep thick strokes". It was on every card for a while
       * and the effect of that was the opposite of what it is for: when
       * three hundred surfaces are all sitting slightly proud of the page,
       * none of them reads as pressable and the one thing you can actually
       * press is indistinguishable from the panel it is in. A frame is a
       * frame - 2px all round - and the lip is what says "this moves".
       */
      borderWidth: { 3: '3px' },
      boxShadow: {
        /*
         * **There is one shadow left, and it is not for cards.**
         *
         * Staw: "instead of thin strokes, we want thick strokes, and a more
         * gamification about stuff here on the website ... for kobblon we
         * want something quite original and unique (to detach ourselves a
         * bit from the roblox image)".
         *
         * Kobblon is a building platform - the currency is Brix, the people
         * are blocky, the display face is blocky - so the gamified language
         * here is solidity rather than the softness and bounce that every
         * gamified app reaches for, and that is where a Duolingo comparison
         * would be fair. Every surface is a block with a 2px stroke all
         * round; a button adds the heavier bottom edge, which is the front
         * face of a thing seen slightly from above and the one thing on a
         * Kobblon screen that says it can be pressed.
         *
         * The first attempt at that was a hard offset shadow with no blur -
         * literally a brick's side face - and it was built, drawn and thrown
         * away, which is worth writing down so nobody builds it again. **On
         * a page this close to black there is nothing darker to put under a
         * card.** Beside a plain 2px stroke it was indistinguishable; the
         * screenshot of the two is why this is a border and not a shadow.
         * `--ink-edge` survives as a token the applications can reach for,
         * but nothing on the website draws with it any more. It was the
         * lip under the `subtle` button, and that was the one shape on the
         * site whose two strokes were different colours - a pale grey
         * outline with a near-black bottom edge. Staw: "i dont like the
         * black shadow it feels weird with the stroke around it". A lip is
         * the stroke turned thicker, or the fill turned down; it is never
         * black.
         *
         * So a blur is now reserved for the one thing that genuinely floats
         * over the page - a menu, a dialog, the toast - which is not a block
         * on a surface and should not pretend to be.
         */
        pop: '0 24px 60px -20px rgba(0,0,0,0.85)',
        /*
         * The near lift, for a thing that floats a few pixels off the page
         * rather than above it: a tooltip, a toast, the cookie note, the
         * sticky About bar once it has left the top.
         *
         * This is a second shadow and the paragraph above says there is one,
         * so it owes an explanation. There was one, and the codebase had
         * seven bespoke blurs anyway - `0_8px_24px_-8px`, `0_8px_30px`,
         * `0_10px_40px`, `0_1.5rem_3rem`, `0_20px_55px_-18px` - every one of
         * them written because `pop` is a 60px blur pulled 20px in, which is
         * right under a dialog and absurd under a tooltip. One token that
         * does not fit half its cases is not one design system; it is one
         * token and seven exceptions. So: two lifts, near and far, and
         * nothing drawn by hand.
         */
        lift: '0 8px 24px -8px rgba(0,0,0,0.8)',
      },
      keyframes: {
        'pop-in': {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        /*
         * A face strip being pulled out from behind the rating bar. It
         * starts below its resting place and squat, so it reads as
         * coming out of the bar rather than fading in above it.
         */
        'strip-out': {
          '0%': { opacity: '0', transform: 'translateY(100%) scaleY(0.6)' },
          /* Further up than it ends, so it reads as having been pulled
             rather than having grown. Staw: "the strip goes even upper
             THEN it appears". */
          '62%': { opacity: '1', transform: 'translateY(-26%) scaleY(1)' },
          '100%': { opacity: '1', transform: 'translateY(0) scaleY(1)' },
        },
        /* What is on the strip, arriving after the strip has stopped. */
        'face-land': {
          '0%': { opacity: '0', transform: 'translateY(-6px) scale(0.8)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        /* A panel coming in from the right edge: drawers and slide-overs. */
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        /*
         * One row of a list arriving. Used with an inline animation-delay
         * so a queue staggers in rather than appearing all at once - which
         * is the difference between a list that loaded and a list that is
         * being dealt to you.
         */
        'row-in': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        /*
         * One step of a form replacing another. Two of them, because a step
         * going back must not look like a step going forward - that is the
         * whole of why a wizard feels like a place rather than a stack of
         * screens.
         */
        'step-next': {
          '0%': { opacity: '0', transform: 'translateX(28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'step-back': {
          '0%': { opacity: '0', transform: 'translateX(-28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 currentColor', opacity: '0.7' },
          '100%': { boxShadow: '0 0 0 7px transparent', opacity: '0' },
        },
        'ticker': { '0%': { transform: 'translateY(0)' }, '100%': { transform: 'translateY(-50%)' } },
        'bob': { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        'draw': { '0%': { strokeDashoffset: '1200' }, '100%': { strokeDashoffset: '0' } },
        // Two runs of the same row, so half a loop lands where it started.
        'drift': { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(calc(-50% - 0.625rem))' } },
      },
      animation: {
        'pop-in': 'pop-in 180ms cubic-bezier(0.2,0.8,0.2,1) both',
        'slide-up': 'slide-up 420ms cubic-bezier(0.2,0.8,0.2,1) both',
        /* Overshoots a touch on the way out, which is what being pulled
           looks like and what a fade does not. */
        'strip-out': 'strip-out 460ms cubic-bezier(0.25,0.8,0.3,1) both',
        'face-land': 'face-land 220ms cubic-bezier(0.2,1.3,0.4,1) both',
        'slide-in': 'slide-in 220ms cubic-bezier(0.2,0.8,0.2,1) both',
        'row-in': 'row-in 260ms cubic-bezier(0.2,0.8,0.2,1) both',
        'step-next': 'step-next 240ms cubic-bezier(0.2,0.8,0.2,1) both',
        'step-back': 'step-back 240ms cubic-bezier(0.2,0.8,0.2,1) both',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        bob: 'bob 4s ease-in-out infinite',
        drift: 'drift 48s linear infinite',
        ticker: 'ticker 60s linear infinite',
      },
    },
  }
}
