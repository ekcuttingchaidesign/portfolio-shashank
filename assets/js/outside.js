/* ============================================================================
   Outside Work — "Ledge World".

   A camera travelling one fixed isometric axis past five stops. Deliberately
   independent of both the landing page's scrub engine and sections.js: it owns
   the stage between the pull-out and the end of the page and never reaches
   into either. The only thing it takes from the landing engine is the
   pull-out's scrub position, and that arrives by being handed to it — see
   window.SX.ledge at the bottom.

   Loop discipline matches the rest of the site: one rAF that parks itself when
   nothing is moving, woken by scroll and resize. Rect is read once at the top
   of render(); nothing inside the node loop touches layout.
   ========================================================================== */

(() => {
  'use strict';

  const sec = document.getElementById('outside-work');
  if (!sec) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage   = sec.querySelector('.lw-stage');
  const world   = sec.querySelector('.lw-world');
  if (!stage || !world) return;

  /* The head's boot gate. It holds .lw-stage at visibility:hidden from before
     first paint, because the stage is fixed over the window and its four
     stations only come apart once this file starts writing to them — without
     it a cold load paints all four stacked, over the hero. Dropped the moment
     this file has the stage under control; see the end of render().

     Self-disarming: render() runs it every frame, and this file's rule is that
     nothing in the loop touches the DOM it does not have to. */
  let gated = true;
  const openGate = () => {
    if (!gated) return;
    gated = false;
    document.documentElement.removeAttribute('data-lw-boot');
  };

  /* Reduced motion drops the stage entirely — the stack in the markup is the
     section. Nothing below this point needs to run.

     The gate goes first: the stage is display:none on this path so it would
     make no visible difference, but leaving an attribute set that says "JS has
     not taken over yet" when JS has decided never to is the kind of thing that
     is true until someone changes that stylesheet. */
  /* The pictures further on may be fetched now (the inline script after
     #outside-work holds them for this). */
  const letGo = () => { sec.dataset.lwGo = '1'; sec.dispatchEvent(new CustomEvent('lw:go')); };
  if (reduced) { letGo(); openGate(); sec.dataset.lwMode = 'stack'; return; }

  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp   = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ss01    = v => { const k = clamp01(v); return k * k * (3 - 2 * k); };

  /* ==========================================================================
     1 · THE AXIS
     --------------------------------------------------------------------------
     MEASURED, not assumed. Spec section 2: if the travel axis does not match
     the angle baked into the artwork, blocks slide ACROSS the ground plane
     instead of moving THROUGH it — the failure subtle enough to reach
     production.

     The delivered master block's top face reads 230.70 / 395.95 = 0.5826:
     true isometric, 0.1% off, the same projection the hero's own depth vector
     (+120, -70) already uses. Re-measure after any re-export:

         node tools/measure-iso.mjs public/img/master_block.svg

     and paste the pair it prints here. It is the only line that changes.

       ratio ~0.583  ->  { AX: 0.8637, AY: -0.5039 }   true isometric
       ratio ~0.500  ->  { AX: 0.8944, AY: -0.4472 }   dimetric 2:1
     ====================================================================== */
  const ISO = { AX: 0.8637, AY: -0.5039 };

  /* The top face's rise/run. Derived from ISO rather than written beside it,
     so the contact shadow can never end up lying on a different ground plane
     than the blocks are drawn on. */
  const ISO_RATIO = Math.abs(ISO.AY) / ISO.AX;

  /* ==========================================================================
     2 · BLOCK MANIFEST
     --------------------------------------------------------------------------
     Anchors as fractions of each file's own box, so they survive scaling.
     `origin` is the front-bottom vertex — everything positions there. `ridge`
     is where a mascot's feet land: a step back from the front lip, not on it,
     for the same reason the mascot on the plinth stands 40% down the stage
     rather than at its 47% edge.

     Measured off the delivered art by tools/prep-blocks.mjs, which is also
     what named the faces. Re-run it after any re-export rather than editing
     nw/nh or the anchors by hand — the origin is genuinely not (0.5, 1) on
     these blocks, and eyeballing it puts every block off the ground.
     ====================================================================== */
  const BLOCKS = {
    master: { src: 'master_block.svg', nw: 715, nh: 509, origin: { x: .444, y: .998 }, ridge: { x: .473, y: .608 } },
    amb_1:  { src: 'block_1.svg',      nw: 278, nh: 207, origin: { x: .201, y: 1    }, ridge: { x: .350, y: .569 } },
    amb_2:  { src: 'block_2.svg',      nw: 395, nh: 281, origin: { x: .443, y: .998 }, ridge: { x: .472, y: .608 } },
    amb_3:  { src: 'block_3.svg',      nw: 324, nh: 233, origin: { x: .315, y: .998 }, ridge: { x: .405, y: .591 } },
    amb_4:  { src: 'block_4.svg',      nw:  55, nh:  59, origin: { x: .443, y: 1    }, ridge: { x: .472, y: .403 } },

    /* The closing stop's plinth, and the one block here that is NOT a block.

       last_ledge is a wide slab that runs off the right of the frame: its top
       face is a TRIANGLE in the export, not a parallelogram, because the shape
       continues past the artboard and was clipped there. measure-iso refuses
       it for exactly that reason ("front/right vertices are degenerate"), and
       it is not a failure — there is no front-right edge to measure because
       the frame cuts it off. It is drawn on its own geometry, not the stations'
       30deg, and nothing rides the travel axis off it, so that is fine.

       origin is the top face's LEFT vertex, (0, 246.5) of the 398x484 box —
       the only vertex the artboard does not clip, so the only one that means
       the same thing at every scale. ridge is where the figure's soles go,
       (179, 264.5), which is inside the top face and forward of its centre,
       the way the frame stands it. */
    last_ledge: { src: 'last_ledge.svg', nw: 398, nh: 484,
                  origin: { x: 0, y: .5093 }, ridge: { x: .4497, y: .5465 } }
  };
  const IMG = 'public/img/';

  /* ==========================================================================
     2b · MASCOT MANIFEST
     --------------------------------------------------------------------------
     Measured off the files by tools/measure-mascots.mjs, not assumed. The three
     are delivered on canvases with 4% to 12% vertical padding and the figures
     are not centred in it — the footprints sit at x 0.44, 0.67 and 0.64 — so a
     nominal (0.5, 0.96) anchor floats them off the block and shunts them
     sideways.

     `contentH` is the ink's own height, and the section scales on THAT rather
     than on the canvas, so a seated figure on a couch and a standing one read
     at the same size on the same plinth. It is the reasoning the sprite sheets
     next door already use: a common figure height, never a common box.
     ====================================================================== */
  const MASCOTS = {
    /* The sorting, as one still. Only ever seen when sorting.js did not arrive;
       see 9b below. Rendered from the live scene, room, word and all, the foot of
       the stool at (.5, .82). `m` is how tall the picture is in metres: he is
       sized off the window like the live one, not off a block. */
    'sorting-hero.webp': { w: 1440, h: 900, contentH: 900, ax: .5, ay: .82, m: 3.18 },

    /* `h` is the figure's ink height as a share of the block it stands on,
       measured off each design frame. NOT one shared number: the sprite sheets
       next door normalise to a common figure height because they are the same
       character walking, but here a seated figure on a couch is short BECAUSE
       it is sitting down. Forcing 0.53 on all three shrank both standing
       figures to two thirds of the size the design draws them.

       iplay is then carried past its measured 0.53 on purpose: a couch is
       wider than a person, so matching its ink height left it with less
       presence on its block than the standing figures have on theirs. */
    'iplay.webp':  { w: 776, h: 631, contentH: 554, ax: 0.4407, ay: 0.9128, h3: 0.82 },
    'iShoot.webp': { w: 701, h: 728, contentH: 698, ax: 0.6683, ay: 0.9712, h3: 0.90 },

    /* iMeme is the one entry measure-mascots.mjs cannot be trusted on, and it
       is worth saying why rather than leaving the numbers looking hand-waved.

       Its re-export is TWO figures — one dabbing behind, one stepping in front
       — on a 954x939 canvas. The tool takes the footprint from the bottom 8%
       of the content box, which is the right rule for one standing figure and
       the wrong one for two: at 8% the band only reaches the front figure's
       shoe and reports ax 0.688. Anchoring there puts one sneaker on the
       ridge and hangs the entire pair off the left of the block, which is the
       "not centred" this was re-exported to fix.

       Measured down the bands, both figures' shoes are in by 25% and the
       contact patch stops moving: x[199..715], centre 0.479. That is the pair
       standing on the plinth, so that is the anchor.

       contentH is the SOLID ink (alpha > 200), 758px, not the 825 the alpha>12
       box reports. The difference is the soft drop shadow baked into the art,
       which spreads up and to the right; feeding that to the normaliser scales
       the figures against 9% of empty haze and lands them a head shorter than
       the two beside them. ay is the lowest solid pixel for the same reason —
       0.9308 counts shadow below the shoe as figure and floats the pair. */
    'iMeme.webp':  { w: 954, h: 939, contentH: 758, ax: 0.4790, ay: 0.9042, h3: 0.90 },

    /* The closing figure. measure-mascots.mjs wants Playwright, which is not
       installed here, so this was read straight off the alpha channel with the
       same rules the tool uses — and checked by re-measuring iShoot, which came
       back within a percent of its manifest line.

       The contact patch is taken from the 4% band rather than the tool's 8%:
       measured down the bands it holds at x[78..309] from 2% to 6% and then
       jumps to 338 at 8%, which is the hood and the pack coming into the box,
       not the shoes. Anchoring on the 8% number walks the figure right off the
       ledge's front edge.

       h3 is against a 484-tall ledge rather than a 509-tall master block, so it
       is not comparable to the three above — it is the ink height the frame
       draws, as a share of the slab it stands on. */
    'mascot_say_hi.webp': { w: 373, h: 539, contentH: 507, ax: 0.5188, ay: 0.9814, h3: 0.58 }
  };

  const MASCOT_H = 0.62;                 // only for a file with no entry above

  /* ==========================================================================
     3 · DEPTH TIERS
     --------------------------------------------------------------------------
     Parallax and scale live here; the tone treatment lives in CSS on the inner
     .lw-tone element and is written once. Two elements, one property each, so
     depth opacity and entrance opacity can never overwrite one another.
     ====================================================================== */
  const TIER = {
    bg:    { parallax: 0.35, scale: 0.55, float: 14 },
    mid:   { parallax: 0.70, scale: 0.80, float: 20 },
    near:  { parallax: 0.85, scale: 0.92, float: 26 },
    /* Stage drifts too now, master blocks included — the figure and its
       shadow ride along on the same phase, so nothing comes unstuck. A little
       under the others because it carries the subject. */
    stage: { parallax: 1.00, scale: 1.00, float: 16 },
    fg:    { parallax: 1.60, scale: 1.25, float: 30 }
  };

  /* Copy drifts at 0.30x. The axis carries things down and to the left, so the
     left column exits frame first; at full rate the headline would be gone
     while the reader was still on the second line. The mascot runs a touch
     FASTER than the block it stands on — 1.06x — because that sliver of
     differential is what makes it read as standing in the scene rather than
     composited onto it. Below ~0.5px it does nothing, past ~1.15x it detaches. */
  const COPY_PARALLAX   = 0.30;
  const MASCOT_PARALLAX = 1.06;

  /* Everything except the block a mascot is standing on drifts, so the field
     reads as hovering rather than as sitting on an invisible floor. Two
     unequal periods per node and a per-node phase, so nothing pulses in
     unison; amplitude falls with depth because a far object moving as far as
     a near one is a near object. Translation only — rotating an isometric
     block turns its faces off the ground plane, which is the same reason the
     mirrored blocks below had to go. */
  /* Periods of about 4.6s and 6.1s. The first pass ran these at 13s and 10s
     with 2-5px of travel, which works out to one to three pixels a second —
     genuinely animating, and far too slow and too small for anyone to see it.
     A hover has to be perceptible within a glance or it is just a static
     block. Vertical dominates; the horizontal component is a quarter of it,
     there to stop the motion reading as a lift rather than a drift. */
  const FLOAT_A = 0.001653, FLOAT_B = 0.001232, FLOAT_X = 0.28;

  /* The drift, as a function of a node's phase and its tier's amplitude.

     It is a function rather than three lines inline because the master block,
     the figure standing on it and that figure's contact shadow have to move by
     EXACTLY the same offset — share a phase and they compute the same number
     here, and the figure stays glued to its plinth. Anything less exact and
     the mascot slowly walks off the block over a few cycles. */
  function floatOf(n, now) {
    const a = (TIER[n.tier].float || 0) * worldScale;
    if (!a || still) return FLOAT_NONE;
    FLOAT_OUT.x = Math.cos(now * FLOAT_B + n.phase * 1.7) * a * FLOAT_X;
    FLOAT_OUT.y = Math.sin(now * FLOAT_A + n.phase) * a;
    return FLOAT_OUT;
  }
  const FLOAT_NONE = { x: 0, y: 0 }, FLOAT_OUT = { x: 0, y: 0 };

  /* ==========================================================================
     4 · THE WORLD
     ====================================================================== */
  const STATIONS = [
    /* Filenames exactly as delivered. Two of them are camel-cased and
       Pages serves off a case-sensitive filesystem, so 'ishoot.webp' is a 404
       there while resolving fine on a Mac. */
    /* The sorting, and it comes first: it is what the three after it are
       evidence for. It has no block. It is a room, with its own floor, and all
       of it is drawn by assets/js/sorting.js on its own canvas; the picture
       named here is a stand-in for the whole room and is hidden once that is
       running. `bare` is what says so below. */
    { id: 'sort',  t: 0,    bare: true, mascot: 'sorting-hero.webp' },

    { id: 'play',  t: 1450, master: 'master', mascot: 'iplay.webp'  },
    { id: 'click', t: 2900, master: 'master', mascot: 'iShoot.webp' },
    { id: 'meme',  t: 4350, master: 'master', mascot: 'iMeme.webp'  },

    /* Contact, and it is a station now rather than the block of type that used
       to sit under the section. It reads in continuation of I meme because it
       IS the next stop on the same rail: same camera, same left column, a
       figure on a plinth at the right. What changes is that the camera does not
       leave again — 5800 is where it parks, and the three nodes here are the
       only ones the dissolve is not allowed to take.

       Its own ox/oy: the ledge is placed by its top-face left vertex and sits
       further right and lower than a master block does, because the slab runs
       off the frame rather than standing in the middle of it. assemble is off —
       last_ledge has no #top/#left/#right to fold together, and asking for them
       only earns a console warning and the fallback it would have used anyway. */
    { id: 'contact', t: 5800, master: 'last_ledge', mascot: 'mascot_say_hi.webp',
      ox: 618, oy: 148, pox: -199, poy: 500, assemble: false, last: true,
      bleed: true }
  ];

  /* Hand-placed, not scattered. A seed that reproduces a balanced composition
     costs longer to find than forty entries cost to type, and the compositions
     these come from are already balanced.

     Rules held to: nothing sits in the left third at the moment a station is
     dwelling (that is the copy column); 5-8 blocks near each stop thinning to
     2-3 across the gaps; at most two fg per station, because fg is
     punctuation; no two neighbours share a variant and a flip.

     Retune with ?edit=1 — drag, then press E to print this array back out. */
  const AMBIENT = [
    /* Offsets are in the design's own 1920x1080 units and scale with the
       world. Station one is read off the I play frame; two and three keep its
       tier mix and their own frames' broad placement.

       NO `flip`. Mirroring an isometric block with scaleX(-1) mirrors the
       projection with it: the faces end up lit for the opposite axis and the
       block visibly stops travelling along the same line as everything else.
       Spec §5 offers it "for variety" and it is not variety, it is a block
       facing the wrong way. Variety comes from the four variants and the
       tiers. */

    /* approach to the title */
    { t: -1350, ox:  430, oy: -300, variant: 'amb_3', tier: 'bg'   },
    { t: -1180, ox: -700, oy:  310, variant: 'amb_4', tier: 'bg'   },
    { t: -1010, ox: -760, oy: -280, variant: 'amb_2', tier: 'bg'   },
    { t:  -700, ox: -300, oy:  470, variant: 'amb_4', tier: 'bg'   },
    { t:  -560, ox:  760, oy:  520, variant: 'amb_1', tier: 'near' },
    { t:  -420, ox: -640, oy: -190, variant: 'amb_4', tier: 'bg'   },

    /* the title card's own block — the focal object of that frame, so it
       keeps the full palette the way a station's master does */
    { t:  -900, ox:  474, oy:  315, variant: 'master', tier: 'stage', k: .78,
      /* On a phone it sits under the title rather than beside it: beside,
         it ran off the right edge and cut the clock on it in half. */
      pox: 40, poy: 760 },
    { t:  -900, ox:  641, oy:  -75, variant: 'amb_3',  tier: 'bg'   },
    { t:  -900, ox:  904, oy:  180, variant: 'amb_4',  tier: 'near' },
    { t:  -900, ox:  836, oy:  480, variant: 'amb_2',  tier: 'bg'   },

    /* station 1 — the sorting — has none. It is indoors. */

    /* station 2 — I play, off the design frame */
    { t:  1150, ox:  180, oy: -380, variant: 'amb_3', tier: 'bg'   },
    /* There was a ninth block here — an amb_2 at (-200, 515) — and it is gone
       rather than moved, because station one has no room for it. That is worth
       writing down, because the empty slot otherwise looks like an oversight
       and the obvious fix is to put it back.

       This is the only stop that has to share its frame with two large opaque
       things at once. The shelf render (game_collection.webp, the cases on their
       own painted plinth) lives in the copy column and holds roughly a quarter
       of the frame for the entire dwell — and it is not a sprite with generous
       margins, its alpha is ink across 99.7% of its width. Meanwhile the title
       card's own master block (index 6, t -900) is still trailing at 0.6
       opacity right through the approach, because nothing fades out until 1200
       units behind. Stations two and three meet neither.

       Searched rather than guessed: every position on a 10-unit grid, for all
       four block variants, against every frame where this node is visible, at
       1280x800, 1440x900, 1600x900 and 2000x1400. The copy column is laid out
       by CSS and does NOT scale with worldScale, so a placement solved at one
       size does not hold at another — which is why the first two attempts here
       both looked clean on one viewport and collided on the rest.

       The result: amb_1, amb_2 and amb_3 overlap something at EVERY position on
       EVERY viewport — best cases -80.8, -112.4 and -91.8 pixels, all against
       the shelf. Only amb_4, the small cube, clears at all, and only in a
       single band at oy -360 with ox past 300 — high on the right, wedged
       between the headline and the mascot, with about 20px to spare. That is
       not a placement, it is the one gap left over, and 20px would not survive
       a viewport that was not sampled.

       So station two runs eight ambient blocks instead of nine, which is still
       inside the "5-8 near each stop" this list opens with. The lower-left mass
       the ninth was providing is what the shelf is already doing.

       If it is ever wanted back, the block is not the thing to move: the shelf
       or the title block's trail is. */
    { t:  1410, ox:  -69, oy:  142, variant: 'amb_3', tier: 'bg'   },
    { t:  1490, ox:  862, oy: -110, variant: 'amb_3', tier: 'near' },
    { t:  1530, ox:  846, oy:  290, variant: 'amb_3', tier: 'bg'   },
    { t:  1570, ox:  805, oy:  470, variant: 'amb_2', tier: 'near' },
    { t:  1610, ox:  235, oy:  540, variant: 'amb_4', tier: 'bg'   },
    { t:  1770, ox: -420, oy:  260, variant: 'amb_4', tier: 'bg'   },
    { t:  1870, ox:  980, oy:  620, variant: 'amb_2', tier: 'fg'   },

    /* the gap */
    { t:  2150, ox:  520, oy: -240, variant: 'amb_3', tier: 'bg'   },
    { t:  2400, ox: -520, oy:  300, variant: 'amb_4', tier: 'bg'   },
    { t:  2630, ox:  840, oy:  380, variant: 'amb_2', tier: 'mid'  },

    /* station 3 — I click */
    { t:  2750, ox:  200, oy: -380, variant: 'amb_4', tier: 'bg'   },
    { t:  2820, ox: -240, oy:  520, variant: 'amb_2', tier: 'near' },
    { t:  2860, ox:  -90, oy:  150, variant: 'amb_3', tier: 'bg'   },
    { t:  2940, ox:  880, oy: -130, variant: 'amb_3', tier: 'near' },
    { t:  2980, ox:  860, oy:  300, variant: 'amb_3', tier: 'bg'   },
    { t:  3020, ox:  790, oy:  480, variant: 'amb_1', tier: 'near' },
    { t:  3070, ox:  250, oy:  560, variant: 'amb_4', tier: 'bg'   },
    { t:  3240, ox: -440, oy:  270, variant: 'amb_4', tier: 'bg'   },
    { t:  3330, ox:  940, oy:  640, variant: 'amb_2', tier: 'fg'   },

    /* the gap */
    { t:  3600, ox: -760, oy: -300, variant: 'amb_3', tier: 'bg'   },
    { t:  3850, ox:  600, oy:  320, variant: 'amb_4', tier: 'bg'   },
    { t:  4090, ox:  860, oy: -260, variant: 'amb_2', tier: 'mid'  },

    /* station 4 — I meme. Thinner than the other two: this is the last stop
       before the world dissolves, and the field arriving at its densest right
       before it empties reads as clutter rather than as a crescendo. */
    { t:  4280, ox: -210, oy:  505, variant: 'amb_2', tier: 'near' },
    { t:  4320, ox:  -80, oy:  135, variant: 'amb_3', tier: 'bg'   },
    { t:  4400, ox:  870, oy: -120, variant: 'amb_3', tier: 'near' },
    { t:  4480, ox:  800, oy:  490, variant: 'amb_2', tier: 'near' },
    { t:  4530, ox:  240, oy:  550, variant: 'amb_4', tier: 'bg'   },

    /* the thinning — density and tier both drop away, so the world dissolves
       rather than stopping. Nothing at all past 5550, and nothing standing at
       the end: the closing block that used to drift in past "Say hello." is
       gone, so the last thing on the page is the line itself. */
    { t:  4970, ox:  560, oy: -200, variant: 'amb_3', tier: 'mid'  },
    { t:  5150, ox: -500, oy:  280, variant: 'amb_4', tier: 'bg'   },
    { t:  5330, ox:  780, oy:  340, variant: 'amb_3', tier: 'bg'   },
    { t:  5510, ox:  360, oy: -150, variant: 'amb_4', tier: 'bg'   }
  ];



  /* ==========================================================================
     5 · CAMERA
     --------------------------------------------------------------------------
     Fractions of the section's own travel. easeInOutQuad between adjacent keys;
     the paired keys are the dwells.
     ====================================================================== */
  /* The travel, in vh: the section's height less the one window of it that is on
     screen. The CSS has the height, and the two have to agree. */
  /* The openings with a clock, hat (the page) and ?cut=window, set on <html> in the
     head. There is no title card out in the blocks in either: the page is in the
     tower from the start, with a clock there, and the first green thing in the
     section is what the Patronus lets in. The hat makes its mind up in one go too,
     which is SKIP vh less of it. assets/js/sorting.js has the cuts. */
  const CUT = document.documentElement.dataset.lwCut || null, SKIP = CUT ? 120 : 0;
  const TRAVEL = 1120 - SKIP, at = vh => vh / TRAVEL, past = vh => at(vh - SKIP);

  /* How fast the hat's cut may go by, in vh a second, each up to a place in the scroll.
     The scroll is still what moves it, and nobody who takes it gently will ever meet
     one of these. But one flick of a wheel or a thumb is worth most of a scene, and
     the hat says three words in there that are to be read, and wings that close in two
     frames have not closed. So it finishes what it is
     saying (written by 229, and there for two seconds after that) and catches up. It is
     never more than REACH behind, less than that towards the end so that the last of
     it is not left behind, and it has no limit going back. */
  const PACE = CUT === 'hat' ? [[100, 160], [200, 110], [229, 26], [258, 15], [321, 70], [400, 60], [495, 120], [760, 340]] : null, REACH = 320;
  const reach = v => at(Math.min(REACH, 20 + .8 * Math.max(0, TRAVEL - v)));
  const paceAt = v => { for (const [to, rate] of PACE) if (v < to) return rate; return 0; };

  const KEYS = [
    /* In vh of scroll, so what each stop is given can be read straight off.

       Re-timed for the fourth stop, and re-timed by measuring rather than by
       redistributing: the three-station cut spent about 62vh moving between
       stops and about 74vh dwelling on one, and those two numbers are the
       section's rhythm. Every stop added since has been added at it.

       The sorting is the exception at both ends. It takes 280 to play: it is a
       scene with beats in it, not a picture to look at, and those beats are
       placed in assets/js/sorting.js as fractions of this dwell. And the leg
       after it takes 174, because it is not a leg. Wings close over the window,
       the camera is put down near the next stop behind them, and what is left of
       the journey is spent while it clears. At the 72 it had to begin with it was
       a cut with feathers on.

       The last pair is not a dwell, it is a STOP. The camera reaches Contact
       and stays there for the remaining 99vh, because this is the end of the
       page: there is nothing after it to move toward, and a camera that drifts
       past its last subject leaves the reader looking at black. */
    ...(CUT ? [[SKIP, 0]] : [
    [   0, -1600],
    [  43,  -900],   // title arrives
    [  99,  -900],   // dwell
    [ 161,     0]]), // the sorting
    [ 441,     0],
    [ 615,  1450, 'wings'],   // I play
    [ 689,  1450],
    [ 751,  2900],   // I click
    [ 825,  2900],
    [ 887,  4350],   // I meme
    [ 959,  4350],
    [1021,  5800],   // Contact
    [1120,  5800]    // and it holds
  ].map(([v, ...k]) => [past(v), ...k]);

  const easeInOutQuad = k => (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  /* The scene in sorting.js, once it has loaded, and the point of the leg out of
     it at which its wings are shut. See 9b. */
  let sorting = null, SWAP = .5;

  /* Behind the wings: not a step until they are shut, then put down GLIDE short
     of the stop, and in from there slower and slower. */
  const GLIDE = 300 / 1450;
  const easeWings = k => (k < SWAP ? 0 : 1 - GLIDE * Math.pow(1 - (k - SWAP) / (1 - SWAP), 2.6));

  function camAt(p) {
    if (p <= KEYS[0][0]) return KEYS[0][1];
    for (let i = 1; i < KEYS.length; i++) {
      if (p <= KEYS[i][0]) {
        const [p0, t0] = KEYS[i - 1], [p1, t1, how] = KEYS[i];
        if (p1 === p0) return t1;
        return t0 + (t1 - t0) * (how === 'wings' && sorting ? easeWings : easeInOutQuad)((p - p0) / (p1 - p0));
      }
    }
    return KEYS[KEYS.length - 1][1];
  }

  /* ==========================================================================
     6 · SVG LOADER
     --------------------------------------------------------------------------
     Each variant is fetched once and cloned from a cached template. An <img>
     could not do this job at all: its faces cannot be targeted, cannot be
     recoloured by a CSS variable, and cannot animate independently, and the
     face-by-face assembly needs all three.
     ====================================================================== */
  const cache = new Map();
  let placeholderWarned = false;

  function loadBlock(key) {
    const b = BLOCKS[key];
    if (!b) return Promise.reject(new Error('unknown block ' + key));
    if (cache.has(key)) return cache.get(key);
    const p = fetch(IMG + b.src)
      .then(r => { if (!r.ok) throw new Error(r.status + ' ' + b.src); return r.text(); })
      .then(txt => {
        const tpl = document.createElement('template');
        tpl.innerHTML = txt.trim();
        const svg = tpl.content.querySelector('svg');
        if (!svg) throw new Error('no <svg> in ' + b.src);
        /* Stand-ins say so, once, rather than shipping quietly as if they were
           the delivered art. */
        if (svg.hasAttribute('data-placeholder') && !placeholderWarned) {
          placeholderWarned = true;
          console.warn('[outside-work] placeholder block art is in use — see docs/outside-work.md');
          sec.dataset.lwPlaceholder = '1';
        }
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        return svg;
      });
    cache.set(key, p);
    return p;
  }

  /* ==========================================================================
     7 · NODES
     ====================================================================== */
  const nodes = [];

  function makeNode(spec) {
    const el = document.createElement('div');
    el.className = 'lw-node' + (spec.kind ? ' lw-' + spec.kind : '');
    const tone = document.createElement('div');
    tone.className = 'lw-tone';
    tone.dataset.tier = spec.tier;
    el.appendChild(tone);
    world.appendChild(el);
    const n = Object.assign({ el, tone, kind: 'block', ox: 0, oy: 0, delay: 0,
                             phase: nodes.length * 1.618 }, spec);
    nodes.push(n);
    return n;
  }

  /* Blocks */
  function addBlock(spec) {
    const n = makeNode(spec);
    loadBlock(spec.variant).then(svg => {
      const c = svg.cloneNode(true);
      n.tone.appendChild(c);
      n.svg = c;
      /* The three faces, if the export named them. Without the ids the
         assembly degrades to a whole-block rise — which is the documented
         fallback, and a reason to fix the export rather than the code. */
      n.faces = {
        top:   c.querySelector('#top'),
        left:  c.querySelector('#left'),
        right: c.querySelector('#right')
      };
      n.assembles = !!(spec.assemble && n.faces.top && n.faces.left && n.faces.right);
      if (spec.assemble && !n.assembles && !makeNode._warned) {
        makeNode._warned = true;
        console.warn('[outside-work] master block has no #top/#left/#right — falling back to a whole-block rise');
      }
      request();
    }).catch(warnBlockFailed);
    return n;
  }

  /* A block that never arrives has one overwhelmingly likely cause, and the
     browser's own message for it — "Failed to fetch" — does not mention it.

     Opening index.html straight off disk puts the page on file://,
     where fetch() is refused and <img> is not. The blocks are fetched (the SVG
     has to be inlined so #top/#left/#right can assemble as separate faces);
     the mascots are plain <img>. So the section does not fail evenly: every
     block silently disappears and all three figures keep loading, leaving them
     standing in mid-air over nothing. It looks like missing artwork, and the
     artwork is fine.

     Once per page, not once per block — there are 50-odd of them and 50-odd
     copies of this is worse than none. */
  let fileProtocolWarned = false;
  function warnBlockFailed(err) {
    if (location.protocol === 'file:') {
      if (fileProtocolWarned) return;
      fileProtocolWarned = true;
      console.warn(
        '[outside-work] No blocks: this page is on file://, where fetch() is ' +
        'blocked. The mascots load anyway (<img> is allowed), which is why they ' +
        'are floating. Serve the repo over HTTP instead — `node serve.js`, then ' +
        'http://localhost:8000/. See "Running it locally" in README.md.');
      return;
    }
    console.warn('[outside-work]', err.message);
  }

  /* Mascots. The art may not be here yet; a missing file marks the node rather
     than leaving a broken image in the scene. */
  function addMascot(spec) {
    const n = makeNode(spec);
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    /* Not fetched until the section warms (see the inline script after
       #outside-work). Setting src here asked for every mascot with the page,
       sixteen screens before any of them could be seen. */
    const arm = () => { img.src = IMG + spec.file; };
    /* The sorting's is a stand-in, a quarter of a megabyte that nobody sees when
       the scene arrives, so it is only sent for when the scene is late. */
    if (spec.station === 'sort') sec.addEventListener('lw:still', arm, { once: true });
    else if (sec.dataset.lwWarm) arm();
    else sec.addEventListener('lw:warm', arm, { once: true });
    img.addEventListener('load', request);
    img.addEventListener('error', () => {
      n.el.dataset.missing = '1';
      console.warn('[outside-work] missing mascot art: ' + spec.file);
    });
    n.tone.appendChild(img);
    n.img = img;
    return n;
  }

  /* The contact shadow, drawn rather than baked: the block palette will move
     again and a shadow baked into a PNG would fight it. */
  function addShadow(spec) {
    const n = makeNode(Object.assign({ kind: 'shadow' }, spec));
    const s = document.createElement('div');
    s.className = 'lw-shadow';
    n.tone.appendChild(s);
    n.shadow = s;
    return n;
  }

  /* Build the world. Ambient first so the masters paint over them at equal
     tier, and the fg tier last of all. */
  /* The quiet blocks have always been there; the loud ones arrive.

     Spec §8 gives the whole ambient field a wide 1400 window so it fades up
     from far off rather than popping in — right for the dark bg and mid slabs,
     wrong for the bright stage-tier ones. At 1400 a stage block is 90% opaque
     while still 820 units out, and since the design frames were each composed
     on their own, one of station one's bright slabs was arriving at full
     strength on top of the title card's block and reading as a single broken
     stepped solid. The two share a path down the axis and no coordinate fixes
     that; the loud ones simply have to arrive nearer their own stop. */
  const AMB_WIN = { bg: 1400, mid: 1400, near: 620, stage: 620, fg: 620 };
  /* `ai` is what a phone thins the field by, every other one, and the ten round
     the title are followed by a gap of one: there used to be five more here, and
     without it the phone would keep the other half of everything after. */
  AMBIENT.forEach((a, i) => addBlock(
    Object.assign({ kind: 'block', win: AMB_WIN[a.tier] || 1400, ai: i < 10 ? i : i + 1 }, a)));

  /* THE CLOCK. The title card's block used to stand empty. Now a clock
     lies on its top face, and as you scroll through the title card its
     hands run from 9 to 5 — the minute hand spinning the day away, a
     vermilion arc filling the hours worked. At 5 the dial lights up: clocked
     out, and the camera moves on to what happens after.

     It lives INSIDE the block's own element, so it inherits the block's
     position, drift, entrance and fade with no maths of its own. Placed at
     the top face's centre, (357.5, 205.9) of the 715x509 art, and drawn flat
     then scaled to the ground plane: a plan circle projects to an ellipse
     1.2215 wide by 0.7126 tall with 12 o'clock straight up, so no rotation
     is needed. Hands, arc and the lit state are written by render() from
     the section's own progress, so scrolling back up winds it back. */
  const titleBlock = nodes.find(n => n.variant === 'master' && n.t === -900);
  let dial = null;
  if (titleBlock) {
    titleBlock.keep = 260;
    const NS = 'http://www.w3.org/2000/svg';
    const wrap = document.createElement('div');
    wrap.className = 'lw-dial';
    /* An isometric puck, extruded like the blocks it stands on: a cream top
       face, a side in two flat tones (lit left, shaded right, the same light
       the green faces take) and a flat contact shadow. Everything on the
       face — ten chunky hour bars and a vermilion 9 and 5 in place of theirs, a soft wedge for
       the hours worked, raised hands — is drawn in plan inside one group and
       projected onto the top ellipse, so it lies on the face rather than
       floating over it.

       Units: the plan circle is 200 across; the projection makes the top an
       ellipse 244.3 x 142.5, and the puck stands EXT tall. The SVG is in
       screen space and positioned by CSS so the BASE ellipse's centre lands
       on the block's top-face centre. */
    const RX = 122.15, RY = 71.26, EXT = 26, W = RX * 2, H = RY * 2 + EXT;
    let bars = '';
    for (let i = 0; i < 12; i++) {
      /* 9 and 5 are numerals instead of bars — see below. */
      if (i === 9 || i === 5) continue;
      bars += `<line x1="100" y1="18" x2="100" y2="${i % 3 ? 32 : 36}"` +
              ` transform="rotate(${i * 30} 100 100)" class="lw-dial-bar"/>`;
    }
    const plan = `translate(${RX} ${RY}) scale(${RX / 100} ${RY / 100}) translate(-100 -100)`;
    const sidePath = `M0 ${RY} L0 ${RY + EXT} A${RX} ${RY} 0 0 0 ${W} ${RY + EXT} L${W} ${RY} A${RX} ${RY} 0 0 1 0 ${RY} Z`;
    wrap.innerHTML =
      `<svg class="lw-dial-svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" xmlns="${NS}" aria-hidden="true">` +
        `<defs><linearGradient id="lwdSide" x1="0" x2="1" y1="0" y2="0">` +
          `<stop offset=".5" class="lw-dial-sideL"/><stop offset=".5" class="lw-dial-sideR"/>` +
        `</linearGradient></defs>` +
        /* contact shadow: the base ellipse, pushed toward the front-right */
        `<ellipse cx="${RX + 10}" cy="${RY + EXT + 6}" rx="${RX}" ry="${RY}" class="lw-dial-shadow"/>` +
        `<path d="${sidePath}" fill="url(#lwdSide)"/>` +
        `<ellipse cx="${RX}" cy="${RY}" rx="${RX}" ry="${RY}" class="lw-dial-top"/>` +
        `<g transform="${plan}">` +
          `<path class="lw-dial-wedge" d=""/>` +
          bars +
          /* The two hours the title is about, in place of their bars, out at
             the bars' radius (73) so neither hand ever reaches them. */
          `<text x="27" y="100" class="lw-dial-num">9</text>` +
          `<text x="136.5" y="163.2" class="lw-dial-num">5</text>` +
          `<g class="lw-dial-hands-shadow" transform="translate(2.5 6)">` +
            `<g class="lw-dial-hg"><line x1="100" y1="100" x2="100" y2="58" class="lw-dial-hs"/></g>` +
            `<g class="lw-dial-mg"><line x1="100" y1="100" x2="100" y2="32" class="lw-dial-ms"/></g>` +
          `</g>` +
          `<g class="lw-dial-hg"><line x1="100" y1="100" x2="100" y2="58" class="lw-dial-h"/></g>` +
          `<g class="lw-dial-mg"><line x1="100" y1="100" x2="100" y2="32" class="lw-dial-m"/></g>` +
          `<circle cx="100" cy="100" r="7" class="lw-dial-cap"/>` +
        `</g>` +
      `</svg>`;
    titleBlock.el.appendChild(wrap);
    dial = {
      el: wrap,
      h: [...wrap.querySelectorAll('.lw-dial-hg')],
      m: [...wrap.querySelectorAll('.lw-dial-mg')],
      wedge: wrap.querySelector('.lw-dial-wedge'),
      last: -1
    };
  }

  let contactFigure = null;
  STATIONS.forEach((st, i) => {
    const m = BLOCKS[st.master];
    /* One phase for the block, the figure on it and its shadow. They are three
       nodes drawing one object, and the drift has to be identical across all
       three or the figure walks off its own plinth. */
    const ph = i * 2.399;
    /* Three of the four sit at the same offset; Contact brings its own,
       because its plinth is a different shape placed by a different vertex. */
    /* ox/oy here are vestigial for all but Contact: the sorting is centred by
       the render loop and the three interests read stOx/stOy there.
       sox/soy is the opt-out, and only Contact takes it. */
    const base = { t: st.t, ox: 280, oy: 40, tier: 'stage', station: st.id,
                   phase: ph, last: !!st.last, bleed: !!st.bleed,
                   sox: st.ox, soy: st.oy, psox: st.pox, psoy: st.poy };
    if (!st.bare) {
      addShadow(Object.assign({ delay: .12, master: m }, base));
      addBlock(Object.assign({ variant: st.master, assemble: st.assemble !== false,
                               win: 520, delay: 0 }, base));
    }
    const fig = addMascot(Object.assign({ kind: 'mascot', file: st.mascot,
                                          delay: .12, win: 520, master: m }, base));
    if (st.id === 'contact') contactFigure = fig;
    if (st.id === 'sort') fig.el.dataset.still = '';
  });

  /* §11's figure riding the closing block, finally drawn: Say hello has
     absorbed this stop, so mascot_say_hi.webp is no longer pre-empting a design
     that had not been made yet. It is the fourth station's mascot above.

     The speech bubble rides it. The line is written in the markup, inside the
     contact column — real text in source order like every other word here, so
     it survives with scripting off — and once the stage is live it is MOVED
     into the figure's own node rather than positioned next to it. That is the
     whole trick: the figure drifts on the travel axis, floats on its own
     phase, and fades on its own entrance, and a bubble reproducing all three
     independently would disagree with it by a few pixels every frame. On a
     tail pointing at a head, a few pixels is the only place it would show.

     Unconditional, and it can be: this file returns at the top under reduced
     motion, which is the ONLY mode where the stage is display:none and the
     stack is what renders. A phone keeps the live stage — the stack is the
     reduced-motion layout, not the phone one — so there is no width at which
     moving this would file it inside something hidden. */
  const bubble = sec.querySelector('.lw-bubble');
  if (bubble && contactFigure) {
    contactFigure.el.appendChild(bubble);
    bubble.dataset.lwRidden = '';
  }
  /* The copy, the title and the exit are already in the document — they are
     real text in source order and nothing may exist only inside the traversal.
     JS only drives their drift and their fade. They are positioned by CSS so
     the gutter stays responsive; the transform carries the parallax alone. */
  /* ==========================================================================
     THE TITLE'S SPRING
     --------------------------------------------------------------------------
     The entrance is scrubbed — it has to be, or scrolling up would not play it
     backwards — so a time-based Motion animation cannot drive it directly.
     What Motion CAN give is the curve: `spring()` is sampled once across its
     own settling time and baked into a lookup, and the scrub then rides real
     spring physics instead of a cubic. Overshoots to ~1.08 and settles, which
     is what makes the words arrive with weight rather than just sliding.

     Falls back to a back-ease with a comparable overshoot if the library did
     not load, for the same reason everything else here does: the page never
     depends on it. */
  /* Bake one spring into a lookup. Sampled across its own settling time, so
     what the scrub rides is the real curve rather than a cubic that resembles
     it, and reading it is an array index — the loop below runs this eleven
     times a frame and cannot afford to integrate anything.

     `fallback` is a plain easing used when the library is absent. Each caller
     passes the one that matches its spring's character, because a critically
     damped spring falling back to a back-ease would overshoot on exactly the
     machines that failed to load the library. */
  function makeSpring(stiffness, damping, fallback) {
    const N = 160, lut = new Float32Array(N + 1);
    const M = window.Motion;
    if (M && typeof M.spring === 'function') {
      try {
        const opts = { keyframes: [0, 1], stiffness, damping, mass: 1 };
        const gen = M.spring(opts);
        let settle = 0;
        for (let t = 0; t <= 4000; t += 10) { if (gen.next(t).done) { settle = t; break; } }
        if (!settle) settle = 900;
        const g2 = M.spring(opts);
        for (let i = 0; i <= N; i++) lut[i] = g2.next((i / N) * settle).value;
        return k => lut[Math.round(clamp01(k) * N)];
      } catch (e) { /* fall through */ }
    }
    return fallback;
  }

  const easeOutBack = k => {
    const c1 = 1.70158, c3 = c1 + 1, x = clamp01(k);
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  /* The title's spring. Overshoots to about 1.08 and settles, which is what
     gives six short words their weight as they land. */
  const SPRING = makeSpring(190, 17, easeOutBack);

  const titleEl = sec.querySelector('.lw-title');

  /* Words, not lines. Each one is its own token so they can arrive on a
     stagger — the flourish is in six things landing in sequence, not in one
     block of type sliding. Split from JS so the markup stays plain text. */
  const titleTokens = (() => {
    if (!titleEl) return [];
    const serif = titleEl.querySelector('.lw-serif');
    if (serif && !serif.querySelector('.lw-w')) {
      serif.innerHTML = serif.textContent.trim().split(/\s+/)
        .map(w => `<span class="lw-w">${w}</span>`).join(' ');
    }
    return [...titleEl.querySelectorAll('.lw-w, .lw-num, .lw-to')];
  })();

  /* Stitch the per-word gradients back into one sweep: each word gets the
     line's full width as its background-size and is offset by its own left
     edge, so the ramp continues across the gaps instead of restarting at every
     word. Re-run on resize and once the webfont has actually landed, since
     both change where the words sit. */
  function paintTitleGradient() {
    if (!titleEl) return;
    const serif = titleEl.querySelector('.lw-serif');
    if (!serif) return;
    const lineW = serif.offsetWidth;
    if (!lineW) return;
    serif.querySelectorAll('.lw-w').forEach(el => {
      el.style.backgroundSize = lineW + 'px 100%';
      el.style.backgroundPosition = (-el.offsetLeft) + 'px 0';
    });
  }
  paintTitleGradient();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintTitleGradient);
  /* In the cuts the title tells the time as well: the nine runs out as the five
     fills up. They leave with the day, and what is left of the line for a moment
     is the part that was the point of it. */
  const [nine, five] = titleEl ? titleEl.querySelectorAll('.lw-num') : [], serif_ = titleEl && titleEl.querySelector('.lw-serif'), tail_ = titleEl && titleEl.querySelector('.lw-title-tail');
  function titleRound(p) {
    const v = p * TRAVEL, h = sorting ? clamp01((hrs - 9) / 8) : ss01((v - 38) / 60), go = ss01((v - 102) / 8), last = ss01((v - 106) / 8), hot = Math.exp(-Math.pow((v - 101) / 2.6, 2));
    titleEl.style.visibility = last >= 1 || reveal < .01 ? 'hidden' : '';
    titleEl.style.transform = `translate3d(${(-.36 * vw * Math.pow(1 - wall.open, 1.35)).toFixed(1)}px,0,0)`;
    if (standIn && standIn.isConnected) { standIn.style.transform = titleEl.style.transform; standIn.style.opacity = sorting ? 0 : (1 - ss01((v - 104) / 24)).toFixed(3); }
    nine.style.setProperty('--fill', (1 - h).toFixed(3)); five.style.setProperty('--fill', h.toFixed(3));
    five.style.setProperty('--hot', hot.toFixed(3));
    serif_.style.opacity = (1 - last).toFixed(3);
    if (face.round) {
      nine.style.opacity = five.style.opacity = (1 - go).toFixed(3); tail_.style.opacity = '';
      nine.style.transform = `translate3d(${(-.05 * vw * go).toFixed(1)}px,0,0)`; five.style.transform = `translate3d(${(.05 * vw * go).toFixed(1)}px,0,0)`;
      serif_.querySelectorAll('.lw-w').forEach(el => { const s = el.style; if (s.opacity || s.transform || s.filter) s.opacity = s.transform = s.filter = ''; });
    } else tail_.style.opacity = (1 - go).toFixed(3);
  }
  /* `.lw-name` is the sorting's other half: the house, set behind him. Same
     band, same drift, but it hangs from the window rather than the column. */
  const copyEls = [...sec.querySelectorAll('.lw-copy, .lw-name')].map(el => ({
    el, id: el.dataset.station, mid: el.classList.contains('lw-copy') && !el.classList.contains('lw-copy-sort'),
    t: STATIONS.find(s => s.id === el.dataset.station)?.t ?? 0
  }));

  /* The closing frame: the two bloom ellipses and the page's last line.

     None of them is IN the world — they are pinned to the window, not placed
     at a coordinate — so none of them drifts, and all of them have to be told
     when to exist. Left alone they are legible across the whole 1220vh
     traversal, a wash of light and a credit line floating over three stations
     that have nothing to do with either.

     Found by attribute rather than by class, so a thing can be added to this
     frame by marking it in the markup instead of by editing a selector list
     here. Fade only: they carry no position for the camera to move.

     No width guard. A phone runs the stage exactly as a desktop does, and
     under reduced motion this file returned at line 29 — so the static,
     fully-opaque version the stack needs is never written over. */
  const endFrame  = [...sec.querySelectorAll('[data-lw-endframe]')];
  const CONTACT_T = (STATIONS.find(s => s.id === 'contact') || {}).t || 0;

  /* --- THE CLOSING CARD'S REVEAL -----------------------------------------
     PLAYED, not scrubbed — and this is the one place in the section that
     breaks its own rule, deliberately.

     Everywhere else here, an entrance is a pure function of scroll position,
     which is what lets scrolling back take a thing apart again. That is right
     for the world: the blocks and the mascots are scenery the reader moves
     through. It is wrong for this card, and the old build showed why. The
     reveal was spread across 0.81 to 0.95 of the section, about 1028px, so
     reading the closing line meant grinding a screenful of scrollbar to
     assemble six pieces of text — and the last 100vh of the page is a HOLD,
     where the camera has stopped and there is nothing else left to look at.
     The reader arrives at the end of the page and then has to keep working.

     So this one plays itself, once, on its own clock. The gate is the camera:
     past END_PLAY_AT the reader is by definition past I meme (whose dwell ends
     at 0.746) and Contact is arriving. Whatever the scroll does after that —
     stop dead, coast, or fling to the bottom of the page in one flick — the
     card performs at the speed it was choreographed at.

     It still comes apart, just not continuously: back before END_RESET_AT the
     reader has returned to I meme, the card is long out of frame, and it
     resets so the arrival plays again next time. The gap between the two
     numbers is hysteresis — a card that re-triggered every time the scroll
     jittered across one threshold would be worse than one that never replayed.

     Transform, opacity and — on the text blocks — blur. The first two are
     compositor properties and cost no layout. Blur is a repaint and is spent
     where it earns its keep: it is what makes a line read as focusing into
     place rather than sliding, and the title card upstairs already sets that
     idiom. The rule and the credit line do not get it; a 1px rule cannot be
     out of focus in a way anyone notices.
     ---------------------------------------------------------------------- */
  const END_REVEAL = (() => {
    const col = sec.querySelector('.lw-copy-end');
    if (!col) return [];
    /* Four beats with real gaps between them, which is the note this answers:
       who is talking, what they want, how to reach them, and the marks. Inside
       a beat the offsets are small enough to read as one movement with a lean;
       between beats they are wide enough to read as a separate thought.

              selector        delay  rise  blur */
    const rows = [['.lw-sign',       0.00,   18,   8],
                  ['h2',             0.14,   36,  10],
                  ['.lw-end-lede',   0.36,   24,   6],
                  ['.lw-end-rule',   0.54,    0,   0],
                  ['.lw-end-mail',   0.68,   22,   0]];
    const out = rows.map(([sel, delay, rise, blur]) => {
      const el = col.querySelector(sel);
      return el && { el, delay, rise, blur };
    }).filter(Boolean);

    /* The marks arrive one at a time rather than as a block of four. They are
       the only repeated element on the card, and a stagger is the cheapest way
       to say "these are four things" instead of "this is a strip". */
    col.querySelectorAll('.lw-end-social li').forEach((el, i) => {
      out.push({ el, delay: 0.86 + i * 0.07, rise: 16, blur: 0 });
    });

    /* The credit line is not in the column — it is fixed to the window — but it
       is the last beat of the same movement, so it belongs to this list rather
       than to the bloom's fade, which arrives with the camera. */
    const made = sec.querySelector('.lw-made');
    if (made) out.push({ el: made, delay: 1.22, rise: 12, blur: 0 });
    return out;
  })();

  /* In vh. 1003 is just before the camera's arrival at Contact (1021) completes;
     955 is back at I meme's dwell, which is far enough away that the card is out
     of frame when it resets. */
  const END_PLAY_AT = past(1003), END_RESET_AT = past(955);

  /* A rule is better drawn than slid: a 1px line moving 16px upward is a line
     that twitches, where one growing from its left edge is a line being ruled.
     Kept out of the table above because it is the one element whose hidden
     state is not "lower and blurred". */
  const endRule = END_REVEAL.find(it => it.el.classList.contains('lw-end-rule'));
  if (endRule) endRule.el.style.transformOrigin = 'left center';

  let endPlayed = false, endRunning = [];

  function endStop() {
    for (const a of endRunning) { try { a.stop(); } catch (e) {} }
    endRunning = [];
  }

  /* The last line carries links now, and it is fixed to the window on every
     stop. They exist only while the line can be seen. */
  const endMade = sec.querySelector('.lw-made');
  function endLive(on) { if (endMade) endMade.toggleAttribute('data-on', on); }

  /* The finished card, with no animation. Also the whole implementation for
     reduced motion and for a page where the library did not load — neither of
     those may be left looking at an invisible closing card, which is the one
     failure mode here that would actually cost something. */
  function endShow() {
    endStop(); endLive(true);
    for (const it of END_REVEAL) {
      it.el.style.opacity = '1';
      it.el.style.transform = '';
      it.el.style.filter = '';
    }
    if (endRule) endRule.el.style.transform = '';
  }

  function endHide() {
    endStop(); endLive(false);
    for (const it of END_REVEAL) {
      it.el.style.opacity = '0';
      it.el.style.transform = it === endRule
        ? 'scaleX(0)'
        : `translate3d(0,${it.rise}px,0)`;
      it.el.style.filter = it.blur ? `blur(${it.blur}px)` : '';
    }
  }

  function endPlay() {
    const M = window.Motion;
    if (reduced || !M || !M.animate) { endShow(); return; }
    endStop(); endLive(true);
    for (const it of END_REVEAL) {
      const to = { opacity: [0, 1] };
      if (it === endRule) to.scaleX = [0, 1];
      else to.y = [it.rise, 0];
      if (it.blur) to.filter = [`blur(${it.blur}px)`, 'blur(0px)'];
      /* Spring on the movement, a plain ease on opacity and blur, and the two
         deliberately out of step: the text is legible and sharp BEFORE it has
         finished settling. A line that clears focus exactly as it stops moving
         reads as a slide; one that clears early reads as arriving.

         bounce: 0, which is the whole spring decision and is inherited from the
         hand-rolled spring this replaced. Six words of a title arriving with a
         bit of overshoot is a flourish; a headline, a lede, an address and four
         marks all overshooting together is a wobble. visualDuration says how
         long it should LOOK like it takes, which is the number worth setting by
         eye — stiffness and damping are the same statement in units nobody can
         picture. */
      /* `delay` is repeated inside every per-property override, and it has to
         be. A per-property transition REPLACES the whole transition for that
         property rather than merging into it, so the top-level delay reaches
         the spring and nothing else — which is not a subtle bug: with it
         missing, opacity ran with no delay on every element and the card faded
         up as one lump, the exact failure this rewrite was meant to fix. It
         looked plausible in code and was obvious the moment the values were
         read off the page. */
      const lead = { delay: it.delay, type: 'tween', ease: [0.22, 1, 0.36, 1] };
      endRunning.push(M.animate(it.el, to, {
        delay: it.delay,
        type: 'spring', visualDuration: 0.55, bounce: 0,
        opacity: Object.assign({ duration: 0.42 }, lead),
        filter:  Object.assign({ duration: 0.52 }, lead)
      }));
    }
  }

  /* Hidden from the start, so the card cannot be caught assembled by a reader
     who lands deep in the page — a reload restores the scroll position, and
     without this the reveal's first frame would be its last. */
  if (reduced) endShow(); else endHide();

  /* ==========================================================================
     8 · GEOMETRY
     ====================================================================== */
  let vw = innerWidth, vh = innerHeight;
  let worldScale = 1, spacing = 1, dropFg = false, thinAmbient = false;

  /* The design frames are authored at 1920x1080 and the blocks are drawn 1:1
     into them — the master's 715px natural width IS 715px on that canvas, 37%
     of the frame. So the world scales off 1920, not off 1. Held at 1.0 the
     same block ate 50% of a 1440 window, which is a different composition
     wearing the same numbers. */
  const REF_W = 1920;

  /* Where a station's block sits relative to the middle of the frame. Beside
     the copy on a desktop; BELOW it on a phone, which is the whole of the
     spec's "copy moves above the master block rather than beside it" — at
     390px the two were simply landing on top of one another.

     Read off the design frame rather than off the spec: the master block's
     front-bottom vertex sits at (1345, 925) on a 1920x1080 canvas whose centre
     is (960, 540). Both numbers are therefore in design units and get scaled
     with the rest of the world. The spec's +280/+40 predates the artwork. */
  let stOx = 385, stOy = 385;
  /* The sorting's own: page pixels to a metre at the stool, and where its foot is
     below the window's middle, in design units. */
  let sortPpm = 280, sortFoot = 280;
  /* Read in the render loop by the station-offset branch above. */
  let phone = false;

  /* Where the closing ledge sits, and it cannot be a constant.

     last_ledge is drawn bleeding off the right of the frame — its top face is
     a triangle because the artboard cut it — so a gap on its right is not a
     placement that is slightly off, it is the shape being wrong. A fixed
     offset holds up only while the world scales with the window, and it stops
     doing that at worldScale's 1.15 ceiling: past about 2300px the viewport
     keeps widening and the ledge does not. Measured, 2560 leaves 112px of
     background to the right of it and 3840 leaves 752px.

     So the offset is solved for rather than set. BLEED is how far past the
     right edge the ledge is asked to reach, and 618 is the frame's own number,
     kept as a floor so nothing moves at or below 1920 where the design was
     drawn. */
  const CONTACT_OX = 618, BLEED = 40;
  let bleedOx = CONTACT_OX;

  /* The phone is not the desktop world shrunk. It is the same world at 0.62
     with the fg tier gone — punctuation that covers the copy on a 390px screen
     is just an obstruction — and the stops pulled closer so the gaps stay
     under half a viewport. One breakpoint, agreed with outside.css. */
  function measure() {
    vw = innerWidth; vh = innerHeight;
    phone = vw <= 720;
    /* Floors and a ceiling so a narrow laptop does not get a toy world and a
       5K display does not get a wall. The phone runs the world hotter than the
       pure ratio would — at 390 that is 0.20, which is unreadable — but cooler
       than the desktop, which is what the spec's 0.62 was reaching for. */
    worldScale = phone ? clamp(vw / REF_W * 1.9, .30, .50)
                       : clamp(vw / REF_W,       .55, 1.15);
    spacing    = phone ? 900 / 1450 : 1;
    dropFg     = phone;
    thinAmbient = phone;
    /* The sorting: him in the middle, about six tenths of the window tall. */
    sortPpm = phone ? Math.min(vh * .30, vw * .56) : vh * .315;
    sortFoot = (phone ? .222 : .30) * vh / worldScale;
    stOx = phone ? 0   : 385;
    /* Phone stacks copy over block, so the block has to clear the TALLEST
       copy — I click runs three lines plus a pill, where I play is two lines
       and no pill. Set for the tall one; the short one just gets more air. */
    stOy = phone ? 480 : 385;
    bleedOx = Math.max(CONTACT_OX,
                       (vw / 2 + BLEED) / worldScale - BLOCKS.last_ledge.nw);
    if (CUT) placeDial();
    if (phone) measurePhone();
  }

  /* In the cuts the title is set round a clock, and the clock is the word in the
     middle of it: 9, the hours, 5. Where there is no room for a numeral on either
     side the line is written out, above it. */
  const face = { x: 0, y: 0, r: 0, round: false, none: false };
  /* No scene, no clock: then the line is written out, and stands by itself. */
  /* Until the scene can draw the clock there is a picture of it, taken from the scene,
     at nine, where and as big as it is going to be. The scene comes up over it and it
     is taken away. Whoever scrolled here never sees it: by then there is a scene. */
  const standIn = CUT === 'hat' ? stage.appendChild(Object.assign(document.createElement('div'), { className: 'lw-nine' })) : null;
  if (standIn) standIn.setAttribute('aria-hidden', 'true');
  const noClock = v => { if (!CUT || face.none === v) return; face.none = v; sec.toggleAttribute('data-lw-noclock', v); placeDial(); };
  function placeDial() {
    face.round = !phone && vw / vh >= 1.15 && !face.none;
    face.r = face.round ? Math.min(vh * .315, vw * .195) : Math.min(vw * .40, vh * .27);
    face.x = vw / 2; face.y = vh * (face.round ? .565 : .62);
    sec.toggleAttribute('data-lw-round', face.round);
    for (const k of ['x', 'y', 'r']) sec.style.setProperty('--dial-' + k, face[k].toFixed(1) + 'px');
  }

  /* On a phone the figure stands UNDER the copy, and "under" cannot be a
     constant: the copy hangs from 13% of the window and is as tall as its
     type, while the block hangs from the window's middle. A fixed 480 put the
     figure's head behind the polaroids on anything shorter than a desktop
     browser pretending to be a phone. So the offset is solved from the
     column's own foot.

     The unit numbers are the artwork's, read off the stage at 390 wide: the
     tallest figure's head is 712 units above a station's anchor, which is
     also the block's lowest vertex; on the closing ledge the figure's
     head is 276 above the anchor and its right edge 279 to the right of it. */
  const FIG_TOP = 712, END_TOP = 276, END_RIGHT = 279, END_K = 1.4;
  let endPox = -199, endPoy = 500;
  function foot(sel) {
    let f = 0;
    stage.querySelectorAll(sel).forEach(el => { f = Math.max(f, el.offsetTop + el.offsetHeight); });
    return f;
  }
  function measurePhone() {
    const cy = vh / 2;
    /* Head just under the copy, but never so low the block leaves the window:
       on a very short screen the figure overlaps the copy's foot rather than
       losing the ground it stands on. */
    const want = (foot('.lw-copy[data-station]:not(.lw-copy-end):not(.lw-copy-sort)') + 8 - cy) / worldScale + FIG_TOP;
    const most = (vh - 10 - cy) / worldScale;
    /* With room to spare the block takes some of it, so a tall phone does not
       leave the whole lower third empty under a figure pinned to the copy. */
    stOy = Math.max(480, most > want ? want + (most - want) * .4 : most);

    /* The closing figure rides the right edge, as it does on the desktop, but
       what it says goes BESIDE it rather than above: stacked, the pair filled
       the right-hand corner and left the other half of the screen empty. So
       the figure and its ledge are drawn END_K larger, its head goes straight
       under the links, and the bubble takes the space to its left. */
    endPox = (vw / 2 - 14) / worldScale - END_RIGHT * END_K;
    endPoy = (foot('.lw-copy-end') + 22 - cy) / worldScale + END_TOP * END_K;
  }
  measure();
  /* The column's height is not known when this first runs: its type is still
     loading and its images are lazy, and an <img> with no file yet is as tall
     as its alt text. So the column is watched, and the block follows it. */
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { if (phone) { measurePhone(); request(); } });
    stage.querySelectorAll('.lw-copy').forEach(el => ro.observe(el));
  }

  /* ==========================================================================
     9 · ENTRANCE
     --------------------------------------------------------------------------
     A pure function of camera distance, never of time and never of an
     observer. That is what lets scrolling UP play every entrance backwards:
     an IntersectionObserver plus a transition works perfectly until someone
     scrolls back, at which point elements are stuck visible or replay at the
     wrong moment.
     ====================================================================== */
  function entrance(node, camT) {
    const win = (node.win || 520) * spacing;
    const raw = 1 - clamp(((node.t * spacing - camT) - 160 * spacing) / win, 0, 1);
    const k   = clamp((raw - node.delay) / (1 - node.delay), 0, 1);
    return 1 - Math.pow(1 - k, 3);          // easeOutCubic
  }

  /* Faces slide in from the direction they face, so the block folds together
     rather than appearing. Ambient blocks deliberately do not get this: if
     everything assembles, nothing reads as special. */
  /* Section 11: after the last station the field thins to nothing across
     roughly 900 world units, so the world DISSOLVES rather than stopping.
     Entrance cannot do this on its own — it counts up as the camera arrives
     and never counts back down once the camera is past — so the exit needs its
     own factor. Still a pure function of camera position, so it reverses on
     the way back up like everything else. The one block the spec leaves
     standing at the end is exempt. */
  const DISSOLVE_FROM = 4850, DISSOLVE_TO = 5750;

  /* Entrance counts up as the camera arrives and never counts back down, so a
     block placed for one station was still sitting there two stations later —
     one of station one's slabs was covering 39% of station two's copy, which
     is exactly what spec §6 forbids and is not fixable by nudging its
     coordinates, because the offence only exists at the far station.

     So the band is symmetric: a block fades out once it is well behind the
     camera, over the same kind of window it faded in on. Still a pure function
     of camera distance, so it reverses on the way back up like everything
     else, and it keeps the ambient field from silting up in front of the
     copy. Gone by 1200 behind — well before the next stop, which is 1450 on. */
  const TRAIL_KEEP = 700, TRAIL_FADE = 500;

  const FACE_DELAY = { top: 0, left: .05, right: .10 };
  const FACE_FROM  = { top: [0, -40], left: [-26, 0], right: [26, 0] };

  /* ==========================================================================
     10 · RENDER
     ====================================================================== */
  let rafId = 0, running = false, reveal = 0, ledgeSeen = false;

  /* The float is the only thing here that moves without the scroll moving, so
     it is the only reason the loop cannot park. It runs while the section is
     on screen and stops the moment it is not — an idle page still costs
     nothing. `data-lw-still` freezes it, which is what lets the reversibility
     check compare transforms at a scroll position rather than at an instant. */
  let onScreen = false;
  /* A query param, not an attribute: outside.js is deferred, so it reads this
     before DOMContentLoaded and anything setting an attribute on that event
     would be too late to be seen. ?still=1 also gives a way to look at a
     composition without it drifting under you. */
  const still = new URLSearchParams(location.search).get('still') === '1';

  /* One write, for the whole stage. Ground, glow, world and copy come up
     together — a world whose blocks are already solid over a film that is
     still playing does not read as rising out of it.

     Cleared entirely at full strength rather than set to 1: opacity below 1 on
     a sticky element this size forces an offscreen composite every frame, and
     the traversal proper spends all of its time at 1. */
  /* In the cuts it does not fade up at all. The last thing in the film is the wall
     behind the desk swinging out of the way, and there was never anything behind
     it; now there is. So the stage is cut to the side the wall has left, along the
     wall's own edge. Where that edge is, in the film's pixels, at the top and the
     foot of the picture, by film frame: read off the frames themselves. */
  const EDGE = [[84, -150, -140], [86, 20, 25], [87, 44, 69], [88, 160, 183], [89, 280, 301], [90, 402, 420], [91, 530, 545], [92, 662, 675], [93, 798, 808],
    [94, 924, 931], [95, 1041, 1044], [96, 1150, 1151], [97, 1250, 1250], [98, 1345, 1341], [99, 1435, 1429], [100, 1518, 1509], [101, 1596, 1586],
    [102, 1667, 1657], [103, 1734, 1721], [104, 1794, 1780], [105, 1850, 1834], [106, 1900, 1883], [107, 1946, 1928], [108, 1988, 1969], [109, 2022, 2003], [110, 2050, 2030]];
  const film = document.getElementById('v-exit'), wall = { on: false, ok: false, jump: false, open: 1, frame: -1, asked: 1, since: 0 };
  /* The film is painted once more, on the stage, from the wall's edge on: a stage cut
     to fit a film underneath it is a frame behind it, which on a wall going past
     this fast is a hand's breadth. This way what is drawn and where it ends are one
     picture.

     It also has thirty frames to the second and a hundred and eleven in all, and
     between two of them the wall goes a hand's breadth. From one to the next the
     picture very nearly just slides, opening a little to the right (PULL, measured
     by following points from frame to frame; what is left over is a pixel or two),
     so where the scroll is between two frames, so is the wall. */
  const PULL = f => { const k = clamp((f - 87) / 5, 0, 1); return [-.007 + .053 * k, .024 * k]; };
  const screen_ = CUT && film ? document.createElement('canvas') : null, pen = screen_ && screen_.getContext('2d'), plate = screen_ && document.createElement('canvas'), ink = plate && plate.getContext('2d');
  if (pen) {
    screen_.className = 'lw-wall'; screen_.width = plate.width = 1920; screen_.height = plate.height = 1080; screen_.hidden = true; screen_.setAttribute('aria-hidden', 'true'); stage.append(screen_);
    /* The frame that is on the screen, and not the one that has been asked for: a
       seek takes as long as it takes. */
    if (film.requestVideoFrameCallback) (function seen(_, m) { if (m) got(m.mediaTime); film.requestVideoFrameCallback(seen); })();
    else film.addEventListener('seeked', () => got(film.currentTime));
  }
  function got(time) {
    wall.frame = Math.floor(time * 30 + .05); wall.since = performance.now();
    if (wall.frame > 80) ink.drawImage(film, 0, 0, 1920, 1080);
    if (wall.on) { setWall(); request(); }
  }
  function setWall() {
    const ask = wall.asked * 111, far = Math.abs(wall.frame - ask) > 14;
    if (!far) wall.jump = false;
    /* A link in the nav goes past the film altogether, and a film can fail to come.
       Then it goes by the scroll and not by the picture: out of the way below, and
       above, where the wall has not begun to move, shut. */
    const late = wall.jump || ((far || wall.asked >= .999) && performance.now() - wall.since > 900), gone = late && ask >= EDGE[0][0];
    const f = gone ? 111 : late ? EDGE[0][0] : Math.min(110, clamp(ask, wall.frame, wall.frame + 1.15)), key = f + '|' + wall.frame + '|' + vw + '|' + vh;
    if (key === wall.key) return; wall.key = key;
    const edge = f => { let i = 1; while (i < EDGE.length - 1 && EDGE[i][0] < f) i++; const [a, b] = [EDGE[i - 1], EDGE[i]], u = clamp((f - a[0]) / (b[0] - a[0]), 0, 1); return [lerp_(a[1], b[1], u), lerp_(a[2], b[2], u)]; };
    const k = Math.max(vw / 1920, vh / 1080), [top, foot] = edge(f);
    /* Out of the window is out of the film's own frame, or cut off it by the window. */
    const l = 960 - vw / 2 / k, x = (top + foot) / 2, shut = Math.max(top, foot) <= l, clear = gone || Math.min(top, foot) >= 1920 - l;
    wall.open = gone ? 1 : clamp01((x - l) / (2040 - l));
    if (screen_.hidden !== (shut || clear)) screen_.hidden = shut || clear;
    if (!screen_.hidden) {
      pen.clearRect(0, 0, 1920, 1080);
      /* It is in front of what is behind it, and lies on it a little. */
      const g = pen.createLinearGradient(x - 420, 0, x, 0); [[0, 0], [.45, .12], [.8, .42], [1, .82]].forEach(([o, v]) => g.addColorStop(o, `rgba(0,0,0,${v})`));
      pen.fillStyle = g; pen.fillRect(x - 420, 0, 424, 1080);
      pen.save(); pen.beginPath(); pen.moveTo(top, 0); pen.lineTo(1920, 0); pen.lineTo(1920, 1080); pen.lineTo(foot, 1080); pen.clip();
      const u = f - wall.frame, [t0, b0] = edge(wall.frame), x0 = (t0 + b0) / 2, dx = (x - x0) * .94, [wide, tall] = PULL(wall.frame);
      pen.drawImage(plate, 0, 0);
      if (u > .01) { pen.setTransform(1 + u * wide, u * .012, 0, 1 + u * tall, dx - x0 * u * wide, -u * (.012 * x0 + tall * 540)); pen.drawImage(plate, 0, 0); }
      pen.restore();
    }
    const r = shut ? 0 : 1; if (r !== reveal) setReveal(r);
  }
  const lerp_ = (a, b, k) => a + (b - a) * k;

  function setReveal(r) {
    reveal = r;
    stage.style.opacity = r >= .999 ? '' : r.toFixed(3);

    /* A pinned stage still covering the window at opacity 0 would swallow
       pointer events above the section, so it is taken out of the page
       entirely until it has something to show. */
    stage.style.visibility = r <= .001 ? 'hidden' : '';
    /* Published as well as applied. The number is the section's state — worth
       being able to read off the element in devtools and to hang a CSS rule on
       later — and keeping one function as the only writer is what stops the
       two from ever disagreeing. */
    sec.style.setProperty('--lw-reveal', r.toFixed(3));
  }
  /* Written once here, because everything that calls this only calls it when the
     number has changed, and the number starts at 0. Nobody had ever written that 0:
     when the film's first picture or this file came at the wrong moment, the head's
     gate opened on a stage still showing, over the whole of the hero. */
  setReveal(0);

  /* ==========================================================================
     9b · THE SORTING
     --------------------------------------------------------------------------
     The room, the man in it, the hat, the thread that runs to it from the clock
     and everything with feathers are three.js, and three.js plus two models is
     most of a megabyte. So it is a module of its own, fetched when the section
     comes near and never before, and this file only tells it where things are.

     If it fails for good, `sorting` stays null, a still picture takes its place
     (see `lw:still`), and the copy already says the answer.
     ====================================================================== */
  let shown = {}, hrs = 9;
  const sortAt = { x: 0, y: 0 };
  /* The sorting's dwell, the leg after it, and when the clock strikes five. */
  const SORT_T = 0, SORT_P = [CUT ? at(100) : at(161), past(441)], WING_P = [past(441), past(615)], CLOCK_P = at(95), OUT_P = past(1012);
  const wingAt = p => clamp01((p - WING_P[0]) / (WING_P[1] - WING_P[0]));
  /* h and r: how tall each figure stands and how wide the thread goes round it,
     in design pixels. dx: where its middle is, against the block's ridge. */
  const THREAD_STOPS = [
    { id: 'play',  t: 1450, p: [past(615), past(689)], dx: 10,  h: 350, r: 236 },
    { id: 'click', t: 2900, p: [past(751), past(825)], dx: -40, h: 400, r: 190 },
    { id: 'meme',  t: 4350, p: [past(887), past(959)], dx: 10,  h: 400, r: 226 }
  ];
  const figs = {};
  THREAD_STOPS.forEach(st => { st.src = IMG + STATIONS.find(q => q.id === st.id).mascot; figs[st.id] = { id: st.id, on: false }; });
  const figList = Object.values(figs);

  function driveSorting(now, p, camT) {
    const m = BLOCKS.master, away = Math.pow(1 - wall.open, 1.35);
    /* The middle of the clock's face, which rides the title card's block. */
    const c = titleBlock, cox = phone && c.pox != null ? c.pox : c.ox, coy = phone && c.poy != null ? c.poy : c.oy;
    const o = sorting.frame({
      now, p, travel: TRAVEL, seen: reveal > .001, still, phone, ws: worldScale, spacing, AX: ISO.AX, AY: ISO.AY,
      q: clamp01((p - SORT_P[0]) / (SORT_P[1] - SORT_P[0])), w: wingAt(p),
      near: (camT - SORT_T * spacing) / (1450 * spacing),
      ax: sortAt.x, ay: sortAt.y, foot: vh / 2 + sortFoot * worldScale, ppm: sortPpm,
      sortT: SORT_T, sortP: SORT_P, clockP: CLOCK_P, endP: OUT_P,
      clock: { x: (c.t - SORT_T) * spacing * ISO.AX + cox + 31, y: (c.t - SORT_T) * spacing * ISO.AY + coy - 236 - sortFoot },
      /* From the foot of his stool to where the other stops' figures stand. */
      off: { x: stOx + (m.ridge.x - m.origin.x) * m.nw, y: stOy + (m.ridge.y - m.origin.y) * m.nh - sortFoot },
      /* And to the middle of the window as it is behind the wings, where the bird
         comes out of the dark. */
      mid: { x: (1450 * (1 - GLIDE) - SORT_T) * spacing * ISO.AX, y: (1450 * (1 - GLIDE) - SORT_T) * spacing * ISO.AY - sortFoot },
      figures: figList,
      /* As the wall goes, so does the clock: slower, because it is further away, and
         turning to face us as it gets to the middle. */
      dial: face, pan: { x: -.36 * vw * away, yaw: .42 * away, day: 1 - .55 * away }
    });
    shown = o.reveal; hrs = o.hrs;
    /* The wings close over the words too. */
    if (o.front !== driveSorting.front) { driveSorting.front = o.front; sec.toggleAttribute('data-lw-front', o.front); }
  }

  /* Everything the scene is made of. Left to themselves these arrive in a queue,
     each naming the next only once it has been read, and one dropped request
     anywhere along it leaves the still up for good: which looks exactly like the
     scene, except that it never moves. So they are all asked for at once, and
     asked again if they do not come. import() and the model loader then find them
     in the browser's cache. */
  const SORT_MODELS = { wizard: 'public/models/wizard.glb', hat: 'public/models/hat.glb' };
  const SORT_FILES = ['assets/vendor/three-sorting.js', 'assets/js/sorting.js', 'assets/js/sorting-kit.js',
    'assets/js/sorting-room.js', 'assets/js/sorting-wings.js',
    ...(CUT ? ['assets/js/sorting-clock.js'] : []), ...(CUT === 'hat' ? ['assets/js/sorting-hall.js', 'assets/js/sorting-mind.js'] : [])];
  async function fetchFile(url) {
    for (let i = 1; ; i++) {
      /* Four seconds to start answering, then eight, and so on: a request that is
         stuck is usually quicker asked again. How long it takes to arrive once it
         has started is the line's business. */
      const quit = new AbortController(), t = setTimeout(() => quit.abort(), 4000 * i);
      try {
        const r = await fetch(url, { signal: quit.signal, priority: 'high' });
        clearTimeout(t);
        if (!r.ok) throw new Error(r.status + ' ' + url);
        return await r.arrayBuffer();
      } catch (e) {
        clearTimeout(t);
        if (i >= 6) throw e;
        await new Promise(k => setTimeout(k, 400 * i * i));
      }
    }
  }
  const lite = () => navigator.connection && navigator.connection.saveData;
  let sortModule = null;
  /* A browser may remember that an import failed, so the second go is by another name. */
  const sortModels = {};
  const fetchSorting = () => {
    if (sortModule) return sortModule;
    for (const id in SORT_MODELS) (sortModels[id] = fetchFile(SORT_MODELS[id])).catch(() => {});      // mount() waits for them, and hears it
    return (sortModule = Promise.all(SORT_FILES.map(fetchFile)).then(() => import('./sorting.js').catch(() => import('./sorting.js?again'))));
  };

  /* Putting it together is a second's work on a slow machine, and is done in the gaps:
     a few milliseconds, and then whoever is scrolling has the page back. While the
     section is still a way off those are the gaps the browser says are free. Once
     somebody is nearly at it, all of them. */
  let hurry = false, since = 0;
  const pipe = new MessageChannel(), turns = []; pipe.port1.onmessage = () => turns.shift()();
  function breath() {
    if (performance.now() - since < (hurry ? 10 : 5)) return;
    return new Promise(k => {
      const go = () => { since = performance.now(); k(); };
      if (hurry || !window.requestIdleCallback) { turns.push(go); pipe.port2.postMessage(0); } else requestIdleCallback(go, { timeout: 250 });
    });
  }

  /* The still is how the scene ends. While there is a scene on its way, showing
     it would give that away and then take it back, so for eight seconds from when
     somebody is close enough to see, the room is only dark. */
  const noScene = () => sec.dispatchEvent(new CustomEvent('lw:still'));
  let waits = 0;
  const giveUp = () => {
    if (sec.dataset.lwSort !== 'wait') return;
    /* Somebody looking at the picture of the clock is looking at a clock. */
    if (standIn && render.p * TRAVEL < 104 && ++waits < 5) { setTimeout(giveUp, 3000); return; }
    delete sec.dataset.lwSort; noClock(true); noScene();
  };
  function loadSorting() {
    if (loadSorting.on) return; loadSorting.on = true;
    if (lite()) { noScene(); return; }
    sec.dataset.lwSort = 'wait';
    fetchSorting()
      .then(m => { SWAP = m.SWAP; return m.mount({ sec, stage, base: 'public/', stations: THREAD_STOPS, light: phone, wake: request, cut: CUT, files: sortModels, breath }); })
      .then(s => { sorting = s; sec.dataset.lwSort = 'live'; noClock(false); request(); if (standIn) setTimeout(() => standIn.remove(), 1200); })
      .catch(e => { giveUp(); console.warn('[outside-work] the sorting did not load, showing the still:', e && e.message); });
  }

  function request() {
    if (!running) { running = true; rafId = requestAnimationFrame(render); }
  }

  function render() {
    running = false;
    const now = performance.now();

    /* Layout is read exactly once, here. Nothing in the loop below touches it. */
    const rect   = sec.getBoundingClientRect();
    const travel = rect.height - vh;
    const at_ = travel <= 0 ? (rect.top <= 0 ? 1 : 0) : clamp01(-rect.top / travel);
    /* A mouse wheel is a staircase, and through the sorting and out of it the
       whole window moves with it. So there the world follows the scrollbar rather
       than being it, about a tenth of a second behind. A jump is a jump: a link in
       the nav, or the End key, does not get played back. Both ends of it are in a
       dwell, where letting go cannot be seen. */
    const gone = (now - (render.last || now)) / 1000, dt = Math.min(.05, gone); render.last = now;
    const held = sorting && !still && render.p !== undefined && Math.abs(at_ - render.p) < at(PACE ? REACH + 60 : 130) &&
                 at_ > at(CUT ? 8 : 80) && (at_ < past(650) || render.late);
    let p = held ? at_ + (render.p - at_) * Math.exp(-(PACE ? Math.min(.25, gone) : dt) / (wingAt(at_) > 0 && wingAt(at_) < 1 ? .15 : .09)) : at_;
    if (held && PACE && p > render.p) {
      const rate = paceAt(render.p * TRAVEL);
      /* So many vh a second, however few frames that second had. */
      if (rate) p = Math.max(Math.min(p, render.p + at(rate) * Math.min(.25, gone)), at_ - reach(at_ * TRAVEL));
    }
    /* Until there is a scene there is only the picture of the clock, at nine. So it
       stays nine, and the day starts when there is something to show it with. */
    if (standIn && !sorting && sec.dataset.lwSort === 'wait' && at_ < at(36 + REACH)) p = Math.min(p, at(36));
    render.p = p; render.late = held && at_ - p > at(.3);

    /* The reveal normally arrives from the landing engine, which is the only
       thing that knows where the film is. If it never calls — the engine is
       absent, or its loop is not running — the ground, the glow and the title
       would all stay keyed to 0 and the section would simply never appear. So
       when nothing has handed us a position, derive one from the section's own
       rect: it rises as it enters instead of staying dark. A fallback, not a
       second source of truth — the first real call takes over for good. */
    if (wall.on && wall.open < 1) setWall();
    if (!ledgeSeen) {
      const r = clamp01((vh - rect.top) / (vh * .6));
      if (r !== reveal) setReveal(r);
    }

    /* Every distance below lives in the SAME space as the node positions,
       which are t * spacing. camAt returns raw key-frame t, so it has to be
       scaled too — without this the camera on a phone stops 550 units short of
       the stations it is aiming at, and two of them dwell on screen at once,
       copy and mascots overlapping. Every threshold in this function scales
       with it for the same reason. On desktop spacing is 1 and none of it
       does anything. */
    const camT = camAt(p) * spacing;
    const cx = vw * .5, cy = vh * .5;
    const dissolve = 1 - clamp01((camT - DISSOLVE_FROM * spacing) /
                                 ((DISSOLVE_TO - DISSOLVE_FROM) * spacing));

    /* The sorting is indoors: what is out here goes down as that comes up, and
       is not there again until the wings are shut. */
    const afterFive = CUT ? ss01((p - at(102)) / at(19)) : 1;
    const outdoors = !sorting ? 1 : wingAt(p) >= SWAP ? 1 : 1 - clamp01((camT + 560 * spacing) / (300 * spacing));

    /* In the cuts nothing out here has been seen until the smoke opens, so it does
       not just turn out to be there: it comes up through it, nearest the bird first,
       and lands with a bit of a bounce. Which is the first thing that is a game. */
    const wing = sorting ? wingAt(p) : 0, lands = CUT && wing >= SWAP && wing < 1;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const tier = TIER[n.tier];

      if (dropFg && n.tier === 'fg') { n.el.dataset.culled = '1'; continue; }
      /* Half the ambient field on a phone: the same density on a third of the
         width is not the same picture, it is a wall. */
      if (thinAmbient && n.ai !== undefined && (n.ai % 2)) { n.el.dataset.culled = '1'; continue; }

      /* Station nodes share ONE offset, so the master blocks land in exactly
         the same place at every stop and the camera's dwell frames are
         interchangeable. stOx/stOy is that offset, and it is why the ox/oy
         the STATIONS loop passes for the three interests is ignored. The
         sorting stands in the middle of the frame, on its own floor.

         Contact is the exception and has to be: its plinth is last_ledge,
         a wide slab anchored by its left vertex rather than a master block
         anchored near its middle, and it sits off the right of the frame
         rather than in the centre of it. So a station that brought its own
         offset keeps it — and brings a phone one too, because stOx/stOy is
         also where the phone layout moves the block out from under the
         copy, and a station opting out of one is opting out of both. */
      let nox, noy;
      const hero = n.station === 'sort';
      if (hero)                { nox = 0;      noy = sortFoot; }
      else if (!n.station)          { nox = phone && n.pox != null ? n.pox : n.ox;
                                 noy = phone && n.poy != null ? n.poy : n.oy; }
      else if (n.sox == null)  { nox = stOx;   noy = stOy;  }
      else if (phone)          { nox = endPox; noy = endPoy; }
      /* `bleed` says this node's plinth must stay welded to the right edge, so
         it takes the solved offset rather than the frame's literal one. The
         figure and its shadow carry the same flag, because they are three
         nodes drawing one object and two of them moving is worse than none. */
      else                     { nox = n.bleed ? bleedOx : n.sox; noy = n.soy; }

      const d = (n.t * spacing - camT) * tier.parallax;
      let x = cx + d * ISO.AX * worldScale + nox * worldScale;
      let y = cy + d * ISO.AY * worldScale + noy * worldScale;

      if (sorting && n.kind === 'mascot') {
        if (figs[n.station]) figs[n.station].on = false;      // until drawn, below
        if (hero) {
          /* Where his stool stands. Before the cull, because the thread hangs
             off this point and is on screen when he is not. And at the block's
             own rate, not the mascots' 1.06: the thread is laid in the block's
             space, and six percent of that is most of a screen. */
          const d1 = n.t * spacing - camT;
          sortAt.x = cx + d1 * ISO.AX * worldScale;
          sortAt.y = cy + (d1 * ISO.AY + sortFoot) * worldScale;
        }
      }

      /* Paint is the real cost once there are a hundred inline SVGs, so
         anything well outside the frame stops painting altogether. */
      if (x < -1400 || x > vw + 1400 || y < -1400 || y > vh + 1400) {
        if (!n.culled) { n.culled = true; n.el.dataset.culled = '1'; }
        continue;
      }
      if (n.culled) { n.culled = false; delete n.el.dataset.culled; }

      const behind = camT - n.t * spacing;
      /* `keep`: the title card's own block, which has to be gone by the time
         the next frame's subject is standing in the middle of the window. */
      const trail = n.last ? 1 : 1 - clamp01((behind - (n.keep ?? TRAIL_KEEP) * spacing) / (TRAIL_FADE * spacing));
      let e = entrance(n, camT) * trail * (n.last ? 1 : dissolve) * (hero ? afterFive : outdoors);
      /* Indoors that is nought for nearly all of them, frame after frame. */
      if (e < .0005 && n.kind !== 'mascot') { if (!n.gone) { n.gone = true; n.el.style.opacity = 0; } continue; }
      n.gone = false;
      if (lands && n.kind !== 'mascot') {
        const k = clamp01((wing - .575 - .30 * Math.min(1, Math.hypot(x - cx, y - cy) / vw)) / .17);
        e *= clamp01(k * 2.6); y += (1 - SPRING(k)) * 190 * worldScale;
      }
      const endK = phone && n.last ? END_K : 1;
      let sc = tier.scale * worldScale * (n.k || 1) * endK;

      const b = BLOCKS[n.variant];

      if (n.kind === 'mascot' || n.kind === 'shadow') {
        /* Both hang off the master block's ridge, not its centre — feet on the
           front ridge line is the difference between standing on the block and
           floating over it. The mascot's own anchor is its soles. */
        const m = hero ? BLOCKS.master : n.master;
        const bw = m.nw * TIER.stage.scale * worldScale * endK;
        const bh = m.nh * TIER.stage.scale * worldScale * endK;
        if (!m.ridge) continue;                    // nothing to stand on
        const dM = (n.t * spacing - camT) *
                   (n.kind === 'mascot' ? MASCOT_PARALLAX : TIER.stage.parallax);
        /* Same phase as the block, so the same offset: the figure rides its
           plinth rather than hovering independently over it. */
        const fl = floatOf(n, now);
        x = cx + dM * ISO.AX * worldScale + nox * worldScale
              + (hero ? 0 : (m.ridge.x - m.origin.x) * bw + fl.x);
        y = cy + dM * ISO.AY * worldScale + noy * worldScale
              + (hero ? 0 : (m.ridge.y - m.origin.y) * bh + fl.y);

        if (n.kind === 'shadow') {
          /* A rhombus matching the ground plane, built from a square: rotate
             45deg and the diagonals become the axes, then squash the vertical
             one to the projection's ratio. Side = W/sqrt(2) so the horizontal
             diagonal comes out at W. */
          const w = bw * .34, side = w / Math.SQRT2;
          if (n.lastW !== side) {
            n.shadow.style.width  = side + 'px';
            n.shadow.style.height = side + 'px';
            n.shadow.style.transform = `rotate(45deg) scaleY(${ISO_RATIO.toFixed(4)})`;
            n.lastW = side;
          }
          n.el.style.transform =
            `translate3d(${(x - side / 2).toFixed(1)}px,${(y - side / 2).toFixed(1)}px,0)`;
          n.el.style.opacity = (e * .30).toFixed(3);
          continue;
        }

        /* Anchored on the measured footprint, so a named point of the artwork
           lands on a named point of the world — which is the whole purpose of
           the ridge maths above. Scaled on the ink's height, not the canvas's,
           so the padding around each figure cannot change how big it looks. */
        const M = MASCOTS[n.file];
        const k  = M ? (M.m ? sortPpm * M.m : bh * M.h3) / M.contentH : (bh * MASCOT_H) / 600;
        const mw = (M ? M.w : 240) * k;
        const mh = (M ? M.h : 320) * k;
        if (n.lastW !== mw) { n.el.style.width = mw + 'px'; n.lastW = mw; }
        n.el.style.transform =
          `translate3d(${(x - (M ? M.ax : .5) * mw).toFixed(1)}px,` +
          `${(y - (M ? M.ay : .96) * mh).toFixed(1)}px,0)` +
          ` translateY(${((1 - e) * 18).toFixed(1)}px)`;
        n.el.style.opacity = e.toFixed(3);
        const f = sorting && figs[n.station];
        if (f) {
          f.x = x - (M ? M.ax : .5) * mw; f.y = y - (M ? M.ay : .96) * mh; f.w = mw; f.h = mh; f.on = e > .5;
          /* Drawn in from the feet as the Patronus climbs round it. The numbers
             are the ones GHOST_FRAG in sorting.js draws the edge of light at. */
          const rv = shown[n.station] ?? 1;
          if (n.lastRv !== rv) {
            n.lastRv = rv;
            const at = (-.06 + 1.16 * rv) * 100;
            n.el.style.maskImage = n.el.style.webkitMaskImage = rv >= 1 ? '' : `linear-gradient(to top,#000 ${(at - 3).toFixed(1)}%,transparent ${(at + 5).toFixed(1)}%)`;
          }
        }
        continue;
      }

      /* Blocks. Position by the origin anchor — the nearest, lowest corner —
         so a taller block grows upward out of the same point on the ground. */
      const w = (b ? b.nw : 0) * sc;
      const h = (b ? b.nh : 0) * sc;
      const px = x - (b ? b.origin.x : .5) * w;
      const py = y - (b ? b.origin.y : 1) * h;

      /* The drift. Two unequal periods so a node never returns to the same
         place on a beat, and a phase from its own index so the field does not
         pulse together. The block a mascot stands on does not move: a figure
         bobbing on its own plinth reads as a mistake, not as weightlessness. */
      const fl = floatOf(n, now);
      const fx = fl.x, fy = fl.y;

      /* Width is not a compositor property — writing it invalidates layout for
         the node. That was survivable while the loop only ran on scroll; with
         the drift running it every frame it put layout on the critical path
         (measured: 65 layouts in 3s, about one per frame). It only ever
         changes on resize, so it is written only when it actually changes. */
      if (n.lastW !== w) { n.el.style.width = w + 'px'; n.lastW = w; }
      n.el.style.transform =
        `translate3d(${(px + fx).toFixed(1)}px,${(py + fy).toFixed(1)}px,0)` +
        (n.assembles ? '' : ` translateY(${((1 - e) * 26).toFixed(1)}px)`);
      n.el.style.opacity = e.toFixed(3);

      if (n.assembles) {
        for (const k in FACE_DELAY) {
          const f = n.faces[k];
          if (!f) continue;
          const kk = clamp((e - FACE_DELAY[k]) / (1 - FACE_DELAY[k]), 0, 1);
          const ee = 1 - Math.pow(1 - kk, 3);
          const [fx, fy] = FACE_FROM[k];
          f.setAttribute('transform',
            `translate(${(fx * (1 - ee)).toFixed(2)} ${(fy * (1 - ee)).toFixed(2)})`);
          f.style.opacity = ee.toFixed(3);
        }
      }
    }

    if (sorting) driveSorting(now, p, camT);

    /* The clock's hours: 9 to 5 across the title card's arrival and dwell,
       held at 5 once the camera starts to leave. Quarter-minute steps so it
       only touches the DOM when something visible changes. */
    if (dial) {
      const kk = clamp01((p - at(24)) / at(71));
      const ee = kk < .5 ? 2 * kk * kk : 1 - Math.pow(-2 * kk + 2, 2) / 2;
      const hrs = 9 + 8 * ee;
      const q = Math.round(hrs * 240);
      if (q !== dial.last) {
        dial.last = q;
        const hAng = ((hrs % 12) / 12) * 360, mAng = (hrs % 1) * 360;
        dial.h.forEach(g => g.setAttribute('transform', `rotate(${hAng.toFixed(2)} 100 100)`));
        dial.m.forEach(g => g.setAttribute('transform', `rotate(${mAng.toFixed(2)} 100 100)`));
        /* The hours worked, as a flat wedge from 9 round to the hour hand. */
        const a0 = 270, a1 = 270 + (hrs - 9) * 30, r = 76;
        const pt = d => `${(100 + r * Math.sin(d * Math.PI / 180)).toFixed(2)} ${(100 - r * Math.cos(d * Math.PI / 180)).toFixed(2)}`;
        dial.wedge.setAttribute('d', a1 - a0 < .5 ? '' :
          `M100 100 L${pt(a0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(a1)} Z`);
        dial.el.toggleAttribute('data-out', hrs >= 16.995);
        /* Read by the holiday layer, which snows the hours under. */
        const SX = window.SX = window.SX || {};
        SX.hour = hrs;
        if (SX.onHour) SX.onHour(hrs);
      }
    }

    /* Half way between two stops both are at a fifth, one over the other, and on a
       phone that is the same few lines of the screen. In the hat's the one has gone
       before the other comes. */
    const FADE = (CUT === 'hat' ? 330 : 420) * spacing;
    /* Copy drifts at its reduced rate and fades on a proximity band, so it is
       legible for the whole dwell and gone well before the next stop. */
    for (const c of copyEls) {
      const d = (c.t * spacing - camT);
      const dist = Math.abs(d);
      let op = 1 - clamp((dist - 380 * spacing) / FADE, 0, 1);
      /* The camera does not move while the wings close, so distance says nothing
         here. These two go before they do, and come once it has cleared. */
      if (c.id === 'sort') op *= afterFive;
      if (wing > 0 && wing < 1 && c.id === 'sort') op = 1 - ss01(wing / .09);
      if (wing > 0 && wing < 1 && c.id === 'play') op = ss01((wing - .74) / .22);
      c.el.style.opacity = op.toFixed(3);
      c.el.style.visibility = op < .005 ? 'hidden' : '';
      const dd = d * COPY_PARALLAX;
      c.el.style.transform =
        `translate3d(${(dd * ISO.AX * worldScale).toFixed(1)}px,${(dd * ISO.AY * worldScale).toFixed(1)}px,0)` +
        (vw <= 720 && c.mid ? ' translateX(-50%)' : '');
    }

    /* Same band as the copy above, and deliberately the same numbers rather
       than a second set that would have to be kept in step with them. One
       distance for all of them: they arrive together because they are one
       frame, not three elements that happen to agree. */
    if (endFrame.length) {
      const md = Math.abs(CONTACT_T * spacing - camT);
      const ef = 1 - clamp((md - 380 * spacing) / FADE, 0, 1);
      const eo = ef.toFixed(3);
      for (const el of endFrame) el.style.opacity = eo;

      /* The glow moves for the closing frame, and it is the same ellipse
         rather than a second one. Measured off the frames, .lw-glow is centred
         (326, 259) of 1920x1080 everywhere on the traversal and (764, 95) on
         Contact — up and toward the middle, which is what leaves the headline
         in the dark instead of in the middle of the wash.

         Adding a white bloom for the closing frame instead of moving this one
         is exactly the bug that was here: two copies of one ellipse over one
         headline. There is only ever one white ellipse in this section.

         Driven off the same factor as the fade above, so the light arrives
         with the card. It is a 3000px wash — the travel is not readable as
         motion, only as a different composition once you are there. */
      /* And for the sorting it goes behind him, and down: what lights that
         frame is drawn in sorting.js, and this is only the room it is in. */
      const sf = afterFive * (wing >= SWAP ? 0 : 1 - clamp((Math.abs(camT) - 380 * spacing) / (420 * spacing), 0, 1));
      sec.style.setProperty('--lw-glow-x', (17 + (39.79 - 17) * ef + (50 - 17) * sf).toFixed(2) + '%');
      /* 8.84%, off the current frame: the ellipse's box is (263, -148) 1002x487,
         so its centre is (764, 95.5) of 1920x1080 and 148px of the shape is
         cropped above the frame's top edge. It used to read 25.00% because the
         box used to be at y 27 — the design moved it up and the lerp had not
         followed. */
      sec.style.setProperty('--lw-glow-y', (24 + (8.84 - 24) * ef + (40 - 24) * sf).toFixed(2) + '%');
      /* And it dims to .0650 peak on the way in, from the .1064 the other
         three frames keep — k lands at 0.611. Written as a multiplier rather
         than by editing the stops because those stops serve the title card and
         all three stations too — this glow is one element for the whole
         section, and turning it down at the source would quietly take 20% off
         four frames to answer a note about one. */
      sec.style.setProperty('--lw-glow-k', (1 + .598 * ef - .92 * sf).toFixed(3));

    }

    /* The card is triggered here and performs on its own clock — see the note
       on END_REVEAL. All this does is decide whether it has started, and
       whether the reader has gone far enough back to arm it again. */
    if (END_REVEAL.length && !reduced) {
      if (!endPlayed && p >= END_PLAY_AT)      { endPlayed = true;  endPlay(); }
      else if (endPlayed && p < END_RESET_AT)  { endPlayed = false; endHide(); }
    }
    /* The credit line is fixed to the window, so unlike the card it does not
       leave when the camera does: on the way back up it sat over I meme's
       block until the reset. It goes the moment the camera leaves Contact. */
    sec.toggleAttribute('data-lw-away', p < END_PLAY_AT);

    /* The title is NOT on the travel axis, and that is the point.

       §9 puts it at full parallax, which made it one more thing sliding down
       and left with the blocks — the desk finished turning and the type was
       already leaving on the same vector as the scenery. It is a separate
       entity: the desk rotates, the type arrives from the left, and the world
       is revealed behind it. Two things happening at once, not one thing
       moving.

       So entry is driven by the FILM (reveal), not by the camera, and it is a
       straight horizontal move. Only the exit is the camera's, once it has
       pushed past the title stop toward I play. */
    if (titleEl) {
      /* THE TITLE'S EXIT, and it is re-timed because it was colliding with the
         first station.

         It used to hold for 260 units of camera travel and then fade over 520,
         finishing at camT -120. The I play copy fades in on distance — full
         inside 380, gone past 800 — so it is already 24% up at camT -700 and
         95% at -400, which is the middle of the title's fade. Measured across
         the transit, both were over 70% visible at once around camT -496, and
         since the title sits centre-left and so do the station's headline and
         its shelf, "My life beyond 9 to 5" was printing straight through the
         PS5 cases.

         Now it starts leaving the moment the camera does and is gone in 260,
         by camT -640. Worst simultaneous visibility across the whole transit
         drops from 0.72 to 0.23. It holds at full for the entire dwell either
         way — during the dwell camT is -900 and past is 0 — so what changed is
         only the departure, not the title's own moment.

         The station copy's band is deliberately NOT what moved. It is shared by
         all three stations and I click and I meme have no title to clash with;
         re-timing it to fix this one seam would have re-timed two that were
         already right. */
      const gone = camT - (-900 * spacing);
      /* In the cuts the camera is not what moves, so it leaves on the scroll: it
         goes as the clock has struck. */
      const out  = CUT ? 1 : 1 - clamp(gone / (260 * spacing), 0, 1);

      /* Held back until the film is well into its turn. Driven straight off
         `reveal` the type was already arriving as the desk began to move; it
         should land INTO the space the rotation opens, not race it. */
      const tIn = clamp01((reveal - TITLE_DELAY) / (1 - TITLE_DELAY));

      titleEl.style.opacity = out.toFixed(3);
      titleEl.style.visibility = (out * tIn) < .005 ? 'hidden' : '';
      /* 340px, up from 90. Timing alone leaves a residual crossing around
         camT -700 where both are near a quarter opaque, and 90px of drift is
         not enough to read as leaving — it dissolved roughly in place, on top
         of the copy. At 260 the type has travelled 200px left by the time it is
         down to that quarter, so the residual overlap is two things passing
         rather than two things stacked. */
      if (!CUT) titleEl.style.transform =
        `translateY(-50%) translate3d(${(-340 * (1 - out)).toFixed(1)}px,0,0)`;

      if (CUT) titleRound(p);

      const n = CUT && face.round ? 0 : titleTokens.length;
      const span = 1 - TITLE_STAGGER * (n - 1);
      for (let i = 0; i < n; i++) {
        const el = titleTokens[i];
        const k  = clamp01((tIn - i * TITLE_STAGGER) / span);
        const e  = SPRING(k);
        /* Opacity and blur clear ahead of the movement, so a word is legible
           while it is still settling rather than arriving already still. */
        const o  = clamp01(k * 2.4);
        const bl = (1 - clamp01(k * 1.7)) * 14;
        el.style.opacity = o.toFixed(3);
        el.style.transform =
          `translate3d(${(-190 * (1 - e)).toFixed(1)}px,0,0)` +
          ` rotate(${(-7 * (1 - e)).toFixed(2)}deg)` +
          ` scale(${(0.84 + 0.16 * e).toFixed(4)})`;
        /* Dropped entirely once sharp — a filter left on the element keeps it
           rasterising through its own layer for the rest of the section. */
        el.style.filter = bl > .05 ? `blur(${bl.toFixed(2)}px)` : '';
      }
    }

    /* The .lw-exit card had its own driver here — its own band, its own half-
       rate drift, its own hard-coded 4300. All three are gone with it: Contact
       is a station, so it is one more entry in the copy loop above and shares
       that loop's band and drift. The hard-coded 4300 was the last place in
       this file that knew a camera stop by number rather than by looking it up
       in STATIONS. */

    if (onScreen && !still) request();

    /* The glow travels #FF8C6C -> #FFFFFF across the traversal: warm where the
       section is personal, white by the time it is empty. */
    const g = clamp01((p - at(41)) / (past(1021) - at(41)));
    sec.style.setProperty('--lw-glow-rgb',
      `255,${Math.round(140 + (255 - 140) * g)},${Math.round(108 + (255 - 108) * g)}`);

    /* One full frame has now been written — the stage carries its own reveal
       and every station its own opacity — so the head's gate has nothing left
       to protect. Last line of render() rather than anywhere earlier: it has to
       be the frame's own completion that opens it, not the file merely having
       been reached, or the gate lifts on a stage nothing has positioned yet. */
    openGate();
  }

  /* ==========================================================================
     11 · THE OVERLAP WITH THE PULL-OUT
     --------------------------------------------------------------------------
     The world rises over the last of the out-of-the-screen film rather than
     waiting for it to finish. Two knobs, and they are INDEPENDENT — which is
     worth stating loudly, because they look like one number written twice and
     collapsing them breaks the title frame.

     The SCROLL overlap — the section is pulled up over the tail of #s-exit by
     this fraction of that section's travel, so the two share that stretch of
     scroll. This is what MOVES THE CAMERA. The world's camera runs on the
     world's own rect, so the only thing that gets it moving before the film
     ends is the sections physically overlapping. At 0.40 the camera has run
     from its approach key (-1600) to about -971 by the time the film finishes,
     which is the title stop at -900 — so the title's four blocks, all placed at
     t -900, have finished their entrance and the frame is composed.

     The REVEAL ramp — opacity, handed the film's own scrub position by the
     landing engine. This is what MAKES IT VISIBLE, and nothing else.

     They were briefly the same number, and here is what that cost, so nobody
     merges them again. The ramp had to move late: the desk's turn starts at
     pExit 0.45 (ROTATION_START, in the landing engine), and a world rising from
     0.60 was already half-opaque a quarter of the way through the turn — the
     ledge blocks and "My life beyond 9 to 5" printed over a desk that was still
     visibly moving. Correct. But dragging the overlap down to 0.85 with it left
     the section's top still 450px BELOW the fold when the film ended, so the
     camera had not moved at all: it sat at -1600, where entrance() puts every
     t -900 block at exactly 0. The title arrived — it is driven by the film,
     not the camera — into an empty frame, and the green block only flew in once
     the reader scrolled. Which is the one thing this whole overlap exists to
     prevent.

     So: the camera keeps its 0.40 and the ramp gets its own late start. An
     invisible stage cannot overlap a film, so moving the ramp costs the camera
     nothing.

     Reading #s-exit's height is a read, not a reach-in: the world owns its own
     overlap and the landing engine is not asked to know about it.
     ====================================================================== */
  const CAMERA_OVERLAP = 0.40;
  const REVEAL_START = 0.85, REVEAL_END = 1.00;

  /* How much of the reveal passes before the title starts arriving, and how
     far apart its six words land.

     0.42 was measured against a reveal that spanned 40% of the film's travel;
     the ramp is 15% now, so the same fraction of a window under half the size
     left the six words about a third of the scroll they were tuned in and the
     line snapped on rather than arriving. It also double-counts: the delay
     existed to keep the type off the early part of the desk's turn, and
     REVEAL_START already does that — the type cannot start before the turn is
     nearly done. What is left for this to do is hold a beat between the world
     appearing and the words following it, which 0.25 is. */
  const TITLE_DELAY = 0.25, TITLE_STAGGER = 0.085;

  function applyOverlap() {
    const ex = document.getElementById('s-exit');
    if (!ex) return;
    const exTravel = ex.offsetHeight - innerHeight;
    if (exTravel <= 0) { sec.style.marginTop = ''; return; }
    sec.style.marginTop = -(exTravel * CAMERA_OVERLAP) + 'px';
  }
  applyOverlap();

  window.SX = window.SX || {};
  window.SX.ledge = function (pExit) {
    ledgeSeen = true;
    /* Under 900 the film is a still, and there is no wall to wait for. */
    wall.on = !!pen && wall.frame >= 0 && innerWidth >= 900;
    if (Math.abs(pExit - wall.asked) > .35) { wall.jump = true; wall.since = performance.now(); }
    if (pExit !== wall.asked) { wall.asked = pExit; if (Math.abs(wall.frame - pExit * 110) <= 14) wall.since = performance.now(); }
    if (wall.on) { setWall(); request(); return; }
    if (wall.open < 1) wall.open = 1;
    if (screen_) screen_.hidden = true;
    setReveal(clamp01((pExit - REVEAL_START) / (REVEAL_END - REVEAL_START)));
    request();
  };

  /* ==========================================================================
     12 · WARMING
     --------------------------------------------------------------------------
     Nothing is fetched with the page. Every variant and every mascot is warmed
     when the section comes within a screen of the viewport — a station must
     never be the thing that asks for a file, for the same reason the Experience
     cels are handed their sheet before the wipe that reveals them.
     ====================================================================== */
  new IntersectionObserver(es => {
    onScreen = es.some(e => e.isIntersecting);
    if (onScreen) request();
  }, { rootMargin: '10% 0px' }).observe(sec);

  /* The sorting is the heaviest thing here and the first, so it sets off earlier
     than the rest: four screens out, and with luck it is standing there by the time
     anybody is. */
  const early = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    early.disconnect();
    if (lite()) { letGo(); return; }
    loadSorting(); fetchSorting().then(() => Promise.all(Object.values(sortModels))).then(letGo, letGo);
  }, { rootMargin: '400% 0px' });
  early.observe(sec);

  const warm = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    warm.disconnect();
    Object.keys(BLOCKS).forEach(loadBlock);
    hurry = true; loadSorting(); setTimeout(giveUp, 8000);
  }, { rootMargin: '100% 0px' });
  warm.observe(sec);

  /* And its files before that, when the page has nothing better to do, for whoever
     comes here by the nav. This only puts them in the browser's cache: if it goes
     wrong nothing is lost, and the real asking is still to come. */
  const ahead = () => (window.requestIdleCallback || setTimeout)(() => {
    if (!sortModule && !lite()) [...SORT_FILES, ...Object.values(SORT_MODELS)].reduce((last, url) => last.then(() => fetch(url, { priority: 'low' }).then(r => r.arrayBuffer())).catch(() => {}), Promise.resolve());
  }, { timeout: 5000 });
  if (document.readyState === 'complete') ahead(); else addEventListener('load', ahead, { once: true });

  /* ==========================================================================
     13 · LOOP
     ====================================================================== */
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { measure(); applyOverlap(); paintTitleGradient(); if (sorting) sorting.size(); request(); });
  request();

  /* ==========================================================================
     14 · ?edit=1 — the placement tool
     --------------------------------------------------------------------------
     Drag any ambient block; press E to print the AMBIENT array back out with
     the new offsets in it. Two hours of tooling against a day of guessing
     coordinates, and it never loads unless it is asked for by name.
     ====================================================================== */
  if (new URLSearchParams(location.search).get('edit') === '1') {
    let drag = null;
    sec.dataset.lwEdit = '1';
    world.style.cursor = 'grab';
    world.addEventListener('pointerdown', ev => {
      const el = ev.target.closest('.lw-node');
      if (!el) return;
      const n = nodes.find(q => q.el === el);
      if (!n || n.kind !== 'block' || n.assemble) return;
      drag = { n, x: ev.clientX, y: ev.clientY, ox: n.ox, oy: n.oy };
      world.setPointerCapture(ev.pointerId);
      world.style.cursor = 'grabbing';
    });
    world.addEventListener('pointermove', ev => {
      if (!drag) return;
      drag.n.ox = Math.round(drag.ox + (ev.clientX - drag.x) / worldScale);
      drag.n.oy = Math.round(drag.oy + (ev.clientY - drag.y) / worldScale);
      request();
    });
    world.addEventListener('pointerup', ev => {
      drag = null; world.style.cursor = 'grab';
      try { world.releasePointerCapture(ev.pointerId); } catch (e) {}
    });
    addEventListener('keydown', ev => {
      if (ev.key !== 'e' && ev.key !== 'E') return;
      const rows = nodes.filter(n => n.kind === 'block' && !n.assemble).map(n =>
        `    { t: ${String(n.t).padStart(5)}, ox: ${String(n.ox).padStart(4)}, ` +
        `oy: ${String(n.oy).padStart(4)}, variant: '${n.variant}', tier: '${n.tier}'` +
        ' },');
      console.log('  const AMBIENT = [\n' + rows.join('\n') + '\n  ];');
    });
    console.info('[outside-work] edit mode — drag blocks, press E to print the array');
  }
})();
