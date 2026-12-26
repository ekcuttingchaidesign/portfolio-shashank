# Holiday snow

A seasonal layer on the landing page. It turns itself on from **20 December to
5 January**, every year, by the visitor's own calendar. Outside those dates not
one byte of it is downloaded.

`?holiday=1` on the address turns it on any day, `?holiday=0` turns it off.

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

## Rules it keeps

- No Santa hat, no new artwork, no change to layout or copy.
- Snow falls in the hero only. Elsewhere there is only what lands on the nav,
  and that stops over the white Built with Claude Code level.
- Fewer flakes on a phone, and fewer again if frames run slow.
- Reduced motion: settled snow on the nav, nothing falling, no flash.
- The loop parks when nothing is moving.

## Ways it could have been built

- A snow overlay on the whole page: cheapest, and has nothing to do with this
  page. Dropped.
- New seasonal art (hats, lights, re-rendered mascot): needs new renders every
  time the robot changes, and dates quickly. Dropped.
- Snow that reacts to what is already there: the one built.

## Where it lives

| What | Where |
| --- | --- |
| The dates and the `?holiday` switch | inline script in `<head>` of `index.html` |
| Everything it does | `assets/js/holiday.js`; the dials are at the top of each part |
| Where the canvases sit | `HOLIDAY SNOW`, at the end of `assets/css/sections.css` |
| What it is told by the page | `SX.approach` and `SX.sentence`, set in `sections.js` |
| A check of the dates and the wiring | `node tools/check-holiday.mjs` with the dev server running |

## Later

Snow on the robot and the green blocks, the 9 to 5 clock buried under it with a
countdown on the 31st, and a closing line that reads the depth back: *You
stayed for 4 cm of snow.* The case-study pages have their own nav and are left
alone.
