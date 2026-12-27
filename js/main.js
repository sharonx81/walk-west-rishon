// Starts the city, runs the loop, moves the camera and the character.
import { mat, loadSurfaces, T, U, renderer, scene, camera, canvas, env, updateEnv, aimShadow, clamp, lerp, rnd, sun } from './core.js';
import * as city from './city.js';
import * as life from './life.js';
import { play, ambience, startAudio } from './audio.js';
import { buildUI } from './ui.js';
import { tx } from './text.js';
const J = async (n, tick) => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw Error(n); const j = await r.json(); tick(); return j; };
const breathe = () => new Promise(r => setTimeout(r, 16));
export const MODES = ['top', 'cat', 'dog', 'crow', 'bat', 'roach', 'human', 'drone'];
export const SPEC = { // walk, run, jump speed, body radius, camera distance, camera height, eye height
  cat: [1.7, 6.2, 5.6, .16, 1.35, .42, .3], dog: [2, 7.5, 4.4, .26, 2.3, .85, .62], human: [1.7, 5, 4, .28, 3.3, 1.75, 1.66], roach: [.35, 1.1, 1.5, .02, .2, .07, .03], crow: [6, 15, 0, .2, 1.7, .5, .3], bat: [5, 13, 0, .2, 1.7, .5, .3], drone: [7, 19, 0, .25, 1.5, .42, .0] };
export const S = { mode: 'top', pos: new T.Vector3(), vel: new T.Vector3(), yaw: 1.62, pitch: -.42, head: 0, dist: 330, first: false, zoom: 1, ground: true, fly: false, st: { speed: 0, ph: 0 }, move: { x: 0, y: 0, run: 0 }, hold: {}, fov: 52, photo: false };
let roads = [], quality = 'auto', Q, creature, npc = [], refs = {}, ui, paused = false, tallest, laps = { a: null, sum: 0 };
export const isFlyer = m => m == 'crow' || m == 'bat' || m == 'drone';
export const mapData = { get roads() { return roads; }, B: city.B, layers: null };

const TIERS = { low: { dpr: 1, sh: 1024, near: 28, n: 60, dens: .4, sf: .5, bal: 0, gr: 0, fz: 6 }, mid: { dpr: 1.35, sh: 2048, near: 42, n: 110, dens: .7, sf: .7, bal: 1, gr: 5000, fz: 10 }, high: { dpr: 2, sh: 2048, near: 75, n: 190, dens: 1, sf: 1, bal: 1, gr: 9000, fz: 14 }, max: { dpr: 3, sh: 4096, near: 120, n: 260, dens: 1, sf: 1.2, bal: 1, gr: 9000, fz: 18 } };
export function setQuality(q, tier) { quality = q; const phone = matchMedia('(pointer:coarse)').matches; Q = TIERS[tier || (q == 'auto' ? (phone ? 'mid' : 'high') : q)]; S.tier = Q; if (sun.shadow.mapSize.x != Q.sh) { sun.shadow.mapSize.set(Q.sh, Q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } life.setTreeRange(Q.near, Q.n); life.setFuzz(Q.fz); if (refs.bits) refs.bits.visible = !!Q.bal; resize(); renderer.shadowMap.needsUpdate = true; try { localStorage.setItem('rishon.q', q); } catch { } }
export const getQuality = () => quality;
let scale = 1; function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr) * scale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

export const PLACES = {};
export async function start(step, at, toast) {
  const t = tx(); let done = 0; const tick = () => step(.02 + ++done / 6 * .38, t.loading);
  const [bs, gr, rd, pi, tr, pr] = await Promise.all(['buildings', 'ground', 'roads', 'pitches', 'trees', 'props'].map(n => J(n, tick)));
  await Promise.race([document.fonts?.load('800 40px Assistant', 'אב'), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
  step(.44, t.building(bs.length.toLocaleString())); await breathe();
  const folk = life.loadPeople(), surf = loadSurfaces(matchMedia('(pointer:coarse)').matches && (navigator.deviceMemory || 8) < 6 ? 256 : 512);
  roads = rd.map(([c, n, e, v]) => { const p = []; for (let i = 0; i < v.length; i += 2) p.push([v[i] / 10, v[i + 1] / 10]); return { c, n, e, p }; });
  const P = Object.fromEntries(pr); mapData.layers = city.buildGround(gr); step(.52, t.building(bs.length.toLocaleString())); await breathe();
  refs = city.buildBuildings(bs); tallest = refs.tallest; step(.68, t.building(bs.length.toLocaleString())); await breathe();
  city.buildPaint(roads, P.cross, P.bays); city.buildPitches(pi); city.buildProps(P, mapData.layers); city.buildSigns(P.names); step(.78, t.almost); await breathe();
  await surf; Object.assign(refs, await life.buildTrees(tr)); step(.86, t.almost); await breathe();
  life.buildGrass(mapData.layers, city.B); life.buildCars(roads, P.stalls); await folk; life.buildPeople(); step(.93, t.almost); await breathe();
  const st = city.places.stadium, B0 = life.BIG;
  Object.assign(PLACES, { park: [B0.x + 7, B0.z + 6, -2.3], stadium: [st.x, st.z, 1.6], center: [-571 + 24, 60 + 30, .6], mall: [303 - 60, 250 + 6, -1.6], cinema: [-6 - 40, -662 + 84, 0], skate: [city.places.skate?.x ?? -280, city.places.skate?.z ?? -356, 1], nagid: [444, 55, 1], sea: [-3380, -2300, 1.57] });
  life.buildPigeons([[B0.x + 12, B0.z + 10], [120, 128], [-515, 50], [444, 62], [-46, -590], [-170, -735]].map(([x, z]) => free(x, z, 2)));
  life.setFuzz(6); [[B0.x - 9, B0.z + 6, 1], [210, -190, 2], [-560, 95, 3], [440, 48, 0], [60, 300, 1], [-60, -560, 2]].forEach(([x, z, v], i) => { const c = life.makeCreature('cat', v, 1), [X, Z] = free(x, z, .4); c.g.position.set(X, 0, Z); c.g.rotation.y = rnd(i, 3) * 6; scene.add(c.g); npc.push({ c, x: X, z: Z, st: { speed: 0, ph: 0, pose: ['sit', 'loaf', 'groom', 'sleep'][i % 4] } }); });
  let q = 'auto'; try { q = localStorage.getItem('rishon.q') || 'auto'; } catch { } if (!TIERS[q]) q = 'auto'; setQuality(q);
  try { Object.assign(coat, JSON.parse(localStorage.getItem('rishon.coat'))); } catch { }
  S.pos.set(-300, 0, -215); env.hour = 9.1; updateEnv(-1);
  ui = buildUI({ toast }); if (at) fromLink(at); addEventListener('resize', resize); addEventListener('hashchange', () => fromLink(location.hash));
  snapCam(); step(.97, t.almost); await breathe(); frame(0); step(1, t.almost); document.getElementById('ui').hidden = false; if (!window.__still) requestAnimationFrame(loop);
  return { resume() { paused = false; requestAnimationFrame(loop); } };
}
export const pause = () => { paused = true; };
/** nearest open spot, outside houses */
function free(x, z, r = .4) { const p = { x, y: 0, z }; for (let i = 0; i < 60; i++) { const h = city.collide(p, r, .1); if (!h) break; p.x += (rnd(i, 1) - .5) * 1.5; p.z += (rnd(i, 2) - .5) * 1.5; } return [p.x, p.z]; }

// ---------- links: #at-x-z-y-yaw-pitch-mode-hour
export const linkHash = () => `#at-${Math.round((S.pos.x + 9000) * 10)}-${Math.round((S.pos.z + 9000) * 10)}-${Math.round((S.mode == 'top' ? S.dist : S.pos.y) * 10)}-${Math.round(((S.yaw % 6.2832) + 6.2832) % 6.2832 * 1000)}-${Math.round((S.pitch + 2) * 1000)}-${MODES.indexOf(S.mode)}-${Math.round(env.hour * 100)}`;
function fromLink(h) { const m = h.match(/^#at-(\d+)-(\d+)-(\d+)-(\d+)-(\d+)-(\d)-(\d+)$/); if (!m) return; const [x, z, y, w, p, k, t] = m.slice(1).map(Number), mode = MODES[k] || 'top'; env.hour = t / 100 % 24; become(mode, true); S.pos.set(clamp(x / 10 - 9000, -4500, 2600), mode == 'top' ? 0 : y / 10, clamp(z / 10 - 9000, -3500, 3500)); if (mode == 'top') S.dist = clamp(y / 10, 25, 2400); else limit(); S.yaw = w / 1000; S.pitch = clamp(p / 1000 - 2, -1.5, 1.2); snapCam(); }

// ---------- becoming someone
export function become(m, quiet) {
  if (m == S.mode && !quiet) return; const was = S.mode; if (creature) { scene.remove(creature.g); creature.g.traverse(o => o.geometry?.dispose()); creature = null; }
  S.mode = m; S.first = false; S.zoom = 1; S.vel.set(0, 0, 0); S.st = { speed: 0, ph: 0 }; S.climb = false;
  if (m == 'top') { S.dist = was == 'top' ? S.dist : Math.max(120, S.pos.y * 1.6 + 110); S.pitch = -.6; S.pos.y = 0; }
  else { creature = life.makeCreature(m, coat[m] || 0); scene.add(creature.g); if (was == 'top') { limit(); const [x, z] = free(S.pos.x, S.pos.z, SPEC[m][3] + .3); S.pos.set(x, isFlyer(m) ? (m == 'drone' ? 34 : 14) : 0, z); } S.fly = isFlyer(m) && (S.pos.y > .5 || m == 'drone'); if (m == 'drone' && S.pos.y < 3) S.pos.y = 3; if (S.fly) { let g = city.groundAt(S.pos.x, S.pos.z, 999); if (S.pos.y < g + 2) S.pos.y = g + 3; } S.pitch = isFlyer(m) ? -.25 : -.2; S.head = S.yaw; }
  U.uWind.value = 1; blend = 1; ui?.sync(); ui?.found('all', m);
}
const limit = () => { const e = 885; const o = Math.abs(S.pos.x) > e || Math.abs(S.pos.z) > e; S.pos.x = clamp(S.pos.x, -e, e); S.pos.z = clamp(S.pos.z, -e, e); return o; };
export function jump(x, z, yaw) { if (S.mode != 'top' && (Math.abs(x) > 885 || Math.abs(z) > 885)) become('top'); if (yaw !== undefined) S.yaw = yaw; if (S.mode == 'top') { S.pos.set(x, 0, z); S.dist = Math.abs(x) > 885 ? 620 : 170; S.pitch = Math.abs(x) > 885 ? -.3 : -.55; } else { const [X, Z] = free(x, z, SPEC[S.mode][3] + .2); S.pos.set(X, S.fly ? Math.max(S.pos.y, city.groundAt(X, Z, 999) + 6) : 0, Z); S.vel.set(0, 0, 0); } snapCam(); laps.sum = 0; laps.a = null; ui?.sync(); }

// ---------- actions
const HOLD = { sit: 1, loaf: 1, groom: 1, sleep: 1, lie: 1, beg: 1 }, SHORT = { stretch: 2.4, knock: .8, hiss: 1.3, scratch: 2.6, yawn: 1.8, purr: 5, sniff: 2.4, dig: 2.6, bow: 2.2, mark: 2.4, shake: 1.3, wave: 2.4 };
export function act(a) {
  startAudio(); const m = S.mode, st = S.st; st.voice = 0; if (st.climb && a != 'jump') return;
  if (a == 'jump') { if (S.ground && !st.climb) { S.vel.y = SPEC[m][2]; S.ground = false; st.pose = st.act = null; if (m != 'human') play.step(m); } }
  else if (a == 'meow') { play.meow(); st.voice = .6; ui.found('meow'); } else if (a == 'bark') { play.bark(); st.voice = .4; } else if (a == 'caw') play.caw(); else if (a == 'squeak') play.squeak();
  else if (HOLD[a]) { st.act = null; st.pose = st.pose == a ? null : a; } else if (SHORT[a]) { if (a != 'purr') st.pose = null; st.act = a; st.actT = SHORT[a]; if (a != 'dig') play[a]?.(); if (a == 'knock') setTimeout(() => S.mode == m && knock(), 330); if (a == 'mark') ui.toast(tx().marked); }
  if (/meow|bark|wave|hiss/.test(a)) for (const p of life.people) if (p.x !== undefined && Math.hypot(p.x - S.pos.x, p.z - S.pos.z) < 9) p.look = 2.6;
}
// something for the cat to push off
const pot = { t: 9, v: new T.Vector3(), w: new T.Vector3(), m: null };
function knock() { pot.m ||= (() => { const m = new T.Mesh(new T.LatheGeometry([[0, 0], [.035, 0], [.05, .085], [.056, .085], [.056, .1], [.044, .1], [.04, .02], [0, .02]].map(p => new T.Vector2(...p)), 18), mat({ color: 0xb45f3a, side: T.DoubleSide }, { key: 'pot' })); m.castShadow = true; scene.add(m); return m; })(); const f = [-Math.sin(S.head), -Math.cos(S.head)]; pot.m.position.set(S.pos.x + f[0] * .3, S.pos.y + .04, S.pos.z + f[1] * .3); pot.m.rotation.set(0, 0, 0); pot.v.set(f[0] * 1.5, 1.1, f[1] * 1.5); pot.w.set(7, 0, 5); pot.t = 0; pot.m.visible = true; play.clink(); }
function movePot(dt) { if (!pot.m || pot.t > 8) { if (pot.m) pot.m.visible = false; return; } pot.t += dt; const p = pot.m.position; pot.v.y -= 9.8 * dt; p.addScaledVector(pot.v, dt); const g = city.groundAt(p.x, p.z, p.y + .1) + .045; if (p.y < g) { if (pot.v.y < -.7) play.clink(); p.y = g; pot.v.y *= -.32; pot.v.x *= .6; pot.v.z *= .6; pot.w.multiplyScalar(.55); } pot.m.rotation.x += pot.w.x * dt; pot.m.rotation.z += pot.w.z * dt; }
export let coat = { cat: 0, dog: 0 };
export function nextCoat() { const m = S.mode, n = life.COATS[m]; if (!n) return; coat[m] = (coat[m] + 1) % n; try { localStorage.setItem('rishon.coat', JSON.stringify(coat)); } catch { } const st = S.st; scene.remove(creature.g); creature.g.traverse(o => o.geometry?.dispose()); creature = life.makeCreature(m, coat[m]); scene.add(creature.g); st.cur = null; }
// ---------- per-frame movement
const F = new T.Vector3(), R = new T.Vector3(), v = new T.Vector3(); let stepD = 0, edgeT = 0;
function move(dt) {
  const m = S.mode, mv = S.move, st = S.st, sp = SPEC[m]; const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw); // looking along -(sin, cos)
  F.set(-sy, 0, -cy); R.set(cy, 0, -sy); let mag = Math.min(1, Math.hypot(mv.x, mv.y));
  if (m == 'top') { const k = S.dist * .9 * dt * (mv.run ? 2.2 : 1); S.pos.addScaledVector(F, mv.y * k).addScaledVector(R, mv.x * k); S.pos.x = clamp(S.pos.x, -4300, 2300); S.pos.z = clamp(S.pos.z, -3200, 3200); if (S.hold.jump) S.dist = Math.min(2400, S.dist * (1 + dt)); if (S.hold.down) S.dist = Math.max(25, S.dist * (1 - dt)); return; }
  if (mag > .05) { st.pose = null; if (!/^(sniff|purr)$/.test(st.act || '')) st.act = null; } const run = mv.run || mag > .92 && mv.touch; const V = mag * (run ? sp[1] : sp[0]); v.set(0, 0, 0).addScaledVector(F, mv.y).addScaledVector(R, mv.x); if (v.lengthSq() > 1e-4) v.normalize().multiplyScalar(V);
  const acc = 1 - Math.exp(-dt * (S.fly ? 2.4 : S.ground ? 11 : 3)); S.vel.x = lerp(S.vel.x, v.x, acc); S.vel.z = lerp(S.vel.z, v.z, acc);
  const flyer = isFlyer(m), up = (S.hold.jump ? 1 : 0) - (S.hold.down ? 1 : 0);
  if (flyer && !S.fly && S.hold.jump) { S.fly = true; S.ground = false; play.wings(); }
  let hit = null;
  if (S.fly) { S.vel.y = lerp(S.vel.y, up * (m == 'drone' ? 7 : 6.5) + (m != 'drone' && !up && mag > .3 && !S.first ? 0 : 0), 1 - Math.exp(-dt * 3)); st.up = up > 0; }
  else if (st.climb) S.vel.y = up > 0 ? 3.2 : -2.2; else S.vel.y -= 13.5 * dt;
  S.pos.x += S.vel.x * dt; S.pos.z += S.vel.z * dt; const st0 = S.ground ? sp[2] > 3 ? .35 : .02 : .12; hit = city.collide(S.pos, sp[3], st0); S.pos.y += S.vel.y * dt;
  if (m == 'cat' || m == 'roach') { const press = hit && !hit.b.soft && (v.x * hit.x + v.z * hit.z) < -.2 * V; if (press && S.hold.jump && (S.vel.y < 2.2 || st.climb)) { st.climb = true; st.cn = hit; } else if (st.climb && (!hit || !S.hold.jump)) { if (!hit) { S.pos.x -= st.cn.x * .35; S.pos.z -= st.cn.z * .35; S.vel.y = 1.2; } st.climb = false; } }
  const g = city.groundAt(S.pos.x, S.pos.z, S.pos.y, st0 + Math.max(0, -S.vel.y * dt)); const fl = m == 'drone' ? g + .4 : g;
  if (S.pos.y <= fl + (S.ground && !S.fly ? .06 : 0) && S.vel.y <= 0) { if (!S.ground && S.vel.y < -4) play.land(); S.pos.y = fl; S.vel.y = 0; if (S.fly && m != 'drone') { S.fly = false; } S.ground = true; } else if (!S.fly) S.ground = false; if (S.fly) S.ground = false;
  if (S.pos.y > 420) S.pos.y = 420; if (limit() && (edgeT -= dt) < 0) { edgeT = 9; ui.toast(tx().edge); }
  const hs = Math.hypot(S.vel.x, S.vel.z); st.speed = hs / sp[1] * (hs < .1 ? 0 : 1); st.speed = Math.max(st.speed, clamp(hs / sp[0]) * .5); st.air = !S.ground && !S.fly && !st.climb; st.fly = S.fly; st.ph += hs * dt * (m == 'human' ? 3.3 : m == 'dog' ? 5.2 : m == 'cat' ? 9 : 34);
  if (hs > .15) { const h = Math.atan2(S.vel.x, S.vel.z) + Math.PI; const d = Math.atan2(Math.sin(h - S.head), Math.cos(h - S.head)); S.head += d * Math.min(1, dt * (S.fly ? 3.5 : 9)); st.turn = lerp(st.turn || 0, d, Math.min(1, dt * 5)); } else st.turn = lerp(st.turn || 0, 0, Math.min(1, dt * 5)); if (st.climb) S.head = Math.atan2(-st.cn.x, -st.cn.z) + Math.PI;
  if (S.ground && hs > .3 && (stepD += hs * dt) > (m == 'human' ? .75 : .5)) { stepD = 0; if (m == 'human' || m == 'dog') play.step(m); }
  if (st.actT > 0) { const q = st.actT; st.actT -= dt; if (st.act == 'dig' && Math.floor(q * 5) != Math.floor(st.actT * 5)) play.dig(); if (st.act == 'scratch' && Math.floor(q * 9) != Math.floor(st.actT * 9)) play.scratchOne(); if (st.actT <= 0) st.act = null; } if (st.voice > 0) st.voice -= dt;
}
// ---------- camera
const cp = new T.Vector3(), cq = new T.Quaternion(), look = new T.Vector3(), e = new T.Euler(0, 0, 0, 'YXZ'), tp = new T.Vector3(), tq = new T.Quaternion(); let blend = 0; const dirV = new T.Vector3();
function aim() {
  const m = S.mode; e.set(S.pitch, S.yaw, 0); tq.setFromEuler(e); dirV.set(0, 0, -1).applyQuaternion(tq);
  if (m == 'top') { tp.copy(S.pos).addScaledVector(dirV, -S.dist); tp.y = Math.max(tp.y, 3); const g = city.groundAt(tp.x, tp.z, 999); tp.y = Math.max(tp.y, g + 3); return; }
  const s = SPEC[m], eye = s[6]; if (S.first) { tp.copy(S.pos); tp.y += eye + (m == 'drone' ? -.02 : 0); const f = m == 'dog' ? .5 : m == 'cat' ? .28 : m == 'human' ? .12 : .16; tp.x -= Math.sin(S.head) * f; tp.z -= Math.cos(S.head) * f; return; }
  look.copy(S.pos); look.y += s[5]; let d = s[4] * S.zoom; if (S.photo) d *= .9; const n = 14; for (let i = 1; i <= n; i++) { const q = d * i / n; v.copy(look).addScaledVector(dirV, -q); let bad = v.y < .04; if (!bad) for (const b of city.around(v.x, v.z)) if (!(b.soft && b.h < .9) && !b.y0 && v.y < b.h + .2 && !(b.soft && city.inside(b.p, S.pos.x, S.pos.z)) && city.inside(b.p, v.x, v.z)) { bad = true; break; } if (bad) { d = Math.max(s[4] * .25, d * (i - 1) / n); break; } }
  tp.copy(look).addScaledVector(dirV, -d); tp.y = Math.max(tp.y, m == 'roach' ? .015 : .06);
}
export function snapCam() { aim(); cp.copy(tp); cq.copy(tq); blend = 0; }
const under = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float uK;void main(){float a=max(0.,1.-dot(v,v));gl_FragColor=vec4(.02,.02,.03,a*a*uK);}' })); under.renderOrder = 3; under.visible = false; scene.add(under);
const FOOT = { cat: [.24, .50], dog: [.42, .92], human: [.62, .5], crow: [.3, .45], bat: [.3, .4], roach: [.04, .07], drone: [.5, .5] };
let shN = 0;
function render(dt) {
  aim(); if (blend > 0) { blend = Math.max(0, blend - dt / 1.6); const k = 1 - Math.exp(-dt * lerp(16, 3, blend)); cp.lerp(tp, k); cq.slerp(tq, k); if (blend == 0 && cp.distanceTo(tp) > .5) blend = .05; } else { cp.lerp(tp, S.mode == 'top' ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 26)); cq.slerp(tq, 1 - Math.exp(-dt * 26)); }
  camera.position.copy(cp); camera.quaternion.copy(cq); const h = cp.y; const near = S.mode == 'roach' && !blend ? .008 : S.mode == 'top' ? clamp(h * .06, .2, 30) : blend ? .2 : .06, fov = S.photo ? S.fov : S.mode == 'top' ? (innerWidth < innerHeight ? 50 : 40) : innerWidth < innerHeight ? 68 : 58;
  if (Math.abs(camera.near - near) > near * .1 || Math.abs(camera.fov - fov) > .05) { camera.near = near; camera.fov = fov; camera.updateProjectionMatrix(); }
  U.uCam.value.copy(cp); life.updateTrees(cp); life.updateParked(cp); life.updateGrass(cp, Q.gr);
  if (creature) { creature.g.visible = !S.first && !(blend > .75); creature.g.position.copy(S.pos); if (S.mode == 'drone') creature.g.position.y += Math.sin(U.uTime.value * 1.7) * .03; creature.g.rotation.set(0, S.head + Math.PI, 0, 'YXZ'); if (S.fly) { creature.g.rotation.z = clamp(-(S.st.turn || 0) * .8, -.6, .6); creature.g.rotation.x = S.mode == 'drone' ? Math.min(.35, S.st.speed * .35) : -clamp(S.vel.y * .06, -.4, .4); } if (S.st.climb && creature.b) { creature.g.position.x += S.st.cn.x * .05; creature.g.position.z += S.st.cn.z * .05; } life.pose(S.mode, creature, S.st, dt); }
  { const f = FOOT[S.mode], g = f && !S.first && creature ? city.groundAt(S.pos.x, S.pos.z, S.pos.y + .1) : 0, up = S.pos.y - g; under.visible = !!f && !S.first && !S.st.climb && up < 3 && blend < .75; if (under.visible) { under.position.set(S.pos.x, g + (S.mode == 'roach' ? .002 : .012), S.pos.z); under.rotation.y = S.head; under.scale.set(f[0] * (1 + up), 1, f[1] * (1 + up)); under.material.uniforms.uK.value = .62 * Math.max(0, 1 - up / 3); } }
  // shadows follow the spot being looked at
  dirV.set(0, 0, -1).applyQuaternion(cq); let ext, fx, fz; if (S.mode == 'top' || h > 60) { const d = Math.min(h / Math.max(.18, -dirV.y), 1100); fx = cp.x + dirV.x * d * .85; fz = cp.z + dirV.z * d * .85; ext = clamp(d * .95, 90, 900); } else { ext = S.mode == 'roach' ? 14 : 46 + h * 1.6; const f = ext * .55; fx = cp.x + dirV.x * f; fz = cp.z + dirV.z * f; }
  const moved = aimShadow(fx, fz, ext * (Q.sf > .9 ? 1 : .85)); if (!moved && ext < 200 && ++shN % (Q.dens < 1 ? 3 : 2) == 0) renderer.shadowMap.needsUpdate = true;
  if (refs.balconies) refs.balconies.visible = !!Q.bal || h < 40;
  renderer.render(scene, camera);
}
// ---------- rain
const rain = (() => { const n = 2600, P = new Float32Array(n * 6), I = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = rnd(i, 1) * 30, y = rnd(i, 2) * 20, z = rnd(i, 3) * 30; P.set([x, y, z, x, y, z], i * 6); I[i * 2 + 1] = 1; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aE', new T.BufferAttribute(I, 1)); const m = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute float aE;uniform float uTime;uniform vec3 uCam;varying float vA;void main(){vec3 p=position;p.y-=uTime*13.;p.x+=uTime*1.2;p=mod(p-uCam,vec3(30.,20.,30.))-vec3(15.,10.,15.);p.y+=aE*.55;p.x-=aE*.05;vA=(.12+.3*aE)*smoothstep(15.,4.,length(p.xz));p+=uCam;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float vA;uniform float uWet,uNight;void main(){gl_FragColor=vec4(vec3(.78,.84,.92)*(1.-uNight*.6),vA*uWet);}' })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m); return m; })();
// ---------- sailing boats off the coast
{ const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([0, 1.2, -3, 0, 13, 0, 0, 1.2, 4, 0, .2, -5, 1.2, 1, 0, 0, .2, 5, 0, .2, 5, -1.2, 1, 0, 0, .2, -5], 3)); s.computeVertexNormals(); const l = []; for (let i = 0; i < 16; i++) l.push([-4700 - rnd(i, 1) * 3200, (rnd(i, 2) - .5) * 6500, rnd(i, 3) * 6]); const m = new T.InstancedMesh(s, new T.MeshBasicMaterial({ color: 0xf6f6f2, side: T.DoubleSide, fog: false }), l.length), q = new T.Matrix4(); l.forEach(([x, z, r], i) => m.setMatrixAt(i, q.makeRotationY(r).setPosition(x, 0, z))); m.onBeforeRender = () => m.material.color.setScalar(1 - U.uNight.value * .85); scene.add(m); }

// ---------- discoveries that depend on where you are
function discover(dt) {
  const p = S.pos, m = S.mode, st = S.st; if (m == 'top') return; const on = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r, B = life.BIG;
  if (m == 'cat' && /^(sit|loaf|lie|sleep)$/.test(st.pose || '') && on(B.x, B.z, 7.5)) ui.found(0);
  const s = city.places.stadium; if (S.ground && p.y < .5) { const dx = p.x - s.x, dz = p.z - s.z, u = dx * s.ux + dz * s.uz, w = -dx * s.uz + dz * s.ux; if (Math.abs(u) < s.L * .53 && Math.abs(w) < s.W * .56 && (Math.abs(u) > s.L * .3 || Math.abs(w) > s.W * .26)) { const a = Math.atan2(w / s.W, u / s.L); if (laps.a !== null) laps.sum += Math.atan2(Math.sin(a - laps.a), Math.cos(a - laps.a)); laps.a = a; if (Math.abs(laps.sum) > 6.2) ui.found(1); } else { laps.a = null; laps.sum = 0; } }
  if (tallest && S.ground && p.y > tallest.h - 1 && city.inside(tallest.p, p.x, p.z)) ui.found(2);
  if (m == 'cat' && st.pose == 'loaf' && p.y > .9 && p.y < 2.1 && city.around(p.x, p.z).some(b => b.soft && city.inside(b.p, p.x, p.z))) ui.found(4);
  if (m == 'dog' && st.act == 'dig' && on(-228, -297, 230)) ui.found(5);
  if (S.fly && p.y > 70 && env.hour > 17 && env.hour < 19.2 && Math.abs(Math.atan2(Math.sin(S.yaw - 1.57), Math.cos(S.yaw - 1.57))) < .6) ui.found(6);
  if (env.weather == 'rain' && on(-6, -640, 110)) ui.found(8); if (env.weather == 'sharav' && S.ground && p.y < 1 && city.places.courts.some(c => /basket/.test(c.kind) && on(c.x, c.z, c.W / 2))) ui.found(9);
  if (m == 'cat' && npc.some(n => on(n.x, n.z, 1.3))) ui.found(11);
}
// ---------- loop
let prev = 0, slow = 0, fast = 0, avg = 16, uiT = 0;
export function frame(dt) {
  U.uTime.value += dt; updateEnv(dt); ui.input(dt); move(dt); movePot(dt); const you = S.mode == 'top' ? null : S.pos; const d = S.dist > 1500 && S.mode == 'top' ? 0 : Q.dens;
  life.updateTraffic(dt, camera.position, you, d); life.updatePigeons(dt, you, () => { play.wings(); ui.found(7); }); for (const n of npc) if (Math.hypot(n.x - cp.x, n.z - cp.z) < 60) life.pose('cat', n.c, n.st, dt);
  rain.visible = U.uWet.value > .03 && cp.y < 260; discover(dt); render(dt || .016);
  ambience(U.uTime.value, { night: env.night, rain: env.w.rain, alt: cp.y, wind: S.fly ? S.st.speed : 0, drone: S.mode == 'drone', sp: S.st.speed || 0 }); if ((uiT -= dt) < 0) { uiT = .25; ui.tick(); }
}
function loop(t) { if (paused) { prev = 0; return; } requestAnimationFrame(loop); const raw = prev ? t - prev : 16; prev = t; const dt = Math.min(.06, raw / 1000); frame(dt);
  if (quality == 'auto' && raw < 400 && !document.hidden) { avg = lerp(avg, raw, .04); if (avg > 30) { fast = 0; if (++slow > 70) { slow = 0; avg = 18; if (scale > .62) { scale *= .85; resize(); } else if (Q != TIERS.low) { setQuality('auto', 'low'); ui.toast(tx().lighter); } } } else { slow = 0; if (avg < 18.5 && scale < 1 && ++fast > 900) { fast = 0; scale = Math.min(1, scale / .85); resize(); } } } }
export function snapshot() { return new Promise(done => { frame(0); const w = canvas.width, h = canvas.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0); const k = +getComputedStyle(document.getElementById('fx')).getPropertyValue('--k') || 0; if (k > .02) { const b = document.createElement('canvas'), q = b.getContext('2d'); const f = 1 / (1 + k * 7); b.width = w * f; b.height = h * f; q.drawImage(c, 0, 0, b.width, b.height); const o = document.createElement('canvas'), r = o.getContext('2d'); o.width = w; o.height = h; r.imageSmoothingQuality = 'high'; r.drawImage(b, 0, 0, w, h); const gr = r.createLinearGradient(0, 0, 0, h); [[0, 1], [.14, 1], [.38, 0], [.62, 0], [.88, 1], [1, 1]].forEach(([p, a]) => gr.addColorStop(p, `rgba(0,0,0,${a})`)); r.globalCompositeOperation = 'destination-in'; r.fillStyle = gr; r.fillRect(0, 0, w, h); g.drawImage(o, 0, 0); } c.toBlob(done, 'image/jpeg', .93); }); }
export const nearestRoad = (x, z) => { let m = 70, r = null; for (const q of roads) { if (!q.n || q.c > 11) continue; const [a, b] = q.p[0]; if (Math.abs(a - x) > 700 || Math.abs(b - z) > 700) continue; for (let i = 1; i < q.p.length; i++) { const [ax, az] = q.p[i - 1], [bx, bz] = q.p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) + (q.c > 7 ? 6 : 0); if (d < m) { m = d; r = q; } } } return r; };
window.__app = { S, env, frame, become, jump, act, snapCam, setQuality, updateEnv, renderer, camera, scene, life, city, npc };
