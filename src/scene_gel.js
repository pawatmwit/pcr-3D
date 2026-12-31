/* PCR in 3D: level 1 for steps 10 to 12, the agarose gel (1 unit = 1 mm). Needs PCR.kit from scene_bench.js at init.
   x runs across the lanes, z along the run: wells and the minus electrode at -z, plus electrode at +z. */
(function () {
  window.PCR = window.PCR || { scenes: {} };
  const group = new THREE.Group(), X = {};
  const GW = 60, GL = 70, GH = 5, ZW = -29, WW = 7.4, WT = 1.6, WD = 3.8;   // gel size, well centre, width, thickness, depth
  const EZ = 55, PZ = 65, HL = 73, FL = -17, BUF = GH + 3.4, NB = 60;       // electrode strips, posts, half length, tank floor, buffer surface, bubbles

  function init() {
    const k = PCR.kit, add = (m, p) => ((p || group).add(m), m), matte = k.paint(), satin = k.paint({ roughness: .4 });
    X.hemi = add(new THREE.HemisphereLight(k.col('#fdf3e6'), k.col('#66747f'), .6));
    X.key = add(new THREE.DirectionalLight(k.col('#fff0dc'), .6)); X.key.position.set(-40, 90, 50);

    /* ---- the tank: clear box, raised platform for the gel, a deep buffer reservoir at each end ---- */
    const T = X.tank = add(new THREE.Group()), b = k.batch(), G = k.batch();
    b.add(k.rbox(190, 4, 210, 2, 2), '#bcc3c8', [0, FL - 4, 0]);                                         // piece of bench
    b.add(k.rbox(112, .5, 96, .2, 1), '#262d31', [4, FL - 1.7, -8]);                                       // dark strip under the platform, shows up the wells
    for (const [s, c] of [[-1, '#23292d'], [1, '#c2402f']]) {
      b.add(k.rbox(79, 4.4, 2, .7, 2), c, [0, -11, s * EZ]); b.add(k.rbox(2.2, 30, 4.4, .8, 2), c, [-39.4, 1.8, s * EZ]);
      b.add(k.lathe([[0, 6], [4.6, 6], [5.8, 7.4], [6, 23], [4.6, 23, 1], [4.2, 15], [0, 15]], 32), c, [-34.4, 0, s * PZ]); G.add(k.lathe([[.9, 14], [.9, 20], [1.15, 21], [.9, 24.6], [0, 25.4]], 14), '#d9b45c', [-34.4, 0, s * PZ]);
    }
    T.add(b.mesh(matte)); T.add(G.mesh(satin));
    const sb = k.blobs([[0, 0, 104, 164, .55]], FL - 1.93); T.add(sb);
    const wl = k.batch(); wl.add(k.rbox(88, 1.8, 2 * HL, .7, 1), '', [0, FL + .4, 0]);
    for (const s of [-1, 1]) { wl.add(k.rbox(2.2, 42, 2 * HL, .8, 2), '', [s * 43, 4, 0]); wl.add(k.rbox(88, 42, 2.2, .8, 2), '', [0, 4, s * (HL - 1)]); }
    const wm = wl.mesh(k.clear('#dcecf0', .05, .6)); wm.renderOrder = 20; T.add(wm);
    const pf = k.batch(); pf.add(k.rbox(83, 2, 84, .7, 2), '', [0, -2.6, 0]); for (const s of [-1, 1]) pf.add(k.rbox(83, 13.6, 2, .7, 2), '', [0, -9.6, s * 41]);
    const pm = pf.mesh(k.clear('#dcecf0', .12, .7)); pm.renderOrder = 0; T.add(pm);
    /* buffer: covers the gel by a few millimetres */
    const bf = X.buf = new THREE.Mesh(k.rbox(83.4, BUF - FL - 1.6, 2 * HL - 4.6, .5, 2), k.clear('#7fc0d4', .12, .4)); bf.position.y = (BUF + FL + 1.6) / 2; bf.renderOrder = 14; T.add(bf);
    /* safety lid with the two leads, closes at the start of the run */
    const LD = X.lid = new THREE.Group(), lc = k.batch(), lp = k.batch(); T.add(LD); lc.add(k.rbox(95, 2.4, 2 * HL + 7, .9, 2), '', [0, 26.6, 0]); for (const s of [-1, 1]) { lc.add(k.rbox(2, 11, 2 * HL + 7, .8, 1), '', [s * 46.4, 20.5, 0]); lc.add(k.rbox(95, 11, 2, .8, 1), '', [0, 20.5, s * (HL + 2.5)]); }
    for (const [s, c] of [[-1, '#23292d'], [1, '#c2402f']]) { lp.add(k.cyl(6.4, 5.8, 13, 28), '#1f5a42', [-34.4, 33.5, s * PZ]); lp.add(k.lathe([[3.6, 39], [3.6, 48], [2, 58, 1], [0, 58]], 22), c, [-34.4, 0, s * PZ]); lp.add(k.pipe(s > 0 ? [[-34.4, 55, 65], [-37, 67, 64], [-52, 66, 56], [-65, 20, 42], [-68, -15, 20], [-66, -17.2, -30], [-70, -17.2, -98], [-71, -30, -112], [-71, -90, -114]] : [[-34.4, 55, -65], [-37, 65, -67], [-49, 60, -76], [-57, 8, -86], [-59, -17, -97], [-60, -24, -111], [-60, -90, -114]], 1.7, 70, 9), c); }
    LD.add(lp.mesh(matte)); const lm = lc.mesh(k.clear('#dfeef2', .04, .6)); lm.renderOrder = 26; LD.add(lm);
    /* clear tray with side fences */
    const tr = k.batch(); tr.add(k.rbox(66, 1.4, 74, .5, 2), '', [0, -.75, 0]); for (const s of [-1, 1]) tr.add(k.rbox(1.6, 8.4, 74, .6, 2), '', [s * 31.4, 2.8, 0]);
    const tm = tr.mesh(k.clear('#e6f3f5', .1, .55)); tm.renderOrder = 1; T.add(tm);

    /* ---- step 12: the gel as the imager's camera records it, grey on black ---- */
    const U = X.uv = add(new THREE.Group()); X.roomM = new THREE.MeshBasicMaterial({ color: 0 }); X.trayM = new THREE.MeshBasicMaterial({ color: 0 });
    const flat = (w, h, y, m, x) => { const o = new THREE.Mesh(new THREE.PlaneBufferGeometry(w, h), m); o.rotation.x = -Math.PI / 2; o.position.set(x || 0, y, 0); U.add(o); return o; };
    flat(900, 900, -11, X.roomM); const tb = k.batch(), up = new THREE.PlaneBufferGeometry(1, 1); up.rotateX(-Math.PI / 2);                 // only the edges of the clear tray show
    for (const e of [-1, 1]) { tb.add(up, '', [e * 32.6, 2, 0], null, [.35, 1, 75]); tb.add(up, '', [e * 31, 2, 0], null, [.2, 1, 75]); tb.add(up, '', [0, 2, e * 37.5], null, [65.5, 1, .22]); } U.add(tb.mesh(X.trayM));
    const ph = k.canvas(600, 700); ph.minFilter = THREE.LinearFilter; ph.generateMipmaps = false; X.photo = ph; X.photoM = new THREE.MeshBasicMaterial({ map: ph }); flat(GW, GL, 3, X.photoM);

    /* ---- the gel: soft milky slab with five real pockets ---- */
    const sh = new THREE.Shape(); sh.moveTo(-GW / 2, -GL / 2); sh.lineTo(GW / 2, -GL / 2); sh.lineTo(GW / 2, GL / 2); sh.lineTo(-GW / 2, GL / 2); sh.closePath();
    const slot = (x) => { const p = new THREE.Path(), a = WW / 2, c = WT / 2, y = -ZW; p.moveTo(x - a, y - c); p.lineTo(x - a, y + c); p.lineTo(x + a, y + c); p.lineTo(x + a, y - c); p.closePath(); return p; };
    const top = new THREE.Shape(sh.getPoints()); k.laneX.forEach(x => top.holes.push(slot(x)));
    X.gelM = k.clear('#dfe9e6', .46, .7, { roughness: .35 }); X.wellM = k.clear('#64818b', .55, .7, { side: THREE.DoubleSide });
    const gb = k.batch(), tg = new THREE.ShapeBufferGeometry(top); tg.rotateX(-Math.PI / 2); gb.add(tg, '', [0, GH, 0]);
    const wall = (w, p, r) => gb.add(new THREE.PlaneBufferGeometry(w, GH), '', p, r); wall(GW, [0, GH / 2, GL / 2]); wall(GW, [0, GH / 2, -GL / 2], [0, Math.PI, 0]); wall(GL, [GW / 2, GH / 2, 0], [0, Math.PI / 2, 0]); wall(GL, [-GW / 2, GH / 2, 0], [0, -Math.PI / 2, 0]);
    const gm = X.gel = add(gb.mesh(X.gelM)); gm.renderOrder = 4; const inTank = X.live = [gm];
    const wb = k.batch(); for (const x of k.laneX) { const q = new THREE.BoxBufferGeometry(WW, WD, WT); wb.add(q, '', [x, GH - WD / 2, ZW]); } const wmesh = add(wb.mesh(X.wellM)); wmesh.renderOrder = 5; inTank.push(wmesh);

    /* ---- bands: soft textured quads inside the gel, one instance each ---- */
    const band = k.canvas(128, 64, (c, W, H) => { // rounded ends, faint smile
      const im = c.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + .5) / W * 2 - 1, v = (j + .5) / H * 2 - 1 + .16 * (u * u - .3), e = 1 - k.ease(Math.abs(u), .72, .98), a = e * Math.exp(-Math.pow(Math.abs(v) / .34, 2.4)) * (.88 + .12 * u * u); const n = (j * W + i) * 4, vv = Math.min(255, a * 255 * (1 - k.ease(Math.abs(v), .8, 1))); im.data[n] = im.data[n + 1] = im.data[n + 2] = 255; im.data[n + 3] = vv; } c.putImageData(im, 0, 0);
    });
    const pq = new THREE.PlaneBufferGeometry(1, 1); pq.rotateX(-Math.PI / 2);
    X.bandM = new THREE.MeshBasicMaterial({ map: band, transparent: true, depthWrite: false, opacity: .7 }); X.nb = k.bands('ZW').length;
    X.bands = new THREE.InstancedMesh(pq, X.bandM, X.nb); X.bands.renderOrder = 8; X.bands.frustumCulled = false; for (let i = 0; i < X.nb; i++) X.bands.setColorAt(i, new THREE.Color(1, 1, 1)); add(X.bands);
    X.o = new THREE.Object3D(); X.c = new THREE.Color(); X.pale = k.col('#fffdf6'); X.slate = k.col('#212c34');

    /* ---- loading dye: in the wells, then a front that runs ahead ---- */
    X.dyeM = new THREE.MeshBasicMaterial({ map: band, transparent: true, depthWrite: false }); X.dye = new THREE.InstancedMesh(pq, X.dyeM, 9); // 0 ladder purple, 1-4 bromophenol blue, 5-8 xylene cyanol
    for (let i = 0; i < 9; i++) X.dye.setColorAt(i, k.col(i === 0 ? '#6a3aa0' : i < 5 ? '#2447a8' : '#4aa9cc')); X.dye.renderOrder = 6; X.dye.frustumCulled = false; add(X.dye);
    X.wdM = k.clear('#2a4fb4', .82, .95); X.wdP = k.clear('#6a3aa0', .82, .95); X.wd = k.laneX.map((x, i) => { const m = new THREE.Mesh(k.rbox(WW - .3, WD - .2, WT - .24, .3, 1), i ? X.wdM : X.wdP); m.position.set(x, GH - WD / 2, ZW); m.renderOrder = 6; add(m); return m; });

    /* ---- pipette ---- */
    const P = X.pip = add(new THREE.Group()); const put = (g, m, r) => { const o = new THREE.Mesh(g, m); o.renderOrder = r; P.add(o); return o; };
    X.tl = put(k.lathe([[0, .02], [.27, .03], [.3, 1], [.36, 3], [.62, 7], [1.0, 13.4, 1], [0, 13.2]], 24), X.tlM = new THREE.MeshStandardMaterial({ roughness: .3 }), 0); X.cB = k.col('#2a4fb4'); X.cP = k.col('#6a3aa0');
    put(k.tipGeo(32), k.clear('#e9d9a6', .1, .35, { side: THREE.BackSide }), 24, P); put(k.tipGeo(32), k.clear('#f3e6bf', .14, .75), 25, P);
    const s = k.batch(); s.add(k.lathe([[2.2, 39], [2.55, 39.2], [2.62, 46], [2.7, 98]], 28), '#b3bcba'); s.add(k.lathe([[2.62, 98, 1], [3.6, 99], [3.6, 105], [6, 114], [8, 116], [8.6, 140]], 28), '#ccd3d0'); s.add(k.lathe([[8.1, 121], [8.7, 121.4], [8.8, 127], [8.3, 127.4]], 28), '#e3bf2c'); P.add(s.mesh(satin));

    /* ---- gas bubbles on the electrodes ---- */
    X.bub = new THREE.InstancedMesh(new THREE.IcosahedronBufferGeometry(.42, 1), k.clear('#ffffff', .45, .95), NB); X.bub.renderOrder = 13; X.bub.frustumCulled = false; T.add(X.bub);
    const r = k.rng(99); X.br = []; for (let i = 0; i < NB; i++) X.br.push([r(), r(), r(), r()]);
  }

  const runP = S => S.step < 11 ? 0 : S.step === 11 ? PCR.kit.ramp(S.p, .06, 1) : 1;   // no current before the lid is on

  function update(S) {
    const k = PCR.kit, st = S.step, p = S.p, read = st >= 12, run = runP(S), on = read ? k.ease(p, 0, .3) : 0, o = X.o, c = X.c;
    X.tank.visible = !read; X.lid.visible = st === 11; X.lid.position.y = 90 * (1 - k.ease(p, 0, .055)); X.uv.visible = read;
    for (const m of X.live) m.visible = !read;
    if (read) { if (X.phSex !== S.sex) { X.phSex = S.sex; k.gelPhoto(X.photo.ctx, 600, 700, S.sex); X.photo.needsUpdate = true; } X.photoM.color.setScalar(.03 + .97 * on * on); X.trayM.color.setScalar(.035 * on); c.copy(X.slate).multiplyScalar(1 - .97 * on); X.roomM.color.copy(c); }

    /* loading: the pipette visits the wells in lane order, .75 to .95 of each segment dispenses */
    let q = -1, i = 0; if (st === 10) { const f = Math.min(p * 5, 4.9999); i = Math.floor(f); q = p >= 1 ? 1 : f - i; }
    const show = q > .5; X.pip.visible = show;
    if (show) { X.tlM.color.copy(i ? X.cB : X.cP); const away = Math.max(1 - k.ease(q, .56, .74), k.ease(q, .955, 1)), tipY = GH - 1.4 + 1.0 * k.ramp(q, .75, .95); X.pip.position.set(k.laneX[i] + 10 * (1 - k.ease(q, .5, .68)), tipY + 30 * away, ZW); const left = 1 - k.ramp(q, .75, .95); X.tl.visible = left > .02; X.tl.scale.set(.96, Math.cbrt(left), .96); }
    for (let n = 0; n < 5; n++) {
      const a = st === 10 ? k.ramp(p * 5 - n, .75, .95) : st === 11 ? 1 - k.ease(run, .01, .07) : 0, m = X.wd[n]; m.visible = a > .01; m.scale.y = Math.max(a, .01); m.position.y = GH - WD + .1 + (WD - .2) * a / 2; // the dense dye fills the well from the bottom
    }
    for (let n = 0; n < 9; n++) { // the slow pale dye parts from the blue one as the run goes on
      const slow = n > 4, d = run > 0 ? k.ease(run, slow ? .03 : .01, slow ? .12 : .07) : 0, z = slow ? k.xcY(run) : PCR.gelY(k.dyeBp, run); o.rotation.set(0, 0, 0); o.position.set(k.laneX[slow ? n - 4 : n], slow ? 3.0 : 3.1, z); o.scale.set(d ? WW + 1.6 : 0, 1, d * (3.4 + (slow ? 2.4 : 3.2) * run)); o.updateMatrix(); X.dye.setMatrixAt(n, o.matrix);
    }
    X.dye.visible = run > 0 && !read; X.dye.instanceMatrix.needsUpdate = true; X.dyeM.opacity = .95 - .2 * run;

    /* DNA bands during the run: drawn as faint pale lines only to follow them, the eye cannot see them without UV */
    if (X.sex !== S.sex) { X.sex = S.sex; X.list = k.bands(S.sex); }
    X.bands.visible = run > 0 && !read; if (X.bands.visible) {
      for (let n = 0; n < X.nb; n++) {
        const B = X.list[n], smear = B[1] < 100, d = k.ease(run, .01, .1), v = smear || B[2] <= 0 ? 0 : d * (.55 + .45 * B[2]); o.rotation.set(0, 0, 0);
        o.position.set(k.laneX[B[0]], 3.2, PCR.gelY(B[1], run)); o.scale.set(v ? WW + .9 : 0, 1, B[3] * 1.75 * (1 + .25 * run) * v); o.updateMatrix(); X.bands.setMatrixAt(n, o.matrix); X.bands.setColorAt(n, X.pale);
      }
      X.bands.instanceMatrix.needsUpdate = X.bands.instanceColor.needsUpdate = true;
    }

    /* 2 H2 at the minus wire for every O2 at the plus wire */
    const bub = X.bub.visible = st === 11 && p > .065 && p < .999; if (bub) { for (let n = 0; n < NB; n++) { const b = X.br[n], neg = n < NB * 2 / 3, h = (b[1] + S.t * (.22 + .25 * b[2])) % 1; o.position.set((b[0] - .5) * 72, -10.5 + h * (BUF + 10.3), (neg ? -EZ : EZ) + (b[3] - .5) * 3.4 * h + .3 * Math.sin(S.t * 2 + n)); o.scale.setScalar((.5 + .7 * b[2]) * (.55 + .7 * h)); o.updateMatrix(); X.bub.setMatrixAt(n, o.matrix); } X.bub.instanceMatrix.needsUpdate = true; }
  }

  const vw = { target: [0, 0, 0], dist: 0, theta: 0, phi: 1, fitW: 10, fitH: 10 };
  function setV(x, y, z, th, ph, w, h) { vw.target[0] = x; vw.target[1] = y; vw.target[2] = z; vw.theta = th; vw.phi = ph; vw.fitW = w; vw.fitH = h; return vw; }
  function view(S) {
    const po = S.aspect < .9;
    if (S.step <= 10) return po ? setV(5, 8, -27, .14, .95, 76, 50) : setV(0, 9, -27, .26, 1.0, 74, 44);
    if (S.step === 11) return po ? setV(0, 0, 0, .1, .6, 104, 152) : setV(-4, 0, 2, .26, .72, 190, 132);
    return po ? setV(-1, 2, -2, 0, .06, 72, 84) : setV(-1, 2, -2, 0, .08, 90, 80);
  }
  const fo = [22, 2.6, 0];
  function focus(S) { fo[2] = S.step === 10 ? ZW + 6 : PCR.gelY(520, runP(S)); return fo; }
  const LB = {}, out = [];
  function lab(id, x, y, z, prio) { const l = LB[id] || (LB[id] = { id, pos: [0, 0, 0], show: true, prio: 1 }); l.pos[0] = x; l.pos[1] = y; l.pos[2] = z; l.prio = prio || 1; out.push(l); }
  const NAMES = ['g_ladder', 'g_m', 'g_f', 'g_n', 'g_s'];
  function labels(S) {
    out.length = 0; const k = PCR.kit, st = S.step; for (let i = 0; i < 5; i++) lab(NAMES[i], k.laneX[i], GH, ZW - 3.6);
    if (st === 10) { lab('g_well', k.laneX[4] + 3.4, GH, ZW + .6, 2); lab('g_neg', -34.4, 22, -PZ, 2); }
    if (st === 11) { lab('g_neg', -34.4, 22, -PZ); if (S.aspect < .9) lab('g_pos', 26, -9, EZ); else lab('g_pos', -34.4, 22, PZ); if (S.p > .05) lab('g_dye', k.laneX[4] + 3.8, 3.4, PCR.gelY(k.dyeBp, runP(S))); }
    if (st === 12) {
      if (S.p > .2) { lab('g_z', k.laneX[4] + 4.4, 3, PCR.gelY(593, 1)); if (S.sex === 'ZW') lab('g_w', k.laneX[4] + 4.4, 3, PCR.gelY(447, 1)); for (const n of [1000, 500, 100]) lab('bp' + n, k.laneX[0] - 4.6, 3, PCR.gelY(n, 1)); }
      if (S.p > .2) lab('g_shadow', k.laneX[3], 3, PCR.gelY(k.dyeBp, 1), 2);
      lab('g_neg', GW / 2 - 1.5, GH, -GL / 2 + 1, 2); lab('g_pos', GW / 2 - 1.5, GH, GL / 2 - 1, 2);
    }
    return out;
  }
  PCR.scenes.gel = { group, init, update, view, focus, labels, bg: '#212c34' };
})();
