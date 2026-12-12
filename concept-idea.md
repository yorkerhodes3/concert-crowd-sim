# Concept idea: Concert Crowd Sim

| Status | Author | Reviewer | Created / updated |
| --- | --- | --- | --- |
| Approved | Project owner's brief, drafted with Copilot | Project owner | 2026-12-12 |

## 1. One-sentence pitch

Concert Crowd Sim gives showcase authors a concert audience that can wait for a reveal and then answer it, so the presenter and the people on screen feel like they share a room.

## 2. The problem

A presenter can hold a reveal for one more beat. A crowd clip keeps cheering anyway. A silent page has the opposite problem: nothing distinguishes the invitation from the audience's turn. The author's choices are to accept the mismatch, edit to a fixed timeline, or leave the audience out. The evidence so far is one showcase author's brief and three visual references, not a finding that every showcase needs a crowd.

## 3. Who it is for

| Audience | What matters to them | Where they encounter it |
| --- | --- | --- |
| Primary: author presenting a browser-based showcase | Cue a response at the right moment without editing footage | An embeddable example they can try on one reveal |
| Viewer of that showcase | Read, scroll and operate the actual page; enjoy or hide the crowd | In the showcase itself, with nothing to install |
| Showcase owner deciding whether to use it | The audience adds something that the bare page does not | A side-by-side rehearsal on their own content |

## 4. The idea

**First frame:** look toward the showcase from just behind a few concertgoers. A shoulder crosses the bottom corner. Two heads sway at different speeds; a third stays still. The page itself is the stage. Draw the people in code on a transparent foreground layer; leave the upper 70% clear even when hands go up.

**One exchange, in silence:**

1. The presenter invites the left side to answer. Nearby heads turn and shoulders settle. Beat-driven nods continue elsewhere. If the presenter holds here, the audience waits.
2. The new exhibit appears: **now** it is the audience's turn. A few hands go up on the next beat. A friend notices and joins a beat later; another person just smiles. From behind, the reply reads in the lift of heads and arms. From the stage-side angle, it also reads in faces and open mouths.
3. The reply dies away at different speeds. Hands come down, someone glances sideways, and the page has the room's attention again. A quiet reveal can get a still, moved response instead of a louder cheer.

The musician or host supplies the cues: a singer offering the mic and a showcase revealing a panel can both release the same reply. The beat tells bodies **when** to move, not **whether** to answer. With a beat but no invitation, some people nod; without either, there is only idle motion.

### Prepare the beat once; play the scene without listening

At authoring or rehearsal time, sample the backing beat or exact song edit **once for that use of the scene**. Mark the first reliable beat, check early, middle and late passages, and save a short **beat map**: recording/version, in/out points, playback speed, and intervals with a start time, beat anchor and BPM. A fixed backing beat usually needs one entry; a song with two deliberate changes might need three. Mark uncertain or unmetered passages rather than making up beats. An author can correct a detected anchor or supply a known beat. Reuse the map on every replay; a different edit, trim or playback rate needs a reviewed map. The [reference beat study](./beat-study.md) is evidence for choosing anchors, not a required soundtrack.

At showtime the overlay reads only the map, the host's clock and **named, non-audio events**. When sound is playing, use the media transport's position; for a silent scene, use elapsed, unpaused scene time. Compute beat position from the anchor, not by counting timer callbacks. A dropped frame then drops a drawing, not a beat. No microphone, live onset detector, or inference from arbitrary scrolling.

| Trigger adapter | What it tells the scene |
| --- | --- |
| `scene.enter` / `page.advance` | Select the authored scene usage. If the music continues, keep its beat phase. Map only an explicitly designated reveal to `release(section)`; ordinary navigation is not applause. |
| `song.change` / `song.section` | The player reports a track switch or an authored section marker, not a change heard by a detector. Select the corresponding pre-sampled map or interval and anchor it to the supplied song position. |
| `host.cue` / scripted interval | A presenter button can open, release or cancel a call. A named trigger can also arm several future beat changes at offsets on the scene or song clock; no further sensing or button presses are needed. |
| `pause` / `resume` / `seek` / `scene.exit` | Freeze and resume with the transport. On seek, select the interval covering the new position without replaying old cheers. On exit or track replacement, discard the old usage's pending work. |

**Example (invented timings):** a page advance starts a new backing section. Its first beat is 0.25 s after the event. Play eight beats at 96 BPM, then switch to 120 BPM at `0.25 + 8 x 60/96 = 5.25 s`. A song-section marker could start the same script instead. If both events describe the same transition, apply it once. New adapters translate host events into the same fields: **scene usage/run, transition ID, action, clock position**. Ignore stale runs and duplicate transition IDs. If a map is missing, flag it in rehearsal; at showtime use only an explicitly authored fallback beat or stay idle. Do not start listening.

**What plugs together:** a stage setup places the focus and audience sections; a camera chooses where we look from and how much of the page we see; each interaction supplies a short response such as listen, answer, nod, pump, clap or jump. Changing the camera must not change who answered. Try an eye-level rear view and a stage-side three-quarter view before building a venue. The [scene inventory](./scene-inventory.md) gives three original combinations and the visual evidence behind them.

**Spend detail where it shows.** Give the nearest people separate head, shoulder, elbow and hand motion. Let a few neighbors influence each other; don't give every spectator a view of everyone else. Farther away, the timing and outline of a group matter more than fingers or eyes. A lightweight first candidate is a single 2D canvas with overlapping depth rows. Keep the people and their cues independent of that drawing choice so the same scene can later be seen in a small 3D venue or across a stadium.

## 5. What success looks like

These are approved acceptance targets, not measured results.

| Signal | Check and target | By when |
| --- | --- | --- |
| The host leads; timing is reusable | Rehearse the same saved map twice with audio sensing disabled. Start it once by page advance and once by a song marker: the same tempo changes land on the same beats. Delay the release by four beats: no coordinated reply during either hold; the section answers within two beats of release. | First cue demo |
| The exchange reads without sound | At least 4 of 5 unfamiliar viewers point out the invitation, the answer and someone who responds differently, without labels. | First visual review |
| The showcase still works | At 390 x 844 and 1280 x 720, the upper 70% stays clear and all host controls work by pointer and keyboard. Reduced-motion mode starts still; hiding the crowd leaves the page unchanged. | First embed |
| A large room stays lightweight | With 500 visible figures at 1280 x 720 on a named integrated-graphics laptop, at least 95% of frame intervals are at most 34 ms over a 60-second run; no crowd media downloads. | First scale review |

## 6. Explicitly out of scope (for now)

No filmed audience, generated video, copied performance, synthetic vocals, song identification, real-time beat sensing, gesture recognition, or simulation of real attendees. One-time sampling of a known track is **in** scope. No navigable 3D venue, stadium seating model, crowd-safety prediction or recording/export tool in v1. A later recorder can consume the same scene and cue history; a movie is not the product.

## 7. Constraints and realities

- **Time and money:** no deadline or budget agreed. Prove one reveal on one host page before investing in venue art. Aim for no paid services or runtime network dependency.
- **Craft:** the first skill to test is readable body language at small sizes, not photorealism. Use original shapes; the videos are references, not assets or training data.
- **Access and trust:** make the decorative layer click-through and outside the focus order. Provide a real pause/hide control, respect reduced motion, avoid flashes, and identify the crowd as simulated, not live audience approval.

## 8. Alternatives considered

| Alternative | Trade-off |
| --- | --- |
| Leave the page bare | The baseline to beat. Prefer it if the crowd distracts from the reveal. |
| Fire confetti or play a crowd loop on click | Cheap emphasis, but no listening interval, neighbor response or quiet hold. |
| Start with a full 3D audience | Useful when moving *through* a venue; an expensive way to find out whether shoulders and hands read at the bottom of a page. |

## 9. Open questions for rehearsal

These are checks on the real host, music edit and devices. Concept approval does not mean they have already been performed.

- [ ] Choose the first real showcase change that deserves an answer, and one that should *not* get one.
- [ ] Rehearse the reviewed beat map against the exact showcase edit; choose which subdivision reads best in the foreground and which non-audio event starts each section.
- [ ] Try the rear and stage-side views on a phone. Decide whether faces earn their screen space.

## 10. Assumptions

- **High risk:** a simulated reaction helps the viewer notice the work rather than telling them how to feel. Compare with the bare page; drop the overlay if viewers miss the reveal.
- **High risk:** the host can distinguish an invitation from its release. If it only signals page loads, rehearse with manual cues rather than cheer at every navigation.
- **Moderate risk:** variations in posture and local timing can suggest hundreds of individuals without hundreds of detailed faces.

## Reviewer sign-off

**Verdict: Approved by the project owner on 2026-12-12.** Reviewer's words: "I have reviewed. I'll take your recommended settings and approve."

- [x] Problem and primary audience confirmed.
- [x] First scene, measurable targets and v1 exclusions accepted.
- [x] Risky assumptions and open questions reviewed.

**Settings accepted for rehearsal:** start with **Your turn** at the showcase edge, looking over the audience's shoulders; use the stage-side three-quarter view to inspect faces. Prepare a beat map once per scene usage. A host event starts or changes the map; only a designated release answers a call. For the specific edits in the [beat study](./beat-study.md):

| Reference | Starting setting | What still needs auditioning |
| --- | --- | --- |
| HERÓP | About 111 BPM; nod on the beat, sway every other beat (about 55.5). | Confirm the first anchor; don't script a tempo doubling. |
| Herhlaup | 120 BPM; half-time motion at 60. | Check the passage near 144 s. The 118.5 BPM estimate is not an approved tempo switch. |
| ENTER VALHALLA | Keep 109 BPM. | Rehearse a later **same-tempo** anchor if the intended movement follows the shifted accent. The measured +230 to +243 ms is not a blanket delay or an exact change point. |

This closes the concept gate in the [Project Startup Guide](https://github.com/Ethical-Tech-CoLab/project-startup-guide/blob/main/templates/CONCEPT-IDEA.md). The [v1 specification](./SPECIFICATION.md) is the next, separately reviewed document.
