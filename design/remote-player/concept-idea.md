# CONCEPT-IDEA: Crowd Pad, a remote player for a browser showcase

| Field | Value |
| --- | --- |
| Status | **Approved by the project owner** |
| Author | Project owner's brief, drafted with Copilot |
| Reviewer(s) | Project owner; guest-operator usability trial remains a pilot check |
| Created / last updated | 2026-12-13 |

This is a companion to the [approved crowd concept](../../concept-idea.md), not a change to it. Structure: [Project Startup Guide concept template][template].

## 1. One-sentence pitch

Crowd Pad lets a presenter play the crowd from a phone like a drum pad, so a wave, clap or quiet moment lands on the big screen without covering the exhibit with controls.

## 2. The problem

Reaching for on-screen controls interrupts the reveal; a fixed cue sheet cannot wait for the room. Two players running the same song may not share a beat or even an edit. Evidence: the [rehearsal desk](../../README.md), [comparison study](../../score-study.md) and owner's brief, not yet a user test.

## 3. Who it is for

| Audience | What matters | How they find it |
| --- | --- | --- |
| Presenter or student producer | Eyes on the room; one-thumb cues and a dependable stop | Scan the showcase's pairing card |
| Showcase author / decision maker | One small integration, no required account or paid service | Copy an embed example into a rehearsal page |
| Viewer | See the work, use its controls, reduce or hide motion | The existing showcase; nothing to install |

## 4. The idea

**A day in the life.** The laptop displays **Pair a pad**. Scan or type its code on the phone, compare pairing words, then accept on the laptop. On a portrait 2×4 bank, tap *Groove* to latch it, then *Left claps* to layer a four-beat loop on the next beat. Drag the clap fader, or tap its lit pad to fade just that lane. **Stop pads** clears remote lanes without stopping the film. Use ≥48 CSS-pixel targets, *queued / playing / off* text, keyboard controls and numeric gain.

**Two banks, one cast.** At the [inspected revision][sim], `your-turn`, `catch-the-beat` and `the-entrance` are [JS presets](../../docs/crowd/presets.js), not JSON messages. A live bank wraps [`mountCrowd`](../../docs/crowd/overlay.js), `setPreset(id)` and `cue(action, options)` (e.g. `call`, `release`, `wave`, `chant`, `settle`). Release needs an open call; exchanges replace one another. Pause/hide affect drawing, not the clock. A score bank uses [v1 JSON](../../docs/scores/herop.json), [`compileScore(raw)`, `scoreFrame(score, seconds)`](../../docs/crowd/score.js) and [`scoreView(canvas, seed)`](../../docs/crowd/score-view.js). Overlapping timed cues already have sections, optional rows, strength, share and fades. The proposed mixer keeps each clip's phase, gain and seeded participation on one cast; four calls to `cue()` are not four lanes.

**One pad, two kinds of JSON.** A local `left-claps` loop at 120 BPM uses an ordinary **score v1 cue** (seconds):

```json
{"start":0,"end":2,"action":"overhead-clap","section":"left","strength":0.8,"fadeIn":0.2,"fadeOut":0.3}
```

The phone sends **intent**, not that sheet. Proposed wire envelope:

```json
{"wire":1,"type":"lane.set","run":"show-7","epoch":3,"seq":17,"pack":"A","lane":1,"clip":"left-claps","mode":"loop","gain":0.75,"grid":"nextBeat"}
```

`A` is a handle bound at hello to a SHA-256 digest covering the manifest, score/clip bytes, presets and tempo map. Negotiate wire major, score versions and supported actions. On mismatch, name the problem; don't arm. Edit/import locally, run `compileScore`, switch revisions between takes; invalid edits leave the good take intact.

**One clock: the receiver's.** Use pausable elapsed time in silence; for a permitted local video/song, use the media's actual position, pause/stall and rate, as in the [comparison transport](../../docs/compare/room.js). Check the exact edit's local fingerprint, trim, duration and early/middle/late anchors; save a reviewed tempo/phase map once. Automatic analysis is not shipped. Wrong edit? Offer explicit silent/manual mode, not false sync. The receiver schedules `nextBeat` on receipt and acknowledges effective position/revision; the phone only mirrors. Reject beat launches during `bpm:null`; offer an explicit unquantized cue. Bars need authored meter. Seek/edit swap clears pending and live pads; resample a seek or passage wrap without replaying old hits.

**Pairing is not the data path.** A replaceable HTTPS/WSS broker reserves the code and exchanges offers, answers and ICE candidates ([WebRTC][rtc]). One reliable, ordered [data channel][data] (SCTP over DTLS) carries cues, ACKs and snapshots. STUN discovers an address; NAT, firewalls or guest isolation can still block a direct path. Optional operator-provided TURN relays encrypted traffic. Show *direct / relayed / disconnected*. [Pages][pages] serves static UIs, not signaling or TURN. Self-host the broker or disclose a public PeerJS rehearsal broker (no SLA). Manual two-way offer/answer with candidates can replace signaling infrastructure, **not** provide short-code lookup or bypass blocked routes. Keep local controls; no paid backend required.

**Recovery.** Deduplicate `(run, epoch, seq)`; send desired state, not toggles. Coalesce faders. On disconnect or heartbeat timeout disable pads and fade remote lanes; local score/media continue. After a phone sleeps or reconnects, use a fresh epoch and apply a host snapshot (pack, seed, revision, accepted sequence, clock/loop anchors and lane states/gains) **before** enabling input. Never replay missed taps. Host reload starts a new run.

## 5. What success looks like

Proposed acceptance checks, **not measured results**:

| Signal | How we measure it / target | By when |
| --- | --- | --- |
| A newcomer can perform | 4 of 5 first-time operators pair, layer two pads, change one gain and stop it without help in 90 s; try iPhone/iPad Safari and Android Chrome against a laptop. | First rehearsal |
| Cues land predictably | On named foreground devices/LAN, 100 taps: p95 tap→ACK ≤150 ms measured on phone; p95 lane activation ≤50 ms from acknowledged beat measured on host (not counting deliberate grid wait or artistic fades). | Two-device spike |
| Recovery is safe | Ten pause/seek/rate/loop checks agree with local sampling. Ten rejoins match the host ≤2 s **after channel open**; no replay. Wrong hash/version, invalid gain, expired code and blocked ICE cause zero remote state changes. | Before pilot |
| Showcase stays light and usable | Cold-cache budget above the same host without the receiver: **≤2 KiB before Pair; ≤50 KiB cumulative through the first cue ACK** (sum per-file `gzip -9` sizes for added production JS/CSS/Wasm, including the default signaling client and dependencies). Under a Pages prefix, verify touch/keyboard, reduced motion and offline hide/stop; zero media/account data from the pad or pre-pair broker calls. | First embed |

## 6. Explicitly out of scope (for now)

No media streaming/upload, mic, system audio capture, live beat detection, audio mixing, navigation, multi-operator control or cloud editor. No hardware, extension or native install required. No guarantee of sample accuracy or off-LAN connectivity.

## 7. Constraints and realities

- **Time/money:** no budget or deadline agreed. Start with two devices and one owned page; price TURN bandwidth before offering a relay.
- **Page contract:** lazy ES module, relative assets, scoped click-through canvas, host clock/catalog adapter, `dispose()` for listeners/peers/rendering. Respect CSP, reduced motion and local pause/hide. Disclose “simulated audience”; never force autoplay.
- **Trust:** cryptographically random single-use code (e.g. 8 characters, 2-minute expiry), attempt limits, one controller, host approval after comparing a fingerprint-derived phrase. Code ≠ authorization. Reject wrong run, unknown types/IDs, bad ranges or excessive traffic before dispatch (proposed: 1 KiB cue, 8 KiB snapshot, ≤20 fader updates/s). No arbitrary method calls or URLs.
- **Privacy:** no media, reference URLs, filenames, account credentials or keys in cues, pairing links or logs. Signaling carries temporary ICE parameters; peers/services may learn IPs. Provision ephemeral TURN credentials separately over HTTPS, never in Pages. Expire rooms; no recording/analytics by default.

## 8. Alternatives considered

**Rank receivers by what the showcase owner can change:**

| Rank | Receiver | Trade-off |
| --- | --- | --- |
| 1 | Embedded SDK | One host edit buys direct stage/clock access and local override. Existing desk is the no-network baseline. |
| 2 | Standalone / OBS overlay | No exhibit edit; good for projection/compositing. Own clock; cannot read another tab's player. |
| 3 | Opt-in iframe | Isolated styling; needs host sizing/frame policy and exact-origin/source-checked `postMessage` for clock access. Don't intercept stage input. |
| 4 | Extension / native companion | Managed kiosks or hardware only: installation, permissions, mobile coverage and maintenance. No sandbox/DRM bypass. |

**Why JSON?** [UMP][ump] carries MIDI 1.0/2.0 messages, not our clip names, leases or snapshots. Sending UMP bytes over WebRTC would still require an app mapping, not create a standard [Network MIDI 2.0 UDP port][netmidi]. A later adapter can map Note On 36 → `left-claps`, CC1 → gain with soft takeover. [Web MIDI][webmidi] exposes device-message bytes with permission and [uneven support][compat]; don't assume native UMP or raw UDP in a page.

**A shared beat is not video timecode.** Classic [Ableton Link][link] aligns tempo, beat boundaries and phase; beat 1 on one device can be beat 9 on another. Opt-in Start/Stop Sync (v3+) shares play/stop intent, not song position. Separate [Arrangement Sync][link-arrangement] shares an **arrangement beat** only between peers that support and enable it; enabling it also enables Start/Stop Sync. Its switch exists in the [5.0b3 SDK][link-beta], not [4.1.1][link-stable]. Neither mode publishes a browser video's `currentTime` or carries pad cues. A native bridge could time a silent show; in media-follow mode the receiver's local player stays authoritative.

**Public precedents checked in source** (not claims that a hosted service was tested):

- **War Games:** [easy pairing][war] passes seed/start epoch in a URL; peers run a deterministic timeline with coarse HTTP `Date` correction. Its short code uses [HTTP room storage][war-server]: leader POST, follower GET-polls (~1 s), newer revision wins. Borrow revision handling, not polling for live pads. Neither path is WebRTC.
- **Lola's games:** [Ethical Sourcing][lola-ethical] maps a four-letter code to a PeerJS host ID: guest `act` → host, host `state` → guests. [Policy Leadership][lola-policy] likewise has four-letter rooms, a browser host, reliable JSON data channels and reconnect, with [configurable broker/ICE][lola-config]. [PeerServer signals][peer]; separately, a `/healthz`-detected Node server uses WebSockets **instead**. Borrow the host model, not large snapshots or queued-input replay.
- **CrowdDeck:** [venue HTTP sessions/WebSocket][venue] are separate from MIDI. JS implements [mapping/learn][mapping], [MIDI-CI Property Exchange/auto-mapping][ci] and a [24-PPQN clock][clock] against [fake ports][ports]—not proven native UMP, network MIDI or hardware timing. [Wireless MIDI research][wireless] recommends Link; [MID-5 is on hold][mid5], not an implemented Link bridge.

## 9. Open questions

**Approved direction; execution order is in the [Crowd Pad backlog](./backlog.md):**

1. **Paper rehearsal:** choose one edit and two pads; compare against the existing desk; assign Stop.
2. **Loopback SDK:** one preset and two overlapping v1 clips; test hashes, duplicates, unmetered passages and per-lane fades.
3. **Two devices:** add code pairing, approval, ACK/snapshot and loss UI. Measure direct, forced-relay and blocked paths on home/guest Wi-Fi.
4. **Pilot:** test exact-edit follow, touch accessibility, hide/dispose and package weight. Prioritize OBS/iframe or MIDI/Link only on demonstrated need.

- [x] First rehearsal: comparison room, local score clock or a permitted native edit, **Groove** and **Left claps**. No exact HERÓP file is assumed.
- [ ] Will the venue allow a self-hosted broker/TURN, and who operates it? Is local-only fallback enough there?
- [ ] Do two independent loops justify the mixer, or do presenters prefer the simpler single-exchange bank?

## 10. Assumptions

- **High:** a usable route exists on the actual venue Wi-Fi. Test there.
- **High:** the author knows the edit and can expose its timeline. Otherwise stay silent/manual.
- **Moderate:** the operator can read a queued beat without losing sight of the exhibit; watch the rehearsal before adding banks.

## Reviewer sign-off

**Verdict: approved, 2026-12-13.** The project owner stated “concept is signed off” and authorized the [specification](./specification.md), backlog and implementation to proceed without another approval gate. This is approval of the direction, not evidence that the physical-device, venue-network or usability targets have been met.

[template]: https://github.com/Ethical-Tech-CoLab/project-startup-guide/blob/bebbb08d23ee22c6bf7099a165024c955cb7156b/templates/CONCEPT-IDEA.md
[sim]: https://github.com/yorkerhodes3/concert-crowd-sim/blob/177239231535e35fbbc5dd8a6edd33d1bcb27506/docs/crowd/score.js
[rtc]: https://webrtc.org/getting-started/peer-connections
[data]: https://www.rfc-editor.org/rfc/rfc8831.html
[pages]: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
[peer]: https://peerjs.com/client/getting-started
[ump]: https://midi.org/the-mma-adopts-8-new-midi-2-0-specifications
[netmidi]: https://midi.org/network-midi-2-0-udp-overview
[webmidi]: https://www.w3.org/TR/webmidi/
[compat]: https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API
[link]: https://ableton.github.io/link/
[link-arrangement]: https://ableton.github.io/link/#arrangement-synchronization
[link-beta]: https://github.com/Ableton/link/blob/8f9252413a71008ed3aa3ecb466be2ae492e3352/include/ableton/Link.hpp#L108-L134
[link-stable]: https://github.com/Ableton/link/blob/5ba907ae027a8c2ec8824463e37296dcefc5e9be/include/ableton/Link.hpp
[war]: https://github.com/Ethical-Tech-CoLab/War-Games/blob/39e671a50919de9515e44f11dbe8c9266e109f29/js/sync.js#L54-L287
[war-server]: https://github.com/Ethical-Tech-CoLab/War-Games/blob/39e671a50919de9515e44f11dbe8c9266e109f29/serve.mjs#L128-L181
[lola-ethical]: https://github.com/lolacranef/Ethical-Sourcing-Game-/blob/4f893cd773b00093258c1beb1d6e4cb0dd15d212/index.html#L664-L707
[lola-policy]: https://github.com/lolacranef/Global-Supply-Chain-Policy-Leadership-Game/blob/727c44a8e6f0c7c29c21f14b4e1b2e7ee9184e87/public/net.js
[lola-config]: https://github.com/lolacranef/Global-Supply-Chain-Policy-Leadership-Game/blob/727c44a8e6f0c7c29c21f14b4e1b2e7ee9184e87/public/config.js#L1-L16
[venue]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/api/README.md#L22-L44
[ports]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/interconnect/src/ports.js#L64-L90
[mapping]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/interconnect/src/mapping.js
[ci]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/interconnect/src/midi-ci.js
[clock]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/interconnect/src/clock.js#L5-L35
[wireless]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/research/midi-over-wifi.md#L168-L193
[mid5]: https://github.com/yorkerhodes3/crowddeck/blob/68e207d77f6a7b73a366b9967e36ea1f8e02a91a/BACKLOG.md#L186-L192
