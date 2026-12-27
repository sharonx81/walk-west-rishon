// Renderer, sky, light, weather, and the shared material helper.
import * as T from '../vendor/three.module.min.js';
export { T };
export const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;

// Tiling noise texture: R,G,B = value noise at growing frequency, A = fine grain
function noiseTexture(n = 256) {
  const d = new Uint8Array(n * n * 4);
  const layer = (f0, oct, ch, seed) => {
    const out = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= .55) {
      const g = Array.from({ length: f * f }, (_, i) => rnd(i + seed * 97, o + 3)); tot += amp;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n * f, v = y / n * f, a = u | 0, b = v | 0; let s = u - a, t = v - b; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
        const A = a % f, B = (a + 1) % f, C = (b % f) * f, D = ((b + 1) % f) * f;
        out[y * n + x] += amp * lerp(lerp(g[C + A], g[C + B], s), lerp(g[D + A], g[D + B], s), t);
      }
    }
    for (let i = 0; i < n * n; i++) d[i * 4 + ch] = clamp((out[i] / tot - .5) * 1.7 + .5) * 255;
  };
  layer(4, 5, 0, 1); layer(16, 4, 1, 2); layer(48, 2, 2, 3); layer(128, 1, 3, 4);
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// Photographed surfaces (Poly Haven, CC0): plaster, stone cladding, concrete, asphalt, paving, grass, sand, tiles.
export const TX = { stucco: 0, plaster: 1, worn: 2, stone: 3, concrete: 4, asphalt: 5, tar: 6, slab: 7, granite: 8, grass: 9, thin: 10, sand: 11, gravel: 12, bitumen: 13, tile: 14, dirt: 15 };
const one = (d, c) => { const t = new T.DataArrayTexture(new Uint8Array(d.length * 4 * 16).map((_, i) => d[i % 4]), 1, 1, 16); t.needsUpdate = true; if (c) t.colorSpace = T.SRGBColorSpace; return t; };
const uC = { value: one([188, 188, 188, 255], 1) }, uB = { value: one([128, 128, 255, 255]) }, uM = { value: Array.from({ length: 16 }, () => new T.Vector3(.5, .5, .5)) };
export async function loadSurfaces(size, tick) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), C = new Uint8Array(size * size * 4 * 16), B = new Uint8Array(size * size * 4 * 16);
  const get = async n => { for (let i = 0; ; i++) try { const r = await fetch(`tex/${n}.webp`); if (!r.ok) throw Error(n); return await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); } catch (e) { if (i > 1) throw e; } };
  await Promise.all(Array.from({ length: 32 }, async (_, i) => { const k = i >> 1, b = await get((i & 1 ? 'n' : 'c') + k); g.drawImage(b, 0, 0, size, size); const d = g.getImageData(0, 0, size, size).data; (i & 1 ? B : C).set(d, k * size * size * 4); b.close(); if (!(i & 1)) { const m = [0, 0, 0]; for (let q = 0; q < d.length; q += 52) for (let a = 0; a < 3; a++) m[a] += Math.pow(d[q + a] / 255, 2.2); uM.value[k].set(...m.map(v => v / (d.length / 52))); } }));
  for (const [u, d, s] of [[uC, C, 1], [uB, B, 0]]) { const t = new T.DataArrayTexture(d, size, size, 16); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (s) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; u.value.dispose(); u.value = t; }
  tick?.();
}
// tx: surface colour around 1, so the tint stays in our hands. bump: slope of the surface (x right, y up)
const SURF = `uniform mediump sampler2DArray uC,uB;uniform vec3 uM[16];vec3 gWN=vec3(0.);
vec3 tx(vec2 p,int l){return texture(uC,vec3(p,float(l))).rgb/uM[l];}
vec2 bump(vec2 p,int l){return texture(uB,vec3(p,float(l))).xy*2.-1.;}`;
const v3 = () => ({ value: new T.Vector3() });
export const U = {
  uN: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uCloud: { value: 0 }, uSunD: v3(), uMoon: { value: 0 },
  uZen: v3(), uHor: v3(), uGlow: v3(), uFogD: { value: 1e-4 }, uCam: v3(), uNear: { value: 120 }, uWind: { value: 1 },
};
const FOG = /*glsl*/`
uniform sampler2D uN;uniform float uTime,uNight,uWet,uCloud,uFogD;uniform vec3 uSunD,uZen,uHor,uGlow;
vec3 haze(vec3 d){float s=max(dot(d,uSunD),0.);return mix(uHor,uGlow,pow(s,6.)*.55*(1.-uCloud*.8));}
vec3 skyAt(vec3 d){float h=max(d.y,0.);return mix(haze(d),uZen,1.-exp(-h*3.2));}
float h11(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
T.ShaderChunk.fog_pars_vertex = 'varying vec3 vFP;';
T.ShaderChunk.fog_vertex = `vec4 fp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
fp_=instanceMatrix*fp_;
#endif
vFP=(modelMatrix*fp_).xyz;`;
T.ShaderChunk.fog_pars_fragment = 'varying vec3 vFP;' + FOG;
T.ShaderChunk.fog_fragment = `{vec3 r_=vFP-cameraPosition;float l_=length(r_);float f_=1.-exp(-l_*uFogD-l_*l_*uFogD*uFogD*.35);gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(r_/l_),clamp(f_,0.,1.));}`;

/** Lit material with optional shader snippets. color: edits diffuseColor.rgb; emi: edits totalEmissiveRadiance; vert: edits transformed */
export function mat(o = {}, s = {}) {
  const m = new T.MeshLambertMaterial(o);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, s.surf ? { uC, uB, uM } : {}, s.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uNear,uWind;uniform vec3 uCam;' + (s.vh || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (s.vert || ''));
    if (s.nrm) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + s.nrm);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>\n' + (s.surf ? SURF : '') + (s.fh || ''));
    const i = f.lastIndexOf('#include <fog_pars_fragment>'); f = f.slice(0, i) + f.slice(i + 28);
    sh.fragmentShader = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + (s.color || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (s.surf ? 'if(dot(gWN,gWN)>.01){vec3 q_=normalize(mat3(viewMatrix)*gWN);normal=q_;}' : '') + (s.bump || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (s.emi || ''));
  };
  m.customProgramCacheKey = () => (s.key || '') + (s.color || '') + (s.vert || '') + (s.emi || '') + (s.fh || '') + (s.bump || '') + !!s.surf;
  return m;
}

T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('color = AgXOutsetMatrix * color;', 'float lum_ = dot(color, vec3(.2126, .7152, .0722)); color = pow(max(color, 0.), vec3(1.14)); color = max(vec3(0.), mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, 1.22)); color = AgXOutsetMatrix * color;');
export const canvas = document.getElementById('gl');
export const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.toneMapping = T.AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
export const scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 1, 2);
export const camera = new T.PerspectiveCamera(50, 1, .5, 16000);
U.uN.value = noiseTexture();
export const sun = new T.DirectionalLight(0xffffff, 3), hemi = new T.HemisphereLight(0xffffff, 0x888888, 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .35; scene.add(sun, sun.target, hemi);

// ---------- sky dome (written in display colours, same as the haze)
const sky = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({
  side: T.BackSide, depthTest: false, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.)).xyww;}',
  fragmentShader: 'varying vec3 vD;uniform float uMoon;' + FOG + `
  float cl(vec2 p){return texture2D(uN,p*.06+uTime*.00035).r*.62+texture2D(uN,p*.19-uTime*.0005).r*.28+texture2D(uN,p*.7).g*.1;}
  void main(){vec3 d=normalize(vD);vec3 c=skyAt(d);float s=max(dot(d,uSunD),0.);
   float day=1.-uNight;
   c+=uGlow*(pow(s,900.)*3.+pow(s,60.)*.22)*day*(1.-uCloud*.95);
   if(d.y>.015){vec2 p=d.xz/(d.y+.12);float n=cl(p)+(texture2D(uN,p*1.9+uTime*.0006).b-.5)*.07,th=mix(.615,.32,uCloud);float a=smoothstep(th,th+mix(.085,.24,uCloud),n)*smoothstep(.02,.13,d.y);
     float lit=clamp(.74+(n-cl(p+normalize(uSunD.xz+.001)*.28))*3.2-smoothstep(th+.05,th+.3,n)*.3,0.,1.);
     vec3 cc=mix(mix(uZen,uHor,.45)*.82,mix(vec3(1.),uGlow,.35),lit*mix(1.,.45,uCloud));cc=mix(cc,uHor*.55,uNight);
     vec2 g=floor(d.xz/(d.y+.5)*170.);float st=step(.9965,h11(g))*h11(g+3.);c+=st*uNight*(1.-uCloud)*(1.-a)*.8;
     c=mix(c,cc,a*mix(.82,.95,uCloud));}
   vec3 md=normalize(vec3(-uSunD.x*.6+.3,abs(uSunD.y)*.6+.35,-uSunD.z+.2));float m=dot(d,md);c+=vec3(.95,.95,.85)*smoothstep(.99955,.99968,m)*uNight*(1.-uCloud)+vec3(.12,.14,.2)*pow(max(m,0.),120.)*uNight;
   gl_FragColor=vec4(c,1.);}` }));
sky.frustumCulled = false; sky.renderOrder = -1000; scene.add(sky);

// ---------- time of day: [sun elevation, zenith, horizon, glow, light colour, light power, ambient sky, ambient ground, ambient power, night]
const K = [
  [-14, 0x070d1f, 0x141d36, 0x1c2747, 0x9fb4e8, .75, 0x4a5f92, 0x3a3340, 2.3, 1],
  [-5, 0x1f2f5c, 0x8a6070, 0xf08050, 0x9aa4d8, .5, 0x66709e, 0x3a3440, 1.9, .85],
  [1, 0x4a6fa6, 0xeaa87c, 0xff8c42, 0xff9a55, 1.5, 0x8d92b6, 0x5d4c48, 1.25, .3],
  [9, 0x4f86c4, 0xe6cfae, 0xffd090, 0xffc98c, 3.1, 0xbccbe0, 0xa58d72, 1.35, 0],
  [28, 0x3d80cb, 0xbcd6e8, 0xfff0cf, 0xfff0d8, 3.7, 0xd0ddee, 0xc0ab8c, 1.4, 0],
  [80, 0x2f74c6, 0xb4d4ec, 0xffffff, 0xfff8ea, 3.9, 0xd4e0f0, 0xc4b294, 1.45, 0]];
const cA = new T.Color(), cB = new T.Color();
const mix = (i, j, t, k) => { cA.setHex(K[i][k]); cB.setHex(K[j][k]); return cA.lerp(cB, t); };
const disp = (v, c) => { c = c.clone().convertLinearToSRGB(); v.set(c.r, c.g, c.b); };
export const env = { hour: 9.2, weather: 'clear', w: { cloud: 0, dust: 0, rain: 0 }, night: 0 };
const WX = { clear: [0, 0, 0], sharav: [.12, 1, 0], cloudy: [.85, 0, 0], rain: [1, 0, 1] };
let expo = 1;
export function updateEnv(dt) {
  const [c, d, r] = WX[env.weather], k = dt < 0 ? 1 : 1 - Math.exp(-dt * 1.4), w = env.w;
  w.cloud = lerp(w.cloud, c, k); w.dust = lerp(w.dust, d, k); w.rain = lerp(w.rain, r, k);
  const lat = 31.98 * Math.PI / 180, dec = 12 * Math.PI / 180, H = (env.hour - 12.2) / 12 * Math.PI;
  const sE = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), el = Math.asin(sE);
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H)); // from north, eastward
  U.uSunD.value.set(Math.cos(el) * Math.sin(az), sE, -Math.cos(el) * Math.cos(az));
  const e = el * 180 / Math.PI; let i = 0; while (i < K.length - 2 && e > K[i + 1][0]) i++;
  const t = clamp((e - K[i][0]) / (K[i + 1][0] - K[i][0])), j = i + 1;
  const zen = mix(i, j, t, 1).clone(), hor = mix(i, j, t, 2).clone(), glow = mix(i, j, t, 3).clone(), lum = 1 - lerp(K[i][9], K[j][9], t);
  const grey = new T.Color(0x8d97a3).multiplyScalar(.04 + lum * lerp(.95, .6, w.rain)), tan = new T.Color(0xd9b98a).multiplyScalar(.05 + lum * .95);
  zen.lerp(grey, w.cloud * .85).lerp(tan, w.dust * .6); hor.lerp(grey.clone().multiplyScalar(1.25), w.cloud * .8).lerp(tan, w.dust * .85);
  disp(U.uZen.value, zen); disp(U.uHor.value, hor); disp(U.uGlow.value, glow.lerp(tan, w.dust * .5));
  U.uNight.value = env.night = lerp(K[i][9], K[j][9], t); U.uCloud.value = w.cloud; U.uWet.value = w.rain;
  U.uFogD.value = (6.2e-5 + w.dust * 4.2e-4 + w.cloud * 6e-5 + w.rain * 2.6e-4);
  sun.color.copy(mix(i, j, t, 4)); sun.intensity = lerp(K[i][5], K[j][5], t) * (1 - w.cloud * .82) * (1 - w.dust * .35);
  hemi.color.copy(mix(i, j, t, 6)).lerp(tan, w.dust * .4); hemi.groundColor.copy(mix(i, j, t, 7)); hemi.intensity = (1 + .42 * lum) * lerp(K[i][8], K[j][8], t) * (1 + w.cloud * .35);
  renderer.toneMappingExposure = expo = 1.45;
}
/** Aim the shadow map at what the camera looks at. Returns true when the map was moved. */
const sD = new T.Vector3(), last = { x: 1e9, z: 1e9, e: 0, h: -1 };
export function aimShadow(fx, fz, ext, force) {
  if (!force && Math.hypot(fx - last.x, fz - last.z) < ext * .06 && Math.abs(ext - last.e) < ext * .12 && Math.abs(env.hour - last.h) < .03) return false;
  sD.copy(U.uSunD.value); if (sD.y < .02) sD.set(-sD.x * .6 + .3, .75, -sD.z + .2).normalize(); sD.y = Math.max(sD.y, .13); sD.normalize();
  const c = sun.shadow.camera, d = 700; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 10; c.far = 1700; c.updateProjectionMatrix();
  sun.target.position.set(fx, 0, fz); sun.position.set(fx + sD.x * d, sD.y * d, fz + sD.z * d); sun.target.updateMatrixWorld(); sun.shadow.normalBias = ext / 900 + .02;
  Object.assign(last, { x: fx, z: fz, e: ext, h: env.hour }); renderer.shadowMap.needsUpdate = true; return true;
}
