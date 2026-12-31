// Stampede United. Put together by make-site.ps1 from the 25 files of the game: each one becomes one of PARTS_.
const PARTS_ = {};

// ---------------------------------------------------------------- core/util.js
PARTS_['core/util.js'] = (() => {
// Shared helpers: maths, random numbers, noise, colours, saved progress.
const THREE = window.THREE;
const TAU = Math.PI * 2;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent easing towards a target. */
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const mod = (a, n) => ((a % n) + n) % n;

/** Seeded random generator with a few convenience methods. */
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.chance = (p) => r() < p;
  r.shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return r;
}

const hash2 = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth 2D value noise in 0..1. */
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
function fbm2(x, y, oct = 4) {
  let v = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { v += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return v / n;
}

/** sRGB hex to a linear [r, g, b] array. */
function rgb(hex) { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Safari, and every other browser on an iPhone or iPad, because inside they are all Safari. */
const isApple = /^Apple/.test(navigator.vendor || '');
const isAppleTouch = isApple && navigator.maxTouchPoints > 1;
/** True when a finger is the main way to point. A laptop with a touchscreen still counts as a computer, and an iPad with a keyboard or a trackpad is still an iPad. */
const isTouch = matchMedia('(pointer: coarse)').matches || isAppleTouch;
const isPhone = isTouch && Math.min(screen.width, screen.height) < 820;
/** An iPad or another tablet, with a keyboard case too. It lies further away than a phone, so its text is bigger (see the end of style.css). */
const isTablet = isTouch && Math.min(screen.width, screen.height) >= 700;
/** True when the game was opened from its own icon on the home screen, where it has the whole screen to itself. */
const fromIcon = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
/** An iPhone or iPad that plays at the game's own address, in Safari: only there does an icon on the home screen help. */
const wantsIcon = isAppleTouch && !fromIcon && window.parent === window;

/** Seconds a child needs to read this: half a second to notice it, and a quarter for every word. */
const readTime = (t) => 0.5 + 0.25 * t.trim().split(/\s+/).length;

// ---------------------------------------------------------------- saved progress
const KEY = 'stampede-united-v1', copy = (o) => JSON.parse(JSON.stringify(o)), quietly = (f) => { try { return f(); } catch { return null; } };
// Safari throws away what a page inside another page has stored as soon as it is closed. One kind of cookie survives that (from iOS 26.2 on),
// so there a second copy goes into it. Cookies travel to the server, so the name on her shirt stays out of the copy. At its own address the game
// needs no copy, and it would be sent along with every other page at the same address.
const inside = isApple && window.parent !== window;
if (fromIcon && isApple) quietly(() => navigator.storage.persist().catch(() => {}));          // opened from its icon: ask the device never to tidy her progress away
const spare = {
  read: () => inside && quietly(() => JSON.parse(atob(document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]+)`))[1]))),
  write: (o) => inside && quietly(() => { document.cookie = `${KEY}=${btoa(JSON.stringify({ ...o, look: { ...o.look, name: '' } }))}; Max-Age=31536000; Path=/; Secure; SameSite=None; Partitioned`; }),
};
const DEFAULTS = {
  born: 0,            // when she last started over from zero
  heavy: {},          // graphics level -> { n: how often in a row the page ended while it was tried, until: when Auto may try it again }
  speed: 45, obstacles: 40, keeper: 40,
  quality: 'auto', level: -1, music: 70, sound: 80, shake: true,
  gems: 0,
  stars: {},          // world id -> [won, animals, clean]
  animals: {},        // species id -> number rescued
  keepers: {},        // world id -> true once the goalkeeper has joined
  golden: {},         // species id -> 1 once a golden one was found
  learn: {},          // hints that no longer need showing
  seenHelp: false,
  seenIcon: false,    // has been shown how to put the game on the home screen (iPhone and iPad only)
  look: { skin: 1, hair: 2, style: 0, jersey: 0, ball: 0, name: '', number: 10 },
  balls: { 0: true },
  world: 0,
};
if (matchMedia('(prefers-reduced-motion: reduce)').matches) DEFAULTS.shake = false;
/** Put a stored save in order. It can be old, damaged or edited: whatever does not fit goes back to its starting value, so that the game always opens. */
function clean(found) {
  const D = DEFAULTS, s = copy(D), num = (v, a, b, d) => (typeof v === 'number' && v >= a && v <= b ? v : d), whole = (v, b, d) => (Number.isInteger(v) ? num(v, 0, b, d) : d);
  for (const k in D) if (found[k] !== undefined) s[k] = typeof D[k] === 'object' ? { ...D[k], ...found[k] } : found[k];
  const L = s.look; for (const k of ['speed', 'obstacles', 'keeper', 'music', 'sound']) s[k] = num(s[k], 0, 100, D[k]); s.shake = !!s.shake; s.seenHelp = !!s.seenHelp; s.seenIcon = !!s.seenIcon;
  s.born = num(s.born, 0, 1e15, 0); s.gems = whole(s.gems, 1e9, 0); s.world = whole(s.world, 5, 0); s.level = whole(s.level, 3, -1); if (!['auto', 'low', 'med', 'high', 'ultra'].includes(s.quality)) s.quality = 'auto';
  for (const [k, most] of [['skin', 5], ['hair', 7], ['style', 3], ['jersey', 7], ['ball', 7]]) L[k] = whole(L[k], most, D.look[k]); L.name = String(L.name ?? '').slice(0, 10); L.number = whole(+L.number, 99, 10);
  for (const k in s.stars) if (Array.isArray(s.stars[k])) s.stars[k] = [0, 1, 2].map((i) => (s.stars[k][i] ? 1 : 0)); else delete s.stars[k];
  for (const k in s.animals) if (!whole(s.animals[k], 1e9, 0)) delete s.animals[k]; for (const k in s.learn) s.learn[k] = num(s.learn[k], 0, 1, 0); for (const g of ['keepers', 'golden', 'balls']) for (const k in s[g]) if (!s[g][k]) delete s[g][k];
  s.balls[0] = true; if (!s.balls[L.ball]) L.ball = 0; for (const l in s.heavy) { const q = s.heavy[l]; if (!['1', '2', '3'].includes(l) || !q || !whole(q.n, 4, 0) || !(num(q.until, 0, 1e15, -1) >= 0)) delete s.heavy[l]; } return s;
}
/** What is stored on this device right now: the newer of the two copies. Without storage (private mode) there is nothing, and the game still works. */
function load() {
  const near = quietly(() => JSON.parse(localStorage.getItem(KEY))), far = spare.read(), ok = (o) => !!o && typeof o === 'object', when = (o) => (typeof o.at === 'number' && o.at > 0 ? o.at : 0); if (!ok(near) && !ok(far)) return null;
  const second = ok(far) && (!ok(near) || when(far) > when(near)), o = second ? far : near; return { data: clean(o), at: when(o), second };
}
const save = copy(DEFAULTS);
/** Counts how often progress from another tab was taken in, so that the screen can follow. */
const news = { n: 0 };
let agreed = copy(DEFAULTS), seen = 0;          // what this tab and the device last had in common, and when that was stored
{ const q = load(); if (q) { Object.assign(save, q.data); agreed = copy(save); seen = q.at; if (inside) store(); } }          // Safari keeps the second copy for a week only, so every visit renews it
/**
 * The game can be open in two tabs, and each one knows only its own progress. So before anything is written, take in what the other one has
 * stored since. Without this, closing an old tab would put yesterday's progress over today's.
 */
function sync() {
  const q = load(); if (!q || q.at === seen) return; const d = q.data, last = agreed, L = save.look; seen = q.at; agreed = copy(d); if (q.second) agreed.look.name = d.look.name = L.name;          // her name is not in the second copy
  if (d.born < save.born) return; news.n++;          // this tab has started over from zero since: that counts
  if (d.born > save.born) { for (const k in d) if (k !== 'world') { if (typeof d[k] === 'object') { for (const i in save[k]) delete save[k][i]; Object.assign(save[k], d[k]); } else save[k] = d[k]; } return; }          // the other one has
  for (const w in d.stars) save.stars[w] = [0, 1, 2].map((i) => (d.stars[w][i] || save.stars[w]?.[i] ? 1 : 0));
  for (const g of ['animals', 'learn']) for (const k in d[g]) save[g][k] = Math.max(save[g][k] || 0, d[g][k]); for (const g of ['keepers', 'golden', 'balls']) for (const k in d[g]) save[g][k] ||= d[g][k];
  save.gems = Math.max(0, d.gems + save.gems - last.gems); save.seenHelp ||= d.seenHelp; save.seenIcon ||= d.seenIcon; for (const l in d.heavy) if (!(save.heavy[l]?.n >= d.heavy[l].n)) save.heavy[l] = d.heavy[l];
  for (const k of ['speed', 'obstacles', 'keeper', 'quality', 'level', 'music', 'sound', 'shake']) if (save[k] === last[k]) save[k] = d[k]; for (const k in L) if (L[k] === last.look[k]) L[k] = d.look[k];
}
function store() {
  sync(); const at = Math.max(Date.now(), seen + 1), all = { ...save, at }; quietly(() => localStorage.setItem(KEY, JSON.stringify(all))); spare.write(all);
  if (load()?.at === at) { agreed = copy(save); seen = at; }          // only what has really arrived counts as stored
}
function resetSave() {
  const born = Math.max(Date.now(), save.born + 1); for (const k in DEFAULTS) if (k !== 'heavy') save[k] = copy(DEFAULTS[k]); save.born = born; store();
}
/** A note about the graphics level that is being tried right now. If it is still there at the next start, the browser had closed the page in the middle of it. */
const TRY = 'stampede-united-try';
const trying = { read: () => { const v = +quietly(() => localStorage.getItem(TRY)); return v > 0 && v < 4 ? v : 0; }, write: (v) => { quietly(() => (v ? localStorage.setItem(TRY, v) : localStorage.removeItem(TRY))); } };
return { THREE, TAU, clamp, lerp, smooth, damp, mod, makeRng, noise2, fbm2, rgb, mix3, isApple, isAppleTouch, isTouch, isPhone, isTablet, fromIcon, wantsIcon, readTime, save, news, sync, store, resetSave, trying };
})();

// ---------------------------------------------------------------- core/render.js
PARTS_['core/render.js'] = (() => {
// Drawing pipeline: HDR scene, volumetric light and fog, sun shafts, bloom and the final grade.
const { THREE, clamp } = PARTS_['core/util.js'];

const VERT = `
in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
in vec2 vUv; out vec4 o;
float hash(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

const VOL = HEAD + `
uniform sampler2D tDepth, tShadow; uniform sampler3D tNoise;
uniform mat4 uInvPV, uShadowM; uniform vec3 uCam, uSunDir, uSunCol, uAmbCol;
uniform vec4 uFog;      // density, height falloff, base height, furthest distance
uniform vec4 uMist;     // noise amount, noise scale, drift speed, beam contrast
uniform float uTime, uShadowOn, uBeamScale, uSun;
uniform vec4 uL[6]; uniform vec3 uLC[6];
#ifndef STEPS
#define STEPS 0
#endif
float unpack(vec4 v){ return dot(v, vec4(255./256./(256.*256.*256.), 255./256./(256.*256.), 255./256./256., 255./256.)); }
float lit(vec3 p){
  if(uShadowOn < .5) return 1.;
  vec4 s = uShadowM*vec4(p,1.); s.xyz /= s.w;
  if(s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>1.) return 1.;
  return step(s.z-.002, unpack(texture(tShadow, s.xy)));
}
float glow(vec3 a, vec3 d, vec3 c, float len){
  vec3 q = a-c; float b = dot(d,q); float k = 1./sqrt(max(dot(q,q)-b*b, .02));
  return k*(atan((len+b)*k)-atan(b*k));
}
void main(){
  float z = texture(tDepth, vUv).r;
  vec4 h = uInvPV*vec4(vUv*2.-1., z*2.-1., 1.);
  vec3 wp = h.xyz/h.w; vec3 rd = wp-uCam; float len = length(rd); rd /= len;
  float far = min(len, uFog.w);
  vec3 L = vec3(0.); float T = 1.;
  #if STEPS > 0
  float jit = hash(gl_FragCoord.xy);
  float mu = dot(rd, uSunDir);
  float g = .62; float hg = min((1.-g*g)/pow(1.+g*g-2.*g*mu, 1.5)*.2, 1.1) + .3;
  vec3 su = normalize(cross(uSunDir, vec3(.13,1.,.21))), sv = cross(su, uSunDir);
  float prev = 0.;
  for(int i=0;i<STEPS;i++){
    float f = (float(i)+jit)/float(STEPS); f = f*f*.72+f*.28;   // more samples close to the camera
    float t = f*far; float dt = max(t-prev, .001); prev = t;
    vec3 p = uCam+rd*t;
    float d = uFog.x*exp(-max(p.y-uFog.z,-3.)*uFog.y);
    vec3 np = p*uMist.y; np.xz += uTime*uMist.z*vec2(.6,1.);
    float n = texture(tNoise, np).r*.65+texture(tNoise, np*2.7+.3).r*.35;
    d *= mix(1., n*n*3.2, uMist.x);
    float beam = 1.;
    if(uMist.w > 0.){
      vec2 bp = vec2(dot(p,su), dot(p,sv))*uBeamScale;
      float bn = texture(tNoise, vec3(bp, uTime*.02)).r;
      beam = mix(1., smoothstep(.42,.66,bn)*2.2, uMist.w);
    }
    vec3 li = uSunCol*(hg*lit(p)*beam*uSun) + uAmbCol;
    float a = exp(-d*dt);
    L += T*(1.-a)*li; T *= a;
  }
  #else
  { float hm = exp(-max(uCam.y+rd.y*far*.5-uFog.z,0.)*uFog.y); float a = exp(-uFog.x*hm*far*.75);
    L = (uSunCol*pow(max(dot(rd,uSunDir),0.),6.)*uSun*.6+uAmbCol)*(1.-a); T = a; }
  #endif
  for(int i=0;i<6;i++){ if(uL[i].w > 0.) L += uLC[i]*uL[i].w*glow(uCam, rd, uL[i].xyz, len); }
  o = vec4(L, T);
}`;

const VOLBLUR = HEAD + `
uniform sampler2D tVol, tDepth; uniform vec2 uDir; uniform vec2 uNF;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
void main(){
  float d0 = lin(texture(tDepth, vUv).r); vec4 s = texture(tVol, vUv)*.28; float w = .28;
  for(int i=1;i<=3;i++){ float g = i==1?.2:i==2?.12:.06;
    for(int k=-1;k<=1;k+=2){ vec2 u = vUv+uDir*float(i*k); float d = lin(texture(tDepth,u).r);
      float q = g*exp(-abs(d-d0)/(d0*.06+.05)); s += texture(tVol,u)*q; w += q; } }
  o = s/w;
}`;

const RAYMASK = HEAD + `
uniform sampler2D tDepth, tScene; uniform vec2 uSunUv; uniform float uAspect;
void main(){ float sky = step(.99999, texture(tDepth, vUv).r);
  vec2 d = (vUv-uSunUv)*vec2(uAspect,1.); float near = exp(-dot(d,d)*5.);
  o = vec4(min(texture(tScene,vUv).rgb, vec3(3.))*sky*near, 1.); }`;
const RAYBLUR = HEAD + `
uniform sampler2D tMap; uniform vec2 uSunUv; uniform float uLen;
void main(){ vec2 d = (uSunUv-vUv)*uLen/10.; vec2 u = vUv+d*hash(gl_FragCoord.xy); vec3 s = vec3(0.); float w = 1., W = 0.;
  for(int i=0;i<10;i++){ s += texture(tMap, clamp(u,0.,1.)).rgb*w; W += w; w *= .93; u += d; } o = vec4(s/W,1.); }`;

const DOWN = HEAD + `
uniform sampler2D tMap, tVol; uniform vec2 uPx; uniform float uFirst; uniform vec2 uThr;
vec3 g(vec2 u){ vec3 c = texture(tMap,u).rgb;
  if(uFirst>.5){ vec4 v = texture(tVol,u); c = clamp(c*v.a+v.rgb, 0., 12.);
    float l = max(c.r,max(c.g,c.b)); float k = clamp(l-uThr.x+uThr.y,0.,2.*uThr.y); k = k*k/(4.*uThr.y+1e-4);
    c *= max(k,l-uThr.x)/max(l,1e-4); }
  return c; }
void main(){ vec2 p = uPx;
  vec3 a=g(vUv+p*vec2(-1,-1)),b=g(vUv+p*vec2(1,-1)),c=g(vUv+p*vec2(-1,1)),d=g(vUv+p*vec2(1,1)),e=g(vUv);
  if(uFirst>.5){ vec4 w = 1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));
    float we = 1./(1.+max(e.r,max(e.g,e.b))); o = vec4((a*w.x+b*w.y+c*w.z+d*w.w+e*we*2.)/(w.x+w.y+w.z+w.w+we*2.),1.); }
  else { vec3 f=g(vUv+p*vec2(-2,0))+g(vUv+p*vec2(2,0))+g(vUv+p*vec2(0,-2))+g(vUv+p*vec2(0,2));
    o = vec4((a+b+c+d)*.15+e*.2+f*.05,1.); } }`;
const UP = HEAD + `
uniform sampler2D tMap; uniform vec2 uPx; uniform float uAmt;
void main(){ vec2 p = uPx; vec3 s = texture(tMap,vUv).rgb*4.;
  s += (texture(tMap,vUv+vec2(p.x,0.)).rgb+texture(tMap,vUv-vec2(p.x,0.)).rgb+texture(tMap,vUv+vec2(0.,p.y)).rgb+texture(tMap,vUv-vec2(0.,p.y)).rgb)*2.;
  s += texture(tMap,vUv+p).rgb+texture(tMap,vUv-p).rgb+texture(tMap,vUv+vec2(p.x,-p.y)).rgb+texture(tMap,vUv+vec2(-p.x,p.y)).rgb;
  o = vec4(s/16.*uAmt,1.); }`;

const FINAL = HEAD + `
uniform sampler2D tScene, tVol, tBloom, tRays, tDepth; uniform vec2 uVolPx, uNF, uRes;
uniform float uTime, uBloom, uRays, uExposure, uSat, uContrast, uVig, uRush, uChroma, uFlash, uFade, uDof, uFocus;
uniform vec3 uTint, uShadowTint, uFlashCol, uFadeCol;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
vec4 vol(vec2 uv){
  float d0 = lin(texture(tDepth,uv).r); vec2 b = floor(uv/uVolPx-.5)+.5, f = uv/uVolPx-b; vec4 s = vec4(0.); float W = 0.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 u = (b+vec2(x,y))*uVolPx; float d = lin(texture(tDepth,u).r);
    float w = (x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*exp(-abs(d-d0)/(d0*.05+.05))+1e-4; s += texture(tVol,u)*w; W += w; }
  return s/W; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 c = vUv-vec2(.5,.52); float r2 = dot(c,c); vec3 col;
  float rush = uRush*smoothstep(.02,.4,r2);
  if(rush > .002){ vec3 s = vec3(0.); float j = hash(gl_FragCoord.xy+fract(uTime)*61.);
    for(int i=0;i<7;i++){ float k = 1.-rush*.16*(float(i)+j)/7.; s += texture(tScene, vec2(.5,.52)+c*k).rgb; } col = s/7.; }
  else col = texture(tScene,vUv).rgb;
  if(uChroma > .001){ vec2 q = c*r2*uChroma*.06; col.r = mix(col.r, texture(tScene,vUv+q).r,.8); col.b = mix(col.b, texture(tScene,vUv-q).b,.8); }
  if(uDof > .001){ float d = lin(texture(tDepth,vUv).r); float k = clamp((abs(d-uFocus)-uFocus*.35)/(uFocus*1.2+4.),0.,1.)*uDof;
    if(k > .02){ vec3 s = col; float a0 = hash(gl_FragCoord.xy)*6.283; float W = 1.;
      for(int i=1;i<=14;i++){ float a = a0+float(i)*2.39996; float r = sqrt(float(i)/14.)*k*.011; vec2 u = vUv+vec2(cos(a)*uRes.y/uRes.x,sin(a))*r;
        float dd = lin(texture(tDepth,u).r); float w = dd > uFocus*.8 ? 1. : .05; s += min(texture(tScene,u).rgb,vec3(6.))*w; W += w; } col = s/W; } }
  vec4 v = vol(vUv); col = clamp(col*v.a+v.rgb, 0., 60.);
  col += texture(tRays,vUv).rgb*uRays;
  col += texture(tBloom,vUv).rgb*uBloom;
  col *= uExposure*uTint;
  float l = dot(col,vec3(.2126,.7152,.0722)); col += uShadowTint*(1.-smoothstep(0.,.35,l));
  col = aces(col*.82);
  l = dot(col,vec3(.2126,.7152,.0722)); col = mix(vec3(l),col,uSat);
  col = mix(vec3(.5),col,uContrast);
  col *= 1.-uVig*smoothstep(.12,.62,r2);
  col = mix(col,uFlashCol,uFlash); col = mix(col,uFadeCol,uFade);
  col = clamp(col,0.,1.);
  col = mix(col*12.92, 1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055, step(.0031308,col));
  col += (hash(gl_FragCoord.xy+fract(uTime*7.)*37.)-.5)/200.;
  o = vec4(col,1.);
}`;

function noise3D(n = 32) {
  // Tiling smooth noise with two octaves, stored in a small volume texture.
  const lat = (m) => { const a = new Float32Array(m * m * m); let s = 7 + m; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; };
  const grids = [[4, 0.6], [8, 0.4]].map(([m, w]) => [m, w, lat(m)]);
  const data = new Uint8Array(n * n * n);
  let i = 0;
  const S = (t) => t * t * (3 - 2 * t);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (const [m, w, g] of grids) {
      const fx = x / n * m, fy = y / n * m, fz = z / n * m;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), z0 = Math.floor(fz);
      const tx = S(fx - x0), ty = S(fy - y0), tz = S(fz - z0);
      const at = (a, b, c) => g[((c % m) * m + (b % m)) * m + (a % m)];
      const l = (a, b, t) => a + (b - a) * t;
      v += w * l(l(l(at(x0, y0, z0), at(x0 + 1, y0, z0), tx), l(at(x0, y0 + 1, z0), at(x0 + 1, y0 + 1, z0), tx), ty),
        l(l(at(x0, y0, z0 + 1), at(x0 + 1, y0, z0 + 1), tx), l(at(x0, y0 + 1, z0 + 1), at(x0 + 1, y0 + 1, z0 + 1), tx), ty), tz);
    }
    data[i++] = Math.max(0, Math.min(255, v * 255));
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

/** Measures how long the graphics card itself works on one picture, where the browser offers that. Runs only while it is asked to (on). */
class GpuTimer {
  constructor(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.on = false; this.ms = 0; this.waiting = []; this.idle = []; this.old = 0; this.open = null; }
  begin() {
    const { gl, ext } = this; if (!ext) return;
    while (this.waiting.length && gl.getQueryParameter(this.waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.waiting.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, broken = gl.getParameter(ext.GPU_DISJOINT_EXT); this.idle.push(q);
      if (this.old > 0) this.old--; else if (!broken && ms > 0 && ms < 500) this.ms = this.ms ? this.ms * 0.8 + ms * 0.2 : ms;
    }
    if (!this.on || this.waiting.length > 4) return;
    this.open = this.idle.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.open);
  }
  end() { if (!this.open) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.waiting.push(this.open); this.open = null; }
  /** The picture has changed: what was measured before, or is still on its way, no longer counts. */
  clear() { this.ms = 0; this.old = this.waiting.length; }
}

class Pipeline {  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = false;
    r.info.autoReset = false;
    this.gl = r.getContext(); this.timer = new GpuTimer(this.gl);
    this.gl.getExtension('EXT_color_buffer_float'); this.gl.getExtension('EXT_color_buffer_half_float');
    // Safari now and then turns down a perfectly good shader. Built once more, with a harmless line added, it goes through.
    r.debug.onShaderError = (g, program, vs, fs) => {
      if (g.isContextLost()) return; const why = g.getProgramInfoLog(program); for (const s of [vs, fs]) { g.shaderSource(s, g.getShaderSource(s) + '\n// once more\n'); g.compileShader(s); } g.linkProgram(program);
      if (!g.getProgramParameter(program, g.LINK_STATUS)) console.error('A shader could not be built:', why, g.getShaderInfoLog(vs), g.getShaderInfoLog(fs));
    };

    // A few old phones cannot draw into bright (half float) pictures. Fall back to ordinary ones there.
    { const g = this.gl, t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, 4, 4, 0, g.RGBA, g.HALF_FLOAT, null); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); this.hdr = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, null); g.deleteFramebuffer(f); g.deleteTexture(t); r.resetState(); }

    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false;
    this.fs = new THREE.Scene(); this.fs.add(this.quad); this.fs.matrixAutoUpdate = false;
    this.fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const mat = (frag, uniforms, extra = {}) => new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), ...extra,
    });
    const V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3(), V4 = () => new THREE.Vector4(0, 0, 0, 0), M4 = () => new THREE.Matrix4();
    this.mVol = mat(VOL, {
      tDepth: null, tShadow: null, tNoise: noise3D(), uInvPV: M4(), uShadowM: M4(), uCam: V3(), uSunDir: V3(),
      uSunCol: new THREE.Color(), uAmbCol: new THREE.Color(), uFog: V4(), uMist: V4(), uTime: 0, uShadowOn: 0, uBeamScale: 0.02, uSun: 1,
      uL: [V4(), V4(), V4(), V4(), V4(), V4()], uLC: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()),
    }, { defines: { STEPS: 0 } });
    this.mVolBlur = mat(VOLBLUR, { tVol: null, tDepth: null, uDir: V2(), uNF: V2() });
    this.mRayMask = mat(RAYMASK, { tDepth: null, tScene: null, uSunUv: V2(), uAspect: 1 });
    this.mRayBlur = mat(RAYBLUR, { tMap: null, uSunUv: V2(), uLen: 0.5 });
    this.mDown = mat(DOWN, { tMap: null, tVol: null, uPx: V2(), uFirst: 0, uThr: V2() });
    this.mUp = mat(UP, { tMap: null, uPx: V2(), uAmt: 1 }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mFinal = mat(FINAL, {
      tScene: null, tVol: null, tBloom: null, tRays: null, tDepth: null, uVolPx: V2(), uNF: V2(), uRes: V2(), uTime: 0,
      uBloom: 0.7, uRays: 0, uExposure: 1, uSat: 1.12, uContrast: 1.04, uVig: 0.35, uRush: 0, uChroma: 0, uFlash: 0, uFade: 0, uDof: 0, uFocus: 8,
      uTint: new THREE.Color(1, 1, 1), uShadowTint: new THREE.Color(0, 0, 0), uFlashCol: new THREE.Color(1, 1, 1), uFadeCol: new THREE.Color(0, 0, 0),
    });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.fx = this.mFinal.uniforms;
    this.vol = this.mVol.uniforms;
    this.threshold = [1.05, 0.35];
    this.rayAmount = 0.6;
    this.sunVisible = true;
    this.w = this.h = 0;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this._v = new THREE.Vector3(); this._pv = new THREE.Matrix4();
  }

  setTier(tier, scale) { this.tier = tier; this.scale = scale; this.resize(true); }

  resize(force) {
    const cw = Math.max(1, this.canvas.clientWidth), ch = Math.max(1, this.canvas.clientHeight);
    const t = this.tier; const dpr = window.devicePixelRatio || 1;
    let px = t.id === 'ultra' ? clamp(dpr * 1.2, 1.25, t.px) : Math.min(dpr, t.px);
    px *= this.scale;
    const limit = t.id === 'ultra' ? 3840 : 2880;        // keep giant windows within reason
    px = Math.min(px, limit / Math.max(cw, ch));
    const w = Math.max(2, Math.round(cw * px)), h = Math.max(2, Math.round(ch * px));
    if (!force && w === this.w && h === this.h) return false;
    this.w = w; this.h = h; this.aspect = cw / ch;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.free();
    const half = { type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = THREE.NearestFilter;
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: true, samples: t.msaa, depthTexture });
    const vw = Math.ceil(w / t.volDiv), vh = Math.ceil(h / t.volDiv);
    this.rtVol = new THREE.WebGLRenderTarget(vw, vh, half);
    this.rtVol2 = new THREE.WebGLRenderTarget(vw, vh, half);
    this.mVol.defines.STEPS = t.volSteps; this.mVol.needsUpdate = true;
    this.bloom = [];
    for (let i = 0, bw = w >> 1, bh = h >> 1; i < t.bloom && bw > 3 && bh > 3; i++, bw >>= 1, bh >>= 1) this.bloom.push(new THREE.WebGLRenderTarget(bw, bh, half));
    if (t.rays) { this.rtRay = new THREE.WebGLRenderTarget(w >> 2, h >> 2, half); this.rtRay2 = new THREE.WebGLRenderTarget(w >> 2, h >> 2, half); }
    return true;
  }
  free() {
    for (const k of ['rtScene', 'rtVol', 'rtVol2', 'rtRay', 'rtRay2']) { if (this[k]) { this[k].depthTexture?.dispose(); this[k].dispose(); this[k] = null; } }
    for (const b of this.bloom || []) b.dispose();
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fs, this.fcam);
  }

  render(scene, camera, light, time) {
    const r = this.renderer, t = this.tier;
    this.timer.begin(); r.info.reset();
    r.setRenderTarget(this.rtScene);
    r.clear(true, true, false);
    r.render(scene, camera);

    const depth = this.rtScene.depthTexture, color = this.rtScene.texture;
    const v = this.vol;
    this._pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    v.uInvPV.value.copy(this._pv).invert();
    v.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    v.uSunDir.value.copy(this.sunDir);
    v.tDepth.value = depth; v.uTime.value = time;
    const map = t.shadow && light && light.castShadow && light.shadow.map;
    v.uShadowOn.value = map ? 1 : 0;
    v.tShadow.value = map ? map.texture : this.black;
    if (map) v.uShadowM.value.copy(light.shadow.matrix);
    this.pass(this.mVol, this.rtVol);
    let volTex = this.rtVol.texture;
    if (t.volSteps) {
      const b = this.mVolBlur.uniforms; b.tDepth.value = depth; b.uNF.value.set(camera.near, camera.far);
      b.tVol.value = this.rtVol.texture; b.uDir.value.set(1 / this.rtVol.width, 0); this.pass(this.mVolBlur, this.rtVol2);
      b.tVol.value = this.rtVol2.texture; b.uDir.value.set(0, 1 / this.rtVol.height); this.pass(this.mVolBlur, this.rtVol);
      volTex = this.rtVol.texture;
    }

    // Bloom: shrink step by step, then add back up.
    const d = this.mDown.uniforms, B = this.bloom;
    d.tVol.value = volTex; d.uThr.value.set(this.threshold[0], this.threshold[1]);
    for (let i = 0; i < B.length; i++) {
      const src = i ? B[i - 1] : this.rtScene;
      d.tMap.value = src.texture; d.uFirst.value = i ? 0 : 1; d.uPx.value.set(1 / src.width, 1 / src.height);
      this.pass(this.mDown, B[i]);
    }
    const u = this.mUp.uniforms;
    for (let i = B.length - 1; i > 0; i--) {
      u.tMap.value = B[i].texture; u.uPx.value.set(1 / B[i].width, 1 / B[i].height); u.uAmt.value = 0.86;
      this.pass(this.mUp, B[i - 1]);
    }

    // Shafts of light spreading from the sun or moon when it is in view.
    const f = this.fx;
    let rays = 0;
    if (t.rays && this.rayAmount > 0 && this.sunVisible) {
      const s = this._v.copy(this.sunDir).multiplyScalar(1000).add(v.uCam.value).applyMatrix4(this._pv);
      const dir = this._v2 || (this._v2 = new THREE.Vector3()); camera.getWorldDirection(dir);
      const facing = dir.dot(this.sunDir);
      if (facing > 0.05) {
        const uv = [s.x * 0.5 + 0.5, s.y * 0.5 + 0.5];
        const off = Math.max(Math.abs(s.x), Math.abs(s.y));
        rays = this.rayAmount * clamp((facing - 0.05) * 3) * clamp(2.2 - off);
        if (rays > 0.01) {
          const m = this.mRayMask.uniforms; m.tDepth.value = depth; m.tScene.value = color; m.uSunUv.value.set(uv[0], uv[1]); m.uAspect.value = this.aspect;
          this.pass(this.mRayMask, this.rtRay);
          const q = this.mRayBlur.uniforms; q.uSunUv.value.set(uv[0], uv[1]);
          q.tMap.value = this.rtRay.texture; q.uLen.value = 0.38; this.pass(this.mRayBlur, this.rtRay2);
          q.tMap.value = this.rtRay2.texture; q.uLen.value = 0.85; this.pass(this.mRayBlur, this.rtRay);
        }
      }
    }
    f.tScene.value = color; f.tVol.value = volTex; f.tBloom.value = B.length ? B[0].texture : this.black;
    f.tRays.value = rays > 0.01 ? this.rtRay.texture : this.black; f.uRays.value = rays;
    f.tDepth.value = depth; f.uVolPx.value.set(1 / this.rtVol.width, 1 / this.rtVol.height);
    f.uNF.value.set(camera.near, camera.far); f.uRes.value.set(this.w, this.h); f.uTime.value = time % 100;
    this.pass(this.mFinal, null); this.timer.end();
  }

  /** Point glows inside the fog: list of { pos, color, power }. */
  setGlows(list) {
    const v = this.vol;
    for (let i = 0; i < 6; i++) {
      const g = list[i];
      if (g && g.power > 0) { v.uL.value[i].set(g.pos.x, g.pos.y, g.pos.z, g.power); v.uLC.value[i].copy(g.color); } else v.uL.value[i].w = 0;
    }
  }
}
return { Pipeline };
})();

// ---------------------------------------------------------------- core/quality.js
PARTS_['core/quality.js'] = (() => {
// Graphics levels, and the Auto mode that moves between them by measuring how fast pictures are really drawn.
const { isPhone, isTouch, save, store, trying } = PARTS_['core/util.js'];

const TIERS = [
  { id: 'low', name: 'Low', px: 1.25, msaa: 0, shadow: 0, volSteps: 0, volDiv: 4, rays: false, bloom: 4, foliage: 0.5, ambient: 0.35, particles: 0.45, far: 130, crowd: 0.3, env: false },
  { id: 'med', name: 'Med', px: 1.35, msaa: 2, shadow: 1024, volSteps: 9, volDiv: 3, rays: true, bloom: 5, foliage: 0.6, ambient: 0.6, particles: 0.75, far: 170, crowd: 0.55, env: true },
  { id: 'high', name: 'High', px: 1.8, msaa: 4, shadow: 2048, volSteps: 18, volDiv: 2, rays: true, bloom: 6, foliage: 1, ambient: 1, particles: 1, far: 230, crowd: 0.8, env: true },
  { id: 'ultra', name: 'Ultra', px: 2.25, msaa: 4, shadow: 4096, volSteps: 34, volDiv: 2, rays: true, bloom: 6, foliage: 1.6, ambient: 1.7, particles: 1.4, far: 300, crowd: 1, env: true },
];
const LOW = 0, MED = 1, HIGH = 2, ULTRA = 3, DAY = 864e5;
const indexOf = (id) => TIERS.findIndex((t) => t.id === id);

/** A first guess before anything has been measured. */
function guessTier(gl, hand) {
  let gpu = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase();
  } catch { /* hidden by the browser */ }
  if (/swiftshader|llvmpipe|basic render|software/.test(gpu)) return LOW;
  if (hand) return MED;          // looks much better than Low, and most phones and tablets can do it
  if (/rtx|radeon rx|apple m\d|arc/.test(gpu)) return HIGH;
  if (/uhd|hd graphics|iris|vega/.test(gpu)) return MED;
  return HIGH;
}

/**
 * Phones and tablets (hand) are judged by rules of their own. Many have a 120 Hz screen, where single pictures take 8, 17
 * or 25 ms in turn, and Medium matters most to them. Computers keep limits of their own.
 */
class Quality {
  constructor(gl, phone = isPhone) {
    this.listeners = [];
    this.hand = phone || isTouch;
    this.sorry = '';             // name of a level she had chosen herself and that was too much for this device
    this.backAt = -1e9;          // when she last came back to the page
    const died = trying.read(); if (died) this.tooMuch(died);
    this.mode = save.quality;
    // A computer starts where it ended last time. A phone or tablet always starts on Medium: one slow moment last time says nothing about today.
    const guess = guessTier(gl, this.hand); this.auto = Math.min(this.top, !this.hand && TIERS[save.level] ? save.level : guess);
    this.first = Math.min(this.top, Math.max(this.auto, guess));          // below this level it keeps looking for a way back up
    this.scale = 1;
    this.holdUntil = 0;
    this.quick = false;          // true once the screen has shown more than 60 pictures a second
    this.calm = true;            // on the main screen, where every change is allowed
    this.rest = false;           // in the shootout, where a short pause does no harm
    this.timer = null;           // tells how long the graphics card itself works on a picture (see render.js)
    this.bad = this.good = 0;
    this.clear(); this.forget(); this.note();
  }
  get index() { return this.mode === 'auto' ? this.auto : indexOf(this.mode); }
  get tier() { return TIERS[this.index]; }
  /** The highest level Auto may try. A phone or tablet at 60 pictures a second hides how hard it works, and Ultra needs a lot of memory. */
  get top() { let top = this.hand ? HIGH : ULTRA; for (const l in save.heavy) if (save.heavy[l].until > Date.now()) top = Math.min(top, l - 1); return top; }
  onChange(fn) { this.listeners.push(fn); }
  emit(sizeOnly) {
    if (!sizeOnly) this.note(); if (!sizeOnly && this.mode === 'auto' && save.level !== this.auto) { save.level = this.auto; store(); }
    for (const fn of this.listeners) fn(this.tier, sizeOnly);
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode; save.quality = mode; store();
    this.scale = 1; this.forget();
    this.hold(1);
    this.emit(false);
  }

  // ------------------------------------------------------------------ levels that are too much for the memory
  /**
   * A level can need more memory than a device has. Then the browser closes the page without a word, and the same would happen at every
   * visit. So the level is written down before it is tried, and crossed out once it has run for 6 seconds. Medium is never under suspicion:
   * it needs hardly more memory than Low, and it is where every phone starts.
   */
  note() { const heavy = this.index >= HIGH; this.proof = heavy ? 0 : -1; trying.write(heavy ? this.index : 0); }
  /** Call for every picture that is really drawn, on the start screen too. */
  runs(ms) { if (this.proof < 0 || (this.proof += Math.min(ms, 250)) < 6000) return; this.proof = -1; trying.write(0); const fine = Object.keys(save.heavy).filter((l) => l <= this.index); for (const l of fine) delete save.heavy[l]; if (fine.length) store(); }
  /** The page is closed in order, or only put aside. Whatever happens to it now says nothing about the level. */
  leave() { trying.write(0); }
  /** She is back. */
  back() { this.backAt = performance.now(); if (this.proof >= 0) this.note(); }
  /** The graphics card gave up. In the middle of a try that counts like a page that died, but not after a break: browsers drop the picture of a page that was put aside. */
  lost() { if (this.proof >= 0 && !document.hidden && performance.now() - this.backAt > 5000) this.tooMuch(this.index); }
  /**
   * The note of the last visit was still there. Once can be chance: when she closes the tab, Safari on an iPhone says nothing at all, and that
   * looks just the same. The second time in a row Auto stays below that level for a day, then for a week, then for a month.
   */
  tooMuch(level) {
    const n = Math.min(4, (save.heavy[level]?.n || 0) + 1); trying.write(0); save.heavy[level] = { n, until: n < 2 ? 0 : Date.now() + [1, 7, 30][n - 2] * DAY };
    if (n > 1 && save.quality !== 'auto' && indexOf(save.quality) >= level) { this.sorry = TIERS[level].name; save.quality = 'auto'; } store();
  }

  /** Forget everything Auto has learned so far. */
  forget() {
    this.blocked = {};           // level -> time until which Auto will not try it again
    this.fails = {};             // level -> { n: how often in a row it was too slow soon after it was tried, play: 1 if that was during play }
    this.fine = [0, 0];          // how long this level has run well since it was tried: on the main screen, and during play
    this.cap = 0;                // time per picture that the device itself does not get below, whatever is drawn. 0 while there is no such limit
    this.free = 0;               // an average below this means that the limit is gone
    this.before = null;          // level, size and pace at which an even, slow pace was first seen
    this.best = Infinity;        // shortest average time per picture seen so far
    this.proved = [0, 0];        // the nicest picture (level + size) that has run well on this device: on the main screen, and during play
    this.went = [0, 0];          // the same, but a pace counts too that something else sets, a slow processor for example
    this.heavy = {};             // level -> true once it was too slow while the one below it was quick
    this.fell = 0;               // the level it has just come down from
    this.since = { up: 0, down: 0 }; this.wait = { up: 20, down: 60 };          // since when there has been a reason to take a look upward or downward, and how many seconds it waits
    this.peek = null;            // while it looks: where it came from, and how quick that was
    this.home = LOW;             // level to return to on the main screen after a limit was accepted during play
    this.most = ULTRA;           // highest level while the device is held back
    this.sizeUpAt = -1e9; this.sizeWait = 12; this.sizeBlocked = 0;
    this.play = 0;               // average time per picture during play at this level, 0 while unknown
    this.held = false;           // true once Medium has run well on this device
    this.fit = 1;                // picture size at which Medium last ran well
    this.again = false;          // true while Medium is being tried again after it was too slow
    this.fresh = true;           // nothing was too slow so far: climb quickly, so that it looks good before she presses Play
  }
  clear() { this.frames = this.sum = this.sq = this.short = this.under30 = 0; }
  /** Ignore the next moments, for example while a world loads. */
  hold(sec = 1.5) {
    this.holdUntil = Math.max(this.holdUntil, performance.now() + sec * 1000);
    this.clear(); this.bad = this.good = 0; this.timer?.clear();
  }

  /** Call once per drawn frame with the real time since the last one. */
  sample(ms) {

    if (ms > 250 || performance.now() < this.holdUntil) { this.clear(); return; }
    const hand = this.hand; if (hand) ms = Math.min(ms, 60);          // one long hiccup must not tip the average
    this.frames++; this.sum += ms; this.sq += ms * ms; if (ms < 14) this.short++; if (ms < 28) this.under30++;
    if (hand ? this.sum < 2000 : this.frames < 45) return;            // only the average counts, on a phone over two whole seconds
    const n = this.frames, avg = this.sum / n, dev = Math.sqrt(Math.max(0, this.sq / n - avg * avg));
    // Battery saver draws exactly 30 pictures a second and never a quicker one. A phone that is only slow does not look like that.
    const steady30 = hand ? avg > 32.3 && avg < 34.4 && dev < 3 && this.under30 < n * 0.05 : avg > 31.5 && avg < 35.5 && dev < 4;
    // A screen can have a slow pace of its own too: 50, 48 or 40 pictures a second, for example on a laptop that saves power.
    const even = steady30 || (avg > 19 && avg < 31.5 && dev < 2.5);
    if (this.short > n * 0.1) this.quick = true;
    const time = this.sum; this.clear();
    if (this.mode !== 'auto') return;
    if (!this.calm) this.play = this.play ? this.play * 0.7 + avg * 0.3 : avg;

    if (this.peek) { this.judge(avg); return; } const scene = this.calm ? 0 : 1;
    this.best = Math.min(this.best, avg); if (this.before && avg < this.before.avg * 0.9) this.before = null;          // a simpler picture did help
    // 48 or 50 pictures a second, all alike, and never a faster moment: more this screen cannot do, and it is enough.
    const full = even && avg < 21.7 && this.best > 19; if (this.cap && (avg < this.free || (full && this.cap > 22.5))) this.cap = 0;          // it can go faster again
    if (full && !this.cap) { this.cap = avg; this.free = 19; this.most = ULTRA; } const cap = this.cap;
    // A phone keeps Medium down to about 45 pictures a second, so an average of 50 is always safe.
    const slow = cap ? avg > cap * (hand ? 1.11 : 1.2) : avg > (hand && this.auto === MED ? 22.6 : 20.5);
    const fast = cap ? avg < cap * 1.065 : avg < 17.6;
    if (!slow) {
      const now = this.auto + this.scale; if (!cap || cap < 22.5) this.proved[scene] = Math.max(this.proved[scene], now);
      if (!cap || cap < 26) { this.went[scene] = Math.max(this.went[scene], now); delete this.heavy[this.auto]; if (this.auto === MED) this.fit = this.scale; }          // running at 30 in battery saver proves nothing
      if (this.auto === MED) { this.held = true; this.again = false; } if (fast && !cap && this.fell > this.auto) this.heavy[this.fell] = true; this.fell = 0;
      this.fine[scene] += time; const f = this.fails[this.auto]; if (f && this.fine[f.play] >= 15000) delete this.fails[this.auto];          // it has proved itself
    }

    // Not quick, but a nicer picture has run well here before: that one may be tried again.
    if (slow) { this.bad++; this.good = 0; } else if (fast || this.auto + this.scale < this.went[scene]) { this.good++; this.bad = 0; } else { this.bad = 0; this.good = Math.max(0, this.good - 1); }

    if (this.bad >= 2) {
      this.bad = 0; if (!even) this.before = null; else if (!this.before || Math.abs(avg - this.before.avg) > 1.5) this.before = { auto: this.auto, scale: this.scale, avg };
      if (this.auto === LOW && this.before && this.capped(avg)) this.accept(avg); else this.stepDown(avg);
    } else if (this.good >= (hand ? (this.fresh ? 1 : 3) : this.fresh ? 2 : 7)) {
      this.good = 0;
      this.stepUp(avg);
    }
    if (this.timer) this.timer.on = !!this.before;          // measured only while a slow pace needs explaining
    const now = performance.now(), low = this.auto < this.first && (this.scale < 1 || !this.heavy[this.auto + 1]) && !steady30 && !(this.cap > 31) && (slow ? this.auto === LOW && this.scale < 0.56 : this.cap ? this.auto >= this.most : !fast && this.auto + this.scale >= this.went[scene]);
    const doubt = this.cap > 22.5 && this.scale > 0.7 && this.auto + this.scale > this.proved[scene], S = this.since;
    for (const [k, reason, dir] of [['up', low, 1], ['down', doubt, -1]]) { if (!reason) S[k] = 0; else if (!S[k]) S[k] = now; else if (now - S[k] > this.wait[k] * 1000 && this.look(avg, dir)) break; }
  }
  /**
   * Two things cannot be seen from the pace alone, so now and then it takes a look, less and less often.
   * Upward: it is stuck low, and nothing says that it may climb. If a nicer picture is no slower, something else sets the pace, a slow processor
   * for example, and a poor picture is of no use. Never at an even 30: battery saver would hide that a nicer picture is too heavy after it.
   * Downward: a limit was accepted, but by now it may be the picture itself that is slow. If a smaller one is quicker, the limit is gone.
   */
  look(avg, dir) {
    const from = { auto: this.auto, scale: this.scale, avg, dir, n: 0 }, next = this.auto + 1;
    if (dir < 0) this.scale = this.auto ? 0.64 : 0.52; else if (this.scale < 1) this.scale = this.scale < 0.7 ? 0.76 : 1;
    else if (this.calm || (this.hand && next === MED && (this.rest || this.held))) this.go(next); else return false;
    if (this.auto === from.auto) { this.hold(0.6); this.emit(true); } this.since = { up: 0, down: 0 }; this.peek = from; return true;
  }
  judge(avg) {
    const p = this.peek, up = p.dir > 0, k = up ? 'up' : 'down', back = () => { this.peek = null; this.wait[k] = Math.min(this.wait[k] * 2.5, 600); const size = this.auto === p.auto; this.auto = p.auto; this.scale = p.scale; this.hold(0.6); this.emit(size); };
    if (up && avg > p.avg * 1.12) { back(); return; } if (!up && avg < p.avg * 0.9) { this.peek = this.before = null; this.wait.down = 60; this.cap = 0; return; } if (++p.n < 2) return; if (!up) { back(); return; }
    this.peek = null; this.wait.up = 20; this.cap = Math.max(avg, p.avg); this.free = this.cap > 31 ? 26 : 19; this.most = Math.max(this.auto, this.first); this.blocked = {}; this.fails = {};
  }
  /**
   * Is it the device itself that allows no more, because of battery saver or its screen? Asked only once the lowest level is
   * just as steady. A graphics card that has little to do then settles it. A busy one, or one that cannot be measured, means:
   * keep making the picture simpler. If even the smallest picture changes nothing, it is the device after all, because a card
   * with little to do slows itself down and only looks busy.
   */
  capped(avg) { const ms = this.timer?.ms || 0; return this.scale < 0.56 || (ms > 0 && ms < avg * 0.4); }
  /** Nothing helps against this pace, so put back what was there before, but no more than Medium on a phone. */
  accept(pace) {
    const b = this.before, level = this.auto, most = Math.min(this.top, this.hand ? MED : ULTRA); let back = Math.min(b.auto, most);
    // Not to a level that was already too slow before the device was held back.
    while (back > LOW && this.best < 26 && this.fails[back]?.n > 1) back--;
    this.cap = pace; this.free = pace > 31 ? 26 : pace * 0.9; this.before = null; this.blocked = {}; this.fails = {}; this.fine = [0, 0];
    if (this.calm) this.auto = back; else this.home = back; if (back >= MED) this.held = true;          // so a phone gets Medium back during a run too
    // It was faster before, so this is battery saver. Do not climb above what has run well here, or the picture would be too heavy once battery saver ends.
    this.most = this.best < 26 ? Math.max(back, Math.min(Math.ceil(Math.max(...this.went)) - 1, most)) : ULTRA;
    this.scale = this.auto === b.auto ? b.scale : 1; this.hold(1); this.emit(this.auto === level);
  }
  stepDown(avg) {
    this.fresh = false;
    // Far too slow? Then change level at once instead of trimming pixels first. But a screen that shows only whole steps turns 17 ms into 33: an even
    // 30 on a phone can mean that Medium is nearly quick enough, so there the slightly smaller Medium comes first.
    const far = avg > 30 && !(this.hand && this.auto === MED && this.before);
    // Trim pixels first. A phone never goes below the sharpness of the next simpler level, and does not trim again while Medium is only on trial.
    const least = this.auto === MED ? (this.again ? 1 : 0.9) : this.hand && this.auto ? 1 : 0.76;
    // A computer also trims during play before it changes level, because a new level makes the game pause for a moment.
    if ((!far && this.scale > (this.hand ? least : 0.76)) || (!this.hand && !this.calm && this.auto === MED && this.scale > 0.6)) { this.trim(); return; }
    if (this.auto > LOW) { this.block(this.auto); this.fell = this.auto; this.go(this.auto - 1); return; }
    // An even pace that was there on nicer levels too, or on a device that has never been faster: go to the smallest picture at once, to see whether anything helps at all.
    if (this.scale > 0.56) this.trim(this.before && !this.timer?.ms && (this.best > 26 || this.before.auto > LOW) ? 0.52 : undefined);
  }
  /**
   * This level was too slow. If it had run well for a while first, that was only a slow patch: try it again soon. If it failed
   * within about 15 seconds, in the same kind of scene, it has to wait longer each time.
   */
  block(level) {
    const med = this.hand && level === MED, first = med ? 50 : this.hand || !this.calm ? 60 : 20, grow = med ? 1.5 : 2.5, most = med ? 300 : 600;
    const play = this.calm ? 0 : 1, n = this.fine[play] < 15000 ? (this.fails[level]?.n || 0) + 1 : 0; if (n) this.fails[level] = { n, play }; else delete this.fails[level];
    this.blocked[level] = performance.now() + Math.min(first * grow ** Math.max(0, n - 1), most) * 1000;
  }
  /** Draw a smaller picture, by one step unless told otherwise. */
  trim(size = this.scale - 0.12) {
    // Too much again soon after growing? Then wait longer before the next try, instead of flickering between two sizes.
    const now = performance.now(); if (now - this.sizeUpAt < 25000) { this.sizeBlocked = now + this.sizeWait * 1000; this.sizeWait = Math.min(this.sizeWait * 2.5, this.hand ? 90 : 600); }
    this.scale = Math.round(size * 100) / 100;
    this.hold(0.6); this.emit(true);
  }
  stepUp(avg) {
    const now = performance.now();
    if (this.scale < 1) {
      if (now < this.sizeBlocked || (this.cap > 31 && this.best < 26 && this.auto + this.scale >= (Math.max(...this.proved) || 1))) return; this.sizeUpAt = now;          // in battery saver no larger than what has run well before
      this.scale = Math.min(1, Math.round((this.scale + 0.12) * 100) / 100);
      this.hold(0.6); this.emit(true); return;
    }
    const next = this.auto + 1, free = this.blocked[next] || 0;
    if (next > this.top || now < free || this.fails[this.auto] || (this.cap && next > this.most)) return;          // a level that is itself on trial is no base for a higher one
    // A new level pauses the picture for a moment, so it waits for the main screen. On a phone Medium may also come back in the
    // shootout, and half a minute later even during a run if it has run well on this device before.
    if (!this.calm && !(this.hand && next === MED && (this.rest || (this.held && now > free + 30000)))) return;
    // On a fast phone screen High has to be earned: Medium must draw 100 pictures a second, now and during play. In battery saver it stays on Medium.
    if (this.hand && next === HIGH && (this.cap || (this.quick && !(avg < 10 && this.play && this.play < 10)))) return;
    this.again = next === MED && free > 0;
    const to = this.cap ? Math.max(next, this.home) : next; this.home = LOW;
    this.go(to, this.hand && to === MED ? this.fit : 1);
  }
  go(level, size = 1) { this.auto = level; this.scale = size; this.play = 0; this.fine = [0, 0]; this.hold(1); this.emit(false); }
}
return { TIERS, Quality };
})();

// ---------------------------------------------------------------- core/materials.js
PARTS_['core/materials.js'] = (() => {
// One shared set of light and air settings, and the helper that gives every material the same soft look.
const { THREE, noise2 } = PARTS_['core/util.js'];

const V = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const U = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color(0xc9b4ff) }, uFogSun: { value: new THREE.Color(0xffd0f0) },
  uFogA: { value: V(0.008, 0.05, 0, 1) },          // density, height falloff, base height, most fog allowed
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uRim: { value: new THREE.Color(0xb58cff) },
  uBall: { value: V() }, uBallCol: { value: new THREE.Color(0xa050ff) },
  uAura: { value: V() }, uAuraCol: { value: new THREE.Color(0xffc040) },
  uCaustic: { value: 0 }, tCaustic: { value: null }, tNoise: { value: null },
  uWind: { value: 1 }, uHero: { value: new THREE.Vector3(0, -999, 0) },
};

// Softer shading everywhere: light wraps a little past the edge, as it does on plush toys.
THREE.ShaderChunk.lights_lambert_pars_fragment = THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
  'saturate( dot( geometryNormal, directLight.direction ) )',
  'saturate( ( dot( geometryNormal, directLight.direction ) + .22 ) / 1.22 )');

/** Tiling noise: four different patterns in the four channels. */
function makeNoiseTexture(n = 256) {
  const d = new Uint8Array(n * n * 4);
  const tile = (x, y, f, o) => {
    // Blend copies across the borders so that the texture repeats without seams.
    const u = x / n, v = y / n;
    const s = (a, b) => noise2(a * f + o, b * f + o * 1.7);
    return (s(u, v) * (1 - u) * (1 - v) + s(u - 1, v) * u * (1 - v) + s(u, v - 1) * (1 - u) * v + s(u - 1, v - 1) * u * v);
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    let a = 0, w = 0.5, f = 4;
    for (let k = 0; k < 4; k++) { a += w * tile(x, y, f, 3 + k * 11); w *= 0.5; f *= 2; }
    d[i] = Math.min(255, a / 0.9375 * 255);
    d[i + 1] = tile(x, y, 8, 57) * 255;
    d[i + 2] = tile(x, y, 32, 91) * 255;
    d[i + 3] = noise2(x * 1.7 + 0.31, y * 1.7 + 0.77) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Light patterns seen on the floor of clear water, drawn once into a repeating texture. */
function makeCausticTexture(renderer, size = 512) {
  const rt = new THREE.WebGLRenderTarget(size, size, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; in vec2 v; out vec4 o;
      void main(){ vec2 p = mod(v*6.28318530718, 6.28318530718)-250.; vec2 i = p; float c = 1.; float inten = .005; float time = 11.;
        for(int n=0;n<5;n++){ float t = time*(1.-(3.5/float(n+1))); i = p+vec2(cos(t-i.x)+sin(t+i.y), sin(t-i.y)+cos(t+i.x));
          c += 1./length(vec2(p.x/(sin(i.x+t)/inten), p.y/(cos(i.y+t)/inten))); }
        c /= 5.; c = 1.17-pow(c,1.4); float q = clamp(pow(abs(c),8.),0.,1.); o = vec4(q,q,q,1.); }`,
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  const s = new THREE.Scene(); s.add(mesh);
  const old = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(old);
  m.dispose(); g.dispose();
  return rt.texture;
}

const AIR = `
uniform vec3 uFogColor, uFogSun, uSunDir; uniform vec4 uFogA;
vec3 airColor(vec3 rd){ float s = max(dot(rd, uSunDir), 0.); return mix(uFogColor, uFogSun, s*s*(.35+.65*s*s*s)); }
vec3 atmos(vec3 c, vec3 wp){ vec3 d = wp-cameraPosition; float l = length(d); vec3 rd = d/max(l,1e-4);
  float h = exp(-max(wp.y-uFogA.z,0.)*uFogA.y); float f = 1.-exp(-pow(l*uFogA.x, 1.35)*(.35+.65*h));
  return mix(c, airColor(rd), min(f, uFogA.w)); }
`;

const VERT_PARS = `
uniform float uTime, uWind; uniform vec3 uHero;
varying vec3 vWPos, vWN;
#ifdef HAS_GLOW
attribute float aGlow; varying float vGlow;
#endif
#ifdef HAS_SWAY
attribute float aSway;
#endif
`;
const VERT_BEGIN = `
#ifdef HAS_GLOW
vGlow = aGlow;
#endif
#ifdef HAS_SWAY
{
  vec3 ip = vec3(0.); mat3 im = mat3(1.);
  #ifdef USE_INSTANCING
  ip = instanceMatrix[3].xyz; im = mat3(instanceMatrix);
  #endif
  vec3 wq = (modelMatrix*vec4(ip+im*vec3(transformed.x*.35,0.,transformed.z*.35),1.)).xyz;
  float ph = dot(wq.xz, vec2(.23,.31));
  vec3 off = vec3(sin(uTime*1.6+ph)+.45*sin(uTime*3.3+ph*2.3), 0., cos(uTime*1.25+ph*1.4)*.7)*.1*uWind;
  vec3 hd = wq-uHero; float hl = length(hd.xz); float near = (1.-smoothstep(.3,1.9,hl))*step(abs(hd.y),2.5);
  off.xz += hd.xz/(hl+.05)*near*.55; off.y -= near*.18;
  transformed += transpose(im)*off*aSway/max(dot(im[0],im[0]),.0001);
}
#endif
`;
const VERT_WORLD = `
{ vec4 wp_ = vec4(transformed,1.); vec3 wn_ = objectNormal;
#ifdef USE_INSTANCING
wp_ = instanceMatrix*wp_; wn_ = mat3(instanceMatrix)*wn_;
#endif
vWPos = (modelMatrix*wp_).xyz; vWN = mat3(modelMatrix)*wn_; }
`;
const FRAG_PARS = `
uniform float uTime, uCaustic; uniform vec3 uRim, uBallCol, uAuraCol; uniform vec4 uBall, uAura; uniform sampler2D tCaustic, tNoise;
varying vec3 vWPos, vWN;
#ifdef HAS_GLOW
varying float vGlow;
#endif
${AIR}
float caustic(vec3 p){ vec2 a = p.xz*.085+p.y*.03; return min(texture2D(tCaustic, a+vec2(uTime*.021,uTime*.013)).r, texture2D(tCaustic, a*1.21-vec2(uTime*.017,-uTime*.019)).r); }
`;
const FRAG_OUT = `
{
  vec3 wn = normalize(vWN); vec3 vd = normalize(vViewPosition);
  float rim = pow(1.-saturate(dot(vd, normal)), RIM_POW);
  outgoingLight += uRim*rim*RIM_AMT*(.3+.7*saturate(wn.y*.6+.4))*(diffuseColor.rgb*.75+.25);
  vec3 bd = uBall.xyz-vWPos; float b2 = dot(bd,bd);
  outgoingLight += (diffuseColor.rgb*.85+.03)*mix(vec3(dot(uBallCol,vec3(.3333))),uBallCol,BALL_K)*(uBall.w*mix(.4,1.,BALL_K)/(1.+b2*.38))*(.3+.7*saturate(dot(wn,bd*inversesqrt(b2+.001))));
  if(uAura.w > 0.){ bd = uAura.xyz-vWPos; b2 = dot(bd,bd); outgoingLight += (diffuseColor.rgb*.85+.03)*uAuraCol*(uAura.w/(1.+b2*.03))*(.4+.6*saturate(dot(wn,bd*inversesqrt(b2+.001)))); }
  if(uCaustic > 0.) outgoingLight += diffuseColor.rgb*caustic(vWPos)*uCaustic*saturate(wn.y*.8+.35);
}
#include <opaque_fragment>
`;

/**
 * Give a Lambert or Standard material the shared look.
 * opts: sway, glow (vertex attributes present), rim, rimPow, glowBoost, ball (how much the ball's colour may tint it),
 *       vPars, vBegin, vNormal, fPars, fColor, fEmit (extra shader code), uniforms, key.
 */
function dress(mat, opts = {}) {
  const { sway, glow, rim = 0.55, rimPow = 3, glowBoost = 1, ball = 1 } = opts;
  mat.defines = { ...(mat.defines || {}), RIM_AMT: rim.toFixed(3), RIM_POW: rimPow.toFixed(2), BALL_K: ball.toFixed(2) };
  if (sway) mat.defines.HAS_SWAY = 1;
  if (glow) mat.defines.HAS_GLOW = 1;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, opts.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS + (opts.vPars || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (opts.vNormal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (opts.vBegin || '') + VERT_BEGIN)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_WORLD);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS + (opts.fPars || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (opts.fColor || ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${glow ? `totalEmissiveRadiance += diffuseColor.rgb*vGlow*${glowBoost.toFixed(2)};` : ''}\n` + (opts.fEmit || ''))
      .replace('#include <opaque_fragment>', FRAG_OUT)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = atmos(gl_FragColor.rgb, vWPos);\n' + (opts.fFinal || ''));
  };
  const key = JSON.stringify([!!sway, !!glow, rim, rimPow, glowBoost, ball, opts.key || '']);
  mat.customProgramCacheKey = () => key;
  return mat;
}

const lambert = (o = {}, d = {}) => dress(new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), d);
const shiny = (o = {}, d = {}) => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, ...o }), d);

/** See-through glowing surfaces: beams, rings, halos. */
function glowMaterial(frag, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...extra,
    uniforms: { uTime: U.uTime, tNoise: U.tNoise, uFogA: U.uFogA, ...uniforms },
    vertexShader: extra.vertexShader || `varying vec2 vUv; varying vec3 vN, vV, vW, vL;
      void main(){ vUv = uv; vL = position; vec4 p = vec4(position,1.); vec3 n = normal;
      #ifdef USE_INSTANCING
      p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
      #endif
      vec4 w = modelMatrix*p; vW = w.xyz; vN = normalize(mat3(modelMatrix)*n); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform sampler2D tNoise; uniform vec4 uFogA; varying vec2 vUv; varying vec3 vN, vV, vW, vL;
      float airFade(){ return exp(-pow(length(vW-cameraPosition)*uFogA.x,1.35)); }
      ${frag}`,
  });
}
return { U, makeNoiseTexture, makeCausticTexture, AIR, dress, lambert, shiny, glowMaterial };
})();

// ---------------------------------------------------------------- core/audio.js
PARTS_['core/audio.js'] = (() => {
// All sound is made live: a small synth orchestra that keeps rearranging itself, plus warm sound effects.
// Nothing plays before the first tap or key press; unlock() is called from that press.
const { makeRng, clamp, lerp, mod, save } = PARTS_['core/util.js'];

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
const PROGS = {
  major: [[3, 4, 5, 0], [0, 4, 5, 3], [5, 3, 0, 4], [0, 5, 3, 4], [3, 0, 4, 5]],
  minor: [[0, 5, 2, 6], [0, 3, 5, 6], [5, 6, 0, 2], [0, 2, 6, 5], [3, 5, 0, 6]],
  dorian: [[0, 3, 0, 6], [0, 6, 3, 0], [5, 3, 0, 6], [0, 2, 3, 6]],
  lydian: [[0, 1, 5, 1], [0, 4, 1, 0], [5, 1, 0, 4], [3, 1, 0, 5]],
};
// The team tune: [step, note above the chord, length] for eight bars. Every world plays it in its own way.
const THEME = [
  [[0, 1, 3], [3, 2, 3], [6, 4, 2], [8, 2, 4], [12, 1, 4]], [[0, 0, 3], [3, -2, 3], [6, 0, 2], [8, 4, 6]],
  [[0, -3, 3], [3, -1, 3], [6, 0, 2], [8, 2, 4], [12, 1, 2], [14, 0, 2]], [[0, 4, 8], [10, 2, 2], [12, 4, 4]],
  [[0, 2, 3], [3, 4, 3], [6, 6, 2], [8, 4, 4], [12, 2, 4]], [[0, 2, 3], [3, 3, 3], [6, 4, 2], [8, 2, 6]],
  [[0, 2, 3], [3, 4, 3], [6, 3, 2], [8, 2, 4], [12, 0, 4]], [[0, 0, 6], [8, 2, 4], [12, 4, 4]],
];
const RHYTHMS = [[[0, 4], [4, 2], [6, 2], [8, 6]], [[0, 6], [6, 2], [8, 4], [12, 4]], [[2, 2], [4, 4], [8, 2], [10, 6]], [[0, 3], [3, 3], [6, 4], [10, 2], [12, 4]], [[0, 8], [8, 8]], [[4, 4], [8, 3], [11, 5]]];
const SONGS = {
  menu: { root: 55, mode: 'major', bpm: 104, seed: 5, feel: 'warm', form: ['open', 'theme', 'answer', 'theme2', 'break', 'answer2', 'theme3', 'arp'] },
  win: { root: 57, mode: 'major', bpm: 116, seed: 9, feel: 'warm', form: ['theme2', 'answer', 'theme3'] },
};
const f = (m) => 440 * Math.pow(2, (m - 69) / 12);

class GameAudio {
  constructor() { this.ctx = null; this.ready = false; this.e = 0.4; this.eTo = 0.4; this.isWild = false; this.quiet = new URLSearchParams(location.search).has('quiet'); this.current = null; this.pending = null;
    for (const k of ['unlock', 'volumes', 'energy', 'wild', 'crowd', 'scene', 'sfx', 'animal']) { const f = this[k]; this[k] = (...a) => { try { return f.apply(this, a); } catch (e) { console.warn('Sound:', e); } }; }          // a fault in the sound must never swallow a tap
  }

  /** Call from the first tap. Safe to call again on later taps. */
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only on newer iPhones */ }
      this.ctx = new C({ latencyHint: 'interactive' }); this.build(); this.wakePhone();
      this.timer = setInterval(() => this.tick(), 25); this.ready = true; if (this.pending) this.scene(...this.pending);
      document.addEventListener('visibilitychange', () => { if (document.hidden) { this.ctx.suspend(); this.el?.pause(); } else this.wake(); });
      for (const k of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(k, () => this.wake(), { passive: true });
    }
    this.wake();
  }
  /** After a call, an alarm or a look at another app an iPhone leaves the sound switched off. The next touch brings it back. */
  wake() { if (document.hidden) return; if (this.ctx.state !== 'running') this.ctx.resume()?.catch?.(() => {}); if (this.el?.paused) { this.el.play().catch(() => {}); if (this.ctx.state === 'running') this.again(); } }
  /** After a timer or a call Safari can say that the sound is running although it stands still. Off and on again wakes it up. */
  again() { try { this.ctx.suspend().then(() => (document.hidden ? null : this.ctx.resume())).catch(() => {}); } catch { /* fine */ } }
  /** Older iPhones mute web sound when the side switch is on silent, unless a media element is also playing. */
  wakePhone() {
    if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
    const n = 44100, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 44100, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
    const a = this.el = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); a.play().catch(() => {});
  }

  build() {
    const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.out = G(this.quiet ? 0 : 1, c.destination); this.an = c.createAnalyser(); this.an.fftSize = 2048; this.an.connect(this.out);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.004; lim.release.value = 0.18; lim.connect(this.an);
    this.master = G(0.84, lim); this.music = G(this.vol(save.music) * 0.95, this.master); this.fx = G(this.vol(save.sound) * 1.0, this.master);
    // room sound
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, k = 0.55 - 0.45 * t; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 2.6); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rl = c.createBiquadFilter(); rl.type = 'highpass'; rl.frequency.value = 180; this.rev.connect(rl); rl.connect(G(0.85, this.master));
    this.revM = G(0.5, this.rev); this.revF = G(0.4, this.rev);
    // echo
    const d1 = this.d1 = c.createDelay(1.5), d2 = this.d2 = c.createDelay(1.5), fb = G(0.36), pl = c.createStereoPanner(), pr = c.createStereoPanner(), lp = c.createBiquadFilter(); lp.frequency.value = 2200; pl.pan.value = -0.6; pr.pan.value = 0.6; this.echo = G(1, lp); lp.connect(d1); d1.connect(pl); d1.connect(d2); d2.connect(pr); d2.connect(fb); fb.connect(d1); const eo = G(0.5, this.music); pl.connect(eo); pr.connect(eo);
    // noise beds
    const n = c.sampleRate * 2, nb = this.noise = c.createBuffer(1, n, c.sampleRate), a = nb.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const bb = this.brown = c.createBuffer(1, n, c.sampleRate), b = bb.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = l * 3.5; } for (let i = 0; i < 2000; i++) { const k = i / 2000; b[i] = b[i] * k + b[n - 2000 + i] * (1 - k); }
    this.crowdG = G(0, this.fx); this.crowdV = 0; for (const [fr, q, g] of [[420, 0.7, 0.55], [900, 0.8, 0.4], [1700, 0.9, 0.16]]) { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.6 + Math.random() * 0.3; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; const lfo = c.createOscillator(), lg = G(0.18); lfo.frequency.value = 0.23 + Math.random() * 0.4; const gg = G(g, this.crowdG); lfo.connect(lg); lg.connect(gg.gain); lfo.start(); s.connect(bp); bp.connect(gg); s.start(); }
    // hooves
    this.hoofG = G(0, this.fx); const s = c.createBufferSource(); s.buffer = bb; s.loop = true; const hp = c.createBiquadFilter(); hp.type = 'lowpass'; hp.frequency.value = 210; const am = G(0.55), l1 = c.createOscillator(), l2 = c.createOscillator(), g1 = G(0.5), g2 = G(0.3); l1.type = 'triangle'; l1.frequency.value = 5.6; l2.frequency.value = 11.2; l1.connect(g1); l2.connect(g2); g1.connect(am.gain); g2.connect(am.gain); l1.start(); l2.start(); s.connect(hp); hp.connect(am); am.connect(this.hoofG); s.start();
  }
  vol(v) { return Math.pow(v / 100, 1.6); }
  volumes() { if (!this.ready) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(this.vol(save.music) * 0.95, t, 0.05); this.fx.gain.setTargetAtTime(this.vol(save.sound), t, 0.05); }
  /** Loudness of what is really being sent out, 0..1. */
  level() { if (!this.ready) return 0; const b = new Float32Array(this.an.fftSize); this.an.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / b.length); }

  // ------------------------------------------------------------------ music
  energy(v) { this.eTo = v; }
  wild(on) { this.isWild = on; if (!this.ready) return; const t = this.ctx.currentTime; this.hoofG.gain.cancelScheduledValues(t); this.hoofG.gain.setTargetAtTime(on ? 1.5 : 0, t, on ? 0.12 : 0.35); }
  crowd(v) { if (!this.ready || Math.abs(v - this.crowdV) < 0.02) return; this.crowdV = v; this.crowdG.gain.setTargetAtTime(v * 0.42, this.ctx.currentTime, 0.25); }

  /** Change the music: 'menu', 'run', 'shoot' or 'win'. music = the world's settings. */
  scene(name, music) {
    if (!this.ready) { this.pending = [name, music]; return; }
    const c = this.ctx, t = c.currentTime + 0.05; let def;
    if (name === 'run') def = { ...music, feel: ['meadow', 'candy', 'jungle', 'reef', 'snow', 'moon'][music.world] || 'warm', form: ['open', 'theme', 'answer', 'arp', 'theme2', 'break', 'answer2', 'theme3'] };
    else if (name === 'shoot') def = { ...music, bpm: 96, seed: music.seed + 3, feel: 'stadium', form: ['stomp', 'stomp2', 'stomp3', 'stomp2'] };
    else def = SONGS[name];
    if (this.current && this.current.name === name && name === 'menu') return;
    if (this.current) { const o = this.current.bus.gain; o.cancelScheduledValues(t); o.setValueAtTime(o.value, t); o.linearRampToValueAtTime(0.0001, t + 0.9); const old = this.current; setTimeout(() => old.bus.disconnect(), 3500); }
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, bus = G(0.0001, this.music); bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(1, t + (name === 'menu' ? 0.5 : 0.25));
    const duck = G(1, bus), rv = G(1, this.revM), send = G(1, bus); const s = this.current = { name, def, bus, duck, dry: send, rv, rng: makeRng(def.seed * 77 + Math.floor(Math.random() * 1e6)), step: 0, bar: 0, next: t + 0.02, sec: -1, scale: SCALES[def.mode] }; s.beat = 60 / def.bpm; this.d1.delayTime.setValueAtTime(s.beat * 0.75, t); this.d2.delayTime.setValueAtTime(s.beat * 0.75, t);
    if (name !== 'menu') this.crowd(name === 'shoot' ? 0.4 : 0); this.impact(t, name === 'menu' ? 0.35 : 0.55);
  }
  tick() {
    const c = this.ctx, wall = performance.now(); if (c.state !== 'running' || document.hidden || c.currentTime !== this.clock) { this.clock = c.currentTime; this.clockAt = wall; } else if (wall - this.clockAt > 1500) { this.clockAt = wall; this.again(); }
    const s = this.current; if (!s || this.ctx.state !== 'running') return; this.e = lerp(this.e, s.name === 'run' ? this.eTo : 0.62, 0.02); const now = this.ctx.currentTime; if (s.next < now - 0.3) s.next = now + 0.05;
    while (s.next < now + 0.14) { this.step(s, s.next); s.next += s.beat / 4 * (s.def.feel === 'candy' ? (s.step % 2 ? 0.84 : 1.16) : 1); s.step++; }
  }
  note(s, d) { return s.def.root + 12 * Math.floor(d / 7) + s.scale[mod(d, 7)]; }

  step(s, t) {
    const i = s.step % 16, r = s.rng, b = s.beat; if (i === 0) { s.bar = s.step / 16; if (s.bar % 8 === 0) this.section(s); s.chord = s.prog[s.bar % s.prog.length]; }
    const bar = s.bar % 8, S = s.part, feel = s.def.feel, wild = this.isWild && s.name === 'run', E = wild ? 1 : this.e, last = bar === 7, ch = s.chord, root = this.note(s, ch) - 24, soft = S === 'break' || S === 'open';

    // chords, voiced to move as little as possible
    if (i === 0) { const want = [ch, ch + 2, ch + 4, ch + (r() < 0.5 ? 6 : 8)].map((d) => { let m = this.note(s, d); while (m > s.def.root + 9) m -= 12; while (m < s.def.root - 6) m += 12; return m; }); this.pad(s, t, want, b * 4.05, soft ? 0.17 : 0.125, feel === 'reef' || feel === 'jungle'); if (E > 0.7 && !soft && bar % 2 === 0) this.brass(s, t, [root + 24, root + 31, want[1] + 12], b * 2.4, 0.085); }

    // bass
    const low = root < 28 ? root + 12 : root; const B = { warm: [0, 6, 8, 14], meadow: [0, 6, 10, 12], candy: [0, 4, 8, 12, 14], jungle: [0, 3, 8, 11], reef: [0, 10], snow: [0, 6, 8, 14], moon: [0, 2, 4, 6, 8, 10, 12, 14], stadium: [0, 8] }[feel] || [0, 8];
    if (B.includes(i) && !(S === 'open' && bar < 2 && s.name === 'run')) { const oct = feel === 'moon' && i % 4 === 2 ? 12 : i === 14 ? 7 : 0; this.bass(s, t, low + oct, b * (feel === 'moon' ? 0.42 : feel === 'reef' ? 2.2 : i === 0 ? 1.15 : 0.62), soft ? 0.12 : 0.165); }

    // drums
    const drums = s.name === 'run' ? E > 0.14 || wild : true;
    if (feel === 'stadium') { if (i === 0 || i === 4) this.stomp(s, t, 1); if (i === 8) this.clap(s, t, 0.5); if (S !== 'stomp' && i % 4 === 2) this.hat(s, t, 0.05); if (last && i >= 12) this.tom(s, t, 40 + i, 0.3); }
    else if (drums && !(soft && bar < 6 && s.name !== 'menu')) {
      const four = E > 0.4 || wild, K = soft ? [0] : four ? [0, 4, 8, 12] : feel === 'reef' ? [0, 10] : [0, 8, 10]; if (K.includes(i)) this.kick(s, t, soft ? 0.38 : 0.6); if ((i === 4 || i === 12) && !soft) this.snare(s, t, lerp(0.26, 0.42, E), feel); if (i % 4 === 2 || (E > 0.6 && i % 2 === 0)) this.hat(s, t, (i % 4 === 2 ? 0.12 : 0.065) * lerp(0.6, 1.1, E));
      if ((feel === 'jungle' || wild) && [3, 6, 11, 14].includes(i)) this.tom(s, t, [50, 45, 47, 41][[3, 6, 11, 14].indexOf(i)], wild ? 0.34 : 0.2); if (last && i >= 12) this.tom(s, t, 54 - (i - 12) * 4, 0.3); if (wild && i % 8 === 0) this.stomp(s, t, 0.8);
    }

    // arpeggio
    if (E > 0.12 || s.name === 'menu') { const pats = s.arp, d = pats[i % pats.length]; if (d !== null && (S !== 'open' || bar > 0 || s.name === 'menu')) { const m = this.note(s, ch + d); this.pluck(s, t, m > s.def.root + 16 ? m - 12 : m, b * 0.5, (S === 'arp' || S === 'break' ? 0.21 : 0.14) * lerp(0.75, 1.1, r()), feel); } }

    // melody
    const tune = s.lead && s.lead[bar]; if (tune && (E > 0.28 || s.name !== 'run')) for (const [st, d, len] of tune) if (st === i) { let m = this.note(s, ch + d); while (m > s.def.root + 19) m -= 12; while (m < s.def.root - 5) m += 12; this.lead(s, t, m, len * b / 4 * 0.95, S === 'theme3' ? 0.25 : 0.215, feel); if ((S === 'theme3' || wild) && len >= 3) this.lead(s, t, m - 12, len * b / 4 * 0.95, 0.09, 'warm'); }
    if (last && i === 8) this.riser(s, t, b * 2, 0.05);
  }

  /** Choose what the next eight bars sound like. */
  section(s) {
    const r = s.rng, F = s.def.form; s.sec++; s.part = F[s.sec % F.length]; if (s.sec >= F.length && r() < 0.4 && s.name !== 'shoot') s.part = r.pick(['theme2', 'answer', 'arp', 'theme3', 'answer2', 'break']);
    const P = PROGS[s.def.mode]; s.prog = s.part.startsWith('theme') || s.part === 'open' ? P[0] : r.pick(P); const vary = (n) => THEME.map((bar) => bar.map(([a, d, l]) => [a, d, l]).flatMap(([a, d, l]) => (n && l >= 4 && r() < 0.35 ? [[a, d, l - 2], [a + l - 2, d + r.pick([-1, 1]), 2]] : [[a, d, l]])).filter((q) => !(n > 1 && q[0] === 14 && r() < 0.5)));
    s.lead = null; if (s.part === 'theme') s.lead = vary(0); else if (s.part === 'theme2' || s.part === 'theme3') s.lead = vary(2);
    else if (s.part.startsWith('answer') || s.part.startsWith('stomp')) { const A = r.pick(RHYTHMS), B = r.pick(RHYTHMS), seq = []; let d = r.pick([2, 4]); for (let b = 0; b < 8; b++) { const R = b % 4 === 3 ? RHYTHMS[4] : b % 2 ? B : A; seq.push(R.map(([a, l], j) => { const strong = a % 8 === 0; d = clamp(d + r.pick([-2, -1, -1, 1, 1, 2]), -2, 6); if (strong && d % 2) d += d > 2 ? -1 : 1; return [a, d, l]; })); if (b % 4 === 1 && r() < 0.6) seq[b] = seq[b - 1].map(([a, q, l]) => [a, q + 1, l]); } s.lead = s.part === 'stomp' ? seq.map((b, j) => (j < 4 ? null : b)) : seq; }
    const pats = [[0, 2, 4, 7, 4, 2, 4, 2], [0, 4, 2, 4, 7, 4, 2, 4], [0, null, 2, 4, null, 7, 4, 2], [0, 2, 4, 2, 7, 4, 9, 4], [4, 2, 0, 2, 4, 7, 4, null], [0, null, 4, null, 7, null, 4, 2]]; s.arp = r.pick(pats);
  }

  // ------------------------------------------------------------------ instruments
  env(g, t, a, peak, d, sus, len, rel) { const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); p.linearRampToValueAtTime(peak * sus, t + a + d); p.setValueAtTime(peak * sus, t + Math.max(a + d, len)); p.exponentialRampToValueAtTime(0.0001, t + Math.max(a + d, len) + rel); }
  osc(type, fr, t, end, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(fr, t); o.detune.value = det; o.start(t); o.stop(end); return o; }
  filt(type, fr, q = 0.7) { const x = this.ctx.createBiquadFilter(); x.type = type; x.frequency.value = fr; x.Q.value = q; return x; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  pan(v) { const p = this.ctx.createStereoPanner(); p.pan.value = v; return p; }
  src(buf, t, end, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(t, Math.random() * 1.5); s.stop(end); return s; }

  pad(s, t, notes, len, v, voice) {
    const end = t + len + 1.4, lp = this.filt('lowpass', 500, 0.6), g = this.gain(); lp.frequency.setValueAtTime(800, t); lp.frequency.linearRampToValueAtTime(2100 + this.e * 1500, t + len * 0.55); lp.frequency.linearRampToValueAtTime(900, t + len + 0.8); this.env(g, t, 0.32, v, 0.2, 0.9, len, 1.1);
    notes.forEach((m, k) => { const p = this.pan((k / 3 - 0.5) * 0.9); for (const d of [-8, 7]) this.osc('sawtooth', f(m), t, end, d + k).connect(p); p.connect(lp); }); if (voice) { const bp = this.filt('bandpass', 760, 2.2), g2 = this.gain(); this.env(g2, t, 0.5, v * 1.1, 0.2, 0.9, len, 1.2); this.osc('sawtooth', f(notes[1] + 12), t, end, 4).connect(bp); bp.connect(g2); g2.connect(s.duck); g2.connect(s.rv); }
    lp.connect(g); g.connect(s.duck); g.connect(s.rv);
  }
  brass(s, t, notes, len, v) { const lp = this.filt('lowpass', 300, 1), g = this.gain(); lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(2700, t + 0.28); lp.frequency.exponentialRampToValueAtTime(620, t + len); this.env(g, t, 0.07, v, 0.3, 0.7, len, 0.4); for (const m of notes) for (const d of [-6, 6]) this.osc('sawtooth', f(m), t, t + len + 0.6, d).connect(lp); lp.connect(g); g.connect(s.dry); g.connect(s.rv); }
  bass(s, t, m, len, v) { const lp = this.filt('lowpass', 300, 3), g = this.gain(), end = t + len + 0.15; lp.frequency.setValueAtTime(1150, t); lp.frequency.exponentialRampToValueAtTime(330, t + Math.min(len, 0.35)); this.env(g, t, 0.008, v, 0.12, 0.72, len, 0.1); this.osc('sawtooth', f(m), t, end, -4).connect(lp); this.osc('square', f(m), t, end, 5).connect(lp); const sub = this.gain(0.7); this.osc('sine', f(m), t, end).connect(sub); sub.connect(g); lp.connect(g); g.connect(s.duck); }
  pluck(s, t, m, len, v, feel) {
    const g = this.gain(), end = t + 0.6; if (feel === 'jungle' || feel === 'meadow' || feel === 'candy') { this.env(g, t, 0.004, v * 1.5, 0.16, 0.12, 0.17, 0.25); const a = this.gain(0.42), k = this.gain(0.5); this.osc('sine', f(m), t, end).connect(g); this.osc('triangle', f(m) * 2, t, t + 0.2).connect(a); this.osc('triangle', f(m), t, end, 6).connect(k); a.connect(g); k.connect(g); }
    else { const lp = this.filt('lowpass', 900, 1.4); lp.frequency.setValueAtTime(feel === 'moon' ? 3600 : 2900, t); lp.frequency.exponentialRampToValueAtTime(620, t + 0.24); this.env(g, t, 0.005, v, 0.14, 0.22, 0.16, 0.24); this.osc(feel === 'moon' ? 'sawtooth' : 'triangle', f(m), t, end, 4).connect(lp); this.osc('sawtooth', f(m), t, end, -5).connect(lp); lp.connect(g); }
    const p = this.pan(Math.sin(m * 1.7) * 0.5); g.connect(p); p.connect(s.duck); const e = this.gain(0.42); p.connect(e); e.connect(this.echo); p.connect(s.rv);
  }
  lead(s, t, m, len, v, feel) {
    const g = this.gain(), end = t + len + 0.4, lp = this.filt('lowpass', 1500, 0.9), vib = this.osc('sine', 5.2, t, end), vg = this.gain(0); vg.gain.setValueAtTime(0, t + 0.12); vg.gain.linearRampToValueAtTime(9, t + 0.45); vib.connect(vg); lp.frequency.setValueAtTime(1500, t); lp.frequency.linearRampToValueAtTime(feel === 'reef' ? 2200 : 3500, t + 0.09); lp.frequency.linearRampToValueAtTime(2000, t + len); this.env(g, t, feel === 'reef' ? 0.09 : 0.022, v, 0.12, 0.75, len, 0.22);
    for (const [ty, d, k] of feel === 'jungle' || feel === 'reef' ? [['triangle', 0, 1.2], ['sine', 3, 0.6]] : [['sawtooth', -7, 0.55], ['sawtooth', 7, 0.55], ['triangle', 0, 0.8]]) { const o = this.osc(ty, f(m), t, end, d), q = this.gain(k); vg.connect(o.detune); o.connect(q); q.connect(lp); } lp.connect(g); g.connect(s.dry); g.connect(s.rv); const e = this.gain(0.3); g.connect(e); e.connect(this.echo);
  }
  kick(s, t, v) { const o = this.osc('sine', 128, t, t + 0.36), g = this.gain(); o.frequency.exponentialRampToValueAtTime(47, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.connect(g); g.connect(s.dry); const n = this.src(this.noise, t, t + 0.02), l = this.filt('lowpass', 2400), q = this.gain(v * 0.16); n.connect(l); l.connect(q); q.connect(s.dry); const d = s.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(0.42, t); d.linearRampToValueAtTime(1, t + 0.21); }
  snare(s, t, v, feel) { const n = this.src(this.noise, t, t + 0.3), bp = this.filt('bandpass', feel === 'moon' ? 1500 : 1900, 0.6), g = this.gain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + (feel === 'moon' ? 0.26 : 0.16)); n.connect(bp); bp.connect(g); g.connect(s.dry); g.connect(s.rv); const o = this.osc('triangle', 215, t, t + 0.12), q = this.gain(); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); q.gain.setValueAtTime(v * 0.8, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.11); o.connect(q); q.connect(s.dry); }
  hat(s, t, v) { const n = this.src(this.noise, t, t + 0.07), hp = this.filt('highpass', 6200), lp = this.filt('lowpass', 10500), g = this.gain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(s.dry); }
  tom(s, t, m, v) { const o = this.osc('sine', f(m) * 1.6, t, t + 0.4), g = this.gain(); o.frequency.exponentialRampToValueAtTime(f(m), t + 0.09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(g); g.connect(s.dry); g.connect(s.rv); }
  stomp(s, t, v) { this.kick(s, t, v * 0.9); const n = this.src(this.brown, t, t + 0.24), l = this.filt('lowpass', 420), g = this.gain(); g.gain.setValueAtTime(v * 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); n.connect(l); l.connect(g); g.connect(s.dry); g.connect(s.rv); }
  clap(s, t, v) { for (const d of [0, 0.012, 0.026, 0.04]) { const n = this.src(this.noise, t + d, t + d + 0.2), bp = this.filt('bandpass', 1350, 0.9), g = this.gain(); g.gain.setValueAtTime(v * (d === 0.04 ? 1 : 0.6), t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + (d === 0.04 ? 0.18 : 0.02)); n.connect(bp); bp.connect(g); g.connect(s.dry); g.connect(s.rv); } }
  riser(s, t, len, v) { const n = this.src(this.noise, t, t + len), bp = this.filt('bandpass', 400, 1.2), g = this.gain(0.0001); bp.frequency.setValueAtTime(320, t); bp.frequency.exponentialRampToValueAtTime(2600, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + len); n.connect(bp); bp.connect(g); g.connect(s.dry); g.connect(s.rv); }
  impact(t, v) { const o = this.osc('sine', 92, t, t + 1.5), g = this.gain(); o.frequency.exponentialRampToValueAtTime(34, t + 0.7); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4); o.connect(g); g.connect(this.music); g.connect(this.revM); const n = this.src(this.brown, t, t + 1.2), l = this.filt('lowpass', 700), q = this.gain(); l.frequency.exponentialRampToValueAtTime(90, t + 1); q.gain.setValueAtTime(v * 0.7, t); q.gain.exponentialRampToValueAtTime(0.001, t + 1.1); n.connect(l); l.connect(q); q.connect(this.music); q.connect(this.revM); }

  // ------------------------------------------------------------------ effects
  tone(type, a, b, len, v, o = {}) { const t = this.ctx.currentTime + (o.at || 0), x = this.osc(type, a, t, t + len + 0.1), g = this.gain(), lp = this.filt('lowpass', o.lp || 2600); x.frequency.setValueAtTime(a, t); x.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + len * (o.bend || 1)); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.att || 0.006)); g.gain.exponentialRampToValueAtTime(0.0008, t + len); x.connect(lp); lp.connect(g); g.connect(this.fx); if (o.rev) { const r = this.gain(o.rev); g.connect(r); r.connect(this.revF); } return x; }
  hiss(type, a, b, len, v, o = {}) { const t = this.ctx.currentTime + (o.at || 0), n = this.src(o.brown ? this.brown : this.noise, t, t + len + 0.05), x = this.filt(type, a, o.q || 0.8), g = this.gain(); x.frequency.setValueAtTime(a, t); x.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(x); x.connect(g); g.connect(this.fx); if (o.rev) { const r = this.gain(o.rev); g.connect(r); r.connect(this.revF); } }
  /** A crowd of voices: "yeah" goes up, "aww" goes down. */
  voices(up, len, v) { const c = this.ctx, t = c.currentTime, out = this.gain(0.0001), f1 = this.filt('bandpass', up ? 620 : 520, 1.6), f2 = this.filt('bandpass', up ? 1250 : 900, 2.2), g2 = this.gain(0.5); f1.frequency.linearRampToValueAtTime(up ? 860 : 380, t + len * 0.5); for (let i = 0; i < 16; i++) { const b = 135 * Math.pow(2, Math.random() * 1.35), o = this.osc('sawtooth', b * (up ? 0.86 : 1.12), t + Math.random() * 0.12, t + len + 0.1); o.frequency.linearRampToValueAtTime(b * (up ? 1.12 : 0.84), t + len * 0.55); o.connect(f1); o.connect(f2); } out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(v, t + 0.16); out.gain.setValueAtTime(v, t + len * 0.5); out.gain.exponentialRampToValueAtTime(0.0008, t + len); f1.connect(out); f2.connect(g2); g2.connect(out); out.connect(this.fx); const r = this.gain(0.5); out.connect(r); r.connect(this.revF); this.hiss('bandpass', up ? 900 : 600, up ? 1500 : 420, len, v * 1.6, { q: 0.5, att: 0.18, rev: 0.4 }); }
  chordStab(v, up = 0) { const s = this.current; if (!s) return; const t = this.ctx.currentTime, ch = s.chord ?? 0; this.brass({ dry: this.fx, rv: this.revF }, t, [0, 2, 4, 7].map((d) => this.note(s, ch + d) - 12 + up), 0.9, v); }

  sfx(name, o = {}) {
    if (!this.ready || this.ctx.state !== 'running') return; const now = performance.now(), R = Math.random;
    if (this.ctx.currentTime === this.clock && now - this.clockAt > 250) return;          // the sound stands still (see tick): whatever was started now would burst out together with everything else as soon as it runs again
    this.last ||= {}; if (now - (this.last[name] || 0) < (name === 'gem' ? 45 : name === 'smash' ? 60 : 30)) return; this.last[name] = now;
    switch (name) {
      case 'click': this.tone('triangle', 330, 240, 0.09, 0.2, { lp: 1400 }); this.hiss('lowpass', 1400, 500, 0.05, 0.1); break;
      case 'open': this.tone('triangle', 220, 440, 0.2, 0.14, { lp: 1500, rev: 0.3 }); this.hiss('bandpass', 500, 1500, 0.22, 0.07); break;
      case 'kick': { const p = o.power || 0.8; this.tone('sine', 190 * (0.9 + R() * 0.2), 52, 0.2, 0.75 * p, { bend: 0.5 }); this.hiss('lowpass', 2200, 300, 0.09, 0.42 * p); this.hiss('bandpass', 500, 1500, 0.3, 0.12 * p, { att: 0.05 }); break; }
      case 'tap': this.tone('sine', 160, 80, 0.08, 0.16); break;
      case 'bump': this.tone('triangle', 170, 90, 0.16, 0.4, { lp: 900 }); break;
      case 'pop': this.tone('sine', 260, 620, 0.09, 0.4, { bend: 0.8 }); this.hiss('bandpass', 900, 2400, 0.13, 0.26); this.tone('sine', 392, 392, 0.42, 0.13, { at: 0.05, rev: 0.6 }); this.tone('sine', 523, 523, 0.46, 0.12, { at: 0.12, rev: 0.6 }); this.tone('sine', 659, 659, 0.52, 0.1, { at: 0.19, rev: 0.6 }); break;
      case 'gem': { const s = this.current, st = [0, 2, 4, 7, 9][(o.n || 0) % 5], m = s ? this.note(s, (s.chord ?? 0) % 7 + (st > 7 ? 7 : st)) : 67; const q = m > 74 ? m - 12 : m; this.tone('sine', f(q), f(q), 0.24, 0.16, { rev: 0.25 }); this.tone('triangle', f(q) * 2, f(q) * 2, 0.07, 0.035); break; }
      case 'jump': this.hiss('bandpass', 380, 1100, 0.2, 0.2, { att: 0.03 }); this.tone('sine', 190, 380, 0.17, 0.2); break;
      case 'land': this.tone('sine', 120, 55, 0.14, 0.42); this.hiss('lowpass', 900, 200, 0.12, 0.26, { brown: 1 }); break;
      case 'spring': this.tone('triangle', 150, 520, 0.34, 0.34, { lp: 1500, rev: 0.3 }); this.tone('sine', 75, 190, 0.3, 0.4); this.hiss('bandpass', 400, 2000, 0.5, 0.16, { att: 0.05 }); break;
      case 'smash': this.tone('sine', 150, 45, 0.24, 0.55); this.hiss('lowpass', 3000, 260, 0.28, 0.5); this.hiss('bandpass', 1300, 480, 0.2, 0.3, { at: 0.03, q: 1.5 }); this.hiss('bandpass', 900, 400, 0.22, 0.2, { at: 0.08, q: 2 }); break;
      case 'bonk': this.tone('triangle', 240, 95, 0.2, 0.6, { lp: 1200 }); this.tone('sine', 95, 45, 0.3, 0.6); this.tone('triangle', 330, 180, 0.3, 0.16, { at: 0.13, lp: 900 }); this.tone('triangle', 260, 140, 0.3, 0.12, { at: 0.27, lp: 900 }); break;
      case 'ready': for (const [i, m] of [0, 4, 7, 12].entries()) this.tone('triangle', f(55 + m), f(55 + m), 0.4, 0.17, { at: i * 0.07, lp: 1500, rev: 0.5 }); break;
      case 'stampede': this.impact(this.ctx.currentTime, 0.9); this.hiss('lowpass', 300, 2600, 0.8, 0.5, { att: 0.3, rev: 0.4 }); this.chordStab(0.16); this.voices(true, 1.3, 0.2); break;
      case 'gate': for (const [i, m] of [0, 7, 12].entries()) this.tone('triangle', f(55 + m), f(55 + m), 0.5, 0.17, { at: i * 0.09, lp: 1400, rev: 0.6 }); this.voices(true, 0.8, 0.07); break;
      case 'minigoal': this.chordStab(0.12); this.voices(true, 1.0, 0.13); this.hiss('bandpass', 700, 1500, 0.4, 0.14); break;
      case 'whistle': this.tone('sine', 98, 60, 0.35, 0.6); this.tone('sine', 98, 60, 0.35, 0.6, { at: 0.28 }); this.hiss('bandpass', 1300, 1100, 0.2, 0.4, { at: 0.56, q: 0.9, rev: 0.5 }); this.voices(true, 1.2, 0.12); break;
      case 'cheer': this.voices(true, 2.2, 0.24); this.hiss('bandpass', 1000, 1700, 2.4, 0.22, { att: 0.3, rev: 0.5 }); this.chordStab(0.12); break;
      case 'goal': this.impact(this.ctx.currentTime, 0.7); this.voices(true, 2.8, 0.3); this.hiss('bandpass', 900, 1900, 3.2, 0.28, { att: 0.2, rev: 0.6 }); this.chordStab(0.2); setTimeout(() => this.chordStab(0.16, 5), 330); break;
      case 'save': this.tone('sine', 130, 55, 0.26, 0.7); this.hiss('lowpass', 1500, 250, 0.16, 0.5); this.voices(false, 1.3, 0.2); break;
      case 'aww': this.voices(false, 1.8, 0.26); break;
      case 'win': this.voices(true, 3.6, 0.36); this.impact(this.ctx.currentTime, 0.7); break;
      case 'firework': { const at = 0.02 + R() * 0.1; this.tone('sine', 85, 38, 0.5, 0.42, { at, rev: 0.6 }); this.hiss('lowpass', 1700, 160, 0.65, 0.3, { at, rev: 0.6 }); break; }
      case 'growl': { const t = this.ctx.currentTime, g = this.gain(), lp = this.filt('lowpass', 460, 2), a = this.osc('sawtooth', 78, t, t + 1), m = this.osc('sine', 24, t, t + 1), mg = this.gain(16); m.connect(mg); mg.connect(a.frequency); a.frequency.linearRampToValueAtTime(110, t + 0.35); a.frequency.linearRampToValueAtTime(66, t + 0.9); this.env(g, t, 0.12, 0.34, 0.3, 0.7, 0.6, 0.3); a.connect(lp); lp.connect(g); g.connect(this.fx); g.connect(this.revF); break; }
      case 'yawn': { const t = this.ctx.currentTime, g = this.gain(), bp = this.filt('bandpass', 500, 1.5), a = this.osc('sawtooth', 150, t, t + 1.2); a.frequency.linearRampToValueAtTime(205, t + 0.4); a.frequency.linearRampToValueAtTime(100, t + 1.1); bp.frequency.linearRampToValueAtTime(820, t + 0.4); bp.frequency.linearRampToValueAtTime(350, t + 1.1); this.env(g, t, 0.2, 0.32, 0.3, 0.8, 0.7, 0.35); a.connect(bp); bp.connect(g); g.connect(this.fx); break; }
      case 'card': this.hiss('bandpass', 700, 1500, 0.16, 0.16, { att: 0.03 }); this.tone('sine', 294, 392, 0.18, 0.12, { rev: 0.3 }); break;
      case 'unlock': for (const [i, m] of [0, 4, 7, 11, 14].entries()) this.tone('triangle', f(53 + m), f(53 + m), 0.7, 0.15, { at: i * 0.08, lp: 1500, rev: 0.7 }); break;
      case 'star': { const m = 55 + [0, 4, 9][o.n || 0]; this.tone('triangle', f(m), f(m), 0.8, 0.26, { lp: 1600, rev: 0.7 }); this.tone('sine', f(m + 12), f(m + 12), 0.6, 0.1, { rev: 0.7 }); this.tone('sine', 110, 55, 0.25, 0.4); break; }
      case 'animal': this.animal(o); break;
    }
  }
  /** A short friendly call that fits the size of the animal. */
  animal(o) {
    const c = this.ctx, t0 = c.currentTime + 0.1, z = o.size || 1, id = o.id, big = id === 'elephant', bird = id === 'toucan' || id === 'owl', bark = ['puppy', 'husky', 'spacepup', 'fox', 'arcticfox', 'seal'].includes(id), n = bark ? 2 : bird ? 2 : 1, base = big ? 185 : bird ? 470 : 330 / Math.pow(z, 0.8);
    for (let i = 0; i < n; i++) { const t = t0 + i * (bark ? 0.17 : 0.15), len = big ? 0.6 : bark ? 0.13 : bird ? 0.16 : 0.3, a = this.osc(bird ? 'triangle' : 'sawtooth', base, t, t + len + 0.1), bp = this.filt('bandpass', base * 2.4, 1.3), g = this.gain(); const q = a.frequency; q.setValueAtTime(base * 0.85, t); q.linearRampToValueAtTime(base * (big ? 1.7 : bark ? 1.15 : 1.4), t + len * 0.4); q.linearRampToValueAtTime(base * (bark ? 0.6 : big ? 1.35 : 0.95), t + len); bp.frequency.setValueAtTime(base * 1.8, t); bp.frequency.linearRampToValueAtTime(base * 3.4, t + len * 0.45); bp.frequency.linearRampToValueAtTime(base * 1.9, t + len); this.env(g, t, 0.015, 0.26, len * 0.4, 0.7, len * 0.8, 0.06); a.connect(bp); bp.connect(g); g.connect(this.fx); const r = this.gain(0.35); g.connect(r); r.connect(this.revF); }
  }
}
return { GameAudio };
})();

// ---------------------------------------------------------------- game/input.js
PARTS_['game/input.js'] = (() => {
// One set of controls for everything: arrow keys, mouse, or a single thumb.
class Input {
  constructor(el) {
    this.keys = new Set(); this.dragX = 0; this.dragY = 0; this.nudge = 0; this.usedTouch = false; this.usedKeys = false;
    this.mouse = { x: 0, y: 0, moved: 0 }; this.press = {}; this.active = new Map(); this.el = el; this.spot = this.flick = null; const sheet = document.getElementById('sheet');
    addEventListener('keydown', (e) => {
      // While a panel is open, its own buttons and boxes get the keys, not the game.
      if (!sheet.hidden || e.target instanceof HTMLInputElement) return;
      const c = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c) && !(this.menu && e.target instanceof HTMLButtonElement)) e.preventDefault();
      if (e.repeat) return; this.keys.add(c); this.usedKeys = true; this.usedTouch = false;
      if (c === 'ArrowLeft' || c === 'KeyA') this.nudge--;
      if (c === 'ArrowRight' || c === 'KeyD') this.nudge++;
      if (c === 'ArrowUp' || c === 'KeyW') this.fire('jump');
      if (c === 'Space' || c === 'KeyF') this.fire('kick');
      if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyE') this.fire('stampede');
      if (c === 'Escape' || c === 'KeyP') this.fire('pause');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.active.clear(); });
    el.addEventListener('pointerdown', (e) => {
      if (e.isPrimary) this.active.clear();               // the first finger on the glass: any other the browser has lost track of is gone
      this.usedTouch = e.pointerType !== 'mouse'; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
      const now = performance.now(); this.active.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: now, moved: 0, swiped: false, top: 0, ax: e.clientX, ay: e.clientY, at: now });
      this.setMouse(e); e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      this.setMouse(e); const p = this.active.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.hypot(dx, dy);
      this.dragX += dx; this.dragY += dy;                 // every finger steers, so a thumb that only rests on the glass is never in the way
      // An upward flick jumps. Measure it over a short moment so that slow drags do not count.
      const now = performance.now(); if (now - p.at > 160) { p.at = now; p.ay = e.clientY; p.ax = e.clientX; }
      const up = p.ay - e.clientY; if (!p.swiped) { if (up > 26 && up > Math.abs(e.clientX - p.ax) * 0.9) { p.swiped = true; p.top = e.clientY; this.fire('jump'); } }
      else { p.top = Math.min(p.top, e.clientY); if (e.clientY - p.top > 8) { p.swiped = false; p.at = now; p.ay = e.clientY; p.ax = e.clientX; } }          // back down a little, however slowly: ready for the next jump
    });
    const at = (x, y) => { const r = el.getBoundingClientRect(); return { x: x - r.left, y: y - r.top, w: r.width, h: r.height }; };
    const end = (e) => {
      const p = this.active.get(e.pointerId); if (!p) return; this.active.delete(e.pointerId); const ms = performance.now() - p.t;
      if (e.type === 'pointerup') {          // a tap remembers where it was, so that it can hit what the finger touched
        if (p.moved < 18 && ms < 420) this.fire('kick', at(p.x0, p.y0)); else if (ms < 450 && p.y0 - e.clientY > 45) this.flick = { from: at(p.x0, p.y0), to: at(e.clientX, e.clientY), t: performance.now(), onBall: p.onBall };
      }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('focusout', (e) => { if (e.target instanceof HTMLInputElement) setTimeout(() => { if (!(document.activeElement instanceof HTMLInputElement)) scrollTo(0, 0); }, 80); });          // after typing, an iPhone can leave the page pushed up
    // While one finger rests on the glass, browsers give a button no click for another one. So then a short touch presses it directly.
    const down = new Map(), list = (e) => Array.from(e.changedTouches || []);          // older versions of Safari cannot loop over touches directly
    addEventListener('touchstart', (e) => { for (const t of list(e)) { const b = t.target.closest?.('button, #gate'); if (b) down.set(t.identifier, { b, x: t.clientX, y: t.clientY, at: performance.now(), more: e.touches.length > 1 }); } }, { passive: true, capture: true });
    addEventListener('touchend', (e) => { for (const t of list(e)) { const d = down.get(t.identifier); down.delete(t.identifier); if (d && (d.more || e.touches.length) && e.cancelable && !d.b.disabled && Math.hypot(t.clientX - d.x, t.clientY - d.y) < 14) { e.preventDefault(); if (!this.stale?.(d.at)) d.b.click(); /* the same rule as for any other tap, see watchFingers in ui.js */ } } }, { passive: false, capture: true });
    addEventListener('touchcancel', (e) => { for (const t of list(e)) down.delete(t.identifier); });
    el.addEventListener('touchstart', (e) => { e.preventDefault(); if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur(); }, { passive: false });          // on an iPhone or iPad a swipe over the game must not turn into going back a page. A touch beside the name box closes the keyboard
  }
  setMouse(e) { const r = this.el.getBoundingClientRect(); this.mouse.x = (e.clientX - r.left) / r.width * 2 - 1; this.mouse.y = 1 - (e.clientY - r.top) / r.height * 2; if (e.pointerType === 'mouse') this.mouse.moved = performance.now(); }
  fire(k, spot = null) { this.press[k] = performance.now(); if (k === 'kick') this.spot = spot; }
  /** How far a finger travels (in pixels) for the whole width of the field: the same stretch of glass whichever way the device is held. */
  get span() { return Math.min(620, Math.max(340, Math.min(innerWidth, innerHeight * 1.3))); }
  /** True once for each press; a press stays valid for a moment so that slightly early taps still count. */
  take(k, ms = 170) { const t = this.press[k]; if (t && performance.now() - t < ms) { this.press[k] = 0; return true; } return false; }
  drag() { const d = [this.dragX, this.dragY]; this.dragX = this.dragY = 0; return d; }
  /** Quick taps on the side arrows since last asked: each one is a small step of its own. */
  taps() { const n = this.nudge; this.nudge = 0; return n; }
  get steer() { const k = this.keys; return (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); }
  get climb() { const k = this.keys; return (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0); }
  clear() { this.press = {}; this.dragX = this.dragY = this.nudge = 0; this.flick = null; }
}
return { Input };
})();

// ---------------------------------------------------------------- core/particles.js
PARTS_['core/particles.js'] = (() => {
// Particles: short bursts (sparks, stars, hearts, confetti, dust), drifting air particles, and glowing ribbons.
const { THREE, rgb, clamp } = PARTS_['core/util.js'];
const { U, AIR } = PARTS_['core/materials.js'];

const SHAPE = { glow: 0, star: 1, ring: 2, confetti: 3, puff: 4, heart: 5, bubble: 6, streak: 8 };

const QUAD = (() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();

const BURST_V = `
attribute vec4 iP, iV, iC, iS; attribute vec2 iR; uniform float uTime, uNow; varying vec2 vQ; varying vec4 vC; varying float vK, vT; varying vec3 vW;
void main(){
  float t = uNow-iP.w, L = iV.w, k = t/L; vQ = position.xy; vK = iC.w; vT = k; vC = vec4(iC.rgb,1.);
  if(t < 0. || k >= 1.){ gl_Position = vec4(2.,2.,2.,1.); return; }
  float dr = max(iS.w,.001), mv = (1.-exp(-dr*t))/dr; vec3 p = iP.xyz+iV.xyz*mv; p.y -= .5*iS.z*t*t;
  float s = mix(iS.x,iS.y,k)*smoothstep(0.,.08,k); vec4 v = viewMatrix*vec4(p,1.); float a = iR.x+iR.y*t; vec2 q = position.xy;
  if(vK > 7.5 && vK < 8.5){ vec3 vel = mat3(viewMatrix)*(iV.xyz*exp(-dr*t)-vec3(0.,iS.z*t,0.)); vec2 d = normalize(vel.xy+1e-4); float l = min(length(vel.xy)*.045,1.4)+.4; q = d*q.y*l*2.+vec2(-d.y,d.x)*q.x*.55; v.xy += q*s; }
  else { if(vK > 2.5 && vK < 3.5) q *= vec2(1., .45+.55*abs(cos(t*7.+iR.x*9.)))*vec2(.7,1.); float c = cos(a), sn = sin(a); v.xy += mat2(c,sn,-sn,c)*q*s; }
  if(vK > 3.5 && vK < 4.5) v.xyz -= normalize(v.xyz)*s;      // lift dust off the ground so it is never sliced
  vW = p; gl_Position = projectionMatrix*v;
}`;
const BURST_F = `
varying vec2 vQ; varying vec4 vC; varying float vK, vT; varying vec3 vW; ${AIR}
float star5(vec2 p, float r, float rf){ const vec2 k1 = vec2(.809016994375,-.587785252292), k2 = vec2(-.809016994375,-.587785252292); p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2; p.x = abs(p.x); p.y -= r; vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0.,1.); float h = clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }
void main(){
  float r = length(vQ), a = 0.; vec3 c = vC.rgb; float fade = 1.-smoothstep(.55,1.,vT);
  if(vK < .5){ a = exp(-r*r*4.5)-.012; }
  else if(vK < 1.5){ float d = star5(vQ,.82,.46); float st = 1.-smoothstep(-.05,.03,d); a = st*.85+exp(-r*r*4.)*.22; c = mix(c,vec3(1.),smoothstep(-.02,-.3,d)*.45); }
  else if(vK < 2.5){ a = smoothstep(.16,.0,abs(r-.8)); a *= a; }
  else if(vK < 3.5){ a = step(max(abs(vQ.x),abs(vQ.y)),.82); }
  else if(vK < 4.5){ a = pow(max(1.-r,0.),1.4)*.62; c *= .82+.3*vQ.y; fade = (1.-vT)*(1.-vT); }
  else if(vK < 5.5){ vec2 p = vQ*1.15; p.y += .22; p.y -= sqrt(abs(p.x))*.62; a = 1.-smoothstep(.62,.7,length(p)); c = mix(c,vec3(1.),smoothstep(.5,.0,length(vQ-vec2(-.3,.32)))*.6); }
  else if(vK < 6.5){ a = smoothstep(.2,.0,abs(r-.76))*.75+smoothstep(.22,.0,length(vQ-vec2(-.34,.36)))*.9+step(r,.8)*.08; }
  else { a = smoothstep(1.,.0,abs(vQ.x))*smoothstep(1.,.2,abs(vQ.y)); a *= a; c = mix(c,vec3(1.),a*.5); }
  if(a < .012) discard;
  #ifdef ADD
    float l = length(vW-cameraPosition); gl_FragColor = vec4(c*a*fade*BOOST*exp(-l*uFogA.x*.8), 1.);
  #else
    gl_FragColor = vec4(atmos(c,vW), a*fade);
  #endif
}`;

class Batch {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.used = 0; this.lo = n; this.hi = -1;
    const g = this.geo = QUAD.clone(); this.a = {};
    for (const [k, s] of [['iP', 4], ['iV', 4], ['iC', 4], ['iS', 4], ['iR', 2]]) { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    for (let i = 0; i < n; i++) this.a.iP.setW(i, -999);
    g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, defines: additive ? { ADD: 1, BOOST: '1.25' } : {}, vertexShader: BURST_V, fragmentShader: BURST_F, uniforms: { uTime: U.uTime, uNow: { value: 0 }, uFogColor: U.uFogColor, uFogSun: U.uFogSun, uSunDir: U.uSunDir, uFogA: U.uFogA } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 30 : 25; scene.add(this.mesh);
  }
  add(now, x, y, z, vx, vy, vz, life, c, kind, s0, s1, grav, drag, rot, spin) {
    const i = this.i; this.i = (i + 1) % this.n; const a = this.a;
    a.iP.setXYZW(i, x, y, z, now); a.iV.setXYZW(i, vx, vy, vz, life); a.iC.setXYZW(i, c[0], c[1], c[2], kind); a.iS.setXYZW(i, s0, s1, grav, drag); a.iR.setXY(i, rot, spin);
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
  }
  flush(now) {
    this.mat.uniforms.uNow.value = now;
    if (this.hi < 0) return;
    for (const k in this.a) { const at = this.a[k]; at.clearUpdateRanges(); at.addUpdateRange(this.lo * at.itemSize, (this.hi - this.lo + 1) * at.itemSize); at.needsUpdate = true; }
    this.lo = this.n; this.hi = -1;
  }
  clear() { for (let i = 0; i < this.n; i++) this.a.iP.setW(i, -999); this.lo = 0; this.hi = this.n - 1; }
}

const colours = new Map();
const lin = (h) => { if (Array.isArray(h)) return h; let c = colours.get(h); if (!c) colours.set(h, c = rgb(h)); return c; };
const R = (a, b) => a + Math.random() * (b - a);

class Particles {
  constructor(scene) { this.add = new Batch(scene, 2400, true); this.mix = new Batch(scene, 1600, false); this.now = 0; this.amount = 1; }
  update(dt) { this.now += dt; this.add.flush(this.now); this.mix.flush(this.now); }
  clear() { this.add.clear(); this.mix.clear(); }
  /**
   * Throw out a handful of particles.
   * o: n, col (list), shape, speed [a, b], up, life [a, b], size [start, end], grav, drag, spread, vel, solid, spin
   */
  burst(p, o) {
    const n = Math.max(1, Math.round((o.n ?? 12) * (o.fixed ? 1 : this.amount))), b = o.solid ? this.mix : this.add, sp = o.speed || [1, 4], life = o.life || [0.4, 0.9], sz = o.size || [0.12, 0.02], spread = o.spread || 0, v = o.vel;
    const cols = (o.col || [0xffffff]).map(lin), k = SHAPE[o.shape || 'glow'];
    for (let i = 0; i < n; i++) {
      const u = R(-1, 1), a = R(0, 6.283), q = Math.sqrt(1 - u * u), s = R(sp[0], sp[1]); let dx = q * Math.cos(a), dy = u, dz = q * Math.sin(a);
      if (o.flat) { dy *= 0.12; } if (o.dome) dy = Math.abs(dy);
      b.add(this.now, p.x + dx * spread * Math.random(), p.y + dy * spread * Math.random(), p.z + dz * spread * Math.random(), dx * s + (v ? v.x : 0), dy * s + (o.up || 0) + (v ? v.y : 0), dz * s + (v ? v.z : 0), R(life[0], life[1]), cols[i % cols.length], k, sz[0] * R(0.7, 1.3), sz[1] * R(0.7, 1.3), o.grav || 0, o.drag ?? 1.5, R(0, 6.28), R(-1, 1) * (o.spin ?? 3));
    }
  }
}

// ---------------------------------------------------------------- particles hanging in the air
const KIND = { petals: 0, sprinkles: 1, fireflies: 2, bubbles: 3, snow: 4, stardust: 5 };
class Ambient {
  constructor(scene, cfg, amount) {
    const n = Math.round(cfg.n * 1.7), pos = new Float32Array(n * 3), rnd = new Float32Array(n * 4), col = new Float32Array(n * 3), cs = cfg.col.map(rgb);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.random(); for (let k = 0; k < 4; k++) rnd[i * 4 + k] = Math.random(); col.set(cs[i % cs.length], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 4)); g.setAttribute('aC', new THREE.BufferAttribute(col, 3));
    const solid = KIND[cfg.kind] < 2;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, defines: { KIND: KIND[cfg.kind] },
      uniforms: { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(46, 17, 60) }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uMove: { value: new THREE.Vector3(cfg.drift, -cfg.fall, cfg.drift * 0.5) }, uSize: { value: cfg.size }, uH: { value: 800 }, uFogA: U.uFogA, uFogColor: U.uFogColor, uFogSun: U.uFogSun, uSunDir: U.uSunDir },
      vertexShader: `attribute vec4 aR; attribute vec3 aC; uniform float uTime, uSize, uH; uniform vec3 uCam, uBox, uMove, uFwd; varying vec3 vC; varying float vA, vR; varying vec3 vW;
        void main(){ vec3 c = uCam+uFwd*uBox.z*.38; vec3 p = position*uBox+uMove*uTime*(.6+.8*aR.x)*vec3(.5,1.,.5); p += vec3(sin(uTime*(.5+aR.y)+aR.z*40.),cos(uTime*(.4+aR.w)+aR.x*40.)*.6,cos(uTime*(.45+aR.z)+aR.y*40.))*(.35+aR.x*.7);
          p = c+mod(p-c,uBox)-uBox*.5; vec3 e = abs(p-c)/(uBox*.5); vA = (1.-smoothstep(.75,1.,max(e.x,e.z)))*(1.-smoothstep(.8,1.,e.y)); vec4 v = viewMatrix*vec4(p,1.); float s = uSize*(.6+.9*aR.w);
          #if KIND == 2
            float b = sin(uTime*(1.2+aR.x*1.8)+aR.y*60.); b = smoothstep(-.2,.9,b); vA *= b; s *= 1.8;
          #endif
          vA *= smoothstep(.6,2.2,-v.z); vR = aR.y*6.28+uTime*(aR.z-.5)*3.; vC = aC; vW = p; gl_Position = projectionMatrix*v; gl_PointSize = min(s*uH*projectionMatrix[1][1]*.5/-v.z*2.,90.); }`,
      fragmentShader: `varying vec3 vC; varying float vA, vR; varying vec3 vW; ${AIR}
        void main(){ vec2 q = gl_PointCoord*2.-1.; q.y = -q.y; float c = cos(vR), s = sin(vR); vec2 r = mat2(c,s,-s,c)*q; float a, l = length(q); vec3 col = vC;
          #if KIND == 0
            a = 1.-smoothstep(.55,.72,length(vec2(r.x*(1.6+.9*sin(vR*2.3)),r.y))); col *= .85+.3*r.y;
          #elif KIND == 1
            vec2 k = vec2(r.x,r.y-clamp(r.y,-.5,.5)); a = 1.-smoothstep(.2,.3,length(k));
          #elif KIND == 2
            a = exp(-l*l*22.)*2.6+exp(-l*l*3.5)*.4-.015;
          #elif KIND == 3
            a = smoothstep(.16,.0,abs(l-.74))*.6+smoothstep(.2,.0,length(q-vec2(-.32,.34)))*.8;
          #elif KIND == 4
            a = exp(-l*l*3.2)-.04;
          #else
            a = exp(-l*l*14.)+max(0.,1.-abs(q.x*q.y)*70.)*exp(-l*l*3.5)*.4-.02;
          #endif
          a *= vA; if(a < .01) discard;
          #if KIND < 2
            gl_FragColor = vec4(atmos(col,vW),a);
          #else
            gl_FragColor = vec4(col*a*(KIND == 2 ? 1.5 : .75)*exp(-length(vW-cameraPosition)*uFogA.x*.8),1.);
          #endif
        }`,
    });
    this.full = n; this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 28; scene.add(this.points); this.setAmount(amount);
  }
  setAmount(k) { this.points.geometry.setDrawRange(0, Math.min(this.full, Math.round(this.full / 1.7 * k))); }
  update(cam, fwd, h) { const u = this.mat.uniforms; u.uCam.value.copy(cam); u.uFwd.value.copy(fwd); u.uH.value = h; }
}

// ---------------------------------------------------------------- glowing ribbon that follows the ball
class Ribbon {
  constructor(scene, n = 34, width = 0.26) {
    this.n = n; this.width = width; this.pts = []; this.pos = new Float32Array(n * 6); this.uv = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { this.uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); this.pts.push(new THREE.Vector3()); }
    const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uA: { value: new THREE.Color(0xe9c8ff) }, uB: { value: new THREE.Color(0x7a22ff) }, uAmt: { value: 1 }, uRainbow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uA, uB; uniform float uTime, uAmt, uRainbow; void main(){ float e = max(0.,1.-abs(vUv.y*2.-1.)); float k = pow(max(0.,1.-vUv.x),1.5); float core = pow(e,4.); vec3 b = uB; if(uRainbow > .5) b = clamp(abs(mod(vUv.x*5.-uTime*1.5+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); vec3 c = mix(b*1.5,uA*1.5,core*k); float w = .75+.25*sin(vUv.x*26.-uTime*16.); gl_FragColor = vec4(c*k*(pow(e,1.6)*.6*w+core)*uAmt,1.); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 29; scene.add(this.mesh); this.acc = 0; this.alive = false;
  }
  reset(p) { for (const q of this.pts) q.copy(p); (this.was ||= new THREE.Vector3()).copy(p); this.alive = true; }
  update(p, cam, dt, stretch = 1) {
    if (!this.alive) this.reset(p);
    // Spread new points evenly between the last picture and this one, so slow devices get a smooth trail too.
    this.acc += dt; const step = 1 / 70, n = Math.floor(this.acc / step); this.acc -= n * step;
    for (let j = 1; j <= n; j++) { const l = this.pts.pop(); l.lerpVectors(this.was, p, j / n); this.pts.unshift(l); }
    if (n) this.was.copy(p); this.pts[0].copy(p);
    const d = this._d || (this._d = new THREE.Vector3()), v = this._v || (this._v = new THREE.Vector3()), s = this._s || (this._s = new THREE.Vector3());
    for (let i = 0; i < this.n; i++) {
      const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(this.n - 1, i + 1)], q = this.pts[i];
      d.subVectors(a, b); v.subVectors(cam, q); const w = this.width * stretch * (1 - i / this.n * 0.65), f = this._f || (this._f = new THREE.Vector3(1, 0, 0));
      if (d.lengthSq() > 1e-6) { s.crossVectors(d, v); if (s.lengthSq() > 1e-8) { s.normalize(); if (i && s.dot(f) < 0) s.negate(); f.copy(s); } else s.copy(f); } else s.copy(f); s.multiplyScalar(w);
      const k = i * 6; this.pos[k] = q.x + s.x; this.pos[k + 1] = q.y + s.y; this.pos[k + 2] = q.z + s.z; this.pos[k + 3] = q.x - s.x; this.pos[k + 4] = q.y - s.y; this.pos[k + 5] = q.z - s.z;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}
return { SHAPE, Particles, Ambient, Ribbon };
})();

// ---------------------------------------------------------------- core/sculpt.js
PARTS_['core/sculpt.js'] = (() => {
// Sculpt soft, seamless shapes: blobs are blended together as a distance field, then turned into a mesh.
// Used for every animal, the captain, the goalkeepers, clouds, tree tops and corals.
const { THREE, clamp, smooth, rgb } = PARTS_['core/util.js'];

const smin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

class Sculpt {
  constructor() { this.prims = []; this.extras = []; this.paint = null; this.part = {}; }

  /** Animation settings for the pieces added next: { type, pivot, phase, head }. */
  as(part) { this.part = part || {}; return this; }

  /** Rounded blob. rot turns it around x, y and z. */
  ell(p, r, color, o = {}) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    let m = null;
    if (o.rot) { m = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot))).transpose().elements; }
    const big = Math.max(rx, ry, rz);
    const dist = (x, y, z) => {
      let a = x - p[0], b = y - p[1], c = z - p[2];
      if (m) { const q = m[0] * a + m[3] * b + m[6] * c, s = m[1] * a + m[4] * b + m[7] * c, t = m[2] * a + m[5] * b + m[8] * c; a = q; b = s; c = t; }
      const k0 = Math.hypot(a / rx, b / ry, c / rz);
      if (k0 < 1e-5) return -Math.min(rx, ry, rz);
      const k1 = Math.hypot(a / (rx * rx), b / (ry * ry), c / (rz * rz));
      return k0 * (k0 - 1) / k1;
    };
    return this.push(dist, color, o, [p[0] - big, p[1] - big, p[2] - big, p[0] + big, p[1] + big, p[2] + big], () => 1);
  }

  /** Tapered limb from a to b. */
  cap(a, b, ra, rb, color, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6;
    const along = (x, y, z) => clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L2);
    const dist = (x, y, z) => {
      const t = along(x, y, z);
      return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - (ra + (rb - ra) * t);
    };
    const r = Math.max(ra, rb);
    return this.push(dist, color, o, [0, 1, 2].map((i) => Math.min(a[i], b[i]) - r).concat([0, 1, 2].map((i) => Math.max(a[i], b[i]) + r)), along);
  }

  push(dist, color, o, box, along) {
    this.prims.push({ dist, color: typeof color === 'number' ? rgb(color) : color, k: o.k ?? 0.08, box, along, cut: !!o.cut, glow: o.glow || 0, part: { ...this.part, ...(o.part || {}) }, edge: o.edge });
    return this;
  }

  /** Crisp extra pieces such as eyes, horns and spikes. */
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), new THREE.Vector3(...(o.scale ? (Array.isArray(o.scale) ? o.scale : [o.scale, o.scale, o.scale]) : [1, 1, 1])));
    g.applyMatrix4(m);
    this.extras.push({ g, color: typeof color === 'number' ? rgb(color) : color, color2: o.color2 !== undefined ? rgb(o.color2) : null, glow: o.glow || 0, gloss: o.gloss || 0, part: { ...this.part, ...(o.part || {}) } });
    return this;
  }

  field(x, y, z) {
    let d = 1e3;
    for (const p of this.prims) d = p.cut ? -smin(-d, p.dist(x, y, z), p.k) : smin(d, p.dist(x, y, z), p.k);
    return d;
  }

  build(cell = 0.05) {
    const P = this.prims; this.cell = cell;
    const pos = [], nor = [], col = [], glo = [], piv = [], ani = [], idx = [];
    if (P.length) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const p of P) if (!p.cut) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.box[i] - p.k); hi[i] = Math.max(hi[i], p.box[i + 3] + p.k); }
      const pad = cell * 1.5;
      for (let i = 0; i < 3; i++) { lo[i] -= pad; hi[i] += pad; }
      const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
      const F = new Float32Array(nx * ny * nz).fill(1e3);
      for (const p of P) {
        const m = p.k + cell * 1.8, r = [];
        for (let i = 0; i < 3; i++) { const n = [nx, ny, nz][i]; r.push(clamp(Math.floor((p.box[i] - m - lo[i]) / cell), 0, n - 1), clamp(Math.ceil((p.box[i + 3] + m - lo[i]) / cell), 0, n - 1)); }
        for (let k = r[4]; k <= r[5]; k++) for (let j = r[2]; j <= r[3]; j++) for (let i = r[0]; i <= r[1]; i++) {
          const q = i + nx * (j + ny * k), d = p.dist(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
          F[q] = p.cut ? -smin(-F[q], d, p.k) : smin(F[q], d, p.k);
        }
      }
      // Surface nets: one vertex in every cell that the surface passes through.
      const V = new Int32Array(nx * ny * nz).fill(-1);
      const sx = 1, sy = nx, sz = nx * ny, C = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
      const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
      for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const q = i + nx * (j + ny * k);
        let mask = 0;
        for (let c = 0; c < 8; c++) if (F[q + C[c]] < 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (const [a, b] of E) {
          const ia = (mask >> a) & 1, ib = (mask >> b) & 1;
          if (ia === ib) continue;
          const fa = F[q + C[a]], fb = F[q + C[b]], t = fa / (fa - fb);
          const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1, bx = b & 1, by = (b >> 1) & 1, bz = (b >> 2) & 1;
          x += ax + (bx - ax) * t; y += ay + (by - ay) * t; z += az + (bz - az) * t; n++;
        }
        let wx = lo[0] + (i + x / n) * cell, wy = lo[1] + (j + y / n) * cell, wz = lo[2] + (k + z / n) * cell;
        // Slide the vertex on to the true surface and read the exact direction there.
        const e = cell * 0.35;
        let gx, gy, gz;
        for (let it = 0; it < 2; it++) {
          gx = this.field(wx + e, wy, wz) - this.field(wx - e, wy, wz);
          gy = this.field(wx, wy + e, wz) - this.field(wx, wy - e, wz);
          gz = this.field(wx, wy, wz + e) - this.field(wx, wy, wz - e);
          const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
          if (it) break;
          const d = clamp(this.field(wx, wy, wz), -cell * 0.6, cell * 0.6);
          wx -= gx * d; wy -= gy * d; wz -= gz * d;
        }
        V[q] = pos.length / 3;
        pos.push(wx, wy, wz); nor.push(gx, gy, gz);
        this.shade(wx, wy, wz, gx, gy, gz, col, glo, piv, ani);
      }
      const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
      for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const q = i + nx * (j + ny * k), s = F[q] < 0;
        if (s !== F[q + sx] < 0) quad(V[q - sy - sz], V[q - sz], V[q - sy], V[q], !s);
        if (s !== F[q + sy] < 0) quad(V[q - sx - sz], V[q - sx], V[q - sz], V[q], !s);
        if (s !== F[q + sz] < 0) quad(V[q - sx - sy], V[q - sy], V[q - sx], V[q], !s);
      }
    }
    for (const x of this.extras) {
      const base = pos.length / 3, p = x.g.attributes.position, n = x.g.attributes.normal;
      x.g.computeBoundingBox(); const y0 = x.g.boundingBox.min.y, y1 = x.g.boundingBox.max.y;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
        const t = x.color2 ? (p.getY(i) - y0) / (y1 - y0 || 1) : 0;
        for (let c = 0; c < 3; c++) col.push(x.color2 ? x.color[c] + (x.color2[c] - x.color[c]) * t : x.color[c]);
        glo.push(x.glow, x.gloss);
        const a = x.part; piv.push(...(a.pivot || [0, 0, 0])); ani.push(a.type || 0, a.type ? (a.w ?? 1) : 0, a.phase || 0, a.head || 0);
        idx.push(base + i);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glo.filter((_, i) => i % 2 === 0), 1));
    g.setAttribute('aGloss', new THREE.Float32BufferAttribute(glo.filter((_, i) => i % 2 === 1), 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(piv, 3));
    g.setAttribute('aAnim', new THREE.Float32BufferAttribute(ani, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  /** Colour, glow and movement weights for one point, taken from the nearest pieces. */
  shade(x, y, z, nx, ny, nz, col, glo, piv, ani) {
    let best = 1e9; const D = [];
    for (const p of this.prims) { const d = p.cut ? 1e9 : p.dist(x, y, z); D.push(d); if (d < best) best = d; }
    let W = 0, r = 0, g = 0, b = 0, gl = 0, hw = 0, aw = 0, top = -1, topW = 0;
    for (let i = 0; i < D.length; i++) {
      const p = this.prims[i]; if (p.cut) continue;
      const e = Math.max(p.edge ?? 0.035, this.cell * 1.15);
      const w = Math.pow(Math.max(0, 1 - (D[i] - best) / e), 2);
      if (w > 0) { W += w; r += p.color[0] * w; g += p.color[1] * w; b += p.color[2] * w; gl += p.glow * w; }
      const soft = Math.pow(Math.max(0, 1 - (D[i] - best) / 0.09), 2);     // wider blend for movement
      if (soft > 0) {
        aw += soft; hw += soft * (p.part.head || 0);
        const s = p.part.type ? soft : 0;
        if (s > topW) { topW = s; top = i; }
      }
    }
    let c = [r / W, g / W, b / W], glow = gl / W;
    if (this.paint) { const q = this.paint(x, y, z, nx, ny, nz, c, glow); if (q) { c = q.c || c; if (q.glow !== undefined) glow = q.glow; } }
    col.push(c[0], c[1], c[2]); glo.push(glow, 0);
    if (top >= 0) {
      const p = this.prims[top], a = p.part, v = a.pivot || [0, 0, 0];
      // Legs swing more the further they are below the hip; tails the further they are from the body.
      const along = a.type === 1 ? smooth(0.01, Math.max(0.05, v[1] * 0.6), v[1] - y) : a.type === 3 ? smooth(0, 0.2, Math.hypot(x - v[0], y - v[1], z - v[2])) : 1;
      piv.push(...(a.pivot || [0, 0, 0])); ani.push(a.type, topW / aw * along, a.phase || 0, hw / aw);
    } else { piv.push(0, 0, 0); ani.push(0, 0, 0, hw / aw); }
  }
}

// ---------------------------------------------------------------- simple pieces with colour, glow and sway
/** Collects primitive shapes into one mesh. Colours fade from bottom to top when two are given. */
class Kit {
  constructor() { this.parts = []; }
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    const s = o.scale === undefined ? [1, 1, 1] : Array.isArray(o.scale) ? o.scale : [o.scale, o.scale, o.scale];
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), new THREE.Vector3(...s)));
    this.parts.push({ g, a: typeof color === 'number' ? rgb(color) : color, b: o.top !== undefined ? (typeof o.top === 'number' ? rgb(o.top) : o.top) : null, glow: o.glow || 0, glowTop: o.glowTop, sway: o.sway || 0, fn: o.paint });
    return this;
  }
  /** Bring in a sculpted mesh. */
  sculpt(s, cell, o = {}) {
    const g = s.build(cell).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), new THREE.Vector3().setScalar(o.scale || 1)));
    this.parts.push({ g, keep: true, sway: o.sway || 0, glow: o.glow });
    return this;
  }
  build(height) {
    let n = 0; for (const p of this.parts) n += p.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glo = new Float32Array(n), swa = new Float32Array(n);
    let o = 0;
    for (const p of this.parts) {
      const P = p.g.attributes.position, N = p.g.attributes.normal, K = p.keep && p.g.attributes.color, GL = p.keep && p.g.attributes.aGlow;
      p.g.computeBoundingBox(); const y0 = p.g.boundingBox.min.y, y1 = p.g.boundingBox.max.y;
      for (let i = 0; i < P.count; i++, o++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = (y - y0) / (y1 - y0 || 1);
        pos.set([x, y, z], o * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], o * 3);
        let c = K ? [K.getX(i), K.getY(i), K.getZ(i)] : p.b ? p.a.map((v, k) => v + (p.b[k] - v) * t) : p.a;
        if (p.fn) c = p.fn(x, y, z, c) || c;
        col.set(c, o * 3);
        glo[o] = GL ? (p.glow !== undefined ? p.glow : GL.getX(i)) : p.glowTop !== undefined ? p.glow + (p.glowTop - p.glow) * t : p.glow;
        swa[o] = p.sway * (height ? Math.pow(Math.max(0, y / height), 1.6) : 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(glo, 1)); g.setAttribute('aSway', new THREE.BufferAttribute(swa, 1));
    g.computeBoundingSphere();
    return g;
  }
}
return { Sculpt, Kit };
})();

// ---------------------------------------------------------------- actors/species.js
PARTS_['actors/species.js'] = (() => {
// The thirty animals the captain can rescue: how each is shaped, how it moves, and one true fact for its card.
const { THREE, rgb, mix3, noise2, smooth } = PARTS_['core/util.js'];
const { Sculpt } = PARTS_['core/sculpt.js'];

const TEAM = 0x8d3dff;        // team purple, worn by every rescued animal
const INK = 0x1b1226, WHITE = 0xffffff;
const S = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);

/** Find the point where the surface is met when looking from far along dir towards c. */
function hit(s, c, dir) {
  const l = Math.hypot(...dir), d = dir.map((v) => v / l);
  let t = 1.6;
  for (let i = 0; i < 60; i++) { const f = s.field(c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t); if (f < 0.0015) break; t -= f * 0.8; if (t < 0) break; }
  const p = d.map((v, i) => c[i] + v * t), e = 0.01;
  const n = [s.field(p[0] + e, p[1], p[2]) - s.field(p[0] - e, p[1], p[2]), s.field(p[0], p[1] + e, p[2]) - s.field(p[0], p[1] - e, p[2]), s.field(p[0], p[1], p[2] + e) - s.field(p[0], p[1], p[2] - e)];
  const m = Math.hypot(...n) || 1;
  return { p, n: n.map((v) => v / m) };
}

/** Big shiny eyes with a highlight, set into the head wherever the surface is. */
function eyes(s, c, r, o = {}) {
  const spread = o.spread ?? 0.62, up = o.up ?? 0.12, det = s.lo ? 1 : 3;
  for (const sx of [1, -1]) {
    const h = hit(s, c, [sx * spread, up, 1]);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...h.n));
    const e = new THREE.Euler().setFromQuaternion(q), rot = [e.x, e.y, e.z];
    const at = h.p.map((v, i) => v - h.n[i] * r * 0.12);
    const part = { head: 1, type: 7, pivot: at };
    if (o.ring) s.add(S(r * 1.32, det), o.ring, { at: at.map((v, i) => v - h.n[i] * r * 0.16), rot, scale: [0.95, 1.08, 0.4], part: { head: 1 } });
    if (o.white) s.add(S(r * 1.2, det), WHITE, { at: at.map((v, i) => v - h.n[i] * r * 0.06), rot, scale: [0.95, 1.08, 0.5], part, gloss: 0.6 });
    s.add(S(r, det), o.color ?? INK, { at, rot, scale: [0.9, 1.08, 0.55], part, gloss: 1 });
    if (!s.lo || o.big) {
      const up2 = [h.p[0] + sx * -0.24 * r + h.n[0] * r * 0.36, h.p[1] + r * 0.42 + h.n[1] * r * 0.3, h.p[2] + h.n[2] * r * 0.36];
      s.add(S(r * 0.3, 1), WHITE, { at: up2, part, glow: 0.7 });
      s.add(S(r * 0.15, 1), WHITE, { at: [h.p[0] + sx * 0.26 * r + h.n[0] * r * 0.38, h.p[1] - r * 0.34 + h.n[1] * r * 0.3, h.p[2] + h.n[2] * r * 0.4], part, glow: 0.5 });
    }
  }
}
function nose(s, c, dir, r, color = 0x2a1a24) {
  const h = hit(s, c, dir);
  s.add(S(r, s.lo ? 1 : 2), color, { at: h.p, scale: [1.25, 0.85, 0.8], part: { head: 1 }, gloss: 1 });
}
/** Soft pink cheeks painted on to the fur. */
function blush(s, points, r, col = 0xff8fb0, amt = 0.55) {
  const prev = s.paint, k = rgb(col);
  s.paint = (x, y, z, a, b, c, base, g) => {
    const q = prev ? prev(x, y, z, a, b, c, base, g) : null; let col2 = (q && q.c) || base;
    for (const p of points) { const d = Math.hypot(Math.abs(x) - p[0], y - p[1], z - p[2]); if (d < r) col2 = mix3(col2, k, amt * (1 - smooth(r * 0.35, r, d))); }
    return { c: col2, glow: q ? q.glow : undefined };
  };
}
const paint = (s, fn) => { const prev = s.paint; s.paint = (x, y, z, a, b, c, base, g) => { const q = prev ? prev(x, y, z, a, b, c, base, g) : null; const c0 = (q && q.c) || base; const r = fn(x, y, z, c0, b); return { c: r || c0, glow: q ? q.glow : undefined }; }; };

/** Purple team scarf around a neck. */
function scarf(s, at, r, tilt = 0.5, head = 0.5) {
  s.add(new THREE.TorusGeometry(r, r * 0.24, s.lo ? 5 : 8, s.lo ? 12 : 22), TEAM, { at, rot: [Math.PI / 2 - tilt, 0, 0], part: { head }, glow: 0.12 });
  if (!s.lo) s.add(new THREE.ConeGeometry(r * 0.62, r * 1.15, 4), 0xa566ff, { at: [at[0], at[1] - r * 0.62, at[2] + r * 0.82], rot: [Math.PI - 0.5, 0.78, 0], scale: [1, 1, 0.35], part: { head }, glow: 0.12 });
}

/** Four-legged animals. Everything is measured in body units; the front faces +z. */
function quad(s, o) {
  const L = o.len ?? 0.3, H = o.leg ?? 0.26, R = o.r ?? 0.23, by = H + R * 0.78, C = o.col, B = o.belly ?? C;
  const hr = o.head ?? 0.27, hz = L + (o.nf ?? 0.17), hy = by + (o.nh ?? 0.3), c = [0, hy, hz];
  const pv = [0, by + 0.05, L * 0.55];
  s.headPivot = pv; s.headAt = c;
  s.as({});
  s.ell([0, by, -L * 0.6], [R * (o.hip ?? 1), R * (o.hip ?? 1), R * 1.12], C, { k: 0.12 });
  s.ell([0, by + 0.01, L * 0.45], [R * 0.95, R * 0.97, R * 1.08], C, { k: 0.16 });
  if (B !== C) s.ell([0, by - R * 0.34, L * 0.1], [R * 0.74, R * 0.72, L * 1.02 + 0.02], B, { k: 0.05, edge: 0.03 });
  // legs
  const lr = o.lr ?? 0.078, lx = R * (o.lx ?? 0.6), foot = o.foot ?? C, ph = o.phase || [0, 0.55, 3.14, 3.7];
  const spots = [[lx, L * 0.62], [-lx, L * 0.62], [lx, -L * 0.82], [-lx, -L * 0.82]];
  spots.forEach(([x, z], i) => {
    const part = { type: 1, pivot: [x, by - 0.02, z], phase: ph[i] };
    s.as(part);
    s.cap([x, by - R * 0.3, z], [x, lr * 0.95, z], lr * (i > 1 ? 1.28 : 1.12), lr * 0.92, C, { k: 0.07 });
    if (foot !== C) s.cap([x, H * 0.42, z], [x, lr * 0.95, z], lr * 1.02, lr * 1.0, foot, { k: 0.02, edge: 0.02 });
    s.ell([x, lr * 0.72, z + lr * 0.42], [lr * 1.12, lr * 0.74, lr * 1.42], foot, { k: 0.04 });
    if (o.haunch && i > 1) s.ell([x * 1.1, by - R * 0.25, z + 0.02], [R * 0.42, R * 0.7, R * 0.72], C, { k: 0.08 });
  });
  // neck and head
  s.as({ head: 0.5 }); s.cap([0, by + R * 0.25, L * 0.62], [0, hy - hr * 0.35, hz - hr * 0.22], o.nr ?? R * 0.66, o.nr2 ?? hr * 0.62, C, { k: 0.1 });
  if (o.bib) s.cap([0, by - R * 0.05, L + R * 0.35], [0, hy - hr * 0.6, hz + hr * 0.18], R * 0.42, hr * 0.42, o.bib, { k: 0.05, edge: 0.03 });
  s.as({ head: 1 });
  const HC = o.hcol ?? C;
  s.ell(c, [hr * (o.hw ?? 1.08), hr * (o.hh ?? 0.96), hr * (o.hd ?? 0.98)], HC, { k: 0.08 });
  const M = o.muzzle ?? B, mw = o.mw ?? 0.52, mh = o.mh ?? 0.4, ml = o.ml ?? 0.5, my = o.my ?? -0.3;
  if (o.cheek) for (const x of [1, -1]) s.ell([x * hr * 0.56, hy - hr * 0.3, hz + hr * 0.42], hr * 0.5, o.cheek, { k: 0.05, edge: 0.03 });
  s.ell([0, hy + hr * my, hz + hr * 0.74], [hr * mw, hr * mh, hr * ml], M, { k: 0.06, edge: 0.03 });
  ears(s, o, c, hr, HC);
  tail(s, o, by, L, R, C);
  eyes(s, c, o.eye ?? hr * 0.235, { spread: o.es ?? 0.6, up: o.eu ?? 0.1, ring: o.ring, color: o.eyeCol, white: o.white });
  if (o.nose !== null) nose(s, [0, hy + hr * my, hz + hr * 0.3], [0, 0.32, 1], hr * (o.nr3 ?? 0.13), o.nose ?? 0x2a1a24);
  if (o.blush !== null) blush(s, [[hr * 0.72, hy - hr * 0.22, hz + hr * 0.62]], hr * 0.36, 0xff86ad, o.blush ?? 0.5);
  if (o.scarf !== false) scarf(s, [0, (by + R * 0.3 + hy - hr * 0.55) / 2 + (o.sy ?? 0), (L * 0.75 + hz - hr * 0.15) / 2 + (o.sz ?? 0)], (o.sr ?? R * 0.9), o.st ?? 0.55);
  return { by, L, R, H, hr, hy, hz, c };
}
function ears(s, o, c, hr, col) {
  const [, hy, hz] = c, inner = o.inner ?? 0xffb3c6, t = o.ears;
  for (const x of [1, -1]) {
    s.as({ head: 1, type: 4, pivot: [x * hr * 0.5, hy + hr * 0.7, hz], phase: x });
    if (t === 'long') {
      s.cap([x * hr * 0.36, hy + hr * 0.7, hz - hr * 0.1], [x * hr * 0.62, hy + hr * 2.35, hz - hr * 0.38], hr * 0.2, hr * 0.17, col, { k: 0.05 });
      s.cap([x * hr * 0.4, hy + hr * 1.05, hz + hr * 0.02], [x * hr * 0.6, hy + hr * 2.15, hz - hr * 0.24], hr * 0.1, hr * 0.09, inner, { k: 0.01, edge: 0.02 });
    } else if (t === 'point') {
      const tip = o.tip ?? col, e = o.eh ?? 1;
      s.cap([x * hr * 0.58, hy + hr * 0.55, hz - hr * 0.06], [x * hr * 0.82, hy + hr * (0.75 + 0.6 * e), hz - hr * 0.12], hr * 0.34, hr * 0.06, col, { k: 0.05 });
      if (tip !== col) s.cap([x * hr * 0.76, hy + hr * (0.75 + 0.3 * e), hz - hr * 0.1], [x * hr * 0.83, hy + hr * (0.75 + 0.62 * e), hz - hr * 0.12], hr * 0.17, hr * 0.06, tip, { k: 0.01, edge: 0.03 });
      s.cap([x * hr * 0.6, hy + hr * 0.7, hz + hr * 0.13], [x * hr * 0.79, hy + hr * (0.75 + 0.36 * e), hz + hr * 0.0], hr * 0.2, hr * 0.04, inner, { k: 0.01, edge: 0.02 });
    } else if (t === 'round') {
      const e = o.er ?? 0.36;
      s.ell([x * hr * 0.78, hy + hr * 0.72, hz - hr * 0.1], [hr * e, hr * e, hr * 0.2], col, { k: 0.05, rot: [0, x * 0.3, 0] });
      s.ell([x * hr * 0.76, hy + hr * 0.7, hz + hr * 0.06], [hr * e * 0.62, hr * e * 0.62, hr * 0.12], inner, { k: 0.01, edge: 0.02 });
    } else if (t === 'flop') {
      s.ell([x * hr * 1.06, hy + hr * 0.12, hz - hr * 0.08], [hr * 0.2, hr * 0.55, hr * 0.32], o.earCol ?? col, { k: 0.05, rot: [0, 0, x * 0.35] });
    } else if (t === 'leaf') {
      s.ell([x * hr * 1.12, hy + hr * 0.62, hz - hr * 0.12], [hr * 0.52, hr * 0.24, hr * 0.14], col, { k: 0.05, rot: [0, 0, x * 0.42] });
      s.ell([x * hr * 1.13, hy + hr * 0.6, hz - hr * 0.02], [hr * 0.38, hr * 0.14, hr * 0.09], inner, { k: 0.01, edge: 0.02, rot: [0, 0, x * 0.42] });
    } else if (t === 'big') {
      s.ell([x * hr * 1.42, hy + hr * 0.1, hz - hr * 0.3], [hr * 0.72, hr * 0.82, hr * 0.12], col, { k: 0.06, rot: [0, x * -0.5, x * 0.15] });
      s.ell([x * hr * 1.42, hy + hr * 0.06, hz - hr * 0.2], [hr * 0.52, hr * 0.6, hr * 0.08], inner, { k: 0.01, edge: 0.02, rot: [0, x * -0.5, x * 0.15] });
    } else if (t === 'small') {
      s.ell([x * hr * 0.72, hy + hr * 0.78, hz - hr * 0.12], [hr * 0.22, hr * 0.3, hr * 0.14], col, { k: 0.04, rot: [0, 0, x * -0.4] });
    }
  }
}
function tail(s, o, by, L, R, col) {
  const z = -L * 0.6 - R * 1.02, pv = [0, by + 0.05, z + 0.03], t = o.tail;
  s.as({ type: 3, pivot: pv, phase: 0 });
  if (t === 'puff') s.ell([0, by + R * 0.2, z - 0.03], R * 0.42, o.tip ?? 0xffffff, { k: 0.03 });
  else if (t === 'bushy') {
    const e = o.tl ?? 1;
    s.cap([0, by + 0.03, z + 0.04], [0, by + 0.1 * e, z - 0.24 * e], 0.07, 0.15 * e, o.tcol ?? col, { k: 0.08 });
    s.cap([0, by + 0.1 * e, z - 0.24 * e], [0, by + 0.2 * e, z - 0.44 * e], 0.145 * e, 0.09 * e, o.tcol ?? col, { k: 0.05 });
    if (o.tip) s.cap([0, by + 0.17 * e, z - 0.4 * e], [0, by + 0.23 * e, z - 0.52 * e], 0.108 * e, 0.045 * e, o.tip, { k: 0.02, edge: 0.03 });
  } else if (t === 'thin') {
    const w = o.tw ?? 0.045;
    s.cap([0, by + 0.05, z + 0.05], [0, by + 0.1, z - 0.18], w * 1.15, w, col, { k: 0.05 });
    s.cap([0, by + 0.1, z - 0.18], [0, by + 0.34, z - 0.3], w, w * 0.95, col, { k: 0.04 });
    s.cap([0, by + 0.34, z - 0.3], [0, by + 0.46, z - 0.22], w * 0.98, w * 0.9, o.tip ?? col, { k: 0.02, edge: 0.03 });
  } else if (t === 'hair') {
    s.cap([0, by + 0.1, z + 0.05], [0, by + 0.05, z - 0.15], 0.06, 0.085, o.mane, { k: 0.04 });
    s.cap([0, by + 0.05, z - 0.15], [0, by - 0.28, z - 0.2], 0.09, 0.04, o.mane, { k: 0.04 });
  } else if (t === 'short') s.ell([0, by + 0.08, z - 0.02], [0.05, 0.075, 0.08], o.tip ?? col, { k: 0.04 });
  else if (t === 'curl') s.add(new THREE.TorusGeometry(0.05, 0.018, 6, 12, 5), o.tip ?? col, { at: [0, by + 0.1, z - 0.02], rot: [0, 1.2, 0] });
  s.as({});
}
function antlers(s, c, hr, col = 0xe8c9a0, size = 1) {
  s.as({ head: 1 });
  const bar = (a, b, r) => { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q); s.add(new THREE.CylinderGeometry(r * 0.6, r, d.length(), 5), col, { at: A.add(Bv).multiplyScalar(0.5).toArray(), rot: [e.x, e.y, e.z], part: { head: 1 } }); };
  for (const x of [1, -1]) {
    const b = [x * hr * 0.35, c[1] + hr * 0.8, c[2] - hr * 0.1], m = [x * hr * 1.0, c[1] + hr * (0.8 + 0.8 * size), c[2] - hr * 0.35], t = [x * hr * 1.15, c[1] + hr * (0.8 + 1.7 * size), c[2] - hr * 0.1];
    bar(b, m, hr * 0.1); bar(m, t, hr * 0.085);
    bar(m, [x * hr * 1.5, c[1] + hr * (0.8 + 1.25 * size), c[2] + hr * 0.1], hr * 0.07);
    bar(b.map((v, i) => (v + m[i]) / 2), [x * hr * 0.55, c[1] + hr * (0.8 + 0.95 * size), c[2] + hr * 0.35], hr * 0.065);
  }
}

/** Birds: a soft egg with wings that beat. */
function bird(s, o) {
  const y = 0.42, c = [0, y + 0.36, 0.1];
  s.headPivot = [0, y + 0.2, 0.02]; s.headAt = c;
  s.as({}); s.ell([0, y, 0], [0.23, 0.28, 0.24], o.col, { k: 0.1 });
  s.ell([0, y - 0.02, 0.09], [0.17, 0.22, 0.18], o.belly, { k: 0.03, edge: 0.03 });
  s.cap([0, y - 0.12, -0.16], [0, y - 0.2, -0.42], 0.1, 0.05, o.tailCol ?? o.col, { k: 0.08 });
  for (const x of [1, -1]) {
    s.as({ type: 5, pivot: [x * 0.17, y + 0.12, 0], phase: 0 });
    s.ell([x * 0.42, y + 0.09, -0.04], [0.3, 0.05, 0.15], o.wing ?? o.col, { k: 0.06, rot: [0, x * 0.25, x * -0.12] });
    s.ell([x * 0.64, y + 0.07, -0.1], [0.14, 0.035, 0.1], o.wingTip ?? o.wing ?? o.col, { k: 0.04, edge: 0.03, rot: [0, x * 0.5, 0] });
    s.as({}); s.add(S(0.055, 1), o.feet, { at: [x * 0.1, y - 0.28, 0.05], scale: [0.8, 0.6, 1.4] });
  }
  s.as({ head: 1 }); s.ell(c, [0.23, 0.21, 0.21], o.hcol ?? o.col, { k: 0.08 });
  if (o.face) for (const x of [1, -1]) s.ell([x * 0.09, c[1], c[2] + 0.12], [0.115, 0.125, 0.09], o.face, { k: 0.02, edge: 0.02 });
  o.extra?.(s, c);
  eyes(s, c, o.eye ?? 0.058, { spread: o.es ?? 0.55, up: 0.12, color: o.eyeCol, ring: o.ring });
  scarf(s, [0, y + 0.2, 0.05], 0.185, 0.15, 0.4);
}

// --------------------------------------------------------------------------------- the animals
const N = (x, y, z, f, o = 0) => noise2(x * f + o + 40, (z * 1.3 + y) * f + o * 2 + 40);

const SPECIES = {
  // ---- Lavender Meadow
  bunny: { name: 'Bunny', world: 0, size: 0.78, gait: 'hop', fact: 'A Happy Rabbit Leaps And Twists In The Air. This Little Dance Is Called A Binky!',
    make(s) { quad(s, { len: 0.17, leg: 0.12, r: 0.21, hip: 1.12, haunch: true, head: 0.26, nf: 0.13, nh: 0.24, ears: 'long', tail: 'puff', col: 0xd9c3ea, belly: 0xfff6ff, muzzle: 0xfff6ff, mw: 0.42, ml: 0.34, nose: 0xff7fa5, phase: [0, 0, 2.2, 2.2], eye: 0.066 }); } },
  fox: { name: 'Red Fox', world: 0, size: 0.92, gait: 'gallop', fact: 'A Fox Wraps Its Fluffy Tail Around Itself Like A Blanket To Stay Warm While It Sleeps.',
    make(s) { quad(s, { len: 0.27, leg: 0.24, r: 0.2, head: 0.25, ears: 'point', eh: 1.25, tip: 0x3a2230, tail: 'bushy', tl: 1.15, col: 0xff7a2a, belly: 0xfff1df, foot: 0x46283a, muzzle: 0xfff1df, cheek: 0xfff1df, bib: 0xfff1df, mw: 0.36, mh: 0.3, ml: 0.72 }); s.paint && 0; } },
  lamb: { name: 'Lamb', world: 0, size: 0.86, gait: 'gallop', fact: 'Sheep Can Remember The Faces Of 50 Other Sheep For Two Years!',
    make(s) {
      const q = quad(s, { len: 0.24, leg: 0.22, r: 0.25, head: 0.22, nf: 0.2, nh: 0.26, ears: 'flop', earCol: 0x6d5570, tail: 'puff', tip: 0xfff8f2, col: 0xfff8f2, hcol: 0x6d5570, muzzle: 0x7d6480, foot: 0x6d5570, nose: 0x3b2a40, white: true, eye: 0.05, lr: 0.065, sr: 0.24 });
      s.as({});
      const n = 26; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.4, y = 1 - 1.55 * t, r = Math.sqrt(Math.max(0, 1 - y * y)); s.ell([Math.cos(a) * r * q.R * 0.92, q.by + y * q.R * 0.86, Math.sin(a) * r * (q.L + q.R * 0.75) - 0.02], 0.1, 0xfff8f2, { k: 0.035 }); }
      s.as({ head: 1 }); for (const [x, y, z] of [[0, 0.95, 0], [0.09, 0.85, 0.04], [-0.09, 0.85, 0.04], [0, 0.8, 0.12]]) s.ell([x, q.hy + q.hr * y, q.hz - 0.04 + z], 0.085, 0xfff8f2, { k: 0.03 });
    } },
  fawn: { name: 'Fawn', world: 0, size: 1.05, gait: 'gallop', fact: 'A Baby Deer Has Around 300 White Spots. They Help It Hide In Patches Of Sunlight.',
    make(s) {
      const q = quad(s, { len: 0.27, leg: 0.42, r: 0.185, lr: 0.05, head: 0.22, nf: 0.2, nh: 0.42, nr: 0.12, nr2: 0.1, ears: 'leaf', tail: 'short', tip: 0xffffff, col: 0xc9833f, belly: 0xffeeda, muzzle: 0xffeeda, bib: 0xffeeda, foot: 0x5a3626, mw: 0.42, ml: 0.66, sr: 0.135, sy: 0.02, st: 0.4 });
      paint(s, (x, y, z, c, n) => { if (y < q.by || y > q.by + 0.3 || z > q.L * 0.9) return; const u = Math.atan2(x, y - q.by) * 3.2, v = z * 13, iu = Math.round(u), iv = Math.round(v + iu * 0.5); const d = Math.hypot(u - iu, v + iu * 0.5 - iv); if (d < 0.3) return mix3(c, [1, 1, 1], smooth(0.32, 0.22, d)); });
    } },
  pony: { name: 'Pony', world: 0, size: 1.32, gait: 'gallop', fact: 'Horses Can Sleep Standing Up. Their Legs Lock So They Do Not Fall Over.',
    make(s) {
      const m = 0xa25cff, q = quad(s, { len: 0.3, leg: 0.36, r: 0.215, lr: 0.066, head: 0.2, hd: 1.05, nf: 0.24, nh: 0.42, nr: 0.15, nr2: 0.12, ears: 'point', eh: 0.6, inner: 0xe9bfd0, tail: 'hair', mane: m, col: 0xfff0e2, muzzle: 0xffd9cf, foot: 0xc58bff, mw: 0.62, mh: 0.5, ml: 0.95, my: -0.32, nose: null, es: 0.95, eu: 0.16, sr: 0.165, sy: 0.0, st: 0.3 });
      s.as({ head: 0.7 }); for (let i = 0; i < 7; i++) { const t = i / 6; s.ell([0.02 * (i % 2 ? 1 : -1), q.by + 0.2 + (q.hy + 0.13 - q.by - 0.2) * t, q.L * 0.3 + (q.hz - 0.13 - q.L * 0.3) * t - 0.02], [0.05, 0.085, 0.09], m, { k: 0.04 }); }
      s.as({ head: 1 }); s.ell([0, q.hy + q.hr * 0.95, q.hz + 0.05], [0.055, 0.07, 0.1], m, { k: 0.03 });
    } },
  // ---- Candy Clouds
  kitten: { name: 'Kitten', world: 1, size: 0.78, gait: 'gallop', fact: 'Every Cat Has Its Own Nose Print, Just Like You Have Your Own Fingerprints.',
    make(s) {
      const q = quad(s, { len: 0.2, leg: 0.17, r: 0.185, head: 0.27, nf: 0.14, nh: 0.25, ears: 'point', eh: 0.85, tail: 'thin', tip: 0xffffff, col: 0xffb06b, belly: 0xffffff, muzzle: 0xffffff, foot: 0xffffff, mw: 0.44, mh: 0.32, ml: 0.3, nose: 0xff7d9c, eye: 0.075, eyeCol: 0x245a3c });
      paint(s, (x, y, z, c) => { if (c[2] > 0.6) return; const st = Math.sin(z * 34 + Math.abs(x) * 9); const top = smooth(q.by - 0.02, q.by + 0.12, y); if (st > 0.35 && top > 0) return mix3(c, rgb(0xee7c34), 0.8 * top); });
    } },
  puppy: { name: 'Puppy', world: 1, size: 0.86, gait: 'gallop', fact: "A Dog's Sense Of Smell Is At Least 10,000 Times Stronger Than Yours!",
    make(s) { quad(s, { len: 0.25, leg: 0.15, r: 0.2, head: 0.26, ears: 'point', eh: 1.05, tail: 'puff', tip: 0xffffff, col: 0xf2a04e, belly: 0xffffff, muzzle: 0xffffff, cheek: 0xffffff, bib: 0xffffff, foot: 0xffffff, mw: 0.42, mh: 0.36, ml: 0.66 }); } },
  piglet: { name: 'Piglet', world: 1, size: 0.8, gait: 'gallop', fact: 'Scientists Taught Pigs To Play A Simple Video Game With Their Snouts!',
    make(s) { const q = quad(s, { len: 0.22, leg: 0.13, r: 0.235, head: 0.25, nf: 0.17, nh: 0.18, ears: 'point', eh: 0.5, tail: 'curl', tip: 0xff8fb3, col: 0xffa3c0, belly: 0xffbfd2, muzzle: 0xff8fb0, foot: 0xd9658c, mw: 0.42, mh: 0.34, ml: 0.42, nose: null, sr: 0.24 }); const h = hit(s, [0, q.hy - q.hr * 0.3, q.hz + 0.1], [0, 0, 1]); for (const x of [1, -1]) s.add(S(0.022, 1), 0xc24a72, { at: [x * 0.038, h.p[1], h.p[2]], scale: [0.7, 1.2, 0.5], part: { head: 1 } }); } },
  alpaca: { name: 'Alpaca', world: 1, size: 1.1, gait: 'gallop', fact: 'Alpacas Hum To Each Other. Mothers And Babies Hum Back And Forth To Stay Close!',
    make(s) {
      const w = 0xfff1f6, q = quad(s, { len: 0.24, leg: 0.32, r: 0.23, lr: 0.075, head: 0.19, nf: 0.17, nh: 0.55, nr: 0.17, nr2: 0.15, ears: 'leaf', tail: 'puff', tip: w, col: w, muzzle: 0xffd7c9, mw: 0.52, mh: 0.42, ml: 0.62, sr: 0.185, sy: -0.02, st: 0.25 });
      s.as({}); for (let i = 0; i < 16; i++) { const a = i * 2.4, t = (i + 0.5) / 16, y = 1 - 1.6 * t, r = Math.sqrt(Math.max(0, 1 - y * y)); s.ell([Math.cos(a) * r * q.R * 0.85, q.by + y * q.R * 0.8, Math.sin(a) * r * (q.L + q.R * 0.6)], 0.11, w, { k: 0.06 }); }
      s.as({ head: 1 }); for (const [x, y, z] of [[0, 0.98, 0.0], [0.08, 0.86, 0.05], [-0.08, 0.86, 0.05], [0, 0.84, 0.11]]) s.ell([x, q.hy + q.hr * y, q.hz + z], 0.085, w, { k: 0.04 });
    } },
  hamster: { name: 'Hamster', world: 1, size: 0.66, gait: 'hop', fact: 'A Hamster Can Stretch Its Cheek Pouches All The Way Back To Its Hips To Carry Snacks!',
    make(s) { quad(s, { len: 0.12, leg: 0.08, r: 0.25, head: 0.27, nf: 0.13, nh: 0.17, ears: 'round', er: 0.28, tail: 'puff', tip: 0xffe3c0, col: 0xf5b969, belly: 0xffffff, muzzle: 0xffffff, cheek: 0xffffff, foot: 0xffb7b0, mw: 0.4, mh: 0.32, ml: 0.3, nose: 0xff8fa0, lr: 0.06, phase: [0, 0.3, 2.6, 2.9], sr: 0.25, sy: 0.01 }); } },
  // ---- Firefly Jungle
  tiger: { name: 'Tiger Cub', world: 2, size: 0.98, gait: 'gallop', fact: 'No Two Tigers Have The Same Stripes. Even Their Skin Is Striped Under The Fur!',
    make(s) {
      const q = quad(s, { len: 0.27, leg: 0.2, r: 0.215, lr: 0.092, head: 0.275, ears: 'round', er: 0.32, inner: 0xffffff, tail: 'thin', tw: 0.052, tip: 0x2a1a2a, col: 0xff9330, belly: 0xffffff, muzzle: 0xffffff, cheek: 0xffffff, mw: 0.48, mh: 0.36, ml: 0.42, nose: 0xff7d9c });
      paint(s, (x, y, z, c, n) => {
        if (c[2] > 0.5) return; const w = N(x, y, z, 7) * 2.6;
        const body = z < q.L * 0.95, k = body ? Math.sin(z * 30 + w + Math.abs(x) * 4) : Math.sin(Math.abs(x) * 42 + w) * (y > q.hy + 0.03 ? 1 : -1);
        if (k > 0.55 && y > q.H * 0.35) return mix3(c, rgb(0x2a1526), smooth(0.5, 0.7, k));
      });
    } },
  redpanda: { name: 'Red Panda', world: 2, size: 0.9, gait: 'gallop', fact: 'A Surprised Red Panda Stands Up On Its Back Legs To Look As Big As It Can.',
    make(s) {
      const q = quad(s, { len: 0.25, leg: 0.17, r: 0.2, head: 0.26, ears: 'point', eh: 0.75, inner: 0xffffff, tail: 'bushy', tl: 1.25, tcol: 0xc9502a, col: 0xd15a2e, belly: 0x3a1f26, foot: 0x3a1f26, muzzle: 0xffffff, cheek: 0xffe6d0, mw: 0.4, mh: 0.32, ml: 0.4 });
      paint(s, (x, y, z, c) => { if (z < -q.L - 0.12 && Math.sin(z * 42) > 0.1) return mix3(c, rgb(0xffd9a8), 0.85); });
    } },
  elephant: { name: 'Baby Elephant', world: 2, size: 1.28, gait: 'trot', fact: 'Baby Elephants Suck Their Trunks For Comfort, Just Like Babies Suck Their Thumbs.',
    make(s) {
      const q = quad(s, { len: 0.22, leg: 0.2, r: 0.265, lr: 0.108, head: 0.25, nf: 0.22, nh: 0.2, ears: 'big', inner: 0xffb3d1, tail: 'short', col: 0x9d9ad0, belly: 0xb6b3e0, muzzle: 0x9d9ad0, mw: 0.4, mh: 0.36, ml: 0.3, nose: null, es: 0.72, eu: 0.2, phase: [0, 3.14, 3.14, 0], sr: 0.27, sz: -0.05 });
      s.as({ head: 1 }); const t = [[0, q.hy - 0.06, q.hz + 0.2], [0, q.hy - 0.2, q.hz + 0.32], [0, q.hy - 0.3, q.hz + 0.42], [0, q.hy - 0.24, q.hz + 0.55]];
      for (let i = 0; i < 3; i++) s.cap(t[i], t[i + 1], 0.088 - i * 0.017, 0.072 - i * 0.014, 0x9d9ad0, { k: 0.05 });
    } },
  monkey: { name: 'Capuchin Monkey', world: 2, size: 0.86, gait: 'gallop', fact: 'Capuchin Monkeys Use Stones As Hammers To Crack Open Nuts.',
    make(s) {
      const q = quad(s, { len: 0.2, leg: 0.24, r: 0.165, lr: 0.058, head: 0.25, nf: 0.13, nh: 0.3, ears: 'round', er: 0.32, inner: 0xffc9a8, tail: 'thin', tw: 0.04, col: 0x7b4a36, belly: 0xf3cfa8, muzzle: 0xffdcb8, mw: 0.5, mh: 0.4, ml: 0.34, nose: 0x5a3328, hw: 1.0 });
      s.as({ head: 1 }); for (const x of [1, -1]) s.ell([x * 0.085, q.hy + 0.02, q.hz + 0.15], [0.115, 0.13, 0.11], 0xffdcb8, { k: 0.03, edge: 0.025 });
      s.extras.length = 0; eyes(s, q.c, 0.06, { spread: 0.44, up: 0.12 }); nose(s, [0, q.hy - 0.07, q.hz + 0.1], [0, 0.3, 1], 0.026, 0x5a3328); scarf(s, [0, q.by + 0.13, q.L * 0.72], 0.17, 0.5);
    } },
  toucan: { name: 'Toucan', world: 2, size: 0.86, gait: 'fly', fact: "A Toucan's Giant Beak Looks Heavy, But It Is Light And Full Of Tiny Air Pockets.",
    make(s) { bird(s, { col: 0x2b2140, belly: 0xffffff, wing: 0x3b2c5c, wingTip: 0x7a4dff, tailCol: 0x2b2140, hcol: 0x2b2140, face: 0xffffff, feet: 0x6fa8ff, ring: 0x45c8ff, eye: 0.05,
      extra(k, c) { k.as({ head: 1 }); k.cap([0, c[1] - 0.02, c[2] + 0.17], [0, c[1] + 0.02, c[2] + 0.42], 0.1, 0.085, 0xff9a1f, { k: 0.02, edge: 0.02 }); k.cap([0, c[1] + 0.02, c[2] + 0.42], [0, c[1] - 0.05, c[2] + 0.56], 0.085, 0.03, 0x3a1830, { k: 0.02, edge: 0.03 }); } }); } },
  // ---- Coral Reef
  turtle: { name: 'Sea Turtle', world: 3, size: 1.05, gait: 'paddle', fact: 'Many Sea Turtles Swim Back To The Very Beach Where They Hatched To Lay Their Own Eggs.',
    make(s) {
      const g = 0x7fdc9a, y = 0.36, c = [0, y + 0.08, 0.5]; s.headPivot = [0, y, 0.3]; s.headAt = c;
      s.as({}); s.ell([0, y, 0], [0.34, 0.15, 0.4], 0xf6e7a8, { k: 0.05 }); s.ell([0, y + 0.06, -0.01], [0.38, 0.22, 0.43], 0x7a4fd0, { k: 0.02, edge: 0.02 });
      paint(s, (x, yy, z, cc) => { if (yy < y + 0.05 || cc[1] > 0.4) return; const u = x * 7, v = z * 7; const a = Math.sin(u * 1.7) * Math.sin(v * 1.5 + Math.cos(u) * 0.8); return mix3(rgb(0xb18cff), rgb(0x5a2fb8), smooth(0.05, 0.3, Math.abs(a))); });
      for (const x of [1, -1]) { s.as({ type: 5, pivot: [x * 0.26, y, 0.22], phase: 0 }); s.ell([x * 0.52, y - 0.02, 0.16], [0.32, 0.045, 0.13], g, { k: 0.05, rot: [0, x * 0.45, 0] }); s.as({ type: 5, pivot: [x * 0.22, y, -0.3], phase: 1.4 }); s.ell([x * 0.33, y - 0.03, -0.38], [0.16, 0.04, 0.09], g, { k: 0.04, rot: [0, x * -0.6, 0] }); }
      s.as({ head: 1 }); s.cap([0, y + 0.02, 0.3], [0, y + 0.06, 0.45], 0.1, 0.12, g, { k: 0.05 }); s.ell(c, [0.165, 0.15, 0.175], g, { k: 0.05 }); s.ell([0, c[1] - 0.05, c[2] + 0.13], [0.1, 0.075, 0.08], 0xb9f0c0, { k: 0.04 });
      eyes(s, c, 0.05, { spread: 0.75, up: 0.2 }); blush(s, [[0.12, c[1] - 0.04, c[2] + 0.1]], 0.06); scarf(s, [0, y + 0.04, 0.36], 0.125, 1.45);
    } },
  dolphin: { name: 'Dolphin', world: 3, size: 1.2, gait: 'dolphin', fact: 'Dolphins Give Themselves Names! Each One Has Its Own Special Whistle.',
    make(s) {
      const b = 0x6c9cf0, w = 0xeaf4ff, y = 0.42, c = [0, y + 0.03, 0.42]; s.headPivot = [0, y, 0.2]; s.headAt = c;
      s.as({}); s.ell([0, y, 0.05], [0.2, 0.21, 0.42], b, { k: 0.1 }); s.cap([0, y, -0.2], [0, y + 0.02, -0.62], 0.16, 0.05, b, { k: 0.1 }); s.ell([0, y - 0.07, 0.12], [0.15, 0.15, 0.36], w, { k: 0.03, edge: 0.03 });
      s.cap([0, y + 0.16, -0.02], [0, y + 0.36, -0.17], 0.07, 0.02, b, { k: 0.06 });
      for (const x of [1, -1]) { s.as({ type: 5, pivot: [x * 0.16, y - 0.08, 0.15], phase: 0.6 }); s.ell([x * 0.28, y - 0.14, 0.1], [0.16, 0.03, 0.08], b, { k: 0.05, rot: [0, x * 0.5, x * -0.4] }); s.as({}); s.ell([x * 0.14, y + 0.03, -0.68], [0.16, 0.028, 0.08], b, { k: 0.05, rot: [0, x * 0.5, 0] }); }
      s.as({}); s.ell(c, [0.17, 0.17, 0.2], b, { k: 0.08 }); s.cap([0, y - 0.04, 0.56], [0, y - 0.05, 0.75], 0.075, 0.045, b, { k: 0.05 });
      eyes(s, c, 0.042, { spread: 1.4, up: 0.1 }); scarf(s, [0, y, 0.25], 0.215, 1.5, 0);
    } },
  seahorse: { name: 'Seahorse', world: 3, size: 0.9, gait: 'hover', fact: 'Seahorse Dads, Not Moms, Carry The Babies Until They Are Ready To Swim.',
    make(s) {
      const a = 0xffb13d, b = 0xffe08a, c = [0, 0.86, 0.1]; s.headPivot = [0, 0.7, 0.02]; s.headAt = c;
      s.as({}); s.cap([0, 0.68, 0.0], [0, 0.42, 0.06], 0.12, 0.165, a, { k: 0.08 }); s.ell([0, 0.44, 0.13], [0.12, 0.16, 0.12], b, { k: 0.04, edge: 0.03 });
      const t = [[0, 0.34, 0.02], [0, 0.18, -0.06], [0, 0.07, 0.0], [0, 0.07, 0.13], [0, 0.16, 0.17], [0, 0.19, 0.09]]; for (let i = 0; i < 5; i++) s.cap(t[i], t[i + 1], 0.12 - i * 0.02, 0.1 - i * 0.018, a, { k: 0.04 });
      s.as({ type: 5, pivot: [0, 0.5, -0.12], phase: 0 }); s.ell([0, 0.52, -0.2], [0.02, 0.13, 0.11], 0xff7fd0, { k: 0.03, edge: 0.03, rot: [0.3, 0, 0] });
      s.as({ head: 1 }); s.ell(c, [0.15, 0.15, 0.17], a, { k: 0.06 }); s.cap([0, 0.83, 0.2], [0, 0.79, 0.4], 0.065, 0.05, b, { k: 0.04 }); for (let i = 0; i < 4; i++) s.ell([0, 1.02 - i * 0.055, 0.08 - i * 0.065], [0.035, 0.065, 0.04], 0xff7fd0, { k: 0.025, edge: 0.03 });
      eyes(s, c, 0.05, { spread: 0.95, up: 0.1 }); scarf(s, [0, 0.69, 0.02], 0.125, 0, 0.5);
    } },
  clownfish: { name: 'Clownfish', world: 3, size: 0.78, gait: 'fish', fact: 'A Clownfish Has A Slimy Coat That Keeps It Safe In The Stinging Arms Of Its Anemone Home.',
    make(s) {
      const a = 0xff7a1f, y = 0.42, c = [0, y + 0.02, 0.2]; s.headPivot = [0, y, 0.1]; s.headAt = c;
      s.as({}); s.ell([0, y, 0.04], [0.19, 0.27, 0.38], a, { k: 0.06 }); s.ell([0, y, -0.48], [0.04, 0.2, 0.13], a, { k: 0.06 }); s.cap([0, y, -0.25], [0, y, -0.45], 0.12, 0.06, a, { k: 0.06 }); s.ell([0, y + 0.27, -0.02], [0.035, 0.12, 0.2], a, { k: 0.05, rot: [-0.2, 0, 0] }); s.ell([0, y - 0.26, -0.08], [0.03, 0.09, 0.11], a, { k: 0.04 });
      for (const x of [1, -1]) { s.as({ type: 5, pivot: [x * 0.17, y - 0.04, 0.12], phase: 0 }); s.ell([x * 0.29, y - 0.05, 0.06], [0.13, 0.09, 0.03], a, { k: 0.03, rot: [0, x * 0.7, 0] }); }
      paint(s, (x, yy, z, cc) => { for (const [p, w] of [[0.2, 0.05], [-0.06, 0.06], [-0.34, 0.035]]) { const d = Math.abs(z - p - Math.pow(yy - y, 2) * 0.8); if (d < w) return [1, 1, 1]; if (d < w + 0.02) return rgb(0x2a1526); } });
      s.as({}); eyes(s, [0, y + 0.02, 0.22], 0.062, { spread: 1.0, up: 0.22, white: true });
      s.as({}); scarf(s, [0, y, 0.09], 0.245, 1.55, 0);
    } },
  otter: { name: 'Sea Otter', world: 3, size: 0.95, gait: 'dolphin', fact: 'Sea Otters Sometimes Hold Paws While They Sleep So They Do Not Drift Apart.',
    make(s) { quad(s, { len: 0.36, leg: 0.12, r: 0.175, lr: 0.06, head: 0.23, nf: 0.14, nh: 0.16, ears: 'round', er: 0.2, tail: 'thin', tw: 0.06, col: 0x8a5a44, belly: 0xe6c5a2, hcol: 0xb98a68, muzzle: 0xffe9d2, cheek: 0xffe9d2, mw: 0.42, mh: 0.34, ml: 0.34, sr: 0.175, st: 0.9 }); } },
  // ---- Aurora Snowfield
  arcticfox: { name: 'Arctic Fox', world: 4, size: 0.88, gait: 'gallop', fact: 'An Arctic Fox Changes Its Coat! It Is Brown In Summer And Snowy White In Winter.',
    make(s) { quad(s, { len: 0.25, leg: 0.19, r: 0.21, head: 0.26, ears: 'point', eh: 0.75, inner: 0xd9c8ff, tail: 'bushy', tl: 1.25, tip: 0xffffff, tcol: 0xf1edff, col: 0xf4f0ff, belly: 0xffffff, muzzle: 0xffffff, cheek: 0xffffff, mw: 0.36, mh: 0.3, ml: 0.6 }); } },
  reindeer: { name: 'Reindeer', world: 4, size: 1.2, gait: 'gallop', fact: "A Reindeer's Eyes Change Colour From Gold In Summer To Blue In The Dark Winter.",
    make(s) { const q = quad(s, { len: 0.28, leg: 0.36, r: 0.21, lr: 0.058, head: 0.205, nf: 0.22, nh: 0.36, nr: 0.15, nr2: 0.12, ears: 'leaf', tail: 'short', tip: 0xffffff, col: 0x8d6b62, belly: 0xefe0d5, bib: 0xfff5ec, foot: 0x3b2a33, muzzle: 0xe9d6c8, mw: 0.5, mh: 0.42, ml: 0.72, nose: 0xff4d5e, nr3: 0.2, eyeCol: 0x2b3f8f, sr: 0.165, st: 0.35 }); antlers(s, q.c, q.hr, 0xf2d9b8, 1.05); } },
  husky: { name: 'Husky', world: 4, size: 1.02, gait: 'gallop', fact: 'A Team Of Sled Dogs Can Run More Than 100 Miles In A Single Day.',
    make(s) { const q = quad(s, { len: 0.28, leg: 0.24, r: 0.2, head: 0.25, ears: 'point', eh: 0.95, tail: 'bushy', tl: 0.95, tip: 0xffffff, col: 0x77799c, belly: 0xffffff, bib: 0xffffff, foot: 0xffffff, muzzle: 0xffffff, cheek: 0xffffff, mw: 0.42, mh: 0.36, ml: 0.66, eyeCol: 0x1f58c9 }); s.as({ head: 1 }); for (const x of [1, -1]) s.ell([x * 0.075, q.hy + 0.12, q.hz + 0.17], [0.05, 0.035, 0.05], 0xffffff, { k: 0.02, edge: 0.02 }); } },
  seal: { name: 'Harp Seal Pup', world: 4, size: 0.92, gait: 'bounce', fact: 'Harp Seal Pups Are Born With Fluffy White Fur That Keeps Them Warm On The Ice.',
    make(s) {
      const w = 0xf7f4ff, c = [0, 0.42, 0.36]; s.headPivot = [0, 0.26, 0.2]; s.headAt = c;
      s.as({}); s.ell([0, 0.24, 0.02], [0.24, 0.22, 0.4], w, { k: 0.1 }); s.cap([0, 0.18, -0.3], [0, 0.12, -0.56], 0.14, 0.06, w, { k: 0.08 });
      for (const x of [1, -1]) { s.ell([x * 0.1, 0.1, -0.64], [0.08, 0.03, 0.12], 0xd8d0ee, { k: 0.04, rot: [0, x * -0.4, 0] }); s.as({ type: 5, pivot: [x * 0.2, 0.2, 0.18], phase: 0 }); s.ell([x * 0.31, 0.1, 0.18], [0.16, 0.035, 0.09], 0xe6e0f6, { k: 0.05, rot: [0, x * 0.5, x * -0.45] }); s.as({}); }
      s.as({ head: 1 }); s.ell(c, [0.23, 0.215, 0.22], w, { k: 0.1 }); for (const x of [1, -1]) s.ell([x * 0.06, 0.36, 0.55], [0.08, 0.06, 0.06], 0xffffff, { k: 0.03 });
      eyes(s, c, 0.068, { spread: 0.55, up: 0.12 }); nose(s, [0, 0.38, 0.4], [0, 0.15, 1], 0.032); blush(s, [[0.15, 0.37, 0.5]], 0.075); scarf(s, [0, 0.33, 0.22], 0.2, 0.75);
    } },
  owl: { name: 'Snowy Owl', world: 4, size: 0.92, gait: 'fly', fact: 'Owls Cannot Roll Their Eyes, So They Turn Their Heads Up To 270 Degrees Instead!',
    make(s) { bird(s, { col: 0xf6f2ff, belly: 0xffffff, wing: 0xe9e2fb, wingTip: 0xcdbdf0, face: 0xffffff, feet: 0xffb845, eyeCol: 0x1b1226, ring: 0xffc52e, eye: 0.062, extra(k, c) { k.add(new THREE.ConeGeometry(0.035, 0.09, 5), 0x3a2a48, { at: [0, c[1] - 0.045, c[2] + 0.23], rot: [2.2, 0, 0], part: { head: 1 } }); } });
      paint(s, (x, y, z, c) => { if (z < 0.04) { const a = Math.sin(x * 46) * Math.sin(y * 40 + z * 22) ; if (a > 0.45) return mix3(c, rgb(0xa694cc), smooth(0.45, 0.8, a) * 0.75); } }); } },
  // ---- Moon Stadium
  tortoise: { name: 'Tortoise', world: 5, size: 0.92, gait: 'trot', fact: 'In 1968, Two Tortoises Flew Around The Moon Before Any People Did!',
    make(s) {
      const g = 0xb7d67a, q = quad(s, { len: 0.2, leg: 0.12, r: 0.2, lr: 0.085, head: 0.18, nf: 0.27, nh: 0.13, nr: 0.09, nr2: 0.09, ears: 'none', tail: 'short', col: g, muzzle: 0xcfe6a0, mw: 0.6, mh: 0.45, ml: 0.4, nose: null, sr: 0.13, sz: 0.05, st: 1.0, phase: [0, 3.14, 3.14, 0], eye: 0.048 });
      s.as({}); s.ell([0, q.by + 0.07, -0.02], [0.33, 0.25, 0.36], 0x8a5cff, { k: 0.02, edge: 0.015 }); s.ell([0, q.by - 0.02, -0.02], [0.35, 0.07, 0.38], 0xf2d58a, { k: 0.02, edge: 0.015 });
      paint(s, (x, y, z, c) => { if (y < q.by + 0.06 || z > 0.36) return; const u = x * 5.2, v = z * 5.2, iu = Math.round(u), iv = Math.round(v + (iu & 1) * 0.5) - (iu & 1) * 0.5, d = Math.max(Math.abs(u - iu), Math.abs(v - iv)); return mix3(rgb(0xc6a2ff), rgb(0x5d2fc4), smooth(0.22, 0.4, d)); });
    } },
  spacepup: { name: 'Space Pup', world: 5, size: 0.92, gait: 'gallop', fact: 'Two Dogs Named Belka And Strelka Orbited Earth In 1960 And Came Home Safely.', helmet: true,
    make(s) { const q = quad(s, { len: 0.25, leg: 0.19, r: 0.205, head: 0.235, ears: 'flop', earCol: 0x8a5a3c, tail: 'thin', tw: 0.045, col: 0xf6f2ff, belly: 0xd8ccff, hcol: 0xfff3e2, muzzle: 0xffffff, foot: 0x8d3dff, mw: 0.42, mh: 0.38, ml: 0.62, scarf: false }); s.as({ head: 0.5 }); s.add(new THREE.TorusGeometry(0.2, 0.045, 8, 22), TEAM, { at: [0, q.hy - 0.21, q.hz - 0.05], rot: [Math.PI / 2 - 0.3, 0, 0], glow: 0.4 }); s.as({}); s.add(new THREE.BoxGeometry(0.2, 0.16, 0.24), 0xbfa8ff, { at: [0, q.by + 0.22, -0.08] }); s.add(S(0.03, 1), 0x7dffcf, { at: [0, q.by + 0.33, -0.02], glow: 2 }); } },
  bullfrog: { name: 'Bullfrog', world: 5, size: 0.8, gait: 'hop', fact: 'In 1970, Two Bullfrogs Orbited Earth To Help Scientists Study Balance.',
    make(s) {
      const g = 0x6fd66f, b = 0xeaffb8, c = [0, 0.36, 0.2]; s.headPivot = [0, 0.26, 0.05]; s.headAt = c;
      s.as({}); s.ell([0, 0.23, -0.04], [0.26, 0.2, 0.3], g, { k: 0.08 }); s.ell([0, 0.17, 0.06], [0.22, 0.15, 0.26], b, { k: 0.03, edge: 0.03 });
      for (const x of [1, -1]) {
        s.as({ type: 1, pivot: [x * 0.18, 0.24, 0.12], phase: 0 }); s.cap([x * 0.19, 0.2, 0.12], [x * 0.24, 0.05, 0.2], 0.06, 0.045, g, { k: 0.05 }); s.ell([x * 0.25, 0.035, 0.25], [0.075, 0.03, 0.08], g, { k: 0.03 });
        s.as({ type: 1, pivot: [x * 0.22, 0.2, -0.2], phase: 2.2 }); s.ell([x * 0.27, 0.17, -0.18], [0.1, 0.13, 0.2], g, { k: 0.06, rot: [0.4, 0, 0] }); s.ell([x * 0.32, 0.035, -0.08], [0.08, 0.03, 0.17], g, { k: 0.03 });
      }
      s.as({ head: 1 }); s.ell(c, [0.27, 0.15, 0.2], g, { k: 0.08 }); s.ell([0, 0.29, 0.26], [0.23, 0.09, 0.16], b, { k: 0.03, edge: 0.02 });
      for (const x of [1, -1]) { s.ell([x * 0.15, 0.5, 0.2], 0.095, g, { k: 0.05 }); s.add(S(0.075, 3), 0xffe066, { at: [x * 0.16, 0.51, 0.255], part: { head: 1, type: 7, pivot: [x * 0.16, 0.51, 0.255] }, gloss: 0.6 }); s.add(S(0.047, 2), INK, { at: [x * 0.163, 0.51, 0.3], part: { head: 1, type: 7, pivot: [x * 0.16, 0.51, 0.255] }, gloss: 1 }); s.add(S(0.018, 1), WHITE, { at: [x * 0.145, 0.535, 0.342], part: { head: 1 }, glow: 0.8 }); }
      blush(s, [[0.19, 0.34, 0.33]], 0.07); scarf(s, [0, 0.27, 0.13], 0.225, 0.9);
    } },
  moonjelly: { name: 'Moon Jelly', world: 5, size: 0.98, gait: 'jelly', fact: 'In 1991, More Than 2,000 Baby Jellyfish Rode Into Space On The Space Shuttle.',
    make(s) {
      const c = [0, 0.62, 0]; s.headPivot = [0, 0.5, 0]; s.headAt = c;
      s.as({}); s.ell(c, [0.32, 0.26, 0.32], 0xb46bff, { k: 0.04, glow: 0.22 }); s.ell([0, 0.36, 0], [0.4, 0.13, 0.4], 0x000000, { cut: true, k: 0.06 }); s.ell([0, 0.55, 0], [0.18, 0.12, 0.18], 0xff9be8, { k: 0.05, glow: 0.45 }); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.78; s.add(new THREE.TorusGeometry(0.07, 0.016, 6, 14), 0xffd0f6, { at: [Math.cos(a) * 0.13, 0.862, Math.sin(a) * 0.13], rot: [Math.PI / 2 + Math.sin(a) * 0.35, Math.cos(a) * -0.35, 0], glow: 0.6 }); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = Math.cos(a), z = Math.sin(a); s.as({ type: 3, pivot: [x * 0.22, 0.48, z * 0.22], phase: i }); s.cap([x * 0.23, 0.5, z * 0.23], [x * 0.2, 0.08 + (i % 2) * 0.1, z * 0.2], 0.035, 0.014, i % 2 ? 0xff9be4 : 0xa66bff, { k: 0.02, glow: 0.35 }); }
      s.as({}); eyes(s, c, 0.056, { spread: 0.42, up: -0.05 }); blush(s, [[0.17, 0.54, 0.25]], 0.075, 0xff6fb5);
    } },
  waterbear: { name: 'Water Bear', world: 5, size: 0.86, gait: 'trot', fact: 'Water Bears Are So Tiny That You Need A Microscope To See Them Well. Some Have Even Survived In Open Space!',
    make(s) {
      const a = 0xc79bff, b = 0xe6d0ff, c = [0, 0.36, 0.4]; s.headPivot = [0, 0.32, 0.25]; s.headAt = c;
      s.as({}); for (let i = 0; i < 4; i++) s.ell([0, 0.32, 0.2 - i * 0.17], [0.23 - Math.abs(i - 1.2) * 0.012, 0.215 - i * 0.006, 0.15], i % 2 ? a : b, { k: 0.045 });
      for (let i = 0; i < 4; i++) for (const x of [1, -1]) { const z = 0.24 - i * 0.165; s.as({ type: 1, pivot: [x * 0.15, 0.24, z], phase: i * 1.57 + (x > 0 ? 0 : 3.14) }); s.cap([x * 0.16, 0.2, z], [x * 0.19, 0.055, z + 0.02], 0.075, 0.062, a, { k: 0.05 }); s.ell([x * 0.195, 0.035, z + 0.055], [0.055, 0.035, 0.045], 0x8d3dff, { k: 0.02, edge: 0.02 }); }
      s.as({ head: 1 }); s.ell(c, [0.2, 0.18, 0.17], b, { k: 0.07 }); s.cap([0, 0.33, 0.52], [0, 0.33, 0.6], 0.075, 0.07, a, { k: 0.04 });
      eyes(s, c, 0.042, { spread: 0.75, up: 0.3 }); s.add(S(0.04, 1), 0x6a35b0, { at: [0, 0.33, 0.665], scale: [1, 1, 0.4], part: { head: 1 } }); blush(s, [[0.14, 0.33, 0.52]], 0.06); scarf(s, [0, 0.33, 0.3], 0.21, 1.4, 0.3);
    } },
};
const SPECIES_IDS = Object.keys(SPECIES);
const byWorld = (w) => SPECIES_IDS.filter((k) => SPECIES[k].world === w);

const NAMES = ['Biscuit', 'Pepper', 'Mochi', 'Waffles', 'Pickle', 'Clover', 'Nugget', 'Pudding', 'Ziggy', 'Marble', 'Peaches', 'Sprout', 'Toffee', 'Bubbles', 'Noodle', 'Poppy', 'Jellybean', 'Button', 'Maple', 'Snickers', 'Dumpling', 'Pixel', 'Olive', 'Cookie', 'Bean', 'Sunny', 'Tango', 'Violet', 'Plum', 'Pippin', 'Rocket', 'Figgy', 'Lulu', 'Doodle', 'Hazel', 'Popcorn', 'Truffle', 'Skipper', 'Bingo', 'Dizzy'];

/** detail: 'hi' for big screens, 'mid' for phones, 'lo' for the crowd far away. */
function sculptSpecies(id, detail = 'hi') {
  const s = new Sculpt(); s.lo = detail === 'lo';
  SPECIES[id].make(s);
  const g = s.build({ hi: 0.03, mid: 0.044, lo: 0.078 }[detail]);
  g.userData = { headPivot: s.headPivot, headAt: s.headAt };
  return g;
}
return { TEAM, eyes, SPECIES, SPECIES_IDS, byWorld, NAMES, sculptSpecies };
})();

// ---------------------------------------------------------------- actors/critters.js
PARTS_['actors/critters.js'] = (() => {
// Draws whole groups of animals at once. The running, hopping, flying and swimming happens on the graphics card.
const { THREE } = PARTS_['core/util.js'];
const { U, dress } = PARTS_['core/materials.js'];
const { SPECIES, sculptSpecies } = PARTS_['actors/species.js'];

const GAITS = { gallop: 0, trot: 0.5, hop: 1, bounce: 2, fly: 3, paddle: 4, dolphin: 5, fish: 6, hover: 7, jelly: 8 };
const uCheer = { value: 0 };

const MOVE = `
attribute vec3 aPivot; attribute vec4 aAnim; attribute float aGloss;
attribute vec4 iA;            // stride, effort (0 rest .. 1 full run), cheering, glow
uniform float uGait, uCheer; uniform vec3 uHead;
mat2 r2(float a){ float c = cos(a), s = sin(a); return mat2(c,s,-s,c); }
void critter(inout vec3 p, inout vec3 n, float tm){
  float ph = iA.x, e = iA.y, t = aAnim.x, w = aAnim.y, idle = tm*2.1+iA.x;
  if(t > .5 && t < 1.5){                     // legs
    float a = ph+aAnim.z; float ang = sin(a)*.95*e*w; vec3 q = p-aPivot;
    q.yz = r2(ang)*q.yz; n.yz = r2(ang)*n.yz; q.y += max(0.,cos(a))*.11*e*w; p = aPivot+q;
  } else if(t > 2.5 && t < 3.5){             // tails and tentacles
    vec3 q = p-aPivot; float a = sin(ph*.9+aAnim.z)*.35*max(e,.0)+sin(idle*1.7+aAnim.z)*.28*(1.-e*.6);
    q.xz = r2(a*w)*q.xz; float b = (.25*e*sin(ph+1.)+.18*e)*w; q.yz = r2(-b)*q.yz; p = aPivot+q;
  } else if(t > 3.5 && t < 4.5){             // ears
    vec3 q = p-aPivot; float a = (-.38*e+sin(ph+.8)*.2*e+pow(max(0.,sin(idle*.7+aAnim.z*2.)),12.)*.3)*w; q.yz = r2(a)*q.yz; p = aPivot+q;
  } else if(t > 4.5 && t < 5.5){             // wings, flippers and fins
    vec3 q = p-aPivot; float sx = p.x >= 0. ? 1. : -1.; float a = sin(ph+aAnim.z)*(uGait > 2.5 && uGait < 3.5 ? .85 : .5)*max(e,.35);
    float d = smoothstep(0.,.35,abs(q.x)); q.xy = r2(a*sx*w*d)*q.xy; n.xy = r2(a*sx*w*d)*n.xy; p = aPivot+q;
  } else if(t > 6.5){                        // eyes blink now and then
    float b = smoothstep(.0,.035,abs(fract(tm*.21+iA.x*.137)-.5)); p.y = aPivot.y+(p.y-aPivot.y)*mix(.08,1.,b);
  }
  if(aAnim.w > 0.){                          // head keeps its balance
    vec3 q = p-uHead; float a = (sin(ph+2.4)*.13*e+sin(idle*.8)*.035)*aAnim.w; q.yz = r2(a)*q.yz; n.yz = r2(a)*n.yz;
    float s = sin(idle*.43+iA.x*3.)*.16*(1.-e)*aAnim.w; q.xz = r2(s)*q.xz; n.xz = r2(s)*n.xz; p = uHead+q;
  }
  float pitch = 0., roll = 0., lift = 0.;
  if(uGait < .75){ pitch = sin(ph+.5)*(uGait < .25 ? .17 : .05)*e; lift = (.5+.5*sin(ph-.9))*(uGait < .25 ? .17 : .06)*e; }
  else if(uGait < 1.5){ lift = max(0.,sin(ph))*.5*e; pitch = -cos(ph)*.3*e*step(0.,sin(ph)); p.y *= 1.-.14*e*max(0.,-sin(ph)); }
  else if(uGait < 2.5){ lift = abs(sin(ph*.5))*.3*e; pitch = cos(ph*.5)*sign(sin(ph*.5))*.25*e; }
  else if(uGait < 3.5){ lift = -sin(ph)*.09; pitch = .32*e; }
  else if(uGait < 4.5){ lift = sin(ph*.5)*.09; roll = sin(ph*.5)*.12; pitch = .1*cos(ph*.5); }
  else if(uGait < 5.5){ lift = sin(ph*.5)*.16; pitch = -cos(ph*.5)*.3; p.y += sin(ph*.5+p.z*3.2)*.1*(.4+abs(p.z)); }
  else if(uGait < 6.5){ p.x += sin(ph+p.z*5.)*.09*(.35-p.z); lift = sin(ph*.3)*.06; }
  else if(uGait < 7.5){ lift = sin(ph*.4)*.1; pitch = .16*e; }
  else { float b = sin(ph*.55); lift = b*.14; p.xz *= 1.+b*.13*smoothstep(.8,.45,p.y); pitch = .3*e; }
  p.y += (p.y*.02)*sin(idle*1.3)*(1.-e);
  float ch = max(iA.z, 0.)*uCheer;
  if(ch > 0.){ float j = abs(sin(tm*6.+iA.x*1.7)); lift += j*.34*ch; p.y *= 1.+.08*ch*(j-.5); roll += sin(tm*6.+iA.x)*.13*ch; }
  p.y -= .35; p.yz = r2(-pitch)*p.yz; n.yz = r2(-pitch)*n.yz; p.xy = r2(roll)*p.xy; n.xy = r2(roll)*n.xy; p.y += .35+lift;
}`;

function critterMaterials(id) {
  const uniforms = { uGait: { value: GAITS[SPECIES[id]?.gait] ?? 0 }, uHead: { value: new THREE.Vector3(0, 0.5, 0.2) }, uCheer };
  const mat = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    glow: true, rim: 0.85, rimPow: 2.6, ball: 0.3, uniforms, key: 'critter',
    vPars: MOVE.replace('attribute vec3 aPivot', 'varying float vGloss, vLit;\nattribute vec3 aPivot'),
    vNormal: 'vec3 cp_ = position; critter(cp_, objectNormal, uTime); vGloss = aGloss; vLit = iA.w;',
    vBegin: 'transformed = cp_;',
    fPars: 'varying float vGloss, vLit;',
    fEmit: `if(vGloss > .01){ vec3 hv = normalize(normalize(vViewPosition)+normalize((viewMatrix*vec4(uSunDir,0.)).xyz)); totalEmissiveRadiance += vec3(pow(max(dot(normal,hv),0.),60.)*1.4*vGloss); }
      if(vLit > 1.){ float l_ = dot(diffuseColor.rgb, vec3(.3,.5,.2)); diffuseColor.rgb = mix(vec3(.95,.46,.03),vec3(1.,.86,.36),l_); float sp_ = pow(.5+.5*sin(uTime*3.+vWPos.y*7.+vWPos.x*3.),6.); totalEmissiveRadiance += vec3(1.,.7,.18)*(.16+sp_*.5); }
      totalEmissiveRadiance += diffuseColor.rgb*(.05+(vLit > 1. ? 0. : vLit));`,
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\n' + MOVE)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; { vec3 cn_ = vec3(0.,1.,0.); critter(transformed, cn_, uTime); }');
  };
  depth.customProgramCacheKey = () => 'critter-depth';
  return { mat, depth, uniforms };
}

const cache = new Map();
/** Sculpted shape for a species, made once and kept. */
function shapeOf(id, detail = 'hi') {
  const k = id + '-' + detail;
  if (!cache.has(k)) cache.set(k, sculptSpecies(id, detail));
  return cache.get(k);
}

function makeMesh(id, detail, cap) {
  const base = shapeOf(id, detail), g = new THREE.BufferGeometry();
  for (const n in base.attributes) g.setAttribute(n, base.attributes[n]);
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); iA.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA);
  const { mat, depth, uniforms } = critterMaterials(id);
  uniforms.uHead.value.set(...base.userData.headPivot);
  const m = new THREE.InstancedMesh(g, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.customDepthMaterial = depth; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
  m.userData.iA = iA;
  return m;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), SC = new THREE.Vector3();

/** Redrawn from a fresh list every frame: begin(), put() for each animal, end(). */
class Critters {
  constructor(scene, cap = 26, detail = 'hi') { this.scene = scene; this.cap = cap; this.detail = detail; this.meshes = new Map(); }
  ensure(id) {
    let m = this.meshes.get(id);
    if (!m) { m = makeMesh(id, this.detail, this.cap); this.meshes.set(id, m); this.scene.add(m); }
    return m;
  }
  begin() { for (const m of this.meshes.values()) m.count = 0; }
  put(id, x, y, z, yaw, scale, stride, effort, o = {}) {
    const m = this.ensure(id), i = m.count;
    if (i >= this.cap) return;
    E.set(o.pitch || 0, yaw, o.roll || 0); Q.setFromEuler(E); P.set(x, y, z);
    const s = scale * SPECIES[id].size; SC.set(s * (o.sx || 1), s * (o.sy || 1), s * (o.sx || 1));
    M.compose(P, Q, SC); m.setMatrixAt(i, M);
    m.userData.iA.setXYZW(i, stride, effort, o.cheer || 0, o.glow || 0);
    m.count = i + 1;
  }
  end() { for (const m of this.meshes.values()) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.userData.iA.needsUpdate = true; } } }
  dispose() { for (const m of this.meshes.values()) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.customDepthMaterial.dispose(); m.dispose(); } this.meshes.clear(); }
}

/** A still crowd placed once: seats is a list of { x, y, z, yaw, id, scale, phase }. */
function makeCrowd(seats) {
  const group = new THREE.Group(), byId = {};
  for (const s of seats) (byId[s.id] ||= []).push(s);
  for (const id in byId) {
    const list = byId[id], m = makeMesh(id, 'lo', list.length);
    list.forEach((s, i) => {
      E.set(0, s.yaw, 0); Q.setFromEuler(E); P.set(s.x, s.y, s.z); SC.setScalar(s.scale * SPECIES[id].size); M.compose(P, Q, SC);
      m.setMatrixAt(i, M); m.userData.iA.setXYZW(i, s.phase, 0, 0.6 + 0.6 * ((s.phase * 7.3) % 1), 0.02);
    });
    m.userData.full = list.length; m.count = list.length; m.castShadow = false;
    group.add(m);
  }
  group.userData.setShare = (k) => { for (const m of group.children) m.count = Math.ceil(m.userData.full * k); };
  return group;
}
return { uCheer, critterMaterials, shapeOf, Critters, makeCrowd };
})();

// ---------------------------------------------------------------- actors/ball.js
PARTS_['actors/ball.js'] = (() => {
// The glowing soccer ball, its different designs, its halo and its trail.
const { THREE, smooth } = PARTS_['core/util.js'];
const { U, dress } = PARTS_['core/materials.js'];
const { Ribbon } = PARTS_['core/particles.js'];

const BALLS = [
  { name: 'Purple Comet', cost: 0, hex: 0xffffff, pent: 0x8a2bff, glow: 0xa050ff, trail: [0xecd2ff, 0x7a22ff] },
  { name: 'Bubblegum', cost: 60, hex: 0xffe3f3, pent: 0xff4fae, glow: 0xff66c4, trail: [0xffe0f4, 0xff3fa8] },
  { name: 'Snowflake', cost: 120, hex: 0xf2fbff, pent: 0x4fc3ff, glow: 0x7dd8ff, trail: [0xffffff, 0x3fb4ff] },
  { name: 'Watermelon', cost: 200, hex: 0xff6a7f, pent: 0x2fc46a, glow: 0x6dff8a, trail: [0xffc0cc, 0x2fd46a] },
  { name: 'Galaxy', cost: 300, hex: 0x3a2aa0, pent: 0xff7ae0, glow: 0x9a6cff, trail: [0xffb8f2, 0x3f4dff] },
  { name: 'Sunfire', cost: 420, hex: 0xffc23d, pent: 0xff4a1f, glow: 0xff9330, trail: [0xfff0b0, 0xff5a12] },
  { name: 'Golden Star', cost: 560, hex: 0xffe9a0, pent: 0xffb300, glow: 0xffd24a, trail: [0xffffff, 0xffb200] },
  { name: 'Rainbow', cost: 750, hex: 0xffffff, pent: 0xff5fb4, glow: 0xffffff, trail: [0xffffff, 0xff3fa8], rainbow: true },
];
const RADIUS = 0.27;

/** Paint the pattern of a real ball (12 pentagons and 20 hexagons) into two textures. */
function bake(b, w = 512) {
  const h = w / 2, A = document.createElement('canvas'), B = document.createElement('canvas'); A.width = B.width = w; A.height = B.height = h;
  const a = A.getContext('2d'), e = B.getContext('2d'), ia = a.createImageData(w, h), ib = e.createImageData(w, h), t = (1 + Math.sqrt(5)) / 2, pts = [];
  for (const s of [1, -1]) for (const q of [1, -1]) pts.push([0, s, q * t], [s, q * t, 0], [q * t, 0, s]);
  const nm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, F = pts.map((p) => [...nm(p), 1 / 2.327, 1]);
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d(pts[i], pts[j]) < 2.1 && d(pts[j], pts[k]) < 2.1 && d(pts[i], pts[k]) < 2.1) F.push([...nm([0, 1, 2].map((m) => pts[i][m] + pts[j][m] + pts[k][m])), 1 / 2.267, 0]); }
  const s8 = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], H = s8(b.hex), P = s8(b.pent), G = s8(b.glow), hue = (k) => [0, 1, 2].map((c) => 255 * Math.max(0, Math.min(1, Math.abs(((k * 6 + [0, 4, 2][c]) % 6) - 3) - 1)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const th = (y + 0.5) / h * Math.PI, ph = (x + 0.5) / w * Math.PI * 2, n = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
    let v1 = -9, v2 = -9, f = 0; for (let i = 0; i < 32; i++) { const q = F[i], v = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) * q[3]; if (v > v1) { v2 = v1; v1 = v; f = i; } else if (v > v2) v2 = v; }
    const seam = 1 - smooth(0.004, 0.012, v1 - v2), pent = F[f][4], base = pent ? (b.rainbow ? hue(f / 12) : P) : H, i = (y * w + x) * 4, inner = smooth(0.0, 0.06, v1 - v2);
    for (let c = 0; c < 3; c++) { ia.data[i + c] = (base[c] * (pent ? 0.75 + 0.25 * inner : 1)) * (1 - seam) + G[c] * 0.55 * seam; ib.data[i + c] = pent ? base[c] * (0.35 + 0.45 * inner) : seam ? G[c] * seam * 0.95 : H[c] * 0.08; } ia.data[i + 3] = ib.data[i + 3] = 255;
  }
  a.putImageData(ia, 0, 0); e.putImageData(ib, 0, 0);
  return [A, B].map((c) => { const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return q; });
}

class Ball {
  constructor(scene, index = 0) {
    this.group = new THREE.Group(); scene.add(this.group); this.index = index; this.def = BALLS[index] || BALLS[0];
    const [map, em] = bake(this.def);
    this.mat = dress(new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.32 }), { rim: 1.0, rimPow: 2.4, key: 'ball' });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 36, 24), this.mat); this.mesh.castShadow = true; this.group.add(this.mesh);
    this.halo = new THREE.Sprite(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(this.def.glow) }, uA: { value: 0.5 }, uTime: U.uTime }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; vec4 p = modelViewMatrix*vec4(0.,0.,0.,1.); vec2 s = vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); p.xy += position.xy*s; p.z += .1; gl_Position = projectionMatrix*p; }', fragmentShader: 'varying vec2 v; uniform vec3 uCol; uniform float uA, uTime; void main(){ float r = length(v); float a = atan(v.y,v.x); float ray = .8+.2*sin(a*6.+uTime*2.)*sin(a*4.-uTime*1.3); float low = smoothstep(-.34,.14,v.y); gl_FragColor = vec4(uCol*(exp(-r*r*7.)-.001)*uA*ray*low,1.); }' }));       // fades out below, where the ground would cut it off in a straight line
    this.halo.scale.setScalar(2.1); this.halo.renderOrder = 27; this.group.add(this.halo);
    this.ribbon = new Ribbon(scene); this.ribbon.mat.uniforms.uA.value.set(this.def.trail[0]); this.ribbon.mat.uniforms.uB.value.set(this.def.trail[1]); this.ribbon.mat.uniforms.uRainbow.value = this.def.rainbow ? 1 : 0;
    this.color = new THREE.Color(this.def.glow); this.axis = new THREE.Vector3(1, 0, 0); this.spin = new THREE.Quaternion(); this.power = 0.6; this.size = 1; this.last = new THREE.Vector3();
  }
  get pos() { return this.group.position; }
  /** Turn the ball as if it rolled from where it was last time. */
  roll(up = 1) {
    const d = this._d || (this._d = new THREE.Vector3()); d.subVectors(this.group.position, this.last); this.last.copy(this.group.position); const l = Math.hypot(d.x, d.z);
    if (l > 1e-4 && l < 4) { this.axis.set(d.z, 0, -d.x).normalize(); this.spin.setFromAxisAngle(this.axis, l / RADIUS * 0.8 * up); this.mesh.quaternion.premultiply(this.spin); }
  }
  update(dt, cam, stretch = 1) {
    this.mesh.scale.setScalar(this.size); this.halo.scale.setScalar(2.1 * this.size * (0.85 + this.power * 0.45)); this.halo.material.uniforms.uA.value = 0.1 + this.power * 0.2;
    const p = this.group.position; U.uBall.value.set(p.x, p.y + 0.3, p.z, this.power * 0.95); U.uBallCol.value.copy(this.color);
    this.ribbon.width = 0.2 * this.size + 0.1 * this.power; this.ribbon.update(p, cam, dt, stretch);
  }
  dispose() { this.mat.map.dispose(); this.mat.emissiveMap.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); this.halo.material.dispose(); this.ribbon.geo.dispose(); this.ribbon.mat.dispose(); }
}
return { BALLS, RADIUS, Ball };
})();

// ---------------------------------------------------------------- world/props.js
PARTS_['world/props.js'] = (() => {
// Scenery and obstacle shapes for the six worlds. Each function returns one mesh with colour, glow and sway built in.
const { THREE, makeRng, rgb, mix3, clamp, smooth } = PARTS_['core/util.js'];
const { Sculpt, Kit } = PARTS_['core/sculpt.js'];

const PI = Math.PI;
const cyl = (a, b, h, n = 8, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const sph = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
const tor = (r, t, a = 8, b = 20, arc = PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
const stem = (h, r, bend = 0.1) => { const g = cyl(r * 0.6, r, h, 3, true); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * Math.pow(p.getY(i) / h, 2)); return g; };
/** Flat leaf or blade with a slight fold, pointing up. */
function blade(h, w, bend = 0.3, seg = 3) {
  const v = [], n = [], ix = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, ww = w * Math.sin(Math.min(1, t * 1.15 + 0.12) * PI) * (1 - t * 0.35), y = h * t * (1 - bend * t * 0.35), z = bend * h * t * t; v.push(-ww, y, z, 0, y, z - ww * 0.35, ww, y, z); n.push(-0.4, 0.55, 0.72, 0, 0.6, 0.8, 0.4, 0.55, 0.72); }
  for (let i = 0; i < seg; i++) { const a = i * 3; for (const k of [0, 1]) ix.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); g.setIndex(ix); return g;
}
const star = (r, d = 0.12) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? r * 0.48 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 2 }); };

/** Purple star stuck on everything a kick can smash. */
const mark = (k, at, r = 0.24, rot = [0, 0, 0]) => k.add(star(r, 0.05), 0xc890ff, { at, rot, glow: 1.3 });

const puff = (seed, col, top, n = 9, w = 1, h = 0.75) => {
  const r = makeRng(seed), s = new Sculpt();
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, d = Math.sqrt((i + 0.3) / n) * w * 0.72; const q = r.range(0.36, 0.56) * w * (1 - d / w * 0.25); s.ell([Math.cos(a) * d, (i % 3) * 0.2 * h + r() * 0.12, Math.sin(a) * d], q, col, { k: 0.12 * w }); }
  s.ell([0, h * 0.42, 0], [w * 0.6, h * 0.55, w * 0.6], col, { k: 0.14 * w });
  const a = rgb(col), b = rgb(top); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, clamp(ny * 0.5 + 0.35 + y * 0.35 / h)) });
  return s;
};

const PROPS = {
  // ------------------------------------------------------------------ used in every world
  gem() { const k = new Kit(), g = new THREE.OctahedronGeometry(0.24, 0); k.add(g, 0xb46bff, { scale: [0.82, 1.2, 0.82], flat: true, top: 0xf0d6ff, glow: 0.55 }); return k.build(); },
  arch() {      // soccer goal shaped gate for the start and the finish
    const k = new Kit(); for (const x of [1, -1]) { k.add(cyl(0.2, 0.26, 5.4, 12), 0xffffff, { at: [x * 5.4, 2.7, 0], glow: 0.12 }).add(cyl(0.27, 0.27, 0.5, 12), 0x8d3dff, { at: [x * 5.4, 1.2, 0], glow: 0.7 }).add(cyl(0.27, 0.27, 0.5, 12), 0x8d3dff, { at: [x * 5.4, 2.9, 0], glow: 0.7 }).add(cyl(0.45, 0.6, 0.35, 12), 0x5a22b8, { at: [x * 5.4, 0.15, 0] }).add(ball(0.42, 3), 0xe6ccff, { at: [x * 5.4, 5.75, 0], glow: 1.1 }); }
    k.add(cyl(0.2, 0.2, 11.2, 12), 0xffffff, { at: [0, 5.35, 0], rot: [0, 0, PI / 2], glow: 0.12 }); return k.build();
  },
  minigoal() {
    const k = new Kit(), w = 0.95, h = 1.35, c = 0xffffff;
    for (const x of [1, -1]) k.add(cyl(0.06, 0.06, h, 8), c, { at: [x * w, h / 2, 0], glow: 0.7 }).add(cyl(0.035, 0.035, 1.15, 6), c, { at: [x * w, h / 2 - 0.1, -0.42], rot: [0.72, 0, 0], glow: 0.3 });
    k.add(cyl(0.06, 0.06, w * 2 + 0.12, 8), c, { at: [0, h, 0], rot: [0, 0, PI / 2], glow: 0.7 }).add(cyl(0.035, 0.035, w * 2, 6), c, { at: [0, 0.04, -0.85], rot: [0, 0, PI / 2], glow: 0.3 });
    for (let i = -4; i <= 4; i++) k.add(cyl(0.012, 0.012, 1.6, 3), 0xcaa8ff, { at: [i * w / 4.5, h / 2, -0.42], rot: [0.57, 0, 0], glow: 0.5 }); for (let i = 1; i < 6; i++) k.add(cyl(0.012, 0.012, w * 2, 3), 0xcaa8ff, { at: [0, h * i / 6, -0.86 * (1 - i / 6)], rot: [0, 0, PI / 2], glow: 0.5 });
    return k.build();
  },
  pad() { const k = new Kit(); k.add(cyl(1.1, 1.25, 0.12, 24), 0x7a35e8, { at: [0, 0.06, 0], glow: 0.35 }).add(tor(1.0, 0.07, 6, 28), 0xffe27a, { at: [0, 0.14, 0], rot: [PI / 2, 0, 0], glow: 1.4 }); for (let i = 0; i < 3; i++) for (const x of [1, -1]) k.add(box(0.5, 0.05, 0.14), 0xffe27a, { at: [x * 0.17, 0.16, 0.5 - i * 0.36], rot: [0, x * -0.72, 0], glow: 0.7 + i * 0.35 }); return k.build(); },

  // ------------------------------------------------------------------ Lavender Meadow
  lavender() {
    const k = new Kit(), r = makeRng(3);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.05 + i * 0.045, h = r.range(0.55, 0.85), x = Math.cos(a) * d, z = Math.sin(a) * d; k.add(stem(h, 0.012, x * 0.6), 0x6fae6a, { at: [x, 0, z], sway: 1 }); const g = new THREE.LatheGeometry([[0.012, -0.17], [0.05, -0.09], [0.044, 0.04], [0.006, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 5); k.add(g, r.chance(0.5) ? 0x8a4bff : 0xa96bff, { at: [x * 1.6, h + 0.08, z * 1.15], rot: [z * 0.6, 0, -x * 1.2], top: 0xd8a8ff, sway: 1, glow: 0.12 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; k.add(blade(0.36, 0.022, 0.5, 2), 0x7fc48a, { rot: [0, a, 0], top: 0xa9e0a0, sway: 0.7 }); }
    return k.build(0.9);
  },
  tuft() { const k = new Kit(); for (let i = 0; i < 9; i++) k.add(blade(0.24 + (i % 3) * 0.08, 0.026, 0.55, 2), 0x4fa86a, { rot: [0, i * 0.7, 0], at: [Math.cos(i * 2.4) * 0.09, 0, Math.sin(i * 2.4) * 0.09], top: 0xb8e58a, sway: 0.8 }); return k.build(0.4); },
  daisies() { const k = new Kit(), r = makeRng(8); for (let i = 0; i < 6; i++) { const x = Math.cos(i * 2.4) * (0.08 + i * 0.05), z = Math.sin(i * 2.4) * (0.08 + i * 0.05), h = r.range(0.22, 0.38), c = [0xffffff, 0xffc3ec, 0xffe27a][i % 3]; k.add(stem(h, 0.01, 0), 0x6fae6a, { at: [x, 0, z], sway: 0.8 }); k.add(new THREE.CircleGeometry(0.075, 7), c, { at: [x, h, z], rot: [-PI / 2 + 0.25, 0, 0], sway: 0.8, glow: 0.12 }).add(ball(0.028, 0), 0xffc21f, { at: [x, h + 0.014, z], sway: 0.8, glow: 0.3 }); } return k.build(0.4); },
  puffTree() { const k = new Kit(); k.add(cyl(0.16, 0.28, 2.3, 8), 0x7b4d5e, { at: [0, 1.1, 0], top: 0xa87a7e }).add(cyl(0.07, 0.11, 1.1, 6), 0x8d5f6a, { at: [0.35, 1.95, 0], rot: [0, 0, -0.8] }); k.sculpt(puff(4, 0x7a3fd6, 0xe9a8ff, 11, 1.7, 1.5), 0.17, { at: [0, 2.6, 0], sway: 0.35 }); return k.build(); },
  puffTree2() { const k = new Kit(); k.add(cyl(0.13, 0.24, 1.9, 8), 0x7b4d5e, { at: [0, 0.95, 0], top: 0xa87a7e }); k.sculpt(puff(9, 0xd85a9e, 0xffd0e6, 9, 1.35, 1.7), 0.15, { at: [0, 2.0, 0], sway: 0.35 }); return k.build(); },
  greenTree() { const k = new Kit(); k.add(cyl(0.13, 0.24, 1.7, 8), 0x6f4a4a, { at: [0, 0.85, 0], top: 0x946a5e }); k.sculpt(puff(15, 0x3f9a70, 0xc9f29a, 10, 1.45, 1.5), 0.16, { at: [0, 1.9, 0], sway: 0.35 }); return k.build(); },
  bush() { const k = new Kit(); k.sculpt(puff(21, 0x4b9f6d, 0xc4ee9c, 7, 0.75, 0.55), 0.11, { at: [0, 0.15, 0], sway: 0.15 }); const r = makeRng(5); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.add(ball(0.05, 1), i % 2 ? 0xffa6e2 : 0xffffff, { at: [Math.cos(a) * 0.5 * r.range(0.6, 1.1), 0.45 + r() * 0.3, Math.sin(a) * 0.5 * r.range(0.6, 1.1)], glow: 0.25 }); } return k.build(); },
  fence() { const k = new Kit(); for (const x of [-1, 0, 1]) k.add(box(0.1, 0.85, 0.1), 0xf6ecff, { at: [x * 1.15, 0.42, 0] }).add(cone(0.09, 0.12, 4), 0xf6ecff, { at: [x * 1.15, 0.9, 0], rot: [0, PI / 4, 0] }); for (const y of [0.34, 0.66]) k.add(box(2.6, 0.085, 0.05), 0xffffff, { at: [0, y, 0.06] }); return k.build(); },
  windmill() { const k = new Kit(); k.add(cyl(1.15, 1.9, 7, 14), 0xfff2ea, { at: [0, 3.5, 0], top: 0xffffff }).add(cyl(1.35, 1.35, 0.25, 14), 0x8d3dff, { at: [0, 6.9, 0] }).add(cone(1.45, 1.7, 14), 0x8d3dff, { at: [0, 7.85, 0], top: 0xc08bff }).add(box(0.9, 1.6, 0.2), 0x8a5a5e, { at: [0, 0.8, 1.75] }).add(sph(0.45), 0xffd98a, { at: [0, 4.4, 1.35], scale: [1, 1, 0.3], glow: 0.9 }).add(cyl(0.16, 0.16, 1, 8), 0x7a5560, { at: [0, 6.6, 1.5], rot: [PI / 2, 0, 0] }); return k.build(); },
  windmillSails() { const k = new Kit(); for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = Math.cos(a), s = Math.sin(a); k.add(box(0.12, 4.2, 0.1), 0x8a5a5e, { at: [-s * 2.1, c * 2.1, 0], rot: [0, 0, a] }).add(box(0.85, 3.2, 0.05), i % 2 ? 0xffffff : 0xd9b3ff, { at: [-s * 2.4 + c * 0.45, c * 2.4 + s * 0.45, 0], rot: [0, 0, a] }); } k.add(ball(0.28, 2), 0xffd23f, { glow: 0.3 }); return k.build(); },
  balloon() { const k = new Kit(), g = sph(3, 24, 18); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const q = 1 - Math.pow(-y / 3, 1.5) * 0.72; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); p.setY(i, y * 1.35); } } g.computeVertexNormals(); const A = rgb(0x8d3dff), B = rgb(0xffffff), C = rgb(0xff8fd8); k.add(g, 0xffffff, { at: [0, 6, 0], glow: 0.18, paint: (x, y, z) => { const s = Math.floor((Math.atan2(z, x) / (PI * 2) + 0.5) * 12); return s % 3 === 0 ? A : s % 3 === 1 ? B : C; } }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.add(cyl(0.02, 0.02, 1.7, 3), 0x7a5560, { at: [Math.cos(a) * 0.55, 1.4, Math.sin(a) * 0.55] }); } k.add(cyl(0.65, 0.5, 0.8, 12), 0xb87a4e, { at: [0, 0.4, 0], top: 0xd89a62 }); return k.build(); },
  hayRoll() { const k = new Kit(), g = new THREE.CylinderGeometry(0.8, 0.8, 1.1, 30, 1, true); g.rotateX(PI / 2); k.add(g, 0xe9bf5a, { paint: (x, y, z) => mix3(rgb(0xd9a63e), rgb(0xffe08c), 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 24 + z * 7)) }); for (const s of [1, -1]) { const r = new THREE.RingGeometry(0.02, 0.8, 34, 9); if (s < 0) r.rotateY(PI); k.add(r, 0xe9bf5a, { at: [0, 0, s * 0.55], paint: (x, y) => { const a = Math.atan2(y, x), q = Math.hypot(x, y); return mix3(rgb(0xc98f2e), rgb(0xffe59a), 0.5 + 0.5 * Math.sin(q * 34 - a * 2)); } }); } for (const z of [0.3, -0.3]) k.add(tor(0.81, 0.04, 6, 32), 0x8d3dff, { at: [0, 0, z], glow: 0.35 }); return k.build(); },
  haySquare() { const k = new Kit(), c = (x, y, z) => mix3(rgb(0xd9a63e), rgb(0xffe08c), 0.5 + 0.5 * Math.sin(y * 34 + x * 5)); k.add(box(1.5, 0.75, 1.0), 0xe9bf5a, { at: [0, 0.375, 0], paint: c }).add(box(1.2, 0.7, 0.9), 0xe9bf5a, { at: [0.08, 1.1, 0], rot: [0, 0.14, 0], paint: c }).add(box(0.9, 0.6, 0.8), 0xe9bf5a, { at: [-0.05, 1.74, 0], rot: [0, -0.1, 0], paint: c }); for (const x of [0.35, -0.35]) k.add(box(0.07, 0.78, 1.04), 0x8d3dff, { at: [x, 0.375, 0], glow: 0.3 }); return k.build(); },
  fenceLow() { const k = new Kit(); for (const x of [-1, 0, 1]) k.add(cyl(0.085, 0.1, 0.72, 8), 0xffffff, { at: [x * 0.78, 0.36, 0] }).add(ball(0.12, 1), 0xb06bff, { at: [x * 0.78, 0.76, 0], glow: 0.7 }); for (const y of [0.28, 0.55]) k.add(cyl(0.065, 0.065, 1.75, 8), 0xf0ddff, { at: [0, y, 0], rot: [0, 0, PI / 2] }); return k.build(); },
  pumpkin() { const k = new Kit(), s = new Sculpt(); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; s.ell([Math.cos(a) * 0.4, 0.62, Math.sin(a) * 0.4], [0.36, 0.6, 0.36], 0xff9226, { k: 0.06 }); } const a = rgb(0xf0761a), b = rgb(0xffc05a); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, clamp(ny * 0.5 + 0.4)) }); k.sculpt(s, 0.095).add(cyl(0.07, 0.12, 0.34, 6), 0x6fae5a, { at: [0.02, 1.3, 0], rot: [0, 0, 0.25] }); mark(k, [0, 0.65, 0.72], 0.3); return k.build(); },

  // ------------------------------------------------------------------ Candy Clouds
  cloud() { const k = new Kit(); k.sculpt(puff(31, 0xe3b8ff, 0xffffff, 12, 1.6, 0.8), 0.17); return k.build(); },
  cloudPink() { const k = new Kit(); k.sculpt(puff(37, 0xff9fd0, 0xfff0fa, 10, 1.4, 0.85), 0.16); return k.build(); },
  lollipop() { const k = new Kit(), g = cyl(1.05, 1.05, 0.3, 32); g.rotateX(PI / 2); k.add(cyl(0.07, 0.07, 2.6, 8), 0xffffff, { at: [0, 1.3, 0] }).add(g, 0xffffff, { at: [0, 3.3, 0], paint: (x, y, z) => { const r = Math.hypot(x, y - 3.3), a = Math.atan2(y - 3.3, x), t = Math.sin(a * 2 + r * 6.5); return t > 0.15 ? rgb(0xa24dff) : t > -0.45 ? rgb(0xffffff) : rgb(0xff6fc0); } }).add(tor(1.05, 0.15, 8, 32), 0xe2c2ff, { at: [0, 3.3, 0] }); return k.build(); },
  lollipop2() { const k = new Kit(); k.add(cyl(0.06, 0.06, 1.9, 8), 0xffffff, { at: [0, 0.95, 0] }).add(ball(0.72, 3), 0xff7fc4, { at: [0, 2.4, 0], paint: (x, y, z) => { const t = Math.sin((y - 2.4) * 8 + Math.atan2(z, x) * 2); return t > 0 ? rgb(0xff6fb8) : rgb(0xffd9f0); } }).add(tor(0.2, 0.06, 6, 14), 0x8d3dff, { at: [0, 1.72, 0.06], glow: 0.2 }); return k.build(); },
  candyCane() { const k = new Kit(), pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(0, 2.3, 0), new THREE.Vector3(0.12, 2.75, 0), new THREE.Vector3(0.5, 2.98, 0), new THREE.Vector3(0.9, 2.75, 0), new THREE.Vector3(0.98, 2.35, 0)], c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 40, 0.16, 10, false), uv = g.attributes.uv; const p = g.attributes.position, col = []; const n = g.toNonIndexed(), u2 = n.attributes.uv; let i = 0; k.add(g, 0xffffff, { paint: () => { const u = u2.getX(i), v = u2.getY(i); i++; return Math.sin((u * 15 + v) * PI * 2) > 0 ? rgb(0x9a45ff) : rgb(0xffffff); } }); k.add(ball(0.16, 1), 0xffffff, { at: [0.98, 2.35, 0] }); return k.build(); },
  gumdrop() { const k = new Kit(), g = sph(0.7, 18, 12, 0, PI * 2, 0, PI / 2); k.add(new THREE.SphereGeometry(0.7, 20, 10, 0, PI * 2, 0, PI * 0.56), 0x7dffb0, { at: [0, 0.14, 0], scale: [1, 1.25, 1], top: 0xd9ffe4, glow: 0.1 }); const r = makeRng(6); for (let i = 0; i < 40; i++) { const a = r() * 6.28, t = r() * 1.35; k.add(box(0.045, 0.045, 0.045), 0xffffff, { at: [Math.cos(a) * Math.sin(t) * 0.71, 0.14 + Math.cos(t) * 0.885, Math.sin(a) * Math.sin(t) * 0.71], rot: [a, t, 0], glow: 0.3 }); } return k.build(); },
  gumdropY() { const k = new Kit(); k.add(new THREE.SphereGeometry(0.7, 20, 10, 0, PI * 2, 0, PI * 0.56), 0xffb02e, { at: [0, 0.14, 0], scale: [1, 1.25, 1], top: 0xfff0a0, glow: 0.1 }); const r = makeRng(16); for (let i = 0; i < 34; i++) { const a = r() * 6.28, t = r() * 1.35; k.add(box(0.045, 0.045, 0.045), 0xffffff, { at: [Math.cos(a) * Math.sin(t) * 0.71, 0.14 + Math.cos(t) * 0.885, Math.sin(a) * Math.sin(t) * 0.71], rot: [a, t, 0], glow: 0.3 }); } return k.build(); },
  donut() { const k = new Kit(); k.add(tor(1.0, 0.46, 14, 32), 0xe8a860, { at: [0, 1.46, 0] }); const g = new THREE.TorusGeometry(1.0, 0.49, 12, 32); const p = g.attributes.position; k.add(g, 0xc77dff, { at: [0, 1.46, 0.045], scale: [1, 1, 0.98], glow: 0.08, paint: (x, y, z, c) => (z > 0.02 + Math.sin(Math.atan2(y - 1.46, x) * 7) * 0.09 ? rgb(0xc77dff) : rgb(0xe8a860)) }); const r = makeRng(3), cs = [0xffffff, 0xffe066, 0x7dffcf, 0xff6fb0]; for (let i = 0; i < 34; i++) { const a = r() * 6.28, q = r.range(-0.7, 0.7), R = 1 + Math.sin(q) * 0.47; k.add(new THREE.CapsuleGeometry(0.03, 0.1, 2, 5), cs[i % 4], { at: [Math.cos(a) * R, 1.46 + Math.sin(a) * R, 0.05 + Math.cos(q) * 0.49], rot: [0, 0, r() * 3], glow: 0.35 }); } return k.build(); },
  cupcake() { const k = new Kit(), s = new Sculpt(); k.add(cyl(1.25, 0.9, 1.3, 26), 0x8d3dff, { at: [0, 0.65, 0], paint: (x, y, z) => (Math.sin(Math.atan2(z, x) * 13) > 0 ? rgb(0x8d3dff) : rgb(0xd9b6ff)) }); for (let i = 0; i < 26; i++) { const t = i / 26, a = t * 19, r = 1.15 * (1 - t * 0.86); s.ell([Math.cos(a) * r * 0.62, 1.45 + t * 1.7, Math.sin(a) * r * 0.62], 0.52 * (1 - t * 0.62), 0xffd3ee, { k: 0.14 }); } s.ell([0, 1.5, 0], [1.05, 0.45, 1.05], 0xffd3ee, { k: 0.1 }); k.sculpt(s, 0.15).add(ball(0.32, 3), 0xff3b6b, { at: [0, 3.35, 0], glow: 0.35 }); return k.build(); },
  icecream() { const k = new Kit(); k.add(cone(1.0, 2.8, 20), 0xe0a050, { at: [0, 1.4, 0], rot: [PI, 0, 0], paint: (x, y, z) => { const a = Math.atan2(z, x) * 5; return Math.sin(a + y * 9) * Math.sin(a - y * 9) > 0.25 ? rgb(0xb87330) : rgb(0xf0b868); } }); const s = new Sculpt(); s.ell([0, 3.1, 0], 0.98, 0xc79bff, { k: 0.1 }).ell([0, 4.2, 0], 0.78, 0xffb3da, { k: 0.06, edge: 0.05 }).ell([0, 5.05, 0], 0.56, 0xbdf5e0, { k: 0.05, edge: 0.05 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; s.ell([Math.cos(a) * 0.85, 2.85 + Math.sin(i * 3) * 0.1, Math.sin(a) * 0.85], 0.26, 0xc79bff, { k: 0.1 }); } k.sculpt(s, 0.17); return k.build(); },
  floatIsle() { const k = new Kit(), s = new Sculpt(); s.ell([0, 0, 0], [2.6, 0.55, 2.4], 0xffd8f0, { k: 0.3 }).ell([0.3, -0.8, 0], [1.7, 1.0, 1.6], 0xc890f0, { k: 0.5 }).ell([-0.2, -1.9, 0.1], [0.8, 1.1, 0.8], 0x9a5ad8, { k: 0.5 }); const a = rgb(0x9a5ad8), b = rgb(0xffb3e0), c = rgb(0xfff2fb); s.paint = (x, y, z, nx, ny) => ({ c: ny > 0.35 ? c : mix3(a, b, clamp((y + 2.6) / 2.6)) }); k.sculpt(s, 0.26); return k.build(); },
  jelly() { const k = new Kit(), s = new Sculpt(); s.ell([0, 0.55, 0], [0.66, 0.62, 0.6], 0xff7fd0, { k: 0.1 }).ell([0, 0.2, 0], [0.72, 0.3, 0.66], 0xff7fd0, { k: 0.2 }); const a = rgb(0xe04aa8), b = rgb(0xffc6ea); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, clamp(ny * 0.5 + 0.5)), glow: 0.18 }); k.sculpt(s, 0.1); mark(k, [0, 0.62, 0.57], 0.27); return k.build(); },
  /** A little fence of candy sticks. Dark colours, so that it can never be mistaken for a painted line. */
  wafer() { const k = new Kit(), A = rgb(0x5a16c8), W = rgb(0xffffff), M = rgb(0xe0187c); for (const x of [-0.8, 0, 0.8]) k.add(cyl(0.105, 0.105, 0.78, 12), 0x5a16c8, { at: [x, 0.39, 0], paint: (px, y, z) => (Math.sin(y * 24 + Math.atan2(z, px - x) * 1) > 0.25 ? W : A) }).add(ball(0.15, 2), 0xffb800, { at: [x, 0.84, 0], glow: 0.55 }); for (const y of [0.3, 0.6]) k.add(cyl(0.085, 0.085, 1.8, 12), 0xe0187c, { at: [0, y, 0], rot: [0, 0, PI / 2], glow: 0.12, paint: () => M }); return k.build(); },
  gumTower() { const k = new Kit(), cs = [0xf0308f, 0x7a2cf0, 0xffb800], tops = [0xff7ac0, 0xa56bff, 0xffe27a]; for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.72 - i * 0.12, 20, 10, 0, PI * 2, 0, PI * 0.6), cs[i], { at: [0, 0.2 + i * 0.68, 0], scale: [1, 1.1, 1], top: tops[i], glow: 0.12 }); return k.build(); },
  gobstopper() { const k = new Kit(), cs = [0xff5fb4, 0xffffff, 0x9a45ff, 0xffe066].map(rgb); k.add(ball(0.85, 4), 0xffffff, { paint: (x, y, z) => cs[Math.floor((x * 1.1 + 2.2) * 2.4) % 4] }); return k.build(); },

  // ------------------------------------------------------------------ Firefly Jungle
  jungleTree() { const k = new Kit(), s = new Sculpt(); s.cap([0, 0, 0], [0.2, 5, 0], 0.75, 0.5, 0x4b3560, { k: 0.3 }).cap([0.2, 5, 0], [-0.3, 10, 0.2], 0.5, 0.36, 0x4b3560, { k: 0.2 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; s.cap([Math.cos(a) * 0.3, 1.3, Math.sin(a) * 0.3], [Math.cos(a) * 1.5, -0.1, Math.sin(a) * 1.5], 0.32, 0.16, 0x4b3560, { k: 0.3 }); } const a = rgb(0x2b2048), b = rgb(0x7a5a9e), m = rgb(0x2fae8a); s.paint = (x, y, z, nx, ny, nz) => ({ c: mix3(mix3(a, b, clamp(y / 9 + 0.15 * Math.sin(y * 9 + x * 4))), m, clamp(ny * 1.4) * 0.8) }); k.sculpt(s, 0.27); for (let i = 0; i < 6; i++) k.sculpt(puff(50 + i, 0x14614e, 0x4fd6a0, 7, 1.9, 1.0), 0.34, { at: [Math.cos(i * 2.1) * 1.7 - 0.2, 9.4 + (i % 3) * 0.9, Math.sin(i * 2.1) * 1.7], sway: 0.3 }); for (let i = 0; i < 7; i++) { const q = i * 0.9; k.add(cyl(0.025, 0.02, 3 + (i % 3), 4), 0x3a9a74, { at: [Math.cos(q) * 2.2, 7.8 - (i % 3) * 0.5, Math.sin(q) * 2.2], sway: 0.5 }).add(ball(0.09, 1), i % 2 ? 0xff9bea : 0x9bffd8, { at: [Math.cos(q) * 2.2, 6.3 - (i % 3), Math.sin(q) * 2.2], sway: 0.5, glow: 1.6 }); } return k.build(); },
  mushroom() { const k = new Kit(); k.add(cyl(0.1, 0.17, 0.9, 9), 0xe6d6ff, { at: [0, 0.45, 0], glow: 0.35 }).add(new THREE.SphereGeometry(0.55, 20, 9, 0, PI * 2, 0, PI * 0.52), 0xa24dff, { at: [0, 0.78, 0], scale: [1, 0.72, 1], top: 0xff8bf0, glow: 0.9 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.25 + (i % 4) * 0.28; k.add(sph(0.065, 6, 4), 0xffffff, { at: [Math.cos(a) * Math.sin(t) * 0.55, 0.78 + Math.cos(t) * 0.4, Math.sin(a) * Math.sin(t) * 0.55], glow: 1.4 }); } return k.build(); },
  mushrooms() { const k = new Kit(); const one = (x, z, s, c, t) => k.add(cyl(0.05 * s, 0.08 * s, 0.5 * s, 7), 0xdff5ff, { at: [x, 0.25 * s, z], glow: 0.4 }).add(new THREE.SphereGeometry(0.26 * s, 14, 7, 0, PI * 2, 0, PI * 0.55), c, { at: [x, 0.44 * s, z], scale: [1, 0.9, 1], top: t, glow: 1.1 }); one(0, 0, 1.1, 0x23c9b0, 0xa8ffe8); one(0.34, 0.12, 0.75, 0x3c9bff, 0xc2f0ff); one(-0.25, 0.22, 0.6, 0x23c9b0, 0xa8ffe8); one(0.1, -0.3, 0.5, 0x3c9bff, 0xc2f0ff); return k.build(); },
  fern() { const k = new Kit(); for (let i = 0; i < 9; i++) k.add(blade(1.15 + (i % 3) * 0.25, 0.13, 1.0, 4), 0x146b52, { rot: [0.25, i * 0.7, 0], top: 0x62e0a0, sway: 0.7 }); return k.build(1.1); },
  bigLeaf() { const k = new Kit(); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.add(blade(1.5, 0.42, 0.9, 5), 0x0f5a55, { rot: [0.35, a, 0], top: 0x7b5ce0, sway: 0.6 }); } k.add(ball(0.12, 1), 0xffa8f0, { at: [0, 0.75, 0], glow: 1.6 }).add(stem(0.75, 0.03, 0), 0x2fae8a); return k.build(1.3); },
  glowGrass() { const k = new Kit(); for (let i = 0; i < 8; i++) k.add(blade(0.4 + (i % 3) * 0.14, 0.03, 0.6, 2), 0x0f6a5a, { rot: [0, i * 0.8, 0], at: [Math.cos(i * 2.4) * 0.1, 0, Math.sin(i * 2.4) * 0.1], top: 0x7dffd0, glowTop: 0.55, sway: 0.9 }); return k.build(0.55); },
  ruin() { const k = new Kit(); k.add(box(1.5, 0.45, 1.5), 0x6d6488, { at: [0, 0.22, 0] }).add(cyl(0.5, 0.58, 3.2, 10), 0x8a80a8, { at: [0, 2.0, 0], top: 0xa79cc4 }).add(box(1.35, 0.4, 1.35), 0x7d7398, { at: [0, 3.75, 0] }); for (let i = 0; i < 3; i++) k.add(tor(0.56, 0.045, 5, 18), 0x7dffd8, { at: [0, 1.1 + i * 0.85, 0], rot: [PI / 2, 0, 0], glow: 1.1 }); k.sculpt(puff(63, 0x1c6b52, 0x5fdca0, 5, 0.75, 0.4), 0.16, { at: [0.1, 3.95, 0] }); return k.build(); },
  logLow() { const k = new Kit(); k.add(cyl(0.3, 0.34, 1.8, 14), 0x6a4a5e, { at: [0, 0.32, 0], rot: [0, 0, PI / 2], paint: (x, y, z) => (Math.abs(x) > 0.88 ? mix3(rgb(0xe0b890), rgb(0xb88868), 0.5 + 0.5 * Math.sin(Math.hypot(y - 0.32, z) * 50)) : mix3(rgb(0x54384c), rgb(0x8a6478), 0.5 + 0.5 * Math.sin(Math.atan2(z, y - 0.32) * 9 + x * 3))) }); k.sculpt(puff(71, 0x1f8a62, 0x8df0a8, 6, 0.62, 0.18), 0.1, { at: [0.1, 0.55, 0] }); for (const [x, c] of [[-0.55, 0xff9bea], [0.6, 0x9bffe0]]) k.add(cyl(0.03, 0.04, 0.2, 6), 0xe6d6ff, { at: [x, 0.68, 0.05], glow: 0.4 }).add(sph(0.11, 10, 6), c, { at: [x, 0.78, 0.05], scale: [1, 0.7, 1], glow: 1.3 }); return k.build(); },
  totem() { const k = new Kit(), s = new Sculpt(); for (let i = 0; i < 3; i++) s.ell([0, 0.45 + i * 0.68, 0], [0.56 - i * 0.05, 0.42, 0.5 - i * 0.04], [0x7b6fa0, 0x9187b8, 0x7b6fa0][i], { k: 0.07 }); k.sculpt(s, 0.095); for (let i = 0; i < 3; i++) for (const x of [1, -1]) k.add(sph(0.085, 8, 6), 0x7dffd8, { at: [x * 0.19, 0.52 + i * 0.68, 0.47 - i * 0.045], scale: [1, i === 1 ? 0.5 : 1, 0.6], glow: 1.8 }); for (let i = 0; i < 3; i++) k.add(box(0.26, 0.05, 0.06), 0x7dffd8, { at: [0, 0.32 + i * 0.68, 0.5 - i * 0.045], glow: 1.2 }); return k.build(); },
  clayPot() { const k = new Kit(), pts = [[0.01, 0], [0.38, 0.02], [0.62, 0.35], [0.66, 0.7], [0.48, 1.02], [0.34, 1.12], [0.42, 1.24], [0.4, 1.26], [0.3, 1.14]].map(([x, y]) => new THREE.Vector2(x, y)); k.add(new THREE.LatheGeometry(pts, 22), 0xd9825a, { paint: (x, y) => (y > 0.5 && y < 0.56 ? rgb(0xffe0b0) : y > 0.84 && y < 0.9 ? rgb(0x7dffd8) : mix3(rgb(0xb35f48), rgb(0xf0a878), clamp(y))) }); mark(k, [0, 0.68, 0.64], 0.25); return k.build(); },
  coconut() { const k = new Kit(); k.add(ball(0.8, 4), 0x7a5546, { paint: (x, y, z) => mix3(rgb(0x5a3a38), rgb(0xa87a5a), 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 14 + y * 5)) }); for (const [a, b] of [[0.2, 0.1], [-0.18, 0.12], [0, -0.2]]) k.add(sph(0.11, 8, 6), 0x2a1a22, { at: [a, b + 0.1, 0.76] }); return k.build(); },

  // ------------------------------------------------------------------ Coral Reef
  coralTree() { const k = new Kit(), s = new Sculpt(), r = makeRng(12); const grow = (p, d, len, rad, n) => { const q = p.map((v, i) => v + d[i] * len); s.cap(p, q, rad, rad * 0.74, 0xff6f91, { k: 0.05 }); if (n > 0) for (let i = 0; i < (n > 1 ? 3 : 2); i++) { const a = r() * 6.28, e = [d[0] + Math.cos(a) * 0.75, d[1] * 0.8 + 0.25, d[2] + Math.sin(a) * 0.75], l = Math.hypot(...e); grow(q, e.map((v) => v / l), len * 0.74, rad * 0.74, n - 1); } }; grow([0, 0, 0], [0, 1, 0], 0.62, 0.19, 3); const a = rgb(0xd63f8f), b = rgb(0xffc3d8); s.paint = (x, y) => ({ c: mix3(a, b, clamp(y / 1.9)), glow: clamp(y / 2) * 0.35 }); k.sculpt(s, 0.095); return k.build(); },
  coralTube() { const k = new Kit(), r = makeRng(7); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = i * 0.09, h = r.range(0.6, 1.5), q = r.range(0.12, 0.2); const x = Math.cos(a) * d, z = Math.sin(a) * d; k.add(cyl(q, q * 0.75, h, 10, true), 0x7a3df0, { at: [x, h / 2, z], rot: [z * 0.3, 0, -x * 0.3], top: 0xd9a8ff }).add(tor(q, 0.035, 6, 12), 0xffe0ff, { at: [x * 1.12, h, z * 1.12], rot: [PI / 2, 0, 0], glow: 0.9 }).add(new THREE.CircleGeometry(q, 10), 0x3a1470, { at: [x * 1.1, h - 0.06, z * 1.1], rot: [-PI / 2, 0, 0] }); } return k.build(); },
  coralFan() { const k = new Kit(), g = new THREE.CircleGeometry(1.1, 26, 0.35, PI - 0.7); k.add(g, 0xffa03d, { at: [0, 0.05, 0], paint: (x, y) => { const a = Math.atan2(y, x) * 22, r = Math.hypot(x, y) * 14; return Math.sin(a) > 0.1 || Math.sin(r) > 0.5 ? rgb(0xffb74d) : rgb(0xc94f6d); }, sway: 0.6, glow: 0.15 }).add(cyl(0.06, 0.1, 0.35, 6), 0xc94f6d, { at: [0, 0.15, 0] }); return k.build(1.1); },
  brainCoral() { const k = new Kit(); k.add(new THREE.SphereGeometry(0.75, 26, 14, 0, PI * 2, 0, PI * 0.55), 0x3fd6b8, { at: [0, 0.05, 0], scale: [1.1, 0.85, 1], paint: (x, y, z) => { const t = Math.sin(x * 11 + Math.sin(z * 7) * 2) * Math.sin(z * 11 + Math.sin(x * 6) * 2); return mix3(rgb(0x1f8f8a), rgb(0x9dffe0), smooth(-0.3, 0.3, t)); }, glow: 0.12 }); return k.build(); },
  kelp() { const k = new Kit(); for (let j = 0; j < 4; j++) { const x = Math.cos(j * 1.7) * 0.28, z = Math.sin(j * 1.7) * 0.28, h = 4.4 + j * 0.7; for (let i = 0; i < 9; i++) { const y = i / 9 * h; k.add(blade(0.95, 0.12, 0.5, 2), 0x1f7a52, { at: [x, y, z], rot: [0.5, i * 2.1 + j, 0], top: 0xa0e06a, sway: 2.4 }); } k.add(stem(h, 0.03, 0.2), 0x2b8a5a, { at: [x, 0, z], sway: 2.4 }); } return k.build(5); },
  anemone() { const k = new Kit(); k.add(cyl(0.3, 0.36, 0.3, 14), 0xb05ad8, { at: [0, 0.15, 0] }); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 0.32, g = new THREE.CapsuleGeometry(0.036, 0.34, 2, 5); k.add(g, 0xb0359e, { at: [Math.cos(a) * d * 1.25, 0.46 - d * 0.25, Math.sin(a) * d * 1.25], rot: [Math.sin(a) * d * 1.8, 0, -Math.cos(a) * d * 1.8], top: 0xffa6ea, glowTop: 0.5, sway: 0.7 }); } return k.build(0.7); },
  seaRock() { const k = new Kit(), s = new Sculpt(), r = makeRng(19); for (let i = 0; i < 6; i++) s.ell([r.range(-0.6, 0.6), r.range(0, 0.6), r.range(-0.6, 0.6)], [r.range(0.5, 0.9), r.range(0.4, 0.8), r.range(0.5, 0.9)], 0x6a5fa8, { k: 0.15 }); const a = rgb(0x3c3a86), b = rgb(0xb79ae8); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, clamp(ny * 0.5 + 0.35)) }); k.sculpt(s, 0.17); return k.build(); },
  shellBig() { const k = new Kit(); for (const t of [1, -1]) { const g = new THREE.SphereGeometry(0.62, 24, 8, 0, PI * 2, 0, PI / 2); k.add(g, 0xffc9e6, { at: [0, 0.35, t < 0 ? 0 : -0.12], rot: t > 0 ? [-0.7, 0, 0] : [PI, 0, 0], scale: [1, 0.45, 1], paint: (x, y, z) => (Math.sin(Math.atan2(x, z) * 14) > 0 ? rgb(0xffb0dc) : rgb(0xfff0fa)) }); } k.add(ball(0.2, 3), 0xffffff, { at: [0, 0.42, 0.12], glow: 0.9 }); return k.build(); },
  whale() { const k = new Kit(), s = new Sculpt(); s.ell([0, 0, 0.6], [2.0, 1.75, 3.6], 0x5b6fd8, { k: 0.5 }).cap([0, 0.1, -2.4], [0, 0.5, -6], 1.05, 0.35, 0x5b6fd8, { k: 0.8 }).ell([0, -0.55, 1.0], [1.65, 1.35, 3.2], 0xe6e4ff, { k: 0.1, edge: 0.1 }); for (const x of [1, -1]) { s.ell([x * 1.25, 0.6, -6.5], [1.3, 0.14, 0.65], 0x5b6fd8, { k: 0.3, rot: [0, x * 0.5, 0] }).ell([x * 2.4, -0.8, 1.2], [1.35, 0.16, 0.65], 0x5b6fd8, { k: 0.3, rot: [0, x * 0.6, x * -0.35] }); k.add(ball(0.16, 2), 0x140a2e, { at: [x * 1.83, 0.05, 2.5] }).add(ball(0.05, 1), 0xffffff, { at: [x * 1.96, 0.12, 2.58], glow: 1 }); } k.sculpt(s, 0.34); return k.build(); },
  urchin() { const k = new Kit(), r = makeRng(2); k.add(ball(0.34, 2), 0x5b21b0, { at: [0, 0.34, 0], glow: 0.2 }); for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 46 * 1.75, q = Math.sqrt(1 - y * y), a = i * 2.4, v = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); k.add(cone(0.035, 0.42, 4), 0x8d3dff, { at: [v.x * 0.5, 0.34 + v.y * 0.5, v.z * 0.5], rot: [e.x, e.y, e.z], top: 0xffa8f8, glowTop: 0.8 }); } return k.build(); },
  urchinRow() { const k = new Kit(), g = PROPS.urchin(); const n = g.attributes; for (const x of [-0.6, 0.02, 0.62]) { const c = g.clone(); c.scale(0.86, 0.86, 0.86); c.translate(x, 0, 0); k.parts.push({ g: c, keep: true, sway: 0 }); } return k.build(); },
  barrel() { const k = new Kit(), pts = [[0.01, 0], [0.44, 0], [0.58, 0.4], [0.6, 0.62], [0.58, 0.84], [0.44, 1.24], [0.01, 1.24]].map(([x, y]) => new THREE.Vector2(x, y)); k.add(new THREE.LatheGeometry(pts, 20), 0xb87a55, { paint: (x, y, z) => (Math.sin(Math.atan2(z, x) * 10) > 0.93 ? rgb(0x7a4a40) : mix3(rgb(0xa0644a), rgb(0xd9a070), clamp(y / 1.2))) }); for (const y of [0.24, 1.0]) k.add(tor(0.54, 0.05, 6, 22), 0xffd76a, { at: [0, y, 0], rot: [PI / 2, 0, 0], glow: 0.15 }); mark(k, [0, 0.62, 0.61], 0.25); return k.build(); },
  shellRoll() { const k = new Kit(); k.add(ball(0.8, 4), 0xffb0dc, { scale: [0.86, 1, 1], paint: (x, y, z) => (Math.sin(Math.atan2(y, z) * 9 + Math.abs(x) * 3) > 0 ? rgb(0xff9ad2) : rgb(0xfff0fa)) }); return k.build(); },

  // ------------------------------------------------------------------ Aurora Snowfield
  pine() { const k = new Kit(); k.add(cyl(0.16, 0.24, 1.0, 8), 0x5a4058, { at: [0, 0.5, 0] }); for (let i = 0; i < 4; i++) { const r = 1.45 - i * 0.31, y = 1.35 + i * 0.95, g = new THREE.ConeGeometry(r, 1.55, 14, 3); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const a = Math.atan2(p.getZ(j), p.getX(j)), q = 1 + Math.sin(a * 7) * 0.1 * clamp(0.7 - p.getY(j)); p.setX(j, p.getX(j) * q); p.setZ(j, p.getZ(j) * q); if (p.getY(j) < -0.7) p.setY(j, p.getY(j) - 0.12 + Math.sin(a * 7) * 0.1); } g.computeVertexNormals(); k.add(g, 0x2f6f8a, { at: [0, y, 0], paint: (x, yy, z) => mix3(rgb(0x2a5f88), rgb(0xf4f0ff), smooth(0.05, 0.75, (yy - y + 0.75) / 1.5 + Math.sin(Math.atan2(z, x) * 5 + i) * 0.13)) }); } k.add(star(0.22, 0.06), 0xfff0a0, { at: [0, 5.0, -0.03], glow: 1.8 }); return k.build(); },
  pinePlain() { const k = new Kit(); k.add(cyl(0.12, 0.18, 0.7, 7), 0x5a4058, { at: [0, 0.35, 0] }); for (let i = 0; i < 3; i++) { const y = 1.05 + i * 0.85; k.add(new THREE.ConeGeometry(1.1 - i * 0.3, 1.35, 11, 2), 0x35708f, { at: [0, y, 0], paint: (x, yy, z) => mix3(rgb(0x2f5f90), rgb(0xf4f0ff), smooth(0.1, 0.8, (yy - y + 0.67) / 1.35)) }); } return k.build(); },
  iceCrystal() { const k = new Kit(), r = makeRng(4); for (let i = 0; i < 6; i++) { const h = r.range(0.7, 2.1), a = i * 1.1, t = i ? 0.35 : 0; k.add(new THREE.CylinderGeometry(0.0, 0.2, h * 0.35, 6), 0xb48cff, { at: [Math.sin(a) * t * h * 0.95, h * 0.95 * Math.cos(t) + h * 0.05, Math.cos(a) * t * h * 0.95], rot: [Math.cos(a) * t, 0, -Math.sin(a) * t], top: 0xffffff, flat: true, glow: 0.7 }).add(new THREE.CylinderGeometry(0.2, 0.15, h * 0.8, 6), 0x7a5cff, { at: [Math.sin(a) * t * h * 0.38, h * 0.4, Math.cos(a) * t * h * 0.38], rot: [Math.cos(a) * t, 0, -Math.sin(a) * t], top: 0xb48cff, flat: true, glow: 0.45 }); } return k.build(); },
  snowRock() { const k = new Kit(), s = new Sculpt(), r = makeRng(23); for (let i = 0; i < 5; i++) s.ell([r.range(-0.6, 0.6), r.range(0, 0.45), r.range(-0.5, 0.5)], [r.range(0.5, 0.8), r.range(0.35, 0.6), r.range(0.5, 0.8)], 0x8f8ac8, { k: 0.12 }); const a = rgb(0x6660b0), b = rgb(0xffffff); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, smooth(0.15, 0.55, ny)) }); k.sculpt(s, 0.15); return k.build(); },
  igloo() { const k = new Kit(); k.add(new THREE.SphereGeometry(2.3, 28, 14, 0, PI * 2, 0, PI / 2), 0xf4f0ff, { paint: (x, y, z) => { const row = Math.floor(y / 0.42), a = Math.atan2(z, x) * 5 + (row & 1) * 0.5 * PI; const e = Math.abs(y / 0.42 - row - 0.5) > 0.43 || Math.abs(Math.sin(a)) < 0.12; return e ? rgb(0xa9b4f0) : rgb(0xf6f3ff); } }).add(cyl(0.95, 0.95, 1.5, 18, true), 0xe6e4ff, { at: [0, 0.35, 2.3], rot: [PI / 2, 0, 0] }).add(new THREE.CircleGeometry(0.85, 18), 0xffb84d, { at: [0, 0.35, 2.2], glow: 1.5 }); return k.build(); },
  lantern() { const k = new Kit(); k.add(cyl(0.05, 0.07, 2.2, 7), 0x5a4a7a, { at: [0, 1.1, 0] }).add(cyl(0.035, 0.035, 0.6, 6), 0x5a4a7a, { at: [0.25, 2.15, 0], rot: [0, 0, PI / 2] }).add(sph(0.2, 12, 9), 0xffc86b, { at: [0.5, 1.85, 0], scale: [1, 1.2, 1], glow: 2.2 }).add(cone(0.24, 0.16, 10), 0x8d3dff, { at: [0.5, 2.12, 0] }); return k.build(); },
  iceBlocks() { const k = new Kit(); /* deep blue under white snow, or nobody sees them on the pale path */ for (let i = 0; i < 3; i++) { const h = 0.44 + (i % 2) * 0.06, x = (i - 1) * 0.6, z = (i % 2) * 0.05, rot = [0, (i - 1) * 0.12, 0]; k.add(box(0.56, h, 0.62), 0x22128c, { at: [x, h / 2, z], rot, top: 0x4a2fd8, glow: 0.1 }).add(box(0.62, 0.14, 0.68), 0xffffff, { at: [x, h + 0.06, z], rot, glow: 0.15 }); } return k.build(); },
  icePillar() { const k = new Kit(); k.add(cyl(0.42, 0.62, 1.5, 6), 0x7a6cf0, { at: [0, 0.75, 0], top: 0xc9b8ff, flat: true, glow: 0.35 }).add(new THREE.ConeGeometry(0.42, 0.9, 6), 0xc9b8ff, { at: [0, 1.95, 0], top: 0xffffff, flat: true, glow: 0.6 }).add(cyl(0.2, 0.3, 0.9, 6), 0x7a6cf0, { at: [0.5, 0.45, 0.2], rot: [0, 0, -0.2], top: 0xd8c8ff, flat: true, glow: 0.4 }); return k.build(); },
  snowman() { const k = new Kit(); k.add(ball(0.55, 3), 0xffffff, { at: [0, 0.48, 0] }).add(ball(0.4, 3), 0xffffff, { at: [0, 1.18, 0] }).add(cone(0.055, 0.3, 7), 0xff8a2a, { at: [0, 1.2, 0.5], rot: [PI / 2, 0, 0] }).add(cyl(0.26, 0.28, 0.3, 14), 0x8d3dff, { at: [0, 1.66, 0], glow: 0.2 }).add(cyl(0.42, 0.42, 0.05, 16), 0x8d3dff, { at: [0, 1.52, 0], glow: 0.2 }).add(tor(0.33, 0.07, 7, 18), 0xff5fb4, { at: [0, 0.92, 0], rot: [PI / 2, 0, 0], glow: 0.2 }); for (const x of [1, -1]) k.add(sph(0.045, 8, 6), 0x1b1226, { at: [x * 0.13, 1.29, 0.36] }).add(cyl(0.02, 0.03, 0.6, 5), 0x6a4a4a, { at: [x * 0.6, 0.85, 0], rot: [0, 0, -x * 1.0] }); mark(k, [0, 0.5, 0.52], 0.25); return k.build(); },
  snowball() { const k = new Kit(), s = new Sculpt(), r = makeRng(9); s.ell([0, 0, 0], 0.78, 0xffffff, { k: 0.05 }); for (let i = 0; i < 16; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); s.ell([v.x * 0.64, v.y * 0.64, v.z * 0.64], 0.24, 0xe9e4ff, { k: 0.12 }); } k.sculpt(s, 0.12); return k.build(); },

  // ------------------------------------------------------------------ Moon Stadium
  moonRock() { const k = new Kit(), g = new THREE.IcosahedronGeometry(0.9, 1), p = g.attributes.position, r = makeRng(33); const seen = new Map(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(key)) seen.set(key, r.range(0.75, 1.15)); const q = seen.get(key); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * 0.8, p.getZ(i) * q); } k.add(g, 0x5a5088, { at: [0, 0.3, 0], flat: true, top: 0xa79ad0 }); return k.build(); },
  crystalBig() { const k = new Kit(), r = makeRng(14); for (let i = 0; i < 7; i++) { const h = i ? r.range(0.9, 2.2) : 3.2, a = i * 0.95, t = i ? r.range(0.25, 0.6) : 0, q = i ? 0.24 : 0.42, c = i % 2 ? [0x3fd0ff, 0xd0ffff] : [0x9a3dff, 0xf0b8ff]; const bx = Math.sin(a) * (i ? 0.3 : 0), bz = Math.cos(a) * (i ? 0.3 : 0); const at = (d) => [bx + Math.sin(a) * Math.sin(t) * d, Math.cos(t) * d, bz + Math.cos(a) * Math.sin(t) * d], rot = [Math.cos(a) * t, 0, -Math.sin(a) * t]; k.add(cyl(q, q * 0.7, h * 0.8, 6), c[0], { at: at(h * 0.4), rot, top: c[1], flat: true, glow: 0.75 }).add(new THREE.ConeGeometry(q, h * 0.3, 6), c[1], { at: at(h * 0.95), rot, flat: true, glow: 1.0 }); } return k.build(); },
  lightMast() { const k = new Kit(); k.add(cyl(0.14, 0.24, 9, 8), 0x6d64a0, { at: [0, 4.5, 0], top: 0xa79ad8 }).add(box(3.0, 1.5, 0.3), 0x4a4280, { at: [0, 9.5, 0], rot: [0.25, 0, 0] }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.add(cyl(0.27, 0.27, 0.12, 14), 0xffffff, { at: [(i - 1.5) * 0.7, 9.2 + j * 0.62, 0.2 + (0.5 - j) * -0.0 + (j ? 0.12 : -0.03) * -1], rot: [PI / 2 + 0.25, 0, 0], glow: 2.6 }); return k.build(); },
  dome() { const k = new Kit(); k.add(new THREE.SphereGeometry(3, 26, 12, 0, PI * 2, 0, PI / 2), 0x8f7ae0, { glow: 0.12, paint: (x, y, z) => { const a = Math.atan2(z, x); return Math.abs(Math.sin(a * 6)) < 0.08 || Math.abs(((y / 0.8) % 1) - 0.5) > 0.46 ? rgb(0xffffff) : rgb(0x6f56d0); } }).add(tor(3.05, 0.16, 8, 40), 0x7de8ff, { at: [0, 0.15, 0], rot: [PI / 2, 0, 0], glow: 1.4 }).add(ball(0.3, 2), 0xff6fd0, { at: [0, 3.2, 0], glow: 1.8 }); return k.build(); },
  rocket() { const k = new Kit(), pts = [[0.01, 6.2], [0.5, 5.2], [0.85, 3.8], [0.95, 2.4], [0.8, 0.9], [0.55, 0.5], [0.01, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(); k.add(new THREE.LatheGeometry(pts, 22), 0xffffff, { paint: (x, y) => (y > 4.7 ? rgb(0x8d3dff) : y > 1.3 && y < 1.6 ? rgb(0xff6fc0) : rgb(0xf6f0ff)) }).add(sph(0.36), 0x7de8ff, { at: [0, 3.6, 0.72], scale: [1, 1, 0.4], glow: 1.0 }).add(tor(0.36, 0.07, 6, 18), 0x8d3dff, { at: [0, 3.6, 0.8] }); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28; k.add(box(0.12, 1.5, 0.9), 0x8d3dff, { at: [Math.sin(a) * 1.0, 0.75, Math.cos(a) * 1.0], rot: [0, a, 0] }); } return k.build(); },
  moonFlag() { const k = new Kit(); k.add(cyl(0.035, 0.035, 2.3, 6), 0xd8d0ff, { at: [0, 1.15, 0] }).add(box(1.15, 0.7, 0.03), 0x8d3dff, { at: [0.6, 1.9, 0], glow: 0.5 }).add(star(0.2, 0.02), 0xffffff, { at: [0.6, 1.9, 0.02], glow: 1.0 }); return k.build(); },
  energyBar() { const k = new Kit(); for (const x of [1, -1]) k.add(cyl(0.13, 0.17, 0.75, 10), 0x5a4f96, { at: [x * 0.82, 0.37, 0], top: 0x9a8ed0 }).add(ball(0.15, 2), 0xff7ae0, { at: [x * 0.82, 0.82, 0], glow: 1.7 }); for (const y of [0.3, 0.58]) k.add(cyl(0.045, 0.045, 1.6, 8), 0xff7ae0, { at: [0, y, 0], rot: [0, 0, PI / 2], glow: 2.0 }); return k.build(); },
  meteor() { const k = new Kit(), s = new Sculpt(), r = makeRng(41); s.ell([0, 0.85, 0], [0.72, 0.85, 0.68], 0x6a5fa0, { k: 0.1 }); for (let i = 0; i < 9; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.4, r() - 0.5).normalize(); s.ell([v.x * 0.78, 0.85 + v.y * 0.86, v.z * 0.74], 0.24, 0x4a3f80, { cut: true, k: 0.06 }); } const a = rgb(0x463c7c), b = rgb(0xb0a2e0); s.paint = (x, y, z, nx, ny) => ({ c: mix3(a, b, clamp(ny * 0.5 + 0.45)) }); k.sculpt(s, 0.1); for (let i = 0; i < 7; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.2).normalize(); k.add(new THREE.OctahedronGeometry(0.13, 0), 0xc77dff, { at: [v.x * 0.72, 0.85 + v.y * 0.82, v.z * 0.68], glow: 1.5 }); } return k.build(); },
  crystalPod() { const k = new Kit(); k.add(cyl(0.5, 0.62, 0.3, 14), 0x5a4f96, { at: [0, 0.15, 0] }).add(sph(0.56, 20, 14), 0x7dd8ff, { at: [0, 0.8, 0], scale: [1, 1.12, 1], top: 0xe8fbff, glow: 0.35 }).add(tor(0.5, 0.06, 6, 22), 0xffffff, { at: [0, 0.34, 0], rot: [PI / 2, 0, 0], glow: 1.0 }).add(cyl(0.2, 0.32, 0.16, 12), 0x5a4f96, { at: [0, 1.45, 0] }); mark(k, [0, 0.82, 0.58], 0.26); return k.build(); },
  meteorBall() { const k = new Kit(), s = new Sculpt(), r = makeRng(47); s.ell([0, 0, 0], 0.8, 0x7a5cc0, { k: 0.1 }); for (let i = 0; i < 9; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); s.ell([v.x * 0.86, v.y * 0.86, v.z * 0.86], 0.26, 0x000000, { cut: true, k: 0.05 }); } k.sculpt(s, 0.11); for (let i = 0; i < 10; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); k.add(ball(0.09, 1), 0xff9bea, { at: [v.x * 0.76, v.y * 0.76, v.z * 0.76], glow: 1.7 }); } return k.build(); },
};

const cache = new Map();
function prop(name) { if (!cache.has(name)) cache.set(name, PROPS[name]()); return cache.get(name); }
return { PROPS, prop };
})();

// ---------------------------------------------------------------- game/stage.js
PARTS_['game/stage.js'] = (() => {
// Everything that moves inside a world: captain, ball, animals, bubbles, soft shadows and particles.
const { THREE, clamp, damp } = PARTS_['core/util.js'];
const { U } = PARTS_['core/materials.js'];
const { Particles } = PARTS_['core/particles.js'];
const { Critters } = PARTS_['actors/critters.js'];
const { Ball } = PARTS_['actors/ball.js'];
const { prop } = PARTS_['world/props.js'];
const { shiny } = PARTS_['core/materials.js'];

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Soft round shadows that keep feet on the ground at every graphics level. */
class Blobs {
  constructor(scene, n = 90) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uA: { value: 0.4 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uA; void main(){ float r = dot(v,v); gl_FragColor = vec4(.1,.03,.22,exp(-r*3.2)*uA*(1.-smoothstep(.7,1.,r))); }' });
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.n = n; scene.add(this.mesh);
  }
  begin() { this.mesh.count = 0; }
  put(p, r, h = 0) { const i = this.mesh.count; if (i >= this.n) return; const k = r * 2 * (1 - clamp(h * 0.16, 0, 0.6)); M.makeScale(k, 1, k).setPosition(p.x, p.y + 0.045, p.z); this.mesh.setMatrixAt(i, M); this.mesh.count = i + 1; }
  end() { this.mesh.instanceMatrix.needsUpdate = true; }
}

/** Shimmering bubbles that hold the trapped animals. */
class Bubbles {
  constructor(scene, edge = 0, n = 40) {                // edge: how dark the outline is, for worlds with a pale sky
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending, uniforms: { uTime: U.uTime, tNoise: U.tNoise, uEdge: { value: edge } },
      vertexShader: 'uniform float uTime; varying vec3 n, v, w; varying float vA; void main(){ vec3 p = position; float ph = instanceMatrix[3].x*.7+instanceMatrix[3].z; p *= 1.+.035*sin(uTime*3.+p.y*4.+ph)+.03*cos(uTime*2.3+p.x*5.+ph); vec4 q = modelMatrix*instanceMatrix*vec4(p,1.); w = q.xyz; n = normalize(mat3(instanceMatrix)*normal); v = normalize(cameraPosition-q.xyz); gl_Position = projectionMatrix*viewMatrix*q; }',
      fragmentShader: `uniform float uTime, uEdge; uniform sampler2D tNoise; varying vec3 n, v, w; void main(){ float d = clamp(dot(n,v),0.,1.); float f = pow(1.-d,2.2); float fl = texture2D(tNoise,n.xy*.35+uTime*.03).r*2.+d*1.6; vec3 ir = .5+.5*cos(6.283*(fl+vec3(0.,.33,.67))); vec3 c = mix(vec3(.72,.42,1.),ir,.55); float s = pow(max(dot(n,normalize(vec3(-.4,.8,.35))),0.),38.)+.5*pow(max(dot(n,normalize(vec3(.5,-.4,.6))),0.),24.);
        float e = smoothstep(.55,.95,1.-d)*uEdge; vec3 o = mix(c*(f*1.5+.12), vec3(.3,.05,.85), e*.85)+vec3(s*1.5); gl_FragColor = vec4(o, clamp(f*.85+.13+s+e*.6,0.,1.)); }`,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 30, 22), m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.n = n; scene.add(this.mesh);
  }
  begin() { this.mesh.count = 0; }
  put(p, r) { const i = this.mesh.count; if (i >= this.n) return; M.makeScale(r, r, r).setPosition(p); this.mesh.setMatrixAt(i, M); this.mesh.count = i + 1; }
  end() { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = this.mesh.count > 0; }
}

/** The ring that shows what a kick will hit. */
class Target {
  constructor(scene) {
    // Drawn with a dark outline so that white and gold stand out in front of clouds and snow as well as at night.
    this.on = null; this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, uniforms: { uTime: U.uTime, uA: { value: 0 }, uGold: { value: 0 }, uClose: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; vec4 p = modelViewMatrix*vec4(0.,0.,0.,1.); p.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*p; }',
      fragmentShader: `varying vec2 v; uniform float uTime, uA, uGold, uClose;
        float line(float d, float w){ return 1.-smoothstep(w, w+.03, abs(d)); }
        void main(){ float r = length(v), a = atan(v.y,v.x), q = r-.62, sp = cos((a+uTime*1.6)*4.), sq = cos((a+.785)*4.);
          vec3 c = mix(vec3(.93,.84,1.),vec3(1.,.38,.0),uGold); float R = .62+.34*uClose, T = q-.12*(.5+.5*sin(uTime*7.)), w = .024+.02*uGold;
          float k = max(max(line(q,w)*smoothstep(-.25,.15,sp), line(r-R,.012)*.9), line(T,.06)*smoothstep(.93,.99,sq));
          float e = max(max(line(q,w+.05)*smoothstep(-.45,.0,sp), line(r-R,.045)), line(T,.115)*smoothstep(.88,.95,sq));
          float al = max(k, e*.82); vec3 col = mix(vec3(.07,.0,.2), c*(1.25+uGold*.95), k)*al+c*exp(-q*q*34.)*(.12+.3*uGold);
          gl_FragColor = vec4(col*uA, al*uA);
          #ifdef ONLY_DEPTH
            if(al*uA < .5) discard;
          #endif
        }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; scene.add(this.mesh); this.a = 0;
    // A second, unseen drawing notes how near the ring is. Otherwise the haze is laid over it as if it hung far away, and gold turns pale.
    const m = (this.depth = this.mat.clone()); m.uniforms = this.mat.uniforms; m.defines = { ONLY_DEPTH: 1 }; m.transparent = true; m.colorWrite = false; m.depthTest = m.depthWrite = true; m.depthFunc = THREE.AlwaysDepth;
    const near = new THREE.Mesh(this.mesh.geometry, m); near.frustumCulled = false; near.renderOrder = 41; this.mesh.add(near);
  }
  update(dt, pos, size, gold, close, on) {
    const u = this.mat.uniforms, fresh = pos && on !== this.on; if (fresh) { this.on = on; this.a = 0; u.uGold.value = gold ? 1 : 0; } if (!pos) this.on = null;     // a new target gets a new ring; it never slides across
    this.a = damp(this.a, pos ? 1 : 0, 16, dt); u.uA.value = this.a; if (pos) { this.mesh.position.copy(pos); this.mesh.scale.setScalar(size * (1 + 0.5 * (1 - this.a))); u.uGold.value = damp(u.uGold.value, gold ? 1 : 0, 18, dt); u.uClose.value = close; } this.mesh.visible = this.a > 0.02; }
}

/** The wave of light that rolls ahead of a stampede. */
class Aura {
  constructor(scene) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, tNoise: U.tNoise, uA: { value: 0 } },
      vertexShader: 'varying vec3 n, v, p; void main(){ p = position; vec4 w = modelMatrix*vec4(position,1.); n = normalize(mat3(modelMatrix)*(normal/vec3(3.6,2.3,5.2))); v = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uTime, uA; uniform sampler2D tNoise; varying vec3 n, v, p; void main(){ float f = pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),1.7); float a = atan(p.y,p.x); float s = texture2D(tNoise,vec2(a*.42,p.z*.32-uTime*.95)).r*.65+texture2D(tNoise,vec2(a*1.1+.3,p.z*.7-uTime*1.7)).g*.45; float st = smoothstep(.42,.86,s); float front = smoothstep(-.85,.75,p.z); float up = smoothstep(-.12,.2,p.y); vec3 c = mix(vec3(.55,.16,1.),vec3(1.,.68,.22),smoothstep(.45,.8,s+front*.12)); float k = clamp((f*.62+st*(.34+f*.9))*front*up*uA,0.,1.2); gl_FragColor = vec4(c*k*1.15,min(k*.72,.85)); }` });
    const g = new THREE.SphereGeometry(1, 48, 26); g.rotateX(Math.PI / 2); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.scale.set(3.6, 2.3, 5.2); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.visible = false; scene.add(this.mesh);
  }
  update(dt, pos, yaw, amount) { const u = this.mat.uniforms.uA; u.value = damp(u.value, amount, 6, dt); this.mesh.visible = u.value > 0.01; this.mesh.position.copy(pos); this.mesh.rotation.y = yaw; }
}

class Stage {
  constructor(pipe, world, captain, ballIndex) {
    this.pipe = pipe; this.world = world; const s = this.scene = world.scene; this.captain = captain; s.add(captain.root); captain.helmet.visible = !!world.theme.helmet;
    this.critters = new Critters(s, 26, world.detail); this.particles = new Particles(s); this.ball = new Ball(s, ballIndex); this.blobs = new Blobs(s); this.bubbles = new Bubbles(s, world.theme.pale || 0); this.target = new Target(s);
    this.glows = []; this.shake = 0; this.time = 0;
    this.aura = new Aura(s);
    this.gemMat = shiny({ roughness: 0.08, metalness: 0.15, envMap: world.env, envMapIntensity: 1.5 }, { glow: true, glowBoost: 0.8, rim: 0.9, rimPow: 1.8, key: 'gem', vNormal: 'float ga_ = uTime*2.2+instanceMatrix[3].x*.4+instanceMatrix[3].z*.3; mat2 gr_ = mat2(cos(ga_),sin(ga_),-sin(ga_),cos(ga_)); objectNormal.xz = gr_*objectNormal.xz;', vBegin: 'transformed.xz = gr_*transformed.xz; transformed.y += sin(uTime*2.6+instanceMatrix[3].z*.5)*.09;' });
  }
  setTier(t) { this.world.setTier(t); this.particles.amount = t.particles; this.blobs.mesh.material.uniforms.uA.value = t.shadow ? 0.28 : 0.55; }
  /** Leave nothing over from a stampede or a super shot. */
  calm() { this.ball.size = 1; this.ball.ribbon.alive = false; this.aura.mat.uniforms.uA.value = 0; this.aura.mesh.visible = false; this.shake = 0; }
  begin() { this.critters.begin(); this.blobs.begin(); this.bubbles.begin(); }
  end(dt, cam) { this.critters.end(); this.blobs.end(); this.bubbles.end(); this.particles.update(dt); }
  instanced(name, n, mat) { const m = new THREE.InstancedMesh(prop(name), mat || this.world.surface(name), Math.max(1, n)); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.scene.add(m); return m; }
  setAt(m, i, p, yaw, k, roll = 0) { Q.setFromAxisAngle(UP, yaw); if (roll) Q.multiply(this._q || (this._q = new THREE.Quaternion())).multiply(this._r2 ? this._r2.setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll) : (this._r2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll))); M.compose(p, Q, S.setScalar(k)); m.setMatrixAt(i, M); }
  dispose() {
    this.critters.dispose(); this.ball.dispose(); this.scene.remove(this.captain.root); this.gemMat.dispose();
    for (const m of [this.particles.add.mesh, this.particles.mix.mesh, this.blobs.mesh, this.bubbles.mesh, this.target.mesh, this.aura.mesh, this.ball.ribbon.mesh, this.ball.halo]) { m.geometry.dispose(); m.material.dispose(); this.scene.remove(m); }
    this.target.depth.dispose(); this.world.dispose();
  }
}
return { Stage };
})();

// ---------------------------------------------------------------- game/layout.js
PARTS_['game/layout.js'] = (() => {
// Plans a run: where obstacles, gems, trapped animals, jump pads and mini goals go. There is always a way through.
const { makeRng, clamp, lerp } = PARTS_['core/util.js'];
const { byWorld, NAMES } = PARTS_['actors/species.js'];

const LANES = [-3.5, -1.75, 0, 1.75, 3.5];

/** How many animals earn the second star. */
const starGoal = (total) => Math.max(3, Math.ceil(total * 0.7));

/** Turn the three sliders (0..100) into real numbers. */
function tuning(o) {
  const sp = o.speed / 100, ob = o.obstacles / 100, k = o.keeper / 100;
  return {
    speed: lerp(9, 21.5, Math.pow(sp, 1.08)),
    gap: lerp(3.0, 1.05, Math.pow(ob, 0.85)),       // seconds between rows
    crowd: ob,                                      // how full each row is
    moving: clamp((ob - 0.18) * 0.55, 0, 0.4),
    keeper: { react: lerp(0.62, 0.12, k), reach: lerp(1.9, 4.5, Math.pow(k, 0.9)), roam: lerp(0.9, 4.4, k), read: lerp(0, 0.85, Math.pow(k, 1.3)), nap: lerp(0.55, 0.12, k), power: lerp(1.15, 0.92, k) },
  };
}

function plan({ world, seed, start = 0, length, tune, gravity }) {
  const r = makeRng(seed * 7919 + world * 101 + 5), out = { blocks: [], gems: [], bubbles: [], pads: [], goals: [] };
  const v = tune.speed, own = byWorld(world), names = r.shuffle(NAMES), D = tune.crowd;
  let bag = []; const animal = () => { if (!bag.length) bag = r.shuffle([...own, ...own]); return bag.pop(); };
  const block = (kind, s, x, extra = {}) => { out.blocks.push({ kind, s, x, x0: x, dead: false, ...extra }); };
  const line = (s, x, n, gap = 1.7, y = 0.75, x1 = x) => { for (let i = 0; i < n; i++) out.gems.push({ s: s + i * gap, x: lerp(x, x1, n > 1 ? i / (n - 1) : 0), y }); };
  const jumpTime = 2 * 7.4 / (21 * gravity), jumpLen = jumpTime * v * 1.05, peak = 7.4 * 7.4 / (2 * 21 * gravity);
  const arc = (s, x, n, len, h) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1; out.gems.push({ s: s + t * len * 0.42, x, y: 0.75 + h * (1 - t * t) }); } };
  const bubble = (s, x, y) => { out.bubbles.push({ s, x, y, y0: y, id: animal(), name: names[out.bubbles.length % names.length], popped: false, ph: r() * 6 }); };
  const free = (blocked) => LANES.map((_, i) => i).filter((i) => !blocked.includes(i));

  const rows = {
    single(s) { const i = r.int(0, 4); block(r.chance(0.35) ? 'smash' : 'tall', s, LANES[i]); const f = r.pick(free([i])); if (r.chance(0.7)) line(s - v * 0.35, LANES[f], 5, v * 0.13); },
    pair(s) { const a = r.int(0, 2), b = a + r.int(1, 2); for (const i of [a, b]) block(r.chance(0.3) ? 'smash' : 'tall', s + r.range(-0.6, 0.6), LANES[i]); line(s - v * 0.3, LANES[r.pick(free([a, b]))], 5, v * 0.12); },
    hurdle(s, nth) { const open = nth < 4 && D < 0.8 ? r.pick([[0, 4], [0, 1], [3, 4]]) : D < 0.3 ? r.pick([[0, 1], [3, 4], [2, 3]]) : D < 0.6 ? [r.int(0, 4)] : []; for (let i = 0; i < 5; i++) if (!open.includes(i)) block('low', s, LANES[i]); const i = r.pick(free(open)); arc(s, LANES[i], 6, jumpLen, peak * 0.85); },
    wall(s) { const n = D > 0.55 ? 4 : 3, gap = r.int(0, 4), near = D > 0.55 ? [gap] : [gap, gap ? gap - 1 : 1]; for (let i = 0; i < 5; i++) if (!near.includes(i)) block(r.chance(0.42) ? 'smash' : 'tall', s, LANES[i]); line(s - v * 0.35, LANES[gap], 6, v * 0.12); },
    crates(s) { const gap = D < 0.55 ? r.int(0, 4) : -1; for (let i = 0; i < 5; i++) if (i !== gap && (D > 0.4 || i % 2 === 0 || r.chance(0.4))) block('smash', s, LANES[i], { wall: gap < 0 }); line(s + 3, LANES[r.int(1, 3)], 4, v * 0.12); },
    slalom(s) { let side = r.sign(); for (let k = 0; k < 3; k++) { const q = s + k * v * lerp(0.95, 0.6, D); block('tall', q, side * 1.75); block('tall', q, side * 3.5); if (D > 0.6) block('low', q, 0); line(q - v * 0.12, -side * 1.9, 3, v * 0.1); side = -side; } return 2 * v * lerp(0.95, 0.6, D); },
    roller(s) { block('roll', s, 0, { amp: 3.2, w: lerp(0.9, 1.7, D) * (0.8 + r() * 0.4), ph: r() * 6.28 }); line(s - v * 0.4, LANES[r.int(0, 4)], 4, v * 0.12); },
    combo(s) { const i = r.int(1, 3); block('low', s, LANES[i - 1]); block('low', s, LANES[i]); block('tall', s, LANES[(i + 2) % 5]); arc(s, LANES[i], 5, jumpLen, peak * 0.85); },
  };
  const mix = [['single', lerp(3, 0.6, D)], ['pair', lerp(2.2, 2, D)], ['hurdle', 1.6], ['wall', lerp(0.3, 2.4, D)], ['crates', 1.1], ['slalom', lerp(0.4, 1.4, D)], ['roller', tune.moving * 5], ['combo', lerp(0.3, 1.6, D)]];
  const choose = (not) => { const m = mix.filter((q) => q[0] !== not), sum = m.reduce((a, q) => a + q[1], 0); let t = r() * sum; for (const q of m) if ((t -= q[1]) <= 0) return q[0]; return 'single'; };

  let s = start + Math.max(46, v * 3.2), i = 0, last = '';
  line(start + 16, 0, 6, 2);
  const end = length - v * 2.2;
  while (s < end) {
    const beat = i % 8;
    if (beat === 1 || beat === 4 || beat === 6) {
      // A trapped animal, floating beside the path or above it, with gems leading to a good place to kick from.
      // The very first one is always easy to reach.
      const side = r.sign(), far = i > 1 && r.chance(0.66), x = far ? side * r.range(5.6, 7.4) : i === 1 ? side * 2.9 : r.range(-2.6, 2.6), y = far ? r.range(1.5, 2.6) : i === 1 ? 1.9 : r.range(2.4, 3.1);
      bubble(s + v * 0.35, x, y); if (r.chance(0.3 + D * 0.15) && i > 4) bubble(s + v * 0.35 + 2.6, far ? x + side * 1.2 : -x, y + 0.7);
      line(s - v * 1.15, clamp(x, -2.8, 2.8), 5, v * 0.14);
      if (i > 2 && D > 0.35 && r.chance(D * 0.7)) block(r.chance(0.5) ? 'low' : 'tall', s - v * 0.2, far ? -side * r.pick([0.4, 1.75, 3.5]) : (x > 0 ? -3.5 : 3.5));
      s += v * tune.gap * 0.95;
    } else if (beat === 3 && i % 16 === 3) {
      out.pads.push({ s, x: LANES[r.int(1, 3)], used: false }); const p = out.pads[out.pads.length - 1], h = 12.6 * 12.6 / (2 * 21 * gravity), T = 2 * 12.6 / (21 * gravity), len = T * v; for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9 * 2 - 1; out.gems.push({ s: s + len * 0.5 * (1 + t * 0.92), x: p.x, y: 0.8 + h * (1 - t * t) * 0.96 }); }
      bubble(s + len * 0.62, p.x + r.sign() * r.range(1.4, 2.4), h * 0.95 + 1.0); s += len + v * 0.8;
    } else if (beat === 7) {
      const x = r.pick([-3.2, 0, 3.2]); out.goals.push({ s: s + v * 0.5, x, done: false }); line(s - v * 0.9, clamp(x, -2.6, 2.6), 5, v * 0.13); s += v * tune.gap;
    } else {
      // Every run opens gently: something to steer around, then an animal to kick free, then something to jump.
      last = i === 0 ? 'single' : i === 2 ? 'hurdle' : choose(last); const extra = rows[last](s, i) || 0; s += extra + v * tune.gap * r.range(0.9, 1.15);
    }
    i++;
  }
  line(length - v * 1.2, 0, 8, v * 0.13);
  out.gems = out.gems.filter((g) => g.s < length - 1).map((g) => ({ ...g, got: false }));
  // Never leave a gem inside something solid.
  out.gems = out.gems.filter((g) => !out.blocks.some((b) => b.kind !== 'low' && b.kind !== 'roll' && Math.abs(b.s - g.s) < 1.3 && Math.abs(b.x - g.x) < 1.15 && g.y < 2.2));
  // One lucky bubble in most runs holds a golden animal.
  if (out.bubbles.length > 4 && r.chance(0.8)) out.bubbles[r.int(3, out.bubbles.length - 1)].gold = true;
  out.blocks.sort((a, b) => a.s - b.s); out.gems.sort((a, b) => a.s - b.s); out.bubbles.sort((a, b) => a.s - b.s);
  return out;
}
return { LANES, starGoal, tuning, plan };
})();

// ---------------------------------------------------------------- game/run.js
PARTS_['game/run.js'] = (() => {
// The run: steer, jump, kick bubbles to free animals, and let the herd loose when the meter is full.
const { THREE, clamp, damp, lerp, smooth, save } = PARTS_['core/util.js'];
const { U } = PARTS_['core/materials.js'];
const { SPECIES } = PARTS_['actors/species.js'];
const { RADIUS } = PARTS_['actors/ball.js'];
const { plan, starGoal } = PARTS_['game/layout.js'];

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
const G = 21, JUMP = 7.4, PAD = 12.6, HALF = 4.15;

class Run {
  constructor(game, stage, tune, seed, start = 0) {
    this.g = game; this.st = stage; this.w = stage.world; this.tr = this.w.track; this.tune = tune; this.th = this.w.theme; this.grav = this.th.gravity;
    this.L = this.w.length; this.start0 = start; this.span = this.L - start; this.plan = plan({ world: this.w.index, seed, start, length: this.L, tune, gravity: this.grav });
    this.s = start - 6; this.x = 0; this.tx = 0; this.y = 0; this.vy = 0; this.speed = 0; this.time = 0; this.hearts = 3; this.safe = 0; this.slow = 1; this.state = 'ready'; this.stateT = 0; this.scale = 1;
    this.meter = 0; this.wild = 0; this.herd = []; this.gems = 0; this.hits = 0; this.falls = 0; this.combo = 0; this.comboT = 0; this.smashed = 0; this.scored = 0; this.news = [];
    this.hist = new Map(); this.check = start; this.gates = [0.34, 0.67].map((k) => Math.round(start + this.span * k)); this.dust = 0; this.fov = 60; this.bx = 0; this.camX = 0;
    this.ball = { mode: 'feet', t: 0, T: 1, s0: 0, x0: 0, y0: 0, s1: 0, x1: 0, y1: 0, arc: 0, bend: 0, target: null, s: -4, x: 0, y: RADIUS };
    this.build(); this.lock = null; this.nextGem = 0; this.nextBlock = 0; this.bumped = [];
  }
  build() {
    const st = this.st, P = this.plan, o = this.th.obstacles; this.mesh = {};
    for (const k of ['low', 'tall', 'smash', 'roll']) { const list = P.blocks.filter((b) => b.kind === k); this.mesh[k] = st.instanced(o[k], list.length); list.forEach((b, i) => { b.i = i; b.ang = 0; b.k = k === 'tall' && o.tall === 'seaRock' ? 0.8 : 1; this.put(b); }); this.mesh[k].count = list.length; }
    this.mesh.gem = st.instanced('gem', P.gems.length, st.gemMat); this.mesh.gem.receiveShadow = false; P.gems.forEach((g, i) => { g.i = i; this.tr.place(A, g.s, g.x, g.y); st.setAt(this.mesh.gem, i, A, 0, 1); });
    this.mesh.pad = st.instanced('pad', P.pads.length); P.pads.forEach((p, i) => { this.tr.place(A, p.s, p.x, 0.02); st.setAt(this.mesh.pad, i, A, this.tr.yaw(p.s) + Math.PI, 1); }); this.mesh.pad.count = P.pads.length;
    this.mesh.goal = st.instanced('minigoal', P.goals.length); P.goals.forEach((p, i) => { p.i = i; this.tr.place(A, p.s, p.x, 0); st.setAt(this.mesh.goal, i, A, this.tr.yaw(p.s) + Math.PI, 1.15); }); this.mesh.goal.count = P.goals.length;
    this.mesh.gate = st.instanced('arch', this.gates.length); this.gates.forEach((s, i) => { this.tr.place(A, s, 0, 0); st.setAt(this.mesh.gate, i, A, this.tr.yaw(s), 1); });
    for (const k in this.mesh) { this.mesh[k].instanceMatrix.needsUpdate = true; if (!this.mesh[k].count || (k === 'pad' && !P.pads.length) || (k === 'goal' && !P.goals.length)) this.mesh[k].visible = false; }
    const gate = this.w.startGate; this.tr.place(gate.position, this.start0, 0, 0); gate.rotation.y = this.tr.yaw(this.start0); gate.userData.s = this.start0;
    this.total = P.bubbles.length; this.need = starGoal(this.total);
  }
  /** After a pause or after turning the device the run picks up speed gently, so that she can find her place again. */
  settle() { if (this.state === 'go') { this.slow = 0.03; this.speed *= 0.12; } }
  /** The run is over: take its obstacles and gems out of the picture. */
  hide() { for (const k in this.mesh) this.mesh[k].visible = false; }
  dispose() { for (const k in this.mesh) { this.st.scene.remove(this.mesh[k]); this.mesh[k].dispose(); } this.st.target.mesh.visible = false; }
  put(b, k = b.k) { const y = b.kind === 'roll' ? 0.8 : 0; this.tr.place(A, b.s, b.x, y); this.st.setAt(this.mesh[b.kind], b.i, A, this.tr.yaw(b.s) + Math.PI, b.dead ? 0.0001 : k, b.ang); this.mesh[b.kind].instanceMatrix.needsUpdate = true; }

  start() { this.state = 'go'; this.g.audio.sfx('whistle'); }

  // ------------------------------------------------------------------ kicking
  /**
   * What would a kick hit now? Something she is about to run into always comes first. Otherwise it is whatever
   * passes her next, and every bubble counts, however far to the side it floats.
   */
  findLock() {
    const v = Math.max(6, this.speed), near = 2.2, far = 15 + v * 1.35; let next = null, wall = null;
    const look = (list, kind, done, side, extra) => { for (const o of list) { if (o[done] || o.taken) continue; const d = o.s - this.s, q = Math.abs(o.x - this.x); if (d < near || d > far || q > side) continue; const c = d + q * 0.3 + extra; if (!next || c < next.c) next = { kind, o, d, c }; } };
    look(this.plan.bubbles, 'bubble', 'popped', 99, 0); look(this.plan.goals, 'goal', 'done', 6, 2);
    for (const o of this.plan.blocks) { if (o.kind !== 'smash' || o.dead || o.taken) continue; const d = o.s - this.s, q = Math.abs(o.x - this.x); if (d < near * 0.6 || d > far * 0.85 || q > 1.2) continue; const c = d + q; if (!wall || c < wall.c) wall = { kind: 'smash', o, d, c }; }
    if (!wall || !next) return wall || next;
    // A bubble that passes well before the wall can be kicked first: the ball is back in time. Once its gold moment is over, the wall counts.
    return wall.d < v * (wall.o.wall ? 1.7 : 1.15) && (next.d > wall.d - v * 0.6 || next.d < v * 0.38) ? wall : next;
  }
  aim(l, out) { const o = l.o; return this.tr.place(out, o.s, o.x, l.kind === 'bubble' ? o.y : l.kind === 'goal' ? 0.75 : 0.7); }
  /** What did the finger touch? Whatever can be kicked and lies under it (or close by) goes before the target the game would have picked. */
  touched(q) {
    if (!q) return null; const cam = this.g.cam, far = 19 + Math.max(6, this.speed) * 1.7, lens = q.h / (2 * Math.tan(cam.fov * Math.PI / 360)); let best = null;
    const look = (kind, o) => { const d = o.s - this.s; if (o.taken || d < 1.2 || d > far) return; this.aim({ kind, o }, B); const away = B.distanceTo(cam.position); B.project(cam); const off = Math.hypot((B.x + 1) / 2 * q.w - q.x, (1 - B.y) / 2 * q.h - q.y) / Math.max(34, lens / away * 1.25); if (off < 1 && (!best || off < best.off)) best = { kind, o, d, off }; };
    for (const o of this.plan.bubbles) if (!o.popped) look('bubble', o); for (const o of this.plan.goals) if (!o.done) look('goal', o); for (const o of this.plan.blocks) if (o.kind === 'smash' && !o.dead) look('smash', o); return best;
  }
  kick(spot) {
    const b = this.ball; if (b.mode !== 'feet' || this.state !== 'go') return false;
    const l = this.touched(spot) || this.lock; this.st.captain.kick(); b.mode = 'fly'; b.t = 0; b.s0 = b.s; b.x0 = b.x; b.y0 = b.y; b.target = l;
    if (l) { const d = l.o.s - this.s; l.o.taken = true; b.s1 = l.o.s; b.x1 = l.o.x; b.y1 = l.kind === 'bubble' ? l.o.y : l.kind === 'goal' ? 0.75 : 0.65; b.perfect = this.isGold(l); b.T = clamp(Math.abs(b.s1 - b.s0) / (this.speed + 34), 0.16, 0.8); b.arc = 0.35 + d * 0.035; b.bend = (b.x1 - b.x0) * 0.28; }
    else { b.s1 = this.s + 20 + this.speed * 0.8; b.x1 = this.x; b.y1 = 0.6; b.T = 0.62; b.arc = 0.5; b.bend = 0; b.perfect = false; }
    this.g.audio.sfx('kick', { power: b.perfect ? 1 : 0.7 }); this.place(b); this.st.particles.burst(this.st.ball.pos, { n: 12, col: [0xd9b0ff, 0xffffff], shape: 'streak', speed: [3, 8], life: [0.15, 0.35], size: [0.16, 0.02] }); if (l) this.g.taught('kick');
    return true;
  }
  isGold(l) { const d = (l.o.s - this.s) / Math.max(6, this.speed); return d > 0.38 && d < 1.12; }
  land() {
    const b = this.ball, l = b.target; b.mode = 'back'; b.t = 0; b.s0 = b.s; b.x0 = b.x; b.y0 = b.y; b.T = 0.4;
    if (!l) return; if (l.kind === 'bubble') this.pop(l.o, b.perfect); else if (l.kind === 'goal') this.score(l.o, b.perfect); else this.smash(l.o, true);
  }
  place(b) { this.tr.place(this.st.ball.pos, b.s, b.x, b.y); }

  bonus(perfect) { this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 4.5; const c = this.combo; if (perfect && c > 1) return `Perfect! ${c} In A Row!`; if (perfect) return 'Perfect Kick!'; return c > 2 ? `${c} In A Row!` : ''; }
  addMeter(v) { if (this.wild > 0) return; const was = this.meter; this.meter = clamp(this.meter + v); if (was < 1 && this.meter >= 1) { this.g.audio.sfx('ready'); this.g.ui.toast('Stampede Ready!', 'gold'); } }

  pop(b, perfect) {
    b.popped = true; this.tr.place(A, b.s, b.x, b.y); const p = this.st.particles;
    p.burst(A, { n: 26, col: [0xe6c4ff, 0xffb8f0, 0xb8f0ff], shape: 'bubble', speed: [2, 7], life: [0.4, 1], size: [0.2, 0.06], drag: 3 }); p.burst(A, { n: 1, fixed: 1, col: [0xd9a8ff], shape: 'ring', speed: [0, 0], life: [0.4, 0.4], size: [0.6, 3.2] }); p.burst(A, { n: 14, col: [0xffe27a, 0xffffff, 0xd39bff], shape: 'star', speed: [2, 6], up: 1.5, life: [0.5, 1.1], size: [0.26, 0.05], grav: 4 }); p.burst(A, { n: 6, col: [0xff7fc0, 0xff9bd8], shape: 'heart', solid: true, speed: [0.6, 1.8], up: 2.2, life: [0.8, 1.5], size: [0.16, 0.24], grav: -0.6, spin: 0.5 });
    const k = b.id, first = !save.animals[k]; save.animals[k] = (save.animals[k] || 0) + 1; if (first) this.news.push(k);
    this.herd.push({ id: k, name: b.name, ds: b.s - this.s, x: b.x, y: b.y, vy: 1.5, stride: Math.random() * 6, col: 0, join: 0, spin: 1, gold: b.gold });
    this.g.audio.sfx('pop'); this.g.audio.sfx('animal', { size: SPECIES[k].size, id: k }); const extra = this.bonus(perfect);
    if (b.gold) { save.golden = { ...(save.golden || {}), [k]: 1 }; this.gems += 20; this.g.audio.sfx('unlock'); this.g.ui.toast(`Golden ${SPECIES[k].name}! +20 Gems`, 'gold', extra); p.burst(A, { n: 40, col: [0xffd23f, 0xfff3b0], shape: 'star', speed: [3, 9], up: 2, life: [0.7, 1.5], size: [0.34, 0.05], grav: 4 }); }
    else this.g.ui.toast(`${b.name} The ${SPECIES[k].name} Joined!`, first ? 'new' : 'plain', extra); if (perfect) { this.gems += 3; } this.addMeter(perfect ? 0.2 : 0.16);
    if (this.herd.length === this.need) { this.g.audio.sfx('star', { n: 2 }); this.g.ui.toast('Animal Star Earned!', 'gold'); this.g.earn(1); }
    this.g.keep();             // a new card and the gems so far are hers, even if she closes the tab right now: Safari on an iPhone does not always say so
  }
  score(o, perfect) {
    o.done = true; this.scored++; this.gems += 8; this.addMeter(0.18); this.tr.place(A, o.s, o.x, 0.9); const p = this.st.particles; p.burst(A, { n: 34, col: [0xff6fc0, 0xffe066, 0x7dffcf, 0xb98cff, 0xffffff], shape: 'confetti', solid: true, speed: [2, 7], up: 4, life: [0.9, 1.8], size: [0.11, 0.1], grav: 7, drag: 1.4, spin: 8 }); p.burst(A, { n: 16, col: [0xffe27a, 0xffffff], shape: 'star', speed: [2, 7], up: 2, life: [0.5, 1], size: [0.28, 0.05], grav: 3 });
    this.g.audio.sfx('minigoal'); this.g.ui.toast('Mini Goal! +8 Gems', 'gold', this.bonus(perfect));
  }
  smash(b, byBall) {
    if (b.dead) return; b.dead = true; this.put(b); this.smashed++; this.tr.place(A, b.s, b.x, 0.7); const c = this.th.obstacles.smashCol, p = this.st.particles;
    p.burst(A, { n: 18, col: b.kind === 'smash' ? c : [this.th.ground.pA, 0xffffff], shape: 'confetti', solid: true, speed: [2, 8], up: 3, life: [0.5, 1.2], size: [0.2, 0.08], grav: 12, drag: 0.6, spin: 9 }); p.burst(A, { n: 8, col: [0xffffff, 0xe6d0ff], shape: 'puff', solid: true, speed: [1, 3], life: [0.35, 0.8], size: [0.35, 1.0] }); p.burst(A, { n: 10, col: [0xffe27a, 0xd39bff], shape: 'star', speed: [3, 8], life: [0.3, 0.7], size: [0.24, 0.04] });
    this.g.audio.sfx('smash'); if (byBall) { this.gems += 2; this.addMeter(0.05); } if (this.wild > 0) this.st.shake = Math.max(this.st.shake, 0.18);
  }

  hit(b) {
    this.smash(b, false); if (this.safe > 0) return;          // whatever she runs into gives way, so she never walks through something that stands there
    this.bumped.push(b); this.hearts--; this.hits++; this.safe = 1.7; this.slow = 0.42; this.st.captain.hurt(); this.st.shake = 0.5; this.combo = 0; this.g.audio.sfx('bonk'); this.g.buzz(60); this.tr.place(A, this.s + 0.4, this.x, 1.5);
    this.st.particles.burst(A, { n: 10, col: [0xffe27a, 0xffffff], shape: 'star', speed: [1.5, 3.5], up: 1.5, life: [0.6, 1.1], size: [0.24, 0.1], grav: 3 });
    if (this.hearts <= 0) { this.state = 'down'; this.stateT = 0; this.falls++; this.g.ui.toast(this.herd.length ? 'Oops! Your Herd Will Help You Up!' : 'Oops! Shake It Off!', 'plain'); }
  }
  startWild() {
    if (this.wild > 0 || this.meter < 1) return; this.meter = 0; this.wild = 6.5; this.g.taught('stampede'); this.g.audio.sfx('stampede'); this.g.audio.wild(true); this.g.ui.banner('Stampede!'); this.st.shake = 0.7; this.g.buzz(120); this.tr.place(A, this.s, this.x, 0.8);
    this.st.particles.burst(A, { n: 1, fixed: 1, col: [0xffd76a], shape: 'ring', speed: [0, 0], life: [0.6, 0.6], size: [1, 11] }); this.st.particles.burst(A, { n: 50, col: [0xffd76a, 0xd39bff, 0xffffff], shape: 'streak', speed: [6, 16], life: [0.3, 0.8], size: [0.24, 0.04] });
    for (const b of this.plan.blocks) if (!b.dead && Math.abs(b.s - this.s) < 7) this.smash(b, false);
  }

  // ------------------------------------------------------------------ every frame
  update(dt0) {
    const g = this.g, st = this.st, inp = g.input, tr = this.tr, dt = dt0 * this.scale; this.time += dt; this.stateT += dt0;
    if (this.state === 'down') { this.scale = damp(this.scale, 0.12, 6, dt0); g.fade(smooth(0.7, 1.2, this.stateT)); if (this.stateT > 1.35) this.revive(); }
    else this.scale = damp(this.scale, this.teachSlow || 1, 8, dt0);
    const go = this.state === 'go' || this.state === 'finish'; this.slow = damp(this.slow, 1, 1.4, dt); this.safe -= dt; this.comboT -= dt; const wild = this.wild > 0; if (wild) { this.wild -= dt; if (this.wild <= 0) { g.audio.wild(false); this.safe = Math.max(this.safe, 1.2); } }
    const want = go ? this.tune.speed * (1 + 0.15 * clamp((this.s - this.start0) / this.span)) * (wild ? 1.5 : 1) * this.slow : 0; this.speed = damp(this.speed, want, want > this.speed ? 2.6 : 6, dt); this.s += this.speed * dt;

    // steering
    if (this.state === 'go') { const [dx] = inp.drag(); if (dx) { this.tx += dx * 10.5 / inp.span; g.taught('steer', Math.abs(dx) * 0.012); } if (inp.steer) { this.tx = clamp(this.tx, this.x - 1.6, this.x + 1.6) + inp.steer * 13.5 * dt; g.taught('steer', dt * 2.2); } const step = inp.taps(); if (step) { this.tx += step * 0.4; g.taught('steer', 0.2); } } else if (this.state === 'finish') this.tx = damp(this.tx, 0, 3, dt);
    this.tx = clamp(this.tx, -HALF, HALF); const px = this.x; this.x = damp(this.x, this.tx, 15, dt); const turn = clamp((this.x - px) / Math.max(dt, 1e-3) * 0.14, -1.4, 1.4);
    // jumping
    if (this.state === 'go' && this.y <= 0.02 && inp.take('jump')) { this.vy = JUMP; this.y = 0.03; g.audio.sfx('jump'); g.taught('jump'); this.puff(6); }
    if (this.y > 0 || this.vy > 0) { this.vy -= G * this.grav * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; if (this.vy < -4) { g.audio.sfx('land'); this.puff(8); } this.vy = 0; } }
    // A tap just before the ball is back at her feet still counts: it is only used up once she can kick.
    if (this.state === 'go' && this.ball.mode === 'feet' && inp.take('kick', 240)) this.kick(inp.spot); if (this.state === 'go' && inp.take('stampede', 300)) this.startWild();
    // Remember her path every half metre, with no gaps when few pictures are drawn, so that the herd can follow it.
    const slot = Math.round(this.s * 2); for (let k = Math.max(slot - 8, (this.slot ?? slot - 1) + 1); k <= slot; k++) this.hist.set(k, [this.x, this.y]); this.slot = slot; while (this.hist.size > 120) this.hist.delete(this.hist.keys().next().value);

    st.begin(); this.items(dt, wild); this.moveBall(dt); this.moveHerd(dt, wild);
    // captain
    const cap = st.captain, sp = this.speed / 13; tr.place(cap.root.position, this.s, this.x, this.y); cap.root.rotation.y = tr.yaw(this.s) - turn * 0.32; cap.root.rotation.x = 0; cap.update(dt, { speed: Math.min(1.5, sp), air: this.y > 0.05, vy: this.vy, turn, cheer: this.state === 'finish' ? 0.0 : 0 }); cap.root.visible = this.safe > 0 && !wild && this.state === 'go' ? Math.floor(this.time * 14) % 3 !== 0 : true;
    tr.place(A, this.s, this.x, 0); st.blobs.put(A, 0.42, this.y); U.uHero.value.copy(A);
    this.lock = this.state === 'go' && this.ball.mode === 'feet' ? this.findLock() : null; if (this.lock) { this.aim(this.lock, B); const t = (this.lock.o.s - this.s) / Math.max(6, this.speed); st.target.update(dt0, B, this.lock.kind === 'smash' ? 1.25 : 1.75, this.isGold(this.lock), clamp((t - 0.38) / 1.6), this.lock.o); } else st.target.update(dt0, null);
    tr.place(C, this.s + 0.6, this.x * 0.6, 0.35); st.aura.update(dt, C, tr.yaw(this.s), wild ? clamp(this.wild * 1.5) : 0);
    if (wild && Math.random() < dt * 60) { const sd = Math.random() < 0.5 ? 1 : -1, q = this.s + 14 + Math.random() * 22; tr.place(B, q, sd * (2.6 + Math.random() * 5), 0.4 + Math.random() * 3.4); tr.place(D, q - 1, sd * 4, 0); tr.place(C, q, sd * 4, 0); D.sub(C).multiplyScalar(15); st.particles.burst(B, { n: 1, fixed: 1, col: [Math.random() < 0.5 ? 0xffd76a : 0xc79bff], shape: 'streak', speed: [0, 0.3], vel: D, life: [0.5, 0.9], size: [0.3, 0.12], drag: 0.1 }); }
    // dust
    this.dust -= dt * (this.speed / 10); if (this.dust < 0 && this.y < 0.05 && go) { this.dust = 0.09; this.puff(wild ? 5 : 2, wild); }
    if (this.state === 'go' && this.s > this.L - 3) { this.state = 'finish'; this.stateT = 0; g.audio.sfx('cheer'); for (const x of [-5.4, -3, 3, 5.4]) { tr.place(B, this.L + 1, x, 4); st.particles.burst(B, { n: 40, col: [0xff6fc0, 0xffe066, 0x7dffcf, 0xb98cff, 0xffffff], shape: 'confetti', solid: true, speed: [1, 7], up: 4, life: [1.2, 2.6], size: [0.14, 0.12], grav: 5, drag: 1, spin: 8 }); } if (wild) { this.wild = 0; g.audio.wild(false); this.meter = Math.max(this.meter, 0.6); } }
    if (this.state === 'finish' && this.s > this.L + 9) this.g.runDone(this);
    this.camera(dt0, wild, turn); st.end(dt, g.cam); this.teach(); this.hud();
    const glow = st.glows; glow.length = 0; glow.push({ pos: st.ball.pos, color: st.ball.color, power: 0.03 + 0.05 * st.ball.power }); if (wild) glow.push({ pos: cap.root.position, color: this.gold || (this.gold = new THREE.Color(0xffa53a)), power: 0.075 * clamp(this.wild) });
    U.uAura.value.set(cap.root.position.x, cap.root.position.y + 1.2, cap.root.position.z, wild ? 0.8 * clamp(this.wild) : 0); g.pipe.setGlows(glow);
  }

  revive() {
    this.state = 'go'; this.s = this.check; this.y = this.vy = 0; this.x = this.tx = 0; this.hearts = 3; this.safe = 3; this.speed = this.tune.speed * 0.6; this.slow = 1; this.hist.clear(); this.slot = undefined; this.scale = 1; this.g.input.clear();
    // Everything between here and the fall is in front of her again, and a kick that was still flying never landed.
    this.nextGem = this.nextBlock = 0; if (this.ball.mode === 'fly' && this.ball.target) this.ball.target.o.taken = false; this.ball.mode = 'feet'; this.ball.target = null; this.cy = 0; for (const h of this.herd) { h.ds = -3 - Math.random() * 5; h.y = 0; } this.camSnap = true;
    // Trampolines work again, and what she bumped into is gone. Every try gets further, so nobody is ever stuck at one spot.
    for (const p of this.plan.pads) if (p.s > this.s) p.used = false; for (const b of this.bumped.splice(0)) if (!b.dead) { b.dead = true; if (b.i !== undefined) this.put(b); }
    for (const b of this.plan.blocks) if (!b.dead && b.s > this.s && b.s < this.s + this.speed * 1.6) { b.dead = true; this.put(b); } this.g.fade(0, true); this.st.ball.ribbon.alive = false; this.g.ui.toast(this.herd.length ? 'Your Herd Helped You Up!' : 'Back On Your Feet!', 'new');
  }
  puff(n, wild) { this.tr.place(A, this.s - 0.2, this.x, 0.12); this.st.particles.burst(A, { n, col: wild ? [0xffd76a, 0xe6c4ff] : [this.th.ground.pA, 0xffffff], shape: 'puff', solid: true, speed: [0.4, 1.5], up: 0.6, life: [0.3, 0.7], size: [0.14, 0.5], spread: 0.3 }); }

  items(dt, wild) {
    const P = this.plan, s = this.s, st = this.st, reach = wild ? 4.6 : 1.05, hy = this.y + 0.75, p = st.particles;
    // gems
    let changed = false; for (let i = this.nextGem; i < P.gems.length; i++) {
      const e = P.gems[i]; if (e.s < s - 3) { if (i === this.nextGem) this.nextGem++; continue; } if (e.s > s + reach + 1) break; if (e.got) continue;
      if (Math.abs(e.s - s) < Math.max(0.7, reach * 0.8) + this.speed * dt && Math.abs(e.x - this.x) < reach && Math.abs(e.y - hy) < (wild ? 5 : 1.15)) { e.got = true; this.gems++; this.addMeter(0.011); this.tr.place(A, e.s, e.x, e.y); st.setAt(this.mesh.gem, e.i, A, 0, 0.0001); changed = true; p.burst(A, { n: 6, col: [0xd39bff, 0xffffff], shape: 'star', speed: [1, 3.4], up: 1, life: [0.25, 0.55], size: [0.17, 0.03] }); this.g.audio.sfx('gem', { n: this.gems }); }
    } if (changed) this.mesh.gem.instanceMatrix.needsUpdate = true;
    // pads
    for (const e of P.pads) if (!e.used && Math.abs(e.s - s) < 1.1 + this.speed * dt && Math.abs(e.x - this.x) < 1.5 && this.y < 0.4) { e.used = true; this.vy = PAD; this.y = 0.05; this.g.audio.sfx('spring'); this.tr.place(A, e.s, e.x, 0.3); p.burst(A, { n: 30, col: [0xffe27a, 0xd39bff], shape: 'streak', speed: [2, 6], up: 7, life: [0.3, 0.7], size: [0.2, 0.03] }); }
    // mini goals: she never runs through a net, it hops out of her way
    for (const e of P.goals) if (!e.gone && Math.abs(e.s - s) < 1 + this.speed * dt * 0.5 && Math.abs(e.x - this.x) < 1.4 && this.y < 1.3) { e.gone = e.taken = true; this.tr.place(A, e.s, e.x, 0.5); st.setAt(this.mesh.goal, e.i, A, 0, 0.0001); this.mesh.goal.instanceMatrix.needsUpdate = true; this.g.audio.sfx('bump'); p.burst(A, { n: 12, col: [0xffffff, 0xe6d0ff], shape: 'puff', solid: true, speed: [1, 4], up: 1, life: [0.3, 0.7], size: [0.3, 0.9] }); p.burst(A, { n: 8, col: [0xffe27a, 0xffffff], shape: 'star', speed: [2, 6], up: 2, life: [0.4, 0.8], size: [0.22, 0.04] }); }
    // gates
    for (let i = 0; i < this.gates.length; i++) if (this.check < this.gates[i] && s > this.gates[i]) { this.check = this.gates[i]; const up = this.hearts < 3; if (up) this.hearts++; this.g.ui.toast(up ? 'Checkpoint! One Heart Back' : 'Checkpoint!', 'plain'); this.g.audio.sfx('gate'); for (const x of [-5.4, 5.4]) { this.tr.place(A, this.gates[i], x, 3); p.burst(A, { n: 22, col: [0xff6fc0, 0xffe066, 0xb98cff, 0xffffff], shape: 'confetti', solid: true, speed: [1, 5], up: 3, life: [0.8, 1.7], size: [0.11, 0.09], grav: 6, spin: 8 }); } }
    // obstacles
    for (let i = this.nextBlock; i < P.blocks.length; i++) {
      const b = P.blocks[i]; if (b.s < s - 24) { if (i === this.nextBlock) this.nextBlock++; continue; } if (b.s > s + 110) break; if (b.dead) continue;
      if (!this.w.sun.castShadow && b.s < s + 55) { this.tr.place(A, b.s, b.x, 0); st.blobs.put(A, b.kind === 'low' ? 0.8 : 0.95); }
      if (b.kind === 'roll') { const nx = Math.sin(this.time * b.w + b.ph) * b.amp; b.ang += (b.x - nx) / 0.8; b.x = nx; this.put(b); }
      if (this.state !== 'go') continue; const d = b.s - s;
      if (wild) { if (d < 9 && d > -3 && Math.abs(b.x - this.x) < 4.2) this.smash(b, false); continue; }
      if (Math.abs(d) < 0.5 + this.speed * dt * 0.5) { const q = Math.abs(b.x - this.x), hw = b.kind === 'low' ? 0.93 : b.kind === 'roll' ? 0.95 : 0.8, top = b.kind === 'low' ? 0.5 : b.kind === 'smash' ? 1.05 : b.kind === 'roll' ? 1.2 : 2.4; if (q < hw && this.y < top) this.hit(b); }
    }
    // trapped animals
    for (const b of P.bubbles) {
      if (b.popped || b.s < s - 12 || b.s > s + 125) continue; const t = this.time; b.y = b.y0 + Math.sin(t * 1.5 + b.ph) * 0.18; this.tr.place(A, b.s, b.x, b.y); const k = SPECIES[b.id], sz = 0.74 / Math.max(0.8, k.size); const yaw = this.tr.yaw(b.s) + Math.PI + Math.sin(t * 0.9 + b.ph) * 0.5;
      B.copy(A); B.y -= 0.42 * sz * k.size + 0.05; st.critters.put(b.id, B.x, B.y, B.z, yaw, sz, t * 5 + b.ph, 0.28, { roll: Math.sin(t * 1.3 + b.ph) * 0.18, glow: b.gold ? 1.3 : 0.12 }); st.bubbles.put(A, 0.98); if (b.gold && Math.random() < dt * 14) p.burst(A, { n: 1, fixed: 1, col: [0xffd23f], shape: 'star', speed: [0.8, 2], life: [0.5, 1], size: [0.22, 0.03], spread: 1 });
      if (this.state === 'go') { const near = wild ? 6.5 : 1.25; if (Math.abs(b.s - s) < near && Math.abs(b.x - this.x) < (wild ? 9 : 1.35) && Math.abs(b.y - this.y - 0.8) < (wild ? 9 : 1.35)) { b.taken = true; if (this.ball.target?.o === b) this.ball.target = null; this.pop(b, false); } }
    }
  }

  moveBall(dt) {
    const b = this.ball, st = this.st, ball = st.ball; b.t += dt; const lead = 0.95 + Math.abs(Math.sin(st.captain.phase)) * 0.3 + this.speed * 0.018;
    if (b.mode === 'feet') { b.s = this.s + lead; this.bx = damp(this.bx, this.x, 16, dt); b.x = this.bx + Math.sin(st.captain.phase * 0.5) * 0.52; b.y = RADIUS + this.y * 0.92 + Math.abs(Math.sin(st.captain.phase * 1)) * 0.05; }
    else {
      const k = clamp(b.t / b.T), prev = b.s;
      if (b.mode === 'fly') { const e = k; b.s = lerp(b.s0, b.s1, e); const m = Math.sin(e * Math.PI); b.x = lerp(b.x0, b.x1, e) + m * b.bend; b.y = lerp(b.y0, b.y1, e) + m * b.arc; if (!b.target) for (const q of this.plan.blocks) { if (q.dead || q.s < prev - 0.6 || q.s > b.s + 0.4 || Math.abs(q.x - b.x) > 1.05 || q.kind === 'low') continue; if (q.kind === 'smash') this.smash(q, true); else this.g.audio.sfx('bump'); b.t = b.T; break; } if (b.t >= b.T) this.land(); }
      else { const e = k * k * (3 - 2 * k), ts = this.s + lead; b.s = lerp(b.s0, ts, e); b.x = lerp(b.x0, this.x, e); b.y = lerp(b.y0, RADIUS + this.y, e) + Math.sin(k * Math.PI) * 0.8; if (k >= 1) { b.mode = 'feet'; this.bx = this.x; this.g.audio.sfx('tap'); } }
    }
    this.place(b); ball.roll(b.mode === 'feet' ? 1 : 1.6); ball.power = damp(ball.power, this.wild > 0 ? 1.8 : b.mode === 'feet' ? 0.75 : 1.5, 8, dt); ball.size = damp(ball.size, this.wild > 0 ? 1.5 : 1, 8, dt); ball.update(dt, this.g.cam.position); this.tr.place(A, b.s, b.x, 0); st.blobs.put(A, 0.3, b.y);
    if (b.mode === 'fly' && Math.random() < dt * 70) st.particles.burst(ball.pos, { n: 2, col: [ball.def.trail[0], ball.def.trail[1]], shape: 'star', speed: [0.3, 1.4], life: [0.3, 0.7], size: [0.16, 0.02] });
  }

  moveHerd(dt, wild) {
    const st = this.st, n = this.herd.length, tr = this.tr, blocks = this.plan.blocks;
    this.herd.forEach((h, i) => {
      h.join += dt; const row = Math.floor(i / 3), col = i % 3, side = (col - 1) * 1.45 + (row % 2 ? 0.6 : -0.2); let ds = -(2.5 + row * 1.55 + (col === 1 ? 0.5 : 0)), dx = side;
      if (wild) { const j = (i * 0.618) % 1; ds = 5.5 - i * 0.85 + Math.sin(this.time * 2 + i) * 0.5; dx = (j - 0.5) * 7.4 - this.x * 0.7; }
      const back = h.ds > ds; h.ds = damp(h.ds, ds, back ? (h.ds > 0 && !wild ? 2.6 : 2) : 3, dt); const hs = this.s + h.ds, past = this.hist.get(Math.round(hs * 2)); let bx = past ? past[0] : this.x, by = past ? past[1] : 0; if (h.ds > 0.5) { bx = this.x; by = 0; }
      by = Math.min(by, 0.8) + Math.max(0, by - 0.8) * 0.12;       // they hop rather than leap, so they never block the view of her
      let want = clamp(bx + dx, -4.5, 4.5); if (!wild) for (let k = this.nextBlock; k < blocks.length; k++) { const b = blocks[k]; if (b.s > hs + 3.5) break; if (b.dead || b.kind === 'low' || b.s < hs - 0.8) continue; const q = want - b.x; if (Math.abs(q) < 1.25) want = b.x + (q >= 0 ? 1.35 : -1.35); }
      // Rushing past her or dropping back, they go round the side instead of between her and the camera.
      if (wild ? h.ds > -5 && h.ds < 1.5 : h.ds > -2.4) { const q = want - this.x, side2 = q >= 0 ? 2.1 : -2.1; if (Math.abs(q) < 2.1) want = Math.abs(this.x + side2) > 4.7 ? this.x - side2 : this.x + side2; }
      h.x = damp(h.x, want, h.join < 0.8 ? 3 : wild && h.ds < 1.5 ? 11 : 7, dt); const fly = SPECIES[h.id].gait === 'fly', sp = SPECIES[h.id]; const swim = ['paddle', 'dolphin', 'fish', 'hover', 'jelly'].includes(sp.gait);
      const gy = Math.max(by, fly ? 0.75 : swim ? 0.35 : 0); if (h.y > gy + 0.02 && h.join < 1.2) { h.vy -= G * this.grav * dt; h.y = Math.max(gy, h.y + h.vy * dt); } else h.y = damp(h.y, gy, 20, dt);
      const v = this.speed * (1 + clamp(ds - h.ds, -0.5, 1) * 0.1); h.stride += dt * (7.5 + v * 0.42) / Math.pow(sp.size, 0.5); const grow = 1 + Math.sin(clamp(h.join / 0.5) * Math.PI) * 0.25;
      tr.place(A, hs, h.x, h.y); st.critters.put(h.id, A.x, A.y, A.z, tr.yaw(hs) + (h.join < 0.7 ? (0.7 - h.join) * 9 : 0) - clamp((want - h.x) * 0.25, -0.5, 0.5), 1.02 * grow, h.stride, clamp(v / 11, 0.25, 1.15), { glow: h.gold ? 1.2 : wild ? 0.35 : 0.02 }); A.y -= h.y; st.blobs.put(A, 0.42 * sp.size + 0.1, h.y);
      if (wild && Math.random() < dt * 9) { A.y += 0.15; st.particles.burst(A, { n: 1, fixed: 1, col: [0xffe0a0, 0xe6c4ff], shape: 'puff', solid: true, speed: [0.5, 1.5], up: 1, life: [0.4, 0.8], size: [0.25, 0.9] }); }
    });
  }

  camera(dt, wild, turn) {
    const cam = this.g.cam, tall = this.g.aspect < 0.85, n = Math.min(this.herd.length, 18), T = this.tr; let back = (tall ? 8.0 : 7.3) + n * 0.07 + (wild ? 1.6 : 0), h = (tall ? 5.0 : 3.75) + n * 0.055 + (wild ? 0.5 : 0), look = tall ? 7.5 : 9;
    let fov = (tall ? 72 : 57) + clamp(this.speed - 12, 0, 12) * 0.55 + (wild ? 11 : 0); const intro = this.state === 'ready' ? 1 : clamp(1 - (this.time - (this.goT ??= this.time)) * 0.9);
    this.camX = damp(this.camX, this.x * 0.62, 7, dt); this.cb = this.cb === undefined || this.camSnap ? back : damp(this.cb, back, 3, dt); this.ch = this.ch === undefined || this.camSnap ? h : damp(this.ch, h, 3, dt); this.camSnap = false; this.fov = damp(this.fov, fov, 4, dt);
    // On big jumps the camera rises with the captain, so the leaping herd never fills the view.
    this.cy = damp(this.cy || 0, Math.max(0, this.y - 0.9), 6, dt); T.place(A, this.s - this.cb - this.cy * 0.25, this.camX, this.ch + Math.min(this.y, 0.9) * 0.3 + this.cy * 1.02); T.place(B, this.s + look, this.camX * 0.72, (tall ? 0.4 : 1.15) + Math.min(this.y, 0.9) * 0.22 + this.cy * 0.62);
    if (intro > 0.001) { const k = intro * intro * (3 - 2 * intro), a = this.stateT * 0.12; T.place(C, this.s + 4.4 - a, 2.6, 1.5); T.place(D, this.s, this.x, 1.0); A.lerp(C, k); B.lerp(D, k); fov = lerp(this.fov, tall ? 58 : 42, k); } else fov = this.fov;
    st_shake(this.st, dt, A); cam.position.copy(A); cam.lookAt(B); const bank = (T.heading(this.s + 14) - T.heading(this.s)) * 0.32; this.bank = damp(this.bank || 0, clamp(-bank - turn * 0.022, -0.14, 0.14), 4, dt); cam.rotateZ(this.bank); cam.fov = fov; T.place(this.focus || (this.focus = new THREE.Vector3()), this.s + 15, 0, 0);
    const fx = this.g.pipe.fx; fx.uRush.value = damp(fx.uRush.value, wild ? 0.6 : clamp((this.speed - 13) * 0.03, 0, 0.26), 5, dt); fx.uChroma.value = damp(fx.uChroma.value, wild ? 0.22 : 0.06, 5, dt); fx.uDof.value = damp(fx.uDof.value, 0, 3, dt);
  }

  /** Short hints the first time something new appears. */
  teach() {
    // The first time a key is needed, the game slows down at the right moment and stops before it is too late, until she presses it.
    const g = this.g, t = g.learn, v = Math.max(6, this.speed), brake = (d, stop, from) => (d < from ? 0.002 + 0.05 * clamp((d - stop) / (from - stop)) : 0); let hint = null, slow = 0; if (this.state === 'go' && this.wild <= 0) {
      if (!t.kick && this.lock && this.lock.kind === 'bubble' && this.lock.d < 30) { hint = 'kick'; slow = brake(this.lock.d, v * 0.6, v * 1.12); }
      else if (t.steer < 1 && this.s < this.start0 + 60) hint = 'steer';
      else if (!t.jump && this.y < 0.05) { for (let i = this.nextBlock; i < this.plan.blocks.length; i++) { const b = this.plan.blocks[i], d = b.s - this.s; if (d > 24) break; if (!b.dead && b.kind === 'low' && d > 0.8 && Math.abs(b.x - this.x) < 1.2) { hint = 'jump'; slow = brake(d, v * 0.2, v * 0.36); break; } } }
      if (!hint && !t.stampede && this.meter >= 1) hint = 'stampede';
    }
    this.teachSlow = slow; g.ui.hint(hint);
  }
  hud() { this.g.ui.hud({ hearts: this.hearts, animals: this.herd.length, need: this.need, gems: this.gems, meter: this.wild > 0 ? clamp(this.wild / 6.5) : this.meter, wild: this.wild > 0, ready: this.meter >= 1 && this.wild <= 0, progress: clamp((this.s - this.start0) / this.span) }); this.g.audio.energy(0.25 + 0.75 * clamp(this.herd.length / 11)); }
}

function st_shake(st, dt, v) { if (!save.shake) { st.shake = 0; return; } st.shake = Math.max(0, st.shake - dt * 1.5); const k = st.shake * st.shake * 0.55; if (k > 0.0005) { v.x += (Math.random() - 0.5) * k; v.y += (Math.random() - 0.5) * k; v.z += (Math.random() - 0.5) * k; } }
return { Run, st_shake };
})();

// ---------------------------------------------------------------- actors/keepers.js
PARTS_['actors/keepers.js'] = (() => {
// The six giant goalkeepers. Each is a sculpted body with a separate head and arms so it can dive, clap and sulk.
const { THREE, clamp, damp, smooth } = PARTS_['core/util.js'];
const { Sculpt } = PARTS_['core/sculpt.js'];
const { dress } = PARTS_['core/materials.js'];

const S = (r, d = 3) => new THREE.IcosahedronGeometry(r, d);
const GLOVE = 0xffffff, PURPLE = 0x8d3dff, Q = new THREE.Vector3(), I = new THREE.Matrix4();

const KEEPERS = [
  { name: 'Barnaby', kind: 'Bear', title: 'Barnaby The Bear', line: 'Nobody Gets Past My Big Fluffy Paws!', join: 'You Kick Like A Champion! Can I Be On Your Team?', tall: 6.2 },
  { name: 'Marshmallow', kind: 'Cat', title: 'Marshmallow The Cat', line: 'A Glowing Ball? I Will Bat It Away!', join: 'Purr-fect Shooting! I Want To Play Too!', tall: 5.9 },
  { name: 'Gus', kind: 'Gorilla', title: 'Gus The Gorilla', line: 'My Arms Are So Long, They Reach Both Posts!', join: 'Ooh Ooh! You Are Really Good! Let Me Join!', tall: 6.4 },
  { name: 'Ollie', kind: 'Octopus', title: 'Ollie The Octopus', line: 'I Have Eight Arms. Good Luck!', join: 'You Out-Shot Eight Arms! Team Up?', tall: 5.6 },
  { name: 'Pudge', kind: 'Penguin', title: 'Pudge The Penguin', line: 'Slide To The Left! Slide To The Right!', join: 'Brrr-illiant Goals! I Am On Your Team Now!', tall: 6.0 },
  { name: 'Luna', kind: 'Moon Lion', title: 'Luna The Moon Lion', line: 'Show Me A Shot As Bright As The Stars!', join: 'You Shine Brighter Than My Mane! Let Us Play Together!', tall: 6.5 },
];

function face(s, o) {
  // Eyes are added separately (they move); this places nose, mouth and cheeks.
  s.add(S(o.nr, 2), o.nose, { at: o.nosePos, scale: [1.3, 0.85, 0.7], gloss: 1 });
  for (const x of [1, -1]) s.add(new THREE.TorusGeometry(0.06, 0.011, 6, 12, Math.PI), 0x5a2a42, { at: [o.nosePos[0] + x * 0.058, o.nosePos[1] - 0.105, o.nosePos[2] - 0.012], rot: [0.2, x * 0.2, Math.PI] });
}

const plush = () => dress(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  glow: true, rim: 0.9, rimPow: 2.4, key: 'keeper',
  vPars: 'attribute float aGloss; varying float vGloss;', vBegin: 'vGloss = aGloss;', fPars: 'varying float vGloss;',
  fEmit: 'totalEmissiveRadiance += diffuseColor.rgb*.06; if(vGloss > .01){ vec3 hv = normalize(normalize(vViewPosition)+normalize((viewMatrix*vec4(uSunDir,0.)).xyz)); totalEmissiveRadiance += vec3(pow(max(dot(normal,hv),0.),50.)*1.2*vGloss); }',
});

// Everything is sculpted about 2 units tall and then scaled up.
const BUILD = [
  function bear() {
    const C = 0xb9743f, B = 0xf6d9a8; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.72, 0], [0.5, 0.55, 0.42], C, { k: 0.15 }).ell([0, 0.66, 0.14], [0.36, 0.42, 0.32], B, { k: 0.05, edge: 0.03 }).ell([0, 1.08, 0], [0.36, 0.25, 0.3], C, { k: 0.15 });
    head.ell([0, 0.2, 0.03], [0.42, 0.37, 0.36], C, { k: 0.08 }).ell([0, 0.1, 0.3], [0.2, 0.15, 0.17], B, { k: 0.05, edge: 0.03 });
    for (const x of [1, -1]) head.ell([x * 0.32, 0.5, -0.02], [0.14, 0.14, 0.08], C, { k: 0.05 }).ell([x * 0.31, 0.49, 0.045], [0.085, 0.085, 0.05], B, { k: 0.01, edge: 0.02 });
    face(head, { nosePos: [0, 0.17, 0.46], nr: 0.055, nose: 0x3a1f28 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; head.add(S(0.055, 1), i % 2 ? 0xffffff : 0xc89bff, { at: [Math.cos(a) * 0.33, 0.52 + Math.sin(a * 2) * 0.01, Math.sin(a) * 0.27 - 0.03], glow: 0.35 }); head.add(S(0.026, 1), 0xffd34d, { at: [Math.cos(a) * 0.36, 0.55, Math.sin(a) * 0.3 - 0.03], glow: 0.6 }); }
    arms(arm, C, 0.13, 0.62); legs(body, C, B); collar(body, 1.13, 0.27);
    return { body, head, arm, neck: [0, 1.2, 0.02], sh: [0.42, 1.03], eye: [0.15, 0.27, 0.345, 0.062], reach: 1 };
  },
  function cat() {
    const C = 0xfff4fb, B = 0xffd3e8; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.66, 0], [0.48, 0.54, 0.4], C, { k: 0.15 }).ell([0, 0.62, 0.13], [0.33, 0.4, 0.3], B, { k: 0.05, edge: 0.03 }).ell([0, 1.02, 0], [0.33, 0.24, 0.28], C, { k: 0.15 });
    body.cap([0, 0.4, -0.35], [0.45, 0.45, -0.6], 0.12, 0.12, C, { k: 0.08 }).cap([0.45, 0.45, -0.6], [0.68, 0.95, -0.55], 0.12, 0.11, C, { k: 0.05 }).cap([0.68, 0.95, -0.55], [0.6, 1.15, -0.5], 0.115, 0.08, 0xff9ed0, { k: 0.03, edge: 0.03 });
    head.ell([0, 0.2, 0.02], [0.44, 0.36, 0.36], C, { k: 0.08 }).ell([0.085, 0.09, 0.31], [0.12, 0.09, 0.1], 0xffffff, { k: 0.04 }).ell([-0.085, 0.09, 0.31], [0.12, 0.09, 0.1], 0xffffff, { k: 0.04 });
    for (const x of [1, -1]) { head.cap([x * 0.26, 0.42, 0], [x * 0.36, 0.72, -0.02], 0.15, 0.03, C, { k: 0.05 }).cap([x * 0.27, 0.46, 0.08], [x * 0.35, 0.65, 0.04], 0.09, 0.02, 0xff9ed0, { k: 0.01, edge: 0.02 }); for (let i = 0; i < 3; i++) head.add(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 4), 0xc6a2d8, { at: [x * 0.36, 0.12 - i * 0.045, 0.3], rot: [0, x * 0.4, x * (Math.PI / 2 + 0.16 - i * 0.16)] }); }
    face(head, { nosePos: [0, 0.145, 0.42], nr: 0.04, nose: 0xff6fa5 }); head.add(new THREE.TorusGeometry(0.05, 0.02, 6, 12), 0xff5fb4, { at: [0.3, 0.56, 0.12], glow: 0.3 });
    arms(arm, C, 0.12, 0.62); legs(body, C, 0xff9ed0); collar(body, 1.08, 0.25);
    body.add(S(0.075, 2), 0xffd23f, { at: [0, 0.98, 0.32], glow: 0.5, gloss: 1 });
    return { body, head, arm, neck: [0, 1.14, 0.02], sh: [0.38, 0.98], eye: [0.17, 0.235, 0.335, 0.07], iris: 0x35c48b, reach: 1.02 };
  },
  function gorilla() {
    const C = 0x4d4668, B = 0x8d86ab; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.62, 0], [0.45, 0.46, 0.38], C, { k: 0.15 }).ell([0, 0.98, 0.02], [0.54, 0.36, 0.38], C, { k: 0.18 }).ell([0, 0.92, 0.2], [0.36, 0.3, 0.24], B, { k: 0.05, edge: 0.03 });
    head.ell([0, 0.2, 0], [0.36, 0.35, 0.33], C, { k: 0.08 }).ell([0, 0.42, -0.05], [0.24, 0.2, 0.24], C, { k: 0.1 }).ell([0, 0.05, 0.22], [0.27, 0.19, 0.19], B, { k: 0.05, edge: 0.03 });
    for (const x of [1, -1]) head.ell([x * 0.12, 0.22, 0.24], [0.14, 0.12, 0.11], B, { k: 0.04, edge: 0.03 }).ell([x * 0.37, 0.18, 0], [0.08, 0.1, 0.05], B, { k: 0.04 }).add(S(0.026, 1), 0x2a2138, { at: [x * 0.055, 0.1, 0.415] });
    head.cap([-0.17, 0.345, 0.27], [0.17, 0.345, 0.27], 0.065, 0.065, C, { k: 0.05 }).add(new THREE.TorusGeometry(0.13, 0.016, 6, 16, Math.PI), 0x3a2b48, { at: [0, 0.03, 0.385], rot: [0.3, 0, Math.PI] });
    for (let i = 0; i < 5; i++) head.ell([(i - 2) * 0.11, 0.6 - Math.abs(i - 2) * 0.03, -0.02], [0.05, 0.12, 0.03], i % 2 ? 0x58e08a : 0x3fc7a0, { k: 0.02, edge: 0.03, rot: [0, 0, (i - 2) * -0.25] });
    arms(arm, C, 0.155, 0.82); legs(body, C, B); collar(body, 1.22, 0.24);
    return { body, head, arm, neck: [0, 1.22, 0.08], sh: [0.5, 1.08], eye: [0.12, 0.24, 0.33, 0.052], reach: 1.12 };
  },
  function octopus() {
    const C = 0xff6f9f, B = 0xffb3cd; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.55, 0], [0.42, 0.3, 0.38], C, { k: 0.12 });
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2 + 0.26, x = Math.sin(a), z = Math.cos(a); body.cap([x * 0.25, 0.5, z * 0.22], [x * 0.5, 0.13, z * 0.42], 0.13, 0.1, C, { k: 0.08 }).cap([x * 0.5, 0.13, z * 0.42], [x * 0.78, 0.12, z * 0.6], 0.1, 0.07, C, { k: 0.05 }).cap([x * 0.78, 0.12, z * 0.6], [x * 0.86, 0.28, z * 0.7], 0.07, 0.035, C, { k: 0.04 }); for (let j = 0; j < 3; j++) body.add(S(0.035, 1), B, { at: [x * (0.44 + j * 0.13), 0.2 - j * 0.03 + 0.03, z * (0.36 + j * 0.1) + 0.02] }); }
    head.ell([0, 0.34, -0.04], [0.5, 0.52, 0.46], C, { k: 0.1 }).ell([0, 0.08, 0.1], [0.38, 0.24, 0.34], C, { k: 0.12 }); for (const [x, y, z, r] of [[0.28, 0.66, 0.16, 0.09], [-0.2, 0.74, 0.18, 0.07], [-0.36, 0.5, 0.17, 0.06], [0.1, 0.83, 0.05, 0.055]]) head.ell([x, y, z], r, B, { k: 0.02, edge: 0.03 });
    head.add(new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI), 0x8a2450, { at: [0, 0.05, 0.435], rot: [0.1, 0, Math.PI] });
    arms(arm, C, 0.105, 0.86, B); collar(body, 0.78, 0.33);
    return { body, head, arm, neck: [0, 0.8, 0.02], sh: [0.36, 0.68], eye: [0.17, 0.26, 0.405, 0.075], reach: 1.1, wiggle: true };
  },
  function penguin() {
    const C = 0x33407c, B = 0xffffff; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.66, 0], [0.5, 0.62, 0.43], C, { k: 0.12 }).ell([0, 0.6, 0.12], [0.4, 0.53, 0.36], B, { k: 0.03, edge: 0.03 }).cap([0, 0.25, -0.35], [0, 0.12, -0.58], 0.12, 0.05, C, { k: 0.08 });
    head.ell([0, 0.17, 0], [0.38, 0.34, 0.34], C, { k: 0.1 }); for (const x of [1, -1]) head.ell([x * 0.13, 0.16, 0.18], [0.18, 0.2, 0.17], B, { k: 0.03, edge: 0.03 });
    head.cap([0, 0.1, 0.32], [0, 0.07, 0.5], 0.085, 0.035, 0xffa62b, { k: 0.02, edge: 0.02 });
    head.ell([0, 0.45, -0.02], [0.3, 0.12, 0.28], PURPLE, { k: 0.02, edge: 0.02 }).ell([0, 0.52, -0.02], [0.23, 0.14, 0.22], PURPLE, { k: 0.05 }).add(S(0.09, 2), 0xffffff, { at: [0, 0.7, -0.02] }); head.add(new THREE.TorusGeometry(0.31, 0.055, 8, 26), 0xffffff, { at: [0, 0.4, -0.01], rot: [Math.PI / 2, 0, 0], scale: [1, 0.94, 1] });
    for (const x of [1, -1]) body.ell([x * 0.2, 0.05, 0.16], [0.17, 0.06, 0.24], 0xffa62b, { k: 0.03, edge: 0.02 });
    arms(arm, C, 0.12, 0.6, null, true); collar(body, 1.16, 0.3);
    return { body, head, arm, neck: [0, 1.17, 0.02], sh: [0.42, 0.98], eye: [0.13, 0.215, 0.335, 0.055], reach: 1 };
  },
  function lion() {
    const C = 0xcdbcff, B = 0xf4eeff; const body = new Sculpt(), head = new Sculpt(), arm = [new Sculpt(), new Sculpt()];
    body.ell([0, 0.68, 0], [0.45, 0.52, 0.38], C, { k: 0.15 }).ell([0, 0.64, 0.13], [0.32, 0.4, 0.28], B, { k: 0.05, edge: 0.03 }).ell([0, 1.04, 0], [0.37, 0.25, 0.3], C, { k: 0.15 });
    body.cap([0, 0.35, -0.33], [-0.5, 0.35, -0.6], 0.075, 0.065, C, { k: 0.06 }).cap([-0.5, 0.35, -0.6], [-0.72, 0.8, -0.55], 0.065, 0.055, C, { k: 0.04 }).ell([-0.75, 0.95, -0.52], [0.13, 0.17, 0.13], 0xa75cff, { k: 0.04, glow: 1.0 });
    for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const a = (i + r * 0.5) / 13 * 6.283, R = r ? 0.52 : 0.42; head.ell([Math.sin(a) * R, 0.2 + Math.cos(a) * R * 0.98, -0.08 - r * 0.09], [0.13, 0.17, 0.11], r ? 0x7a3dff : 0xb06bff, { k: 0.05, edge: 0.05, glow: r ? 0.75 : 0.45, rot: [0, 0, -a] }); }
    head.ell([0, 0.2, 0.05], [0.37, 0.34, 0.33], C, { k: 0.05, edge: 0.03 }).ell([0.075, 0.09, 0.33], [0.115, 0.09, 0.1], B, { k: 0.04 }).ell([-0.075, 0.09, 0.33], [0.115, 0.09, 0.1], B, { k: 0.04 });
    for (const x of [1, -1]) head.ell([x * 0.29, 0.5, 0.05], [0.12, 0.12, 0.07], C, { k: 0.04 }).ell([x * 0.285, 0.49, 0.1], [0.07, 0.07, 0.045], 0xff9ed8, { k: 0.01, edge: 0.02 });
    face(head, { nosePos: [0, 0.155, 0.435], nr: 0.05, nose: 0x5b2fb0 }); const st = new THREE.OctahedronGeometry(0.075, 0); head.add(st, 0xfff0a8, { at: [0, 0.4, 0.36], scale: [0.7, 1.2, 0.35], glow: 1.6 });
    arms(arm, C, 0.125, 0.64); legs(body, C, B); collar(body, 1.12, 0.27);
    return { body, head, arm, neck: [0, 1.18, 0.02], sh: [0.41, 1.0], eye: [0.145, 0.25, 0.36, 0.06], iris: 0x7a3dff, reach: 1.06 };
  },
];

/** Arms point straight down from the shoulder and end in big goalkeeper gloves. */
function arms(list, col, r, len, dots, flipper) {
  list.forEach((s, i) => {
    const x = i ? -1 : 1;
    if (flipper) s.ell([0, -len * 0.45, 0], [0.09, len * 0.6, 0.17], col, { k: 0.06 });
    else s.cap([0, 0, 0], [0, -len * 0.5, 0], r * 1.15, r, col, { k: 0.06 }).cap([0, -len * 0.5, 0], [0, -len, 0.02], r, r * 0.86, col, { k: 0.05 });
    if (dots) for (let j = 0; j < 5; j++) s.add(S(0.036, 1), dots, { at: [0, -0.15 - j * 0.12, r * 0.85] });
    // glove: palm, four fingers and a thumb
    const y = -len - 0.02;
    s.ell([0, y - 0.09, 0.02], [0.165, 0.15, 0.085], GLOVE, { k: 0.03, edge: 0.02 });
    for (let f = 0; f < 4; f++) s.cap([(f - 1.5) * 0.078, y - 0.17, 0.02], [(f - 1.5) * 0.098, y - 0.32 + Math.abs(f - 1.5) * 0.025, 0.035], 0.05, 0.043, GLOVE, { k: 0.02 });
    s.cap([x * -0.13, y - 0.06, 0.03], [x * -0.235, y - 0.15, 0.06], 0.052, 0.044, GLOVE, { k: 0.03 });
    s.ell([0, y - 0.1, 0.09], [0.1, 0.09, 0.03], PURPLE, { k: 0.01, edge: 0.02, glow: 0.25 }).cap([0, y + 0.03, 0.0], [0, y + 0.0, 0.0], 0.13, 0.13, PURPLE, { k: 0.015, edge: 0.02, glow: 0.25 });
  });
}
function legs(s, col, pad) {
  for (const x of [1, -1]) s.cap([x * 0.22, 0.38, 0.02], [x * 0.25, 0.12, 0.06], 0.19, 0.16, col, { k: 0.08 }).ell([x * 0.26, 0.08, 0.16], [0.17, 0.1, 0.23], col, { k: 0.05 }).ell([x * 0.26, 0.085, 0.36], [0.1, 0.075, 0.04], pad, { k: 0.01, edge: 0.02 });
}
function collar(s, y, r) { s.add(new THREE.TorusGeometry(r, 0.06, 8, 28), PURPLE, { at: [0, y, 0.01], rot: [Math.PI / 2, 0, 0], glow: 0.2 }); }

/** Goalkeepers that are already sculpted: index -> { d, geo }. Only the one of the current world is kept. */
const READY = new Map(), CELLS = [0.036, 0.033, 0.03, 0.03], partsOf = (d) => [d.body, d.head, d.arm[0], d.arm[1]];
/** Sculpts a goalkeeper in small steps while his world loads, so that nothing stands still when he steps onto the pitch. */
async function prepareKeeper(i, pause, go) {
  if (READY.has(i)) return; const d = BUILD[i](), geo = []; for (const [n, s] of partsOf(d).entries()) { await pause(); if (!go()) { geo.forEach((g) => g.dispose()); return; } const g = s.build(CELLS[n]); g.userData.kept = true; skinOf(g); geo.push(g); } READY.set(i, { d, geo });
}
/** The other worlds' goalkeepers can go. */
function forgetKeepers(but) { for (const [i, k] of READY) if (i !== but) { k.geo.forEach((g) => g.dispose()); READY.delete(i); } }
/** Points all over a shape, just as it is drawn, about 20 cm apart. */
function skinOf(g) {
  if (g.userData.skin) return g.userData.skin; const q = g.attributes.position, seen = new Set(), out = [], c = (v) => Math.round(v / 0.065) + 99; let far = 0;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = (c(x) * 256 + c(y)) * 256 + c(z); if (seen.has(k)) continue; seen.add(k); out.push(x, y, z); far = Math.max(far, Math.hypot(x, y, z)); }
  return (g.userData.skin = { p: new Float32Array(out), far });
}

class Keeper {
  constructor(index) {
    this.info = KEEPERS[index];
    const had = READY.get(index), d = had ? had.d : BUILD[index](); this.def = d;
    this.mat = plush();
    this.root = new THREE.Group();        // placed on the goal line
    this.tilt = new THREE.Group(); this.root.add(this.tilt);
    const scale = this.info.tall / 2; this.scale = scale; this.tilt.scale.setScalar(scale);
    this.parts = []; const mk = (s, parent, cell) => { const m = new THREE.Mesh(had ? had.geo[this.parts.length] : s.build(cell), this.mat); this.parts.push(m); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m; };
    this.body = new THREE.Group(); this.tilt.add(this.body); mk(d.body, this.body, 0.036);
    this.head = new THREE.Group(); this.head.position.set(...d.neck); this.body.add(this.head); mk(d.head, this.head, 0.033);
    this.arms = [1, -1].map((x, i) => { const g = new THREE.Group(); g.position.set(x * d.sh[0], d.sh[1], 0.02); this.body.add(g); mk(d.arm[i], g, 0.03); return g; });
    // Eyes follow the ball.
    const [ex, ey, ez, er] = d.eye; this.eyes = [];
    const wm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9a90b0, emissiveIntensity: 0.4 }), im = new THREE.MeshBasicMaterial({ color: d.iris || 0x7a4a2a }), pm = new THREE.MeshBasicMaterial({ color: 0x140a1e }), hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5) });
    for (const x of [1, -1]) {
      const g = new THREE.Group(); g.position.set(x * ex, ey, ez); g.rotation.y = x * 0.22;
      const w = new THREE.Mesh(S(er * 1.35), wm); w.scale.set(1, 1.16, 0.62); g.add(w);
      const p = new THREE.Group(); p.position.z = er * 0.5; g.add(p);
      const a = new THREE.Mesh(S(er * 0.92), im); a.scale.set(1, 1.1, 0.5); p.add(a);
      const b = new THREE.Mesh(S(er * 0.66), pm); b.scale.set(1, 1.1, 0.5); b.position.z = er * 0.17; p.add(b);
      const h = new THREE.Mesh(S(er * 0.26, 1), hm); h.position.set(-er * 0.24, er * 0.34, er * 0.48); p.add(h);
      g.userData.p = p; this.head.add(g); this.eyes.push(g);
    }
    this.t = Math.random() * 9; this.state = 'ready'; this.st = 0; this.x = 0; this.lean = 0; this.dive = { lean: 0, lift: 0, high: 0 }; this.v = { a: [0.5, 0.5], o: [0.5, 0.5], roll: 0, y: 0, squash: 1, head: 0, blink: 1, hx: 0 };
    this.blinkT = 2;
  }
  set(state) { this.state = state; this.st = 0; }
  dispose() { this.root.traverse((o) => { if (o.isMesh && !o.geometry.userData.kept) o.geometry.dispose(); }); this.mat.dispose(); }

  /** Remember how he stands, so that a dive can be tried out in advance, and go back to it. */
  pose() { const { t, st, state, x, lean, dive, blinkT, v } = this; return { t, st, state, x, lean, dive, blinkT, v: { ...v, a: [...v.a], o: [...v.o] } }; }
  back(p) { Object.assign(this, p, { v: { ...p.v, a: [...p.v.a], o: [...p.v.o] } }); }
  /** What a ball can hit. */
  skin() { return this.points ??= this.parts.map((m) => ({ m, ...skinOf(m.geometry) })); }
  /** How far is this place (in the world) from the nearest part of him, in metres? Anything beyond `most` counts as `most`. */
  gap(place, most = 4) {
    let best = (most / this.scale) ** 2; for (const { m, p, far } of this.skin()) {
      Q.copy(place).applyMatrix4(I.copy(m.matrixWorld).invert()); const l = Q.length() - far; if (l > 0 && l * l > best) continue;
      for (let i = 0; i < p.length; i += 3) { const x = p[i] - Q.x, y = p[i + 1] - Q.y, z = p[i + 2] - Q.z, d = x * x + y * y + z * z; if (d < best) best = d; }
    } return Math.sqrt(best) * this.scale;
  }

  /** ball: world position for the eyes to follow. */
  update(dt, ball) {
    this.t += dt; this.st += dt; const t = this.t, s = this.st, v = this.v;
    // targets: arm raise (0 down, 3 up), arm spread, body roll, lift, head tilt
    let a = [0.55, 0.55], o = [0.75, 0.75], roll = 0, y = 0, sq = 1 + Math.sin(t * 2.4) * 0.012, hx = 0, hz = Math.sin(t * 1.3) * 0.05, rate = 9, yaw = 0;
    const st = this.state;
    if (st === 'ready') { const b = Math.sin(t * 5.2); y = Math.abs(b) * 0.05; roll = Math.sin(t * 2.6) * 0.05 + this.lean; a = [0.75 + b * 0.12, 0.75 - b * 0.12]; o = [0.95, 0.95]; }
    else if (st === 'distract') { hz = 0.35; hx = -0.35; yaw = 0.5 * Math.sin(s * 1.5); a = [0.25, 2.5 + Math.sin(s * 9) * 0.15]; o = [0.3, 0.25]; roll = 0.06; }
    else if (st === 'dive') { const d = this.dive; roll = -d.lean * smooth(0, 0.2, s); y = d.lift / this.scale * Math.sin(clamp(s / 0.75) * Math.PI); a = [2.6, 2.6]; o = d.lean > 0 ? [0.5, 0.15] : [0.15, 0.5]; if (Math.abs(d.lean) < 0.23) { o = [0.4, 0.4]; a = d.high > 0.5 ? [2.95, 2.95] : [1.3, 1.3]; } if (d.low) sq = 0.88; rate = 22; hx = 0.1; }
    else if (st === 'save') { a = [1.35, 1.35]; o = [0.08, 0.08]; hx = 0.25; sq = 1 + Math.sin(s * 14) * 0.03; roll = Math.sin(s * 8) * 0.08; }
    else if (st === 'proud') { a = [2.7 + Math.sin(s * 9) * 0.25, 2.7 - Math.sin(s * 9) * 0.25]; o = [0.5, 0.5]; y = Math.abs(Math.sin(s * 6)) * 0.12; hz = Math.sin(s * 6) * 0.16; }
    else if (st === 'sad') { a = [0.05, 0.05]; o = [0.12, 0.12]; hx = 0.42; hz = Math.sin(s * 3) * 0.12; sq = 0.95; roll = Math.sin(s * 1.5) * 0.04; }
    else if (st === 'dizzy') { a = [0.4, 0.4]; o = [1.2 + Math.sin(s * 7) * 0.3, 1.2 - Math.sin(s * 7) * 0.3]; roll = Math.sin(s * 5) * 0.22; hz = Math.cos(s * 5) * 0.32; hx = Math.sin(s * 5) * 0.2; }
    else if (st === 'happy') { a = [2.8, 2.8]; o = [0.45 + Math.sin(s * 10) * 0.3, 0.45 + Math.sin(s * 10) * 0.3]; y = Math.abs(Math.sin(s * 5)) * 0.26; sq = 1 + Math.cos(s * 10) * 0.05; hz = Math.sin(s * 5) * 0.14; }
    else if (st === 'wave') { a = [0.3, 2.75]; o = [0.3, 0.5 + Math.sin(s * 8) * 0.4]; hz = -0.12; y = Math.abs(Math.sin(s * 3)) * 0.05; }
    for (let i = 0; i < 2; i++) { v.a[i] = damp(v.a[i], a[i], rate, dt); v.o[i] = damp(v.o[i], o[i], rate, dt); }
    v.roll = damp(v.roll, roll, rate * 1.1, dt); v.y = damp(v.y, y, rate * 1.4, dt); v.squash = damp(v.squash, sq, 12, dt); v.hx = damp(v.hx, hx, 8, dt); v.head = damp(v.head, hz, 8, dt); v.yaw = damp(v.yaw || 0, yaw, 6, dt);
    this.root.position.x = this.x;
    this.tilt.position.y = v.y * this.scale; this.tilt.rotation.z = v.roll;
    this.body.scale.set(2 - v.squash, v.squash, 2 - v.squash);
    this.head.rotation.set(v.hx, v.yaw, v.head);
    this.arms.forEach((g, i) => { const x = i ? -1 : 1, w = this.def.wiggle ? Math.sin(t * 4 + i * 2) * 0.12 : 0; g.rotation.set(-v.a[i] * (v.a[i] < 1.6 ? 0.62 : 0.15), 0, x * (v.a[i] < 1.6 ? v.o[i] * 0.8 : Math.PI - v.o[i] * 0.75) + w); });
    // blinking and looking at the ball
    this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 1.5 + Math.random() * 3; const bl = this.blinkT < 0.12 ? 0.12 : st === 'sad' ? 0.6 : st === 'happy' ? 0.82 : 1; v.blink = damp(v.blink, bl, 40, dt);
    for (const e of this.eyes) {
      e.scale.y = v.blink; const p = e.userData.p, r = this.def.eye[3];
      if (st === 'dizzy') { p.position.x = Math.cos(s * 9) * r * 0.42; p.position.y = Math.sin(s * 9) * r * 0.42; }
      else if (ball) { const w = e.worldToLocal(this._w ? this._w.copy(ball) : (this._w = ball.clone())); const l = Math.hypot(w.x, w.y, w.z) || 1; p.position.x = damp(p.position.x, clamp(w.x / l * 1.3, -1, 1) * r * 0.42, 12, dt); p.position.y = damp(p.position.y, clamp(w.y / l * 1.3, -1, 1) * r * 0.42, 12, dt); }
    }
  }
}
return { KEEPERS, prepareKeeper, forgetKeepers, Keeper };
})();

// ---------------------------------------------------------------- world/track.js
PARTS_['world/track.js'] = (() => {
// The winding path. Everything in a run is placed by distance along it (s), sideways offset (x) and height (y).
const { THREE, makeRng, smooth, clamp } = PARTS_['core/util.js'];

const ARENA = { goal: 60, centre: 40, radius: 34 };     // metres past the finish line

class Track {
  constructor({ length, seed = 1, bend = 0.5, hill = 5, lead = 80, tail = 190 }) {
    this.length = length; this.lead = lead; this.tail = tail;
    const n = this.n = Math.ceil(length + lead + tail) + 2;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n); this.th = new Float32Array(n);
    const r = makeRng(seed), a = [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28];
    const heading = (s) => bend * (0.62 * Math.sin(s / 92 + a[0]) + 0.38 * Math.sin(s / 51 + a[1])) * smooth(-20, 60, s) * (1 - smooth(length - 150, length - 40, s));
    const height = (s) => hill * (0.6 * Math.sin(s / 74 + a[2]) + 0.4 * Math.sin(s / 39 + a[3])) * smooth(-10, 90, s) * (1 - smooth(length - 170, length - 50, s));
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const s = i - lead, t = heading(s);
      this.px[i] = x; this.pz[i] = z; this.py[i] = height(s); this.th[i] = t;
      x += Math.sin(t); z -= Math.cos(t);
    }
    // Move the start line to the middle of the world.
    const ox = this.px[lead], oz = this.pz[lead];
    for (let i = 0; i < n; i++) { this.px[i] -= ox; this.pz[i] -= oz; }
    const end = this.place(new THREE.Vector3(), length + ARENA.centre, 0, 0);
    this.arena = { x: end.x, z: end.z, y: end.y, th: this.heading(length + ARENA.centre) };
  }
  at(arr, s) { const f = clamp(s + this.lead, 0, this.n - 1.001), i = f | 0, t = f - i; return arr[i] + (arr[i + 1] - arr[i]) * t; }
  heading(s) { return this.at(this.th, s); }
  y(s) { return this.at(this.py, s); }
  /** Turn towards which something running along the path should face. */
  yaw(s) { return Math.PI - this.heading(s); }
  place(out, s, x, y) {
    const t = this.heading(s), c = Math.cos(t), n = Math.sin(t);
    return out.set(this.at(this.px, s) + c * x, this.at(this.py, s) + y, this.at(this.pz, s) + n * x);
  }
}
return { ARENA, Track };
})();

// ---------------------------------------------------------------- game/shootout.js
PARTS_['game/shootout.js'] = (() => {
// The shootout: aim, kick, and out-think a giant animal goalkeeper with the whole stadium watching.
const { THREE, clamp, damp, lerp, smooth, save, readTime } = PARTS_['core/util.js'];
const { U } = PARTS_['core/materials.js'];
const { SPECIES } = PARTS_['actors/species.js'];
const { Keeper } = PARTS_['actors/keepers.js'];
const { RADIUS } = PARTS_['actors/ball.js'];
const { uCheer } = PARTS_['actors/critters.js'];
const { ARENA } = PARTS_['world/track.js'];
const { st_shake } = PARTS_['game/run.js'];

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
const CROUCH = { lean: 0, lift: 0, high: 0, low: true };          // about to jump
const GRAZE = 0.08;                  // a ball that comes this close (metres) counts as touched, so that every goal has clear air around it
const SPOT = 2;                      // the ball waits here (metres in front of the arena centre)

class Shootout {
  constructor(game, stage, tune, info) {
    this.g = game; this.st = stage; this.w = stage.world; this.k = tune.keeper; this.info = info; const a = this.a = this.w.arena; a.updateMatrixWorld(true); this.goal = this.w.goal; this.gz = this.goal.z;
    this.keeper = new Keeper(this.w.index); this.keeper.root.position.z = this.gz + 1.5; a.add(this.keeper.root); this.keeper.set('wave'); this.keeper.skin(); this.hello = Math.max(3.6, 0.9 + readTime(`${this.keeper.info.title} ${this.keeper.info.line}`));          // long enough to read what he says; a tap goes on at once
    this.shots = 5 + Math.min(3, Math.floor(info.herd.length / 5)); this.need = 3; this.taken = 0; this.scored = 0; this.log = []; this.state = 'intro'; this.t = 0; this.time = 0; this.scale = 1;
    this.ax = 0; this.ay = 2.2; this.super = info.meter >= 1; this.armed = false; this.kx = 0; this.nap = 4 + Math.random() * 3; this.napT = 0; this.ring = 0; this.ball = { x: 0, y: RADIUS, z: SPOT }; this.star = { x: 3, y: 3, t: 0, on: false }; this.cheer = 0.35; this.cam = null; this.lost = 0; this.k0 = 0; this.plan = this.mood = null; this.posed = false;
    this.herd = info.herd.map((h, i) => { const side = i % 2 ? 1 : -1, r = Math.floor(i / 2); return { ...h, tx: side * (8.4 + (r % 2) * 1.9), tz: 0.6 - Math.floor(r / 2) * 2.7 - (r % 2) * 1.2, x: (Math.random() - 0.5) * 7, z: ARENA.centre - 6 + Math.random() * 6 + r, ph: Math.random() * 9 }; });
    this.reticle = this.makeReticle(); a.add(this.reticle); this.power = this.makeRing(); a.add(this.power); this.starMesh = this.makeStar(); a.add(this.starMesh); this.fly1 = this.makeButterfly(); a.add(this.fly1); this.run = ARENA.centre - 11; this.cx = 0;
    game.input.clear(); game.ui.shootHud({ shots: this.shots, log: this.log, need: this.need, scored: 0, super: this.super, name: this.keeper.info.name });
  }
  makeReticle() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, uniforms: { uTime: U.uTime, uA: { value: 0 }, uHot: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float uTime, uA, uHot;
        float line(float d, float w){ return 1.-smoothstep(w, w+.035, abs(d)); }
        void main(){ float r = length(v), a = atan(v.y,v.x), q = r-.7, sp = cos((a+uTime*1.3)*4.), x = min(abs(v.x),abs(v.y)), arm = smoothstep(.42,.5,r)*(1.-smoothstep(.9,.98,r)); vec3 c = mix(vec3(.93,.84,1.),vec3(1.,.38,.0),uHot);
          float k = max(max(line(q,.03)*smoothstep(-.35,.1,sp), line(r-.38,.015)*.85), max(1.-smoothstep(.06,.1,r), line(x,.01)*arm));
          float e = max(max(line(q,.075)*smoothstep(-.5,-.05,sp), line(r-.38,.05)), max(1.-smoothstep(.11,.16,r), line(x,.045)*arm));
          float al = max(k, e*.75); gl_FragColor = vec4((mix(vec3(.07,.0,.2), c*(1.3+uHot*.9), k)*al+c*exp(-q*q*30.)*(.1+.25*uHot))*uA, al*uA); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), m); q.renderOrder = 41; q.frustumCulled = false; return q;
  }
  makeRing() {
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uR: { value: 1 }, uGold: { value: 0 }, uA: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uR, uGold, uA; void main(){ float r = length(v); float zone = smoothstep(.055,.0,abs(r-.3)-.035)*.55; float ring = smoothstep(.03,.0,abs(r-uR)-.012); vec3 c = mix(vec3(.75,.42,1.),vec3(1.,.8,.25),uGold); gl_FragColor = vec4((vec3(1.,.78,.25)*zone*(.7+uGold)+c*ring*(1.5+uGold)+c*exp(-r*r*7.)*.22)*uA*(1.-smoothstep(.95,1.,r)),1.); }' });
    const q = new THREE.Mesh(g, m); q.position.set(0, 0.09, SPOT); q.scale.setScalar(2.1); q.renderOrder = 11; return q;
  }
  makeStar() {
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? 0.32 : 0.68; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 }), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: 1.5 })); m.visible = false; return m;
  }
  /** A glowing butterfly that sometimes steals the goalkeeper's attention. */
  makeButterfly() {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.75, 0.95, 0.85, 0.85, 0.3); s.bezierCurveTo(0.8, 0.02, 0.4, -0.02, 0.12, -0.02); s.bezierCurveTo(0.6, -0.15, 0.68, -0.62, 0.36, -0.62); s.bezierCurveTo(0.16, -0.62, 0.05, -0.3, 0, 0);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 2.2), side: THREE.DoubleSide, transparent: true, opacity: 0.95 }), q = new THREE.ShapeGeometry(s, 8); for (const x of [1, -1]) { const w = new THREE.Mesh(q, m); w.scale.set(x, 1, 1); g.add(w); } const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 3, 8), new THREE.MeshBasicMaterial({ color: 0x3a1680 })); g.add(b); g.visible = false; return g;
  }
  local(out, x, y, z) { return this.a.localToWorld(out.set(x, y, z)); }

  shoot() {
    const gold = this.isGold(), sup = this.armed; this.state = 'fly'; this.t = 0; this.taken++; this.st.captain.kick(); const T = (gold ? 0.62 : 0.86) * this.k.power * (sup ? 0.75 : 1); this.T = T;
    const wob = gold || sup ? 0.0 : 0.35, size = RADIUS * (sup ? 2 : 1.15), wide = this.goal.W - 0.26 - size; this.to = { x: clamp(this.ax + (Math.random() - 0.5) * wob, -wide, wide), y: clamp(this.ay + (Math.random() - 0.5) * wob, size + 0.08, this.goal.H - 0.26 - size) }; /* the whole ball stays between the posts */ this.curve = (this.ax - this.cx) * -0.22 + (Math.random() - 0.5) * 0.6; this.sup = sup;
    this.g.audio.sfx('kick', { power: gold || sup ? 1.3 : 0.9 }); if (gold) { this.g.taught('power'); this.g.ui.toast('Power Kick!', 'gold'); } if (sup) { this.g.taught('super'); this.super = this.armed = false; this.g.audio.sfx('stampede'); this.st.shake = 0.6; }
    this.st.particles.burst(this.st.ball.pos, { n: gold ? 34 : 16, col: gold ? [0xffe27a, 0xffffff, 0xd39bff] : [0xd9b0ff, 0xffffff], shape: 'streak', speed: [3, 10], life: [0.2, 0.5], size: [0.2, 0.03] });
    // Decide now what the goalkeeper tries. Whether he stops the ball is only decided by a touch, during the flight.
    const k = this.k, react = sup ? T * 0.3 : k.react * (this.napT > 0 ? 2.3 : 1) * (gold ? 1.25 : 1), time = Math.max(0, T - react), dx = this.to.x - this.kx, speed = lerp(7, 13.5, k.read), can = k.reach + time * speed * 0.55; const tall = this.to.y > 4.1 ? 0.78 : 1; const lead = Math.abs(dx) / Math.max(0.4, can * tall);
    this.saved = false; this.react = react; this.k0 = 0; this.plan = this.keeper.dive = null; if (react < T * 0.85) { this.plan = this.decide(!sup && (Math.abs(dx) < 1.1 || (lead < 1 && Math.random() < 1.285 - lead * 1.05))); } this.g.ui.hint(null);
  }
  /** Where the ball is after a part k (0 to 1) of its way to the goal. */
  path(k, out) { const m = Math.sin(k * Math.PI); out.x = this.to.x * k + m * this.curve; out.y = lerp(RADIUS, this.to.y, Math.pow(k, 0.8)) + m * 0.5; out.z = lerp(SPOT, this.gz - 0.2, k); return out; }
  /** What he does at time t of the flight, the same in the try-out and for real. Returns where he then stands. */
  act(p, t, dt, x) {
    const K = this.keeper, start = this.react + p.late; if (p.late && t > this.react && t <= start && K.dive !== CROUCH) { K.dive = CROUCH; K.set('dive'); } if (t <= start) return x;
    if (K.dive !== p) { K.dive = p; K.set('dive'); K.st = Math.max(0, t - start - dt); } return damp(x, p.to, 9, Math.min(dt, t - start));
  }
  /** Plays a plan through in advance with his real body: how far does the ball stay away from him (metres, 0 or less is a touch)? */
  trial(plan) {
    const K = this.keeper, was = K.pose(), h = 1 / 60, b = {}, size = RADIUS * (this.sup ? 2 : 1.15) + GRAZE; let x = this.kx, near = 9;
    for (let t = h; t < this.T + h && near > 0; t += h) {
      x = this.act(plan, t, h, x); K.x = x; K.update(h, null); let fresh = false;
      for (const q of [0.5, 0]) { this.path(clamp((t - q * h) / this.T), b); if (Math.abs(b.z - K.root.position.z) > 3) continue; if (!fresh) { fresh = true; K.root.updateMatrixWorld(true); } near = Math.min(near, K.gap(this.local(A, b.x, b.y, b.z)) - size); }
    }
    K.back(was); return near;
  }
  /** A save, or one of the ways goalkeepers miss: too late, too short, over the ball, under it, or the wrong way. There is always clear air between him and a ball he misses. */
  decide(want) {
    const cross = (SPOT - this.gz - 1.5) / (SPOT - this.gz + 0.2), at = this.path(cross, {}), dx = at.x - this.kx, a = Math.abs(dx), side = dx < 0 ? -1 : 1, high = clamp((at.y - 1) / 3.6), any = (p, q) => p + Math.random() * (q - p);
    const go = (cost, step, lean, lift, late = 0) => { const p = { cost, to: this.kx + step * side, lean: lean * side, lift, high, late }; p.gap = this.trial(p); return p; };
    const lift = clamp(at.y - 2.8, 0.55, 2), step = clamp(a * 0.35, 0, 2.6), lean = a < 1.3 ? a * 0.1 : clamp(Math.atan2(a - step, Math.max(0.8, at.y - lift)), 0.24, 1.15); let best = null;
    if (want) for (const e of [0, -0.16, 0.16, -0.32, 0.32]) for (const q of [1, 1.6, 0.4]) { const p = go(0, step * q, clamp(lean + e, 0, 1.2), lift); if (p.gap < -0.04) return p; if (!best || p.gap < best.gap) best = p; }
    const away = (k) => go(k, -any(1.6, 3), -any(0.55, 0.95), any(0.6, 1.2)), wait = cross * this.T - this.react + any(-0.05, 0.04);
    const ideas = this.sup ? [go(0, -any(2.8, 3.6), -0.9, 1.5), away(0)] : [go(0, step, lean, lift, Math.max(0.05, wait)), ...[0.25, 0.45, 0.65, 0.85].map((f) => go(0.1, step * 0.6, lean * f, lift * f)), go(0.2, step, 1.05, 2.1), go(0.2, step * 1.2, 1.15, 0.55), away(a < 2.6 ? 0.1 : 1.1)];
    const score = (p) => Math.max(0.6 - p.gap, (p.gap - 0.6) * 0.35) + p.cost + Math.random() * 0.35, fits = ideas.filter((p) => p.gap > (p.cost === 0.2 ? 0.75 : 0.42)).map((p) => [score(p), p]).sort((p, q) => p[0] - q[0]);
    return fits[0]?.[1] || best || ideas.sort((p, q) => q.gap - p.gap)[0];
  }
  isGold() { return Math.abs(this.ringR - 0.3) < 0.105; }
  /** A tap on the goal (or just beside it) aims right there. A tap anywhere else keeps the aim. */
  tapAt(q) { if (!q) return false; const p = this.pick(q.x / q.w * 2 - 1, 1 - q.y / q.h * 2), W = this.goal.W, H = this.goal.H; if (!p || Math.abs(p.x) > W + 1.5 || p.y > H + 1.6 || p.y < -0.6) return false; this.ax = clamp(p.x, -W + 0.4, W - 0.4); this.ay = clamp(p.y, 0.5, H - 0.5); return true; }
  /** A quick flick that starts at the ball sends it where the finger was heading. */
  flickAt(f) {
    if (!f.onBall) return false; const gy = (1 - this.local(B, 0, this.goal.H * 0.5, this.gz).project(this.g.cam).y) / 2 * f.to.h, k = (gy - f.from.y) / (f.to.y - f.from.y); return this.tapAt(f.to) || this.tapAt({ ...f.to, x: f.from.x + (f.to.x - f.from.x) * k, y: gy });
  }
  starHit() { return this.star.on && Math.hypot(this.to.x - this.star.x, this.to.y - this.star.y) < 1.15; }

  update(dt0) {
    const g = this.g, st = this.st, inp = g.input; this.t += dt0; const dt = dt0 * this.scale; this.time += dt; const cap = st.captain, T = this.t; st.begin();
    let cheer = 0.35, capSpeed = 0, capCheer = 0, tz = SPOT + 1.35, faceBack = false;

    if (this.state === 'intro') {
      this.run = damp(this.run, tz, 1.5, dt); capSpeed = clamp((this.run - tz) * 0.35, 0, 1.1); this.cx = damp(this.cx, 0, 2, dt);
      if (!this.said && T > 0.9) { this.said = true; g.ui.speech(this.keeper.info.title, this.keeper.info.line); g.audio.sfx('growl'); } if (T > this.hello || (T > 1.4 && (inp.take('kick') || inp.take('jump')))) { this.state = 'aim'; this.t = 0; g.ui.speech(null); this.keeper.set('ready'); inp.clear(); this.newStar(); }
    } else {
      this.run = damp(this.run, tz, 6, dt);
      if (this.state === 'aim') {
        const b0 = this.ball, [dx, dy] = inp.drag(), W = this.goal.W - 0.4, k = 15 / inp.span; this.ax += dx * k; this.ay -= dy * k; this.ax += inp.steer * 9.5 * dt + inp.taps() * 0.35; this.ay += inp.climb * 6.5 * dt;
        if (!inp.usedTouch && performance.now() - inp.mouse.moved < 120) { const p = this.pick(inp.mouse.x, inp.mouse.y); if (p) { this.ax = p.x; this.ay = p.y; } } this.ax = clamp(this.ax, -W, W); this.ay = clamp(this.ay, 0.5, this.goal.H - 0.5);
        this.ring = (this.ring + dt / 1.35) % 1; this.ringR = lerp(0.95, 0.12, this.ring);
        if (inp.take('stampede') && this.super && this.time - (this.armedAt ?? -9) > 0.5) { this.armedAt = this.time; /* a double tap means it once */ this.armed = !this.armed; g.audio.sfx('ready'); g.ui.shootHud({ armed: this.armed }); } const flick = inp.flick, L = g.learn; inp.flick = null;
        // Did a finger that has just come down land on the ball? Asked at once, because the camera may still be moving.
        for (const p of inp.active.values()) if (p.onBall === undefined) { const q = this.local(A, b0.x, b0.y, b0.z).project(g.cam), w = g.canvas.clientWidth, h = g.canvas.clientHeight; p.onBall = Math.hypot((q.x + 1) / 2 * w - p.x0, (1 - q.y) / 2 * h - p.y0) < Math.max(80, h * 0.17); }
        if (T > 0.25 && flick && performance.now() - flick.t < 250 && this.flickAt(flick)) { g.taught('aim'); this.shoot(); }
        else if (T > 0.25 && inp.take('kick', 280)) { if (this.tapAt(inp.spot) || !inp.usedTouch) g.taught('aim'); this.shoot(); }
        else { this.moveKeeper(dt); g.ui.hint(this.napT > 0 ? 'nap' : T > 8 ? null : !(L.aim >= 1) ? 'aim' : this.super && !this.armed && !L.super ? 'paw' : !L.power && this.taken > 0 ? 'power' : null); }
      } else if (this.state === 'fly') this.fly(dt); else if (this.state === 'after') { this.after(dt); cheer = this.last === 'goal' ? 1.5 : 0.2; capCheer = this.last === 'goal' ? 1 : 0; faceBack = this.last === 'goal'; }
      else if (this.state === 'won' || this.state === 'lost') { cheer = this.state === 'won' ? 1.6 : 0.4; capCheer = this.state === 'won' ? 1 : 0; faceBack = this.state === 'won'; this.finale(dt); }
    }
    // captain, ball and herd
    this.cx = damp(this.cx, this.state === 'aim' ? -this.ax * 0.16 : this.cx, 5, dt); this.local(cap.root.position, this.cx + (this.state === 'intro' ? 0 : -0.25), 0, this.run); this.turnA = damp(this.turnA ?? 0, faceBack ? 1 : 0, 5, dt); cap.root.rotation.y = this.a.rotation.y + Math.PI + clamp(this.ax * 0.045, -0.4, 0.4) + this.turnA * Math.PI * (this.state === 'won' ? 0.86 : 0.8); cap.root.visible = true; cap.setPose('run'); cap.update(dt, { speed: capSpeed, air: false, turn: 0, cheer: capCheer }); st.blobs.put(cap.root.position, 0.42);
    const b = this.ball, ball = st.ball; if (this.state === 'intro') { b.x = this.cx + 0.1; b.z = Math.max(SPOT, this.run - 1.1); b.y = RADIUS; } this.local(ball.pos, b.x, b.y, b.z); ball.roll(1.4); ball.power = damp(ball.power, this.armed || (this.state === 'fly' && this.sup) ? 2.6 : this.state === 'fly' ? 1.7 : 0.8, 8, dt); ball.size = damp(ball.size, this.armed || this.sup ? 2.0 : 1.15, 7, dt); ball.update(dt, g.cam.position); this.local(A, b.x, 0, b.z); st.blobs.put(A, 0.36 * ball.size, b.y);
    this.herd.forEach((h, i) => { h.x = damp(h.x, h.tx, 1.9, dt); h.z = damp(h.z, h.tz, 1.7, dt); const go = clamp(Math.hypot(h.x - h.tx, h.z - h.tz) * 0.5), hop = cheer > 1 ? Math.abs(Math.sin(this.time * 6 + h.ph)) * 0.5 : 0; h.stride += dt * (3 + go * 11 + (cheer > 1 ? 8 : 0)); const fly = SPECIES[h.id].gait === 'fly' ? 0.7 : 0; this.local(A, h.x, hop + fly, h.z); st.critters.put(h.id, A.x, A.y, A.z, this.a.rotation.y + Math.PI + (h.tx > 0 ? 0.62 : -0.62) * (1 - go) + (cheer > 1 ? Math.sin(this.time * 5 + h.ph) * 0.5 : 0), 1.25, h.stride, clamp(go + (cheer > 1 ? 0.5 : 0.05), 0.05, 1), { glow: h.gold ? 1.2 : 0.03 }); A.y -= hop + fly; st.blobs.put(A, 0.5 * SPECIES[h.id].size, hop); });
    if (this.posed) this.posed = false; else { this.keeper.x = this.kx; this.keeper.update(dt, ball.pos); } this.local(A, this.kx, 0, this.keeper.root.position.z); st.blobs.put(A, 2.4);
    uCheer.value = damp(uCheer.value, cheer, 5, dt); U.uHero.value.copy(cap.root.position);

    // aiming helpers
    const aim = this.state === 'aim', r = this.reticle; r.position.set(this.ax, this.ay, this.gz + 0.25); const gold = aim && this.isGold(); r.material.uniforms.uA.value = damp(r.material.uniforms.uA.value, aim ? 1 : 0, 12, dt0); r.material.uniforms.uHot.value = gold || this.armed ? 1 : 0; r.visible = r.material.uniforms.uA.value > 0.02; r.scale.setScalar(1 + (gold ? 0.18 : 0) + Math.sin(this.time * 6) * 0.03);
    const u = this.power.material.uniforms; u.uA.value = damp(u.uA.value, aim ? 1 : 0, 12, dt0); u.uR.value = this.ringR ?? 0.9; u.uGold.value = gold ? 1 : 0; this.power.visible = u.uA.value > 0.02; this.power.position.x = this.ball.x * (aim ? 1 : 0);
    if (this.star.on) { this.star.t += dt; const s = this.starMesh; s.visible = this.state !== 'after'; s.position.set(this.star.x + Math.sin(this.star.t * 0.8) * this.star.m, this.star.y + Math.sin(this.star.t * 1.3) * 0.3, this.gz + 0.1); s.rotation.y = Math.sin(this.star.t * 1.6) * 0.5; s.scale.setScalar(1 + Math.sin(this.star.t * 5) * 0.06); this.star.cx = s.position.x; this.star.cy = s.position.y; } else this.starMesh.visible = false;
    { const f = this.fly1, on = this.state === 'aim' && this.napT > 0; f.visible = on; if (on) { const q = this.time * 2.1, up = this.keeper.info.tall * 0.93; f.position.set(this.kx + Math.sin(q) * 2.2 + 1.2, up + Math.sin(q * 1.7) * 0.5, this.gz + 3.6 + Math.cos(q) * 0.6); f.rotation.set(0.3, Math.cos(q) * 0.7, Math.sin(q * 1.3) * 0.25); const w = Math.sin(this.time * 17) * 0.95; f.children[0].rotation.y = w; f.children[1].rotation.y = -w; if (Math.random() < dt * 16) { this.local(A, f.position.x, f.position.y, f.position.z); st.particles.burst(A, { n: 1, fixed: 1, col: [0xd39bff, 0xffe27a], shape: 'star', speed: [0.2, 0.8], life: [0.5, 1], size: [0.16, 0.03], grav: 1 }); } } }
    this.camera(dt0); st.target.update(dt0, null); st.end(dt, g.cam); g.pipe.setGlows([{ pos: ball.pos, color: ball.color, power: 0.05 + 0.08 * ball.power }]); U.uAura.value.w = 0; g.audio.crowd(0.25 + cheer * 0.4);
    const fx = g.pipe.fx; fx.uFlash.value = damp(fx.uFlash.value, 0, 7, dt0); fx.uRush.value = damp(fx.uRush.value, this.state === 'fly' ? 0.3 : 0, 6, dt0); fx.uChroma.value = damp(fx.uChroma.value, 0.1, 5, dt0); fx.uDof.value = 0;
  }
  pick(mx, my) { const cam = this.g.cam; A.set(mx, my, 0.5).unproject(cam); B.copy(cam.position); this.a.worldToLocal(A); this.a.worldToLocal(B); const t = (this.gz - B.z) / (A.z - B.z); if (t < 0) return null; return { x: B.x + (A.x - B.x) * t, y: B.y + (A.y - B.y) * t }; }
  newStar() { this.star.on = Math.random() < 0.75; const s = Math.random() < 0.5 ? 1 : -1; this.star.x = s * (3 + Math.random() * 2.6); this.star.y = 1.4 + Math.random() * 2.9; this.star.m = 0.5 + Math.random() * 0.8; this.star.t = Math.random() * 5; }

  moveKeeper(dt) {
    const k = this.k, W = 3.7; if (this.napT > 0) { this.napT -= dt; if (this.napT <= 0) this.keeper.set('ready'); }
    else { this.nap -= dt; if (this.nap < 0) { this.nap = lerp(3.5, 9, 1 - k.nap) + Math.random() * 3; if (Math.random() < k.nap * 1.5) { this.napT = 1.5; this.keeper.set('distract'); this.g.audio.sfx('yawn'); return; } }
      // Roams along the line, and the better goalkeepers drift towards where you are aiming.
      const roam = Math.sin(this.time * k.roam * 0.55) * W * 0.8 + Math.sin(this.time * k.roam * 0.23 + 1) * W * 0.3; const want = lerp(roam, clamp(this.ax, -W, W), k.read * 0.75); const prev = this.kx; this.kx = damp(this.kx, clamp(want, -W, W), 1.4 + k.roam * 0.7, dt); this.keeper.lean = clamp((prev - this.kx) / Math.max(dt, 1e-3) * 0.03, -0.2, 0.2); }
  }
  fly(dt) {
    const b = this.ball, K = this.keeper, k = clamp(this.t / this.T);
    if (Math.random() < dt * 90) { this.st.particles.burst(this.st.ball.pos, { n: this.sup ? 6 : 2, col: this.sup ? [0xffd76a, 0xff8ae0, 0xffffff] : [this.st.ball.def.trail[0], this.st.ball.def.trail[1]], shape: 'star', speed: [0.4, 2], life: [0.3, 0.8], size: [0.22, 0.02] }); }
    this.ft = this.t; if (this.plan) this.kx = this.act(this.plan, this.t, dt, this.kx); K.x = this.kx; K.update(dt, this.st.ball.pos); K.root.updateMatrixWorld(true); this.posed = true;
    // Nothing but a touch stops the ball: look at every bit of the way it went since the last picture. Only a Stampede Shot cannot be stopped.
    let touch = false; for (let i = 1, n = Math.max(1, Math.ceil((k - this.k0) * (SPOT - this.gz) / 0.12)); i <= n && !touch; i++) { this.path(lerp(this.k0, k, i / n), b); touch = !this.sup && Math.abs(b.z - K.root.position.z) < 3 && K.gap(this.local(A, b.x, b.y, b.z), 1) < RADIUS * 1.15 + GRAZE; }
    if (!touch && k < 1) { this.k0 = k; return; } this.k0 = 0; this.saved = touch; this.local(this.st.ball.pos, b.x, b.y, b.z); this.state = 'after'; this.t = 0; this.star.x = this.star.cx ?? this.star.x; this.star.y = this.star.cy ?? this.star.y; const p = this.st.particles, pos = this.st.ball.pos;
    if (this.saved) {
      this.last = 'save'; this.log.push(0); this.mood = 'save'; this.g.audio.sfx('save'); p.burst(pos, { n: 22, col: [0xffffff, 0xd9b0ff], shape: 'star', speed: [2, 7], life: [0.3, 0.8], size: [0.24, 0.04] }); this.g.ui.toast(['What A Save!', 'So Close!', 'Nice Try!'][this.taken % 3], 'plain'); this.v = { x: clamp((b.x - this.kx) * 1.1, -4, 4) + (Math.random() - 0.5) * 2, y: 4.5, z: 7 };
    } else {
      this.last = 'goal'; this.log.push(1); this.scored++; const star = this.starHit(); this.mood = this.sup ? 'dizzy' : 'sad'; this.g.audio.sfx('goal'); this.g.buzz(150); this.st.shake = 0.55; this.scale = 0.35; this.w.net.uHit.value.set(this.to.x, this.to.y, 0, U.uTime.value); this.v = { x: 0, y: 0, z: -2.5 };
      if (star) { this.info.extraGems = (this.info.extraGems || 0) + 15; this.g.ui.toast('Golden Star! +15 Gems', 'gold'); } this.g.ui.banner(this.to.y > 3.9 && Math.abs(this.to.x) > 4.6 ? 'Top Corner!' : this.sup ? 'Stampede Goal!' : 'Goal!'); const f = this.g.pipe.fx; f.uFlash.value = 0.28;
      for (const x of [-9, 9]) for (let i = 0; i < 2; i++) { this.local(A, x, 1.5 + i, this.gz + 1); this.st.particles.burst(A, { n: 46, col: [0xff6fc0, 0xffe066, 0x7dffcf, 0xb98cff, 0xffffff, 0x8d3dff], shape: 'confetti', solid: true, speed: [2, 9], up: 11, life: [1.6, 3.4], size: [0.17, 0.15], grav: 6, drag: 1.1, spin: 8 }); } this.local(A, this.to.x, this.to.y, this.gz); p.burst(A, { n: 44, col: [0xffe27a, 0xffffff, 0xd39bff], shape: 'star', speed: [3, 11], life: [0.5, 1.3], size: [0.4, 0.05], grav: 3 }); p.burst(A, { n: 1, fixed: 1, col: [0xd9a8ff], shape: 'ring', speed: [0, 0], life: [0.6, 0.6], size: [0.8, 7] });
      if (star) p.burst(A, { n: 26, col: [0xffd23f], shape: 'star', speed: [3, 8], up: 3, life: [0.8, 1.6], size: [0.5, 0.1], grav: 6 });
      if (this.scored >= this.need) this.g.won(this);          // saved right now, whatever happens during the celebration
    }
    this.star.on = false; this.sup = false; this.g.ui.shootHud({ log: this.log, scored: this.scored, super: this.super, armed: false });
  }
  after(dt) {
    const b = this.ball, v = this.v; this.scale = this.t > 0.55 ? damp(this.scale, 1, 5, dt / Math.max(0.05, this.scale)) : this.scale; v.y -= 16 * dt; b.x += v.x * dt; b.y += v.y * dt; b.z += v.z * dt; b.z = Math.max(b.z, this.gz - this.goal.D + 0.7 + Math.min(1, b.y * 0.3)); if (b.y < RADIUS) { b.y = RADIUS; v.y = Math.abs(v.y) * 0.5; v.x *= 0.7; v.z *= 0.6; } if (this.mood) { if (this.plan) this.kx = this.act(this.plan, this.ft += dt, dt, this.kx); if (this.t > (this.last === 'goal' ? 0.55 : 0.4)) { this.keeper.set(this.mood); this.mood = null; } }          // first he finishes his dive
    else if (this.plan && this.keeper.dive === this.plan) this.kx = damp(this.kx, this.plan.to, 5, dt);
    if (this.t < (this.last === 'goal' ? 2.3 : 1.7)) return; this.scale = 1;
    if (this.scored >= this.need) { this.state = 'won'; this.t = 0; this.herd.forEach((h, i) => { const a = (i + 0.5) / this.herd.length * Math.PI - Math.PI / 2, r = 3.1 + (i % 3) * 1.5; h.tx = Math.sin(a) * r * 1.35; h.tz = SPOT + 1.2 - Math.cos(a) * r * 0.75; }); this.keeper.set('happy'); this.g.audio.sfx('win'); this.g.audio.scene('win'); this.g.ui.shootHud(null); this.g.ui.hint(null); this.g.ui.speech(this.keeper.info.title, this.keeper.info.join); }
    else if (this.taken >= this.shots || this.scored + this.shots - this.taken < this.need) { this.state = 'lost'; this.t = 0; this.keeper.set('proud'); this.g.audio.sfx('aww'); this.g.ui.hint(null); }
    else { this.state = 'aim'; this.t = this.napT = 0; b.x = 0; b.y = RADIUS; b.z = SPOT; this.st.ball.ribbon.alive = false; this.keeper.set('ready'); this.newStar(); this.g.input.clear(); this.st.ball.last.set(0, 0, 0); }
  }
  finale(dt) {
    if (this.state === 'won') { this.kx = damp(this.kx, 2.6, 1.6, dt); this.keeper.root.position.z = damp(this.keeper.root.position.z, -7.5, 1.1, dt); if (Math.random() < dt * 3.2) { this.local(A, (Math.random() - 0.5) * 34, 11 + Math.random() * 7, this.gz - 4 + Math.random() * 16); const c = [[0xb98cff, 0xffffff], [0xff6fc0, 0xffe066], [0x7dffcf, 0x7de8ff]][Math.floor(Math.random() * 3)]; this.st.particles.burst(A, { n: 60, col: c, shape: 'star', speed: [5, 11], life: [0.9, 1.7], size: [0.42, 0.04], grav: 4, drag: 1.7 }); this.st.particles.burst(A, { n: 1, fixed: 1, col: [c[0]], shape: 'glow', speed: [0, 0], life: [0.4, 0.4], size: [2.6, 0.6] }); this.g.audio.sfx('firework'); } if (this.t > 5.2 && !this.done) { this.done = true; this.g.shootDone(true, this); } }
    else if (this.t > 1.8 && !this.done) { this.done = true; this.g.shootDone(false, this); }
  }
  /** Another try. The goalkeeper gets a little more tired each time, so that nobody is ever stuck here. */
  retry() {
    const k = this.k; this.lost++; this.k = { ...k, reach: k.reach * 0.84, react: k.react + 0.06, read: k.read * 0.7 };
    this.state = 'aim'; this.t = 0; this.taken = this.scored = 0; this.log = []; this.done = false; this.super = this.info.meter >= 1; this.ball = { x: 0, y: RADIUS, z: SPOT }; this.keeper.set('ready'); this.newStar(); this.g.input.clear(); this.g.ui.shootHud({ shots: this.shots, log: this.log, need: this.need, scored: 0, super: this.super, armed: false, name: this.keeper.info.name });
  }

  camera(dt) {
    const cam = this.g.cam, tall = this.g.aspect < 0.85, t = this.t; let p, l, fov = tall ? 66 : 50, rate = 3.2;
    if (this.state === 'intro') { const k = smooth(0, 3.2, t), a = lerp(-1.25, 0, k), r = lerp(20, 10.5, k); p = [Math.sin(a) * r, lerp(8.5, 3.4, k), lerp(-4, SPOT + 9.5, k) + Math.cos(a) * 0.01]; l = [0, lerp(4.4, 2.3, k), this.gz * lerp(1, 0.62, k)]; rate = 9; if (t < 0.05) rate = 99; }
    else if (this.state === 'after' && this.last === 'goal') { p = [this.to.x * 0.4 + (this.to.x > 0 ? -4.2 : 4.2), 2.2, this.gz + 9.5]; l = [this.to.x * 0.6, 2.1, this.gz]; rate = 4.5; fov = tall ? 72 : 52; }
    else if (this.state === 'won') { const a = Math.sin(t * 0.25) * 0.35; p = [Math.sin(a) * 9 - 0.6, 2.7, SPOT - 5.5 + 8.2]; p = [-2.2 + Math.sin(t * 0.3) * 1.2, 2.3, 9.6]; l = [0.8, 2.3, -3]; rate = 1.8; fov = tall ? 74 : 50; }
    else { p = [this.ax * -0.1 + (tall ? 0 : 1.25), tall ? 3.9 : 3.05, SPOT + (tall ? 8.4 : 7.4)]; l = [this.ax * 0.16, tall ? 2.6 : 2.35, this.gz]; fov = tall ? 64 : 47; if (this.state === 'fly') { p[2] -= 1.6; l[0] = this.to.x * 0.35; rate = 5; } }
    this.local(A, ...p); this.local(B, ...l); if (!this.cam) { this.cam = { p: A.clone(), l: B.clone(), f: fov }; } const c = this.cam, e = 1 - Math.exp(-rate * dt); c.p.lerp(A, e); c.l.lerp(B, e); c.f = damp(c.f, fov, rate, dt); C.copy(c.p); st_shake(this.st, dt, C); cam.position.copy(C); cam.lookAt(c.l); cam.fov = c.f; this.focus = this.local(this.focus || new THREE.Vector3(), 0, 0, -8);
  }
  dispose() { this.a.remove(this.keeper.root, this.reticle, this.power, this.starMesh, this.fly1); this.keeper.dispose(); uCheer.value = 0; for (const o of [this.reticle, this.power, this.starMesh, this.fly1]) o.traverse((q) => { q.geometry?.dispose(); q.material?.dispose(); }); }
}
return { Shootout };
})();

// ---------------------------------------------------------------- world/themes.js
PARTS_['world/themes.js'] = (() => {
// Six worlds: colours, light, air, plants, obstacles, landmarks and the few words that introduce each one.
const { smooth, fbm2, noise2 } = PARTS_['core/util.js'];

// Ground height beside the path. ax is the distance from the middle line, X and Z are world positions.
const rolling = (ax, X, Z, near, far, start = 6) => smooth(start, start + 16, ax) * (fbm2(X * 0.045 + 50, Z * 0.045 + 50, 3) * near - near * 0.28) + smooth(26, 100, ax) * (fbm2(X * 0.014 + 9, Z * 0.014 + 9, 3) * far - far * 0.2);

const THEMES = [
  {
    id: 'meadow', name: 'Lavender Meadow', icon: 0xb06bff, icon2: 0xffc6a0,
    story: 'The Bubble Storm Blew Over The Lavender Fields, And Now The Bunnies Are Stuck In The Air! Pop The Bubbles And Set Them Free.',
    sun: { dir: [0.5, 0.42, -0.78], col: 0xffd9a4, power: 3.5 }, hemi: [0xbfa6ff, 0xb884cc, 1.2], rim: 0xffb8dc,
    sky: { top: 0x4038c8, mid: 0xb070f0, low: 0xffb3a8, sun: 0xffe6b8, clouds: 0.7, cloudA: 0xffe9f4, cloudB: 0xa765d8, stars: 0 },
    fog: { col: 0xc48ae6, sun: 0xffc090, d: 0.0052, h: 0.035, max: 0.92 },
    vol: { d: 0.0045, h: 0.075, sun: 1.15, amb: 0x7a50c8, ambK: 0.14, noise: 0.8, scale: 0.035, speed: 0.25, beam: 0.8, beamScale: 0.035 },
    post: { exposure: 1.0, sat: 1.18, contrast: 1.1, bloom: 0.38, rays: 0.42, tint: 0xfffaf4 },
    ground: { A: 0x3f9d62, B: 0x7ac96a, C: 0x9a68ea, pA: 0x74d47c, pB: 0x49b268, line: 0xffffff, glow: 0.14 },
    land: (ax, X, Z) => rolling(ax, X, Z, 2.6, 17), hills: { col: 0x7a50cc, col2: 0xb884ec, h: 46, rough: 1 },
    flora: [
      ['lavender', 820, 5.5, 17, 0.8, 1.25, { leaf: 1, cast: 2, bias: 1.5 }], ['tuft', 520, 5.2, 22, 0.8, 1.5, { leaf: 1, bias: 1.3 }], ['daisies', 170, 5.3, 16, 0.8, 1.3, { leaf: 1 }],
      ['puffTree', 7, 11, 46, 0.9, 1.7, { cast: 1 }], ['puffTree2', 5, 10, 40, 0.9, 1.5, { cast: 1 }], ['greenTree', 6, 12, 60, 0.9, 1.9, { cast: 1 }], ['bush', 12, 7.5, 26, 0.7, 1.4, { cast: 1 }],
      ['lavender', 420, 17, 48, 1.1, 1.7, { leaf: 1, bias: 1.2 }],
    ],
    edge: { name: 'fence', gap: 2.45, from: 90, on: 34, off: 70, x: 5.9 },
    obstacles: { low: 'fenceLow', tall: 'haySquare', smash: 'pumpkin', roll: 'hayRoll', smashCol: [0xff9a2e, 0xffd27a] },
    pale: 0.5, ambient: { kind: 'petals', n: 900, col: [0xffd9f2, 0xd9a8ff, 0xfff0b8], size: 0.075, fall: 0.35, drift: 1.1 },
    gravity: 1, arena: [0x8d3dff, 0xd9b3ff, 0xffd9a0], music: { root: 57, mode: 'major', bpm: 124, seed: 11 },
  },
  {
    id: 'candy', name: 'Candy Clouds', icon: 0xff8ad0, icon2: 0xc79bff,
    story: 'High Above The Clouds There Is A Path Made Of Candy. The Animals Up Here Floated Away In Bubblegum Bubbles!',
    sun: { dir: [-0.42, 0.62, -0.66], col: 0xfff0d2, power: 3.3 }, hemi: [0xffc2ee, 0xa468f0, 1.25], rim: 0xffc0ee,
    sky: { top: 0x3b52ea, mid: 0x8f86ff, low: 0xffc4ea, sun: 0xfff6e6, clouds: 0.85, cloudA: 0xffffff, cloudB: 0xd89cf6, stars: 0, rainbow: 1 },
    fog: { col: 0xd9a0f4, sun: 0xffd6cc, d: 0.0032, h: 0.02, max: 0.8 },
    vol: { d: 0.0032, h: 0.05, sun: 1.0, amb: 0xa070f0, ambK: 0.14, noise: 0.85, scale: 0.03, speed: 0.3, beam: 0.7, beamScale: 0.03 },
    post: { exposure: 0.96, sat: 1.2, contrast: 1.1, bloom: 0.36, rays: 0.4, tint: 0xfffafc },
    ground: { A: 0xffffff, B: 0xffb0e0, C: 0xb070ff, pA: 0x3fb2dc, pB: 0x2b8fd0, line: 0xffffff, glow: 0.3 },
    float: true, land: () => 0, hills: null, pale: 1,
    flora: [
      ['cloud', 26, 9, 60, 1.2, 4.2, { y: [-9, -2.5], fly: 1 }], ['cloudPink', 18, 10, 70, 1.2, 4.0, { y: [-11, -3], fly: 1 }], ['cloud', 9, 26, 95, 2, 6, { y: [2, 22], fly: 1 }],
      ['gumdrop', 14, 5.1, 5.35, 0.4, 0.62, { cast: 1, hug: 1 }], ['gumdropY', 14, 5.1, 5.35, 0.36, 0.58, { cast: 1, hug: 1 }], ['candyCane', 9, 5.1, 5.35, 0.75, 1.0, { cast: 1, hug: 1, face: 1 }],
    ],
    isles: [['lollipop', 1.2, 1.9], ['lollipop2', 1, 1.7], ['cupcake', 0.8, 1.3], ['icecream', 0.6, 1.0], ['donut', 0.8, 1.4], ['candyCane', 1.2, 2.0], ['gumdrop', 1, 2]],
    obstacles: { low: 'wafer', tall: 'gumTower', smash: 'jelly', roll: 'gobstopper', smashCol: [0xff7fd0, 0xffd6f0] },
    ambient: { kind: 'sprinkles', n: 800, col: [0xff7fc4, 0xffe066, 0x7dffcf, 0xb98cff, 0xffffff], size: 0.07, fall: 0.6, drift: 0.5 },
    gravity: 0.86, arena: [0x9a5cff, 0xffffff, 0x7dffd8], music: { root: 60, mode: 'major', bpm: 128, seed: 23 },
  },
  {
    id: 'jungle', name: 'Firefly Jungle', icon: 0x46e0b0, icon2: 0x6a4dff,
    story: 'When Night Falls In The Jungle, The Mushrooms Glow And The Fireflies Dance. Follow Their Light And Find Every Lost Friend.',
    sun: { dir: [0.34, 0.6, -0.72], col: 0xb4c8ff, power: 2.7 }, hemi: [0x5a68ec, 0x3a2474, 1.3], rim: 0x8fd8ff,
    sky: { top: 0x0d0a38, mid: 0x35288a, low: 0x4b7bc0, sun: 0xeaf2ff, clouds: 0.35, cloudA: 0x8fa8ff, cloudB: 0x2a2470, stars: 1, moon: 1 },
    fog: { col: 0x2a2f92, sun: 0x6a92ff, d: 0.0088, h: 0.03, max: 0.94 },
    vol: { d: 0.0088, h: 0.085, sun: 1.75, amb: 0x2f2fae, ambK: 0.17, noise: 0.85, scale: 0.045, speed: 0.3, beam: 0.95, beamScale: 0.055 },
    post: { exposure: 1.3, sat: 1.18, contrast: 1.1, bloom: 0.55, rays: 0.35, tint: 0xf6f4ff },
    ground: { A: 0x1f5a56, B: 0x2f7a62, C: 0x4a3a8e, pA: 0x33806a, pB: 0x256a60, line: 0x9dffe0, glow: 1.1 },
    land: (ax, X, Z) => rolling(ax, X, Z, 2.2, 12) + smooth(6, 14, ax) * 0.7, hills: { col: 0x1c2468, col2: 0x3a4aa8, h: 52, rough: 1.6 },
    flora: [
      ['glowGrass', 620, 5.2, 19, 0.8, 1.6, { leaf: 1, bias: 1.5 }], ['fern', 120, 5.8, 24, 0.7, 1.4, { leaf: 1, cast: 2 }], ['bigLeaf', 44, 6.4, 26, 0.8, 1.5, { leaf: 1, cast: 2 }],
      ['mushrooms', 62, 5.4, 18, 0.7, 1.5, { cast: 0 }], ['mushroom', 24, 6.4, 24, 0.8, 2.4, { cast: 1 }], ['jungleTree', 14, 9, 52, 0.8, 1.35, { cast: 1 }], ['ruin', 3, 8, 20, 0.8, 1.2, { cast: 1 }],
    ],
    obstacles: { low: 'logLow', tall: 'totem', smash: 'clayPot', roll: 'coconut', smashCol: [0xe09468, 0x7dffd8] },
    ambient: { kind: 'fireflies', n: 700, col: [0xd9ff8a, 0x8affc8, 0xffe07a], size: 0.09, fall: 0, drift: 0.5 },
    gravity: 1, arena: [0x2fae8a, 0x7a5cff, 0x7dffd8], music: { root: 52, mode: 'minor', bpm: 118, seed: 37 },
  },
  {
    id: 'reef', name: 'Coral Reef', icon: 0x4fb8ff, icon2: 0xff7fa8,
    story: 'Put On Your Bubble Helmet! Down Here The Sea Turtles Swim Slowly And The Whales Sing. Watch Out For Prickly Urchins.',
    sun: { dir: [0.22, 0.86, -0.46], col: 0xfff0e2, power: 3.1 }, hemi: [0x86a8ff, 0x9a50d8, 1.35], rim: 0x9be8ff,
    sky: { top: 0xb8f4ff, mid: 0x3f8df0, low: 0x3a49c8, sun: 0xffffff, clouds: 0, water: 1, stars: 0 },
    fog: { col: 0x2b46e0, sun: 0x3f9cff, d: 0.0122, h: 0.005, max: 0.95 },
    vol: { d: 0.0095, h: 0.012, sun: 1.75, col: 0x6cc4ff, amb: 0x2038e0, ambK: 0.3, noise: 0.5, scale: 0.03, speed: 0.35, beam: 1, beamScale: 0.065 },
    post: { exposure: 1.08, sat: 1.2, contrast: 1.1, bloom: 0.45, rays: 0.2, tint: 0xfff8ff },
    ground: { A: 0xe9b79c, B: 0xffdcb0, C: 0x9a70f4, pA: 0xcfa0ff, pB: 0xa978f6, line: 0xffffff, glow: 0.5 }, caustic: 1.35, wind: 0.8,
    land: (ax, X, Z) => rolling(ax, X, Z, 1.8, 6) + smooth(22, 48, ax) * (11 + 12 * noise2(X * 0.05 + 7, Z * 0.05)) * (0.6 + 0.4 * noise2(X * 0.13, Z * 0.13)), hills: null,
    flora: [
      ['anemone', 90, 5.4, 18, 0.8, 1.7, { leaf: 1 }], ['coralTree', 30, 6, 24, 0.7, 1.6, { cast: 1 }], ['coralTube', 26, 5.8, 22, 0.7, 1.5, { cast: 1 }], ['coralFan', 26, 6, 24, 0.7, 1.7, { cast: 1 }],
      ['brainCoral', 18, 6, 22, 0.6, 1.5, { cast: 1 }], ['kelp', 40, 8, 34, 0.8, 1.7, { cast: 2, leaf: 1 }], ['seaRock', 18, 9, 34, 0.9, 2.8, { cast: 1 }], ['shellBig', 10, 5.8, 14, 0.5, 0.9, { cast: 1 }],
    ],
    obstacles: { low: 'urchinRow', tall: 'seaRock', smash: 'barrel', roll: 'shellRoll', smashCol: [0xd9a070, 0xffe28a] },
    ambient: { kind: 'bubbles', n: 700, col: [0xffffff, 0xbfeaff, 0xe0c8ff], size: 0.08, fall: -0.9, drift: 0.4 },
    gravity: 0.72, helmet: true, pale: 0.55, arena: [0xff7fa8, 0xffe0c0, 0x7de8ff], music: { root: 53, mode: 'lydian', bpm: 112, seed: 51 },
  },
  {
    id: 'snow', name: 'Aurora Snowfield', icon: 0x7dffcf, icon2: 0x8f7bff,
    story: 'The Northern Lights Are Dancing Tonight! Run Fast To Stay Warm And Help The Fluffy Snow Animals Get Home.',
    sun: { dir: [-0.44, 0.44, -0.76], col: 0xd4d8ff, power: 2.7 }, hemi: [0x7a84ff, 0x7050d8, 1.2], rim: 0xb0ffe6,
    sky: { top: 0x0a0c34, mid: 0x2b2a80, low: 0x9a80e6, sun: 0xffffff, clouds: 0.15, cloudA: 0xb0a8ff, cloudB: 0x3a3a90, stars: 1, moon: 1, aurora: 1 },
    fog: { col: 0x5444c4, sun: 0x8a80ff, d: 0.0048, h: 0.03, max: 0.9 },
    vol: { d: 0.0045, h: 0.085, sun: 1.3, amb: 0x4a3ac0, ambK: 0.18, noise: 0.85, scale: 0.04, speed: 0.7, beam: 0.8, beamScale: 0.045 },
    post: { exposure: 1.06, sat: 1.18, contrast: 1.1, bloom: 0.45, rays: 0.3, tint: 0xf8f6ff },
    ground: { A: 0xd9d6ff, B: 0xf7f5ff, C: 0xaea6f2, pA: 0xb9c4ff, pB: 0x9caaf7, line: 0xa8ffe4, glow: 0.8 },
    land: (ax, X, Z) => rolling(ax, X, Z, 2.4, 20) + smooth(5.4, 6.6, ax) * (1 - smooth(7.4, 10, ax)) * 0.45, hills: { col: 0x3f3aa0, col2: 0xd9d2ff, h: 78, rough: 2.4, peaks: 1 },
    flora: [
      ['pine', 16, 8.5, 60, 0.8, 1.8, { cast: 1 }], ['pinePlain', 26, 9, 70, 0.7, 2.1, { cast: 1 }], ['iceCrystal', 22, 6.2, 26, 0.6, 1.6, { cast: 1 }], ['snowRock', 18, 7, 34, 0.7, 2.0, { cast: 1 }], ['lantern', 7, 5.7, 6.2, 0.95, 1.1, { cast: 1, face: 1 }],
    ],
    obstacles: { low: 'iceBlocks', tall: 'icePillar', smash: 'snowman', roll: 'snowball', smashCol: [0xffffff, 0xc9b8ff] },
    pale: 0.8, ambient: { kind: 'snow', n: 1500, col: [0xffffff, 0xdcd4ff], size: 0.06, fall: 1.0, drift: 1.3 },
    gravity: 1, arena: [0x7a6cf0, 0xffffff, 0x8affd8], music: { root: 55, mode: 'minor', bpm: 122, seed: 67 },
  },
  {
    id: 'moon', name: 'Moon Stadium', icon: 0xc9a8ff, icon2: 0xff7ae0,
    story: 'The Greatest Stadium In The Galaxy Is On The Moon! Jump Extra High, Because Everything Is Lighter Up Here.',
    sun: { dir: [0.52, 0.5, -0.69], col: 0xfff2e6, power: 3.3 }, hemi: [0x8a70ff, 0x5a349e, 1.05], rim: 0xff9bea,
    sky: { top: 0x07041c, mid: 0x1f1258, low: 0x5a2f9e, sun: 0xffffff, clouds: 0, stars: 1.6, nebula: 1, planet: 1 },
    fog: { col: 0x351a86, sun: 0x8a50f0, d: 0.0044, h: 0.03, max: 0.84 },
    vol: { d: 0.0036, h: 0.11, sun: 0.8, amb: 0x5a2cc8, ambK: 0.22, noise: 0.9, scale: 0.04, speed: 0.15, beam: 0.7, beamScale: 0.04 },
    post: { exposure: 1.1, sat: 1.18, contrast: 1.12, bloom: 0.5, rays: 0.32, tint: 0xfcf6ff },
    ground: { A: 0x83799f, B: 0xa59bc4, C: 0x6a5a9e, pA: 0x5f4fae, pB: 0x4d3f98, line: 0xff8af0, glow: 1.7 },
    land: (ax, X, Z) => {
      let h = rolling(ax, X, Z, 1.7, 12);
      const cx = Math.floor(X / 17), cz = Math.floor(Z / 17);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = cx + i, b = cz + j, u = (a + 0.25 + 0.5 * noise2(a * 7.7 + 99, b * 3.1 + 99)) * 17, v = (b + 0.25 + 0.5 * noise2(a * 2.3 + 77, b * 9.1 + 77)) * 17, r = 2.4 + 4.2 * noise2(a * 5.1 + 33, b * 6.7 + 33), d = Math.hypot(X - u, Z - v) / r;
        if (d < 1.5) h += smooth(7.5, 13, ax) * r * (d < 1 ? -0.3 + 0.44 * d * d * d * d : 0.14 * (1 - smooth(1, 1.5, d)));
      }
      return h;
    }, hills: { col: 0x43348c, col2: 0x9a86d8, h: 40, rough: 2.0 },
    flora: [
      ['crystalBig', 11, 7.5, 34, 0.6, 1.6, { cast: 1 }], ['moonRock', 46, 6, 40, 0.35, 1.8, { cast: 1 }], ['moonFlag', 7, 5.8, 6.4, 0.95, 1.1, { cast: 1, face: 1 }], ['lightMast', 3, 9, 13, 0.8, 1.0, { cast: 1, face: 1 }], ['dome', 2.2, 22, 48, 0.8, 1.7, { cast: 0 }], ['rocket', 1.6, 18, 44, 0.9, 1.5, { cast: 1 }],
    ],
    obstacles: { low: 'energyBar', tall: 'meteor', smash: 'crystalPod', roll: 'meteorBall', smashCol: [0x7dd8ff, 0xff9bea] },
    ambient: { kind: 'stardust', n: 900, col: [0xffffff, 0xff9bea, 0x9bd8ff, 0xd0a8ff], size: 0.06, fall: 0.05, drift: 0.25 },
    gravity: 0.55, helmet: true, arena: [0x7a3dff, 0xff7ae0, 0x7de8ff], music: { root: 50, mode: 'dorian', bpm: 126, seed: 83 },
  },
];
return { THEMES };
})();

// ---------------------------------------------------------------- world/sky.js
PARTS_['world/sky.js'] = (() => {
// The sky dome for each world: gradients, sun or moon, clouds, stars, northern lights, planets or the water surface.
const { THREE } = PARTS_['core/util.js'];
const { U } = PARTS_['core/materials.js'];

function makeSky(theme) {
  const k = theme.sky, C = (h) => new THREE.Color(h ?? 0);
  const defines = {};
  for (const f of ['stars', 'aurora', 'planet', 'water', 'rainbow', 'nebula', 'moon']) if (k[f]) defines[f.toUpperCase()] = 1;
  if (k.clouds) defines.CLOUDS = 1;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, defines,
    uniforms: {
      uTime: U.uTime, tNoise: U.tNoise, uSunDir: U.uSunDir, uFogColor: U.uFogColor, uFogSun: U.uFogSun,
      uTop: { value: C(k.top) }, uMid: { value: C(k.mid) }, uLow: { value: C(k.low) }, uSun: { value: C(k.sun) },
      uCA: { value: C(k.cloudA) }, uCB: { value: C(k.cloudB) }, uCloud: { value: k.clouds || 0 }, uStars: { value: k.stars || 0 },
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; gl_Position.z = p.w*.99999999; }`,
    fragmentShader: `
      uniform float uTime, uCloud, uStars; uniform sampler2D tNoise; uniform vec3 uSunDir, uTop, uMid, uLow, uSun, uCA, uCB, uFogColor, uFogSun; varying vec3 vD;
      float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float starField(vec3 d, float s, float cut){ vec3 q = d*s, c = floor(q); float r = h31(c); vec3 o = vec3(h31(c+7.), h31(c+19.), h31(c+31.))*.6+.2; float l = length(q-c-o); float tw = .65+.35*sin(uTime*(1.+r*3.)+r*40.); return step(cut,r)*smoothstep(.16,.0,l)*tw; }
      void main(){
        vec3 d = normalize(vD); float y = d.y; vec3 col;
        #ifdef WATER
          float up = smoothstep(-.25,1.,y); col = mix(uLow,uMid,smoothstep(-.1,.45,y)); col = mix(col,uTop,pow(up,3.2));
          if(y > .02){ vec2 p = d.xz/(y+.06)*1.5; float a = texture2D(tNoise,p*.11+uTime*.012).r, b = texture2D(tNoise,p*.17-uTime*.015).g; float w = pow(max(0.,1.-abs(a+b-1.05)),9.); col += uSun*w*.75*smoothstep(.1,.75,y); }
          float s = max(dot(d,uSunDir),0.); col += uSun*(pow(s,9.)*.4+pow(s,60.)*1.4);
        #else
          col = mix(uLow,uMid,smoothstep(-.02,.26,y)); col = mix(col,uTop,smoothstep(.12,.8,y));
          float s = max(dot(d,uSunDir),0.);
          // Angle left or right of straight ahead. It runs back again behind her, so the pattern closes without a visible seam.
          float az = asin(clamp(d.x/max(length(d.xz),1e-4),-1.,1.));
          #ifdef STARS
            float st = starField(d,90.,.93)+starField(d,170.,.95)*.6+starField(d,46.,.975)*1.6; float vis = smoothstep(.04,.4,y)*uStars; vec3 tint = mix(vec3(.75,.82,1.),vec3(1.,.8,.95),h31(floor(d*90.)+3.)); col += tint*st*vis*1.15;
          #endif
          #ifdef NEBULA
            vec2 nu = vec2(az*.55, y*1.1); float n1 = texture2D(tNoise,nu*.55+.1).r, n2 = texture2D(tNoise,nu*1.3+n1*.35).r, n3 = texture2D(tNoise,nu*.8-.3).g; float bq = (y-.38-nu.x*.28)*2.4, bandv = exp(-bq*bq); float nb = smoothstep(.38,.8,n1*.6+n2*.5)*bandv; col += mix(vec3(.55,.12,.85),vec3(1.,.28,.62),n3)*nb*.95+vec3(.12,.35,.95)*smoothstep(.45,.8,n3)*bandv*.4;
          #endif
          #ifdef AURORA
            if(y > .03){ vec3 au = vec3(0.);
              for(int i=0;i<3;i++){ float fi = float(i); float wob = (texture2D(tNoise,vec2(az*.16+uTime*.006*(1.+fi*.5)+fi*.37, uTime*.004+fi*.2)).r-.5)*1.1; float base = .17+fi*.12+wob*.32; float hgt = (y-base)/(.34+.1*fi); float curtain = smoothstep(0.,.07,hgt)*exp(-max(hgt,0.)*3.1); float ray = .45+.75*texture2D(tNoise,vec2(az*1.9+wob*1.3+uTime*.012+fi*.5,.37+fi*.2)).g; float fade = .5+.5*sin(az*1.7+uTime*.17+fi*2.1); vec3 c = mix(vec3(.12,1.,.6),vec3(.72,.24,1.),clamp(hgt*1.5+fi*.16,0.,1.)); au += c*curtain*ray*(.35+.65*fade); }
              col += au*1.05*smoothstep(.03,.12,y); }
          #endif
          #ifdef PLANET
            { vec3 pc = normalize(vec3(-.62,.4,-.72)); float r = .2; vec3 u = normalize(cross(pc,vec3(0.,1.,0.))), v = cross(u,pc); vec2 q = vec2(dot(d,u),dot(d,v))/r; float front = step(0.,dot(d,pc)); float l = length(q); float disc = smoothstep(1.,.985,l)*front;
              vec3 n = vec3(q,sqrt(max(0.,1.-min(l*l,1.)))); vec3 ld = normalize(vec3(.75,.35,.4)); float dif = clamp(dot(n,ld)*1.1+.12,0.,1.); float bandp = texture2D(tNoise,vec2(q.x*.08+.2,q.y*.7+q.x*.12)).r; vec3 pcx = mix(vec3(.42,.2,.85),vec3(1.,.62,.86),smoothstep(.3,.7,bandp)); pcx = mix(pcx,vec3(1.,.86,.7),smoothstep(.62,.8,bandp)*.7); float at = pow(clamp(l,0.,1.),6.)*dif; vec3 pl = pcx*dif+vec3(.7,.5,1.)*at*.5; col = mix(col,pl,disc); col += vec3(.55,.3,1.)*exp(-max(l-1.,0.)*7.)*.3*front*(1.-disc);
              vec2 rq = vec2(q.x*.94+q.y*.34, (q.y*.94-q.x*.34)*4.2); float rl = length(rq); float ring = smoothstep(1.32,1.4,rl)*smoothstep(2.25,2.1,rl)*(.55+.45*sin(rl*38.)); float behind = step(rq.y,0.)+(1.-disc); col = mix(col,vec3(1.,.82,.95),ring*.75*min(behind,1.)*front);
              vec3 mc = normalize(vec3(.75,.55,-.38)); vec3 mu = normalize(cross(mc,vec3(0.,1.,0.))), mv = cross(mu,mc); vec2 mq = vec2(dot(d,mu),dot(d,mv))/.07; float ml = length(mq); float md = smoothstep(1.,.96,ml)*step(0.,dot(d,mc)); vec3 mn = vec3(mq,sqrt(max(0.,1.-min(ml*ml,1.)))); float land = smoothstep(.48,.55,texture2D(tNoise,mq*.18+.4).r); vec3 ec = mix(vec3(.12,.4,.95),vec3(.25,.8,.45),land); ec = mix(ec,vec3(1.),smoothstep(.55,.7,texture2D(tNoise,mq*.23+vec2(uTime*.002,.1)).g)*.8); col = mix(col,ec*(clamp(dot(mn,ld),0.,1.)+.08),md); col += vec3(.3,.6,1.)*exp(-max(ml-1.,0.)*4.)*.35*step(0.,dot(d,mc))*(1.-md); }
          #endif
          #ifdef CLOUDS
            if(y > 0.){ vec2 p = d.xz/(y+.22)*.32; float n = texture2D(tNoise,p*.6+uTime*.0022).r*.62+texture2D(tNoise,p*1.9-uTime*.003).r*.38; float dn = smoothstep(.62-uCloud*.22,.86-uCloud*.12,n); float n2 = texture2D(tNoise,p*.6+uTime*.0022+uSunDir.xz*.02).r*.62+texture2D(tNoise,p*1.9-uTime*.003+uSunDir.xz*.02).r*.38; float lit = clamp((n-n2)*5.+.62,0.,1.); vec3 cc = mix(uCB,uCA,lit)+uSun*pow(s,7.)*.35; col = mix(col,cc,dn*smoothstep(.02,.2,y)*.88); }
          #endif
          #ifdef RAINBOW
            { vec3 rc = normalize(vec3(.35,-.12,-.94)); float a = acos(clamp(dot(d,rc),-1.,1.)); float t = (a-.62)/.13; if(t > 0. && t < 1. && y > 0.){ vec3 rb = clamp(abs(mod(t*.83*6.+vec3(4.6,2.6,.6),6.)-3.)-1.,0.,1.); col = mix(col,col*.55+rb*.75,sin(t*3.14159)*.42*smoothstep(0.,.18,y)); } }
          #endif
          #ifdef MOON
            { float md = smoothstep(.99945,.99955,dot(d,uSunDir)); float cr = texture2D(tNoise,d.xy*6.).r; col = mix(col,uSun*(1.5+.5*cr),smoothstep(.9982,.99835,dot(d,uSunDir))); col += uSun*(pow(s,240.)*.45+pow(s,24.)*.16); }
          #else
            col += uSun*(smoothstep(.9991,.9995,dot(d,uSunDir))*5.+pow(s,180.)*.7+pow(s,14.)*.2);
          #endif
        #endif
        float hz = 1.-smoothstep(-.02,.16,y); vec3 fc = mix(uFogColor,uFogSun,pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSunDir.x,0.,uSunDir.z))),0.),4.)*.8);
        col = mix(col,fc,hz*.92);
        gl_FragColor = vec4(col,1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), mat);
  m.frustumCulled = false; m.renderOrder = -20;
  return m;
}
return { makeSky };
})();

// ---------------------------------------------------------------- world/world.js
PARTS_['world/world.js'] = (() => {
// Builds one world: sky, ground, path, plants, landmarks and the stadium at the end.
const { THREE, makeRng, clamp, lerp, smooth, fbm2, rgb, mix3, TAU } = PARTS_['core/util.js'];
const { U, dress, lambert, shiny, glowMaterial } = PARTS_['core/materials.js'];
const { Ambient } = PARTS_['core/particles.js'];
const { THEMES } = PARTS_['world/themes.js'];
const { prop } = PARTS_['world/props.js'];
const { makeSky } = PARTS_['world/sky.js'];
const { Track, ARENA } = PARTS_['world/track.js'];
const { makeCrowd, shapeOf, uCheer } = PARTS_['actors/critters.js'];
const { SPECIES_IDS, byWorld } = PARTS_['actors/species.js'];

const CHUNK = 48;
const GLOSSY = new Set(['lollipop', 'lollipop2', 'candyCane', 'gumdrop', 'gumdropY', 'donut', 'cupcake', 'icecream', 'iceCrystal', 'crystalBig', 'dome', 'rocket', 'balloon', 'coralTube', 'brainCoral', 'shellBig', 'mushroom', 'mushrooms',
  'gumTower', 'jelly', 'gobstopper', 'iceBlocks', 'icePillar', 'crystalPod', 'shellRoll', 'clayPot', 'pumpkin', 'wafer', 'arch', 'meteorBall']);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), LAND = new THREE.Vector3();

/** Ground and path share one shader; the path is a soccer pitch that winds through the world. */
function groundMaterial(theme, arena) {
  const g = theme.ground, C = (h) => ({ value: new THREE.Color(h) });
  return dress(new THREE.MeshLambertMaterial({ polygonOffset: arena, polygonOffsetFactor: arena ? -2 : 0, polygonOffsetUnits: arena ? -2 : 0 }), {
    rim: 0.12, rimPow: 4, key: 'ground' + theme.id + (arena ? 'A' : ''),
    uniforms: { uPA: C(g.pA), uPB: C(g.pB), uGA: C(g.A), uGB: C(g.B), uGC: C(g.C), uLine: C(g.line), uLineGlow: { value: g.glow } },
    vPars: 'attribute vec2 aTrack; varying vec2 vTrack;', vBegin: 'vTrack = aTrack;',
    fPars: `varying vec2 vTrack; uniform vec3 uPA, uPB, uGA, uGB, uGC, uLine; uniform float uLineGlow; float lineGlow_ = 0., path_ = 0.;
      float bnd(float d, float w, float aa){ return 1.-smoothstep(w-aa*.5, w+aa, abs(d)); }
      float marks(vec2 t){ vec2 f = fwidth(t)+1e-4; float ax = abs(t.x), l;
        ${arena ? `
        float d = t.y;                       // distance in front of the goal line, towards the player
        l = bnd(d,.08,f.y)*step(ax,24.); l = max(l, bnd(ax-9.6,.08,f.x)*step(0.,d)*step(d,10.)); l = max(l, bnd(d-10.,.08,f.y)*step(ax,9.6)); l = max(l, bnd(ax-7.4,.07,f.x)*step(0.,d)*step(d,4.2)); l = max(l, bnd(d-4.2,.07,f.y)*step(ax,7.4));
        float r = length(vec2(t.x,d-22.)); l = max(l, 1.-smoothstep(.2,.2+f.x,r)); l = max(l, bnd(r-3.4,.08,max(f.x,f.y))); float a = length(vec2(t.x,d-6.)); l = max(l, bnd(a-7.2,.08,max(f.x,f.y))*step(10.,d));
        l = max(l, bnd(ax-24.,.09,f.x)*step(0.,d));` : `
        l = bnd(ax-4.62,.075,f.x); float s = mod(t.y,72.)-36.; l = max(l, bnd(s,.07,f.y)*step(ax,4.62)); float r = length(vec2(t.x,s)); l = max(l, bnd(r-2.7,.075,max(f.x,f.y))); l = max(l, 1.-smoothstep(.16,.16+f.x,r));
        float b = mod(t.y+36.,72.)-36.; l = max(l, bnd(ax-2.9,.065,f.x)*step(abs(b),5.)); l = max(l, bnd(abs(b)-5.,.065,f.y)*step(ax,2.9)); l = max(l, bnd(b,.07,f.y)*step(ax,4.62));`}
        return l; }`,
    fColor: `{
      vec4 nz = texture2D(tNoise, vWPos.xz*.029), nf = texture2D(tNoise, vWPos.xz*.19), nd = texture2D(tNoise, vWPos.xz*.9);
      float ax = abs(vTrack.x); float e = 5.12+(nz.g-.5)*.8+(nf.b-.5)*.4; float dist = length(vWPos-cameraPosition);
      ${arena ? 'path_ = 1.-smoothstep(28.6,29.,length(vec2(vTrack.x,vTrack.y-20.)));' : theme.float ? 'path_ = 1.-smoothstep(5.0,5.06,ax);' : 'path_ = 1.-smoothstep(e-.14, e+.14, ax);'}
      float sw = vTrack.y*3.14159/${arena ? '3.6' : '6.'}; float fw = fwidth(sw); float st = smoothstep(-.06-fw,.06+fw,sin(sw)); vec3 pc = mix(uPA,uPB,st);
      vec3 gc = mix(uGA,uGB,smoothstep(.32,.68,nz.r)); gc = mix(gc,uGC,smoothstep(.5,.74,nz.g+.25*(nf.r-.5))*.75);
      ${{
        meadow: 'pc *= .9+.2*nf.r+.12*(nd.b-.5); gc *= .82+.3*nf.r+.18*(nd.b-.5);',
        candy: 'pc *= .95+.1*nf.r; float sc = sin(vTrack.y*2.1+ax*.9); gc = mix(vec3(1.),uGB,smoothstep(-.1,.1,sc)); gc = mix(gc,uGC,smoothstep(5.6,5.8,ax)*.8);',
        jungle: 'pc *= .78+.42*nf.r; gc *= .7+.6*nf.r; float vein = pow(1.-abs(nz.b*2.-1.),14.)*smoothstep(.45,.7,nz.r); lineGlow_ += vein*.0;',
        reef: 'float rp = sin(vTrack.x*3.4+sin(vTrack.y*.7)*2.+nz.r*9.+vTrack.y*1.1); pc *= .93+.09*rp; float rg = sin(dot(vWPos.xz,vec2(1.7,2.3))+nz.r*12.); gc *= .88+.12*rg+.1*(nf.r-.5);',
        snow: 'pc = mix(pc, vec3(.92,.94,1.), smoothstep(.52,.7,nf.r)*.45); gc *= .94+.1*nf.r;',
        moon: 'pc *= .82+.32*nf.r; gc *= .7+.5*nf.r+.2*(nd.b-.5); vec2 gr = abs(fract(vTrack*vec2(.5,.5))-.5); vec2 gw = fwidth(vTrack)*.5; float grid = max(smoothstep(.5-.018-gw.x,.5,gr.x), smoothstep(.5-.018-gw.y,.5,gr.y)); lineGlow_ += grid*path_*.32*(1.-smoothstep(20.,60.,dist));',
      }[theme.id]}
      { float nh = texture2D(tNoise, vWPos.xz*vec2(3.1,3.7)).b*.6+texture2D(tNoise, vWPos.xz*7.3).b*.4; float nr = 1.-smoothstep(5.,42.,dist); float gr = 1.+(nh-.5)*nr*${{ meadow: '.62', candy: '.12', jungle: '.6', reef: '.34', snow: '.16', moon: '.42' }[theme.id]}; pc *= mix(1.,gr,${theme.id === 'meadow' || theme.id === 'jungle' ? '.8' : '.55'}); gc *= gr; }
      float ln = marks(vTrack)*path_*(.82+.18*nd.r);
      diffuseColor.rgb = mix(gc,pc,path_); diffuseColor.rgb = mix(diffuseColor.rgb,uLine,ln*.92); diffuseColor.rgb *= mix(1.,.72+.28*smoothstep(0.,.5,abs(ax-e)),${theme.float || arena ? '0.' : '.8'});
      lineGlow_ += ln; }`,
    fEmit: `totalEmissiveRadiance += uLine*lineGlow_*uLineGlow;
      ${theme.id === 'snow' ? `{ vec3 vd = normalize(vViewPosition); float fr = pow(clamp(1.-dot(vd,normal),0.,1.),2.6)*path_; float n = texture2D(tNoise,vWPos.xz*.02+uTime*.01).r; totalEmissiveRadiance += mix(vec3(.1,.85,.55),vec3(.5,.2,.95),smoothstep(.35,.65,n))*fr*.75;
        float sp = texture2D(tNoise,vWPos.xz*1.7).a; float tw = step(.965,sp)*(.5+.5*sin(uTime*3.+sp*900.+vWPos.x*7.))*(1.-smoothstep(12.,45.,length(vWPos-cameraPosition))); totalEmissiveRadiance += vec3(1.1,1.05,1.3)*tw*(1.-path_*.4); }` : ''}
      ${theme.id === 'candy' ? '{ vec3 vd = normalize(vViewPosition); float fr = pow(clamp(1.-dot(vd,normal),0.,1.),3.); totalEmissiveRadiance += vec3(1.,.75,.95)*fr*.4*path_; }' : ''}`,
  });
}

class World {
  constructor(pipe, index, { length = 1200, seed = 1, crowd = true } = {}) {
    this.pipe = pipe; this.index = index; const t = this.theme = THEMES[index]; this.length = length;
    this.scene = new THREE.Scene(); this.root = new THREE.Group(); this.scene.add(this.root);
    this.rng = makeRng(seed * 977 + index * 131);
    this.track = new Track({ length, seed: seed * 31 + index * 7, bend: t.float ? 0.62 : 0.52, hill: t.float ? 7 : t.id === 'moon' ? 4 : 5 });
    this.chunks = []; this.tick = []; this.beams = [];
    this.mat = { prop: lambert({}, { glow: true, sway: true, glowBoost: 1.35, rim: 0.5 }), solid: lambert({}, { glow: true, glowBoost: 1.35, rim: 0.65, key: 'solid' }), leaf: lambert({ side: THREE.DoubleSide }, { glow: true, sway: true, glowBoost: 1.35, rim: 0.3, key: 'leaf' }) };
    this.wantCrowd = crowd; this.detail = pipe.tier.id === 'low' || pipe.tier.id === 'med' ? 'mid' : 'hi'; this.light();
  }

  /** Build in small steps so the page never freezes; progress runs from 0 to 1. Stops with false once it is no longer wanted. */
  async build(progress = () => {}, wanted = () => true) {
    const t = this.theme, ids = byWorld(this.index), obstacles = ['low', 'tall', 'smash', 'roll'].map((k) => t.obstacles[k]);
    const names = [...new Set([...t.flora.map((f) => f[0]), ...(t.isles || []).map((i) => i[0]), ...obstacles, 'gem', 'arch', 'minigoal', 'pad', 'lightMast', 'moonFlag'])];
    const steps = [
      ...names.map((n) => () => prop(n)), ...ids.flatMap((id) => [() => shapeOf(id, this.detail), () => shapeOf(id, 'lo')]),
      () => { this.sky = makeSky(t); this.root.add(this.sky); if (t.hills) this.makeHills(); this.makeReflections(); },
      () => this.makeGround(), () => this.makeFlora(), () => this.makeLandmarks(), () => this.makeArena(this.wantCrowd), () => { this.ambient = new Ambient(this.root, t.ambient, 1); if (t.id === 'meadow') this.makeButterflies(); },
    ];
    let due = performance.now() + 28;
    for (let i = 0; i < steps.length; i++) {
      steps[i]();
      if (performance.now() > due) { progress((i + 1) / steps.length); await new Promise((r) => setTimeout(r, 0)); if (!wanted()) return false; due = performance.now() + 28; }
    }
    progress(1);
    return wanted();
  }

  /** A small blurred picture of this sky, so that gems, candy and ice can mirror it. */
  makeReflections() {
    const f = this.theme.fog, keep = [U.uFogColor.value.clone(), U.uFogSun.value.clone(), U.uSunDir.value.clone()]; U.uFogColor.value.set(f.col); U.uFogSun.value.set(f.sun); U.uSunDir.value.copy(this.sunDir);
    const g = new THREE.PMREMGenerator(this.pipe.renderer), s = new THREE.Scene(), sky = makeSky(this.theme); s.add(sky); this.envRT = g.fromScene(s, 0.015, 0.1, 400); g.dispose(); sky.geometry.dispose(); sky.material.dispose(); this.env = this.envRT.texture;
    U.uFogColor.value.copy(keep[0]); U.uFogSun.value.copy(keep[1]); U.uSunDir.value.copy(keep[2]);
    this.mat.gloss = shiny({ roughness: 0.2, envMap: this.env, envMapIntensity: 0.85 }, { glow: true, glowBoost: 1.25, rim: 0.45, key: 'gloss' });
  }
  /** The right surface for a shape: shiny for candy, ice and crystal, soft for everything else. */
  surface(name) { return GLOSSY.has(name) && this.mat.gloss ? this.mat.gloss : this.mat.solid; }

  light() {
    const t = this.theme, d = new THREE.Vector3(...t.sun.dir).normalize(); this.sunDir = d;
    const s = this.sun = new THREE.DirectionalLight(t.sun.col, t.sun.power); s.castShadow = true;
    const c = s.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 150; s.shadow.bias = -0.0012; s.shadow.normalBias = 0.07; s.shadow.mapSize.set(2048, 2048);
    this.scene.add(s, s.target); this.hemi = new THREE.HemisphereLight(t.hemi[0], t.hemi[1], t.hemi[2]); this.scene.add(this.hemi);
  }

  /** Copy this world's colours and air into the shared settings. */
  applyLook() {
    const t = this.theme, f = t.fog, p = this.pipe, v = p.vol, fx = p.fx, o = t.post;
    U.uFogColor.value.set(f.col); U.uFogSun.value.set(f.sun); U.uFogA.value.set(f.d, f.h, 0, f.max); U.uSunDir.value.copy(this.sunDir); U.uRim.value.set(t.rim); U.uCaustic.value = t.caustic || 0; U.uWind.value = t.wind ?? 1;
    p.sunDir.copy(this.sunDir); p.rayAmount = o.rays; v.uSunCol.value.set(t.vol.col ?? t.sun.col); v.uAmbCol.value.set(t.vol.amb).multiplyScalar(t.vol.ambK); v.uSun.value = t.vol.sun; v.uFog.value.set(t.vol.d, t.vol.h, 0, 130); v.uMist.value.set(t.vol.noise, t.vol.scale, t.vol.speed, t.vol.beam); v.uBeamScale.value = t.vol.beamScale;
    fx.uExposure.value = o.exposure; fx.uSat.value = o.sat; fx.uContrast.value = o.contrast; fx.uBloom.value = o.bloom; fx.uTint.value.set(o.tint); this.exposure = o.exposure;
  }

  /** Height of the ground at any point beside the path, compared with the path itself. */
  land(s, x) {
    const p = this.track.place(LAND, s, x, 0), a = this.track.arena, d = Math.hypot(p.x - a.x, p.z - a.z);
    return this.theme.land(Math.abs(x), p.x, p.z) * smooth(ARENA.radius + 1, ARENA.radius + 20, d) - (s > this.length - 12 ? 0.05 * smooth(this.length - 12, this.length, s) : 0);
  }

  makeGround() {
    const t = this.theme, tr = this.track, mat = groundMaterial(t, false), end = this.length + (t.float ? 10 : 170);
    const cols = t.float ? [[-5.0, -1.9], [-5.6, -1.6], [-5.95, -0.9], [-5.9, -0.25], [-5.55, 0.06], [-5.1, 0.02], [-3, 0], [0, 0], [3, 0], [5.1, 0.02], [5.55, 0.06], [5.9, -0.25], [5.95, -0.9], [5.6, -1.6], [5.0, -1.9], [0, -2.1], [-5.0, -1.9]]
      : [-115, -92, -74, -60, -49, -40, -33, -27, -22, -18, -14.5, -11.8, -9.6, -8, -6.8, -6, -5.3, -4, -2, 0, 2, 4, 5.3, 6, 6.8, 8, 9.6, 11.8, 14.5, 18, 22, 27, 33, 40, 49, 60, 74, 92, 115].map((x) => [x, null]);
    const step = 2.4;
    for (let c = -2; c * CHUNK < end; c++) {
      const s0 = c * CHUNK, rows = Math.round(CHUNK / step) + 1, n = cols.length, pos = new Float32Array(rows * n * 3), tk = new Float32Array(rows * n * 2), ix = [];
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
        const s = Math.min(s0 + r * step, end), [x, y] = cols[i], k = r * n + i, h = y === null ? this.land(s, x) : y; tr.place(P, s, x, h); pos.set([P.x, P.y, P.z], k * 3); tk.set([y !== null && y < -0.5 ? Math.sign(x || 1) * 6.4 : x, s], k * 2);
        if (r < rows - 1 && i < n - 1) ix.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aTrack', new THREE.BufferAttribute(tk, 2)); g.setIndex(ix); g.computeVertexNormals();
      // Match the edges of neighbouring pieces so that no seam shows.
      if (!t.float) { const nm = g.attributes.normal; for (const r of [0, rows - 1]) for (let i = 0; i < n; i++) { const s = s0 + r * step, x = cols[i][0], a = this.land(s, x - 0.6), b = this.land(s, x + 0.6), e = this.land(s - 0.8, x) + tr.y(s - 0.8), f = this.land(s + 0.8, x) + tr.y(s + 0.8), th = tr.heading(s), gx = (a - b) / 1.2, gs = (e - f) / 1.6; const v = S.set(Math.cos(th) * gx + Math.sin(th) * gs, 1, Math.sin(th) * gx - Math.cos(th) * gs).normalize(); nm.setXYZ(r * n + i, v.x, v.y, v.z); } }
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!t.float; this.chunk(c).add(m);
    }
  }
  chunk(c) { let g = this.chunks[c + 2]; if (!g) { g = new THREE.Group(); g.userData.s = c * CHUNK; g.userData.mid = this.track.place(new THREE.Vector3(), c * CHUNK + CHUNK / 2, 0, 0); this.chunks[c + 2] = g; this.root.add(g); } return g; }

  /** Many copies of one shape inside one stretch of the path. */
  plant(c, name, list, o = {}) {
    if (!list.length) return null;
    const mat = o.leaf ? this.mat.leaf : GLOSSY.has(name) ? this.surface(name) : o.fly ? this.mat.solid : this.mat.prop, m = new THREE.InstancedMesh(prop(name), mat, list.length);
    list.forEach((p, i) => { E.set(p.rx || 0, p.yaw, p.rz || 0); Q.setFromEuler(E); M.compose(P.set(p.x, p.y, p.z), Q, S.setScalar(p.k)); m.setMatrixAt(i, M); });
    m.userData.full = list.length; m.userData.leaf = !!o.leaf; m.userData.cast = o.cast ?? 0; m.castShadow = o.cast === 1; m.receiveShadow = !o.fly; m.computeBoundingSphere(); this.chunk(c).add(m); return m;
  }

  makeFlora() {
    const t = this.theme, r = this.rng, tr = this.track, last = Math.floor((this.length + (t.float ? -10 : 120)) / CHUNK);
    for (let c = -1; c <= last; c++) for (const [name, per, x0, x1, k0, k1, o = {}] of t.flora) {
      const want = per * CHUNK / 100, n = Math.floor(want) + (r() < want % 1 ? 1 : 0), list = [];
      for (let i = 0; i < n * (o.leaf ? 1.6 : 1); i++) {
        const side = r.sign(), s = (c + r()) * CHUNK, d = x0 + (x1 - x0) * Math.pow(r(), o.bias || 1), x = side * d; tr.place(P, s, x, 0);
        const px = P.x, pz = P.z, py = P.y, a = tr.arena, ad = Math.hypot(px - a.x, pz - a.z); if (ad < ARENA.radius + 13) continue;
        let y = py + (o.y ? r.range(o.y[0], o.y[1]) : t.float ? 0 : this.land(s, x)) - (o.y || o.hug ? 0 : 0.04);
        list.push({ x: px, y, z: pz, yaw: o.face ? tr.yaw(s) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) + (o.hug ? 0 : 0) : r() * TAU, k: r.range(k0, k1), rx: o.leaf ? r.range(-0.12, 0.12) : 0, rz: o.leaf ? r.range(-0.12, 0.12) : 0 });
      }
      this.plant(c, name, list, o);
    }
    if (t.edge) {
      const e = t.edge, by = {};
      for (let s = e.from; s < this.length - 30; s += e.gap) { if ((s - e.from) % (e.on + e.off) > e.on) continue; const side = Math.floor((s - e.from) / (e.on + e.off)) % 2 ? 1 : -1; tr.place(P, s, side * e.x, 0); (by[Math.floor(s / CHUNK)] ||= []).push({ x: P.x, y: P.y + this.land(s, side * e.x), z: P.z, yaw: tr.yaw(s) + Math.PI / 2, k: 1 }); }
      for (const c in by) this.plant(+c, e.name, by[c], { cast: 1 });
    }
    if (t.isles) for (let c = 0; c < last; c++) for (let i = 0; i < 2; i++) {
      const s = (c + r()) * CHUNK, side = r.sign(), x = side * r.range(13, 34), y = r.range(-6, 3.5), k = r.range(0.9, 1.7); tr.place(P, s, x, y); const at = { x: P.x, y: P.y, z: P.z };
      this.plant(c, 'floatIsle', [{ ...at, yaw: r() * TAU, k }], { cast: 1 }); const n = r.int(2, 3), picks = r.shuffle(t.isles);
      for (let j = 0; j < n; j++) { const [name, a, b] = picks[j], q = j * 2.1 + r(), d = k * (j ? 1.35 : 0.2); this.plant(c, name, [{ x: at.x + Math.cos(q) * d, y: at.y + 0.42 * k, z: at.z + Math.sin(q) * d, yaw: tr.yaw(s) + Math.PI + r.range(-0.7, 0.7), k: r.range(a, b) }], { cast: 1 }); }
    }
  }

  /** Big things worth looking at along the way. */
  makeLandmarks() {
    const t = this.theme, tr = this.track, r = this.rng, L = this.length;
    const put = (name, s, x, y, k, o = {}) => { const m = new THREE.Mesh(prop(name), o.mat || this.surface(name)); tr.place(m.position, s, x, 0); m.position.y += y + (o.air || t.float ? 0 : this.land(s, x)); m.rotation.y = tr.yaw(s) + (o.yaw || 0); m.scale.setScalar(k); m.castShadow = !o.air; m.receiveShadow = true; this.root.add(m); m.userData.s = s; (this.marks ||= []).push(m); return m; };
    if (t.id === 'meadow') {
      for (let i = 0; i < 5; i++) { const s = 90 + i * L / 5.2, side = i % 2 ? 1 : -1, w = put('windmill', s, side * r.range(20, 30), -0.2, 1.15, { yaw: Math.PI + side * 0.5 }), sails = new THREE.Mesh(prop('windmillSails'), this.mat.solid); sails.position.set(0, 6.6, 2.05); sails.castShadow = true; w.add(sails); this.tick.push((dt) => { sails.rotation.z += dt * 0.5; }); }
      for (let i = 0; i < 7; i++) { const b = put('balloon', 60 + i * L / 7, (i % 2 ? 1 : -1) * r.range(26, 70), r.range(20, 40), r.range(1.1, 1.9), { air: 1 }), y = b.position.y, o = i * 2; this.tick.push((dt, time) => { b.position.y = y + Math.sin(time * 0.3 + o) * 1.4; b.rotation.y += dt * 0.08; }); }
    }
    if (t.id === 'candy') for (let i = 0; i < 8; i++) { const s = 70 + i * L / 8, d = put(['donut', 'lollipop', 'icecream', 'cupcake'][i % 4], s, (i % 2 ? 1 : -1) * r.range(20, 36), r.range(-4, 9), r.range(2.6, 4.2), { air: 1, yaw: Math.PI + r.range(-0.6, 0.6) }), y = d.position.y; this.tick.push((dt, time) => { d.position.y = y + Math.sin(time * 0.4 + i) * 0.9; if (i % 4 === 0) d.rotation.y += dt * 0.25; }); }
    if (t.id === 'jungle') {
      const wf = glowMaterial(`void main(){ float n = texture2D(tNoise,vec2(vUv.x*1.4,vUv.y*.35+uTime*.32)).r*.6+texture2D(tNoise,vec2(vUv.x*3.1+.3,vUv.y*.8+uTime*.6)).g*.5; float e = smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x); float f = smoothstep(.35,.85,n)*.8+.25; gl_FragColor = vec4(mix(vec3(.25,.5,1.),vec3(.8,.95,1.),f)*f*e*(.5+.5*smoothstep(1.,.9,vUv.y))*airFade()*1.1,1.); }`);
      for (let i = 0; i < 4; i++) { const s = 150 + i * L / 4.2, side = i % 2 ? 1 : -1, w = new THREE.Mesh(new THREE.PlaneGeometry(7, 24), wf); tr.place(w.position, s, side * 25, 11); w.rotation.y = tr.yaw(s) + (side > 0 ? 1 : -1) * 0.9 * -1 + 0; w.lookAt(tr.place(P, s - 24, 0, 11)); this.root.add(w); w.userData.s = s; (this.marks ||= []).push(w); for (let j = 0; j < 5; j++) put('seaRock', s + (j - 2) * 2.4, side * (24.5 + Math.abs(j - 2) * 0.9), -0.2, r.range(1.0, 1.7), {}); put('seaRock', s - 3.8, side * 26, 6, 4.2, { air: 1 }); put('seaRock', s + 3.8, side * 26, 7, 4.4, { air: 1 }); put('seaRock', s, side * 28, 2, 5.4, { air: 1 }); put('seaRock', s, side * 28.5, 16, 4.6, { air: 1 }); }
    }
    if (t.id === 'reef') {
      for (let i = 0; i < 4; i++) { const w = put('whale', 80 + i * L / 4, 0, 0, r.range(1.0, 1.5), { air: 1 }), s0 = 80 + i * L / 4, side = i % 2 ? 1 : -1; this.tick.push((dt, time) => { const s = s0 + Math.sin(time * 0.05 + i) * 40, x = side * (9 + Math.sin(time * 0.11 + i * 2) * 9); tr.place(w.position, s, x, 17 + Math.sin(time * 0.4 + i) * 1.3); w.rotation.set(Math.sin(time * 0.4 + i + 0.8) * 0.1, tr.yaw(s) + Math.cos(time * 0.05 + i) * 0.4, Math.sin(time * 0.3 + i) * 0.1); }); }
      this.makeFish();
    }
    if (t.id === 'snow') for (let i = 0; i < 6; i++) put('igloo', 100 + i * L / 6, (i % 2 ? 1 : -1) * r.range(15, 24), -0.15, r.range(0.9, 1.25), { yaw: Math.PI + (i % 2 ? 0.8 : -0.8) });
    if (t.id === 'moon') this.makeMeteors();
    // Start gate.
    const a = put('arch', 0, 0, 0, 1, {}); this.startGate = a;
  }

  makeFish() {
    const g = new THREE.SphereGeometry(0.16, 8, 6); g.scale(0.5, 0.9, 1.5); const f = new THREE.ConeGeometry(0.13, 0.2, 4); f.rotateX(Math.PI / 2); f.scale(0.3, 1, 1); f.translate(0, 0, -0.3);
    const n = 260, mk = (geo) => { const m = new THREE.InstancedMesh(geo, dress(new THREE.MeshLambertMaterial(), { rim: 0.8, key: 'fish' }), n); m.frustumCulled = false; this.root.add(m); return m; }, a = mk(g), b = mk(f), cs = [0xffb84d, 0xff7fb8, 0xb98cff, 0x7de8ff, 0xfff0a0].map((c) => new THREE.Color(c)), r = this.rng, list = [];
    for (let i = 0; i < n; i++) { const sch = Math.floor(i / 20); list.push({ sch, a: r() * TAU, y: r.range(-0.9, 0.9), d: r.range(1.0, 2.7), v: r.range(0.8, 1.2) }); a.setColorAt(i, cs[sch % cs.length]); b.setColorAt(i, cs[sch % cs.length]); }
    this.tick.push((dt, time, heroS) => {
      list.forEach((q, i) => { const base = q.sch * 24, s = ((base - heroS * 1.0) % 312 + 312) % 312 + heroS - 40, side = q.sch % 2 ? 1 : -1, w = time * 0.7 * q.v + q.a; this.track.place(P, s + Math.sin(w) * q.d * 1.6, side * (8.5 + (q.sch % 3) * 3) + Math.cos(w) * q.d, 2.6 + (q.sch % 4) * 1.1 + q.y + Math.sin(time + q.a) * 0.2); E.set(0, this.track.yaw(s) - Math.cos(w) * 0 + Math.atan2(Math.cos(w) * 1.6, -Math.sin(w)) - Math.PI / 2 + 0, 0); E.y = this.track.yaw(s) + (Math.PI / 2 - Math.atan2(Math.cos(w) * 1.6, Math.sin(w))); Q.setFromEuler(E); M.compose(P, Q, S.setScalar(1)); a.setMatrixAt(i, M); b.setMatrixAt(i, M); });
      a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    });
  }

  /** Butterflies that flutter over the flowers beside the path. */
  makeButterflies() {
    const n = 26, s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.04, 0.16, 0.2, 0.18, 0.18, 0.06); s.bezierCurveTo(0.17, 0, 0.08, 0, 0.02, 0); s.bezierCurveTo(0.12, -0.03, 0.14, -0.13, 0.07, -0.13); s.bezierCurveTo(0.03, -0.13, 0.01, -0.06, 0, 0);
    const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); const cs = [0xfff0a0, 0xffffff, 0xff9bd8, 0x9bd8ff, 0xffb84d].map((c) => new THREE.Color(c)), mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 }); mat.userData.own = true;
    const wings = [1, -1].map(() => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; this.root.add(m); return m; }), r = this.rng, list = []; for (let i = 0; i < n; i++) { list.push({ d: r() * 140, x: r.sign() * r.range(5.2, 9), h: r.range(0.9, 2.2), a: r() * TAU, v: r.range(0.7, 1.4), k: r.range(1.4, 2.3) }); wings.forEach((w) => w.setColorAt(i, cs[i % cs.length])); }
    const q2 = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1);
    this.tick.push((dt, time, hs) => { list.forEach((b, i) => { const s2 = ((b.d - hs) % 140 + 140) % 140 + hs - 12, t = time * b.v + b.a; this.track.place(P, s2 + Math.sin(t * 0.9) * 1.4, b.x + Math.sin(t * 0.7) * 1.1, 0); P.y += this.land(s2, b.x) + b.h + Math.sin(t * 2.1) * 0.35; E.set(0.35, t * 0.8, 0); Q.setFromEuler(E); const f = Math.sin(time * 15 + b.a) * 1.05; wings.forEach((w, k) => { q2.setFromAxisAngle(ax, k ? -f : f).premultiply(Q); M.compose(P, q2, S.set(k ? -b.k : b.k, b.k, b.k)); w.setMatrixAt(i, M); }); }); wings.forEach((w) => { w.instanceMatrix.needsUpdate = true; }); });
  }

  makeMeteors() {
    const n = 7, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uA: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float e = max(0.,1.-abs(v.y*2.-1.)); float k = pow(clamp(v.x,0.,1.),2.5); gl_FragColor = vec4(mix(vec3(.5,.25,1.),vec3(1.,.9,1.),k)*k*pow(e,2.5)*2.,1.); }' });
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.5), mat); m.frustumCulled = false; this.root.add(m); let t = -i * 1.7; const from = new THREE.Vector3(); let ang = 0; this.tick.push((dt, time, s) => { t += dt; if (t > 1.1) { t = -Math.random() * 7; this.track.place(from, s + 150 + Math.random() * 60, (Math.random() - 0.5) * 190, 70 + Math.random() * 40); ang = -0.5 - Math.random() * 0.4; } m.visible = t > 0; if (m.visible) { m.position.set(from.x + t * 85, from.y - t * 55, from.z); m.rotation.set(0, 0, Math.atan2(-55, 85)); m.scale.set(1, Math.sin(clamp(t / 1.1) * Math.PI), 1); } }); }
  }

  makeHills() {
    const h = this.theme.hills, g = new THREE.BufferGeometry(), pos = [], col = [], ix = [], n = 180, A = rgb(h.col), B = rgb(h.col2), F = rgb(this.theme.fog.col), rings = [[330, 1, 0.45], [255, 0.6, 0.3]];
    rings.forEach(([R, k, haze], ri) => { const base = pos.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * TAU, X = Math.cos(a) * h.rough * 3.2 + 20 + ri * 9, Z = Math.sin(a) * h.rough * 3.2 + 20; let q = fbm2(X, Z, h.peaks ? 5 : 3); if (h.peaks) q = Math.pow(q, 1.5) * 1.5; const y = Math.max(4, q * h.h * k * 1.25); for (let j = 0; j < 3; j++) { const v = j / 2, c = mix3(mix3(A, B, h.peaks ? smooth(0.45, 0.75, v * y / h.h * 1.5) : v), F, haze + (1 - v) * 0.45); pos.push(Math.cos(a) * R, -26 + (y + 26) * v, Math.sin(a) * R); col.push(...c); } if (i < n) for (let j = 0; j < 2; j++) { const p = base + i * 3 + j; ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); } } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const m = this.hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -10; this.root.add(m);
  }

  makeArena(withCrowd) {
    const t = this.theme, a = this.track.arena, [c1, c2, c3] = t.arena, g = this.arena = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = -a.th; this.root.add(g); g.userData.s = this.length;
    const R = ARENA.radius, goalZ = -(ARENA.goal - ARENA.centre), solid = this.mat.solid;
    // floor
    const fl = new THREE.CircleGeometry(R + 4, 72); fl.rotateX(-Math.PI / 2); const p = fl.attributes.position, tk = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) tk.set([p.getX(i), p.getZ(i) - goalZ], i * 2); fl.setAttribute('aTrack', new THREE.BufferAttribute(tk, 2));
    const floor = new THREE.Mesh(fl, groundMaterial(t, true)); floor.position.y = 0.03; floor.receiveShadow = true; g.add(floor);
    const add = (geo, color, glow = 0, mat = solid) => { const n = geo.index ? geo.toNonIndexed() : geo, k = n.attributes.position.count, C = rgb(color), col = new Float32Array(k * 3), gl = new Float32Array(k).fill(glow); for (let i = 0; i < k; i++) col.set(C, i * 3); n.setAttribute('color', new THREE.BufferAttribute(col, 3)); n.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1)); const m = new THREE.Mesh(n, mat); m.castShadow = glow < 0.5; m.receiveShadow = true; g.add(m); return m; };
    if (t.float) add(new THREE.CylinderGeometry(R + 4, R - 6, 5, 64, 1), c3).position.y = -2.52;
    // stands: an open horseshoe with the way in on the player's side (+z)
    const gap = 0.36, th0 = gap, th1 = TAU - gap * 2, seats = [], own = byWorld(this.index), r = this.rng, dark = new THREE.Color(c1).multiplyScalar(0.45).getHex();
    const wall = (r0, r1, y0, y1, color, glow) => { const q = new THREE.CylinderGeometry(r1, r0, y1 - y0, 72, 1, true, th0, th1); q.translate(0, (y0 + y1) / 2, 0); return add(q, color, glow, this.mat.leaf2 || (this.mat.leaf2 = lambert({ side: THREE.DoubleSide }, { glow: true, glowBoost: 1.35, rim: 0.3, key: 'solid2' }))); };
    const tread = (r0, r1, y, color) => { const q = new THREE.RingGeometry(r0, r1, 72, 1, Math.PI * 1.5 + gap, th1); q.rotateX(-Math.PI / 2); q.translate(0, y, 0); return add(q, color, 0, this.mat.leaf2); };
    const R0 = R - 3.4; wall(R0, R0, 0, 1.15, dark, 0); let y = 1.15, rr = R0;
    for (let i = 0; i < 5; i++) { tread(rr, rr + 2.2, y, i % 2 ? c1 : dark); wall(rr + 0.02, rr + 0.02, y - 0.16, y, c3, 1.1).castShadow = false; if (withCrowd) { const n = Math.floor((rr * th1) / 1.55); for (let j = 0; j < n; j++) { if (r() < 0.18) continue; const an = th0 + (j + 0.5 + r.range(-0.2, 0.2)) / n * th1, X = Math.sin(an) * (rr + 1.1), Z = Math.cos(an) * (rr + 1.1); if (Z < goalZ - 1 && Math.abs(X) < 8.4 && i < 2) continue; seats.push({ x: X, y, z: Z, yaw: Math.atan2(-X, -Z), id: r() < 0.72 ? r.pick(own) : r.pick(SPECIES_IDS), scale: r.range(1.15, 1.5), phase: r() * 60 }); } } rr += 2.2; wall(rr, rr, y, y + 1.25, i % 2 ? dark : c1, 0); y += 1.25; }
    this.crowd = makeCrowd(r.shuffle(seats)); g.add(this.crowd);
    // light boards around the pitch
    this.board = this.makeBoard(c1, c3); const bg = new THREE.CylinderGeometry(R0 - 0.15, R0 - 0.15, 1.05, 90, 1, true, th0, th1), bm = new THREE.Mesh(bg, this.board.mat); bm.position.y = 0.58; g.add(bm);
    // goal
    const post = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55 }), W = 7.2, H = 5.6, D = 3.2, bar = (x0, y0, z0, x1, y1, z1, rad) => { const A = new THREE.Vector3(x0, y0, z0), B = new THREE.Vector3(x1, y1, z1), d = B.clone().sub(A), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 12), post); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m); };
    bar(-W, 0, goalZ, -W, H, goalZ, 0.2); bar(W, 0, goalZ, W, H, goalZ, 0.2); bar(-W - 0.2, H, goalZ, W + 0.2, H, goalZ, 0.2); for (const x of [-W, W]) { bar(x, H, goalZ, x, H, goalZ - 1.3, 0.09); bar(x, H, goalZ - 1.3, x, 0, goalZ - D, 0.09); bar(x, 0, goalZ, x, 0, goalZ - D, 0.07); } bar(-W, H, goalZ - 1.3, W, H, goalZ - 1.3, 0.09); bar(-W, 0.05, goalZ - D, W, 0.05, goalZ - D, 0.09);
    this.goal = { W, H, D, z: goalZ };
    this.net = { uHit: { value: new THREE.Vector4(0, 0, 0, -9) }, uCol: { value: new THREE.Color(0xe6d0ff) } };
    const netMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, ...this.net }, vertexShader: 'uniform float uTime; uniform vec4 uHit; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; float t = uTime-uHit.w; if(t > 0. && t < 2.5){ float d = distance(p.xy,uHit.xy); p.z -= exp(-d*d*.16)*(1.7*exp(-t*2.6)*cos(t*11.)+.5*exp(-t*1.2)); } gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 uCol; varying vec2 vUv; void main(){ vec2 g = abs(fract(vUv)-.5); vec2 w = fwidth(vUv); float l = max(smoothstep(.5-.05-w.x,.5-.02,g.x),smoothstep(.5-.05-w.y,.5-.02,g.y)); gl_FragColor = vec4(uCol,l*.62+.03); }' });
    const panel = (pts, nx, ny) => { const q = new THREE.PlaneGeometry(1, 1, 30, 14), v = q.attributes.position, u = q.attributes.uv, A = pts.map((e) => new THREE.Vector3(...e)); for (let i = 0; i < v.count; i++) { const a2 = u.getX(i), b2 = u.getY(i); P.copy(A[0]).lerp(A[1], a2); S.copy(A[3]).lerp(A[2], a2); P.lerp(S, b2); v.setXYZ(i, P.x, P.y, P.z); u.setXY(i, a2 * nx, b2 * ny); } const m = new THREE.Mesh(q, netMat); m.position.z = goalZ; m.renderOrder = 5; m.frustumCulled = false; g.add(m); };
    panel([[-W, 0, -D], [W, 0, -D], [W, H, -1.3], [-W, H, -1.3]], 30, 13); panel([[-W, H, -1.3], [W, H, -1.3], [W, H, 0], [-W, H, 0]], 30, 3); for (const x of [-W, W]) panel([[x, 0, 0], [x, 0, -D], [x, H, -1.3], [x, H, 0]], 6, 13);
    // floodlights with beams of light in the air
    const beam = glowMaterial('uniform vec3 uCol; uniform float uAmt; void main(){ float f = abs(dot(normalize(vN),normalize(vV))); float n = texture2D(tNoise,vec2(vUv.x*2.+uTime*.015,vUv.y*.9-uTime*.03)).r; gl_FragColor = vec4(uCol*pow(max(f,0.),1.8)*pow(clamp(vUv.y,0.,1.),1.35)*(.4+.95*n)*uAmt,1.); }', { uCol: { value: new THREE.Color(c2).lerp(new THREE.Color(0xffffff), 0.35) }, uAmt: { value: t.sky.stars || t.sky.water ? 0.26 : 0.13 } });
    for (let i = 0; i < 6; i++) {
      const an = Math.PI + (i - 2.5) * 0.78, X = Math.sin(an) * (R + 9.5), Z = Math.cos(an) * (R + 9.5), mast = new THREE.Mesh(prop('lightMast'), solid); mast.position.set(X, 3, Z); mast.rotation.y = Math.atan2(-X, -Z); mast.scale.setScalar(1.3); g.add(mast);
      const L = 36, bg2 = new THREE.CylinderGeometry(0.9, 6.5, L, 28, 1, true); bg2.translate(0, -L / 2, 0); const b = new THREE.Mesh(bg2, beam); b.position.set(X * 0.985, 15.5, Z * 0.985); b.frustumCulled = false; b.renderOrder = 12; const tx = Math.sin(an) * 5, tz = Math.cos(an) * 5; b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(tx - b.position.x, -15.5, tz - b.position.z).normalize()); g.add(b); const q0 = b.quaternion.clone(); this.beams.push({ m: b, q0, i });
    }
    for (let i = 0; i < 14; i++) { const an = th0 + 0.1 + i / 13 * (th1 - 0.2), f = new THREE.Mesh(prop('moonFlag'), this.mat.prop); f.position.set(Math.sin(an) * (rr + 0.1), y - 0.1, Math.cos(an) * (rr + 0.1)); f.scale.setScalar(1.7); f.rotation.y = an; g.add(f); }
    const gate = new THREE.Mesh(prop('arch'), solid); this.track.place(gate.position, this.length, 0, 0); gate.rotation.y = this.track.yaw(this.length); this.root.add(gate);
  }

  /** Scrolling light board with the team name. */
  makeBoard(c1, c3) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'), hex = (v) => '#' + v.toString(16).padStart(6, '0');
    const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#2a0f66'); g.addColorStop(0.5, '#5a22c8'); g.addColorStop(1, '#2a0f66'); x.fillStyle = g; x.fillRect(0, 0, 1024, 64);
    x.font = '700 44px "Lilita One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.fillText('Stampede United', 256, 35); x.fillStyle = hex(c3); x.fillText('Go Team Go', 768, 35);
    for (const p of [18, 512, 1006]) { x.beginPath(); x.arc(p, 32, 9, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(-12, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, color: new THREE.Color(1.35, 1.35, 1.35) });
    this.tick.push((dt) => { t.offset.x += dt * 0.045 * (1 + uCheer.value * 2); }); return { mat, t };
  }

  /** Numbers of plants, shadows and particles for a graphics level. */
  setTier(q) {
    this.tier = q; this.far = q.far;
    for (const c of this.chunks) if (c) for (const m of c.children) { if (m.isInstancedMesh) { if (m.userData.leaf) m.count = Math.floor(m.userData.full * Math.min(1, q.foliage / 1.6)); m.castShadow = m.userData.cast === 1 || (m.userData.cast === 2 && (q.id === 'high' || q.id === 'ultra')); } }
    const s = this.sun; s.castShadow = q.shadow > 0; if (q.shadow && s.shadow.mapSize.x !== q.shadow) { s.shadow.mapSize.set(q.shadow, q.shadow); s.shadow.map?.dispose(); s.shadow.map = null; }
    this.ambient.setAmount(q.ambient); this.crowd.userData.setShare(q.crowd);
  }

  /** focus: point the shadows centre on. heroS: distance of the player along the path. */
  update(dt, time, cam, focus, heroS, span = 34) {
    this.sky.position.copy(cam.position); if (this.hills) this.hills.position.set(cam.position.x, focus.y * 0.4, cam.position.z);
    const far = this.far || 200, s = this.sun, c = s.shadow.camera;
    const share = Math.min(1, (this.tier?.foliage ?? 1) / 1.6);
    for (const g of this.chunks) if (g) {
      const d = g.userData.s + CHUNK / 2 - heroS; g.visible = d > -56 && d < far + 24;
      // Small plants thin out with distance; nobody can see the difference through the haze.
      if (g.visible) { const k = d < 60 ? 1 : d < 110 ? 0.6 : d < 160 ? 0.34 : 0.16; if (g.userData.k !== k + share) { g.userData.k = k + share; for (const m of g.children) if (m.userData.leaf) m.count = Math.floor(m.userData.full * share * k); } }
    }
    for (const m of this.marks || []) m.visible = m.userData.s > heroS - 90 && m.userData.s < heroS + far * 1.5;
    this.arena.visible = this.length < heroS + far * 1.15;
    if (c.right !== span) { c.left = c.bottom = -span; c.right = c.top = span; c.updateProjectionMatrix(); }
    // Move the shadow camera in whole texels so that edges do not crawl.
    const tex = span * 2 / s.shadow.mapSize.x, d = this.sunDir; const rx = this._rx || (this._rx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize()), ry = this._ry || (this._ry = new THREE.Vector3().crossVectors(d, rx));
    const a = Math.round(focus.dot(rx) / tex) * tex - focus.dot(rx), b = Math.round(focus.dot(ry) / tex) * tex - focus.dot(ry); s.target.position.copy(focus).addScaledVector(rx, a).addScaledVector(ry, b); s.position.copy(s.target.position).addScaledVector(d, 70); s.target.updateMatrixWorld();
    const base = focus.y; U.uFogA.value.z = lerp(U.uFogA.value.z, base, clamp(dt * 2)); this.pipe.vol.uFog.value.z = U.uFogA.value.z;
    for (const f of this.tick) f(dt, time, heroS);
    if (this.arena.visible) for (const e of this.beams) { E.set(Math.sin(time * 0.5 + e.i * 1.7) * 0.13 * (1 + uCheer.value * 1.4), 0, Math.cos(time * 0.42 + e.i * 2.1) * 0.13 * (1 + uCheer.value * 1.4)); e.m.quaternion.setFromEuler(E).premultiply(e.q0); }
  }

  dispose() {
    // Shapes from props (they carry aSway) are kept for the next visit. Everything else was made for this world only.
    this.scene.traverse((o) => { const g = o.geometry; if (o.isInstancedMesh) o.dispose(); if (g && (o.isMesh || o.isPoints) && (g.attributes.iA || !g.attributes.aSway)) g.dispose(); });
    this.sun.shadow.map?.dispose(); this.board?.t.dispose(); this.envRT?.dispose(); for (const k in this.mat) this.mat[k].dispose(); this.scene.clear();
  }
}
return { World };
})();

// ---------------------------------------------------------------- actors/captain.js
PARTS_['actors/captain.js'] = (() => {
// The team captain: a soft sculpted girl with a purple number 10 shirt, animated joint by joint.
const { THREE, rgb, clamp, damp, lerp, smooth } = PARTS_['core/util.js'];
const { Sculpt } = PARTS_['core/sculpt.js'];
const { dress } = PARTS_['core/materials.js'];
const { eyes } = PARTS_['actors/species.js'];

const SKINS = [0xffdcc2, 0xf6c39a, 0xe0a070, 0xb9774a, 0x8a5334, 0x5e3824];
const HAIRS = [0x2a1a1f, 0x5a3322, 0x8a4f2a, 0xc98a3c, 0xf4d27a, 0xc2452e, 0x9a4dff, 0xff6fc0];
const JERSEYS = [0x8d3dff, 0x5b2bd8, 0xc04dff, 0xff5fb4, 0x2f8cff, 0x1fc6a6, 0xffb224, 0xf2445a];
const STYLES = ['Ponytail', 'Braids', 'Bun', 'Short Curls'];

const plushMaterial = () => dress(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  glow: true, rim: 0.8, rimPow: 2.6, ball: 0.15, key: 'captain',
  vPars: 'attribute float aGloss; varying float vGloss;', vBegin: 'vGloss = aGloss;', fPars: 'varying float vGloss;',
  fEmit: 'totalEmissiveRadiance += diffuseColor.rgb*.05; if(vGloss > .01){ vec3 hv = normalize(normalize(vViewPosition)+normalize((viewMatrix*vec4(uSunDir,0.)).xyz)); totalEmissiveRadiance += vec3(pow(max(dot(normal,hv),0.),60.)*1.4*vGloss); }',
});

/** The name above the number, on a clear background. */
function nameTexture(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let size = 104; do { g.font = `900 ${size}px "Lilita One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; size -= 4; } while (g.measureText(name).width > 470 && size > 40);
  g.lineWidth = 18; g.strokeStyle = '#3a0f86'; g.strokeText(name, 256, 68); g.fillStyle = '#ffffff'; g.fillText(name, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function numberTexture(n) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 190px "Lilita One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#3a0f86'; g.strokeText(n, 128, 138); g.fillStyle = '#ffffff'; g.fillText(n, 128, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

class Captain {
  constructor() {
    this.root = new THREE.Group();
    this.mat = plushMaterial();
    this.phase = 0; this.time = 0; this.pose = 'run'; this.kickT = 9; this.hurtT = 9; this.air = 0; this.lean = 0; this.look = 0; this.hair = []; this.cheer = 0;
    this.joint = {};
    this.meshes = [];
  }
  node(name, parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); this.joint[name] = g; return g; }
  mesh(parent, s, cell = 0.028) { const m = new THREE.Mesh(s.build(cell), this.mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); this.meshes.push(m); return m; }

  /** Name and number on the shirt. On its own, so that typing a name does not sculpt the whole girl again after every letter. */
  print(look) {
    this.worn = JSON.stringify(look); const chest = this.joint.chest, name = (look.name || '').trim(), ink = (map) => new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0xffffff, emissiveIntensity: 0.25, emissiveMap: map });
    for (const m of this.inked || []) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.num?.dispose(); this.nameTex?.dispose(); this.nameTex = null; this.num = numberTexture(String(look.number ?? 10));
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), ink(this.num)); num.position.set(0, name ? 0.155 : 0.185, -0.126); num.rotation.set(0.05, Math.PI, 0); if (name) num.scale.setScalar(0.88);
    const num2 = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), num.material); num2.position.set(0, 0.2, 0.137); num2.rotation.x = -0.06; this.inked = [num, num2];
    if (name) { this.nameTex = nameTexture(name); const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.054), ink(this.nameTex)); tag.position.set(0, 0.268, -0.1235); tag.rotation.set(0.12, Math.PI, 0); this.inked.push(tag); } chest.add(...this.inked);
  }
  /** (Re)build with the chosen looks. */
  build(look) {
    for (const m of this.meshes) m.geometry.dispose(); this.helmet?.geometry.dispose(); this.helmet?.material.dispose();
    this.root.clear(); this.meshes = []; this.joint = {}; this.hair = [];
    const skin = SKINS[look.skin] ?? SKINS[1], hair = HAIRS[look.hair] ?? HAIRS[2], kit = JERSEYS[look.jersey] ?? JERSEYS[0];
    const dark = new THREE.Color(kit).multiplyScalar(0.45).getHex(), W = 0xffffff;
    const hips = this.node('hips', this.root, 0, 0.66, 0);

    let s = new Sculpt(); s.ell([0, 0, 0], [0.155, 0.12, 0.125], dark, { k: 0.05 }); this.mesh(hips, s);
    const chest = this.node('chest', hips, 0, 0.06, 0);
    s = new Sculpt();
    s.ell([0, 0.1, 0], [0.145, 0.15, 0.115], kit, { k: 0.08 }).ell([0, 0.24, 0], [0.165, 0.12, 0.115], kit, { k: 0.1 });
    s.ell([0, 0.335, 0], [0.085, 0.03, 0.08], W, { k: 0.02, edge: 0.015 }).cap([0, 0.33, 0], [0, 0.4, 0.005], 0.052, 0.05, skin, { k: 0.02, edge: 0.012 });
    s.add(new THREE.TorusGeometry(0.141, 0.012, 6, 28), W, { at: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.82, 1.2] });
    this.mesh(chest, s);
    this.print(look);


    // arms
    for (const x of [1, -1]) {
      const n = x > 0 ? 'L' : 'R', sh = this.node('arm' + n, chest, x * 0.165, 0.27, 0);
      s = new Sculpt(); s.cap([0, 0, 0], [x * 0.02, -0.1, 0], 0.065, 0.06, kit, { k: 0.03 }).cap([x * 0.018, -0.08, 0], [x * 0.03, -0.18, 0], 0.045, 0.04, skin, { k: 0.01, edge: 0.012 });
      s.add(new THREE.TorusGeometry(0.058, 0.011, 6, 20), W, { at: [x * 0.021, -0.128, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1.2] }); this.mesh(sh, s);
      const el = this.node('fore' + n, sh, x * 0.03, -0.18, 0);
      s = new Sculpt(); s.cap([0, 0, 0], [0, -0.14, 0.01], 0.041, 0.034, skin, { k: 0.03 }).ell([0, -0.175, 0.015], [0.042, 0.048, 0.046], skin, { k: 0.03 });
      if (x > 0) s.cap([0, -0.02, 0], [0, -0.06, 0.003], 0.05, 0.048, 0xffd23f, { k: 0.004, edge: 0.012 });    // captain's armband
      this.mesh(el, s);
    }
    // legs
    for (const x of [1, -1]) {
      const n = x > 0 ? 'L' : 'R', th = this.node('leg' + n, hips, x * 0.082, -0.04, 0);
      s = new Sculpt(); s.cap([0, 0.01, 0], [0, -0.15, 0], 0.092, 0.088, dark, { k: 0.03 }).cap([0, -0.12, 0], [0, -0.28, 0], 0.056, 0.05, skin, { k: 0.01, edge: 0.012 });
      s.add(new THREE.TorusGeometry(0.086, 0.011, 6, 22), W, { at: [0, -0.205, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1.2] }); this.mesh(th, s);
      const kn = this.node('shin' + n, th, 0, -0.28, 0);
      s = new Sculpt(); s.cap([0, 0.0, 0], [0, -0.06, 0], 0.05, 0.05, skin, { k: 0.02 }).cap([0, -0.07, -0.003], [0, -0.25, -0.004], 0.058, 0.047, W, { k: 0.01, edge: 0.012 });
      s.ell([0, -0.085, -0.003], [0.062, 0.018, 0.062], kit, { k: 0.004, edge: 0.012 }); this.mesh(kn, s);
      const ft = this.node('foot' + n, kn, 0, -0.27, 0);
      s = new Sculpt(); s.ell([0, -0.025, 0.045], [0.058, 0.045, 0.105], kit, { k: 0.03 }).ell([0, -0.055, 0.045], [0.06, 0.016, 0.108], 0xfff3a8, { k: 0.008, edge: 0.012 });
      s.ell([0, -0.012, 0.09], [0.03, 0.022, 0.03], W, { k: 0.01, edge: 0.015 }); this.mesh(ft, s);
    }
    // head
    const neck = this.node('head', chest, 0, 0.39, 0.005);
    s = new Sculpt(); const c = [0, 0.19, 0.012];
    s.as({ head: 0 });
    s.ell(c, [0.205, 0.2, 0.195], skin, { k: 0.05 }).ell([0, 0.115, 0.05], [0.13, 0.1, 0.12], skin, { k: 0.06 });
    for (const x of [1, -1]) s.ell([x * 0.2, 0.17, 0.0], [0.035, 0.045, 0.03], skin, { k: 0.02 });
    s.ell([0, 0.157, 0.212], [0.02, 0.018, 0.02], skin, { k: 0.025 });
    // hair cap with a fringe
    s.ell([0, 0.245, -0.035], [0.225, 0.19, 0.215], hair, { k: 0.02, edge: 0.012 });
    s.ell([0, 0.16, -0.085], [0.2, 0.17, 0.155], hair, { k: 0.04, edge: 0.012 });
    s.cap([0.02, 0.365, 0.12], [0.165, 0.27, 0.12], 0.06, 0.045, hair, { k: 0.03, edge: 0.012 }).cap([0.0, 0.365, 0.12], [-0.15, 0.3, 0.13], 0.055, 0.04, hair, { k: 0.03, edge: 0.012 });
    s.cap([0.19, 0.27, 0.07], [0.195, 0.13, 0.05], 0.035, 0.018, hair, { k: 0.02, edge: 0.012 }).cap([-0.19, 0.27, 0.07], [-0.195, 0.13, 0.05], 0.035, 0.018, hair, { k: 0.02, edge: 0.012 });
    if (look.style === 3) for (let i = 0; i < 34; i++) { const t = (i + 0.5) / 34, a = i * 2.4, y = 1 - 1.35 * t, r = Math.sqrt(Math.max(0, 1 - y * y)); const p = [Math.cos(a) * r * 0.22, 0.225 + y * 0.2, Math.sin(a) * r * 0.21 - 0.03]; if (p[2] > 0.1 && p[1] < 0.33) continue; s.ell(p, 0.062, hair, { k: 0.02, edge: 0.012 }); }
    // purple headband with a glow
    s.add(new THREE.TorusGeometry(0.214, 0.02, 8, 34), kit, { at: [0, 0.292, -0.03], rot: [Math.PI / 2 - 0.3, 0, 0], scale: [1.0, 0.95, 1.5], glow: 0.5 });
    eyes(s, [0, 0.168, 0.02], 0.043, { spread: 0.44, up: 0.03, color: 0x2a1240, big: true });
    const brow = new THREE.CapsuleGeometry(0.0085, 0.045, 3, 6); for (const x of [1, -1]) s.add(brow, hair, { at: [x * 0.082, 0.237, 0.196], rot: [0.1, x * 0.35, x * (Math.PI / 2 - 0.04)] });
    s.add(new THREE.TorusGeometry(0.036, 0.0085, 6, 16, 2.3), 0xa82e52, { at: [0, 0.128, 0.2085], rot: [0.32, 0, Math.PI + 0.42] });
    const p0 = s.paint; const pink = rgb(0xff7d8f);
    s.paint = (x, y, z, a, b, cc, base) => { const d = Math.hypot(Math.abs(x) - 0.118, y - 0.128, z - 0.155); if (d < 0.05 && base[0] > 0.2 && Math.abs(base[0] - rgb(skin)[0]) < 0.2) { const k = 0.5 * (1 - smooth(0.015, 0.05, d)); return { c: base.map((v, i) => v + (pink[i] - v) * k) }; } return p0; };
    this.mesh(neck, s, 0.024);

    // swinging hair: a short chain that follows with a little delay
    const chain = (anchor, segs, r0, r1, len) => {
      const list = []; let parent = neck, at = anchor;
      for (let i = 0; i < segs; i++) {
        const g = new THREE.Group(); g.position.set(...at); parent.add(g);
        const q = new Sculpt(), a = lerp(r0, r1, i / segs), b = lerp(r0, r1, (i + 1) / segs);
        q.cap([0, 0, 0], [0, -len, 0], a, b, hair, { k: 0.02 });
        if (i === 0) q.add(new THREE.TorusGeometry(a * 0.86, 0.017, 6, 14), kit, { at: [0, -0.005, 0], rot: [Math.PI / 2, 0, 0], glow: 0.5 });
        this.mesh(g, q, 0.026); list.push({ g, x: 0, z: 0, vx: 0, vz: 0 }); parent = g; at = [0, -len * 0.92, 0];
      }
      this.hair.push(list);
    };
    if (look.style === 0) chain([0, 0.31, -0.225], 5, 0.082, 0.03, 0.105);
    if (look.style === 1) { chain([0.17, 0.12, -0.13], 3, 0.05, 0.03, 0.1); chain([-0.17, 0.12, -0.13], 3, 0.05, 0.03, 0.1); }
    if (look.style === 2) { const q = new Sculpt(); q.ell([0, 0.43, -0.1], [0.095, 0.09, 0.095], hair, { k: 0.03 }); q.add(new THREE.TorusGeometry(0.07, 0.018, 6, 16), kit, { at: [0, 0.375, -0.08], rot: [Math.PI / 2 - 0.3, 0, 0], glow: 0.5 }); this.mesh(neck, q, 0.026); }

    // clear bubble helmet for the reef and the moon
    this.helmet = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(0xb48cff) } },
      vertexShader: 'varying vec3 n, v; void main(){ vec4 w = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-w.xyz); gl_Position = projectionMatrix*w; }',
      fragmentShader: 'uniform vec3 uCol; varying vec3 n, v; void main(){ float f = pow(clamp(1.-dot(n,v),0.,1.),2.6); float s = pow(max(dot(n,normalize(vec3(-.45,.7,.6))),0.),40.); gl_FragColor = vec4(uCol*(f*1.1+.03)+vec3(s*1.1),1.); }',
    }));
    this.helmet.position.set(0, 0.2, -0.01); this.helmet.visible = false; neck.add(this.helmet);
    this.root.traverse((o) => { o.frustumCulled = false; });
  }

  kick() { this.kickT = 0; }
  hurt() { this.hurtT = 0; }
  setPose(p) { this.pose = p; }

  /** st: { speed 0..1.6, air (true while jumping), vy, turn, cheer } */
  update(dt, st) {
    const J = this.joint; if (!J.hips) return;
    this.time += dt; this.kickT += dt; this.hurtT += dt;
    const run = this.pose === 'run' ? clamp(st.speed, 0, 1.7) : 0;
    this.phase += dt * (6.2 + run * 5.2) * (run > 0.02 ? 1 : 0);
    const p = this.phase, amp = clamp(run, 0, 1.15), t = this.time;
    this.air = damp(this.air, st.air ? 1 : 0, 14, dt);
    this.lean = damp(this.lean, st.turn || 0, 9, dt);
    this.cheer = damp(this.cheer, st.cheer || 0, 7, dt);
    const g = 1 - this.air, idle = 1 - clamp(run * 2), ch = this.cheer;

    J.hips.position.y = 0.66 + (Math.abs(Math.cos(p)) * 0.055 - 0.02) * amp * g + Math.sin(t * 2.2) * 0.006 * idle + Math.abs(Math.sin(t * 7)) * 0.16 * ch;
    J.hips.rotation.set(0.05 + 0.1 * amp, Math.sin(p) * 0.16 * amp * g, Math.sin(p) * 0.05 * amp - this.lean * 0.16);
    J.chest.rotation.set(0.16 * amp + Math.sin(t * 2.2) * 0.02 * idle - 0.1 * this.air, -Math.sin(p) * 0.34 * amp * g, -this.lean * 0.12);
    J.head.rotation.set(-0.2 * amp + 0.08 * this.air + Math.sin(p * 2) * 0.035 * amp - 0.1 * ch, Math.sin(p) * 0.16 * amp + (st.look || 0) + Math.sin(t * 0.6) * 0.14 * idle, this.lean * 0.12);

    for (const [n, sgn, o] of [['L', 1, 0], ['R', -1, Math.PI]]) {
      const a = p + o;
      let hip = -Math.sin(a) * 0.98 * amp - 0.12 * amp, knee = (0.28 + Math.max(0, Math.cos(a)) * 1.45) * amp + 0.06, foot = -0.1 * amp + Math.sin(a) * 0.35 * amp;
      hip = lerp(hip, n === 'L' ? -1.15 : 0.35, this.air); knee = lerp(knee, n === 'L' ? 1.35 : 0.85, this.air); foot = lerp(foot, 0.35, this.air);
      J['leg' + n].rotation.set(hip, 0, sgn * (0.03 + 0.1 * ch)); J['shin' + n].rotation.x = knee; J['foot' + n].rotation.x = foot;
      let arm = Math.sin(a) * 1.05 * amp + 0.1, out = 0.16 + 0.12 * amp, el = -(0.35 + 1.05 * amp);
      arm = lerp(arm, -0.5, this.air); out = lerp(out, 1.15, this.air); el = lerp(el, -0.5, this.air);
      arm = lerp(arm, -2.75 + Math.sin(t * 9 + o) * 0.25, ch); out = lerp(out, 0.35, ch); el = lerp(el, -0.35, ch);
      if (this.pose === 'aim') { arm = lerp(arm, 0.15, 0.7); out = lerp(out, 0.4, 0.7); el = -0.6; }
      J['arm' + n].rotation.set(arm, 0, sgn * out); J['fore' + n].rotation.x = el;
    }
    // A kick swings the right leg through on top of whatever the body is doing.
    const k = this.kickT;
    if (k < 0.42) {
      const w = k < 0.1 ? lerp(0, 0.9, k / 0.1) : k < 0.2 ? lerp(0.9, -1.75, smooth(0.1, 0.2, k)) : lerp(-1.75, 0, smooth(0.2, 0.42, k));
      const m = 1 - smooth(0.3, 0.42, k);
      J.legR.rotation.x = lerp(J.legR.rotation.x, w, m); J.shinR.rotation.x = lerp(J.shinR.rotation.x, k < 0.13 ? 1.1 : 0.08, m);
      J.chest.rotation.x -= 0.22 * m * smooth(0.1, 0.2, k); J.armL.rotation.x = lerp(J.armL.rotation.x, -1.3, m * 0.8); J.armL.rotation.z = lerp(J.armL.rotation.z, 0.9, m * 0.8); J.armR.rotation.z = lerp(J.armR.rotation.z, -0.9, m * 0.6);
    }
    if (this.hurtT < 0.7) { const h = Math.sin(clamp(this.hurtT / 0.7) * Math.PI); J.chest.rotation.x += 0.65 * h; J.hips.position.y -= 0.12 * h; J.head.rotation.x -= 0.4 * h; J.armL.rotation.z += 1.2 * h; J.armR.rotation.z -= 1.2 * h; J.chest.rotation.z += Math.sin(this.hurtT * 30) * 0.12 * h; }

    // Hair: each link is a small damped spring pulled back by the running wind.
    const wind = 0.16 + run * 0.42 + (st.vy ? clamp(-st.vy * 0.05, -0.4, 0.8) : 0);
    for (const chain of this.hair) {
      let i = 0;
      for (const l of chain) {
        const tx = (i === 0 ? wind : wind * 0.16) + Math.sin(p * 2 - i * 0.9) * 0.16 * amp + Math.sin(t * 2.1 - i) * 0.03, tz = -this.lean * 0.5 + Math.sin(p - i * 0.8) * 0.17 * amp;
        const k2 = 95 - i * 14, c2 = 9;
        l.vx += ((tx - l.x) * k2 - l.vx * c2) * dt; l.vz += ((tz - l.z) * k2 - l.vz * c2) * dt; l.x += l.vx * dt; l.z += l.vz * dt;
        l.g.rotation.set(l.x, 0, l.z); i++;
      }
    }
  }
}
return { SKINS, HAIRS, JERSEYS, STYLES, Captain };
})();

// ---------------------------------------------------------------- ui/icons.js
PARTS_['ui/icons.js'] = (() => {
// Every picture used by the menus, drawn as small vector shapes.
const S = (body, box = '0 0 48 48') => `<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const paw = (c) => `<ellipse cx="24" cy="32" rx="11.5" ry="9.5" fill="${c}"/><ellipse cx="9.5" cy="22" rx="4.6" ry="6.2" fill="${c}" transform="rotate(-18 9.5 22)"/><ellipse cx="18.5" cy="13" rx="5" ry="6.8" fill="${c}"/><ellipse cx="29.5" cy="13" rx="5" ry="6.8" fill="${c}"/><ellipse cx="38.5" cy="22" rx="4.6" ry="6.2" fill="${c}" transform="rotate(18 38.5 22)"/>`;
const starPath = 'M24 3.5l6.2 12.9 14.2 1.9-10.4 9.8 2.6 14.1L24 35.4 11.4 42.2 14 28.1 3.6 18.3l14.2-1.9z';
/** A soccer ball seen from the front. */
const ballSvg = (a = '#fff', b = '#8d3dff', line = '#3a1680') => S(`<circle cx="24" cy="24" r="21" fill="${a}" stroke="${line}" stroke-width="2.6"/><path d="M24 14.6l8.9 6.5-3.4 10.5h-11L15.100 21.100z" fill="${b}"/><path d="M24 3.200v11.400M32.900 21.100l10.900-3.600M29.500 31.600l6.800 9.300M18.500 31.600l-6.800 9.300M15.100 21.100L4.200 17.500" stroke="${line}" stroke-width="2.4" fill="none"/><path d="M17.600 4.200L24 8.600l6.400-4.400M43.800 17.500l-1.500 8.600 2.300 3M36.300 40.900l-8.500-.2-3.800 4.100-3.800-4.100-8.500.2M4.200 17.500l1.500 8.600-2.300 3" fill="none" stroke="${b}" stroke-width="4" stroke-linejoin="round"/><circle cx="24" cy="24" r="21" fill="none" stroke="${line}" stroke-width="2.600"/><ellipse cx="16.500" cy="12" rx="5.500" ry="3" fill="#fff" opacity=".7" transform="rotate(-32 16.500 12)"/>`);

const ICON = {
  paw: S(paw('#fff')), pawDark: S(paw('#8d3dff')),
  heart: S('<path d="M24 42S5 30.500 5 17.200C5 10.500 10 6 15.600 6c3.700 0 6.700 2 8.400 5 1.700-3 4.700-5 8.400-5C38 6 43 10.500 43 17.200 43 30.500 24 42 24 42z" fill="#ff5f9e"/><ellipse cx="14.500" cy="15" rx="4.200" ry="3" fill="#ffc2dc" transform="rotate(-35 14.500 15)"/>'),
  gem: S('<path d="M13 7h22l9 12-20 24L4 19z" fill="#a24dff"/><path d="M13 7l5 12L24 7zM35 7l-5 12L24 7z" fill="#d9adff"/><path d="M4 19h14l6 24zM44 19H30l-6 24z" fill="#8427f0"/><path d="M18 19h12l-6 24z" fill="#c084ff"/>'),
  star: S(`<path d="${starPath}" fill="#ffcf3a" stroke="#fff" stroke-width="2.600" stroke-linejoin="round"/>`), starOff: S(`<path d="${starPath}" fill="#6a45ad" stroke="#a88ad8" stroke-width="2.600" stroke-linejoin="round" opacity=".75"/>`),
  cup: S('<path d="M13 6h22v11c0 8-4.500 14-11 14S13 25 13 17z" fill="#ffcf3a"/><path d="M13 9H5c0 8 3 13 9 13M35 9h8c0 8-3 13-9 13" fill="none" stroke="#ffcf3a" stroke-width="4"/><path d="M21 30h6v6h-6zM14 36h20v6H14z" fill="#e6a300"/><path d="M18 9v9c0 4 1.500 7 3.500 9" stroke="#fff3c4" stroke-width="3.200" fill="none" stroke-linecap="round"/>'),
  pause: S('<rect x="11" y="8" width="9.500" height="32" rx="4" fill="#fff"/><rect x="27.500" y="8" width="9.500" height="32" rx="4" fill="#fff"/>'), hair: S('<path d="M12 27c-1-10 5-17 13-17 7 0 12 5 12 11 5 2 7 9 4 17-5-1-8-6-8-11-6 1-12-1-15-5-1 3-3 5-6 5z" fill="#fff"/>'),
  drop: S('<path d="M24 6c7 10 12 16 12 23a12 12 0 0 1-24 0c0-7 5-13 12-23z" fill="#fff"/>'),
  face: S('<circle cx="24" cy="24" r="16" fill="#fff"/><circle cx="18.500" cy="22" r="2.600" fill="#7a35e6"/><circle cx="29.500" cy="22" r="2.600" fill="#7a35e6"/><path d="M17.500 29.500c3.500 4 9.500 4 13 0" fill="none" stroke="#7a35e6" stroke-width="2.600" stroke-linecap="round"/>'),
  // The buttons of Safari, as Apple draws them: Share, the menu it hides behind (three dots on iOS 26, three lines from iOS 27 on) and Add To Home Screen.
  share: S('<path d="M24 30V7M15 15l9-9 9 9M16 21h-5v20h26V21h-5" fill="none" stroke="currentColor" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round"/>'),
  dots: S('<g fill="currentColor"><circle cx="10" cy="24" r="4.600"/><circle cx="24" cy="24" r="4.600"/><circle cx="38" cy="24" r="4.600"/></g>'), lines: S('<path d="M7 13h34M7 24h34M7 35h22" stroke="currentColor" stroke-width="4.600" stroke-linecap="round"/>'),
  add: S('<rect x="7" y="7" width="34" height="34" rx="9" fill="none" stroke="currentColor" stroke-width="4.600"/><path d="M24 16v16M16 24h16" stroke="currentColor" stroke-width="4.600" stroke-linecap="round"/>'),
  full: S('<path d="M8 18V8h10M30 8h10v10M40 30v10H30M18 40H8V30" fill="none" stroke="#fff" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/>'),
  small: S('<path d="M18 8v10H8M40 18H30V8M30 40V30h10M8 30h10v10" fill="none" stroke="#fff" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/>'),
  close: S('<path d="M12 12l24 24M36 12L12 36" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/>'),
  help: S('<path d="M15.500 17.500c0-5.500 4-9 9-9s8.800 3.200 8.800 8c0 6.800-8.300 7-8.300 13.500" fill="none" stroke="#fff" stroke-width="6.600" stroke-linecap="round"/><circle cx="25" cy="39.500" r="4.200" fill="#fff"/>'),
  gear: S('<g stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M24 5v38M5 24h38M10.600 10.600l26.800 26.800M37.400 10.600L10.600 37.400"/></g><circle cx="24" cy="24" r="13" fill="#fff"/><circle cx="24" cy="24" r="6" fill="#8d3dff"/>'),
  sliders: S('<g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M7 12h34M7 24h34M7 36h34"/></g><g fill="#ffcf3a" stroke="#fff" stroke-width="3"><circle cx="31" cy="12" r="6"/><circle cx="16" cy="24" r="6"/><circle cx="35" cy="36" r="6"/></g>'),
  cards: S(`<rect x="6" y="9" width="22" height="31" rx="5" fill="#d9adff" transform="rotate(-12 17 24)"/><rect x="18" y="8" width="23" height="32" rx="5" fill="#fff" transform="rotate(8 30 24)"/><g transform="translate(18.500 12) scale(.47) rotate(8 24 24)">${paw('#8d3dff')}</g>`),
  shirt: S('<path d="M16 6L4 13l4 11 6-3v21h20V21l6 3 4-11-12-7c-1.500 4-4.500 6-8 6s-6.500-2-8-6z" fill="#fff"/><text x="24" y="33" font-family="Lilita One, Trebuchet MS, sans-serif" font-size="15" text-anchor="middle" fill="#8d3dff">10</text>'),
  goalIcon: S('<path d="M5 40V10h38v30" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M12 13v24M19 13v24M26 13v24M33 13v24M8 20h32M8 28h32" stroke="#e2ccff" stroke-width="1.800"/>'),
  net: S('<path d="M5 40V10h38v30" fill="none" stroke="#8d3dff" stroke-width="5" stroke-linejoin="round"/><path d="M12 13v24M19 13v24M26 13v24M33 13v24M8 20h32M8 28h32" stroke="#b795ec" stroke-width="1.800"/>'),
  ball: ballSvg(), shotIn: ballSvg('#fff', '#8d3dff'), shotOut: S('<circle cx="24" cy="24" r="19" fill="#5b4690" stroke="#8f78c8" stroke-width="3"/><path d="M16 16l16 16M32 16L16 32" stroke="#c9b6f2" stroke-width="5" stroke-linecap="round"/>'), shotLeft: S('<circle cx="24" cy="24" r="17.500" fill="none" stroke="#cdb4ff" stroke-width="4" stroke-dasharray="7 6"/>'),
  drag: S('<path d="M9 24H2m0 0l6-6M2 24l6 6M39 24h7m0 0l-6-6m6 6l-6 6" stroke="#ffcf3a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 43c-5-4-7-8-8-12 0-3 3-4 5-1l3 3V13c0-5 6-5 6 0v10l9 2c4 1 5 4 4 8l-2 10z" fill="#fff" stroke="#3a1680" stroke-width="2.200" stroke-linejoin="round"/>'),
  swipe: S('<path d="M35 26V6m0 0l-6 7m6-7l6 7" stroke="#ffcf3a" stroke-width="4.600" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 44c-5-4-7-8-8-12 0-3 3-4 5-1l3 3V15c0-5 6-5 6 0v9l8 2c4 1 5 4 4 8l-2 10z" fill="#fff" stroke="#3a1680" stroke-width="2.200" stroke-linejoin="round"/>'),
  tap: S('<g stroke="#ffcf3a" stroke-width="4" stroke-linecap="round"><path d="M22 3v6M8 9l4 4M36 9l-4 4M4 22h5M40 22h-5"/></g><path d="M19 45c-5-4-7-8-8-12 0-3 3-4 5-1l3 3V17c0-5 6-5 6 0v9l8 2c4 1 5 4 4 8l-2 9z" fill="#fff" stroke="#3a1680" stroke-width="2.200" stroke-linejoin="round"/>'),
};

// How To Play pictures.
const STEP = {
  steer: S('<rect width="66" height="66" rx="16" fill="#e2d3fa"/><path d="M14 58L27 14h12l13 44z" fill="#7fd68a"/><path d="M33 16v8M33 30v9M33 45v12" stroke="#fff" stroke-width="3"/><path d="M17 35H6m0 0l6-6m-6 6l6 6M49 35h11m0 0l-6-6m6 6l-6 6" stroke="#8d3dff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33" cy="42" r="7" fill="#fff" stroke="#3a1680" stroke-width="2.500"/><path d="M33 38l4 3-1.500 4.500h-5L29 41z" fill="#8d3dff"/>', '0 0 66 66'),
  jump: S('<rect width="66" height="66" rx="16" fill="#e2d3fa"/><path d="M4 55h58" stroke="#7fd68a" stroke-width="8"/><path d="M26 52V38h14v14M24 41h18M24 47h18" stroke="#fff" stroke-width="4" fill="none"/><path d="M9 48C14 8 50 8 57 45" stroke="#8d3dff" stroke-width="5" fill="none" stroke-dasharray="1 9" stroke-linecap="round"/><path d="M58 34v13l-11-6z" fill="#8d3dff"/>', '0 0 66 66'),
  kick: S(`<rect width="66" height="66" rx="16" fill="#e2d3fa"/><circle cx="44" cy="22" r="16" fill="#d9a8ff" opacity=".8" stroke="#fff" stroke-width="2.500"/><g transform="translate(32 10) scale(.5)">${paw('#8d3dff')}</g><circle cx="44" cy="22" r="19.500" fill="none" stroke="#ffb800" stroke-width="3.500" stroke-dasharray="14 9"/><circle cx="14" cy="52" r="8" fill="#fff" stroke="#3a1680" stroke-width="2.500"/><path d="M14 47.500l4.500 3.300-1.700 5.200h-5.600L9.500 50.800z" fill="#8d3dff"/><path d="M22 45l7-7" stroke="#8d3dff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 7"/>`, '0 0 66 66'),
  wild: S(`<rect width="66" height="66" rx="16" fill="#e2d3fa"/><circle cx="33" cy="33" r="24" fill="#ffcf3a"/><g transform="translate(15 14) scale(.76)">${paw('#6a2a00')}</g>`, '0 0 66 66'),
  goal: S('<rect width="66" height="66" rx="16" fill="#e2d3fa"/><path d="M9 56V15h48v41" fill="none" stroke="#fff" stroke-width="5.500"/><path d="M17 18v38M25 18v38M41 18v38M49 18v38M12 27h42M12 38h42M12 48h42" stroke="#fff" stroke-width="1.600"/><circle cx="33" cy="43" r="14" fill="#b9743f"/><circle cx="23" cy="31" r="5" fill="#b9743f"/><circle cx="43" cy="31" r="5" fill="#b9743f"/><ellipse cx="33" cy="47" rx="6.500" ry="5" fill="#f6d9a8"/><circle cx="28" cy="40" r="2.300" fill="#2a1030"/><circle cx="38" cy="40" r="2.300" fill="#2a1030"/><circle cx="33" cy="45" r="2.200" fill="#2a1030"/><path d="M51 21l2 4 4.500.500-3.300 3 .9 4.400-4.100-2.200" fill="#ffb800"/>', '0 0 66 66'),
  cards: S(`<rect width="66" height="66" rx="16" fill="#e2d3fa"/><rect x="11" y="13" width="26" height="38" rx="6" fill="#b57bff" transform="rotate(-11 24 32)"/><rect x="27" y="12" width="28" height="41" rx="6" fill="#fff" transform="rotate(7 41 32)"/><g transform="translate(31 18) scale(.42) rotate(7)">${paw('#8d3dff')}</g><path d="M34 45l15 2M33 49.500l10 1.400" stroke="#b795ec" stroke-width="2.600" stroke-linecap="round"/>`, '0 0 66 66'),
};

const WORLD_ICON = [
  S('<path d="M24 45V18" stroke="#4d8f55" stroke-width="3.200"/><g fill="#8a3dff"><ellipse cx="24" cy="8" rx="4.500" ry="5.500"/><ellipse cx="18.500" cy="14" rx="4.500" ry="4.500"/><ellipse cx="29.500" cy="14" rx="4.500" ry="4.500"/><ellipse cx="24" cy="17.500" rx="4.500" ry="4.500"/><ellipse cx="18" cy="22" rx="4.500" ry="4.500"/><ellipse cx="30" cy="22" rx="4.500" ry="4.500"/><ellipse cx="24" cy="26" rx="4.500" ry="4.500"/></g><path d="M24 40c-8 0-11-4-12-9 7 0 11 3 12 9zM24 42c7-1 10-4 11-9-7 1-10 4-11 9z" fill="#6fc27a"/>'),
  S('<path d="M24 28v17" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><circle cx="24" cy="17" r="14.500" fill="#fff"/><path d="M24 17a4 4 0 0 1 4 4c0 5-9 5-11-1-2-8 6-13 13-9 8 4 8 14 1 19" fill="none" stroke="#a33dff" stroke-width="4.600" stroke-linecap="round"/><circle cx="24" cy="17" r="14.500" fill="none" stroke="#ffd6f0" stroke-width="2.500"/>'),
  S('<path d="M19 26h10l2 17H17z" fill="#efe4ff"/><path d="M4 26C4 13 13 5 24 5s20 8 20 21c-6 3-34 3-40 0z" fill="#b04dff"/><g fill="#c9fff0"><circle cx="15" cy="18" r="3.600"/><circle cx="27" cy="12" r="4"/><circle cx="36" cy="20" r="3"/></g><g fill="#eaff8a"><circle cx="6" cy="37" r="2.600"/><circle cx="42" cy="35" r="2.600"/><circle cx="40" cy="6" r="2"/></g>'),
  S('<ellipse cx="25" cy="25" rx="14" ry="12.500" fill="#8a4bff"/><path d="M25 13l6 6-3 7h-6l-3-7zM19 19l-7 2M31 19l7 2M28 26l5 8M22 26l-5 8" stroke="#dcc2ff" stroke-width="2.400" fill="none"/><g fill="#8ff0b0"><ellipse cx="41" cy="24" rx="5.500" ry="5"/><ellipse cx="33" cy="10" rx="8" ry="3.800" transform="rotate(38 33 10)"/><ellipse cx="33" cy="40" rx="8" ry="3.800" transform="rotate(-38 33 40)"/><ellipse cx="11" cy="14" rx="5" ry="2.800" transform="rotate(-38 11 14)"/><ellipse cx="11" cy="36" rx="5" ry="2.800" transform="rotate(38 11 36)"/></g><circle cx="43" cy="22.500" r="1.600" fill="#23104a"/><g fill="none" stroke="#fff" stroke-width="2"><circle cx="5" cy="24" r="2.600"/><circle cx="8" cy="6" r="2"/></g>'),
  S('<g stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"><path d="M24 4v40M6.700 14l34.600 20M41.300 14L6.700 34"/><path d="M19 8l5 5 5-5M19 40l5-5 5 5M7 21l7-2-2-7M41 27l-7 2 2 7M41 21l-7-2 2-7M7 27l7 2-2 7" stroke-width="3"/></g><circle cx="24" cy="24" r="4.500" fill="#a566ff"/>'),
  S('<circle cx="24" cy="24" r="14" fill="#ffd9f4"/><path d="M12 17c8 4 17 3 24 0M10.500 26c9 4 18 4 27 0M14 34c6 2 14 2 20 0" stroke="#ff9ddb" stroke-width="3.600" fill="none"/><path d="M7 32C-4 40 14 38 28 29S50 8 38 12" fill="none" stroke="#8a4bff" stroke-width="4.200" stroke-linecap="round"/><path d="M9 6l1.500 3.500L14 11l-3.500 1.500L9 16l-1.500-3.500L4 11l3.500-1.500zM41 34l1.200 2.800L45 38l-2.800 1.200L41 42l-1.200-2.800L37 38l2.800-1.200z" fill="#fff6b8"/>'),
];

const HAIR = [
  S('<circle cx="21" cy="26" r="13" fill="#5a3322"/><path d="M31 15c9-4 13 3 12 12-1 8-4 12-6 15-1-7 1-12-2-17z" fill="#5a3322"/><circle cx="31.500" cy="17" r="3.600" fill="#8d3dff"/>'),
  S('<circle cx="24" cy="19" r="13" fill="#5a3322"/><path d="M12 22c-4 6-5 12-3 21l5-1c0-7 1-12 4-17zM36 22c4 6 5 12 3 21l-5-1c0-7-1-12-4-17z" fill="#5a3322"/><circle cx="11" cy="37" r="3" fill="#8d3dff"/><circle cx="37" cy="37" r="3" fill="#8d3dff"/>'),
  S('<circle cx="24" cy="28" r="14" fill="#5a3322"/><circle cx="24" cy="10" r="8" fill="#5a3322"/><path d="M17 16h14" stroke="#8d3dff" stroke-width="4" stroke-linecap="round"/>'),
  S('<g fill="#5a3322"><circle cx="24" cy="25" r="13"/><circle cx="12" cy="20" r="6"/><circle cx="18" cy="12" r="6.500"/><circle cx="29" cy="11" r="6.500"/><circle cx="37" cy="19" r="6"/><circle cx="11" cy="30" r="5.500"/><circle cx="37" cy="30" r="5.500"/><circle cx="16" cy="37" r="5"/><circle cx="32" cy="37" r="5"/></g>'),
];

/** The team badge: two chunky words over a speeding ball. */
function logo() {
  const word = (t, x, y, s, len) => `<text x="${x}" y="${y}" font-size="${s}" textLength="${len}" lengthAdjust="spacingAndGlyphs" font-family="Lilita One, Arial Rounded MT Bold, Trebuchet MS, sans-serif" text-anchor="middle">${t}</text>`;
  const both = word('Stampede', 236, 92, 98, 404) + word('United', 268, 172, 84, 268);
  return `<svg viewBox="0 0 480 196" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Stampede United">
  <g transform="rotate(-4 240 98)"><path d="M8 128h92M22 146h74M2 163h98" stroke="#ffcf3a" stroke-width="8" stroke-linecap="round" opacity=".95"/>
  <g stroke="#2b1058" stroke-width="26" stroke-linejoin="round" fill="#2b1058" transform="translate(0 6)">${both}</g><g stroke="#8d3dff" stroke-width="16" stroke-linejoin="round" fill="#8d3dff">${both}</g><g fill="#fff">${both}</g>
  <g transform="translate(76 114) scale(1.420)">${ballSvg().replace(/<\/?svg[^>]*>/g, '')}</g>
  <g transform="translate(404 116) scale(1.050) rotate(12 24 24)">${paw('#ffcf3a')}</g></g></svg>`;
}
const uri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
return { ballSvg, ICON, STEP, WORLD_ICON, HAIR, logo, uri };
})();

// ---------------------------------------------------------------- ui/ui.js
PARTS_['ui/ui.js'] = (() => {
// Menus, panels and everything drawn on top of the 3D view.
const { save, store, resetSave, readTime, isTouch, isTablet, isAppleTouch, fromIcon, wantsIcon } = PARTS_['core/util.js'];
const { ICON, STEP, WORLD_ICON, HAIR, logo, ballSvg, uri } = PARTS_['ui/icons.js'];
const { THEMES } = PARTS_['world/themes.js'];
const { SPECIES, SPECIES_IDS, byWorld } = PARTS_['actors/species.js'];
const { KEEPERS } = PARTS_['actors/keepers.js'];
const { SKINS, HAIRS, JERSEYS, STYLES } = PARTS_['actors/captain.js'];
const { BALLS } = PARTS_['actors/ball.js'];

const $ = (id) => document.getElementById(id);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const word = (v, list) => list[Math.min(list.length - 1, Math.floor(v / 100.01 * list.length))];
// Full screen, where the browser offers it to a page. An iPhone does not. An iPad does, but closes it at every quick swipe down and warns of a
// fake keyboard while she taps, so neither of them gets the button.
const canFull = !isAppleTouch && !fromIcon && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// What stands in its place on an iPhone or iPad at the game's own address: the way to an icon on the home screen, which gives her the whole screen too.
const EXTRA = canFull ? ['full', 'full', 'Full Screen'] : wantsIcon ? ['icon', 'add', 'Home Screen'] : null;
const TAPS = { stampede: 'stampede', paw: 'stampede', jump: 'jump', kick: 'kick' };
const LEVELS = {
  speed: ['Gentle Jog', 'Easy Run', 'Quick Run', 'Fast Sprint', 'Lightning'],
  obstacles: ['Just A Few', 'Some', 'Plenty', 'Lots', 'Wild'],
  keeper: ['Sleepy', 'Learning', 'Sharp', 'Expert', 'Legend'],
};

class UI {
  constructor(game) {
    this.watchFingers(); game.input.stale = (at) => at < this.since + (this.calm || 300); this.g = game; this.h = {}; this.hintNow = null; const root = document.documentElement; root.classList.toggle('tablet', isTablet); root.style.setProperty('--ballicon', uri(ballSvg())); root.style.setProperty('--goalicon', uri(ICON.goalIcon));
    $('gatelogo').innerHTML = $('logo').innerHTML = logo(); $('spin').innerHTML = ballSvg(); $('pause').innerHTML = ICON.pause; $('close').innerHTML = ICON.close; $('wild').innerHTML = ICON.paw + '<small>Shift</small>'; $('animals').innerHTML = ICON.paw + '<span>0</span><i></i>'; $('gems').innerHTML = ICON.gem + '<span>0</span>'; $('hearts').innerHTML = ICON.heart.repeat(3);
    $('nav').innerHTML = [['how', 'help', 'How To Play'], ['difficulty', 'sliders', 'Difficulty'], ['cards', 'cards', 'Animal Cards'], ['locker', 'shirt', 'Locker Room'], ['settings', 'gear', 'Settings'], ...(EXTRA ? [EXTRA] : [])].map(([k, i, t]) => `<button data-open="${k}"><span class="round">${ICON[i]}</span>${t}</button>`).join('');
    $('nav').onclick = (e) => { const b = e.target.closest('[data-open]'); if (b && !this.tooSoon()) { game.audio.sfx('open'); this[b.dataset.open](); } };
    const top = $('gatefull'); $('nav').classList.toggle('six', !!EXTRA); top.hidden = !EXTRA; if (EXTRA) top.innerHTML = `<span class="round">${ICON[EXTRA[1]]}</span>${EXTRA[2]}`; top.onclick = (e) => { e.stopPropagation(); if (!this.tooSoon()) this[EXTRA[0]](); }; this.fullLook();          // on the start screen only this button does not start the game
    for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, () => { this.fullLook(); if (!isFull()) game.pause(); });          // leaving full screen while she plays: wait for her
    $('worlds').innerHTML = THEMES.map((t, i) => `<button class="world" role="radio" aria-checked="false" aria-label="${t.name}" data-w="${i}" style="--c1:${hex(t.icon)};--c2:${hex(t.icon2)}">${WORLD_ICON[i]}</button>`).join('');
    $('worlds').onclick = (e) => { const b = e.target.closest('.world'); if (b && !this.tooSoon()) { game.audio.sfx('click'); game.pickWorld(+b.dataset.w); } };
    $('worlds').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.repeat) return; const n = (save.world + d + 6) % 6; game.pickWorld(n); $('worlds').children[n].focus(); };
    $('play').onclick = () => { if (this.tooSoon()) return; game.audio.sfx('click'); game.play(); }; $('pause').onclick = () => game.pause(true); $('close').onclick = () => { if (this.tooSoon()) return; game.audio.sfx('click'); this.closeSheet(); };
    // Close on a full tap beside the panel. Closing on finger-down would let the same tap press a button underneath.
    let beside = false; $('sheet').onpointerdown = (e) => { beside = e.target === $('sheet'); }; $('sheet').onclick = (e) => { if (beside && e.target === $('sheet') && this.canClose && !this.tooSoon()) this.closeSheet(); };
    $('sheet').addEventListener('touchstart', (e) => { const x = e.changedTouches[0].clientX; if (e.target === $('sheet') && (x < 26 || x > innerWidth - 26)) e.preventDefault(); }, { passive: false });          // a swipe from the edge beside a panel must not leave the game
    $('sheet').firstElementChild.addEventListener('scroll', () => this.scrollBar()); addEventListener('resize', () => this.scrollBar());          // while the game is loading there is no picture yet that could do it
    const p = $('sheet').firstElementChild, bar = $('scroll'), pull = (e) => { const q = bar.getBoundingClientRect(); p.scrollTop = (e.clientY - q.top - this.barH / 2) / Math.max(1, q.height - this.barH) * (p.scrollHeight - p.clientHeight); }; let held = false;
    bar.onpointerdown = (e) => { e.preventDefault(); held = true; try { bar.setPointerCapture(e.pointerId); } catch { /* fine */ } pull(e); }; bar.onpointermove = (e) => { if (held) pull(e); }; bar.onpointerup = bar.onpointercancel = () => { held = false; };
    $('wild').onpointerdown = (e) => { e.preventDefault(); game.input.fire('stampede'); };
    $('hint').onpointerdown = (e) => { const k = TAPS[this.hintNow]; if (k) { e.preventDefault(); game.input.fire(k); } };          // a hint that looks like a button works like one
    addEventListener('keydown', (e) => { if (e.repeat || $('sheet').hidden) return; if (e.key === 'Escape' && this.canClose) this.closeSheet(); else if (e.key === 'Escape' || (e.code === 'KeyP' && game.held)) $('body').querySelector('[data-esc]')?.click(); });
  }
  /** The second half of a double tap must not press anything on what the first half has just opened, or uncovered. A panel that comes by itself waits longer: she may still be tapping at the game. */
  tooSoon() { return performance.now() - this.since < (this.calm || 300); }
  /**
   * A phone sends a click to whatever lies under the finger when it goes up. So what counts is when the finger went down: not before a panel came or
   * went, and not in the quiet time after it. If no press is known, as with some iPad trackpads, only tooSoon decides. A key held down presses once.
   */
  watchFingers() {
    const downs = new Map(), now = () => performance.now(); let last = null; const up = (e) => { const p = downs.get(e.pointerId); if (p) p.up = now(); };
    addEventListener('pointerdown', (e) => { if (downs.size > 20) downs.clear(); downs.set(e.pointerId, (last = { at: now(), up: 0 })); }, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    addEventListener('click', (e) => {
      const p = downs.get(e.pointerId) || last; downs.delete(e.pointerId); last = null; if (!e.detail || !p || (p.up ? now() - p.up > 700 : now() - p.at > 10000)) return;          // detail is 0 for a key; an old press belongs to another click
      if (p.at < this.since + (this.calm || 300)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    addEventListener('keydown', (e) => { if (e.repeat && ['Enter', ' '].includes(e.key) && e.target.closest?.('button')) e.preventDefault(); }, true);
  }
  /** Turn full screen on or off. Has to be called straight from a tap. */
  async full() {
    const now = performance.now(), d = document, e = d.documentElement; if (now - (this.fullAt ?? -1e9) < 600) return; this.fullAt = now;          // a double tap means it once
    const want = !isFull(); let told = false; const no = () => { if (told || isFull() === want) return; told = true; const t = 'Full Screen Is Not Possible Here'; if ($('gate').classList.contains('gone')) this.toast(t); else $('gatemsg').textContent = t; };
    setTimeout(no, 2500);          // some browsers neither do it nor say no
    try { await (want ? (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }) : (d.exitFullscreen || d.webkitExitFullscreen).call(d)); } catch { no(); }
  }
  fullLook() { if (!canFull) return; const on = isFull(); for (const b of [$('gatefull'), $('nav').querySelector('[data-open=full]')]) if (b) b.innerHTML = `<span class="round">${on ? ICON.small : ICON.full}</span>${on ? 'Exit Full Screen' : 'Full Screen'}`; }
  progress(k, msg) { $('bar').firstElementChild.style.width = 4 + k * 96 + '%'; if (msg) $('gatemsg').textContent = msg; }
  gateReady(fn) { $('bar').hidden = $('retry').hidden = true; $('enter').hidden = false; $('gatemsg').textContent = 'Turn Your Sound On!'; const go = (e) => { if (!$('sheet').hidden || this.tooSoon() || (e.type === 'keydown' && (!['Enter', ' '].includes(e.key) || e.target.id === 'gatefull'))) return; /* a panel is open, or was a moment ago */ e.preventDefault(); $('gate').removeEventListener('click', go); removeEventListener('keydown', go); this.since = performance.now(); fn(); $('gate').classList.add('gone'); }; $('gate').addEventListener('click', go); addEventListener('keydown', go); }
  gateFail(msg) { if (window.sorry) window.sorry(msg); else { $('spin').hidden = $('bar').hidden = true; $('gatemsg').textContent = msg; } }          // see index.html

  // ------------------------------------------------------------------ main screen
  menu(show) { $('menu').hidden = !show || !!this.g.locker; if (show) { this.paintWorlds(); $('hud').hidden = $('wild').hidden = true; } }
  paintWorlds() {
    const w = save.world, s = save.stars[w] || [0, 0, 0]; $('wname').textContent = THEMES[w].name; $('wstars').innerHTML = s.map((v) => (v ? ICON.star : ICON.starOff)).join('');
    [...$('worlds').children].forEach((b, i) => { b.setAttribute('aria-checked', i === w); b.tabIndex = i === w ? 0 : -1; b.querySelector('.cup')?.remove(); if (save.keepers[i]) b.insertAdjacentHTML('beforeend', `<span class="cup">${ICON.cup}</span>`); }); this.purse();
  }
  /** Shows how many gems she has at the very place where they can be spent. */
  purse() { const b = $('nav').querySelector('[data-open=locker]'); b.querySelector('.badge')?.remove(); if (save.gems > 0) b.insertAdjacentHTML('beforeend', `<span class="badge">${ICON.gem}${Math.min(save.gems, 9999)}</span>`); }
  busy(on) { $('menu').classList.toggle('busy', on); }

  // ------------------------------------------------------------------ panels
  open(html, o = {}) { this.since = performance.now(); this.calm = o.alone ? 700 : 300; const s = $('sheet'), p = s.firstElementChild; this.canClose = o.close !== false; $('close').hidden = !this.canClose; s.classList.toggle('side', !!o.side); p.classList.toggle('wide', !!o.wide); $('body').innerHTML = html; s.hidden = false; p.scrollTop = 0; /* only a visible panel can be scrolled back to its top */ p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; this.onClose = o.onClose; ($('body').querySelector('[data-first]') || (this.canClose ? $('close') : null))?.focus({ preventScroll: true }); this.scrollBar(); }
  /** Shows where she is in a panel that goes on below its edge. It is there all the time, so that everyone can tell. Called for every picture. */
  scrollBar() {
    if ($('sheet').hidden) return; const p = $('sheet').firstElementChild, b = $('scroll'), more = p.scrollHeight - p.clientHeight; b.hidden = more < 5; p.classList.toggle('whole', more < 5); if (b.hidden) return;
    const edge = 24, all = p.offsetHeight - 2 * edge, h = (this.barH = Math.max(34, all * p.clientHeight / p.scrollHeight)), look = `left:${p.offsetLeft + p.offsetWidth - 13}px;top:${p.offsetTop + edge}px;height:${all}px;--h:${h}px;--y:${(all - h) * Math.min(1, Math.max(0, p.scrollTop / more))}px`; if (look !== this.barLook) b.style.cssText = this.barLook = look;
  }
  closeSheet(silent) { if ($('sheet').hidden) return; $('sheet').hidden = true; this.since = performance.now(); this.calm = 300; const f = this.onClose; this.onClose = null; if (!silent) f?.(); if ($('sheet').hidden) { document.activeElement?.blur?.(); if (this.g.state === 'menu' && this.g.opened !== undefined && !this.g.locker) $('menu').hidden = false; } }       // never leave her without buttons
  on(sel, fn) { $('body').querySelectorAll(sel).forEach((e) => { e.onclick = () => { if (this.tooSoon()) return; this.g.audio.sfx('click'); fn(e); }; }); }
  slider(key, title, list, id = key) { const v = save[key]; return `<div class="row"><label for="s-${id}"><span>${title}</span><output id="o-${id}">${list ? word(v, list) : v}</output></label><input type="range" min="0" max="100" step="1" id="s-${id}" data-key="${key}" value="${v}" style="--v:${v}%"></div>`; }
  bindSliders(lists, live) { $('body').querySelectorAll('input[type=range]').forEach((e) => { e.oninput = () => { const k = e.dataset.key, v = +e.value; save[k] = v; e.style.setProperty('--v', v + '%'); $('o-' + k).textContent = lists[k] ? word(v, lists[k]) : v; live?.(k); }; e.onchange = () => { store(); this.g.audio.sfx('click'); };
    // A phone only moves the knob when the finger starts on it. Here a tap anywhere on the bar works too.
    e.onclick = (q) => { const r = e.getBoundingClientRect(), v = Math.round(Math.min(1, Math.max(0, (q.clientX - r.left - 19) / (r.width - 38))) * 100); if (q.detail && Math.abs(v - e.value) > 5) { e.value = v; e.oninput(); e.onchange(); } }; }); }

  how(o = {}) {
    const touch = isTouch, k = (a, b) => (touch ? a : b);
    this.open(`<h2>How To Play</h2><p>A Bubble Storm Has Trapped The Animals! Run, Kick The Bubbles And Build Your Team.</p><div class="steps">${[
      ['steer', 'Steer', k('Drag Your Thumb Left And Right.', 'Press <kbd>←</kbd> <kbd>→</kbd> Or Drag With The Mouse.')], ['jump', 'Jump', k('Swipe Up To Leap Over Low Things.', 'Press <kbd>↑</kbd> To Leap Over Low Things.')],
      ['kick', 'Kick', k('Tap A Bubble When The Ring Turns Gold. You Can Smash Anything With A Star!', 'Press <kbd>Space</kbd> When The Ring Turns Gold. You Can Smash Anything With A Star!')], ['wild', 'Stampede', k('Fill The Paw, Then Tap It. Your Herd Smashes Everything!', 'Fill The Paw, Then Press <kbd>Shift</kbd>. Your Herd Smashes Everything!')],
      ['goal', 'Shootout', k('Tap Where The Ball Should Go. Score 3 Goals To Win!', 'Aim With The Mouse Or Arrows, Then <kbd>Space</kbd>. Score 3 Goals To Win!')], ['cards', 'Animal Cards', 'Every New Animal Gives You A Card With A True Fact.'],
    ].map(([i, t, d]) => `<div>${STEP[i]}<h3>${t}</h3><p>${d}</p></div>`).join('')}</div><div class="btns"><button class="big" data-first id="ok">${o.start ? 'Let Us Play' : 'Got It'}</button></div>`, { wide: true, alone: o.alone, onClose: () => { save.seenHelp = true; store(); o.done?.(); } });
    this.on('#ok', () => this.closeSheet());
  }
  /**
   * How an iPhone or iPad gets an icon for the game. The way there is a different one in every version of Safari (Apple's guides for iOS 18, 26 and 27),
   * and the version tells which buttons to show. Safari clears what a page has stored after a week without a visit, an icon keeps it. But it
   * has a store of its own and starts from zero, so this opens by itself before her first run.
   */
  icon(o = {}) {
    const ua = navigator.userAgent, other = /CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo/.test(ua), v = other ? 0 : +(/Version\/(\d+)/.exec(ua) || [])[1] || 0, phone = /iPhone|iPod/.test(ua), sign = (k) => `<i class="sign">${ICON[k]}</i>`, share = sign('share');
    const way = !/Safari\//.test(ua) ? ['Open This Page In Safari.<small>This App Cannot Make An Icon.</small>', 'There You See How It Goes On.'] : [
      !v ? `Tap ${share} Share.<small>It Is Next To The Address Or In The Menu.</small>` : phone && v > 25 ? `Tap ${sign(v > 26 ? 'lines' : 'dots')} Next To The Address, Then ${share} Share.<small>If You Already See ${share}, Just Tap That.</small>` : `Tap ${share} Share${phone ? '' : ' Next To The Address'}.`,
      `Choose ${sign('add')} “Add To Home Screen”.<small>It Is Further Down${phone && v ? '' : ', Or Under “View More”'}.</small>`,
      !v ? 'Tap “Add”.<small>If There Is A Switch “Open As Web App”, Leave It On.</small>' : v > 25 ? 'Check That “Open As Web App” Is On, Then Tap “Add”.' : 'Tap “Add”.', 'From Now On, Play With The Icon.'];
    const some = Object.keys(save.animals).length + Object.keys(save.stars).length > 0;
    this.open(`<h2>On My Home Screen</h2><div class="app"><img alt="" src="icons/icon-180.png"><p>Stampede United Can Have Its Own Icon, Just Like An App. It Fills The Whole Screen And Keeps All Your Animals Safe.</p></div><p class="small">${some ? 'The Icon Starts From Zero. What You Have Now Stays Here In The Browser.' : 'The Icon Starts From Zero, So Do This First!'}</p><ol class="way">${way.map((t) => `<li><span>${t}</span></li>`).join('')}</ol><div class="btns"><button class="big" data-first id="ok">Got It</button></div>`, { alone: o.alone, onClose: () => { save.seenIcon = true; store(); } });
    this.on('#ok', () => this.closeSheet());
  }
  difficulty(o = {}) {
    this.open(`<h2>Difficulty</h2>${this.slider('speed', 'Run Speed', LEVELS.speed)}${this.slider('obstacles', 'Obstacles', LEVELS.obstacles)}${this.slider('keeper', 'Goalkeeper Skill', LEVELS.keeper)}<div class="btns"><button class="big" data-first id="ok">Done</button></div>`, { onClose: o.done });
    this.bindSliders(LEVELS); this.on('#ok', () => this.closeSheet());
  }
  settings(o = {}) {
    const q = this.g.quality; this.open(`<h2>Settings</h2><div class="row"><div class="lab"><span>Graphics</span></div><div class="seg" id="gfx">${[['auto', 'Auto'], ['low', 'Low'], ['med', 'Med'], ['high', 'High'], ['ultra', 'Ultra']].map(([k, t]) => `<button data-q="${k}" aria-pressed="${q.mode === k}">${t}</button>`).join('')}</div><p class="small" id="gfxnow"></p></div>${this.slider('music', 'Music')}${this.slider('sound', 'Sound')}<div class="row"><div class="lab"><span>Camera Shake</span></div><div class="seg" id="shake"><button data-s="1" aria-pressed="${save.shake}">On</button><button data-s="0" aria-pressed="${!save.shake}">Off</button></div></div><div class="btns">${o.pause ? '' : '<button class="link" id="reset">Start Over From Zero</button>'}</div>`, { onClose: o.done });
    const say = () => { const n = $('gfxnow'); if (n) n.textContent = q.mode === 'auto' ? `Auto Picks The Best Look For This Device. Right Now: ${q.tier.name}.` : `Always ${q.tier.name}.`; }; say(); this.g.onTier = say;
    this.bindSliders({}, () => this.g.audio.volumes()); this.on('#gfx button', (e) => { q.setMode(e.dataset.q); $('gfx').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e)); say(); }); this.on('#shake button', (e) => { save.shake = e.dataset.s === '1'; store(); $('shake').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e)); });
    this.on('#reset', () => this.startOver(o));
  }
  /** A question on its own panel, so that a quick double tap can never wipe her progress. */
  startOver(o) {
    this.open(`<h2>Start Over?</h2><p>This Clears Every Card, Star, Gem And Ball. It Cannot Be Undone.</p><div class="btns"><button class="big" data-first id="keep">Keep Everything</button><button class="big alt" id="wipe" disabled>Yes, Start Over</button></div>`, { onClose: () => this.settings(o) });
    const b = $('wipe'); setTimeout(() => { b.disabled = false; }, 1200); this.on('#keep', () => this.closeSheet()); this.on('#wipe', () => { resetSave(); location.reload(); });
  }

  // ------------------------------------------------------------------ animal cards
  async cards(o = {}) {
    const all = SPECIES_IDS.length + KEEPERS.length, got = SPECIES_IDS.filter((k) => save.animals[k]).length + KEEPERS.filter((k, w) => save.keepers[w]).length; this.open(`<h2>Animal Cards</h2><p>You Have ${got} Of ${all} Cards. ${got < all ? 'Free New Animals And Beat The Goalkeepers To Find The Rest!' : 'You Found Them All!'}</p><div class="cards">${THEMES.map((t, w) => `<h3>${t.name}</h3>${byWorld(w).map((k) => (save.animals[k] ? `<button class="card" data-k="${k}"><img alt="" data-img="${k}">${SPECIES[k].name}${save.golden[k] ? `<span class="gold">${ICON.star}</span>` : ''}</button>` : `<div class="card off"><div class="mystery">${ICON.pawDark}</div>Not Found Yet</div>`)).join('')}${save.keepers[w] ? `<button class="card keeper" data-g="${w}"><img alt="" src="pics/keeper-${w}.jpg">${KEEPERS[w].name}</button>` : `<div class="card off"><div class="mystery">${ICON.net}</div>The Goalkeeper</div>`}`).join('')}</div>`, { wide: true, onClose: o.done });
    this.on('.card[data-k]', (e) => this.fact(e.dataset.k, () => this.cards(o))); this.on('.card[data-g]', (e) => this.keeperFact(+e.dataset.g, () => this.cards(o))); this.fillImages();
  }
  keeperFact(w, back) { const k = KEEPERS[w]; this.g.audio.sfx('card'); this.open(`<div class="fact"><img alt="${k.title}" src="pics/keeper-${w}.jpg"><div><h2>${k.title}</h2><p class="big-fact">“${esc(k.join)}”</p><p class="small">Guarded The Goal In ${THEMES[w].name}. Now On Your Team!</p></div></div><div class="btns"><button class="big alt" data-first id="ok">Back</button></div>`, { wide: true, onClose: back }); this.on('#ok', () => this.closeSheet()); }
  async fillImages() { for (const i of $('body').querySelectorAll('img[data-img]')) { if (!i.isConnected) return; i.src = await this.g.portrait(i.dataset.img); } }
  async fact(k, back) { const s = SPECIES[k]; this.g.audio.sfx('card'); this.open(`<div class="fact"><img alt="${s.name}" data-img="${k}"><div><h2>${s.name}</h2><p class="big-fact">${esc(s.fact)}</p>${save.golden[k] ? `<p class="found">${ICON.star}You Found A Golden One!</p>` : ''}<p class="small">Home: ${THEMES[s.world].name}. Rescued ${save.animals[k] || 1} ${(save.animals[k] || 1) === 1 ? 'Time' : 'Times'}.</p></div></div><div class="btns"><button class="big alt" data-first id="ok">Back</button></div>`, { wide: true, onClose: back }); this.on('#ok', () => this.closeSheet()); this.fillImages(); }

  // ------------------------------------------------------------------ locker room
  locker() {
    const L = save.look, sw = (k, list) => `<div class="sw" data-set="${k}">${list.map((c, i) => `<button style="--c:${hex(c)}" data-i="${i}" aria-label="${k} ${i + 1}" aria-pressed="${L[k] === i}"></button>`).join('')}</div>`, pick = (i, html) => `<div class="row pick"><span class="what">${ICON[i]}</span>${html}</div>`;
    this.g.lockerView(true); this.open(`<h2>Locker Room</h2><div class="row shirt"><label for="shirtname">Shirt Name<input id="shirtname" type="text" maxlength="10" autocomplete="off" autocorrect="off" autocapitalize="words" enterkeyhint="done" spellcheck="false" placeholder="Your Name" value="${esc(L.name || '')}"></label><label for="shirtnum">Number<input id="shirtnum" type="text" inputmode="numeric" maxlength="2" autocomplete="off" value="${esc(L.number ?? 10)}"></label></div><div class="row"><div class="lab"><span>Ball</span><output id="purse">${save.gems} Gems</output></div><div id="ballmsg">${BALLS[L.ball].name}</div><div class="sw balls" data-set="ball">${BALLS.map((b, i) => `<button data-i="${i}" aria-label="${b.name}" aria-pressed="${L.ball === i}">${ballSvg(hex(b.hex), hex(b.pent), hex(b.pent))}${save.balls[i] ? '' : `<span class="price">${b.cost}</span>`}</button>`).join('')}</div></div>${pick('hair', `<div class="sw styles" data-set="style">${HAIR.map((s, i) => `<button data-i="${i}" aria-label="${STYLES[i]}" aria-pressed="${L.style === i}">${s}</button>`).join('')}</div>`)}${pick('drop', sw('hair', HAIRS))}${pick('face', sw('skin', SKINS))}${pick('shirt', sw('jersey', JERSEYS))}`, { side: true, onClose: () => { this.purse(); this.g.newLook('ball'); this.g.lockerView(false); } });
    const later = () => { clearTimeout(this.typing); this.typing = setTimeout(() => { store(); this.g.newLook('name'); }, 280); };
    $('shirtname').oninput = (e) => { const v = e.target.value.replace(/[^\p{L}\p{N} .'-]/gu, ''); if (v !== e.target.value) e.target.value = v; L.name = v; this.g.turnRound(); later(); };
    $('shirtnum').oninput = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 2); e.target.value = v; L.number = v === '' ? 10 : +v; this.g.turnRound(); later(); };
    this.on('.sw button', (e) => {
      const k = e.parentElement.dataset.set, i = +e.dataset.i; this.g.showBall = k === 'ball'; e.parentElement.querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', q === e));
      if (k !== 'ball') { L[k] = i; store(); this.g.newLook(k); return; }
      // Any ball can be tried on for free. Gems are only spent on the Buy button.
      const b = BALLS[i], msg = $('ballmsg'), short = b.cost - save.gems; this.g.newLook('ball', i); if (save.balls[i]) { L.ball = i; store(); msg.textContent = b.name; return; }
      if (short > 0) { msg.textContent = `${b.name}: ${short} More Gems To Go`; return; }
      msg.innerHTML = `<button id="buy">Buy ${b.name} For ${b.cost} Gems</button>`; $('buy').onclick = () => { if (save.balls[i] || save.gems < b.cost) { this.locker(); return; } /* bought or spent in another tab meanwhile */ save.gems -= b.cost; save.balls[i] = true; L.ball = i; store(); this.g.audio.sfx('unlock'); $('purse').textContent = `${save.gems} Gems`; e.querySelector('.price')?.remove(); msg.textContent = `${b.name} Is Yours!`; };
    });
  }

  // ------------------------------------------------------------------ before, during and after a run
  story(w, need, start, back, alone) {
    const t = THEMES[w], s = save.stars[w] || [0, 0, 0]; this.open(`<h2>${t.name}</h2><p>${t.story}</p><p>At The End, <b>${KEEPERS[w].title}</b> Guards The Goal.</p><div class="aims">${['Win The Shootout', `Free ${need} Animals`, 'Two Bumps Or Less'].map((a, i) => `<span>${s[i] ? ICON.star : ICON.starOff}${a}</span>`).join('')}</div><div class="btns"><button class="big alt" data-esc id="back">Back</button><button class="big" data-first id="go">Start</button></div>`, { close: false, alone }); this.on('#go', () => { this.closeSheet(true); start(); }); this.on('#back', () => { this.closeSheet(true); back(); });
  }
  paused(o) { const again = { ...o, own: true }; /* back from another panel: no surprise any more */ this.open(`<h2>Time Out!</h2><div class="btns list"><button class="big" data-first data-esc id="go">Keep Going</button><button class="big alt" id="how">How To Play</button><button class="big alt" id="set">Settings</button><button class="big alt" id="home">Main Screen</button></div>`, { close: false, alone: !o.own }); this.on('#go', () => { this.closeSheet(true); o.resume(); }); this.on('#how', () => this.how({ done: () => this.paused(again) })); this.on('#set', () => this.settings({ pause: 1, done: () => this.paused(again) })); this.on('#home', () => { this.closeSheet(true); o.home(); }); }
  /** The graphics card was reset, which happens on some phones after a long pause. Never leave her with a frozen picture. */
  broken() { this.open('<h2>Quick Drink Break!</h2><p>The Picture Needs A Fresh Start. Everything You Found Is Safe.</p><div class="btns"><button class="big" data-first id="go">Go On</button></div>', { close: false, alone: true }); this.on('#go', () => location.reload()); }
  keeperName(w) { return KEEPERS[w].title; }
  lost(o) { const who = esc(KEEPERS[o.world].name); this.open(`<div class="result"><h2>So Close!</h2><p>${o.tired ? `${who} Is Getting Tired. You Can Do It!` : `${who} Saved The Day This Time.`} ${isTouch ? `Watch Where ${who} Stands, Then Tap The Free Corner!` : `Watch Which Way ${who} Leans, Then Aim For The Other Side!`}</p><div class="btns"><button class="big alt" id="home">Main Screen</button><button class="big" data-first id="go">Try Again</button></div></div>`, { close: false, alone: true }); this.on('#go', () => { this.closeSheet(true); o.again(); }); this.on('#home', () => { this.closeSheet(true); o.home(); }); }
  results(r, o) {
    const row = (ok, t) => `<span>${ok ? ICON.star : ICON.starOff}${t}</span>`, who = (save.look.name || '').trim(); this.open(`<div class="result"><h2>${who ? `Great Job, ${esc(who)}!` : `${THEMES[r.world].name} Complete!`}</h2><div class="stars">${r.stars.map((v) => (v ? ICON.star : ICON.starOff)).join('')}</div><div class="goals3">${row(r.stars[0], 'Win The Shootout')}${row(r.stars[1], `Free ${r.goal} Animals`)}${row(r.stars[2], 'Two Bumps Or Less')}</div>${r.joined ? `<div class="joined">${KEEPERS[r.world].title} Joined Your Team!</div>` : ''}<div class="tally"><div>${ICON.pawDark}${r.animals}</div><div>${ICON.net}${r.goals}</div><div>${ICON.gem}+${r.gems}</div></div>${Object.values(save.balls).filter(Boolean).length < 2 ? '<p class="small" style="margin:-6px 0 12px !important">Gems Buy New Balls In The Locker Room</p>' : ''}${r.news.length ? `<h3 style="margin-bottom:9px;color:#3a1680">New Animal Cards! Tap To Read</h3><div class="newc">${r.news.map((k) => `<button class="card" data-k="${k}"><img alt="" data-img="${k}">${SPECIES[k].name}</button>`).join('')}</div>` : ''}<div class="btns"><button class="big alt" data-esc id="home">Main Screen</button><button class="big alt"${r.world < 5 ? '' : ' data-first'} id="again">Play Again</button>${r.world < 5 ? '<button class="big" data-first id="next">Next World</button>' : ''}</div></div>`, { close: false, wide: true, alone: !o.seen });
    $('body').querySelectorAll('.stars svg').forEach((s, i) => { if (!r.stars[i]) return; s.classList.add('pop'); s.style.animationDelay = 0.35 + i * 0.4 + 's'; setTimeout(() => this.g.audio.sfx('star', { n: i }), 450 + i * 400); });
    this.on('#home', () => { this.closeSheet(true); o.home(); }); this.on('#again', () => { this.closeSheet(true); o.again(); }); this.on('#next', () => { this.closeSheet(true); o.next(); }); this.on('.card[data-k]', (e) => this.fact(e.dataset.k, () => this.results(r, { ...o, seen: true }))); this.fillImages();
  }
  champions(o) { this.open(`<div class="result"><h2>You Are The Champions!</h2><p>All Six Goalkeepers Have Joined Stampede United. The Whole Galaxy Is Cheering For You, Captain${(save.look.name || '').trim() ? ' ' + esc(save.look.name.trim()) : ''}!</p><div class="stars">${ICON.cup}${ICON.cup}${ICON.cup}</div><div class="btns"><button class="big" data-first id="go">Hooray!</button></div></div>`, { close: false, alone: true }); this.g.audio.sfx('win'); this.on('#go', () => { this.closeSheet(true); o(); }); }

  // ------------------------------------------------------------------ on-screen display
  showHud(mode) { $('hud').hidden = !mode; $('wild').hidden = !mode; $('hearts').hidden = $('animals').hidden = $('track').hidden = mode === 'shoot'; $('gems').hidden = mode === 'shoot'; $('shots').hidden = mode !== 'shoot'; $('toasts').classList.toggle('low', mode === 'shoot'); this.h = {}; $('wild').classList.remove('ready', 'on'); if (!mode) { this.hint(null); this.speech(null); } }
  set(k, v, fn) { if (this.h[k] !== v) { const was = this.h[k]; this.h[k] = v; fn(v, was); } }
  bump(e) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  hud(d) {
    this.set('hearts', d.hearts, (v) => [...$('hearts').children].forEach((s, i) => s.classList.toggle('off', i >= v))); const full = d.animals >= d.need; this.set('animals', full ? String(d.animals) : `${d.animals} / ${d.need}`, (v, w) => { $('animals').children[1].textContent = v; if (w) this.bump($('animals')); }); this.set('full', full, (v) => { $('animals').lastChild.innerHTML = v ? ICON.star : ICON.starOff; }); this.set('gems', d.gems, (v) => { $('gems').lastChild.textContent = v; });
    this.set('prog', Math.round(d.progress * 400) / 4, (v) => { $('fill').style.width = `calc(${v}% - 5px)`; $('runner').style.left = v + '%'; }); this.set('meter', Math.round(d.meter * 100) / 100, (v) => $('wild').style.setProperty('--m', v)); this.set('ready', d.ready, (v) => $('wild').classList.toggle('ready', v)); this.set('on', d.wild, (v) => $('wild').classList.toggle('on', v));
  }
  shootHud(d) {
    if (!d) { $('shots').hidden = true; $('wild').hidden = true; return; } this.sh = { ...(this.sh || {}), ...d }; const s = this.sh; $('wild').hidden = !(s.super || s.armed); $('wild').classList.toggle('ready', !!s.super && !s.armed); $('wild').classList.toggle('on', !!s.armed); $('wild').style.setProperty('--m', 1); $('shots').hidden = false;
    $('shots').innerHTML = `<div class="dots">${Array.from({ length: s.shots }, (_, i) => (s.log[i] === undefined ? ICON.shotLeft : s.log[i] ? ICON.shotIn : ICON.shotOut)).join('')}</div><b>${s.scored} Of ${s.need} Goals</b>`;
  }
  toast(t, kind = 'plain', extra = '') { const e = document.createElement('div'); e.className = 'toast ' + kind; e.textContent = t; if (extra) { const m = document.createElement('em'); m.textContent = extra; e.append(m); } const b = $('toasts'); while (b.children.length > 1) b.firstChild.remove(); b.append(e); const sec = Math.max(2.1, readTime(`${t} ${extra}`)); e.style.animationDuration = sec + 's'; setTimeout(() => e.remove(), sec * 1000); }
  banner(t) { if (t === 'Stampede!') for (const e of [...$('toasts').children]) if (/^Stampede Ready/.test(e.textContent)) e.remove(); const b = $('banner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  hint(k) {
    if (k === this.hintNow) return; this.hintNow = k; const h = $('hint'); h.hidden = !k; if (!k) return; const touch = this.g.input.usedTouch || (isTouch && !this.g.input.usedKeys);
    const T = { steer: touch ? [ICON.drag, 'Drag To Steer'] : ['', '<kbd>←</kbd> <kbd>→</kbd> To Steer'], jump: touch ? [ICON.swipe, 'Swipe Up To Jump'] : ['', '<kbd>↑</kbd> To Jump'], kick: touch ? [ICON.tap, 'Tap When The Ring Turns Gold!'] : ['', 'Press <kbd>Space</kbd> When The Ring Turns Gold!'], stampede: touch ? [ICON.tap, 'Tap The Paw!'] : ['', '<kbd>Shift</kbd> For Stampede!'], aim: touch ? [ICON.tap, 'Tap Where The Ball Should Go!'] : ['', 'Aim, Then <kbd>Space</kbd> Or Click'], nap: [ICON.ball, 'Not Looking. Shoot Now!'],
      paw: touch ? [ICON.tap, 'Tap The Paw: Stampede Shot!'] : ['', '<kbd>Shift</kbd> For A Stampede Shot!'], power: [ICON.ball, 'Gold Ring = Power Kick!'] }[k]; h.innerHTML = T[0] + `<span>${T[1]}</span>`; h.classList.toggle('top', ['aim', 'nap', 'paw', 'power'].includes(k)); h.classList.toggle('tap', !!TAPS[k]);
  }
  speech(a, b) { const s = $('speech'); s.hidden = !a; if (a) { s.innerHTML = `<h3>${esc(a)}</h3>${esc(b)}`; } }
}
return { LEVELS, UI };
})();

// ---------------------------------------------------------------- main.js
PARTS_['main.js'] = (() => {
// Starts the game and moves between the main screen, the run, the shootout and the results.
const { THREE, clamp, damp, lerp, makeRng, save, store, sync, news, isApple, isAppleTouch, wantsIcon } = PARTS_['core/util.js'];
const { Pipeline } = PARTS_['core/render.js'];
const { Quality } = PARTS_['core/quality.js'];
const { U, makeNoiseTexture, makeCausticTexture } = PARTS_['core/materials.js'];
const { GameAudio } = PARTS_['core/audio.js'];
const { Input } = PARTS_['game/input.js'];
const { Stage } = PARTS_['game/stage.js'];
const { Run } = PARTS_['game/run.js'];
const { Shootout } = PARTS_['game/shootout.js'];
const { tuning, plan, starGoal } = PARTS_['game/layout.js'];
const { World } = PARTS_['world/world.js'];
const { THEMES } = PARTS_['world/themes.js'];
const { Captain } = PARTS_['actors/captain.js'];
const { SPECIES, byWorld } = PARTS_['actors/species.js'];
const { Critters, uCheer } = PARTS_['actors/critters.js'];
const { Keeper, prepareKeeper, forgetKeepers } = PARTS_['actors/keepers.js'];
const { UI } = PARTS_['ui/ui.js'];

window.gameHere = true;          // see index.html
const WORLD_LENGTH = 1560;
const A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3();

class Game {
  constructor() {
    this.canvas = document.getElementById('view'); this.fadeEl = document.getElementById('fade'); this.input = new Input(this.canvas); this.audio = new GameAudio(); this.state = 'boot'; this.time = 0; this.learn = {}; this.fadeA = 0; this.pics = new Map(); this.seed = 1 + Math.floor(Math.random() * 1e5);
    this.told = 0; this.learn = { steer: 0, jump: 0, kick: 0, stampede: 0, ...(save.learn || {}) };
  }
  async boot() {
    this.ui = new UI(this);
    try { this.pipe = new Pipeline(this.canvas); if (!this.pipe.renderer.capabilities.isWebGL2) throw new Error('WebGL 2 needed'); } catch { this.ui.gateFail(isAppleTouch ? 'The 3D Pictures Do Not Start. Please Close Safari Completely And Open It Again.' : 'This Device Cannot Show 3D Pictures. Please Try Another Browser.'); return; }
    this.quality = new Quality(this.pipe.gl); this.quality.timer = this.pipe.timer; this.pipe.setTier(this.quality.tier, 1); this.quality.onChange((t, sizeOnly) => { this.pipe.setTier(t, this.quality.scale); if (!sizeOnly) this.stage?.setTier(t); this.redraw = true; this.onTier?.(); });
    U.tNoise.value = makeNoiseTexture(); U.tCaustic.value = makeCausticTexture(this.pipe.renderer); this.cam = new THREE.PerspectiveCamera(55, 1, 0.15, 700);
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.keep(); this.quality.lost(); this.held = true; this.ui.broken(); }); this.canvas.addEventListener('webglcontextrestored', () => location.reload());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.keep(); this.quality.leave(); this.pause(); } else { this.quality.back(); this.fresh(); } }); addEventListener('pagehide', () => { this.keep(); this.quality.leave(); });
    addEventListener('gesturestart', (e) => e.preventDefault()); addEventListener('storage', () => this.fresh());
    addEventListener('blur', () => this.pause());          // another window is in front, or she has clicked beside the game: wait for her
    // The letters come from another server (see index.html). Wait a moment for them, but never longer than that: the game starts without them too.
    const ask = () => new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@700;800;900&display=swap'; l.onload = l.onerror = ok; document.head.append(l); });          // only if the script in index.html was not allowed to run
    const letters = (window.letters || ask()).then(() => Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('800 16px "Nunito"')])).catch(() => { /* system fonts will do */ }); this.ui.progress(0.05); await Promise.race([letters, new Promise((r) => setTimeout(r, 2500))]);
    try { this.captain = new Captain(); this.captain.build(save.look); this.ui.progress(0.12); await this.loadWorld(save.world, (k) => this.ui.progress(0.12 + k * 0.88)); }
    catch (e) { console.error(e); this.ui.gateFail('Something Went Wrong. Please Close The Game And Open It Again.'); return; }
    this.last = performance.now(); this.enterMenu(true); this.frame(this.last); requestAnimationFrame((t) => this.loop(t));
    this.ui.gateReady(() => { this.audio.unlock(); this.audio.scene('menu'); this.ui.menu(true); this.opened = this.time; if (this.quality.sorry) this.ui.toast(`${this.quality.sorry} Was Too Much For This Device. Auto Picks The Look Now.`, 'plain'); if (wantsIcon && !save.seenIcon) this.ui.icon({ alone: true }); /* before her first run, because an icon starts from zero */ });
    letters.then(() => this.captain.print(save.look));          // late letters still get onto the shirt
  }
  /** She may have played on in another tab meanwhile: take that in, and show it if she is on the main screen. */
  fresh() {
    sync(); if (!this.stage || this.told === news.n || this.state !== 'menu' || this.loadingIndex != null || !document.getElementById('sheet').hidden) return; this.told = news.n; this.audio.volumes();
    if (this.captain.worn !== JSON.stringify(save.look)) this.newLook('all'); this.newLook('ball'); this.welcomeKeeper(); this.ui.paintWorlds();
  }
  loop(t) { requestAnimationFrame((n) => this.loop(n)); this.frame(t); }

  // ------------------------------------------------------------------ worlds
  /** Build a world in the background. Gives up as soon as a different one is asked for. If it cannot be made, the old one stays. */
  async loadWorld(i, progress) {
    try { return await this.makeWorld(i, progress); } catch (e) { if (!this.world) throw e; console.warn('World could not be made:', e); if (this.loadingIndex === i) this.loadingIndex = null; return false; }
  }
  async makeWorld(i, progress) {
    const token = this.token = (this.token || 0) + 1, current = () => token === this.token, w = new World(this.pipe, i, { length: WORLD_LENGTH, seed: 3 }); this.loadingIndex = i;
    let ok = (await w.build((k) => { if (current()) progress?.(k); }, current)) && current(), guest = null;
    if (ok) { await prepareKeeper(i, () => new Promise((r) => setTimeout(r, 0)), current); ok = current(); if (ok && save.keepers[i]) guest = new Keeper(i); }
    if (!ok) { w.dispose(); return false; }
    this.loadingIndex = null;
    this.clearPlay(); this.guest?.dispose(); this.guest = guest; this.stage?.dispose(); this.stage = new Stage(this.pipe, w, this.captain, save.look.ball); if (guest) { this.guestBox = new THREE.Group(); this.guestBox.add(guest.root); w.scene.add(this.guestBox); } this.world = w; w.applyLook(); this.stage.setTier(this.quality.tier); forgetKeepers(i);
    // Prepare the shaders for the picture they will really be drawn into, or all of them would be made twice.
    const r = this.pipe.renderer; r.setRenderTarget(this.pipe.rtScene); r.compile(w.scene, this.cam);
    // Safari finishes a shader only when something is really drawn with it. So the stadium and the glow of a stampede are drawn once now, unseen, and not in the middle of a run.
    { const c = new THREE.PerspectiveCamera(60, 1, 0.5, 400), glow = this.stage.aura.mesh, was = w.arena.visible; w.track.place(c.position, WORLD_LENGTH - 12, 0, 7); w.track.place(A, WORLD_LENGTH + 50, 0, 3); c.lookAt(A); c.updateMatrixWorld(); w.arena.visible = glow.visible = true; r.render(w.scene, c); w.arena.visible = was; glow.visible = false; }
    r.setRenderTarget(null); this.quality.hold(2); return true;
  }
  async pickWorld(i) {
    if (this.state !== 'menu' || i === (this.loadingIndex ?? this.world.index)) return; save.world = i; store(); this.ui.paintWorlds();
    if (i === this.world.index) { this.token++; this.loadingIndex = null; this.ui.busy(false); this.quality.hold(1); return; }         // she changed her mind: stop loading the other one
    this.ui.busy(true); this.loading = this.loadWorld(i);
    if (!(await this.loading)) { if (this.loadingIndex == null) { save.world = this.world.index; store(); this.ui.paintWorlds(); this.ui.busy(false); } return; }          // called off, or it could not be made
    this.ui.busy(false); this.fade(1); this.enterMenu(true);
  }
  clearPlay() { this.run?.dispose?.(); this.run = null; this.shoot?.dispose(); this.shoot = null; }

  // ------------------------------------------------------------------ main screen
  enterMenu(fresh) {
    this.state = 'menu'; this.clearPlay(); uCheer.value = 0; const w = this.world.index, own = byWorld(w), r = makeRng(w + 5), team = [...own, ...r.shuffle(own)].slice(0, 9); this.menu = { s: 40, t: 0, herd: team.map((id, i) => ({ id, ds: -1.7 - Math.floor(i / 3) * 1.65 - (i % 3 === 1 ? 0.55 : 0) - r() * 0.3, x: ((i % 3) - 1) * 1.55 + (Math.floor(i / 3) % 2 ? 0.5 : -0.25), st: r() * 6, w: r() * 6 })), zoom: 0 };
    this.welcomeKeeper(); this.world.startGate.visible = false; this.captain.setPose('run'); this.captain.root.visible = true; this.stage.calm(); this.audio.scene('menu'); this.audio.crowd(0); const fx = this.pipe.fx; fx.uRush.value = 0; fx.uChroma.value = 0.1; fx.uFlash.value = 0; if (this.opened !== undefined) this.ui.menu(true); this.ui.showHud(null); if (fresh) this.camPos = null; this.input.menu = true; if (this.told !== news.n) this.fresh();
  }
  updateMenu(dt) {
    const m = this.menu, tr = this.world.track, st = this.stage, cap = this.captain, v = 7.4; m.t += dt; m.s += v * dt; if (m.s > WORLD_LENGTH - 230) { m.s = 40; this.camPos = null; this.fade(1); st.ball.ribbon.alive = false; } m.zoom = damp(m.zoom, this.locker ? 1 : 0, 3.4, dt); m.low = damp(m.low || 0, this.locker && this.showBall ? 1 : 0, 4, dt); st.begin();
    const x = Math.sin(m.t * 0.5) * 0.7; tr.place(cap.root.position, m.s, x, 0); this.back = damp(this.back || 0, this.locker && this.time < (this.backUntil || 0) ? 1 : 0, 6, dt); cap.root.rotation.set(0, tr.yaw(m.s) + this.back * Math.PI * 0.96, 0); cap.update(dt, { speed: 0.72, air: false, turn: Math.cos(m.t * 0.5) * 0.15, look: Math.sin(m.t * 0.7) * 0.18 }); st.blobs.put(cap.root.position, 0.42); U.uHero.value.copy(cap.root.position);
    const bs = m.s + 0.95 + Math.abs(Math.sin(cap.phase)) * 0.3; tr.place(st.ball.pos, bs, x + 0.12 + Math.sin(cap.phase) * 0.1, 0.27); st.ball.roll(); st.ball.power = 0.8; tr.place(A, bs, x + 0.12, 0); st.blobs.put(A, 0.3);
    for (const h of m.herd) { h.st += dt * 9.8 / Math.sqrt(SPECIES[h.id].size); const s = m.s + h.ds - m.zoom * 3.2 + Math.sin(m.t * 0.6 + h.w) * 0.25, g = SPECIES[h.id].gait, up = g === 'fly' ? 0.75 : ['paddle', 'dolphin', 'fish', 'hover', 'jelly'].includes(g) ? 0.35 : 0; tr.place(A, s, h.x + x * 0.4, up); st.critters.put(h.id, A.x, A.y, A.z, tr.yaw(s), 1.05, h.st, 0.72, { glow: 0.03 }); A.y -= up; st.blobs.put(A, 0.45 * SPECIES[h.id].size); }
    const lift = this.aspect < 0.95 ? clamp((760 - this.canvas.clientHeight) * 0.0077, 0, 1.45) : 0;          // on a short upright screen everybody stands higher, clear of the buttons
    if (this.guest) { const k = this.guest, b = this.guestBox; b.visible = m.zoom < 0.25 && lift < 0.5; tr.place(b.position, m.s - 14 + Math.sin(m.t * 0.4) * 0.6, (this.aspect < 0.95 ? -0.6 : -2.4) + Math.sin(m.t * 0.33) * 0.4, 0); b.rotation.y = tr.yaw(m.s - 14) + 0.1; const wave = m.t % 9 > 6.4; if (wave !== this.guestWave) { this.guestWave = wave; k.set(wave ? 'wave' : 'happy'); } k.x = 0; k.root.position.z = 0; k.update(dt, st.ball.pos); st.blobs.put(b.position, 2.3); }
    const tall = this.aspect < 0.95, z = m.zoom, a = Math.sin(m.t * 0.16) * 0.34; let fwd = lerp(tall ? 6.6 : 5.2, tall ? 5.0 : 3.7, z), side = lerp((tall ? 0.6 : 1.7) + a * 1.9, (tall ? 0.5 : 1.0) + x, z), h = lerp((tall ? 1.8 : 1.3) + a * 0.3, 1.35, z); tr.place(A, m.s + fwd, side, h); tr.place(B, m.s - lerp(1.6, 0, z), lerp(tall ? 0 : 0.5, (tall ? 0 : -0.56) + x, z), lerp(tall ? 0.85 - lift : 1.15, lerp(tall ? 0.12 : 0.92, tall ? -0.64 : 0.62, m.low), z));
    if (!this.camPos) this.camPos = A.clone(); this.camPos.lerp(A, 1 - Math.exp(-9 * dt)); this.cam.position.copy(this.camPos); this.cam.lookAt(B); this.cam.fov = lerp(tall ? 54 : 42, lerp(tall ? 48 : 34, tall ? 58 : 41, m.low), z); st.ball.update(dt, this.cam.position); this.focus = tr.place(F, m.s - 3, 0, 0);
    this.pipe.setGlows([{ pos: st.ball.pos, color: st.ball.color, power: 0.05 }]); U.uAura.value.w = 0; st.target.update(dt, null); st.end(dt, this.cam); const fx = this.pipe.fx; fx.uDof.value = damp(fx.uDof.value, this.quality.index >= 2 ? 0.8 : 0, 2, dt); fx.uFocus.value = this.cam.position.distanceTo(cap.root.position); if (Math.random() < dt * 9) { tr.place(A, m.s - 1.5 - Math.random() * 4, (Math.random() - 0.5) * 4, 0.1); st.particles.burst(A, { n: 1, fixed: 1, col: [this.world.theme.ground.pA, 0xffffff], shape: 'puff', solid: true, speed: [0.3, 1], up: 0.7, life: [0.4, 0.9], size: [0.15, 0.6] }); }
  }
  /** A goalkeeper who has just joined shows up on this world's main screen. */
  welcomeKeeper() { if (this.guest || !save.keepers[this.world.index]) return; this.guest = new Keeper(this.world.index); this.guestBox = new THREE.Group(); this.guestBox.add(this.guest.root); this.world.scene.add(this.guestBox); }
  /** While she types a name, the captain turns so that the back of the shirt shows. */
  turnRound() { this.backUntil = this.time + 3.5; }
  lockerView(on) { this.locker = on; if (!on) this.showBall = false;             // showBall: the camera dips so that a ball she tries on is in view
    document.getElementById('menu').hidden = on; }
  /** Show a changed look at once. A ball can also be tried on before it is bought. */
  newLook(k, ball = save.look.ball) { this.quality.hold(0.5); if (k === 'ball') { if (this.stage.ball.index === ball) return; this.stage.ball.dispose(); this.stage.scene.remove(this.stage.ball.group, this.stage.ball.ribbon.mesh); this.stage.ball = new (this.stage.ball.constructor)(this.stage.scene, ball); } else if (k === 'name') this.captain.print(save.look); else { const h = this.captain.helmet.visible; this.captain.build(save.look); this.captain.helmet.visible = h; } }

  // ------------------------------------------------------------------ playing
  async play(late = this.loadingIndex != null) {          // late: she has waited for the world, so the next panel comes by itself
    if (this.state !== 'menu' || this.starting) return; this.starting = true; while (this.loadingIndex != null) await this.loading; this.starting = false;
    if (this.state !== 'menu' || !document.getElementById('sheet').hidden) return;          // she has opened a panel meanwhile, so leave her to it
    this.ui.menu(false); const story = () => this.ui.story(save.world, this.nextRun().need, () => this.startRun(), () => this.ui.menu(true), late);
    if (save.seenHelp) story(); else this.ui.how({ start: true, alone: late, done: () => { late = false; story(); } });             // the very first time, explain the game before the story
  }
  /** Settings of the coming run, worked out early so that the story card can name the real star goals. */
  nextRun() {
    const tune = tuning(save), start = WORLD_LENGTH - clamp(tune.speed * 80, 700, WORLD_LENGTH - 40), seed = this.seed + 1;
    return { tune, start, seed, need: starGoal(plan({ world: this.world.index, seed, start, length: WORLD_LENGTH, tune, gravity: this.world.theme.gravity }).bubbles.length) };
  }
  startRun() {
    const next = this.nextRun(), th = this.world.theme; this.input.menu = false; this.input.clear(); this.clearPlay(); this.seed = next.seed; if (this.guestBox) this.guestBox.visible = false; this.world.startGate.visible = true; this.tune = next.tune; this.run = new Run(this, this.stage, this.tune, this.seed, next.start); this.stage.particles.clear(); this.stage.ball.ribbon.alive = false; this.stage.ball.size = 1; this.state = 'run'; this.captain.setPose('run'); this.ui.menu(false); document.getElementById('menu').hidden = true; this.ui.showHud('run'); this.audio.energy(0.25); this.audio.scene('run', { ...th.music, world: this.world.index }); this.fade(1); this.quality.hold(1.5); this.run.start();
  }
  runDone(run) { if (run.hits <= 2) this.earn(2); this.audio.wild(false); this.fade(1); this.state = 'shoot'; this.shoot = new Shootout(this, this.stage, this.tune, run); run.hide(); this.ui.showHud('shoot'); this.ui.shootHud({}); this.audio.scene('shoot', { ...this.world.theme.music, world: this.world.index }); this.quality.hold(1); }
  /** Gems are hers to keep however the game ends, even if the page is closed. Can be called at any time: only what is new gets added. */
  bank() { const r = this.run; if (!r) return 0; const all = r.gems + (r.extraGems || 0), n = all - (r.banked || 0); r.banked = all; if (n) { save.gems += n; store(); } return all; }
  /** The page may be closed for good at any moment after this. */
  keep() { this.bank(); store(); }
  /** A star is saved the moment it is earned. */
  earn(i) { const s = (save.stars[this.world.index] ||= [0, 0, 0]); if (!s[i]) { s[i] = 1; store(); } }
  /** Back to the main screen before the results were shown. */
  quit() { const n = this.bank(), won = this.shoot?.result; this.enterMenu(true); this.fade(1); if (won?.joined) this.ui.toast(`${this.ui.keeperName(won.world)} Joined Your Team!`, 'gold'); else if (n) this.ui.toast(`You Keep Your ${n} Gems!`, 'gold'); }
  /** The deciding goal. Everything it brings is saved at once, so that leaving during the celebration loses nothing. */
  won(s) {
    const w = this.world.index, r = this.run, joined = !save.keepers[w]; r.extraGems = (r.extraGems || 0) + 10 * s.scored; this.earn(0); save.keepers[w] = true; const gems = this.bank(); store();
    s.result = { world: w, stars: [1, r.herd.length >= r.need ? 1 : 0, r.hits <= 2 ? 1 : 0], goal: r.need, animals: r.herd.length, goals: s.scored, gems, joined, news: r.news };
  }
  shootDone(won, s) {
    this.ui.speech(null); this.ui.hint(null);
    if (!won) { this.ui.lost({ world: this.world.index, tired: s.lost > 0, again: () => s.retry(), home: () => this.quit() }); return; }
    const R = s.result, go = { home: () => this.enterMenu(true), again: () => this.enterMenu(true) || this.play(), next: async () => { this.enterMenu(true); await this.pickWorld(R.world + 1); this.play(true); } };
    const show = () => this.ui.results(R, go); if (R.joined && Object.keys(save.keepers).length === 6) this.ui.champions(show); else show();
  }
  /** own: she asked for it. Otherwise it comes by itself, perhaps under a finger. */
  pause(own) { if ((this.state !== 'run' && this.state !== 'shoot') || this.held) return; if (this.shoot && this.shoot.done) return; this.held = true; this.audio.sfx('click'); this.audio.wild(false); this.ui.paused({ own, resume: () => { this.held = false; this.input.clear(); if (this.run?.wild > 0) this.audio.wild(true); if (this.state === 'run') this.run?.settle(); this.quality.hold(0.5); }, home: () => { this.held = false; this.quit(); } }); }
  taught(k, amt = 1) { if (this.learn[k] >= 1) return; this.learn[k] = Math.min(1, (this.learn[k] || 0) + amt); if (this.learn[k] >= 1) { for (const q in this.learn) save.learn[q] = Math.max(save.learn[q] || 0, this.learn[q]); store(); } }
  buzz(ms) { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch { /* not supported */ } }
  /** 1 jumps to a full cover that then clears by itself. hold keeps the given amount for this frame only. */
  fade(a) { this.fadeA = Math.max(this.fadeA, a); }

  // ------------------------------------------------------------------ each frame
  frame(now) {
    const ms = now - this.last; this.last = now; this.ui.scrollBar(); const dt = clamp(ms / 1000, 0.0005, 0.05); if (this.pipe.resize()) { this.quality.hold(0.4); this.redraw = true; } const was = this.aspect; this.aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight); if (this.state === 'run' && (was > 1) !== (this.aspect > 1)) this.run?.settle(); this.quality.calm = this.state === 'menu'; this.quality.rest = this.state === 'shoot'; if (!document.hidden && !this.held && this.loadingIndex == null) this.quality.runs(ms); if (!document.hidden && !this.held && this.loadingIndex == null && (this.opened !== undefined || !(this.quality.hand || isApple))) this.quality.sample(ms); /* Safari draws an embedded page at half speed until the first tap */          // building a world makes the picture stutter; that says nothing about the device
    if (!this.held) { this.time += dt; U.uTime.value = this.time; if (this.input.take('pause') && this.state !== 'menu') this.pause(true); }
    else if (this.redraw && this.stage && this.focus) this.draw(0.0005);            // paused: put the picture back after the phone was turned
    this.redraw = false;
    if (!this.held && this.stage) { if (this.state === 'menu') this.updateMenu(dt); else if (this.state === 'run') { this.run.update(dt); this.focus = this.run.focus; } else if (this.state === 'shoot') { this.shoot.update(dt); this.focus = this.shoot.focus; } this.draw(dt); }
    this.fadeA = this.fadeA > 0.004 ? damp(this.fadeA, 0, 3.6, dt) : 0; const f = this.fadeA.toFixed(3); if (f !== this.fadeS) { this.fadeS = f; this.fadeEl.style.opacity = f; }
  }
  draw(dt) {
    const c = this.cam; c.aspect = this.aspect; c.updateProjectionMatrix(); c.updateMatrixWorld(); const hs = this.state === 'menu' ? this.menu.s : this.state === 'shoot' ? WORLD_LENGTH + 34 : this.run.s; this.world.update(dt, this.time, c, this.focus, hs, this.state === 'shoot' ? 42 : this.state === 'menu' ? 16 : 34); c.getWorldDirection(B); this.world.ambient.update(c.position, B, this.pipe.h); this.pipe.render(this.world.scene, c, this.world.sun, this.time);
  }

  // ------------------------------------------------------------------ pictures for the animal cards
  async portrait(id) {
    if (this.pics.has(id)) return this.pics.get(id); await new Promise((r) => setTimeout(r, 0)); this.quality.hold(0.5); const n = 300, r = this.pipe.renderer; if (!this.studio) { const s = new THREE.Scene(); s.background = new THREE.Color(0xb48cf0); const d = new THREE.DirectionalLight(0xfff0dc, 2.5); d.position.set(3, 5, 6); s.add(d, new THREE.HemisphereLight(0xe2d6ff, 0x9a68d0, 1.5)); this.studio = { s, c: new THREE.PerspectiveCamera(26, 1, 0.1, 50), rt: new THREE.WebGLRenderTarget(n, n, { samples: 4, colorSpace: THREE.SRGBColorSpace }), crit: new Critters(s, 1) }; }
    const S = this.studio, k = SPECIES[id], keep = [U.uFogA.value.clone(), U.uBall.value.w, U.uCaustic.value, U.uSunDir.value.clone(), U.uRim.value.clone(), U.uTime.value]; U.uTime.value = 1; /* not in the middle of a blink */ U.uFogA.value.set(0, 0, 0, 0); U.uBall.value.w = 0; U.uCaustic.value = 0; U.uSunDir.value.set(0.37, 0.6, 0.7); U.uRim.value.set(0xd9b8ff); S.crit.begin(); const z = 1 / k.size; const still = ['hop', 'jelly', 'hover', 'bounce'].includes(k.gait); S.crit.put(id, 0, 0, 0, 0.55, z, 1.2, still ? 0.02 : 0.22, {}); /* no jumping out of the picture */ S.crit.end(); S.s.background.set(THEMES[k.world].icon).lerp(new THREE.Color(0xffffff), 0.12); const bs = S.crit.meshes.get(id).geometry.boundingSphere, far = bs.radius * (k.gait === 'fly' || k.gait === 'paddle' ? 4.45 : k.gait === 'jelly' ? 5.3 : 4.75), cy = bs.center.y, cx = bs.center.z * Math.sin(0.55); S.c.position.set(cx, cy + far * 0.13, far); S.c.lookAt(cx, cy, 0); S.c.updateMatrixWorld(); const old = r.getRenderTarget(); r.setRenderTarget(S.rt); r.clear(); r.render(S.s, S.c); const px = new Uint8Array(n * n * 4); r.readRenderTargetPixels(S.rt, 0, 0, n, n, px); r.setRenderTarget(old);
    U.uFogA.value.copy(keep[0]); U.uBall.value.w = keep[1]; U.uCaustic.value = keep[2]; U.uSunDir.value.copy(keep[3]); U.uRim.value.copy(keep[4]); U.uTime.value = keep[5]; const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (y * n + x) * 4, b = ((n - 1 - y) * n + x) * 4; for (let q = 0; q < 3; q++) { const v = px[b + q] / 255; im.data[a + q] = 255 * clamp(v * v * (3 - 2 * v) * 0.25 + v * 0.75); } im.data[a + 3] = 255; } g.putImageData(im, 0, 0); const url = c.toDataURL('image/jpeg', 0.9); this.pics.set(id, url); return url;
  }
}

const game = new Game();
if (new URLSearchParams(location.search).has('dev')) window.game = game;
game.boot().catch((e) => { console.error(e); window.sorry?.('Something Went Wrong. Please Try Again.'); });
return {  };
})();

if (new URLSearchParams(location.search).has('dev')) window.parts = PARTS_;          // for the checks
