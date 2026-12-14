// SPDX-License-Identifier: MIT
export function parseReference(value) {
  let url;
  try { url = new URL(value); } catch { throw new TypeError('Enter a YouTube link or a direct HTTPS video URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password) throw new RangeError('Use an HTTPS video URL without credentials.');
  const host = url.hostname;
  if (['youtu.be', 'www.youtube.com', 'youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
    const parts = url.pathname.split('/'), id = host === 'youtu.be' ? parts[1] :
      url.pathname === '/watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(parts[1]) ? parts[2] : null;
    if (!/^[\w-]{11}$/.test(id ?? '')) throw new RangeError('Use a YouTube video link, not a channel or playlist.');
    return { kind: 'youtube', id, url: `https://www.youtube.com/watch?v=${id}`, label: `YouTube · ${id}` };
  }
  return { kind: 'url', url: url.href, label: url.pathname.split('/').pop() || host };
}

let apiLoading;
function youtubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiLoading) apiLoading = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    const timer = setTimeout(() => failed(), 20000);
    function failed() {
      clearTimeout(timer); tag.remove(); reject(new Error('YouTube player API unavailable. Use a permitted video file or Score only.'));
    }
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(window.YT); };
    tag.onerror = failed;
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.append(tag);
  }).catch(error => { apiLoading = undefined; throw error; });
  return apiLoading;
}

/** Mount only after an explicit user choice. Never access media pixels, samples or the microphone. */
export function referencePlayer(host, source, notify, start = 0, onExternalSeek) {
  let state = 'loading', ready = false, disposed = false, player, video, blob, timer;
  const isYT = source.kind === 'youtube';
  let started = false, cuedTime = start, playTimer, commandedSeek = null;
  function report(next, message = '') {
    if (disposed || (state === 'error' && next !== 'error')) return;
    if (next === 'playing' || next === 'error') clearTimeout(playTimer);
    state = next; notify(next, message);
  }
  function loaded() {
    if (disposed || state === 'error') return;
    clearTimeout(timer); ready = true; report('paused');
  }
  function fail(message) { clearTimeout(timer); ready = false; report('error', message); }
  const api = {
    get state() { return state; },
    get ready() { return ready; },
    get time() { return ready ? (isYT ? started ? player.getCurrentTime() : cuedTime : video.currentTime) : 0; },
    get duration() { return ready ? (isYT ? player.getDuration() : video.duration) : 0; },
    get rate() { return ready ? (isYT ? player.getPlaybackRate() : video.playbackRate) : 1; },
    async play() {
      if (!ready) throw new Error('The reference is not ready to play.');
      if (isYT) {
        player.playVideo();
        clearTimeout(playTimer);
        playTimer = setTimeout(() => {
          if (!disposed && !started) report('paused', 'The reference has not started. Press Play in the reference pane, or use a local file or Score only.');
        }, 8000);
      } else await video.play();
    },
    pause() { if (ready) { if (isYT) player.pauseVideo(); else video.pause(); } },
    seek(seconds) {
      if (!ready) return;
      if (!isYT) { commandedSeek = seconds; video.currentTime = seconds; }
      else if (started) player.seekTo(seconds, true);
      else if (seconds !== cuedTime) {
        cuedTime = seconds; player.cueVideoById({ videoId: source.id, startSeconds: seconds });
      }
    },
    setRate(rate) {
      if (!ready) throw new Error('Load the reference before changing speed.');
      if (isYT) {
        if (!player.getAvailablePlaybackRates().includes(rate)) throw new Error('This reference does not offer that playback speed.');
        player.setPlaybackRate(rate);
      } else video.playbackRate = rate;
    },
    dispose() {
      disposed = true; clearTimeout(timer); clearTimeout(playTimer);
      if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
      player?.destroy(); host.replaceChildren();
      if (blob) URL.revokeObjectURL(blob);
    },
  };
  timer = setTimeout(() => fail('The reference did not load. Check its URL or use a local file or Score only.'), 30000);
  if (!isYT) {
    video = document.createElement('video'); video.controls = true; video.playsInline = true; video.preload = 'metadata';
    video.setAttribute('aria-label', 'Reference video');
    video.addEventListener('loadedmetadata', () => {
      if (!(Number.isFinite(video.duration) && video.duration > 0)) { fail('A finite, seekable video edit is required.'); return; }
      loaded();
    });
    for (const [event, next] of Object.entries({ playing: 'playing', pause: 'paused', ended: 'ended', waiting: 'buffering' })) {
      video.addEventListener(event, () => { if (ready) report(next); });
    }
    video.addEventListener('seeking', () => {
      if (!disposed && ready && (commandedSeek === null || Math.abs(commandedSeek - video.currentTime) > 0.1)) onExternalSeek?.();
      commandedSeek = null;
    });
    video.addEventListener('seeked', () => { if (ready) report(video.ended ? 'ended' : video.paused ? 'paused' : 'playing'); });
    video.addEventListener('error', () => fail(`Video unavailable or unsupported by this browser (media error ${video.error?.code ?? '?'}). Try another source.`));
    if (source.kind === 'file') blob = URL.createObjectURL(source.file);
    host.replaceChildren(video); video.src = blob ?? source.url;
  } else {
    const iframe = document.createElement('iframe'); iframe.title = 'YouTube reference performance';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = `https://www.youtube-nocookie.com/embed/${source.id}?enablejsapi=1&playsinline=1&rel=0&start=${Math.floor(start)}&origin=${encodeURIComponent(location.origin)}`;
    host.replaceChildren(iframe);
    youtubeApi().then(YT => {
      if (disposed || state === 'error') return;
      player = new YT.Player(iframe, { events: {
        onReady: loaded,
        onStateChange(event) {
          if (!ready) return;
          if (event.data === 1) started = true;
          const next = { '-1': 'paused', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'paused' }[event.data];
          if (next) report(next);
        },
        onAutoplayBlocked() { report('paused', 'Press Play inside the reference player to allow playback.'); },
        onError(event) { fail(`YouTube could not play this embed (code ${event.data}). Open the original, use a permitted local copy, or switch to Score only.`); },
      } });
    }).catch(error => fail(error.message));
  }
  return api;
}
