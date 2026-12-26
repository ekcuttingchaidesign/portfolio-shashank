# Holiday snow

A seasonal layer on the landing page. It turns itself on from **20 December to
5 January**, every year, by the visitor's own calendar. Outside those dates not
one byte of it is downloaded.

`?holiday=1` on the address turns it on any day, `?holiday=0` turns it off, and
`?holiday=eve` turns it on as if today were the 31st.

## The idea

The snow obeys the headline. Each of the hero's three sentences sets an object
into the line, and the snow does what the sentence says:

| Sentence | Object | The snow |
| --- | --- | --- |
| I know what holds *attention* | magnet | is pulled to the two poles and stands on them like iron filings |
| I say no to almost *right* | thumbs down | is pushed away, and kept away from the object |
| I capture moments that *stay* | camera | the flash fires, the snow stops in mid-air and sharpens into crystals |

Around that:

- **The dive becomes the weather.** The specks that fly at the camera between
  the film and the hero are the same flakes: they slow down, cool from orange
  to white, and start to fall.
- **The nav keeps the score.** Snow piles up on the pill and the resume button
  for as long as someone stays, full in about a minute. The pointer is warm and
  melts what it comes near, so nothing sits on a link being reached for. A hard
  scroll shakes it off. On touch a tap knocks it loose.
- **The robot dresses for it.** A knitted beanie on the hero's robot and on the
  one that says goodbye. Snow settles on the hat and on the ledge; pointing at
  the robot shakes all of it off, and it has something to say about that.
- **The green blocks opposite** frost over on the faces that look up.
- **The office shuts.** On the *9 to 5* card each working hour is snowed under
  as the clock's hand leaves it, so at five only the 9 and the 5 are showing.
- **New Year's Eve.** On the 31st that clock runs on past five to the visitor's
  own time, and the block counts down to midnight on its two walls. At midnight
  it goes up in snow. On 1 January the walls say *Happy 2027*, or whichever
  year it is.
- **The last word** reads the depth back: *You stayed for 3.4 cm of snow. Only
  0.2% do.* A centimetre is a minute with the page in view.

## Rules it keeps

- Winter, not Christmas: a beanie and not a Santa hat, which is out of date on
  the 26th. The hat is the only new artwork.
- No change to layout. The copy that changes is the robot's: what it says on
  hover, and the closing line.
- Snow falls in the hero only. Elsewhere there is only what lands on the nav,
  which stops over the white Built with Claude Code level, and what lies on the
  clock, which is moved by scrolling and by nothing else.
- Fewer flakes on a phone, and fewer again if frames run slow.
- Reduced motion: settled snow and the hats, nothing falling, no flash. The clock
  is not in that version of the page, so neither is the countdown.
- The loop parks when nothing is moving.

## Ways it could have been built

- A snow overlay on the whole page: cheapest, and has nothing to do with this
  page. Dropped.
- New seasonal art throughout (lights, a re-rendered mascot): needs new renders
  every time the robot changes. Dropped, but for one hat laid over the art that
  is already there.
- Snow that reacts to what is already there: the one built.

## Where it lives

| What | Where |
| --- | --- |
| The dates and the `?holiday` switch | inline script in `<head>` of `index.html` |
| Everything it does | `assets/js/holiday.js`; the dials are at the top of each part |
| Where all of it sits | `HOLIDAY SNOW`, at the end of `assets/css/sections.css` |
| What it is told by the page | `SX.approach` and `SX.sentence`, set in `sections.js`; `SX.hour`, set in `outside.js` |
| The hat | `public/img/beanie.webp`, made by `tools/render-beanie.py`; where it sits is the four numbers given to `hat()` |
| A check of the dates and the wiring | `node tools/check-holiday.mjs` with the dev server running |

## Later

The robots that move have no hat: the dancer in Things That Move and the walkers
in Experience are sprite sheets, and their frames leave no room above the head
for one. They would need sheets exported with more headroom. The case-study
pages have their own nav and are left alone.
