# PLAN: Concert Crowd Sim

| Status | Input | Companion | Author / reviewer | Updated |
| --- | --- | --- | --- | --- |
| Approved (stage 3) | [Approved specification v0.1.0](./SPECIFICATION.md) | [Ordered backlog](./BACKLOG.md) | Drafted with Copilot / approved by project owner | 2026-12-12 |

## 1. Approach in one paragraph

Build **Your turn** before building a sampler. Start with a silent exhibit page, a small audience seen from behind and a known beat. Invite the left section, hold four extra beats, then reveal the exhibit: someone should visibly answer, a neighbor should follow, and someone else should keep watching. Try an ordinary **Next** as the counterexample. If the exchange is unreadable or the crowd steals the reveal, change the posing and framing before adding music, cameras or population.

## 2. Technical decisions

| Decision | Choice and reason | Alternative not chosen |
| --- | --- | --- |
| Page and drawing | Static HTML, CSS and native JavaScript modules; one transparent Canvas 2D layer for overlapping depth rows. Keep real controls in the host DOM. This affords hundreds of shapes without making them keyboard stops. | A DOM element per person; a 3D engine before the rear silhouette works. |
| Scene composition | A recipe names separate layout, camera and interaction functions. Seed people and small neighbor groups once. The clock and cues choose their poses; the camera only projects them. | One animation loop that also chooses responders, making a camera cut change who cheers. |
| Time and triggers | One transport position, one reviewed interval map and named event bindings. A frame reads the current phase; adapters pass a run and logical transition ID. | Counting rendered frames, one timer per spectator, or treating every page advance as a release. |
| Beat preparation and storage | In rehearsal only, decode permitted local audio, estimate intervals and anchors, then let the author correct or mark uncertain passages. Save the reviewed map as scene data tied to usage, edit, trim and rate; never store the audio in the map. | A live detector, a server upload, or making the research notebook a product dependency. |
| Delivery and checks | Serve the same static files locally and from the owner's GitHub Pages project site. Use host-owned bindings, no accounts. Use clock-controlled fixtures for timing, a real browser for the embed and people for readability. | A service needing credentials; trusting screenshots to prove cue timing or viewer comprehension. |

## 3. Architecture

```text
Rehearsal: permitted audio or known beat -> candidate map -> author review -> saved usage
Showtime:  named host event -> binding -> active run <- host position + reviewed map
                                           |
                                  section and neighbor responses
                                           |
                                  poses -> camera -> overlay
```

The stage places people and names sections in **stage coordinates**. The interaction selects participants, start times and poses. Switching from rear to stage-side must not reroll the seed or mirror the target section. A viewer's pause/hide affects presentation, not the host clock. A rejected cue or timing map has a reason visible in rehearsal; a drawing failure leaves a usable host page. The embedded entry point must not load the sampler or research assets.

## 4. Repository layout

Layout for the build:

| Location | Purpose |
| --- | --- |
| Root | Approved documents, plan/backlog and eventual run/embedding instructions. |
| `docs/` | Publish only the sample showcase, rehearsal entry point, scene recipes and browser modules. Keep rehearsal sampling separate from the embed. |
| `test/` | Deterministic cue and transport tests, generated click fixtures with known marks, and browser checks. |
| [research/](./research/) | Existing reference measurements; never part of the deployed application. |

## 5. Milestones

| ID | Outcome to demonstrate in under a minute | Coverage |
| --- | --- | --- |
| M0 | Open the sample at its authorized static URL. Show/hide a still, labeled foreground and activate the exhibit control behind it. | US-05; first slice of FR-09 |
| M1 | On a known silent clock, invite, wait, reveal and cancel. A normal advance stays quiet. An observer can distinguish the caller's turn from the audience's. | US-02, US-03, US-05; FR-04, FR-07, FR-09 (first exchange) |
| M2 | Sample a short two-tempo click, review it, then replay without the sampler. Start the same timing script from a page event and a song marker; seek across a pending reply without hearing or seeing a second answer. | US-01, US-02; FR-01, FR-02, FR-03, FR-05, FR-06 |
| M3 | Switch camera mid-reply; swap the stage layout and the quiet/energetic response independently. Show that the same neighbors still answer at the same times across camera views. | US-03, US-04; FR-07, FR-08 |
| M4 | Run the embedded scene offline after loading; operate the host behind it, then show the recorded device, frame-time and silent-viewer results. | All five Must stories; FR-09 and v1 definition of done |

## 6. Sequence and dependencies

The local M0 host is the prerequisite for M1, not the availability of public hosting. M0 itself is not done until its chosen public URL works. M1 establishes run state and stable participant IDs. After that, timing/rehearsal (M2) and poses/projection (M3) can progress independently against the same fixture. M4 needs both.

| Input still needed | Owner and decision point | Work that can proceed without it |
| --- | --- | --- |
| Repository and Pages target | Supplied by the project owner on 2026-12-12: [yorkerhodes3/concert-crowd-sim](https://github.com/yorkerhodes3/concert-crowd-sim) | Publish only the site directory; verify the live URL before closing M0. |
| Real reveal event and a navigation event that must stay quiet (OQ-01) | Showcase author, before the first real embed | Use the sample exhibit's explicit invite, reveal and Next bindings. |
| Permitted exact edit, trim, speed and confirmed anchors (OQ-02) | Music/showcase author, before approving that usage's map | Generated clicks verify sampling. Use the [reference settings](./beat-study.md) as rehearsal guidance, not universal constants or permission to ship media. |
| Target phone, named integrated-graphics laptop/browser and five unfamiliar viewers (OQ-03 and readability target) | Project owner, by M4 measurement; try phone framing at M1 | Exercise fixtures and inspect frame costs locally. Neither substitutes for the release evidence. |

## 7. Environments and deployment

Local: serve the site on loopback under its project subpath. Public: [demo](https://yorkerhodes3.github.io/concert-crowd-sim/) and [method](https://yorkerhodes3.github.io/concert-crowd-sim/method.html). GitHub Actions checks pull requests and publishes only `docs/` from checked `main` revisions. No reference media or analysis notebook is a site dependency.

## 8. Quality bar

A task is ready when its spec reference, inputs and observable result are clear. A task is done when its targeted check passes and the result is reviewed. In particular:

- **Time:** on the 96/120 BPM fixture, check both suggested rates within 1 BPM and anchors within 1/8 beat. Check the scripted boundary at **5.25 s** and next beat at **5.75 s**. Repeat with a delayed frame, duplicate reports, an invalid map and a seek. A passed clock test is not a passed sampler test.
- **Visuals and access:** test at **390 x 844** and **1280 x 720** at peak reach. The upper 70% stays clear; click, tap and keyboard still reach host controls. Reduced motion starts still. Without cue labels, at least **4 of 5** unfamiliar viewers must identify invitation, reply and a different responder.
- **Scale and privacy:** count **500 visible figures**, not 500 offscreen agents. On the named integrated-graphics laptop at 1280 x 720, at least **95% of frame intervals must be at most 34 ms over 60 seconds**. Record browser and device. Check offline replay after load with the sampler disabled, no crowd media downloads and no microphone/camera prompts.

## 9. Risks

| Risk | Trigger | Action |
| --- | --- | --- |
| A release looks like more idle bobbing | In the M1 silent rehearsal an observer misses the handoff | Separate the listening hold from the lift, preserve quiet neighbors and retry before adding detail. |
| An accent or half-time sway is mistaken for a tempo change | The sampled anchor misses the fixture tolerance, or an exact edit has uncertain alignment | Show the candidate for correction or mark it unmetered; allow a same-tempo anchor. Never enable live sensing as a fallback. |
| The public host is unavailable or the crowd is too expensive to draw | No authorized URL at M0, or M4 misses the frame target | Keep the local demo usable without marking deployment done; for slow frames, simplify far poses and remeasure without changing the responder set. |

## 10. Rough effort and schedule

One implementer; estimates include targeted checks, not waiting for permission, equipment or reviewers. No deadline or weekly capacity has been agreed.

| Milestone | Base hours | With 50% buffer |
| --- | ---: | ---: |
| M0: working host and publication | 4 | 6 |
| M1: first readable exchange | 8 | 12 |
| M2: sampling, review, bindings and transport | 16 | 24 |
| M3: motion and interchangeable views | 8 | 12 |
| M4: integration and acceptance evidence | 8 | 12 |
| **Total** | **44** | **66** |

**Actual time and delta.** From plan approval onward, enter each non-overlapping work block once in [effort.csv](./effort.csv), with milestone, UTC start/end and activity. Split at milestone changes and omit idle time waiting for a reviewer or a workflow. Run `npm run effort` after every block. For each milestone and for the project as a whole, report actual time and **overrun = max(0, actual - buffered budget)**. Do not offset an over-budget milestone with an unused milestone's allowance or move the baseline. Explain the cause and mitigation in the backlog when an overrun appears. These are elapsed work blocks, not a reconstruction of earlier research or a billing ledger.

## 11. What we will do if we run out of time

1. Cut extra prop variants, stage decoration and additional music examples.
2. Keep the two required views, layouts and responses; cut additional presets and authoring polish.
3. If a Must or its evidence still doesn't fit, show the partial rehearsal and return to the owner for a scope decision. Do not call it v1 or replace the sampler, accessibility or scale checks with a video.

## Reviewer sign-off

- [x] Milestones, dependencies, estimates and cuts are accepted.
- [x] Every Must has a demo and a verification task in the [backlog](./BACKLOG.md).

**Verdict: Approved by the project owner on 2026-12-12.** Instruction: "Plan is approved. Keep track of delta time used if time exceeds buffer." Implementation can proceed in backlog order. The named repository and Pages demo/method publication are authorized; acceptance tests remain separate.
