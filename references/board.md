# The comparison board

One page that plays the current version and options A, B and C from one shared clock. The user can pause, scrub, slow down, and press 1, 2 or 3 to enlarge an option, 4 for the current version, 0 for all.

## Round folder

```
round-1/
├── stage.json     shared by all options; you write it before starting the agents
├── now.json now.js  the current version, drawn the same way; you write it too
├── shared.js      optional: helpers that every drawn option can call
├── a.json  a.js   option A: card and drawing
├── b.json  b.js
├── c.json  c.js
└── board.html     written by build_board.py
```

`stage.json`. Start `title` with the project's name, because boards from several chats open one after another and the user has to know which one this is. `width` is how many metres fit across the view, and `ground` is how far the ground sits above the bottom edge. The view is 3/4 as tall as it is wide, so a standing figure needs a `width` of 3 or more.

```json
{ "title": "Castle game: door opening", "loop": false, "width": 3, "ground": 0.4 }
```

For still pictures, add `"still": true`. The board then hides the play bar. Give each card a `duration` of 1 and write a `draw` that does not use `t`, or put a picture in the card with `media`. If the user gave a height or distance that does not fit the stick figure, keep their number and bend the arms or legs to it.

`a.json`. `duration` is in seconds and may differ between options. With `loop: true` each option repeats at its own length. With `loop: false` all 3 restart together after the longest one ends.

```json
{ "name": "Heavy oak", "idea": "...", "changes": "...", "gain": "...", "lose": "...", "duration": 1.4 }
```

`now.json` needs only a `duration`, or a `media` or `url`.

To show a live web page, such as a variant of a web game, add `"url": "a.html"` to the card, a path from the round folder, and leave out the `.js` file and the duration. Local pages need no server: the board opens with a double-click and in the pop-up. In the pop-up they can load files from the folder you run the command in, so run it from the project. A page that only works through a dev server gets its full address, such as `"url": "http://localhost:8123/index.html?variant=a"`. Add `"size": [1280, 720]`, the size the page is designed for, and the board shrinks it to fit the panel; without it, a page wider than about 280 px is cropped. The shared clock does not control live pages.

Put this in each variant's page. The board then sends every key to all panels at once, so the user compares the same moment and does not have to click a panel first. Remove it after the pick.

```html
<script>
addEventListener("message", e => e.data?.optionsKey && document.dispatchEvent(new KeyboardEvent(e.data.type, { ...e.data, bubbles: true })));
for (const type of ["keydown", "keyup"])
  addEventListener(type, e => e.isTrusted && parent !== self && parent.postMessage({ optionsKey: true, type, key: e.key, code: e.code }, "*"), true);
</script>
```

To show a recording or a still picture in place of a drawing, add `"media": "a.mp4"` or `"media": "a.png"` to the card and leave out the `.js` file. Video, images and audio work. The file is embedded in the page, so keep clips short and small. Use H.264 for video, because browsers do not play every format.

## Drawing an option

`a.js` defines one function. It runs every frame and must depend only on `t` (seconds within the option), so that pausing and scrubbing work. Keep no state between calls and use no unseeded random numbers.

```js
function draw(S, t) {
  S.ground();
  const swing = S.at([[0, 0], [0.5, 70, "out"], [0.7, 64], [1.4, 66]], t);
  S.ctx.fillRect(0, 0, 0.9 * Math.cos(swing * Math.PI / 180), 2);
}
```

`S.ctx` is a normal 2D canvas context, measured in metres, with x to the right, y **up**, and (0, 0) on the ground in the middle.

| Helper | Does |
|---|---|
| `S.at(keys, t, loopLength)` | Value at time `t`. Keys are `[time, value, ease]`, sorted by time. A value is a number, an array, or an object of those, with the same shape in every key. `ease` shapes the move **into** that key: `smooth` (default), `linear`, `in`, `out`, `hold`. Pass `loopLength` to blend the last key back into the first. |
| `S.flow(keys, t, loopLength)` | One smooth curve through all keys, without the stop that `S.at` makes at each one. Use it for hips, torso, arms and a foot in the air. It can swing slightly past a key, so keep planted feet on `S.at`. Values are numbers or arrays. |
| `S.ground(scroll)` | Ground line with marks every 0.5 m. `scroll` moves them left by that many metres. |
| `S.figure(pose)` | Side-view figure, 1.75 m tall, facing right. Returns its joints (`hip`, `chest`, `head`, `armN.elbow`, `armN.hand`, `legN.knee`, `legN.ankle`, and the same for `armF` and `legF`), so you can draw armour, clothes or a weapon on top. |
| `S.front(pose, x)` | The same pose from the front, standing at `x`. Use it when the change is side to side. |
| `S.near`, `S.far`, `S.accent` | Colours that fit the page. |

## The figure

The near side is the figure's right side. Angles are in degrees. For arms, 0 hangs straight down and positive swings forward.

```js
S.figure({
  hip: [0, 0.92],          // 0.97 is fully straight legs
  torso: 4,                // forward lean
  head: 0,                 // extra lean on top of the torso
  armN: [20, 15],          // near arm: shoulder, elbow bend
  armF: [-20, 15],         // far arm
  footN: [0.25, 0, 20],    // near foot: heel x, height, tilt
  footF: [-0.35, 0, -30],  // far foot
  prop: { length: 0.9, angle: 90 }  // optional, held in the near hand; angle from the forearm
})
```

The front view also reads `sway` (hips to the side, in metres; negative is over the near foot), `roll` (hip tilt; positive drops the near side, negative the far side) and `sideLean` (degrees). To show both views, give the stage a `width` of 3.8, draw the figure inside `S.ctx.save(); S.ctx.translate(-0.7, 0); ... S.ctx.restore();`, then call `S.front(pose, 0.9)`. If one panel has a front view, all of them need it.

Knees are solved from the hip and the foot. Positive tilt lifts the toes and pivots on the heel. Negative tilt lifts the heel and pivots on the ball. A foot at height 0 therefore stays on the ground at any tilt. If the hip is too far from a foot, the leg is drawn in red: lower the hip or shorten the step.

**Moving on the spot.** Keep the hip near x = 0 and scroll the ground at the travel speed. A planted foot must move left at exactly that speed, so give its keys `linear` easing; any other easing makes the foot slide. Animate the feet, hips and arms with separate `S.at` calls, since they need different easing.

## Checking an option

```bash
python <skill-dir>/scripts/build_board.py <round-folder> --sheet 0,0.2,0.4,0.6
node <skill-dir>/scripts/check_motion.mjs <round-folder>
```

`--sheet` writes `sheet.png`: every drawn option, one column each, at the given times, one row each. The motion check measures each stick figure: hip travel, how far planted feet slide, foot tilt at landing and lift-off, and how often a leg is too short to reach. Sliding above 5 mm is visible. Compare the numbers with the current version and the complaints.

For options that are web pages, take one picture of all of them at exact times after a key press:

```bash
node <skill-dir>/scripts/shoot.mjs sheet.png 0.02,0.1,0.2,0.4 Space now.html a.html b.html c.html
```

It finds a browser by itself, holds the page's clock still between pictures, and prints page errors. Use `-` as the key when nothing has to be pressed. Then check the finished board the same way, with a real key press that has to move every panel:

```bash
node <skill-dir>/scripts/shoot.mjs board.png 0.1,0.3 Space board.html
```

These commands and this page are enough to build and check a board. The scripts print what is wrong, so do not read their source.

`build_board.py` stops with a message if a card is incomplete. It works with one or two finished options too, so an agent can build and check its own part. Drawing errors appear in the option's panel and in the browser console. Open `board.html#t=0.35` to start paused at that time, which makes screenshots of exact moments possible.
