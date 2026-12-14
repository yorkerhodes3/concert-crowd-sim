# Concert Crowd Sim

**[Try the live rehearsal](https://yorkerhodes3.github.io/concert-crowd-sim/) · [Comparison room](https://yorkerhodes3.github.io/concert-crowd-sim/compare.html) · [Method and embedding guide](https://yorkerhodes3.github.io/concert-crowd-sim/method.html)**

A code-drawn concert audience for the foreground of a showcase. Invite a section, hold for a few beats, then reveal your exhibit. The first hands go up, neighbors follow, and some people just listen. Try **Next exhibit** instead: the page changes, but the crowd doesn't cheer.

## What works today

The static Pages demo and reusable browser module ship three original, silent presets: **Your turn** (a left-section reply, 111 BPM), **Catch the beat** (a room-wide rhythmic lift, 120 BPM) and **The entrance** (a quieter center-section reveal, 109 BPM). The transparent overlay has no runtime dependencies, downloads no video or music, and leaves host controls clickable. It starts still when the viewer prefers reduced motion.

Two **crowd-to-crowd cues** work with any preset and do not advance the exhibit. **Start wave** sends a crest from left to right. One neighbor throws both hands up, another raises one elbow, and a third misses the return. **Outbound wave pace** sets the speed going out; the crest comes back more slowly, with a loose pickup at the rail. **Settle crowd** stops it. **Start chant** lets the selected lead side turn toward the other and chant “Hey! Hey!” in gesture and caption. After four beats the other side answers “Ho! Ho!” for four beats, then both settle. It is playful and silent.

Under **Performer choreography**, choose a movement and press **Cue movement**. Try **Overhead claps** from behind, then switch to **Raised / three-quarter floor** during a dance gather: the same people move in both views. The [performer cue study](./scene-inventory.md#performer-cue-study) records what is visible between frames, where the editor cuts, and which of the eight motions are original extensions.

Choose **Full screen** under the demo to enlarge the visual. **Show controls** opens the same rehearsal desk without restarting the cue. Use **Exit full screen** or Escape to return. Where browser full screen is unavailable, the demo can still fill the tab.

**Compare** plays a complete [147.901-second HERÓP score](./docs/scores/herop.json) next to its optional original player, or runs silently with no external requests. Loop the whole concert or a passage, scrub, step by a quarter second, and spot new cues with individual fades. Bring a different video and import or author its JSON score. The [control audit](./score-study.md) records where the match works and where it does not.

**Overlay the crowd on footage:** under **Reference source**, load a permitted local video or direct HTTPS media URL. Choose **Keep this score** first if it is the same edit. In **Display → Overlay on video**, **Crowd only** is checked by default: only the people are composited onto the actual picture, not its letterbox or the staged backdrop. Set layer opacity from 0% (reference alone) to 100%, or uncheck Crowd only to include the stage. **Procedural crowd** isolates the simulation. **Full screen** enlarges the selected composition without starting another player.

The transport stays available in full screen: time, fractional musical beat and BPM, pause and seek. **Show settings** exposes repeat, speed and monitor controls. **Mark note now** captures the playhead before you type. **Tune cue** pins an existing cue: drag the live fade-in fader, tap **Halve fade-in**, or enter exact fades and strength with **Apply live**. Timing edits and saved notes update the active score JSON without restarting playback. Download it to keep the take; the bundled preset isn't overwritten.

The official YouTube player stays unobstructed under its [embedded-player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality#overlays-and-frames). It supports side-by-side comparison, including in full screen. Selecting procedural-only disconnects YouTube at the current position; use a permitted native video for compositing.

For native overlay rehearsal, the [three-source study](./overlay-sources.md) gives tested download links, credits, timestamps and opacity settings. Start at **0:03.20** in the raised-hand shot with **Rear wide / Crowd only / 45%**. The silent portrait drummer clip tests framing; the stadium clip tests overlapping overhead claps. None is the HERÓP edit. No authorized native download for that edit was found.

This is **not the full v1**. The comparison player follows real media time and supports authored tempo/phase intervals. Automatically sampling a permitted edit once and reviewing the detected beat map remain planned. Live sensing is outside the design. The 500-figure performance target and five-viewer readability review are acceptance targets, not published results.

## Run locally

With Node.js 22 or later, from the repository root:

```sh
npm start
```

Open **http://127.0.0.1:4173/concert-crowd-sim/**. The demo needs no package install or build; the local server deliberately uses a Pages-style project prefix. Node is not required on the published site.

For the concert study, open **http://127.0.0.1:4173/concert-crowd-sim/compare.html**. Start with **Load reference player → Play both**, or **Play score** offline. Browser/rights restrictions may prevent a given embed from playing. Use a permitted local file or open the original at the displayed time; the app never silently pretends that a failed player is synchronized.

### Play from a second screen: Crowd Pad

1. Leave `npm start` running. In another terminal run `npm run pad:broker`. Both bind to loopback by default. In the [local comparison room](http://127.0.0.1:4173/concert-crowd-sim/compare.html#remote-pad), use the silent score or a permitted native video. Choose **Crowd Pad → Pair a pad**. No public broker is selected for you.
2. On the same computer, open the **touch producer** link in a second browser and choose **Join receiver**. Or enter the eight-character code on the [local pad](http://127.0.0.1:4173/concert-crowd-sim/pad.html). On both screens check that all six words match. Only then choose **Words match · arm pad** on the receiver.
3. Start playback **on the receiver**. Tap **Groove**, then **Left claps**. Watch both layers on the same people; slide the clap gain, tap that pad again to release just it, or use **Stop pads**. The phone displays the receiver's acknowledged state, not a second song clock. A host seek/loop clears the lanes; a disconnected phone must join afresh.

**On a physical phone:** `localhost` on the phone is **not** the laptop. Both roles need a reachable HTTPS site (Pages works for the static files) and the **same trusted HTTPS signaling URL**. Reverse-proxy the loopback broker with TLS and set `PAD_ORIGINS` to a comma-separated list of exact page origins, e.g. `https://yorkerhodes3.github.io` (no path or trailing slash). `PAD_PORT` defaults to 4174. Pages cannot run the broker. Signaling exchanges temporary connection descriptions, not performances; either endpoint/service can learn network addresses. The default has no STUN/TURN service: some Wi-Fi or NATs require operator-provided ICE servers. No venue network or public broker deployment is claimed.

The [receiver SDK contract, bank format and integration example](./design/remote-player/specification.md#embedding-the-first-slice) describe how to wire another host. The [pilot backlog](./design/remote-player/backlog.md) separates verified browser behavior from physical-device, exact-edit and venue work.

## Embed in your showcase

Copy [docs/crowd/](./docs/crowd/) and the [MIT notice](./LICENSE) into the published directory of your showcase. Keep the modules together. This example works at a GitHub Pages repository path as well as a custom domain; the module URL is relative to the page. Put it after your stage markup:

```html
<section id="stage" style="position:relative; height:18rem">
  <h2 id="exhibit">First exhibit</h2>
</section>
<p>Simulated audience</p>
<button id="invite">Invite left</button>
<button id="reveal">Reveal exhibit</button>
<button id="wave">Start wave</button>
<button id="chant">Right-side chant</button>
<button id="settle">Settle crowd</button>
<button id="motion">Pause crowd</button>
<button id="visibility">Hide crowd</button>
<script type="module">
  import { mountCrowd } from './crowd/overlay.js';
  const el = id => document.getElementById(id);
  const crowd = mountCrowd(el('stage'), { preset: 'your-turn', seed: 41 });

  el('invite').onclick = () => crowd.cue('call');
  el('reveal').onclick = () => {
    el('exhibit').textContent = 'New exhibit';
    crowd.cue('release');
  };
  el('wave').onclick = () => crowd.cue('wave', { beatsPerCrossing: 4 });
  el('chant').onclick = () => crowd.cue('chant', { from: 'right' });
  el('settle').onclick = () => crowd.cue('settle');
  function labels() {
    el('motion').textContent = crowd.paused ? 'Resume crowd' : 'Pause crowd';
    el('visibility').textContent = crowd.visible ? 'Hide crowd' : 'Show crowd';
  }
  el('motion').onclick = () => { crowd.setPaused(!crowd.paused); labels(); };
  el('visibility').onclick = () => { crowd.setVisible(!crowd.visible); labels(); };
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', labels);
  labels();
</script>
```

`cue('settle')` cancels a call or ends the response. `cue('release')` returns `false` if no call is open. `setPreset('catch-the-beat')` or `setPreset('the-entrance')` starts a new rehearsal with the same cast. `dispose()` removes the overlay and its listeners when the host removes the scene. The host owns the disclosure and viewer controls; ordinary navigation need not send any crowd event.

Wave and chant need no prior call. Both start on the next beat boundary of the preset clock. `beatsPerCrossing` accepts **2–16 beats for the outbound leg** (default 4). The return travels in 1.5 times as many beats, apart from the turn and individual reaction delays. Send `crowd.cue('wave', { beatsPerCrossing: 8 })` mid-wave to slow the same pass without changing who joined it or snapping their hands to new positions. `crowd.wavePace` is `null` when no wave is queued or running. The chant accepts `left` (default) or `right`; the center never leads. Starting either cue replaces the current exchange, and `cue('call')`, `cue('settle')` or a preset change clears it. Viewer pause/hide affects only the drawing, not the clock.

### Performer cues

These are independent host actions, not videos or a playlist. They start on the next beat, repeat until replaced, and `crowd.cue('settle')` eases an active movement home over one beat. Ordinary navigation never starts one.

| Send to `crowd.cue()` | What to watch |
| --- | --- |
| `'hands-sway'` | Hands stay high and sweep together over four beats; the neighboring wrists lag and reach by different amounts. |
| `'fist-pump'` | A closed fist drives out and retracts through a bent elbow. Upper-arm and forearm lengths belong to the person, not the frame. |
| `'jump'` | A dip, airborne arc, and landing. Some jump on alternate beats; heights and takeoff times differ. |
| `'spin'` | Only a seeded subset turns in each four-beat phrase, pivoting a full circle in either direction. |
| `'overhead-clap'` | Two open palms meet above the crown, then separate; each person keeps a small offset from the beat. |
| `'follow'` | With no options, a leader crosses the stage. Send a moving target or a directional arm cue as below. |
| `'dance-gather'` | Pockets draw inward on the floor, then expand back toward their starting places on an eight-beat cycle. |
| `'look-gather'` | Nearby people orient to a point of interest, then some take a bounded step toward it and hold. Distant people stay put. This is attention choreography, not a crowd-safety model. |

```js
crowd.cue('follow', { target: { x: -7, z: 2.5 } }); // Performer at a stage mark, in metres
crowd.cue('follow', { target: { x: 4, z: 2.5 } });  // Same run, new mark
crowd.cue('follow', { direction: -1 });              // Mirror a leftward sweep (-1 to +1)
crowd.cue('look-gather', { target: { x: 3, z: -1.8 } }); // A point within the audience
crowd.setCamera('floor');                            // 'rear' to switch back
```

In the rehearsal desk use the **Leader signal** selector and **Host target** slider for the same controls. Changing a live target doesn't restart the phrase. The gold guide is rehearsal-only by default; pass `showFocus: true` to opt in on another host.

### Using the eight poses in a 3D scene

The [motion sampler](./docs/crowd/choreography.js) has no DOM, canvas, audio or renderer dependency. The two demo views project the same sampled pose. A scene such as [the Meridian Assembly](https://github.com/yorkerhodes3/earth-titans/blob/8daf5d10ad068377ab305ecca97576983024e4f9/docs/crowd.js) can likewise use a ground position and heading, then pose the articulated limbs:

```js
import { applyCue, cueAt, makeAudience, pose, resting } from './crowd/model.js';
import { getPreset } from './crowd/presets.js';
import { stagePoint } from './crowd/rig.js';

const cast = makeAudience(41), scene = getPreset('your-turn');
let run = applyCue(resting, 'overhead-clap', 0);
function sampleCast(beat) {
  const frame = cueAt(run.group, beat);
  return cast.map(person => {
    const rig = pose(person, scene, run, beat, frame).spatial;
    return { id: person.id, rig, worldHands: rig && rig.hands.map(hand => stagePoint(rig, hand)) };
  });
}
```

`beat` is a host clock position in beats, not a render-frame count. For these eight active cues, `rig.root` is the feet origin `[x,y,z]` in metres: +X is right in the rear view, +Y up, +Z toward the performer. `heading` is yaw in radians from +Z toward +X. Hip, head and paired shoulders/elbows/hands are **body-local metre coordinates**; indices 0/1 are left/right. `fists` selects the hand shape. Translate and rotate once, or use `stagePoint` for world joints. Jumping moves root Y; gathering moves root X/Z. Outside these cues `spatial` is `null`: keep the host's normal idle/legacy pose. This is a portable input for a 3D renderer, not a modification of Earth Titans or a venue simulator.

## Method, evidence and status

- [Approved concept](./concept-idea.md), [specification](./SPECIFICATION.md), [implementation plan](./PLAN.md) and [working backlog](./BACKLOG.md).
- [Approved Crowd Pad concept](./design/remote-player/concept-idea.md), [specification](./design/remote-player/specification.md) and [implementation backlog](./design/remote-player/backlog.md): touch producer, receiver-owned timing and eight JSON pads over an ordered WebRTC data channel. MIDI/Link and OBS are optional future adapters, not dependencies.
- [Shot inventory](./scene-inventory.md) and [beat measurements](./beat-study.md): observations are separate from animation choices. Reference media are linked, not copied. The [research files](./research/) are not published as part of the site.
- [Full-edit score study and format](./score-study.md). To drive a transparent host canvas, copy the crowd modules and a JSON score, call `compileScore(raw)` once, and create `draw = scoreView(canvas, score.seed)`. The host supplies `draw(scoreFrame(score, media.currentTime))` when rendering or seeking. Import the compiler/sampler from [score.js](./docs/crowd/score.js) and the renderer from [score-view.js](./docs/crowd/score-view.js). No comparison UI or third-party player is needed by the host.
- `npm run effort` reports actual elapsed work by milestone and the project total. Any time beyond the original 50%-buffered allowance is reported separately. See the [time convention](./PLAN.md#10-rough-effort-and-schedule).

## Contribute and publish

See [CONTRIBUTING.md](./CONTRIBUTING.md) for checks and Pages setup. Only [docs/](./docs/) is deployed. The approach follows the CoLab [project startup guide](https://github.com/Ethical-Tech-CoLab/project-startup-guide) (review gates and static Pages deployment), [Brooklyn Bridge digital twin](https://github.com/Ethical-Tech-CoLab/brooklyn-bridge-3d) (linked sources and confidence limits), and [usage-calc](https://github.com/Ethical-Tech-CoLab/usage-calc) (measured time distinguished from estimates).

## License

[MIT](./LICENSE) for this project's original code and accompanying documentation: showcases can copy, modify and redistribute the module with the notice. This does not relicense third-party performances, recordings, imagery, or separately licensed development tools.
