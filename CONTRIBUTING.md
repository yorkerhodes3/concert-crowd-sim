# Contributing

Start with a [backlog item](./BACKLOG.md) and its [acceptance criterion](./SPECIFICATION.md#5-functional-requirements). Keep the host, cue logic and renderer separate. Treat research observations as evidence, not hard-coded rules. Don't add reference audio/video, telemetry, secrets, or venue footage to the demo.

## Verify a change

```sh
npm test
npm run effort
npm ci --ignore-scripts
npm run test:browser
```

The first two commands use only Node.js (22+). The last command uses locally installed stable Google Chrome through the pinned development dependency. It starts and stops its own loopback server and exercises both a project subpath and a separate showcase embed. For manual rehearsal use `npm start`; check the protected top 70%, a host control under the foreground, and reduced motion.

The browser suite also exercises the comparison room with an original four-second silent moving-bar WebM in `test/fixtures/`. It is only an input for real metadata, seek, playback and EOF checks, not a rendered concert or a published asset. Provider failure tests don't contact YouTube; live provider behavior is qualified separately in the [score study](./score-study.md).

For just the remote instrument, run `npm run test:pad`. It starts ephemeral loopback Pages and signaling servers and uses two independent Chrome contexts and a real WebRTC data channel; no STUN, TURN, third-party media or account is required. This check is also in the local/CI `npm run test:browser` suite. A browser run pointed at an external Pages URL does not pair it to a local broker. For real-device evidence follow the [Crowd Pad pilot backlog](./design/remote-player/backlog.md).

Log each actual UTC work block once in [effort.csv](./effort.csv). Use a new row when the milestone changes, exclude inactive waits and don't count parallel tests twice. The budget comes from the approved plan, not from a new estimate in each pull request. Explain any excess and the corrective action in the backlog.

## GitHub Pages

The repository's **Settings → Pages → Source** is **GitHub Actions**. The [workflow](./.github/workflows/pages.yml) runs checks on pull requests; only a checked `main` revision can use the `github-pages` deployment environment. It uploads `docs/`, not the repository root. There is no bundling step, service credential or CDN. Use relative URLs for sibling modules and assets; root-relative paths can work locally and break on someone else's Pages project.

Prefer a focused pull request with the observed result and a case that should *not* change. After deployment, open both the [public demo](https://yorkerhodes3.github.io/concert-crowd-sim/) and the [method](https://yorkerhodes3.github.io/concert-crowd-sim/method.html). Confirm the deployed revision from the Actions run, not just from the presence of files on `main`.
