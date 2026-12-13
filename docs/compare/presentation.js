// SPDX-License-Identifier: MIT
import { connectFullscreen } from '../fullscreen.js';

export function connectPresentation(disconnectReference) {
  const el = id => document.getElementById(id);
  const panel = el('performance'), layout = el('display-mode'), layer = el('cast-layer');
  const sourceScreen = el('source-screen'), overlayOption = layout.querySelector('[value="overlay"]');
  const crowdOption = layout.querySelector('[value="crowd"]'), opacity = el('layer-opacity');
  let kind, ready, video, expanded = false;

  function fitPicture() {
    if (layout.value !== 'overlay' || !video?.videoWidth || !video.videoHeight) return;
    // Match object-fit: contain, not the letterbox around a portrait or 4:3 video.
    const scale = Math.min(sourceScreen.clientWidth / video.videoWidth, sourceScreen.clientHeight / video.videoHeight);
    layer.style.setProperty('--picture-width', `${video.videoWidth * scale}px`);
    layer.style.setProperty('--picture-height', `${video.videoHeight * scale}px`);
  }
  function volumeLabel() {
    el('mute-reference').textContent = video?.muted ? 'Unmute reference' : 'Mute reference';
  }
  function update() {
    const youtube = kind === 'youtube';
    overlayOption.disabled = !(video && ready);
    el('open-overlay').hidden = overlayOption.disabled;
    crowdOption.textContent = youtube ? 'Procedural crowd (disconnect YouTube)' : 'Procedural crowd';
    if ((layout.value === 'overlay' && overlayOption.disabled) || (layout.value === 'crowd' && youtube)) layout.value = 'split';
    const overlay = layout.value === 'overlay', crowd = layout.value === 'crowd';
    const parent = overlay ? sourceScreen : el('cast-screen');
    if (layer.parentElement !== parent) parent.append(layer); // Never move, duplicate or draw the reference player.
    panel.dataset.layout = layout.value;
    el('composition-name').textContent = overlay ? 'Video + crowd' : crowd ? 'Procedural crowd' : 'Side by side';
    el('cast-monitor').hidden = overlay; el('source-monitor').hidden = crowd;
    el('camera-a').textContent = overlay ? 'Video + procedural crowd' : 'Reference edit';
    el('overlay-tools').hidden = el('overlay-disclosure').hidden = !overlay;
    el('mute-reference').hidden = !(video && ready && (overlay || crowd));
    if (video) video.controls = !(overlay || crowd);
    el('layout-help').textContent = youtube
      ? 'YouTube requires its player to stay unobstructed. For an overlay, use a permitted local video or direct video URL. Procedural crowd disconnects YouTube.'
      : overlay ? 'One video clock. Opacity changes the crowd layer only; the picture and sound are untouched.'
      : crowd ? (video ? 'Procedural view. The linked video still supplies the clock.' : 'Procedural view. The score supplies the clock.')
      : ready ? 'Choose Overlay to place the simulated crowd in front of this video.'
      : 'For Overlay, load a permitted local file or direct HTTPS video under Reference source.';
    fitPicture(); volumeLabel();
  }
  function setSource(nextKind, nextReady) {
    const nextVideo = el('media-host').querySelector('video');
    if (kind === nextKind && ready === nextReady && video === nextVideo) return;
    if (video !== nextVideo) {
      video?.removeEventListener('resize', fitPicture);
      video?.removeEventListener('volumechange', volumeLabel);
      video = nextVideo;
      video?.addEventListener('resize', fitPicture);
      video?.addEventListener('volumechange', volumeLabel);
    }
    kind = nextKind; ready = nextReady; update();
  }
  layout.addEventListener('change', () => {
    if (layout.value === 'crowd' && kind === 'youtube') disconnectReference();
    update();
  });
  el('choose-source').addEventListener('click', () => { el('sources').open = true; });
  el('open-overlay').addEventListener('click', () => {
    layout.value = 'overlay'; update(); panel.scrollIntoView({ block: 'start' }); layout.focus({ preventScroll: true });
  });
  el('crowd-only').addEventListener('change', e => { panel.dataset.crowdOnly = String(e.target.checked); });
  function setOpacity() {
    panel.style.setProperty('--layer-opacity', String(Number(opacity.value) / 100));
    el('opacity-value').value = `${opacity.value}%`;
  }
  opacity.addEventListener('input', setOpacity);
  el('mute-reference').addEventListener('click', () => { if (video) { video.muted = !video.muted; volumeLabel(); } });
  new ResizeObserver(fitPicture).observe(sourceScreen);
  const settings = el('monitor-settings');
  function showSettings(open) {
    panel.classList.toggle('settings-open', open);
    el('monitor-options').hidden = expanded && !open;
    settings.setAttribute('aria-expanded', String(open));
    settings.textContent = open ? 'Hide settings' : 'Show settings';
  }
  settings.addEventListener('click', () => showSettings(!panel.classList.contains('settings-open')));
  connectFullscreen(panel, el('room-fullscreen'), open => {
    expanded = open;
    document.body.classList.toggle('performance-view', open);
    el('composition-name').hidden = settings.hidden = !open;
    showSettings(false); fitPicture();
  }, message => { el('presentation-status').textContent = message; });
  setOpacity(); setSource(null, false);
  return { setSource };
}
