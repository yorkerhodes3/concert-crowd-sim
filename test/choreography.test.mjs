import assert from 'node:assert/strict';
import test from 'node:test';
import { motions } from '../docs/crowd/choreography.js';
import { applyCue, cueAt, makeAudience, pose, resting } from '../docs/crowd/model.js';
import { getPreset } from '../docs/crowd/presets.js';
import { floorWidth, middleZ, stagePoint } from '../docs/crowd/rig.js';

const cast = makeAudience(41), dancers = cast.filter(p => !p.watcher), scene = getPreset('your-turn');
const start = (name, options) => applyCue(resting, name, 0, options);
const sample = (person, state, beat) => pose(person, scene, state, beat).spatial;
const dist = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));
const spread = list => Math.max(...list) - Math.min(...list);

test('raised hands share a side-to-side phrase without identical wrist paths', () => {
  const cue = start('hands-sway');
  for (const [beat, sign] of [[1.14, 1], [3.14, -1]]) {
    const shifts = dancers.map(p => {
      const rig = sample(p, cue, beat), side = p.hand > 0 ? 1 : 0;
      assert.ok(rig.hands[side][1] > rig.head[1] + 0.1 * p.build);
      return rig.hands[side][0] - rig.shoulders[side][0];
    });
    assert.ok(shifts.every(v => sign * v > 0.04));
    assert.ok(spread(shifts) > 0.12);
  }
  const still = sample(cast.find(p => p.watcher), cue, 2);
  assert.ok(still.hands.every(h => h[1] < still.shoulders[0][1]));
});

test('a pumping fist retracts on a bent arm; people have different bone proportions, not stretching limbs', () => {
  const cue = start('fist-pump');
  assert.ok(spread(dancers.map(p => p.upperArm / p.build)) > 0.05);
  for (const p of dancers) {
    const i = p.hand > 0 ? 1 : 0, high = sample(p,cue,3.14), low = sample(p,cue,3.64);
    assert.equal(high.fists[i],true); assert.equal(high.fists[1-i],false);
    assert.ok(high.hands[i][1] - low.hands[i][1] > 0.19 * p.build);
    assert.ok(dist(high.shoulders[i],high.hands[i]) < 0.92 * (p.upperArm + p.forearm));
    for (const r of [high,low]) {
      assert.ok(Math.abs(dist(r.shoulders[i], r.elbows[i]) - p.upperArm) < 1e-8);
      assert.ok(Math.abs(dist(r.elbows[i], r.hands[i]) - p.forearm) < 1e-8);
    }
  }
});

test('jumpers compress on the ground, leave it and absorb the landing with unequal heights and timing', () => {
  const cue = start('jump'), heights = [], starts = [];
  for (const p of dancers.slice(0,32)) {
    let peak = 0, dipped = false, airborne = false, landed = false;
    for (let k=0;k<=200;k++) {
      const r=sample(p,cue,4+k/100), y=r.root[1];
      assert.ok(y >= 0);
      const compressed = r.hip[1] < 0.88 * p.build && y === 0;
      if (compressed && !airborne) dipped = true;
      if (dipped && y > 0.03 && !airborne) { airborne = true; starts.push(k); }
      if (airborne && compressed) landed = true;
      peak = Math.max(peak,y/p.build);
    }
    assert.ok(landed); heights.push(peak);
  }
  assert.ok(spread(heights)>0.15 && spread(starts)>5);
});

test('spins are whole turns around vertical, in both directions, by changing subsets on different phrases', () => {
  const cue = start('spin');
  function turns(from) {
    return cast.map(p => {
      let sum=0, previous=sample(p,cue,from).heading;
      for (let k=1;k<=140;k++) {
        const r=sample(p,cue,from+4*k/140), delta=r.heading-previous;
        sum+=Math.atan2(Math.sin(delta),Math.cos(delta)); previous=r.heading;
        assert.ok(dist(r.root,p.home)<0.20);
      }
      return sum;
    });
  }
  const first=turns(4.22), second=turns(8.22);
  assert.ok(first.some(v=>v>6) && first.some(v=>v< -6));
  assert.ok(first.filter(v=>Math.abs(v)<0.2).length > cast.length/2);
  assert.ok(first.some((v,i)=>Math.abs(v)>6 && Math.abs(second[i])<0.2));
});

test('both clapping palms meet and reopen above the crown, including on short arms', () => {
  const cue=start('overhead-clap');
  for (const p of dancers) {
    const gaps=[];
    for (let k=0;k<=24;k++) {
      const r=sample(p,cue,3+k/24);
      assert.ok(r.hands.every(h=>h[1]>r.head[1]+0.15*p.build));
      gaps.push(dist(...r.hands)/p.build);
    }
    assert.ok(Math.min(...gaps)<0.05 && Math.max(...gaps)>0.52);
  }
});

test('a moving mark draws attention from both sides; a host arm signal can turn both sides the same way', () => {
  const left=dancers.find(p=>p.home[0]<-6), right=dancers.find(p=>p.home[0]>6);
  const center=dancers.filter(p=>p.row>=2).reduce((a,b)=>Math.abs(a.home[0])<Math.abs(b.home[0])?a:b);
  const walk=start('follow');
  assert.ok(sample(center,walk,2).heading>0.2 && sample(center,walk,6).heading< -0.2);
  const mark=start('follow',{target:{x:0,z:2.5}});
  assert.ok(sample(left,mark,3).heading>0 && sample(right,mark,3).heading<0);
  const sweep=applyCue(mark,'follow',4,{direction:-1});
  assert.equal(sweep.group.startBeat,mark.group.startBeat);
  assert.deepEqual(sample(right,sweep,4),sample(right,mark,4));
  for (const p of [left,right]) {
    const r=sample(p,sweep,6), i=p.hand>0?1:0;
    assert.ok(r.heading< -0.5 && stagePoint(r,r.hands[i])[0]<stagePoint(r,r.shoulders[i])[0]-0.16);
  }
  let live=sweep;
  for (let k=0;k<=120;k++) live=applyCue(live,'follow',7+k/60,{direction:k/60-1});
  assert.ok(sample(center,live,9.20).heading>0, 'a stream of updates must not starve the follower');
  assert.throws(()=>applyCue(live,'follow',10,{target:{x:NaN,z:1}}),/finite/);
  assert.throws(()=>applyCue(live,'follow',10,{target:{x:1,z:2},direction:1}),/either/);
});

test('dance pockets contract in X and Z and expand back; an observation gathers locally and holds', () => {
  const dance=start('dance-gather'), observe=start('look-gather',{target:{x:0,z:middleZ}});
  for (const p of dancers) {
    const center=[(Math.floor(p.x*4)+0.5)*floorWidth/4-floorWidth/2,0,middleZ], before=dist(p.home,center);
    assert.ok(dist(sample(p,dance,4.14).root,center)<before*0.52);
    assert.ok(dist(sample(p,dance,8.14).root,center)>before*0.99);
  }
  const near=dancers.find(p=>p.home[0]>1.6 && p.home[0]<2.5 && p.row===3);
  const early=sample(near,observe,1.3), held=sample(near,observe,6);
  assert.ok(Math.abs(early.heading)>0.1 && dist(early.root,near.home)<0.02);
  assert.ok(Math.abs(held.root[0]-near.home[0])>0.1 && Math.abs(held.root[2]-near.home[2])>0.1);
  assert.ok(dist(held.root,[0,0,middleZ])>=1.1 && dist(held.root,near.home)<=1.6);
  assert.deepEqual(sample(near,observe,12).root,held.root);
  for (const p of cast.filter(p=>Math.abs(p.home[0])>6 || p.watcher)) assert.equal(dist(sample(p,observe,8).root,p.home),0);
  const stop=applyCue(observe,'settle',12), half=sample(near,stop,12.5);
  assert.ok(Math.abs(dist(half.root,near.home)-dist(held.root,near.home)/2)<1e-8);
  assert.equal(sample(near,stop,13),null);
});

test('all eight motion rigs can be sampled out of order without a browser or camera', () => {
  const cast2=makeAudience(41);
  for (const name of Object.keys(motions)) {
    const state=applyCue(resting,name,2.1);
    assert.equal(cueAt(state.group,2.99),null);
    const group=cueAt(state.group,6.35);
    for (const p of cast.filter((_,i)=>i%13===0)) {
      const r=pose(p,scene,state,6.35,group).spatial;
      sample(p,state,22);
      assert.deepEqual(r,sample(cast2[p.id],state,6.35));
      for (const point of [r.head,...r.shoulders,...r.elbows,...r.hands]) {
        assert.ok(stagePoint(r,point).every(Number.isFinite));
      }
    }
    assert.equal(applyCue(state,'release',4),state);
    assert.equal(sample(cast[0],applyCue(state,'call',4),5),null);
  }
});
