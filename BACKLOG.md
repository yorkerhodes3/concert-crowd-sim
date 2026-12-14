# BACKLOG: Concert Crowd Sim

| Status | Input | Current milestone | Last groomed |
| --- | --- | --- | --- |
| Active under approved plan | [Approved v0.1.0 specification](./SPECIFICATION.md) and [plan](./PLAN.md) | M1: first readable exchange; M0 published | 2026-12-13 |

## How to read this file

Hours are base estimates for one sitting; the [plan](./PLAN.md#10-rough-effort-and-schedule) adds the buffer once. Record actual work in the [effort ledger](./effort.csv); `npm run effort` shows overrun against those original budgets. Only M0 and M1 are in **Now**. Task order is priority, not an instruction to wait on unrelated work.

## Now - working host and first exchange

| ID | Milestone / task | Ref | Hours | Status | Acceptance |
| --- | --- | --- | ---: | --- | --- |
| T-005 | M1: Rehearse the reveal with viewer controls and no sound | FR-04, FR-09 | 3 | in progress | **Given** that exchange at both specified viewport sizes, **when** a viewer pauses, hides or resumes it, **then** the host still advances and no missed cheer replays. With reduced motion the scene starts still. Record what a first observer read as the invitation and reply; the human observation is still outstanding. |

## Next - complete the approved v1

The separately authorized [Crowd Pad backlog](./design/remote-player/backlog.md) owns the remote instrument. Its next gate is a physical-phone rehearsal, not another design approval. The [native-source study](./overlay-sources.md) supplies three legal-to-test alternatives while a permitted exact HERÓP file remains unavailable.

| ID | Milestone / deliverable | Ref | Hours | Demonstrate or measure |
| --- | --- | --- | ---: | --- |
| T-006 | M2: Establish map identity and validation | FR-02 | 2 | Compare usage, edit, trim and rate. Reject overlapping, reversed or nonfinite intervals and nonpositive BPM; surface the reason. Missing or stale maps use only an authored fallback or idle. |
| T-007 | M2: Sample clean clicks into candidate intervals | FR-01 | 4 | Use a known steady click and a 96/120 BPM recording with marked beats. Produce one interval for the former and both rates within 1 BPM and anchors within 1/8 beat for the latter. |
| T-008 | M2: Review, correct and save the exact usage's map | FR-01, FR-02 | 3 | Show pending/error states, correct an anchor, mark a passage unmetered and replay the saved result twice without sampling. Failure must not overwrite the last reviewed map. |
| T-009 | M2: Schedule intervals from the host position | FR-03 | 2 | The comparison sampler verifies the 0.25/5.25/5.75 s fixture. Bind that same timing map to a real showcase's page advance and song marker; neither should replay missed cues. |
| T-010 | M2: Bind page, song and manual transitions | FR-03, FR-05 | 3 | Start the same script by page or song marker. Apply duplicate IDs once, reject stale runs/unknown targets visibly in rehearsal, and re-anchor without releasing a call. |
| T-011 | M2: Handle the transport lifecycle | FR-06 | 2 | Reference media lifecycle is exercised in the comparison room. Verify a real showcase's page transition preserves soundtrack phase and an exited usage cannot deliver a stale reply. |
| T-012 | M3: Compose the energetic and quiet poses | FR-07 | 3 | Show sways, nods, pumps, claps and a jump with dip and landing; contrast an excited response with a smile or hand to chest. Keep individual stance and local group influence consistent. |
| T-013 | M3: Swap camera, stage and response independently | FR-08 | 3 | Compare responder IDs/times before and after a camera switch mid-reply. Swap showcase edge for runway, then raised arms for a quiet response without editing the cue script. |
| T-014 | M3: Draw near and far groups at different detail | FR-07, FR-08 | 2 | Keep all 500 figures visible in the scale fixture. Changing detail must not change who answers or when. |
| T-015 | M4: Verify the embed on both viewports | FR-09 | 2 | At 390 x 844 and 1280 x 720 test peak reach, pointer/touch/tab, disclosure and reduced motion. A drawing failure leaves the bare page usable and reports the reason to the author. |
| T-016 | M4: Run the silent visual review | US-03, FR-04, FR-07 | 2 | Record aggregate results for five unfamiliar viewers with cue labels off; at least four must identify the invitation, reply and one different responder. Rework/retest if missed. |
| T-017 | M4: Measure the frame budget | US-03, US-05 | 2 | Record device/browser and frame intervals for 500 visible figures at 1280 x 720 on the named integrated-graphics laptop. At least 95% must be at most 34 ms over 60 seconds. |
| T-018 | M4: Hand off an offline-capable sample | US-01, US-02, FR-09 | 2 | Document running and embedding the sample, its non-audio bindings and how to remove the usage. After load, disconnect the network and replay with sampling disabled; verify no crowd media or device permission requests. |

## Later - not needed for v1

Extra prop variants and scenic presets can wait. A navigable small venue, stadium and optional recording/export belong to a future scope decision; none is a dependency of the first reveal.

| ID | Follow-up from the [comparison study](./score-study.md) | Ref / acceptance |
| --- | --- | --- |
| T-027 | **2D first:** persistent phone/cup occupancy and paired shoulder contact, then a human review of the exact edit's cue phase. | FR-07: an occupied hand stays on its prop through the 1:16 passage; a linked pair can lean without losing contact at 1:54. Record timestamped onset and exit observations. |
| T-028 | **After the 2D study is accepted:** replay the same score and seed in a small 3D venue with authored rail, stage-side and wide camera positions. | FR-08: at identical media times, camera changes preserve responder IDs, pose phase and fades. Compare framing and occlusion separately from movement; stadium-scale work remains later. |
| T-032 | Remote receiver, rank 2: standalone browser/OBS overlay for a showcase that cannot change its code. | After the SDK pilot, pair a transparent browser source; demonstrate local stop and document how to establish timing when the underlying app exposes no clock. |
| T-033 | Remote receiver, rank 3: opt-in iframe for a host that needs isolation. | Prototype only with a willing host: exchange playhead and cue messages with a named origin, preserve host click-through and work under its framing policy. |
| T-034 | Remote receiver, rank 4: extension or native companion for managed kiosks or hardware. | Park unless a pilot requires OS-level overlay or device ports. Establish permissions, deployment cost and mobile coverage before implementing. |

## Blocked

The T-002 publication blocker was removed on 2026-12-12 by the owner naming the repository and choosing GitHub Pages.

## Done

The [concept](./concept-idea.md#reviewer-sign-off), [specification](./SPECIFICATION.md#reviewer-sign-off) and [plan](./PLAN.md#reviewer-sign-off) were approved on 2026-12-12.

| ID | Delivered | Ref | Evidence (2026-12-12) |
| --- | --- | --- | --- |
| T-001 | M0: Local sample exhibit and click-through crowd | FR-09 | [Browser check](./tools/check-browser.mjs): center of the Next control is inside the transparent band and reachable; top 70% clear at both specified sizes. |
| T-002 | M0: Checked static Pages publication | Infrastructure | [Deployment run](https://github.com/yorkerhodes3/concert-crowd-sim/actions/runs/49034848815) succeeded. The [live rehearsal](https://yorkerhodes3.github.io/concert-crowd-sim/) passed the browser checks at both sizes; the [method](https://yorkerhodes3.github.io/concert-crowd-sim/method.html) and module returned 200, the research notebook path 404. |
| T-003 | M1: Invite, Reveal, Cancel and ordinary Next | FR-04, FR-05 | [Cue checks](./test/cues.test.mjs): held/cancelled calls do not reply; only the first matching release is consumed. |
| T-004 | M1: Seeded, staggered left-section reply | FR-04, FR-07 | [Cue checks](./test/cues.test.mjs): leaders precede followers, unaddressed spectators and watchers stay quiet, and the reply settles. |
| T-019 | M3: Owner-requested traveling wave | FR-07, FR-08 | [Cue checks](./test/cues.test.mjs): the crest reflects at both ends, can change pace mid-return without jumping, and leaves watchers out. |
| T-020 | M3: Owner-requested side-to-side chant | FR-07, FR-08 | [Cue checks](./test/cues.test.mjs): either side can lead; only one chants at a time, the other answers after four beats, and the center doesn't join. |
| T-021 | M3: Vary hand gestures and slow the wave's return | FR-07 | [Cue checks](./test/cues.test.mjs): neighbors differ in reach, hands and reaction delay; fewer join the slower return. Changing pace preserves their current lifts. |
| T-022 | M3: Enlarge the rehearsal without resetting it | FR-08, FR-09 | [Browser checks](./tools/check-browser.mjs): native full screen and expanded-tab fallback enlarge the crowd and keep the same paused wave, controls and exhibit through exit. |
| T-023 | M3: Eight performer-cued movements, including live direction and two kinds of gathering | FR-05, FR-07 | [Performer cue study](./scene-inventory.md#performer-cue-study) separates within-shot motion from edited associations and authored extensions. [Choreography checks](./test/choreography.test.mjs) exercise articulated limbs, beat variation, moving targets, and local floor travel. |
| T-024 | M3: Project the same stage-space poses from rear and raised floor views | FR-08 | [Browser checks](./tools/check-browser.mjs) switch cameras on a frozen gathering and recover the same pose. The [3D rig example](./README.md#using-the-eight-poses-in-a-3d-scene) uses metre-scale coordinates without the demo renderer. |
| T-025 | M2: Reusable full-edit score and shared reference clock | FR-03, FR-06 | [Score tests](./test/score.test.mjs) exercise clip envelopes, tempo/phase changes, deterministic seeks and the full loop seam. [Comparison browser checks](./tools/check-comparison.mjs) exercise native files/URLs, passage loops, edits and recovery. No claim that a general beat sampler is implemented. |
| T-026 | M3: Side-by-side 2D choreography and control audit | FR-07, FR-08 | [HERÓP study](./score-study.md) compares early, middle and late landmarks, records mixer corrections and separates reference observations from authored filler. |
| T-029 | Signed Crowd Pad concept and the SDK-first pairing spike | Companion [specification](./design/remote-player/specification.md) | [Two-browser test](./tools/check-pad.mjs): a touch producer layers two pads on the existing cast over WebRTC; local approval, media clock and Stop remain on the host. Signaling is opt-in. |
| T-030 | M2: Comparison monitor with a composited native-video foreground | FR-06, FR-08 | [Player checks](./tools/check-comparison.mjs) compare real output pixels, control opacity and stage visibility, preserve letterboxing and the original media/canvas, and leave YouTube unobstructed. |
| T-031 | M2: Full-screen musical ticker, marked notes and live envelope controls | FR-02, FR-06 | [Player checks](./tools/check-comparison.mjs) verify playing and paused edits, pinned cue identity, conflict rejection, note time at capture, JSON round-trip and full-screen exit. |

## Bugs

Record a failing task or requirement, reproduction steps and the expected result here when an issue is found.

## Questions for the reviewer

The [open questions in the specification](./SPECIFICATION.md#12-open-questions-carried-forward) remain assigned to the host/music author and project owner. Use the sample exhibit and clean clicks until the real reveal, permitted edit and anchors are supplied. Name the phone and benchmark laptop/browser before reporting release results.

## Grooming and sign-off

Keep the first eligible task at the top; move completed work with its evidence, not just its code. Record an owner and unblock condition for any new blocker.

The project owner approved the [implementation plan](./PLAN.md#reviewer-sign-off) on 2026-12-12. This is its working task list, not a declaration of v1 completion.
