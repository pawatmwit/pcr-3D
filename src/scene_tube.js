/* PCR in 3D: level 1, one 0.2 mL PCR tube (1 unit = 1 mm). Needs PCR.kit from scene_bench.js at init. */
(function () {
  window.PCR = window.PCR || { scenes: {} };
  const group = new THREE.Group(), X = {}, ro = {};
  const REAG = [['#a9d9ee', 35], ['#e9dcb8', 5], ['#8fbd62', 5], ['#e8a13c', 1], ['#c95277', 1], ['#8f7ca8', 1], ['#7f949d', 2]];
  const DECK = 15.55, CUT = 0, BT = 14.6, BB = -5, PITCH = 9;          // deck of the rack, cut plane, block top and bottom
  const LR = 26, LS = 56, NM = 36;                                       // liquid mesh rows and segments, motes

  function init() {
    const k = PCR.kit, add = (m, p) => ((p || group).add(m), m), matte = k.paint(), satin = k.paint({ roughness: .42 });
    X.hemi = add(new THREE.HemisphereLight(k.col('#fdf3e6'), k.col('#66747f'), .6));
    const key = add(new THREE.DirectionalLight(k.col('#fff0dc'), .62)); key.position.set(-30, 46, 42); X.key = key;
    X.glow = add(new THREE.PointLight(0xffffff, 0, 60, 2)); X.glow.position.set(0, 5, 14);

    /* ---- tube: back walls, liquid, tip, front walls are drawn in that order, so it sorts from every side ---- */
    const T = X.tube = add(new THREE.Group());
    const bodyG = k.tubeBody(56), capG = k.tubeCap(56);
    const back = k.clear('#dfeaed', .1, .42, { side: THREE.BackSide }), front = k.clear('#f1f7f8', .07, .8), capF = k.clear('#f1f7f8', .24, .85);
    const cap = X.cap = new THREE.Group(); cap.position.set(k.capPivot[0], k.capPivot[1], 0); T.add(cap);
    const put = (g, m, r, p) => { const o = new THREE.Mesh(g, m); o.renderOrder = r; p.add(o); return o; };
    put(bodyG, back, 1, T); put(capG, back, 1, cap); put(bodyG, front, 8, T); put(capG, capF, 9, cap);

    /* liquid: a lathe whose rows are moved when the volume changes, with a meniscus on top */
    const g = X.lg = new THREE.BufferGeometry(), rows = LR + 9, nv = rows * (LS + 1), I = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    for (let i = 0; i < rows - 1; i++) { if (i === LR) continue; for (let j = 0; j < LS; j++) { const a = i * (LS + 1) + j, b = a + 1, c = a + LS + 1, d = c + 1; I.push(a, c, b, b, c, d); } }
    g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 12);
    X.lb = k.clear('#58b4dc', .5, .7, { side: THREE.BackSide }); X.lf = k.clear('#58b4dc', .42, .7, { roughness: .12 });
    X.liq = [put(g, X.lb, 2, T), put(g, X.lf, 5, T)];
    X.vol = -1;

    /* slow convection: tiny motes in the liquid */
    X.motes = new THREE.InstancedMesh(new THREE.IcosahedronBufferGeometry(.075, 1), new THREE.MeshLambertMaterial({ color: k.col('#fffaf0'), emissive: k.col('#6b655a') }), NM); X.motes.frustumCulled = false; T.add(X.motes);
    const rnd = k.rng(1234); X.m = []; for (let i = 0; i < NM; i++) X.m.push([rnd(), .25 + .7 * Math.sqrt(rnd()), rnd() * 6.283, .6 + .8 * rnd()]); X.o = new THREE.Object3D();

    /* ---- pipette tip with its liquid, and the falling drop ---- */
    const P = X.pip = add(new THREE.Group());
    X.tipLiqM = new THREE.MeshStandardMaterial({ roughness: .25, transparent: true, opacity: .92 });
    X.tipLiq = put(k.lathe([[0, .02], [.27, .03], [.3, 1], [.36, 3], [.62, 7], [1.18, 17, 1], [0, 16.7]], 28), X.tipLiqM, 6, P);
    put(k.tipGeo(36), k.clear('#e9d9a6', .1, .35, { side: THREE.BackSide }), 5.5, P); put(k.tipGeo(36), k.clear('#f3e6bf', .12, .75), 7, P);
    const sh = k.batch(); sh.add(k.lathe([[2.2, 39], [2.55, 39.2], [2.62, 46], [3.6, 60], [4.6, 84]], 32), '#b3bcba'); sh.add(k.lathe([[3.05, 46.4, 1], [3.7, 46.5], [3.9, 53], [4.7, 66], [5.3, 84]], 32), '#ccd3d0'); P.add(sh.mesh(satin));
    X.drop = put(new THREE.SphereBufferGeometry(1, 24, 18), X.dropM = new THREE.MeshStandardMaterial({ roughness: .15, transparent: true, opacity: .9 }), 6, group);

    /* ---- steps 0 to 2: the rack ---- */
    const rk = X.rack = add(new THREE.Group()), b = k.batch(), s = new THREE.Shape(), HR = 3.42; // cut open through the front row of holes, so the tube is seen whole
    s.moveTo(-28, 0); for (let i = -2; i <= 2; i++) { s.lineTo(i * 10.4 - HR, 0); s.absarc(i * 10.4, 0, HR, Math.PI, 0, true); } s.lineTo(28, 0); s.lineTo(28, 21); s.absarc(25, 21, 3, 0, Math.PI / 2, false); s.lineTo(-25, 24); s.absarc(-25, 21, 3, Math.PI / 2, Math.PI, false); s.closePath();
    for (let i = -2; i <= 2; i++) for (const j of [1, 2]) s.holes.push(k.hole(i * 10.4, j * 9.4, HR));
    b.add(k.slab(s, 4, .3, 20), '#7fc241', [0, DECK - 4, 0]);
    for (const e of [-1, 1]) b.add(k.rbox(3.6, 17.5, 22.6, 1.1, 3), '#79ba3d', [e * 25.6, 3, -11.8], null, null, [-6, 10, .3]);
    b.add(k.rbox(55, 2.4, 30, 1, 3), '#6aa634', [0, -6, -9.5]); rk.add(b.mesh(matte));
    rk.add(k.blobs([[0, -9.5, 92, 66, .5]], -7.15)); rk.add(k.blobs([[0, -.5, 11, 9, .42, 1]], -4.75));

    /* ---- steps 3 to 9: heat block, cut in half through the middle of a row of wells ---- */
    const bk = X.block = add(new THREE.Group()), W = 23, D = 23;
    X.bm = k.paint({ roughness: .5, emissive: 0xffffff }); X.bm.emissive.setRGB(0, 0, 0);
    const prof = [[0, -.42], [.7, -.34], [1.2, 0], [1.46, .7], [3.24, 12.3], [3.32, 13], [3.34, BT - .35], [3.7, BT]];
    const face = new THREE.Shape(); face.moveTo(-W, BB); face.lineTo(W, BB); face.lineTo(W, BT);
    for (const cx of [2, 1, 0, -1, -2]) { for (let i = prof.length - 1; i >= 0; i--) face.lineTo(cx * PITCH + prof[i][0], prof[i][1]); for (let i = 1; i < prof.length; i++) face.lineTo(cx * PITCH - prof[i][0], prof[i][1]); }
    face.lineTo(-W, BT); face.closePath();
    const a = k.batch(), fg = new THREE.ShapeBufferGeometry(face), ALU = '#c6cccd', IN = '#a9b2b4';
    a.add(fg, '#d5dad9', [0, 0, CUT]);
    const half = k.lathe(prof.slice().reverse(), 28, Math.PI / 2, Math.PI), full = k.lathe(prof.slice().reverse(), 32); // reversed, so the inside faces us
    for (let i = -2; i <= 2; i++) { a.add(half, IN, [i * PITCH, 0, 0], null, null, [-2, BT, .3]); for (let j = 1; j < 3; j++) a.add(full, IN, [i * PITCH, 0, -j * PITCH], null, null, [2, BT, .75]); }
    const tp = new THREE.Shape(); tp.moveTo(-W, 0); for (let i = -2; i <= 2; i++) { tp.lineTo(i * PITCH - 3.7, 0); tp.absarc(i * PITCH, 0, 3.7, Math.PI, 0, true); } tp.lineTo(W, 0); tp.lineTo(W, D); tp.lineTo(-W, D); tp.closePath();
    for (let i = -2; i <= 2; i++) for (let j = 1; j < 3; j++) tp.holes.push(k.hole(i * PITCH, j * PITCH, 3.7));
    const tg = new THREE.ShapeBufferGeometry(tp, 14); tg.rotateX(-Math.PI / 2); a.add(tg, ALU, [0, BT, 0]);
    const wall = (w, h, p, r) => a.add(new THREE.PlaneBufferGeometry(w, h), ALU, p, r); const H = BT - BB, m = (BT + BB) / 2;
    wall(D, H, [W, m, -D / 2], [0, Math.PI / 2, 0]); wall(D, H, [-W, m, -D / 2], [0, -Math.PI / 2, 0]); wall(2 * W, H, [0, m, -D], [0, Math.PI, 0]);
    bk.add(a.mesh(X.bm));
    /* under the block: Peltier layer (heats and cools) on a finned heat sink */
    const u = k.batch(); u.add(k.rbox(2 * W - 1, 1, D - .5, .15, 1), '#f1ece0', [0, BB - .5, -D / 2]);
    for (let i = 0; i < 15; i++) u.add(new THREE.BoxBufferGeometry(1.7, 1.5, D - 1.6), i % 2 ? '#a8613c' : '#4b5b63', [-20.3 + i * 2.9, BB - 1.7, -D / 2]);
    u.add(k.rbox(2 * W - 1, 1, D - .5, .15, 1), '#f1ece0', [0, BB - 2.9, -D / 2]); u.add(k.rbox(2 * W + 2, 2.6, D, .3, 1), '#7b878b', [0, BB - 4.7, -D / 2]);
    for (let i = 0; i < 17; i++) u.add(new THREE.BoxBufferGeometry(.9, 7, D), '#6d797d', [-22 + i * 2.75, BB - 9.4, -D / 2], null, null, [-20, -9, .5]);
    bk.add(u.mesh(matte));
    /* heat halo behind the cut */
    X.haloM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: k.canvas(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.45, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }) });
    const hl = put(new THREE.PlaneBufferGeometry(96, 76), X.haloM, -3, bk); hl.position.set(0, 5, -D - 2);

    /* ---- heated lid, also cut in half; it stays near 105 C ---- */
    const L = X.lid = add(new THREE.Group()), l = k.batch(); // underside at y = 0
    l.add(k.rbox(2 * W, 3, D, .35, 2), '#b9c0c1', [0, 1.5, -D / 2]); l.add(k.rbox(2 * W + 1.4, 9.5, D + .6, .9, 3), '#46535b', [0, 7.9, -D / 2 - .3]); L.add(l.mesh(satin));
    X.coilM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const co = k.batch(); for (let i = 0; i < 9; i++) co.add(k.cyl(.55, .55, .3, 18), '', [-20 + i * 5, 3.9, .2], [Math.PI / 2, 0, 0]); co.add(k.rbox(2 * W, .28, .3, .1, 1), '', [0, 2.95, .02]); const cm = co.mesh(X.coilM); L.add(cm);

    X.cols = REAG.map(r => k.col(r[0])); X.base = k.col('#58b4dc'); X.tc = new THREE.Color(); X.c2 = new THREE.Color(); X.hot = k.col('#ff7a3a'); X.dark = k.col('#5a4038');
  }

  /* Refill the liquid mesh for a level h (mm above the tip of the cone) */
  function fill(h) {
    const k = PCR.kit, P = X.lg.attributes.position, N = X.lg.attributes.normal, R = k.innerR(h) * .985; let v = 0;
    for (let i = 0; i < LR + 9; i++) {
      let r, y, nr, ny;
      if (i <= LR) { const u = i / LR; y = h * Math.pow(u, 1.35); r = k.innerR(y) * .985; const d = (k.innerR(y + .05) - k.innerR(Math.max(y - .05, 0))) / .1, L = Math.hypot(1, d); nr = 1 / L; ny = -d / L; if (i === 0) { nr = 0; ny = -1; } if (i === LR) y = h + men(R, R); }
      else { const u = 1 - (i - LR - 1) / 7; r = R * (1 - Math.pow(1 - u, 2.2)); y = h + men(r, R); const d = (men(r + .02, R) - men(r - .02, R)) / .04, L = Math.hypot(1, d); nr = -d / L; ny = 1 / L; }
      for (let j = 0; j <= LS; j++, v++) { const a = j / LS * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); P.setXYZ(v, r * s, y, r * c); N.setXYZ(v, nr * s, ny, nr * c); }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  const men = (r, R) => .42 * Math.exp(-(R - r) / .45);                // water climbs the wall a little

  function update(S) {
    const k = PCR.kit, st = S.step, p = S.p, inRack = st < 3; X.rack.visible = inRack; X.block.visible = X.lid.visible = !inRack;
    const level = X.level = k.levelFor(S.vol); if (S.vol !== X.vol) { X.vol = S.vol; if (S.vol > 0) fill(Math.max(level, .1)); } X.liq[0].visible = X.liq[1].visible = S.vol > .05;
    /* tube: open in the rack, then closed and lowered into the block */
    X.cap.rotation.z = st < 3 ? 2.95 : 0; X.tube.position.y = st === 3 ? 19 * (1 - k.ease(p, .12, .45)) : 0;
    const lid = st < 3 ? 1 : st === 3 ? 1 - k.ease(p, .47, .8) : 0; X.lid.position.y = 20.18 + 26 * lid + (st === 3 ? 0 : 0);

    /* pipette, same clock as the bench: dispense .75 to .95 of a segment (.7 to .9 in step 2) */
    let q = -1, i = 0; if (st === 1) { const f = Math.min(p * 6, 5.9999); i = Math.floor(f); q = p >= 1 ? 1 : f - i; } if (st === 2) { i = 6; q = p < .7 ? p / .7 * .75 : p < .9 ? .75 + (p - .7) : .95 + (p - .9) * .5; }
    X.liqC = X.c2.copy(X.base); const on = q > .6; X.pip.visible = on; X.drop.visible = false;
    if (on) {
      const V = REAG[i][1], out = k.ramp(q, .75, .95), tipY = X.tipY = Math.max(level + 2.6, 4.2), away = Math.max(1 - k.ease(q, .6, .74), k.ease(q, .955, 1));
      X.pip.position.set(0, tipY + 34 * away, 0); X.pip.rotation.z = -.05 * away;
      X.tipLiqM.color.copy(X.cols[i]); X.dropM.color.copy(X.cols[i]); const left = V * (1 - out); X.tipLiq.visible = left > .03; const L = tipLen(left); X.tipLiq.scale.set(L < 17 ? .98 * tipR(L) / tipR(17) * .35 + .65 * .98 : 1, L / 17, 1); X.tipLiq.scale.z = X.tipLiq.scale.x;
      if (q > .75 && q < .95) { // drops at true scale: 1 uL is a drop 1.24 mm wide
        const n = V > 20 ? 9 : V > 2 ? 3 : V === 2 ? 2 : 1, f = Math.min(out * n, n - .0001) % 1, r = Math.cbrt(3 * Math.min(V / n, 2.2) / (4 * Math.PI)), grow = k.ramp(f, 0, .55), fall = k.ramp(f, .55, 1); const rr = r * Math.cbrt(grow);
        const y0 = tipY - rr * .85, y1 = level - .2; X.drop.visible = true; X.drop.scale.set(rr, rr * (1 + .16 * grow * (1 - fall)), rr); X.drop.position.set(0, k.mix(y0, y1, fall * fall), 0);
      }
      X.c2.lerp(X.cols[i], .55 * k.ease(q, .77, .88) * (1 - k.ease(q, .92, 1)) * (V > 2 ? 1 : .7));
    }
    X.lb.color.copy(X.c2); X.lf.color.copy(X.c2);

    /* temperature */
    const T = k.tempColor(S.temp, X.tc), w = inRack ? 0 : Math.max(k.ramp(S.temp, 28, 58) * .78 + k.ramp(S.temp, 58, 94) * .22, k.ramp(S.temp, 20, 4) * .7), warm = !inRack;
    if (warm) { const tint = .15 + .62 * w; X.bm.color.setRGB(1, 1, 1).lerp(T, tint); X.bm.emissive.copy(T).multiplyScalar(.04 + .26 * w); X.haloM.color.copy(T).multiplyScalar(.08 + .36 * w); const h = st === 3 ? k.ease(p, .3, .9) : 1; X.coilM.color.copy(X.dark).lerp(X.hot, h); }
    X.glow.color.copy(T); X.glow.intensity = warm ? .5 * w : 0;

    /* convection: up along the warm wall, down in the middle (reversed while cooling is not drawn) */
    const amp = S.reduced ? .15 : .35 + .9 * k.ramp(S.temp, 25, 94), o = X.o, mv = X.motes.visible = S.vol > 4 && !inRack; if (mv) { X.mt = (X.mt || 0) + S.dt * amp * .07;
      for (let n = 0; n < NM; n++) { const m = X.m[n], a = (m[0] + X.mt * m[3]) * 6.283, yc = .5 - .43 * m[1] * Math.cos(a), y = Math.max(.35, level * yc), R = k.innerR(y) * .86, rr = R * (.5 + .46 * m[1] * Math.sin(a)); o.position.set(rr * Math.cos(m[2]), y, rr * Math.sin(m[2])); o.scale.setScalar(.7 + .5 * m[3]); o.updateMatrix(); X.motes.setMatrixAt(n, o.matrix); } X.motes.instanceMatrix.needsUpdate = true; }
  }
  const tipR = y => y < 3 ? .28 + y * .027 : .35 + (y - 3) * .0607;       // inside radius of the tip
  function tipLen(V) { let y = 0, v = 0; while (v < V && y < 40) { y += .25; const r = tipR(y); v += Math.PI * r * r * .25; } return Math.max(y, .1); }

  const vw = { target: [0, 0, 0], dist: 0, theta: 0, phi: 1, fitW: 10, fitH: 10 };
  function setV(x, y, z, th, ph, w, h) { vw.target[0] = x; vw.target[1] = y; vw.target[2] = z; vw.theta = th; vw.phi = ph; vw.fitW = w; vw.fitH = h; return vw; }
  function view(S) {
    const po = S.aspect < .9;
    if (S.step < 3) return po ? setV(-1.5, 11, 0, .2, 1.2, 25, 38) : setV(-1, 11.5, 0, .24, 1.22, 48, 34);
    if (S.step === 3) return po ? setV(0, 16, -2, .22, 1.2, 29, 50) : setV(0, 16.5, -2, .26, 1.24, 56, 47);
    return po ? setV(0, 10, 0, .22, 1.26, 25, 36) : setV(0, 9.5, 0, .28, 1.27, 48, 33);
  }
  const fo = [0, 3, 0];
  function focus(S) { fo[1] = Math.max(1.6, PCR.kit.levelFor(S.vol) * .55) + (S.step === 3 && X.tube ? X.tube.position.y : 0); return fo; }
  const LB = {}, out = [];
  function lab(id, x, y, z, prio) { const l = LB[id] || (LB[id] = { id, pos: [0, 0, 0], show: true, prio: 1 }); l.pos[0] = x; l.pos[1] = y; l.pos[2] = z; l.prio = prio || 1; out.push(l); }
  function labels(S) {
    out.length = 0; const y = X.tube.position.y; lab('tubewall', 3.0, 10.6 + y, 1.2, S.step < 3 ? 1 : 2);
    if (S.vol > 1) lab('liquid', -.6, Math.max(1, X.level * .62) + y, PCR.kit.innerR(Math.max(1, X.level * .62)) * .9);
    if (S.step < 3) { if (X.pip.visible) lab('tip', X.pip.position.x + 1.6, X.pip.position.y + 13, X.pip.position.z + .8); }
    else { lab('heatblock', 9, -2.8, 0); lab('heatedlid', 7.5, X.lid.position.y + 1.4, 0); }
    return out;
  }
  PCR.scenes.tube = { group, init, update, view, focus, labels, bg: '#212c34' };
})();
