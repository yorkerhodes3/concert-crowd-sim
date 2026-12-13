// SPDX-License-Identifier: MIT
export function connectFullscreen(target, button, onChange, report) {
  let expanded = false, previousScroll = 0;
  function setView(open, notice = '') {
    expanded = open;
    button.textContent = open ? 'Exit full screen' : 'Full screen';
    onChange(open);
    report(notice);
    if (!open) window.scrollTo(0, previousScroll);
    button.focus({ preventScroll: true });
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === target) setView(true);
    else if (expanded) setView(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded && !document.fullscreenElement) setView(false);
  });
  button.addEventListener('click', async () => {
    if (expanded) {
      if (!document.fullscreenElement) { setView(false); return; }
      try { await document.exitFullscreen(); }
      catch (error) { report(`Could not exit full screen: ${error.message}. Use the browser's exit control.`); }
      return;
    }
    previousScroll = window.scrollY;
    if (document.fullscreenEnabled && target.requestFullscreen) {
      try { await target.requestFullscreen(); return; }
      catch (error) { console.warn('Browser declined full screen:', error); }
    }
    setView(true, 'Browser full screen is unavailable. The visual fills this tab instead.');
  });
  button.hidden = false;
}
