# portfolio-shashank

Personal design portfolio.

## Live site

**https://ekcuttingchaidesign.com/**

The page is served from the site root. `/prototype/`, where it used to live,
forwards there so old links keep working.

## What's here

The site is a single scroll-scrub landing page: two short films are scrubbed
frame-by-frame against scroll position, so scrolling drives the camera into and
back out of a monitor rather than playing video on its own. Everything below
that is a normal page, styled to read as the interface running on the screen you
just dived into.

| Path | What it is |
| --- | --- |
| `prototype/index.html` | Forwarder to the root, for links from when the page lived here. |
| `index.html` | The page. Hero markup and the whole scrub engine are inline here; the sections below it are markup only. |
| `assets/css/sections.css` | Every style on the page except the scrub engine's own. The `:root` block at the top holds the palette and type scale. |
| `assets/js/sections.js` | Hero arrival, the headline rotator, the scroll reveals, the Experience reels, and the hand-off. Uses Motion. |
| `assets/js/dive.js` | The lights in the monitor and the rush through it, drawn with WebGL between the film and the hero. Stands aside for `holiday.js` in season; `?holiday=0` shows it on any day. |
| `assets/js/mascot3d.js` | **Preview, not live:** the mascot as a 3D figure on the hero's ledge, with a wardrobe to change and four poses (stand, sit, wave, dab). All clothes hang on one skeleton; each pose is a clip in the model file. His shadows are real, and the camera stands as low as the ledge, which is what keeps both shoes on its line. Only fetched, with `public/models/mascot.glb` and `assets/vendor/meshopt-decoder.js`, when the address has `?mascot=3d`. |
| `assets/vendor/meshopt-decoder.js` | The decoder from [meshoptimizer](https://github.com/zeux/meshoptimizer) 1.3.0 (MIT), which unpacks `mascot.glb`. Preview only. |
| `assets/js/holiday.js` | The holiday snow. Loaded only from 20 December to 5 January, or with `?holiday=1`; see `docs/holiday-snow.md`. |
| `assets/vendor/motion.js` | [Motion](https://motion.dev) 13.1.0, vendored as a UMD bundle so there is no build step. |
| `assets/fonts/` | Satoshi, as woff2. The two weights the hero needs are preloaded. |
| `public/video/` | The two source films (`into-the-screen`, `out-of-the-screen`). |
| `public/video/motion/` | The eleven films on the Things That Move reel, plus a poster each. Built from `assets/motion_videos/` (masters, not committed) by `tools/prep-motion.py`. |
| `public/img/` | The portrait, the three headline objects, and project covers. |
| `docs/pending-art.md` | What each More Stories slot holds, the brief for the projectionist mascot, and how to drop films into the reel. |
| `work/hitman-cricket/index.html` | The Hitman Cricket overview: the game, its numbers, its seven case studies and the build week by week. Featured Work's first card links to it. |
| `work/hitman-cricket/dressing-room/index.html` | The Dressing Room case study. Its hero is the room itself: the game's locker corridor, a lit pedestal, and a shelf of bats and kits to try on. |
| `work/hitman-cricket/batter/index.html` | Designing the batter: twenty strokes rebuilt from slow-motion clips. |
| `work/hitman-cricket/profiles/index.html` | User profiles: every name on the board became someone to chase, with the ten ideas cut on the way and nine days of results. It took Test Marathon's place among the seven; the other four studies are cards on the overview until they are written. |
| `work/parental-controls/index.html` | Four digits. One remote: the Airtel Xstream TV parental controls case study. Under NDA, so it is reached through the gate on the landing page (`data-routes` on `#sx-nda`) and is `noindex`. Its styles and script are `assets/css/parental.css` and `assets/js/parental.js`; its screens are in `public/img/parental/`, and every one opens full size on click. |
| `assets/js/case.js` | Shared by the case studies: reveal on scroll, films that play only on screen, the section navigator (ticks in the left margin on wide screens, a pill at the foot on phones) and the Dressing Room's shelf. |
| `assets/css/case.css` | Styles for every page under `/work/`. It copies the landing page's tokens rather than loading sections.css, and rebuilds its look: the glass pill nav, Light-with-Black headlines, the outlined VIEW pill, cards lit in their project's colour, the green rail. It also sets Jaro, the game's own display face (`assets/fonts/Jaro-latin.woff2`, SIL OFL), for names the game itself shows. |
| `public/img/hitman/`, `public/video/hitman/` | Hitman Cricket's pictures and films. `dressing-room/` holds that case study's screens; `rigs/` the batter study's stroke stills and frame plates; `profiles/` the profiles study's Figma frames (`f-`) and wireframes (`w-`); `screens/` are the current game captured from its own dev server (`?debug=1&demo=1`, debug hooks for the end card, kit and New #1); `game/` is the game's own artwork, its stadium the ground behind the hero and footer; the `ch*-` screens at the top level are Figma exports kept for the case studies still being written. |
| `docs/case-studies/` | The written draft behind each case study, with where every number comes from. |
| `portfolio-content.html` | The hi-fi content wireframe all the copy below the hero comes from. Reference, not shipped. |
| `portfolio_spec.md` | The written spec behind the same. Reference, not shipped. |
| `tools/prep-motion.py` | Turns the motion masters into the MP4s and posters the reel serves. Needs ffmpeg; see the header in the file. |
| `tools/normalize-sprite.mjs` | Redraws a sprite sheet onto a strict uniform grid. The mascot's delivered sheet is not on one; see `docs/pending-art.md`. |
| `serve.js` | Local dev server. See **Running it locally** — the usual one-liner does not work here. |
| `.nojekyll` | Tells Pages to publish the files as-is instead of running them through Jekyll. |

## The page, top to bottom

1. **The dive** (`#s-enter`) — one sticky stage that holds three beats on a
   single scroll timeline: the film scrubs the camera into the monitor, the
   approach copy bridges the end of it, and then the hero *arrives along Z* —
   starting small, far and blurred, and coming forward to meet you. It arrives
   on Z rather than sliding up on Y because a Y move read as a sheet covering
   the film, and scrolling back showed the hero's own black instead of the
   frames underneath.
2. **The hold.** Once the hero has landed the scroll holds it, and the headline
   cycles through three sentences — *I know what holds attention*, *I say no
   to almost right*, *I capture moments that stay*. Each carries its own 3D
   object set into the line where a word would go; one box glides between the
   sentences and the objects crossfade inside it as it travels.
3. **`#sx-work`** — Featured work. Three case studies stacked in Z on one
   sticky line, each receding as the next climbs over it.
   Hitman Cricket links to its case study; Airtel Gaming and UPI Motion are
   client work under NDA.
4. **`#sx-stories`** — More Stories. Four smaller projects on one shelf, which
   assembles from its own edges as the block comes up the screen. All four are
   under NDA.
5. **`#sx-move`** — Things that move. The motion reel, and the one section that
   inverts the page's habit: everything else assembles out of stillness and
   stops, this arrives already running and slows down as you reach it.
6. **`#sx-archive`** — Built with AI.
7. **`#sx-exp`** — *Ten years, / four desks.* Newest first: Airtel,
   the current job, first, then *Before Airtel* — Gamezop,
   Appinventiv, MediaAgility — down one rail. On desktop a sticky stage beside
   it changes the character as you scroll; at 1080px and under each stop draws
   its own character beside its name instead (see **Experience on phones**).
8. **`#sx-hand`**, **`#s-exit`**, **`#s-connect`** — the handoff, the dive back
   out, and *Say hello.* The handoff is one line, 250px under Experience, and
   the pull-out starts straight after it.

## Direction

The film puts you inside a monitor, so the page underneath is treated as the
interface running on it rather than as a document. Structural devices come from
the world the work is actually in — entertainment products and the motion inside
them — so spec strips read like title cards and key visuals behave like players.

**The signature is the Experience section**, and it is the character rather
than the layout. An earlier version drew the career as a rig levelling up — kit
accumulating on a desk — and the four renders that replaced it say something
better: at each stop he is a *different person*. A student in a plaid shirt, a
commuter with a laptop under one arm, a flying thing in a spider hoodie, and
finally someone who just walks. The character IS the timeline, so nearly all the
page's boldness is spent on him changing and everything around him stays quiet.

He changes by **re-render**: one vermilion bar crosses the stage, the outgoing
character is clipped away behind it and the incoming one resolves in front of
it. A dissolve would have been a transition between two pictures; a bar reads as
a render pass finishing, which is the world this page is already in.

He stands free — no card, no frame. A panel around him made the character an
exhibit; without one he is simply in the room the section is in. What holds him
is a warm bloom that brightens as the career runs, and the hero's own
`right_side_ledge` in the far corner.

**The rail is green, and the rest of the page is not.** `#57C74B` is the Claude
Code level's floor — the thing you have just walked off to get here — so the
timeline is drawn in the colour of the ground behind it, and vermilion stays
what it has always been on this page: the one *type* accent. Structure in one,
writing in the other, and no third hue invented for the job.

The rail beside him is not evenly divided, because the CV is not. Five years of
Airtel carrying five stints, then three short stops — so the Airtel segment runs
long and opens into five rather than closing into one line. The shape of the
rail is the shape of the career.

It runs **backwards**. The job he is in now comes first, set larger, and the
rail then walks back through the road that led there.

**Every stop sits on the same quiet panel**: one flat step up from the wall,
no outline, gradient or colour of its own; the one being read steps up once
more. Airtel's five
stints are a plain list under its paragraph, separated by space alone. Nothing badges it as current: its years are green, the rail's
colour, and green means "still running" everywhere in the section (IPTV's years
too). The cards carry no outline, gradient, pill, monospace label above the
name, or coloured side border; role and years sit on one line under the name,
and the stints are separated by space alone. The first thing a reader meets is the current job, not a
2016 banner gig four stops away from it. The room's warmth follows: brightest on
Now, cooling as the rail runs back.

### Experience on phones

At 1080px and under there is no room beside the list for a stage. It used to
shrink into a now-playing bar pinned to the bottom of the window, which spent the
section's best asset on a 56px thumbnail and laid a bar over the copy. Now
nothing is pinned. Every stop carries its own small stage (`.sx-xp-mini`) beside
its name; the Airtel character stands up out of the top corner of the Now card.

The motion is the desktop re-render at the scale of one card. A card's sheet
warms a screen before it arrives; the first time the card is properly on screen
the vermilion bar crosses its frame and uncovers the character, already cycling.
After that he loops only while his card is visible, and the rail fills down the
left as you read. Under reduced motion each character simply stands there.

| | |
| --- | --- |
| Everything | Satoshi — Light for the roman, Black Italic for the words that carry the claim |
| Accent | One: vermilion `#E0542A`, sampled from the portrait itself — 7% of that photograph is this colour. Experience's rail is the exception, and deliberately structural: `#57C74B`, the Claude Code level's floor |
| Ink | `#F4F1EC`, the portrait's cream, stepped down through four alphas for hierarchy |

Each project below the hero carries its own `--sx-key`, sampled from its cover
the same way the page's accent was sampled from the portrait.

### Tuning it

| What | Where |
| --- | --- |
| Length of the hero's arrival, and the hold after it | `HERO_VH` / `HERO_HOLD_VH` in the inline script in `index.html` |
| How long each Experience stop stays on the stage | `.sx-xp-stop`'s `padding-bottom` in `sections.css` — the gap between two stop tops IS the time a company holds |
| The gaps around Experience | `.sx-seam-exp` (down off the level) and `.sx-seam-out` (up to the hand-off line) |
| Which sheet, how many frames and how fast, per company | `REELS` in `sections.js` |
| How long each headline sentence holds, and how long the change takes | `SWAP_HOLD` / `SWAP_MS` in `sections.js` |
| When the objects crossfade inside the glide | `FACE_MIX_IN` / `FACE_MIX_OUT` in `sections.js` |
| Size of the objects set into the headline | `--sx-face-size` in the `:root` block in `sections.css` |
| The sorting: when each house, the verdict and the wings land | `TRIES` and `BITE` at the top of `assets/js/sorting.js` |
| How Outside Work opens: the hat, or `?cut=window`, or `?cut=0` for the one before | `CUTS` in `assets/js/sorting.js`; what they are is in `docs/outside-work.md` |
| The wing across the window: when it covers, when the next stop is behind it | `W` in `assets/js/sorting.js` |
| How big he is, and how high he sits in the window | `sortPpm` and `sortFoot` in `outside.js` |
| The house names behind him | `.lw-name` in `index.html` and `outside.css`. Each carries its own measured width (`--em`); change the word, measure it again |
| House colours, for the light and for the blocks | `HOUSE` in `assets/js/sorting.js` |
| What the hat says, and the names on the Patronus's string | `.lw-says` and `.lw-knot` in `index.html` |
| Type scale and palette | the `:root` block in `sections.css` |

Artwork below the hero is still placeholder: the labelled `.slab` boxes mark
reserved frames. Swapping one for an `<img>` or `<video>` needs no other change.

## The NDA gate

Six projects are client work under NDA: Airtel Gaming and UPI Motion in
Featured Work, and all four More Stories cards. Each card says so and opens a
small dialog (`#sx-nda`, at the foot of `index.html`) with a password
field, a **Request access on Gmail** button that opens Gmail's compose window in
a new tab pre-filled with the project's name, and a plain mailto underneath for
anyone not on Gmail.

The site is static, so this keeps casual visitors out; it is not encryption.
The password is never stored in the page. To set one:

```sh
printf '%s' 'your-password' | shasum -a 256
```

and put the hex in the dialog's `data-hash` (one is set). While `data-hash` is
empty the field is disabled and only Request access works. When a project's page exists,
add it to `data-routes` as `slug=path` (comma-separated, e.g.
`airtel-gaming=work/airtel-gaming/`); unlocking goes there. The slugs are the
cards' `data-nda` values.

## Running it locally

There is no build step, but the page must be served over HTTP — opening
`index.html` from the filesystem breaks video scrubbing.

**`python3 -m http.server` is not enough.** It does not answer HTTP Range
requests. The films keep their `moov` atom at the end of the file, so Chrome
asks for the tail first, gets a `200` with the whole file instead of the tail,
and the video never reports metadata — the hero stays black locally while
working fine on Pages, which does support Range. Use the server in this repo
instead, which serves it the way Pages does:

```sh
node serve.js          # http://localhost:8000
node serve.js 8123     # a different port
```

Then visit the root — the same relative paths the deployed site uses, so what
you see locally is what Pages serves.

`npm install` is optional. Motion is already vendored into `assets/vendor/`, and
that vendored copy is what the page loads; the npm dependency only exists so the
bundle can be refreshed.

## Images, the poster frame and late loading

Raster art on the landing page ships as **WebP**. The PNG masters stay beside
them in `public/img/` (the same arrangement the sprite sheets already use) but
the page no longer requests any of them. To add or replace one, export the PNG
and convert it at the same pixel size:

```sh
python3 -c "from PIL import Image; Image.open('x.png').save('x.webp', quality=86, method=6, alpha_quality=100)"
```

The nav portrait is `profile-nav.webp`, 192px; the case-study pages still use
the full `profile.jpeg`.

**The poster frame.** `public/video/into-the-screen_poster.webp` is frame 0 of
the dive, set as `#v-enter`'s background and preloaded in `<head>`, so the room
is on screen before the 3.6MB film is. If the film is re-rendered, re-export it
or the still and the first frame will not match:

```sh
ffmpeg -ss 0 -i public/video/into-the-screen.mp4 -frames:v 1 -quality 80 public/video/into-the-screen_poster.webp
```

**Outside Work loads late.** Its `<img>`s carry `data-src`, and a small inline
script after the section gives them their `src` when the section comes within a
screen of the viewport. `loading="lazy"` cannot do it: the stage is
`position: fixed` over the whole window, so the browser treats everything in it
as visible from scroll 0. New images in that section should use `data-src` too.
With scripting off those images do not load.

**The sorting is three.js, and loads later still.** The first stop in Outside
Work, and the Patronus that leaves it, are `assets/js/sorting.js`, a module that
`outside.js` imports once the section is near. It brings `sorting-room.js`,
`sorting-wings.js`, `sorting-kit.js`,
`assets/vendor/three-sorting.js` (165KB gzipped, only the parts of three.js it
uses) and two models from `public/models/`: `hat.glb` and `wizard.glb`. It is not fetched under
reduced motion or data saver. All of it is asked for at once, four screens out,
and asked again if it stalls or drops; the later stops' pictures wait for it. If
it still fails, the copy already reads "I'm a Ravenclaw" and `public/img/sorting-hero.webp`, a render of the same room, stands
in for it. To rebuild:

```sh
npm install
npx esbuild tools/three-sorting.entry.js --bundle --minify --format=esm --outfile=assets/vendor/three-sorting.js
```

`tools/prep-sorting.mjs` makes the hat and `tools/prep-wizard.mjs` the man, from
the downloaded masters (not in the repo).

**The first version is kept.** `outside-work-v1.html` is the page as it was with
the sorting as the last stop. It runs on its own copies (`outside.v1.js`,
`sorting.v1.js`, `outside.v1.css`), with `man.glb` and `sorting.webp`, and is
`noindex`. Nothing on the site links to it. To drop it, delete those files and
`man.glb`'s row below.

### Models that are not ours

Each is credited in the last line of Contact on the page that uses it. Keep that line for
as long as the scene is there: each licence requires it.

| File | From | Licence |
| --- | --- | --- |
| `public/models/hat.glb` | [Sorting Hat Fan Art](https://sketchfab.com/3d-models/sorting-hat-fan-art-a85bee5713bc4535813ec78bdeb7b3f7) by Arham Mustafa Chaudhry, compressed and animated | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), **non-commercial only** |
| `public/models/wizard.glb` | [Cool Man](https://sketchfab.com/3d-models/cool-man-ad14b71697dd4ea7836c1f06c75e5f72) by ardhanaputra, compressed, posed and re-lit | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/man.glb` (v1 only) | [Casual Man -RIGGED-](https://sketchfab.com/3d-models/casual-man-rigged-304bad7d4e9b4addacb68c83e1a322cb) by NABEEL619, compressed, posed and re-lit | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/mascot.glb`, the hi-tops (preview only) | [sneakers](https://sketchfab.com/3d-models/sneakers-689c29ec3a8a4f44b32f616bcb97cfaa) by abazibiz, reshaped, recoloured, brand marks removed | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `public/models/mascot.glb`, the low sneakers (preview only) | [Sneaker](https://sketchfab.com/3d-models/sneaker-727370d6df3e47bfabc30ac1b10fb445) by fec00752, reshaped, recoloured, brand marks removed | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## Deployment

GitHub Pages is configured to **deploy from a branch**: `main`, folder
`/ (root)`. Pushing to `main` republishes the site within a minute or so; there
is no workflow or build to wait on.

Because the site is served from the repo root, `index.html` reaches
its films as `public/video/…` and its images as `public/img/…`. Moving
either directory means fixing those paths.

## The share card

`public/img/og-card.jpg` (1200 x 630) is the page at scroll 0 with the nav,
button and prompts hidden: the dive's poster frame with the name and role on
the monitor. Re-render it if the name, the role or the poster frame changes:
screenshot the page at a 1200 x 630 viewport with `.sx-nav`, `.cta`, `.hint`
and `.scroll-cue` hidden. The card sets the role a third larger than the page
does (`.role` at 28px, `.hero-block` at `top: 468px`), because a link preview
is shown at well under half its size.
The `og:` and `twitter:` tags in `index.html` point at it by absolute URL.

## The resume

`resume/index.html` is the resume, in the site's dark theme, and
`public/Shashank-Kumar-Resume.pdf` is that page printed to one A4 sheet. The
"Resume" button beside the nav and the page's own "Download PDF"
both point at it. `/resume/?theme=light` is the same page on white,
printed as `public/Shashank-Kumar-Resume-Print.pdf` for paper and for
job portals; the page's "Print-friendly PDF" link points at that one. Change
the words in the HTML, then re-print both: serve the repo, open each address in
Chromium and print to PDF with backgrounds on and the page's own size (Playwright:
`page.pdf({ preferCSSPageSize: true, printBackground: true })`). It must stay
one page, and the headings carry no letter-spacing and the text no ligatures,
because both break the text a parser reads out of the PDF.
