# Specification: Crowd Pad 0.1

| Status | Basis | Owner decision | Date |
| --- | --- | --- | --- |
| Implementation baseline; build authorized | [Signed concept](./concept-idea.md) | Proceed with specification, backlog and build without another approval. | 2026-12-13 |

## 1. Summary

The audience lives on the receiver. A phone is an instrument, not a second video player: it sends small pad intentions, the receiver chooses the effective beat, and the phone lights up from the receiver's acknowledgement. The comparison room is the first SDK consumer.

## 2. Goals and non-goals

The first slice is a complete **invite → compare words → approve → play two independent loops → cut one → stop/disconnect** rehearsal. It must work without third-party scripts or services on two reachable browsers. The same browser modules work under a Pages project prefix with an explicitly configured rendezvous service. No cross-tab storage masquerading as P2P, public broker provisioned on the owner's behalf, media upload/streaming, remote navigation, or audio/MIDI device access.

The score bank is first. A second bank for live preset replacement, hardware MIDI mappings, native Link timing and the other receiver shells are separate work. The producer does not acquire general control of the comparison editor or transport.

## 3. Users and permissions

| Role | May | Must not |
| --- | --- | --- |
| Receiver operator | Open an invitation, compare verification words, approve or decline, play/pause/seek locally, cut pads, revoke the controller. | Arm a controller merely because it knows a room code. |
| Producer | After approval, set a named pad's desired state, grid and gain; stop remote lanes. | Send arbitrary gestures, score JSON, files, URLs, source IDs or commands to play, seek, save, or change the host page. |
| Viewer | Continue using the host and local motion controls. | Need a phone, account, microphone, or network connection to view the ordinary showcase. |

## 4. User stories

| ID | As a… | I want… | So that… |
| --- | --- | --- | --- |
| CP-US-1 | host | one expiring, confirmable invitation | only the intended pad is armed |
| CP-US-2 | touch operator | eight large pads with explicit state and adjustable gain | I can layer gestures without guessing what landed |
| CP-US-3 | showcase author | a lazy receiver with a local clock/catalog contract | the crowd follows the edit that is actually playing |
| CP-US-4 | operator | safe reset, stop and rejoin | stale taps can't fire in the next scene |

## 5. Functional requirements

| ID | Story | Given / when / then |
| --- | --- | --- |
| P-01 Pair | 1 | Given a secure context and a trusted broker, when the receiver invites, then show an eight-character random code valid for at most 120 s. A claim is single-use. Expired, unknown or already claimed codes do not arm or disturb the host. |
| P-02 Authorize | 1 | Given an ordered reliable WebRTC data channel, when the wire version and local pack digest match, then show the same certificate-derived words on both screens. Only receiver approval sends an armed snapshot. Reject mismatch or early input without changing the crowd. |
| P-03 Layer | 2 | Given an approved producer, when Groove and Left claps are latched, then both become layers of the **same cast**. Fading one lane preserves the other's anchor, gain and phase. A repeated desired-state message cannot restart a loop. |
| P-04 Time | 2, 3 | Given a tap just after a downbeat, when grid is Next beat, then the receiver schedules on its next integer beat and ACKs the anchor. Now starts at receipt. Pausing/stalling the host freezes progress; media speed is not multiplied twice. An unmetered passage must not silently acquire a new rhythm. |
| P-05 Validate | 3, 4 | Given a wrong run, epoch, pack, slot/clip pair or malformed gain, reject the command without dispatch. Errors are visible; old sequences never reapply. Oversize or excessive traffic disarms the peer and clears its lanes, never the local score or transport. |
| P-06 Reset | 4 | Given queued or playing lanes, when the host seeks, wraps or replaces its score/source, then discard old remote state and send a fresh epoch/snapshot. When the channel fails or goes quiet, disarm and end remote layers. Rejoin explicitly with a fresh code; no offline command queue. |
| P-07 Local authority | 3, 4 | Given an active local reference or silent score, when either device stops pads, then only remote layers are removed; the local edit, transport, seed, camera and exported JSON remain intact. Disposal releases peer/timers; without Pair there are no broker calls. |

## 6. Screens / interface

- **Compare → Crowd Pad:** an explicit broker field, Pair button, expiring code and producer link. Display route when known, verification words, approve/revoke, lane state and local stop. Joining never starts the song. If the backend is absent, give the operator a recovery instruction and keep local rehearsal usable.
- **Touch producer:** code and broker entry; idle → connecting → compare words → armed. A 2×4 portrait bank offers text states (off, queued, playing, releasing), gain controls, Next beat/Now and Stop pads. A sent command is not an ACK. Rejoin never retransmits old inputs.
- **Host adapter:** supplies current media/score seconds, beat, BPM (nullable), playing flag and seed; mixes additional layers into the current frame and explicitly reports discontinuities. The receiver neither opens nor controls a media element.

## 7. Data and wire contract

1. Both devices load the local [bank manifest](../../docs/pad/bank.json), [HERÓP score](../../docs/scores/herop.json) and preset definitions. An entry names its source cue **and expected action** or an explicit v1 cue. Validate clips through the existing score compiler. Hash the manifest, source score and presets together (SHA-256); any edit requires matching packs and a new take. A loop's clip phase is in receiver beats; an explicit unmetered quiet pose can use elapsed seconds. Per-slot participation stays seeded.
2. The broker stores only expiring offers/answers and tickets in memory. The initial reference implementation uses small HTTPS JSON requests, with bounded answer polling **during pairing only**, not a persistent WebSocket dependency. ICE candidates travel in completed descriptions. No cue, filename, reference URL, audio or video goes through it. WebRTC remains the sole performance data path.
3. UTF-8 JSON, wire major `1`: `hello` advertises score version/digest; `state` is the authoritative snapshot/ACK. `lane.set` contains run, epoch, increasing sequence, full pack digest, slot, bound clip ID, `loop`/`off`, gain `[0,1]`, `nextBeat`/`now`. `pads.stop` carries the same session identity. A full digest rather than a short alias simplifies this first protocol. Snapshot includes the last accepted sequence, minimal clock, seed and lane anchors/status; no source metadata. A heartbeat is not a cue.
4. No session data survives page reload. No pairing words, descriptions, credentials or codes in analytics or server logs. The human may hand over a short code; the broker is not an identity provider. The receiver owns the output even after a producer disconnects.

## 8. Rules, failures and limits

- One receiver and one producer; bounded rooms and per-origin access, expiring tickets and limited claiming attempts. New invite/connection gets a new identity. No cross-origin wildcard service by default.
- Validate before dispatch: allowlisted keys and types, lane bounds, ≤1 KiB inbound pad messages, ≤8 KiB snapshots; coalesce faders and cap update bursts. Late/stale intents cannot release, navigate or seek anything.
- Quantize from the score beat, not received wall-clock time. An already-running lane keeps its start when its gain changes. Stop pending lanes immediately and fade active lanes briefly; local revoke/seek may clear immediately. An explicit quiet hold is the first unmetered Now use case.
- For an exact music edit, the operator still needs a reviewed tempo/phase map. A duration-matched generic comparison reel is **not** beat sensing. Clip-pack equality is not a fingerprint of a private video.

## 9. Non-functional requirements

Use the [concept targets](./concept-idea.md#5-what-success-looks-like): ≥48 CSS-pixel primary touch targets; measurable incremental receiver budgets ≤2 KiB gzip before Pair and ≤50 KiB through the first ACK. Keyboard and text states as well as color. On real foreground devices measure 100 taps (p95 ACK ≤150 ms, activation ≤50 ms from the acknowledged beat) and ten fresh rejoins (snapshot ≤2 s after open). These are **pilot gates**, not browser automation results.

## 10. External dependencies

Static site: no build step, commercial backend, PeerJS CDN, Web MIDI, or Ableton runtime required. Infrastructure: one trusted short-code rendezvous service; loopback HTTP for one-machine testing, trusted HTTPS for phones. Host candidates can work on a permitted LAN. STUN/TURN are configurable when the deployment needs them; operators supply credentials privately. Report failed ICE instead of secretly sending cues through the broker.

## 11. Definition of done

The first slice needs a real data-channel test between independent browser sessions, rendered remote motion and stop, validation/expiry/reset tests, a measured receiver payload, and reproducible local instructions. V1 additionally requires real mobile/venue and failure-path evidence, edit-identity checks, usability review, and a deployment decision. See the [living backlog](./backlog.md) for what has actually passed.

## 12. Open decisions and authorization

Use the existing comparison room, the local score bank and a self-hostable broker now. Defer venue hosting, exact-edit fingerprint policy across media types, and hardware/OBS choices until pilot evidence. **Owner authorization:** concept signed off 2026-12-13; no further document approval required to build. No claim that a guest has tested it or that a public signaling service exists.

## Embedding the first slice

Copy the `crowd`, `pad` and `scores` directories from the [static site](../../docs/), the [producer page](../../docs/pad.html) and its sibling stylesheet and icon, plus the MIT notice. Preserve their relative paths. Host the [rendezvous service](../../tools/pad-broker.mjs) separately; see the [two-screen setup](../../README.md#play-from-a-second-screen-crowd-pad). No package install, build, signaling SDK, camera or microphone permission is required in the consumer.

The host already has a compiled score, its canvas `draw` function and (for this example) a native `video`. Its frame loop calls `paint()`. The local invitation and confirmation UI must show the `code`, `words`, `detail`, `route` and `state` fields that apply to the current `phase`. Show the approval action **only** in `verify`; never approve from a network callback.

```js
import { scoreFrame } from './crowd/score.js';

let receiver;
function frame() { return scoreFrame(score, video.currentTime); }
function paint() {
  const f = frame();
  draw(receiver ? receiver.mix(f) : f);
}
pairButton.onclick = async () => {
  try {
    const { createPadReceiver } = await import('./pad/receiver.js');
    receiver ??= await createPadReceiver({
      clock: () => {
        const { time, beat, bpm } = frame();
        return { time, beat, bpm, seed: score.seed,
          playing: !video.paused && !video.ended && video.readyState >= video.HAVE_FUTURE_DATA };
      },
      invalidate: () => requestAnimationFrame(paint),
      onStatus: showPairingState,
    });
    receiver.invite(trustedBrokerURL);
  } catch (error) { showPairingState({ phase: 'closed', detail: error.message }); }
};
matchedWordsButton.onclick = () => receiver.approve();
stopPadsButton.onclick = () => receiver.stop();
video.addEventListener('seeking', () => receiver?.reset());
window.addEventListener('pagehide', () => receiver?.dispose());
```

Also call `reset()` on host-owned wraps, score replacements and source changes, or `dispose()` when removing the scene. The SDK does not attach a second clock or seek the video. A slot gain/off preserves every other slot's phase. **Now/Next beat applies to launches**; tapping an already latched pad releases it on receipt. Per-clip attack/release use host seconds, so pause freezes the envelope. Stopping all pads, revoking, losing the peer or stopping a lane while paused clears immediately. Active clap/sway/pump loops keep beat phase through repeats; a chant repeats its eight-beat exchange and a wave keeps its pass counter. This is a bank of latched gestures, not yet a multi-clip sequencer.

**Change the bank between takes:** edit the [eight slots](../../docs/pad/bank.json) in presentation order. Each has a stable `id`, display `name`, expected `action`, and either a zero-based `source` index in the bundled score or a complete `cue`. Optional `settings` override ordinary score fields such as section, share or fades, not the action. The expected action catches a shifted index that would load the wrong gesture. Five pads use existing score cues; jump, wave and chant use explicit score-v1 definitions. Reload both roles after changing the pack. The SHA-256 is over the UTF-8 JSON serialization of `[manifest, sourceScore, presets]`; a host's private reference, notes and newly imported *performance* score are not sent to the pad.

**Network envelope:** invitations live for 120 s; broker routes are bounded JSON `POST` requests (`invite`, `claim`, `answer`, `poll`, `cancel`). The offer is claimed once; the host consumes the answer once. The broker limits new invitations/claims together to 30/minute per observed client address; behind a reverse proxy that quota may be shared. It checks allowed page origins, not operator identity. Compare the six DTLS fingerprint words on a trusted second screen before arming. Host snapshots/ACKs use the data channel immediately after an input and every 0.5 s; >8 s without a peer heartbeat disarms. The phone drops unsent fader changes on reset/loss. A closed network cannot be fixed by retrying the same code. For a managed relay deployment pass deployment-issued `iceServers` to the [receiver](../../docs/pad/receiver.js) and the [producer's peer factory](../../docs/pad/peer.js); don't commit credentials or put them in the join link.

For example, after receiving an armed `state`, the producer copies its `run`, `epoch` and full `pack` digest and increments its own sequence. Slot `1` is bound to `left-claps` in this version. Some fields are shown as placeholders, not actual identifiers:

```json
{"wire":1,"type":"lane.set","run":"<state.run>","epoch":2,"seq":17,"pack":"<state.pack>","lane":1,"clip":"left-claps","mode":"loop","gain":0.75,"grid":"nextBeat"}
```

The corresponding `state` ACK has `seq:17` and a `lanes` entry reporting that slot, clip, gain, status and its effective beat `anchor`. This is a desired state, not a toggle. Use `mode:"off"` to release one lane. `pads.stop` needs only the six common fields (`wire`, `type`, `run`, `epoch`, `seq`, `pack`).
