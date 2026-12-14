# Footage for testing the native audience overlay

Checked December 13, 2026. **Start with Caleb Oquendo’s raised hand at 0:03.20** to see whether a real gesture survives the overlay. Use Alena Darmel’s musicians for a portrait stage view, and Maometto’s stadium recording for a crowd actually clapping together. All three played in the [comparison room](./docs/compare.html), both as local files and from the public media links below. None is a substitute for the scored HERÓP edit. **No authorized, freely downloadable copy of that exact edit was verified; it was not downloaded.**

## Three tested clips

### 1. One hand above a concert audience — landscape, no soundtrack

[Caleb Oquendo, *Dynamic Concert Audience with Raised Hands*](https://www.pexels.com/video/dynamic-concert-audience-with-raised-hands-34594434/) · [Provider download](https://www.pexels.com/download/video/34594434/) · [Tested MP4](https://videos.pexels.com/video-files/34594434/14659732_1920_1080_24fps.mp4). **H.264, 1920 × 1080, 7.841167 s.** The file has a video track and a timecode track, **no audio track**. Credit: **Caleb Oquendo via Pexels**; [Pexels License](https://www.pexels.com/license/).

At **0:01.80**, the single raised palm leans left against a blue screen. At **0:03.20** it is upright above the surrounding heads; at **0:05.30** the screen behind it is orange and the hand is still up. With **Rear wide / Crowd only / 45%**, the added row is visible below the real wrist. At **80%**, the palm still reads but the simulated heads obscure much of the real front row. Use this to test a sustained lift, **not** to score repeated claps or infer a musical beat from the change of light.

### 2. Drummer behind a keyboard player — portrait, no soundtrack

[Alena Darmel, *People Performing in a Concert*](https://www.pexels.com/video/people-performing-in-a-concert-7722391/) · [Provider download](https://www.pexels.com/download/video/7722391/) · [Tested MP4](https://videos.pexels.com/video-files/7722391/7722391-uhd_2160_3840_25fps.mp4). **H.264, 1440 × 2560, 25 fps, 8.400 s; video only, no audio track.** The catalog and CDN filename say 2160 × 3840; both the actual video track and Chrome reported 1440 × 2560 for these bytes. Credit: **Alena Darmel via Pexels**; [Pexels License](https://www.pexels.com/license/).

Compare **0:01.80** (drummer’s tilted head and sticks in focus) with **0:03.60** (focus is now on the keyboard and nearer hand). At **0:05.30** a stick is raised behind the player’s fingers. It is a useful visual timing mark, not evidence that the audience heard a particular strike. At **45%**, the sticks and face remain above the overlay; at **80%**, the added row competes with the lower edge of the keyboard. Use **0%** when spotting finger motion.

### 3. Overhead claps in a stadium — portrait, with location audio

[Maometto, *Viking clapping of Esteghlal fans in the match against Shahr Khodro, 9 May 2022*](https://commons.wikimedia.org/wiki/File:Viking_clapping_of_Esteghlal_fans_in_the_match_against_Shahr_Khodro,_9_May_2022.webm) · [Tested original WebM](https://upload.wikimedia.org/wikipedia/commons/3/33/Viking_clapping_of_Esteghlal_fans_in_the_match_against_Shahr_Khodro%2C_9_May_2022.webm). **VP9 video + Opus audio, 720 × 1280, 13.758 s.** Credit: **Maometto (Maometto97), via Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); original file unchanged.** The creator marks the audiovisual recording as their own work. No separate commercial track or license for third-party stadium music is identified; do not treat this as a source of separately cleared music.

This is a football stand, not a concert stage. At **0:00.45**, two hands hold a phone horizontally while neighbors raise theirs overhead. **0:05.80** mostly shows the field. From **0:07.90 to 0:08.65** the framing widens to reveal near rows clapping overhead; the change of framing is not the start of the crowd response. At **0:09.25** a vertical phone stays up among the moving arms. **45%** leaves the filmed heads visible; at **80%** the synthetic row masks the lower arms. Switch to **0%** to inspect the actual clap rather than the animation.

## Reproduce the test

1. Run `npm start` and open [the local comparison room](http://127.0.0.1:4173/concert-crowd-sim/compare.html). Under **Reference source**, leave **Make a starter score for its duration** selected for these three clips.
2. Choose a provider-downloaded file, or paste the **tested media link** into **YouTube or direct HTTPS media URL → Load URL**. A Pexels or Commons catalog page is not a video URL. Prefer your own local download if a CDN changes or you need offline seeking.
3. Choose **Show video with crowd → Frame: Rear wide**. Leave **Crowd only** checked. Pause, seek to a time above, then compare **Layer opacity: 0%, 45%, 80%**. The starter score exercises the overlay; its gestures and tempo are **not detected** from these recordings.

**What was tested:** Installed Playwright drove Chrome 158 on Windows against the unmodified loopback preview. For each file, after the room loaded, browser networking was switched off. The local-file picker produced a native video clock; playback advanced, pause held, a +0.25 s step advanced the video, and seeks displayed distinct decoded frames. The opacity comparisons above were made on the actual composite. At a 1240 × 850 viewport, each portrait overlay occupied the centered **249 × 442** picture, not the **1190 × 442** monitor’s side bars. In separate online runs, all three exact HTTPS links returned byte ranges (206), played with the overlay, and sought to **5.30, 5.30 and 8.50 s**, respectively. Other browsers and future CDN availability were not tested.

**Private file fingerprints.** The session’s `files\overlay-tests\` directory holds these unmodified downloads and `ATTRIBUTION.txt`; no footage is in the repository. On another machine use the provider links, not a session path. Compare with `Get-FileHash -Algorithm SHA256 <file>`:

| Local filename | Bytes | SHA-256 |
|---|---:|---|
| `pexels-caleb-oquendo-34594434.mp4` | 3,145,864 | `8ae3f956eac75ef20ebc0e433033188cab34f50b6336970d4b3e7dc90d9a32d4` |
| `pexels-alena-darmel-7722391.mp4` | 13,126,165 | `e923cfbf11813d71eb1857abab6be02cd9b8007c43e3686e0ec8d779e8fe0f6c` |
| `commons-maometto-esteghlal-clap.webm` | 9,853,830 | `939606e675fbf1f1e75dbaf106ed65f82b51334f87647d50b885cecbd8e34bb0` |

**Reuse limits.** The [Pexels terms (§§5–6)](https://www.pexels.com/terms-of-service/) allow downloading and modifying the two stock clips; credit is appreciated, not required. These are private working copies, not a stock pack to share: do not sell or distribute the originals standalone, imply endorsement, or assume releases for people or brands. For the Commons file, preserve the creator, source, license and change notice; if you distribute an adapted composite, use CC BY-SA 4.0 or a compatible license for the adaptation. Publicity and other third-party rights are separate. The project’s MIT license does not relicense any of the three recordings.

## HERÓP: official viewing, not a native file

| Checked | What it establishes |
|---|---|
| [Exact YouTube watch page and description](https://www.youtube.com/watch?v=Tdpn-RTOT7c), [artist channel](https://www.youtube.com/@VyrmaMusic), [VYRMA’s official LIVE page](https://vyrmamusic.com/videos/herop-live) | The artist identifies the December 1 video as **2:28**. The site’s player and structured video metadata both point to the YouTube embed for `Tdpn-RTOT7c`, not to an MP4/WebM download. **147.901 s** is the [project score’s duration](./docs/scores/herop.json), not a newly measured artist file. The watch description points to music services and social profiles, not a licensed video download. |
| [Song](https://vyrmamusic.com/music/enter-valhalla/herop), [album tracklist](https://vyrmamusic.com/music/enter-valhalla), [Spotify album](https://open.spotify.com/album/67zbe4N6EFc4K0GyTbH9FA) | Album track 2 is **2:19**, credited ℗ 2026 VYRMA. Spotify, Apple Music, Amazon Music and YouTube Music are listening links, not the exact picture edit or permission to synchronize its music. |
| [Artist’s video index](https://vyrmamusic.com/videos), [official Linktree](https://linktr.ee/vyrmamusic), [artist’s TikTok stage post](https://www.tiktok.com/@vyrmamusic/video/7714412750365019414) | The index leads back to the same LIVE page. The TikTok post names *Heróp* but its public post metadata identifies `vyrmamusic` and **25 seconds**. It is a different cut, not the full reference. The link hub supplied no licensed full-length file. |
| [Official press kit](https://vyrmamusic.com/press), [artist shop](https://shop.vyrmamusic.com/), [licensing](https://vyrmamusic.com/licensing) | The kit offers text and still artwork; the shop lists merchandise. Neither supplied this moving-image edit. The licensing page calls for written, case-by-case permission; submitting the form or listening to a track is not approval. No request was sent. |

**Result:** No freely obtainable, rightsholder-authorized native file for the exact cut was found in those public sources. No HERÓP footage or audio was downloaded, recorded, or tested natively. [YouTube offline viewing](https://support.google.com/youtube/answer/11977233?hl=en) stays inside YouTube; it is not an export for the file picker. Until the owner supplies a permitted copy, use the official player **unobstructed in Side by side**, or open the original watch page.

**If the owner supplies a copy:** Ask via [VYRMA licensing](https://vyrmamusic.com/licensing) for the exact `Tdpn-RTOT7c` edit as an MP4/WebM, with written permission covering the visuals, performance and soundtrack/composition for local overlay testing. Request separate permission for captures or publication if needed. If only visuals can be licensed, ask for a cleared silent export with identical cuts. Keep the file private. In **Rewire the score → Restore HERÓP score**, then **Reference source → Keep this score**, choose the file. Check the duration *and* the [scored landmarks](./score-study.md): hands at the face near **0:06**, point then rail cut near **1:02.5–1:03.5**, back to the singer near **2:26**. Different trim, speed, or cuts mean a different reference; do not claim sync just because the runtime is close.
