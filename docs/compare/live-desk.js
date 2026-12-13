// SPDX-License-Identifier: MIT
export function connectLiveDesk({ frameNow, scoreNow, sourceName, commit, saveScore, saveLog, jump, clock }) {
  const el = id => document.getElementById(id);
  const review = el('review'), tuner = el('tuner'), select = el('tune-target'), fader = el('attack-fader'), log = [];
  const noteHelp = el('note-anchor').textContent;
  const fields = { fadeIn: el('live-in'), fadeOut: el('live-out'), strength: el('live-strength') };
  let generation = 0, mark = null;
  function snapshot() {
    const f = frameNow();
    return { score: scoreNow().title, reference: sourceName(), seconds: Math.min(scoreNow().duration, Number(f.time.toFixed(3))),
      beat: f.bpm === null ? null : Number((f.beat + 1).toFixed(3)), bpm: f.bpm, passage: f.chapter.title,
      actions: f.layers.map(l => l.cue.action) };
  }
  function showTuner(open) {
    tuner.hidden = !open; el('tune-cue').setAttribute('aria-expanded', String(open));
  }
  function syncFader(cue) {
    fader.disabled = !cue;
    if (!cue) return;
    fader.min = String(Math.min(0.001, cue.fadeIn));
    fader.max = String(Math.max(cue.fadeIn, cue.end - cue.start - cue.fadeOut));
    fader.value = String(cue.fadeIn);
    fader.setAttribute('aria-valuetext', `${cue.fadeIn} seconds`);
  }
  function cueFields() {
    const cue = scoreNow().cues[select.selectedIndex];
    for (const [k, input] of Object.entries(fields)) {
      input.value = cue ? String(cue[k]) : '';
      input.disabled = !cue || (k === 'strength' && cue.action === 'settle');
    }
    select.disabled = el('halve-in').disabled = el('apply-live').disabled = !cue;
    syncFader(cue);
    el('tune-status').textContent = cue ? '' : 'This score has no cues. Add one under Rewire the score first.';
  }
  function showNotes() {
    el('notes').replaceChildren(...scoreNow().notes.map(note => {
      const li = document.createElement('li'), time = document.createElement('button');
      time.type = 'button'; time.textContent = clock(note.at);
      time.setAttribute('aria-label', `Pause at note, ${clock(note.at)}`);
      time.addEventListener('click', () => jump(note.at));
      li.append(time, document.createTextNode(` ${note.rating ? note.rating + ': ' : ''}${note.text}`));
      return li;
    }));
  }
  function reset() {
    generation++;
    select.replaceChildren(...scoreNow().cues.map(c =>
      new Option(`${c.id + 1}. ${c.action} · ${c.section} · ${clock(c.start)}–${clock(c.end)}`, String(c.id))));
    cueFields(); showNotes();
    el('note-status').textContent = mark ? 'The score was replaced. Mark a time in this score before saving your text.' : '';
  }
  function updateCue(values) {
    const id = select.selectedIndex, cue = scoreNow().cues[id];
    if (!cue) return;
    try {
      const patch = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== cue[k]));
      if (!Object.keys(patch).length) { el('tune-status').textContent = 'No cue changes to apply.'; return; }
      commit(raw => ({ ...raw, cues: raw.cues.map((c, i) => i === id ? { ...c, ...patch } : c) }));
      for (const [k, v] of Object.entries(patch)) fields[k].value = String(v);
      syncFader(scoreNow().cues[id]);
      el('tune-status').textContent = `Updated cue ${id + 1} (${cue.action}) in the active score JSON.`;
    } catch (error) {
      syncFader(cue);
      el('tune-status').textContent = `Not applied: ${error.message}`;
    }
  }
  el('tune-cue').addEventListener('click', () => {
    if (!tuner.hidden) { showTuner(false); return; }
    review.open = false; showTuner(true);
    const active = frameNow().layers.at(-1);
    if (active) select.value = String(active.cue.id);
    cueFields();
    if (!active && select.options.length) el('tune-status').textContent = 'No cue at this point. Choose the cue you want to edit.';
    if (!select.disabled) select.focus();
  });
  select.addEventListener('change', cueFields);
  fader.addEventListener('input', () => {
    const seconds = Math.max(Number(fader.min), Math.min(Number(fader.max), Number(fader.valueAsNumber.toFixed(3))));
    updateCue({ fadeIn: seconds });
  });
  el('tune-form').addEventListener('submit', event => {
    event.preventDefault();
    updateCue(Object.fromEntries(Object.entries(fields).map(([k, input]) => [k, input.valueAsNumber])));
  });
  el('halve-in').addEventListener('click', () => updateCue({ fadeIn: scoreNow().cues[select.selectedIndex].fadeIn / 2 }));
  el('export-live').addEventListener('click', saveScore);
  el('export-noted').addEventListener('click', saveScore);
  el('mark-note').addEventListener('click', () => {
    mark = { generation, point: snapshot() };
    const p = mark.point, musicalTime = p.beat === null ? 'unmetered' : `beat ${p.beat.toFixed(2)}`;
    el('note-anchor').textContent = `Marked ${clock(p.seconds)} · ${musicalTime} · ${p.passage}. Typing will not move this mark.`;
    showTuner(false); review.open = true; el('note-status').textContent = ''; el('comment').focus();
  });
  el('add-note').addEventListener('click', () => {
    const comment = el('comment').value.trim(), rating = el('rating').value;
    if (!comment) { el('note-status').textContent = 'Describe an observable difference or match first.'; el('comment').focus(); return; }
    if (mark && mark.generation !== generation) {
      el('note-status').textContent = 'Not saved: this mark belongs to another score. Use Mark note now to take a new time.'; return;
    }
    mark ??= { generation, point: snapshot() };
    try {
      const point = mark.point, note = { at: point.seconds, text: comment, rating };
      commit(raw => ({ ...raw, notes: [...(raw.notes ?? []), note] }));
      log.push({ ...point, rating, comment }); showNotes();
      el('comment').value = ''; el('save-notes').disabled = false;
      mark = null; el('note-anchor').textContent = noteHelp;
      el('note-status').textContent = `Saved at ${clock(note.at)} in the active JSON and session log.`;
    } catch (error) { el('note-status').textContent = `Not saved: ${error.message}`; }
  });
  el('save-notes').addEventListener('click', () => saveLog(log));
  reset();
  return { reset };
}
