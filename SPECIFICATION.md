# SPECIFICATION: Concert Crowd Sim

| Status | Version | Basis | Author / reviewer | Updated |
| --- | --- | --- | --- | --- |
| Approved (stage 2) | 0.1.0 | [Approved concept and settings](./concept-idea.md#reviewer-sign-off) | Drafted with Copilot / approved by project owner | 2026-12-12 |

## 1. Summary

A showcase page is the stage; a code-drawn audience occupies its lower edge. The first scene, **Your turn**, lets the presenter invite the left section, hold the reveal as long as needed, then release a visible reply. The prepared beat sets the timing of the reply; it never decides that the audience should cheer.

## 2. Goals and non-goals

- **Must:** demonstrate one silent reveal on a working host page, reusable beat maps for musical scenes, local responses between neighbors, and independently selectable interactions, camera and stage layout. Start with the rear eye-level view; offer the stage-side three-quarter view without interrupting the exchange.
- **Must not require:** video, a performer model, live audio sensing, a microphone, accounts, or network access during the scene. The [shot cards and scene recipes](./scene-inventory.md#crowd-shot-cards) guide original movement; they are not assets to ship.
- **Not v1:** recognizing songs or singer gestures, synthesizing voices, a navigable 3D venue or stadium, predicting real crowd behavior, recording/exporting movies, or a general-purpose scene editor. If time is tight, cut extra scenic art and prop variants before cutting the cue, timing or accessibility checks.

## 3. Users and permissions

| Role | Can | Cannot |
| --- | --- | --- |
| Showcase author, in rehearsal | Select a permitted backing edit or known beat; sample, correct and approve a map; bind host events and preview scenes. | Collect viewer audio or publish an unreviewed estimate as a reviewed map. |
| Presenter or host page | Start approved scene usages, send named cues and report transport positions; the presenter may also cue manually. | Overrule a viewer's pause/hide setting or change the saved map by sending a cue. |
| Viewer | Use the showcase normally and pause, resume, hide or show their own audience. | Edit the map, control other viewers, or trigger a reply merely by scrolling. |

These are capabilities of the rehearsal and presentation surfaces, not account types.

## 4. User stories

| ID | Story | Priority |
| --- | --- | --- |
| US-01 | As an author, I want to sample a beat once for an exact edit and reuse the reviewed result, so the page need not listen during a show. | Must |
| US-02 | As a presenter, I want the crowd to wait for my cue and follow my place in the show, so I can hold, skip or repeat a reveal. | Must |
| US-03 | As a viewer, I want to distinguish the first responders from the listeners, so I can follow the exchange with sound off. | Must |
| US-04 | As an author, I want to change the viewpoint, layout or response independently, so I can reuse a scene without rewriting its timing. | Must |
| US-05 | As a viewer, I want to pause or hide the crowd independently, so I can use the showcase without stopping the presentation. | Must |

## 5. Functional requirements

| ID | Requirement / story | Acceptance criterion |
| --- | --- | --- |
| FR-01 | Prepare and review a map (US-01). | **Given** a test recording with clean 96 and 120 BPM passages and marked first beats, **when** the author samples it once in rehearsal, **then** both rates are within 1 BPM of the known values and each anchor within 1/8 beat of its mark. A steady click needs only one interval. The author can correct a rate or anchor, mark an unmetered part, and replay the reviewed map twice with sampling disabled. |
| FR-02 | Bind timing to its exact use (US-01). | **Given** a reviewed map, **when** the edit, trim or playback rate changes, **then** rehearsal identifies the mismatch and requires review. Playback uses only an explicitly configured fallback beat or stays idle; it never silently guesses a tempo. |
| FR-03 | Run scripted intervals from one clock (US-01, US-02). | **Given** the example first beat at 0.25 s and eight beats at 96 BPM, **when** a page advance or a song marker starts the same script, **then** its 120 BPM interval begins at 5.25 s and its next beat is at 5.75 s in either run. A frame delayed past the boundary uses the new phase; it does not emit a burst of missed beats. |
| FR-04 | Keep the call separate from the reply (US-02, US-03). | **Given** `call(left)` and a metered scene, **when** the presenter holds four extra beats, **then** the left section listens without answering. **When** the bound exhibit reveal releases it, the first participants answer within two beats, a neighbor follows, and some people keep watching. Cancel instead of releasing: no reply. An ordinary page advance is not a release. |
| FR-05 | Accept several non-audio cue sources (US-02). | **Given** page, song-marker and manual adapters, **when** two report the same transition in the same run, **then** its actions occur once. Binding another named host event to that action needs no change to the map or audience motions. A same-tempo marker realigns the beat without releasing a call. Unknown targets and stale runs leave the crowd unchanged, with the reason visible in rehearsal. |
| FR-06 | Follow transport without replaying history (US-02). | **Given** a pending reply or tempo change, **when** the host pauses, resumes, seeks across it, changes track or exits, **then** the crowd follows the transport rules in section 8. In particular, seeking past a reply does not perform it, and an exited run cannot cheer on the next page. |
| FR-07 | Make energy and emotion readable (US-03). | **Given** a repeatable crowd seed, **when** the author rehearses a pulse, an accent and a quiet reveal, **then** the pulse shows independent sway and head bobs; an accent can produce brief elbow-led pumps, claps or jumps with a dip and landing; a quiet reply can be a smile, hand to chest or occasional eye wipe. At least one nearby spectator stays low-motion. Responses settle at the end of their authored duration or on `settle`. |
| FR-08 | Separate the stage, camera and interactions (US-04). | **Given** the same seed and cue history, **when** the author switches from rear to stage-side mid-reply, **then** the same people answer at the same times. A runway focus layout can replace the showcase-edge layout without changing the cue script; a quiet response can replace raised arms without changing either layout or camera. |
| FR-09 | Leave the host in control (US-05). | **Given** a host control behind the crowd, **when** a viewer clicks, taps or tabs to it, **then** it still works. With reduced motion enabled the audience starts still. Pause or hide affects only the decoration; resuming motion rejoins the current host position without replaying missed cheers. |

## 6. Screens / interface

| Surface | Normal use | Empty / loading | Error and recovery |
| --- | --- | --- | --- |
| Author rehearsal | Preview the simulated crowd over a sample exhibit. Select a scene and view; sample or enter a beat; inspect interval, anchor and review status. Try **Invite left**, **Reveal**, **Cancel**, or ordinary **Next**. Show the last cue, its target and whether it was applied. | With no backing selected, offer a known beat or a silent scene. While sampling, show that review is pending; do not activate candidate intervals. | Identify the edit, interval or binding that failed and why. Allow correction and re-review without overwriting the last reviewed map. |
| Embedded showcase | Show the host content above a transparent foreground. Label it **Simulated audience**; keep operable pause/hide controls outside the decorative layer. Only the host's designated reveal releases a reply. | With no active scene, or while it initializes, the bare showcase remains usable. With a valid scene but no cue, show idle motion or the baseline pulse, not a cheer. | Missing timing follows FR-02. If the scene cannot draw, remove the decoration, leave host navigation intact, and report the failure to the author; don't show an error panel over the exhibit. |

## 7. Data model

| Record | Required information | Use and lifetime |
| --- | --- | --- |
| Scene recipe | Stage layout with named focus points and audience sections; camera; selected interactions and durations. | Authored once, reusable. Left/center/right are sections of the stage, not of the current camera image. |
| Scene usage | Usage ID, recipe, crowd seed, clock source, event bindings. For music: edit/version, trim in/out and playback rate. Optional: explicit fallback beat and anchor. | Identifies this use of the scene. A binding maps a host event to an action or a script of actions with clock offsets. The seed fixes individual variation, not universal participation. |
| Beat map | Usage and source identity, review status, ordered intervals. Each interval has a start and end and is either unmetered or has a positive BPM and beat anchor. | Author can correct and replace the map. A section can supply a new anchor at the **same BPM**. The map contains no source media. |
| Run and cue | Run ID, usage ID, current clock position; each logical transition has an ID, action(s) and a section when targeted. | Temporary: current interval, open calls, active responses, applied transition IDs and the last cue result. Exiting clears them. Viewer pause/hide is separate from the host transport. |

Map times are seconds since trim-in **at the rehearsed rate**: for music, `(media position - trim in) / playback rate`; for a silent scene, unpaused scene seconds. A triggered script uses offsets from its named start on that clock. Intervals include their start and exclude their end. Keep only the reviewed settings with the author's scene; removing that usage removes its map and bindings. No viewer identity, recordings or cue history are uploaded.

## 8. Business rules and edge cases

| Event or condition | Expected behavior |
| --- | --- |
| `scene.enter`, `page.advance` | Select the bound usage. If the same soundtrack continues, use its current position; don't restart at beat one. Only a binding that explicitly includes `release(section)` answers the matching call. |
| `song.change`, `song.section` | A new track invalidates the old run and its pending actions. A section marker on the same track can select or re-anchor an interval. Apply timing before response actions if both belong to one transition. |
| `host.cue`, scripted offsets | `call` opens a listening section; `release` consumes its open call once; `settle` cancels or ends it. A release to an unopened section does nothing. An explicit `accent` can prompt a short movement without pretending an audience reply took place. |
| Duplicate, stale or malformed input | Apply a transition at most once per run, even across adapters. Ignore duplicates and stale runs; identify rejected or invalid bindings in rehearsal. A deliberate replay starts a new run. |
| `pause`, `resume`, `seek`, `scene.exit` | Freeze show time during a transport pause. On resume use the current phase. On seek, select the interval at the destination, clear transient calls/replies and skip past actions; future interval boundaries still apply. Exit discards all pending work. A viewer pausing only the decoration does not pause the show. |
| Missing, overlapping or uncertain timing | Reject nonfinite times, reversed/overlapping intervals and nonpositive BPMs in rehearsal. In a gap or unmetered passage, keep idle motion without beat-driven gestures unless a fallback was authored. No detector starts at runtime. |

**Reference music:** use the [approved rehearsal settings](./concept-idea.md#reviewer-sign-off), not global constants in the audience motions. HERÓP's half-time sway does not require a second tempo. Herhlaup's late estimate is a review marker, not an automatic switch. For ENTER VALHALLA, keep 109 BPM and place a phase anchor only after audition; neither 96 s nor a fixed +240 ms offset is prescribed. The [study](./beat-study.md) distinguishes observations from those decisions.

## 9. Non-functional requirements

| Quality | V1 acceptance target |
| --- | --- |
| Framing and access | At 390 x 844 and 1280 x 720, leave the upper 70% free of crowd drawing even at peak reach. Verify host controls at the bottom as well as the top. Decorative figures are outside keyboard focus and the accessibility tree; controls have accessible names. No flashing effects. |
| Readability | In a silent run without cue labels, at least 4 of 5 unfamiliar viewers identify the invitation, the reply and a person responding differently. Keep the simulated-audience disclosure visible. |
| Scale | At 1280 x 720 with 500 visible figures, at least 95% of frame intervals are at most 34 ms over a 60-second run on a named integrated-graphics laptop. Record the device and browser. Far figures may have less detail; lowering detail must not change who answers. |
| Privacy, cost and availability | After the local host and scene are loaded, rehearse and replay without network access or paid services. No crowd media downloads, telemetry or camera/microphone permission prompts. |

## 10. External dependencies

| Input | Needed for | If absent |
| --- | --- | --- |
| Host page and its named events/transport position | Integration with an actual showcase or song | Use explicit presenter controls and a silent scene clock in rehearsal. Do not infer reveals from scroll or sound. |
| An author-supplied, permitted backing edit | Sampling that particular recording, **only in rehearsal** | Enter a known beat for a silent scene or mark it unmetered. The reference videos and research notebook are not runtime dependencies. |

## 11. Definition of done (for the whole v1)

- [ ] Demonstrate every Must story against its FR criteria, including a held reveal, ordinary navigation, cancellation, duplicate triggers and seeking.
- [ ] Deliver a runnable sample showcase and embedding instructions. Replaying a saved map works with sampling disabled and the network disconnected.
- [ ] Record the silent viewer review, safe-area/accessibility checks and named-device frame-time result against section 9. These are future checks, not results of concept approval.

## 12. Open questions carried forward

| ID | What remains to confirm | Owner / needed by |
| --- | --- | --- |
| OQ-01 | Which real exhibit emits the invitation and completed reveal, and which navigation event must stay quiet? Use the sample exhibit until the host supplies those event names. | Showcase author / first real embed |
| OQ-02 | What exact edit, trim, speed and audible anchors will the first musical scene use? Audition the first beat and any candidate late marker; keep the accepted starting tempos unless the edit warrants a change. | Music or showcase author / before approving that usage's map |
| OQ-03 | On the target phone, does the stage-side view earn its space compared with the rear view? Provide the phone and name the integrated-graphics laptop/browser for the scale check. | Project owner / first visual and scale review |

## Reviewer sign-off

- [x] Stories, acceptance criteria, screen states and data are sufficient for the first rehearsal.
- [x] Timing, trigger and fallback rules match the approved concept.
- [x] Scope and targets fit the available time, hardware and budget.

**Verdict: Approved by the project owner on 2026-12-12.** Reviewer's words: "specification is approved". This approves v0.1.0, not completion of its v1 acceptance tests. The [plan](./PLAN.md) and [backlog](./BACKLOG.md) now go to their own review before implementation.
