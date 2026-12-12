import { mountCrowd } from './crowd/overlay.js';
import { getPreset } from './crowd/presets.js';

const byId = id => document.getElementById(id);
const exhibits = [
  ['First light', 'Amber rising over the house.'],
  ['Blue hour', 'The room turns toward a cooler horizon.'],
  ['Afterglow', 'Violet lines linger after the reveal.'],
];
let exhibit = 0;
const outcome = message => { byId('outcome').textContent = message; };
function advance() {
  exhibit = (exhibit + 1) % exhibits.length;
  const [title, detail] = exhibits[exhibit];
  byId('stage').dataset.exhibit = String(exhibit);
  byId('exhibit-number').textContent = `0${exhibit + 1} of 03`;
  byId('exhibit-title').textContent = title;
  byId('exhibit-detail').textContent = detail;
}
byId('next').addEventListener('click', () => { advance(); outcome('Exhibit advanced. No crowd cue was sent.'); });

function connect(crowd) {
  const picker = byId('preset');
  const current = () => getPreset(picker.value);
  function viewerControls() {
    byId('pause').textContent = crowd.paused ? 'Resume crowd' : 'Pause crowd';
    byId('hide').textContent = crowd.visible ? 'Hide crowd' : 'Show crowd';
  }
  picker.addEventListener('change', () => {
    crowd.setPreset(picker.value);
    const scene = current();
    byId('tempo').textContent = `${scene.bpm} BPM · silent clock`;
    byId('guidance').textContent = scene.description;
    byId('invite').textContent = `Invite ${scene.section}`;
    outcome(`${scene.name} ready. No call is open.`);
  });
  byId('invite').addEventListener('click', () => {
    outcome(crowd.cue('call') ? `Listening: ${current().section}. Holding for your reveal.` : 'Still listening. No second call opened.');
  });
  byId('reveal').addEventListener('click', () => {
    advance();
    outcome(crowd.cue('release') ? `Reply: ${current().section}, on the next beat.` : 'Exhibit revealed. No open call to answer.');
  });
  byId('cancel').addEventListener('click', () => { crowd.cue('settle'); outcome('Settled. No reply is pending.'); });
  const pace = byId('wave-pace');
  function sendWave() {
    crowd.cue('wave', { beatsPerCrossing: Number(pace.value) });
    outcome(`Wave: ${pace.value} beats from edge to edge, returning at each end.`);
  }
  byId('wave').addEventListener('click', sendWave);
  pace.addEventListener('change', () => { if (crowd.wavePace !== null) sendWave(); });
  byId('chant').addEventListener('click', () => {
    const from = byId('chant-lead').value, to = from === 'left' ? 'right' : 'left';
    crowd.cue('chant', { from });
    outcome(`Chant: ${from} calls toward ${to}; ${to} answers after four beats.`);
  });
  byId('pause').addEventListener('click', () => { crowd.setPaused(!crowd.paused); viewerControls(); });
  byId('hide').addEventListener('click', () => { crowd.setVisible(!crowd.visible); viewerControls(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', viewerControls);
  viewerControls();
  byId('controls').disabled = byId('pause').disabled = byId('hide').disabled = false;
}

try {
  connect(mountCrowd(byId('stage')));
} catch (error) {
  console.error('Crowd rehearsal could not initialize:', error);
  outcome('Crowd unavailable. The exhibit and Next control still work.');
}
