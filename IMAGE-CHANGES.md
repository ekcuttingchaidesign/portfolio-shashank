# Image changes in the portfolio update

All of this is in commit `e6664b2` on branch `claude/brave-gauss-ox397u`. Nothing here is merged to `main` yet.

There are four changes. Only the first one fixes something that would otherwise break. The other three add a new image and clean up old ones.

## 1. Image paths after moving the page to the root

The page moved from `prototype/index.html` to `index.html` at the repo root. Every relative path that started with `../public/` would have pointed one folder too high and returned a 404.

| Where | Before | After | What it loads |
|---|---|---|---|
| `index.html` | `../public/…` (116 paths) | `public/…` | Every image, poster and film on the page |
| `assets/js/outside.js` line 119 | `const IMG = '../public/img/';` | `const IMG = 'public/img/';` | Outside Work mascots and blocks |
| `assets/js/sections.js` line 393 | `new URL('../public/img/' + file, …)` | `new URL('public/img/' + file, …)` | Experience character sprite sheets |

The two script paths are easy to miss because they are built in code, not written in the HTML.

The case-study pages under `work/hitman-cricket/` were not changed for images. Only their links back to the home page changed, from `../../prototype/` to `../../`.

`prototype/index.html` is now a small forwarder to the root, so old links still work.

## 2. New share card: `public/img/og-card.jpg`

- 1200 × 630 JPEG, 70 KB.
- This is the preview image shown when the link is shared on WhatsApp, LinkedIn, X or Slack.
- It is a screenshot of the page at scroll 0. The nav, buttons, scroll prompts, pending placeholders and grain are hidden, so it shows only the room and the monitor with the name and role.
- `index.html` points to it with an absolute URL in `og:image` and `twitter:image`, and gives it alt text: "Shashank's name on a monitor in a dim room, the opening frame of his portfolio."

**Needs redoing when:** the name or role on the monitor changes. For example, when the second role line (C3) is filled in. The steps are in `README.md` under "The share card".

## 3. Poprush images deleted

Poprush was removed from the "Built with Claude Code" section, so its three images were deleted:

| File | Size |
|---|---|
| `public/img/poprush new.png` | 1.8 MB |
| `public/img/poprush-cover.png` | 2.2 MB |
| `public/img/poprush-new.webp` | 150 KB |

Before deleting, I checked that nothing else uses them. `portfolio-content.html` mentions Poprush only as a text label, not as an image.

## 4. Removed reel films: files still in the repo

Send Button Concept and Starwars were removed from the motion reel, so the page no longer loads them. Their files are still in `public/video/motion/` (4.7 MB together):

- `send_button_concept.mp4`
- `send_button_concept_poster.webp`
- `starwars_unreal_engine.mp4`
- `starwars_unreal_engine_poster.webp`

They were kept in case the films come back. They can be deleted once that is decided.

## Not done

- **Poster frame under reduced motion.** Showing the dive's poster image when reduced motion is on is only a suggestion, listed as an open question in the reduced-motion bug write-up. It has not been built.
