# Beat study: do the three VYRMA performances need tempo changes?

**Use a stored beat map, not a live detector.** The three recordings have useful working pulses near **111, 120 and 109 BPM**. None shows a *confirmed progressive tempo drift* across the measured excerpts. That does **not** mean all three stay on one beat grid. In particular, **ENTER VALHALLA keeps a 109 BPM pulse but its later bass accents land about 0.23–0.24 s later on that grid**. That is a reason to check a section anchor, not to speed up or slow down the whole song.

## What was actually sampled

Five **non-overlapping 16-second excerpts per exact YouTube edit**, at normal playback speed on 2026-12-12: 80 seconds per track, 240 unique seconds in total. The links open the start of each sample. Values are the strongest repeating pattern in the band-level measurement, **not** the tempo of every individual gesture. The 0.25 BPM search increment is not a claim of 0.25 BPM accuracy.

| Recording | Sample 1 (early) | Sample 2 | Sample 3 | Sample 4 | Sample 5 (late) |
| --- | --- | --- | --- | --- | --- |
| **HERÓP** (147.9 s) | [8–24 s](https://www.youtube.com/watch?v=Tdpn-RTOT7c&t=8s): 55.5 | [40–56 s](https://www.youtube.com/watch?v=Tdpn-RTOT7c&t=40s): 55.5 | [72–88 s](https://www.youtube.com/watch?v=Tdpn-RTOT7c&t=72s): 111.25 | [104–120 s](https://www.youtube.com/watch?v=Tdpn-RTOT7c&t=104s): 111.25 | [128–144 s](https://www.youtube.com/watch?v=Tdpn-RTOT7c&t=128s): 111.25 |
| **Herhlaup** (170.0 s) | [8–24 s](https://www.youtube.com/watch?v=drjltnetKtQ&t=8s): 59.75 | [40–56 s](https://www.youtube.com/watch?v=drjltnetKtQ&t=40s): 60 | [80–96 s](https://www.youtube.com/watch?v=drjltnetKtQ&t=80s): 60 | [112–128 s](https://www.youtube.com/watch?v=drjltnetKtQ&t=112s): 60 | [144–160 s](https://www.youtube.com/watch?v=drjltnetKtQ&t=144s): 118.5 |
| **ENTER VALHALLA** (140.0 s) | [8–24 s](https://www.youtube.com/watch?v=wzVrLs7FKOo&t=8s): 109 | [32–48 s](https://www.youtube.com/watch?v=wzVrLs7FKOo&t=32s): 109 | [64–80 s](https://www.youtube.com/watch?v=wzVrLs7FKOo&t=64s): 109 | [96–112 s](https://www.youtube.com/watch?v=wzVrLs7FKOo&t=96s): 109 | [120–136 s](https://www.youtube.com/watch?v=wzVrLs7FKOo&t=120s): 109 |

![Sampled pulse rates and bass timing offsets. The rate patterns are close to their reference tempos; only ENTER VALHALLA has four usable phase points, with the last two shifted later.](./research/sampled-pulse.svg)

The left plot expresses a half-time pulse at twice its rate so it can be compared with the faster motion. Hollow dots flag weaker timing coverage. On the right, a cross means **phase withheld**, not zero drift. Excerpts are deliberately not joined by a line.

## What this means for a scene author

- **HERÓP — change the movement, not the clock.** The early pattern repeats at about 55.5 BPM; the later pulse at about 111 BPM is its double. A slow sway can take every other beat while a nod or raised fist takes one. There is no evidence here of a sudden doubling of song speed. Absolute beat alignment was not independently clear enough to certify; audition the starting anchor.
- **Herhlaup — rehearse at 120 BPM.** The early and middle results support a roughly 60/120 family. The final excerpt's 118.5 BPM is about 1.25% below 120: a possible late easing, **not a demonstrated tempo change**. That excerpt also had poor audio-to-player clock agreement (about 350 ms at the reported clock-spread statistic). Mark 144 s for review before scripting a second tempo. No excerpt passed the two-band absolute-phase check.
- **ENTER VALHALLA — keep the tempo; check where the accents fall.** At 109 BPM a beat lasts about 550 ms. With 32–48 s as the reference, two frequency bands show a later shift that persists into the last excerpt:

  | Window | Bass crest relative to reference | Mid-band crest relative to reference |
  | --- | ---: | ---: |
  | 8–24 s | Withheld | Withheld |
  | 32–48 s | 0 ms | 0 ms |
  | 64–80 s | +11 ms | +61 ms |
  | 96–112 s | **+243 ms** | **+254 ms** |
  | 120–136 s | **+230 ms** | **+257 ms** |

  The bass shift is roughly **0.42–0.44 of a beat**, well outside a proposed 1/8-beat visual tolerance. The last two offsets are similar rather than continuing to grow. Audition from the end of the 64–80 s excerpt through the 96–112 s excerpt. If the intended nod or landing follows that later accent, put a **same-tempo phase anchor** on the confirmed musical marker. Don't assert a change exactly at 96 s: an edit, a different accent, or accumulated error in the gap could produce this pattern. An energy crest is not necessarily beat one of a bar.

## Method and limits

1. Sample only the named performance in the normal public player. Exclude ads, pause and seek time. Native continuous playback was unreliable here, so use time-addressed excerpts; don't fill the gaps with estimated beats. Two readings of the *same* excerpts are cross-checks, not extra independent listening time.
2. Measure changes in energy in **35–180, 180–1,800 and 1,800–8,000 Hz** bands. The first pass polls spectral attacks. The second measures band levels every 10 ms of decoded audio and ties them to the player clock. Store numeric features only; no waveform, lyrics, crowd footage or external analysis service.
3. For **rate**, compare how well each level pattern repeats at lags of one through four candidate beats (55–190 BPM). Check half/double-time alternatives. Peak-only tempo estimates sometimes disagree: on ENTER VALHALLA they suggest a slowdown that the stronger level-repetition check does not reproduce. Do not turn each detector output into a tempo change.
4. For **phase**, test the repeating bass crest against one fixed grid per song. Withhold offsets for sparse coverage, unstable clock ties, or insufficient periodic energy in a second band. The [notebook](./research/beat-drift.ipynb) gives the thresholds and every window's diagnostics. Relative offsets are wrapped to the nearest beat; whole beats missed in a gap are not detectable. Independent player starts also limit absolute timing accuracy. These are rehearsal measurements, not certified song tempos.

**Use in the overlay:** after auditioning the exact edit, store only the approved tempo intervals and anchors for that scene usage. A `page.advance`, `song.change` or authored `song.section` event can start or re-anchor the map; it is still the separate `release` cue that makes the crowd answer. See the [trigger contract and worked timing example](./concept-idea.md#prepare-the-beat-once-play-the-scene-without-listening). No research file or analyzer belongs in the runtime.

**Recheck locally:** run all cells of the [offline notebook](./research/beat-drift.ipynb) with a Python 3 kernel beside the [spectral measurements](./research/beat-features.json.gz) and [audio-clock measurements](./research/sample-clock.json.gz). Only the Python standard library is used.
