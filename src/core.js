/* PCR in 3D: zoom engine, steps and interface.
   Two numbers drive everything:  p = progress inside the current step,  z = zoom level from 0 (bench) to 4 (bases). */
(function () {
const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const store = { get(k) { try { return localStorage.getItem('pcr3d-' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('pcr3d-' + k, v); } catch (e) {} } };

let lang = store.get('lang') === 'th' ? 'th' : 'en';
const tx = o => (o && o.en !== undefined) ? o[lang] : o;
const U = PCR.ui, STEPS = PCR.steps, scenes = PCR.scenes;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- state ---------- */
const st = { step: 0, p: 0, playing: false, tour: false, guide: true, z: 0, zt: 0, bird: 'hen', secret: 'ZW', labels: true, deep: store.get('deep') === '1', wait: 0, call: null, log: true };
const S = { step: 0, p: 0, t: 0, dt: 0, temp: 25, vol: 0, cycle: 0, phase: 'none', pd: 0, pa: 0, pe: 0, prod: 0, prim: 1, sex: 'ZW', aspect: 1, reduced };

/* amplification model: 10,000 copies at the start, 10 pmol of each primer */
const P0 = 6.02e12, MODEL = [1e4];
for (let c = 1; c <= 36; c++) { const n = MODEL[c - 1]; MODEL.push(Math.min(P0, n * (1 + .95 / (1 + Math.pow(n / (.12 * P0), 1.4))))); }
const NMAX = MODEL[36];
const copiesAt = c => { const i = Math.floor(c), f = c - i; return i >= 36 ? NMAX : MODEL[i] * Math.pow(MODEL[i + 1] / MODEL[i], f); };

function computeState() {
  const k = st.step, p = st.p;
  S.step = k; S.p = p; S.sex = st.bird === 'hen' ? 'ZW' : st.bird === 'roo' ? 'ZZ' : st.secret;
  S.cycle = 0; S.phase = 'none'; S.pd = S.pa = S.pe = 0; S.prod = 0; S.prim = 1; S.temp = 25; S.vol = 50;
  if (k === 0) S.vol = 0;
  if (k === 1) { const v = [35, 5, 5, 1, 1, 1], q = p * 6, i = Math.min(5, Math.floor(q)); S.temp = 4; S.vol = v.slice(0, i).reduce((a, b) => a + b, 0) + v[i] * clamp((q - i - .75) / .2); }
  if (k === 2) { S.temp = 4; S.vol = 48 + 2 * clamp((p - .7) / .2); }
  if (k === 3) S.temp = lerp(4, 25, p);
  if (k === 4) { S.cycle = 1; S.phase = 'den'; S.temp = lerp(25, 94, smooth(.02, .3, p)); S.pd = clamp((p - .42) / .5); }
  if (k === 5) { S.cycle = 1; S.phase = 'ann'; S.pd = 1; S.temp = lerp(94, 57, smooth(0, .15, p)); S.pa = clamp((p - .08) / .86); }
  if (k === 6) { S.cycle = 1; S.phase = 'ext'; S.pd = S.pa = 1; S.temp = lerp(57, 72, smooth(0, .08, p)); S.pe = clamp((p - .03) / .92); }
  if (k === 7 || k === 8) {
    const an = k === 7 ? 56 : 55; S.cycle = k - 5; S.pd = clamp(p / .3); S.pa = clamp((p - .3) / .25); S.pe = clamp((p - .55) / .43);
    S.phase = p < .3 ? 'den' : p < .55 ? 'ann' : 'ext';
    S.temp = p < .3 ? lerp(72, 94, smooth(0, .07, p)) : p < .55 ? lerp(94, an, smooth(.3, .37, p)) : lerp(an, 72, smooth(.55, .6, p));
  }
  if (k === 9) {
    const c = p < .42 ? 3 + p / .42 * 4 : p < .54 ? 7 + (p - .42) / .12 : Math.min(36, 8 + (p - .54) / .36 * 28); /* slow first, so the doubling can be watched */ S.cycle = Math.min(36, Math.floor(c + 1e-6)); S.cf = c; S.phase = p > .93 ? 'hold' : 'ext'; S.pd = S.pa = 1; S.pe = (p * 7) % 1;
    const n = copiesAt(c); S.prod = n / NMAX; S.prim = 1 - n / P0;
    S.temp = p > .94 ? lerp(72, 4, smooth(.94, 1, p)) : 72;
  }
  if (k > 9) { S.cycle = 36; S.phase = 'hold'; S.prod = 1; S.prim = 1 - NMAX / P0; S.temp = 4; S.pd = S.pa = S.pe = 1; }
}
const maxZ = k => k === 0 ? 1 : k < 4 ? 2 : k < 10 ? 4 : 2;
const sceneName = (k, L) => k < 10 ? ['bench', 'tube', 'soup', 'target', 'active'][L] : ['bench', 'gel', 'pores'][L];
const pathZ = (path, p) => { for (let i = 1; i < path.length; i++) if (p <= path[i][0]) { const a = path[i - 1], b = path[i]; return lerp(a[1], b[1], smooth(a[0], b[0], p)); } return path[path.length - 1][1]; };

/* ---------- three ---------- */
let R, camA, camB, rt, blit, blitCam, W = 1, H = 1, DPR = 1, last = 0, ready = false, failed = false;
const FOV = 35, views = {}, tmp = {};
const stage = $('stage');

function initThree() {
  R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = true;
  stage.insertBefore(R.domElement, stage.firstChild);
  R.domElement.id = 'gl';
  camA = new THREE.PerspectiveCamera(FOV, 1, .1, 1000); camB = camA.clone();
  tmp.v = new THREE.Vector3(); tmp.t = new THREE.Vector3(); tmp.f = new THREE.Vector3();
  const RT = R.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget;
  rt = new RT(4, 4, { stencilBuffer: false }); rt.texture.encoding = THREE.sRGBEncoding;
  blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { m: { value: rt.texture }, r: { value: 0 }, c: { value: new THREE.Vector2(.5, .5) }, a: { value: 1 }, w: { value: .01 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D m;uniform float r,a,w;uniform vec2 c;
      void main(){vec2 d=(u-c)*vec2(a,1.);float l=length(d);float e=.003;
      float ring=smoothstep(r-w-e,r-w,l);vec3 k=mix(texture2D(m,u).rgb,vec3(.957,.925,.855),ring);
      gl_FragColor=vec4(k,1.-smoothstep(r,r+e,l));}`,
    transparent: true, depthTest: false, depthWrite: false });
  mat.toneMapped = false;
  blit = new THREE.Scene(); blit.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); blit.mat = mat;
}
function sceneOf(name) {
  const d = scenes[name];
  if (!d) return null;
  if (!d.root) { d.init(); d.root = new THREE.Scene(); d.root.background = new THREE.Color(d.bg || '#212c34'); /* r128 clears and fogs in raw sRGB */ d.root.add(d.group); if (d.fog) d.root.fog = new THREE.Fog(d.root.background.clone(), 1, 10); }
  return d;
}
function camState(name) { return views[name] || (views[name] = { init: false, tx: 0, ty: 0, tz: 0, d: 1, th: 0, ph: 1, oth: 0, oph: 0 }); }

/* free area of the stage, not covered by the read-out, ladder and tools */
const safe = { l: 0, t: 0, r: 1, b: 1, init: false };
function safeArea(dt) {
  const h = $('hud'), la = $('ladder'), wide = W > 820, hw = h.hidden ? 0 : h.offsetLeft + h.offsetWidth, hh = h.hidden ? 0 : h.offsetTop + h.offsetHeight;
const l = wide ? Math.max(la.offsetWidth + 12, hw) * .92 : 6, t = wide ? 6 : Math.min(hh, H * .42), r = W - (wide ? 62 : 32), b = wide ? H - 6 : la.offsetTop - 4, k = safe.init ? 1 - Math.exp(-dt * 4) : 1;
  safe.init = true; safe.l = lerp(safe.l, l, k); safe.t = lerp(safe.t, t, k); safe.r = lerp(safe.r, r, k); safe.b = lerp(safe.b, b, k);
  S.aspect = (safe.r - safe.l) / (safe.b - safe.t);
}
/* camera of one level; u = distance in zoom units from the middle of that level (-.65 to .65) */
function setCam(cam, name, u, dt) {
  const d = scenes[name], v = d.view(S), c = camState(name), hh = Math.tan(FOV / 2 * Math.PI / 180);
  const sw = safe.r - safe.l, sh = safe.b - safe.t, dist = v.dist || Math.max(v.fitH / 2 / hh * H / sh, v.fitW / 2 / hh * H / sw);
  const k = c.init ? 1 - Math.exp(-dt * 3.2) : 1; c.init = true;
  c.tx = lerp(c.tx, v.target[0], k); c.ty = lerp(c.ty, v.target[1], k); c.tz = lerp(c.tz, v.target[2], k);
  c.d *= Math.pow(dist / c.d, k); c.th = lerp(c.th, v.theta, k); c.ph = lerp(c.ph, v.phi, k);
  let m = 1; tmp.t.set(c.tx, c.ty, c.tz);
  if (u > 0) { const f = d.focus(S); tmp.f.set(f[0], f[1], f[2]); tmp.t.lerp(tmp.f, smooth(0, .42, u)); m = Math.exp(-4.6 * u); }
  else m = 1 + Math.pow(-u, 1.3) * 1.5;
  const th = c.th + c.oth, ph = clamp(c.ph + c.oph, name === 'bench' ? .15 : .05, name === 'bench' ? 1.5 : Math.PI - .05), r = c.d * m;
  cam.position.set(tmp.t.x + r * Math.sin(ph) * Math.sin(th), tmp.t.y + r * Math.cos(ph), tmp.t.z + r * Math.sin(ph) * Math.cos(th));
  cam.lookAt(tmp.t); cam.aspect = W / H; const off = 1 - smooth(.1, .5, Math.abs(u)); cam.setViewOffset(W, H, (W / 2 - (safe.l + safe.r) / 2) * off, (H / 2 - (safe.t + safe.b) / 2) * off, W, H); cam.near = r * .02; cam.far = c.d * 12 + r * 6; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (d.root.fog) { d.root.fog.near = d.fog.near * r; d.root.fog.far = d.fog.far * Math.max(r, c.d * .5); }
  cam.userData.r = r;
}
const TW = .16; /* half width of a transition, in zoom units */
function render(dt) {
  const z = st.z, L = clamp(Math.floor(z + .5), 0, maxZ(st.step)), fr = z + .5 - Math.floor(z + .5);
  /* fr near 0 or 1 means we are at a border between two levels */
  let lo = L, r = -1, border = null;
  if (fr < TW && L > 0) border = L - 1; else if (fr > 1 - TW && L < maxZ(st.step)) border = L;
  if (border !== null) { lo = border; r = clamp((z - (border + .5 - TW)) / (2 * TW)); }
  const A = sceneOf(sceneName(st.step, lo)); if (!A) return null;
  A.update(S); setCam(camA, sceneName(st.step, lo), z - lo, dt);
  R.setRenderTarget(null); R.autoClear = true;
  if (border === null || r < .002) { R.render(A.root, camA); return { d: A, cam: camA, clean: true }; }
  const nB = sceneName(st.step, lo + 1), B = sceneOf(nB);
  if (!B) { R.render(A.root, camA); return { d: A, cam: camA, clean: true }; }
  B.update(S); setCam(camB, nB, z - lo - 1, dt);
  R.render(A.root, camA);
  R.setRenderTarget(rt); R.render(B.root, camB); R.setRenderTarget(null);
  const f = A.focus(S); tmp.v.set(f[0], f[1], f[2]).project(camA);
  const cx = clamp(tmp.v.x / 2 + .5, .1, .9), cy = clamp(tmp.v.y / 2 + .5, .1, .9), full = Math.hypot(Math.max(cx, 1 - cx) * W / H, Math.max(cy, 1 - cy)) + .05;
  const q = blit.mat.uniforms; q.c.value.set(lerp(cx, .5, r), lerp(cy, .5, r)); q.a.value = W / H; q.r.value = Math.pow(r, 1.7) * full + .004; q.w.value = .008;
  R.autoClear = false; R.render(blit, blitCam); R.autoClear = true;
  return { d: r > .6 ? B : A, cam: r > .6 ? camB : camA, clean: r > .93 || r < .05 };
}

/* ---------- labels ---------- */
const labEls = {}; const linesSvg = $('lines');
const SPOTS = [[0, -30], [0, 30], [52, -26], [-52, -26], [52, 26], [-52, 26], [0, -60], [0, 60], [84, 0], [-84, 0], [70, -56], [-70, -56], [70, 56], [-70, 56], [0, -90], [0, 90]];
const PLAIN = /^(t_[35][ab]|bp\d+|g_[mfns]|g_ladder)$/;
function drawLabels(v) {
  for (const k in labEls) labEls[k].on = false;
  let svg = '';
  if (v && v.clean && st.labels && ready) {
    const far = v.d === scenes.active ? 1.55 : 1, boxes = [], list = v.d.labels(S).filter(l => l && l.show !== false && PCR.labels[l.id] && !(l.prio === 2 && W < 620) && !(st.bird === 'mys' && !st.call && /^(g_[zw]|p_short|p_long|s_prod[ZW])$/.test(l.id))).sort((a, b) => (a.prio || 1) - (b.prio || 1));
    const hud = $('hud'); if (!hud.hidden) boxes.push([hud.offsetLeft, hud.offsetTop, hud.offsetLeft + hud.offsetWidth, hud.offsetTop + hud.offsetHeight]);
    for (const id of ['ladder', 'rail']) { const e = $(id); boxes.push([e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]); }
    const seen = {};
    for (const l of list) {
      if (seen[l.id]) continue; seen[l.id] = 1;
      tmp.v.set(l.pos[0], l.pos[1], l.pos[2]).project(v.cam);
      if (tmp.v.z > 1) continue;
      const x = (tmp.v.x + 1) / 2 * W, y = (1 - tmp.v.y) / 2 * H; if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      let e = labEls[l.id];
      if (!e) {
        const info = PCR.labels[l.id], n = document.createElement(info.c ? 'button' : 'div'); n.className = 'lab' + (PLAIN.test(l.id) ? ' end' : '') + (info.c ? ' tap' : '');
        if (info.c) n.onclick = () => openCard(l.id); $('labs').appendChild(n); e = labEls[l.id] = { n, spot: 0, txt: '' };
      }
      const t = tx(PCR.labels[l.id].t); if (e.txt !== t) { n_set(e, t); }
      const w = e.w, h = e.h, plain = PLAIN.test(l.id), lane = /^g_([mfns]|ladder)$/.test(l.id), spots = lane ? [[0, 0]] : plain ? [[0, 0], [0, -20], [0, 20], [26, 0], [-26, 0]] : SPOTS;
      let best = -1, bs = 1e9;
      for (let i = 0; i < spots.length; i++) {
        const cx = x + spots[i][0] * (plain ? 1 : far + w / 260), cy = y + spots[i][1] * (plain ? 1 : far);
        const b = [cx - w / 2 - 3, cy - h / 2 - 2, cx + w / 2 + 3, cy + h / 2 + 2]; let s = i * 14 + (i === e.spot ? -40 : 0);
        if ((l.id === 'power' && spots[i][1] >= 0) || (l.id === 'g_shadow' && spots[i][1] < 0) || (l.id === 'g_z' && spots[i][1] > 0) || (l.id === 'g_w' && spots[i][1] < 0)) s += 900; /* keep Z above W */
        if (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2) s += 900;
        for (const o of lane ? [] : boxes) { const ox = Math.min(b[2], o[2]) - Math.max(b[0], o[0]), oy = Math.min(b[3], o[3]) - Math.max(b[1], o[1]); if (ox > 0 && oy > 0) s += 600 + ox * oy; }
        if (s < bs) { bs = s; best = i; }
      }
      if (bs > 800) continue;
      e.spot = best; e.on = true;
      const cx = x + spots[best][0] * (plain ? 1 : far + w / 260), cy = y + spots[best][1] * (plain ? 1 : far); boxes.push([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]);
      if (!e.vis) { e.x = cx; e.y = cy; }
      const g = reduced ? 1 : .35; e.x = lerp(e.x, cx, g); e.y = lerp(e.y, cy, g);
      e.n.style.transform = `translate(${(e.x - w / 2).toFixed(1)}px,${(e.y - h / 2).toFixed(1)}px)`;
      if (!plain) svg += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${e.x.toFixed(1)} ${e.y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`;
    }
  }
  for (const k in labEls) { const e = labEls[k]; if (e.on !== e.vis) { e.vis = e.on; e.n.style.visibility = e.on ? 'visible' : 'hidden'; } }
  linesSvg.innerHTML = svg;
}
function n_set(e, t) { e.n.textContent = t; e.txt = t; e.w = e.n.offsetWidth; e.h = e.n.offsetHeight; }

/* ---------- info card ---------- */
function openCard(id) { const l = PCR.labels[id]; $('ctitle').textContent = tx(l.t); $('cbody').textContent = tx(l.c); $('card').hidden = false; $('card').dataset.id = id; }
$('cclose').onclick = () => { $('card').hidden = true; };

/* ---------- interface ---------- */
$('ladder').innerHTML = [0, 1, 2, 3, 4].map(i => `<button id="z${i}" data-z="${i}"><b></b><span></span></button>`).join('') + '<i id="zdot"></i>';
$('ladder').onclick = e => { const b = e.target.closest('button'); if (b) userZoom(+b.dataset.z); };
$('steps').innerHTML = PCR.parts.map((q, i) => `<div class="part"><span class="pn"></span><div>${STEPS.map((s, k) => s.part === i ? `<button id="s-${s.id}" data-k="${k}"><i></i></button>` : '').join('')}</div></div>`).join('');
$('steps').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.k); };

function userZoom(z) { st.guide = false; st.zt = clamp(z, 0, maxZ(st.step)); syncUI(); }
function go(k, play = true) {
  k = clamp(k, 0, STEPS.length - 1); const swap = (st.step < 10) !== (k < 10) && Math.round(st.z) > 0;
  st.step = k; st.p = 0; st.guide = true; st.wait = 0; st.playing = play && STEPS[k].dur > 0; st.call = null; $('card').hidden = true;
  st.z = Math.min(st.z, maxZ(k)); if (swap) { st.z = STEPS[k].path[0][1]; veil(); }
  if (k !== 9) $('hud').dataset.k = '';
  syncUI(); $('sbody').scrollTop = 0;
}
let veilT = 0; function veil() { const v = $('veil'); v.style.opacity = 1; clearTimeout(veilT); veilT = setTimeout(() => { v.style.opacity = 0; }, 60); }
function setPlay(on) { if (on && st.p >= 1) { st.p = 0; } st.playing = on && STEPS[st.step].dur > 0; if (!on) st.tour = false; syncUI(); }
const next = () => st.step === STEPS.length - 1 ? go(0, false) : go(st.step + 1);
$('next').onclick = next; $('prev').onclick = () => go(st.step - 1);
$('play').onclick = () => STEPS[st.step].dur ? setPlay(!st.playing) : next();
$('scrub').oninput = e => { st.playing = false; st.tour = false; st.guide = true; st.p = e.target.value / 1000; syncUI(); };
$('deepb').onclick = () => { st.deep = !st.deep; store.set('deep', st.deep ? 1 : 0); syncUI(); };
$('lang-en').onclick = () => setLang('en'); $('lang-th').onclick = () => setLang('th');
$('r-labels').onclick = () => { st.labels = !st.labels; syncUI(); };
$('r-reset').onclick = () => { for (const k in views) views[k].oth = views[k].oph = 0; st.guide = true; syncUI(); };
$('r-tour').onclick = () => { st.tour = !st.tour; if (st.tour) { st.guide = true; if (!STEPS[st.step].dur || st.p >= 1) next(); else st.playing = true; } syncUI(); };
$('r-full').hidden = !document.fullscreenEnabled;
$('r-full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : $('app').requestFullscreen()).catch(() => {}); };
$('r-about').onclick = () => { $('panel').hidden = !$('panel').hidden; if (!$('panel').hidden) $('pclose').focus(); };
$('pclose').onclick = () => { $('panel').hidden = true; $('r-about').focus(); };
function setBird(b) { st.bird = b; if (b === 'mys') st.secret = Math.random() < .5 ? 'ZW' : 'ZZ'; st.call = null; $('hud').dataset.k = ''; syncUI(); }
$('hud').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.bird) setBird(b.dataset.bird);
  if (b.dataset.call) { st.call = b.dataset.call; $('hud').dataset.k = ''; syncUI(); }
  if (b.dataset.log) { st.log = b.dataset.log === '1'; $('hud').dataset.k = ''; }
};
function setLang(l) { lang = l; store.set('lang', l); document.documentElement.lang = l; $('hud').dataset.k = ''; syncText(); syncUI(); }

function syncText() {
  document.querySelectorAll('[data-u]').forEach(e => { e.textContent = tx(U[e.dataset.u]); });
  document.querySelectorAll('[data-ua]').forEach(e => { e.setAttribute('aria-label', tx(U[e.dataset.ua])); e.title = tx(U[e.dataset.ua]); });
  document.querySelectorAll('[data-l]').forEach(e => { e.hidden = e.dataset.l !== lang; });
  document.querySelectorAll('#steps .pn').forEach((e, i) => { e.textContent = tx(PCR.parts[i]); });
  STEPS.forEach((s, k) => { const b = $('s-' + s.id); b.title = tx(s.title); b.setAttribute('aria-label', `${k + 1}. ${tx(s.title)}`); });
  if (!$('card').hidden) openCard($('card').dataset.id);
  document.title = tx(U.title);
}
let uiKey = '';
function syncUI() {
  const s = STEPS[st.step], done = st.p >= 1, lastStep = st.step === STEPS.length - 1;
  $('stitle').textContent = tx(s.title); $('sbody').firstElementChild.textContent = tx(s.body); $('sdeep').textContent = tx(s.deep); $('sdeep').hidden = !st.deep;
  $('dock').classList.toggle('deep', st.deep); $('deepb').textContent = tx(st.deep ? U.less : U.more); $('deepb').setAttribute('aria-expanded', st.deep);
  $('stepn').textContent = `${st.step + 1} / ${STEPS.length}`;
  $('prev').disabled = st.step === 0; $('next').textContent = tx(lastStep ? U.restart : st.step === 0 ? U.start : U.next);
  $('play').hidden = !s.dur; $('scrub').disabled = !s.dur; $('play').innerHTML = st.playing ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : done ? '<svg viewBox="0 0 24 24"><path d="M12 5a7 7 0 1 1-6.7 5h2.1A5 5 0 1 0 12 7v3L7.5 6 12 2z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>';
  $('play').setAttribute('aria-label', tx(st.playing ? U.pause : done ? U.replay : U.play));
  STEPS.forEach((q, k) => { const b = $('s-' + q.id); b.className = k < st.step ? 'past' : ''; b.setAttribute('aria-current', k === st.step ? 'step' : 'false'); });
  $('r-labels').setAttribute('aria-pressed', st.labels); $('r-tour').setAttribute('aria-pressed', st.tour);
  const lv = PCR.levels[st.step < 10 ? 'pcr' : 'gel'], mz = maxZ(st.step);
  for (let i = 0; i < 5; i++) { const b = $('z' + i), v = lv[i]; b.hidden = !v; if (v) { b.disabled = i > mz; b.children[0].textContent = tx(v.n); b.children[1].textContent = v.s; } }
  $('lang-en').setAttribute('aria-pressed', lang === 'en'); $('lang-th').setAttribute('aria-pressed', lang === 'th');
  uiKey = '';
}

/* ---------- read-outs over the stage ---------- */
const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
const sci = n => { if (n < 1e6) return Math.round(n).toLocaleString('en'); const e = Math.floor(Math.log10(n)); return (n / 10 ** e).toFixed(1) + ' × 10' + sup(e); };
/* round number in words: 7,200,000,000 -> 7 billion */
const words = n => { const u = lang === 'th' ? [[1e12, 'ล้านล้าน'], [1e6, 'ล้าน']] : [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']]; for (const [k, w] of u) if (n >= k) return Number((n / k).toPrecision(2)).toLocaleString('en') + ' ' + w; return Number(n.toPrecision(2)).toLocaleString('en'); };
const seg = (items, cur, attr) => `<div class="seg">${items.map(([k, t]) => `<button data-${attr}="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;
const REAL = { 4: { en: '4 min', th: '4 นาที' }, 5: { en: '45 s', th: '45 วินาที' }, 6: { en: '45 s', th: '45 วินาที' } };
/* temperature trace of one cycle, x 0..1 */
const PROF = [[0, 72], [.05, 94], [.3, 94], [.38, 0], [.62, 0], [.67, 72], [1, 72]];
function hud() {
  const h = $('hud'), k = st.step; let key, html = '';
  if (k === 0) { key = 'b' + st.bird + lang; html = `<p>${tx(U.sample)}</p>` + seg([['hen', tx(U.hen)], ['roo', tx(U.roo)], ['mys', tx(U.mys)]], st.bird, 'bird'); }
  else if (k <= 3) {
    key = 'm' + (k > 2 ? 'x' : k) + lang; html = `<p>${tx(U.tube)}</p><div class="big"><span id="hv"></span> µL</div>` + (k < 3 ? '<ol class="rec">' + PCR.recipe.map(r => `<li><span>${tx(r[1])}</span><b>${r[2]}</b></li>`).join('') + '</ol>' : '');
  } else if (k <= 8) {
    const an = [57, 57, 57, 56, 55][k - 4];
    const Y = t => 44 - (t - 45) / 55 * 40, X = x => 4 + x * 152;
    key = 't' + k + lang; html = `<div class="row2"><div class="big"><span id="hv"></span> °C</div><p>${tx(U.cycle)} <b>${S.cycle}</b> ${tx(U.of)} 36</p></div>
     <svg id="prof" viewBox="0 0 160 62" aria-hidden="true"><polyline points="${PROF.map(q => X(q[0]) + ',' + Y(q[1] || an)).join(' ')}"/><text x="26" y="58">94</text><text x="80" y="58">${an}</text><text x="132" y="58">72</text><circle id="pdot" r="5"/></svg>
     ${k > 6 ? `<p id="hm"></p>` : `<p>${tx(U.real)}: ${tx(REAL[k])}</p>`}`;
  } else if (k === 9) {
    key = 'c' + st.log + lang;
    const x = c => 8 + c / 36 * 224, y = n => st.log ? 92 - (Math.log10(Math.max(1, n)) - 4) / 10.5 * 84 : 92 - n / (NMAX * 1.12) * 84, ln = f => { let s = ''; for (let c = 0; c <= 36; c += .5) { const v = y(f(c)); if (v > -2) s += `${x(c).toFixed(1)},${v.toFixed(1)} `; } return s; };
    hud.x = x; hud.y = y;
    html = `<div class="row2"><p>${tx(U.cycle)} <b id="hc"></b> ${tx(U.of)} 36</p>${seg([['1', tx(U.log)], ['0', tx(U.lin)]], st.log ? '1' : '0', 'log')}</div><div class="shown" id="hs"><p id="hsa"></p><div class="big"><span id="hsn"></span> <small>${tx(U.copies)}</small></div><p id="hsb"></p><p id="hsl" class="key">${U.key.map(k => `<span><i style="background:${k[0]}"></i>${tx(k[1])}</span>`).join('')}</p></div><div class="tot"><p>${tx(U.tubeN)}</p><div class="big sm"><span id="hv"></span></div></div>
     <svg id="curve" viewBox="0 0 240 108" role="img" aria-label="${tx(U.copies)}"><path class="ax" d="M8 4V92H234"/><polyline class="id" points="${ln(c => 1e4 * 2 ** c)}"/><polyline points="${ln(copiesAt)}"/><circle id="pdot" r="5"/><text x="8" y="105">0</text><text x="${x(18)}" y="105" text-anchor="middle">18</text><text x="234" y="105" text-anchor="end">36</text></svg><p class="mini"><i></i>${tx(U.ideal)}</p>`;
  } else if (k === 12 && (st.p > .5 || st.call)) {
    const male = S.sex === 'ZZ', ok = st.call && (st.call === 'm') === male;
    key = 'q' + st.call + lang + st.bird; html = `<p>${tx(U.call)}</p>` + seg([['m', tx(U.male)], ['f', tx(U.female)]], st.call, 'call') + (st.call ? `<p class="${ok ? 'ok' : 'no'}">${tx(ok ? (male ? U.yesM : U.yesF) : U.noM)}</p>` : '');
  } else key = 'none';
  if (h.dataset.k !== key) { h.dataset.k = key; h.innerHTML = html; h.hidden = !html; h.className = 'k' + k; }
  const v = $('hv');
  if (k > 0 && k <= 3) { v.textContent = Math.round(S.vol); if (k < 3) { const q = k === 1 ? st.p * 6 : 6 + st.p; h.querySelectorAll('.rec li').forEach((e, i) => { e.className = q > i + (i === 6 ? .9 : .95) ? 'in' : q >= i ? 'now' : ''; }); } }
  else if (k >= 4 && k <= 8) {
    v.textContent = Math.round(S.temp); v.parentNode.style.color = tcol(S.temp);
    const an = [57, 57, 57, 56, 55][k - 4], q = k === 4 ? .02 + st.p * .28 : k === 5 ? .3 + st.p * .32 : k === 6 ? .62 + st.p * .38 : st.p < .3 ? st.p : st.p < .55 ? .3 + (st.p - .3) / .25 * .32 : .62 + (st.p - .55) / .45 * .38;
    const f = clamp(q), j = Math.max(1, PROF.findIndex(e => e[0] >= f)), A = PROF[j - 1], B = PROF[j], T = lerp(A[1] || an, B[1] || an, clamp((f - A[0]) / (B[0] - A[0]))), y = 44 - (T - 45) / 55 * 40, d = $('pdot'); d.setAttribute('cx', 4 + clamp(q) * 152); d.setAttribute('cy', y);
    if (k > 6) { const n = 2 ** (S.cycle - (S.pe > .98 ? 0 : 1)), ex = k === 8 && S.pe > .98 ? 2 : 0; $('hm').textContent = `${n} ${tx(U.molecules)}` + (ex ? `, ${ex} ${tx(U.exact)}` : ''); }
  } else if (k === 9) { $('hc').textContent = S.cycle; const n = copiesAt(S.cf); v.textContent = words(n);
    const L = clamp(Math.round(st.z), 0, 3), on = L >= 2 && PCR.shown ? PCR.shown(L, S) : 0; $('hs').hidden = !on;
    if (on) { const big = S.cf > 8.01, each = n / on; $('hsa').textContent = tx(U.shown); $('hsl').hidden = L !== 3 || S.cf < 3.9; $('hsn').textContent = on; $('hsb').textContent = big ? `${tx(U.stands)} ${words(each)}` : tx(L === 3 ? U.one : U.cell); }
    const d = $('pdot'); d.setAttribute('cx', hud.x(S.cf)); d.setAttribute('cy', hud.y(n)); }
}
const TC = [[4, [143, 190, 226]], [50, [236, 214, 140]], [72, [240, 168, 88]], [94, [240, 122, 96]]];
function tcol(t) { let i = 1; while (i < 3 && t > TC[i][0]) i++; const a = TC[i - 1], b = TC[i], f = clamp((t - a[0]) / (b[0] - a[0])); return `rgb(${a[1].map((c, j) => Math.round(lerp(c, b[1][j], f)))})`; }

/* ---------- pointer, wheel, pinch, keys ---------- */
const ptr = new Map(); let pinch = 0;
stage.addEventListener('pointerdown', e => { if (e.target.id !== 'gl' && !e.target.closest('#labs')) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (e.target.id === 'gl') { e.target.setPointerCapture(e.pointerId); $('card').hidden = true; } pinch = 0; });
stage.addEventListener('pointermove', e => {
  const q = ptr.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY;
  if (ptr.size === 1) { const c = camState(sceneName(st.step, clamp(Math.floor(st.z + .5), 0, maxZ(st.step)))); c.oth -= dx * .006; c.oph = clamp(c.oph - dy * .005, -1.6, 1.6); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(Math.log2(d / pinch) * .55); pinch = d; }
});
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; });
function zoomBy(dz) { if (st.guide) { st.guide = false; st.zt = st.z; } st.zt = clamp(st.zt + dz, -.25, maxZ(st.step) + .3); st.free = performance.now(); }
stage.addEventListener('wheel', e => { if (e.target.closest('#hud,#card')) return; e.preventDefault(); zoomBy(clamp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? .006 : .0012), -.25, .25)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
  if (k === 'Escape') { $('panel').hidden = true; $('card').hidden = true; return; }
  if (!$('panel').hidden) return;
  if (e.target.id === 'scrub' && /^Arrow/.test(k)) return;
  const f = { ArrowRight: next, PageDown: next, ArrowLeft: () => go(st.step - 1), PageUp: () => go(st.step - 1), ArrowDown: () => userZoom(Math.round(st.zt) + 1), '+': () => userZoom(Math.round(st.zt) + 1), '=': () => userZoom(Math.round(st.zt) + 1), ArrowUp: () => userZoom(Math.round(st.zt) - 1), '-': () => userZoom(Math.round(st.zt) - 1),
    l: () => $('r-labels').click(), r: () => $('r-reset').click(), f: () => $('r-full').click(), a: () => $('r-tour').click(), d: () => $('deepb').click() }[k.length === 1 ? k.toLowerCase() : k];
  if (k === ' ' && !(e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))) { e.preventDefault(); $('play').click(); }
  else if (/^[1-5]$/.test(k)) userZoom(+k - 1);
  else if (f) { e.preventDefault(); f(); }
});

/* ---------- loop ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; W = w; H = h; DPR = Math.min(devicePixelRatio || 1, w < 620 ? 2 : 1.75);
  R.setPixelRatio(DPR); R.setSize(w, h, false); rt.setSize(Math.round(w * DPR), Math.round(h * DPR)); linesSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
}
const roStage = new ResizeObserver(() => { if (R) { resize(); } });
let slow = 0;
function frame(now) {
  if (failed) return; requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); S.dt = dt; S.t += dt;
  if (raw < .5) { slow = lerp(slow, raw, .03); if (slow > .045 && DPR > 1.01 && S.t > 6) { DPR = Math.max(1, DPR - .35); R.setPixelRatio(DPR); R.setSize(W, H, false); rt.setSize(Math.round(W * DPR), Math.round(H * DPR)); slow = .02; } }
  const s = STEPS[st.step];
  if (st.playing) { st.p = Math.min(1, st.p + dt / s.dur); if (st.p >= 1) { st.playing = false; st.wait = 0; syncUI(); } }
  else if (st.tour) { st.wait += dt; if (st.wait > 2.5) { if (st.step < STEPS.length - 1) go(st.step + 1); else { st.tour = false; syncUI(); } } }
  safeArea(dt); computeState();
  if (st.guide) st.zt = pathZ(s.path, st.p);
  else if (!ptr.size && performance.now() - (st.free || 0) > 250) { /* never rest on a border between two levels */
    const mz = maxZ(st.step), L = clamp(Math.round(st.zt), 0, mz), u = st.zt - L; const lim = .5 - TW - .02; if (u > lim) st.zt = lerp(st.zt, L + lim, .12); else if (u < -lim && L > 0) st.zt = lerp(st.zt, L - lim, .12); st.zt = clamp(st.zt, 0, mz + .3); }
  const near = Math.abs(st.zt - st.z); const v = 1 - Math.exp(-dt * 5); let dz = (st.zt - st.z) * v; const cap = dt * 1.15; if (near > .02) dz = clamp(dz, -cap, cap); st.z += dz;
  let out = null; try { out = render(dt); } catch (e) { console.error(e); fail(e); return; }
  hud(); drawLabels(out);
  $('scrub').value = st.p * 1000; $('scrub').style.setProperty('--p', st.p * 100 + '%');
  const Lz = clamp(Math.round(st.z), 0, 4); if (uiKey !== 'z' + Lz) { uiKey = 'z' + Lz; for (let i = 0; i < 5; i++) $('z' + i).setAttribute('aria-pressed', i === Lz); }
  st.z = Math.max(0, st.z); const cz = $('z' + Math.min(4, Math.floor(st.z)));
  $('zdot').style.transform = `translateY(${(cz.offsetTop + cz.offsetHeight / 2 + (st.z - Math.floor(st.z)) * cz.offsetHeight).toFixed(1)}px)`;
  if (!ready) { ready = true; $('msg').hidden = true; setTimeout(warm, 900); }
}
/* build the other scenes one at a time in quiet moments, so the first zoom does not stall */
const queue = ['tube', 'soup', 'target', 'active', 'gel', 'pores'];
function warm() { const n = queue.shift(); if (!n || failed) return; try { const d = sceneOf(n); R.compile(d.root, camB); } catch (e) { console.error(e); } setTimeout(warm, 350); }
function fail(e) { failed = true; $('msg').hidden = false; $('msg').textContent = lang === 'th' ? 'แสดงภาพ 3 มิติไม่ได้ ลองโหลดหน้านี้ใหม่ หรือใช้เบราว์เซอร์อื่น' : 'The 3D view could not start. Reload the page, or try another browser.'; }

PCR._ = { st, S, go, userZoom, setBird, setLang, MODEL, copiesAt };
document.documentElement.lang = lang; syncText(); syncUI();
if (!window.THREE) { fail(); $('msg').textContent = lang === 'th' ? 'โหลดไลบรารี 3 มิติไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วโหลดหน้านี้ใหม่' : 'The 3D library could not load. Check your internet connection and reload the page.'; }
else { try { initThree(); resize(); roStage.observe(stage); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); }); } catch (e) { console.error(e); fail(e); } }
})();
