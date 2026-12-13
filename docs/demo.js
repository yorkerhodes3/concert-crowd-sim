import { mountCrowd } from './crowd/overlay.js';
import { getPreset } from './crowd/presets.js';
import { motions } from './crowd/choreography.js';
import { middleZ } from './crowd/rig.js';
import { connectFullscreen } from './fullscreen.js';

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

function connectStageView() {
  const tools = byId('toggle-desk'), desk = byId('desk');
  function showDesk(show) {
    desk.hidden = !show;
    tools.setAttribute('aria-expanded', String(show));
    tools.textContent = show ? 'Hide controls' : 'Show controls';
  }
  tools.addEventListener('click', () => showDesk(desk.hidden));
  connectFullscreen(byId('main'), byId('fullscreen'), open => {
    document.body.classList.toggle('stage-view', open);
    tools.hidden = !open;
    showDesk(!open);
  }, message => { byId('screen-status').textContent = message; });
}

connectStageView();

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
    outcome(`Wave: ${pace.value} beats outward; a slower, staggered return.`);
  }
  byId('wave').addEventListener('click', sendWave);
  pace.addEventListener('change', () => { if (crowd.wavePace !== null) sendWave(); });
  byId('chant').addEventListener('click', () => {
    const from = byId('chant-lead').value, to = from === 'left' ? 'right' : 'left';
    crowd.cue('chant', { from });
    outcome(`Chant: ${from} calls toward ${to}; ${to} answers after four beats.`);
  });
  const movement = byId('movement'), signal = byId('leader-input'), target = byId('stage-target');
  for (const [id, motion] of Object.entries(motions)) movement.add(new Option(motion.label, id));
  function showTargets() {
    const follow = movement.value === 'follow';
    byId('movement-hint').textContent = motions[movement.value].hint;
    byId('leader-tools').hidden = !follow;
    byId('target-tools').hidden = !(movement.value === 'look-gather' || (follow && signal.value !== 'walk'));
  }
  function cueMovement() {
    const name = movement.value, x = Number(target.value);
    let options = {};
    if (name === 'look-gather') options = { target: { x, z: middleZ } };
    if (name === 'follow' && signal.value === 'mark') options = { target: { x, z: 2.5 } };
    if (name === 'follow' && signal.value === 'direction') options = { direction: x / 10 };
    crowd.cue(name, options);
  }
  function retarget() { if (crowd.activeMotion === movement.value) cueMovement(); }
  movement.addEventListener('change', showTargets);
  signal.addEventListener('change', () => { showTargets(); retarget(); });
  target.addEventListener('input', retarget);
  byId('cue-movement').addEventListener('click', () => {
    cueMovement();
    outcome(`Performer cue: ${motions[movement.value].label}.`);
  });
  byId('camera').addEventListener('change', event => crowd.setCamera(event.target.value));
  showTargets();
  byId('pause').addEventListener('click', () => { crowd.setPaused(!crowd.paused); viewerControls(); });
  byId('hide').addEventListener('click', () => { crowd.setVisible(!crowd.visible); viewerControls(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', viewerControls);
  viewerControls();
  byId('controls').disabled = byId('pause').disabled = byId('hide').disabled = false;
}

try {
  connect(mountCrowd(byId('stage'), { showFocus: true }));
} catch (error) {
  console.error('Crowd rehearsal could not initialize:', error);
  outcome('Crowd unavailable. The exhibit and Next control still work.');
}
