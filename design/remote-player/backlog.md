# Backlog: Crowd Pad

**Basis:** [approved concept](./concept-idea.md) and [implementation specification](./specification.md). Build authority: project owner, 2026-12-13. This work does not replace the approved 2D showcase plan.

## First playable slice — implemented locally

CP-01 supplies the slot/pack contract for CP-02 and CP-04. CP-03 supplies their transport and approval boundary. CP-05 exercises all four together. None is a dependency of the ordinary unpaired showcase.

| ID | Deliverable | Ref | Acceptance |
| --- | --- | --- | --- |
| CP-01 | Bank compiler and receiver mixer | P-03, P-04 | Two existing score gestures can overlap on one cast. A single-pad gain/off does not re-anchor another lane. Invalid source slot/action or map fails before arming. |
| CP-02 | Lazy receiver SDK and comparison-room adapter | P-04, P-06, P-07 | Host owns seconds/beat/seed; no pre-pair network calls. Exiting, seeking or replacing the edit invalidates old intents; local transport continues. |
| CP-03 | Single-use rendezvous and verify-before-arm channel | P-01, P-02, P-05 | Two browsers obtain the same fingerprint phrase; code alone cannot play a cue. Reject expired invites, other controllers, wrong pack/run/epoch and malformed commands. |
| CP-04 | Portrait touch bank, gains and master stop | P-03, P-07 | Tap/keyboard access, visible pending/ACK, two simultaneous loops, per-lane off and local/remote Stop. No autoplay. |
| CP-05 | Reproducible smoke test, packet/size checks and instructions | P-01–P-07 | Demonstrate a real RTC channel with the signaling endpoint out of the cue path; check expiry, reconnect, code disposal and byte budgets. Distinguish machine tests from a real venue. |

### Evidence for this slice

- `npm test`: [bank, mixer and broker tests](../../test/pad.test.mjs) cover action/hash drift, host-beat scheduling through a tempo change, stable participation and phase, per-lane fades, unmetered handling, stale state, expiring/cancelled invites and single-use answer retrieval.
- `npm run test:pad`: [real two-peer check](../../tools/check-pad.mjs) with independent desktop and 390 × 844 touch Chrome contexts, not a local-storage or fake-channel test. Code alone left pads disabled; matching words plus receiver approval armed them. After Groove and Left claps, measured raised pixels in the left skyline of the paused cast and no change to the right skyline. Changing gain and stopping left the host's score and transport intact. Native seek/loop reset, re-pair without replay, suspended producer heartbeat and mismatching packs are exercised. No broker requests were made while playing pads. This is not a physical phone, relay or venue trial.
- **Receiver weight:** relative to released comparison build `3ff26e0`, the three already-loaded JS modules increased by **483 bytes**, and the existing compact-layout CSS by **34 bytes** (per-file `gzip -9`, LF source). That is **517 bytes before Pair**. The five lazy modules actually requested through the first cue ACK added **8,529 bytes**, or **9,046 bytes cumulative** versus the 2 KiB / 50 KiB budgets. No new pre-Pair module, stylesheet request, Wasm, library or signaling call. Separately, comparison HTML grew by 408 compressed bytes and the local bank JSON is 355 compressed bytes. The room reuses the already-loaded HERÓP score. These are source-payload measurements, not network latency or total bytes for the existing renderer.
- [Run both roles](../../README.md#play-from-a-second-screen-crowd-pad) and compare the [three permitted native sources](../../overlay-sources.md). The two silent stock clips exercise overlay readability and framing; the stadium recording exercises overlapping arms. None validates beat sync with the exact reference concert.

## Next: field pilot, not another document gate

| ID | Task | Exit evidence |
| --- | --- | --- |
| CP-06 | Run iOS Safari/iPad and Android Chrome against the actual host over trusted HTTPS. | Record device, browser, network and 100 timed taps; measure ACK and beat activation separately, plus ten re-pairs after sleep. |
| CP-07 | Name a venue broker/TURN operator; exercise direct, forced relay and denied paths. | Report selected route, correct recovery and operating limits/costs. No demo secret in the client. |
| CP-08 | Validate private edit identity and operator workflow. | Reviewed local fingerprint/trim/rate and early/middle/late anchors, wrong-edit outcome, 4/5 novice operators complete the 90 s rehearsal. |
| CP-09 | Add the separate live-preset exchange bank and optional performance-to-score recording. | Gate on the host's need; retain explicit call/release and reproducible cue history. Do not equate adding lanes with replacing an entire scene. |

## Later, in order

1. Transparent standalone/OBS output if the host cannot embed the SDK.
2. Exact-origin iframe bridge if owners need isolation.
3. MIDI mapping or Link timing bridge only with a real device/use case; MIDI 2.0 UMP is not the default cue protocol, and Link does not carry our lane state.
4. Privileged extension/native overlay only for a managed deployment; no hiding third-party players. See the [cross-project backlog](../../BACKLOG.md).

## Blockers and records

The physical equipment, guest operators, venue network and production signaling origin are not supplied. The venue operator owns CP-06/07; the showcase author and guest operators own CP-08. They do not block local rehearsal. Record failures with the two roles, transport position and expected state; do not retain SDP, tickets, private media or IPs as test evidence. Track elapsed work in the [project ledger](../../effort.csv) without double-counting the parallel footage study.
