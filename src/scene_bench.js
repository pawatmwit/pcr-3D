/* PCR in 3D: level 0, the lab bench (1 unit = 1 cm).
   This file also defines PCR.kit, the small modelling toolbox that scene_tube.js and scene_gel.js use at init. */
window.PCR = window.PCR || { scenes: {} };

/* ------------------------------------------------------------------ toolbox */
(function () {
  const kit = PCR.kit = {};
  const V2 = (x, y) => new THREE.Vector2(x, y);
  kit.c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  kit.ramp = (x, a, b) => kit.c01((x - a) / (b - a));               // linear 0..1 between a and b
  kit.ease = (x, a, b) => { x = kit.ramp(x, a, b); return x * x * (3 - 2 * x); };
  kit.mix = (a, b, t) => a + (b - a) * t;
  kit.col = hex => new THREE.Color(hex).convertSRGBToLinear();
  kit.rng = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /* Block temperature -> colour: cool blue, soft yellow, orange, red */
  const stops = [[4, '#4f93cf'], [25, '#8fb0b4'], [50, '#e6cc62'], [57, '#eec04a'], [72, '#e98a35'], [94, '#d63f2a']]
    .map(s => [s[0], kit.col(s[1])]);
  kit.tempColor = (T, out) => {
    let i = 0; while (i < stops.length - 2 && T > stops[i + 1][0]) i++;
    return out.copy(stops[i][1]).lerp(stops[i + 1][1], kit.ramp(T, stops[i][0], stops[i + 1][0]));
  };

  /* ---- materials ---- */
  kit.paint = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .62, metalness: 0 }, o));
  /* Clear plastic or liquid: nearly invisible face-on, more solid at the edges */
  kit.clear = (hex, face, rim, o) => {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color: kit.col(hex), roughness: .22, metalness: 0, transparent: true, depthWrite: false }, o));
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>',
        'float rimK=1.-abs(dot(normalize(vViewPosition),normal));' +
        'gl_FragColor.a=clamp(mix(' + face.toFixed(3) + ',' + rim.toFixed(3) + ',rimK*rimK)+reflectedLight.directSpecular.r*.8,0.,1.)*opacity;');
    };
    m.customProgramCacheKey = () => 'clear' + face.toFixed(3) + '_' + rim.toFixed(3);
    return m;
  };

  /* ---- geometry ---- */
  /* Box with true rounded edges and smooth normals */
  kit.rbox = (w, h, d, r, s) => {
    s = s || 2; r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
    const n = 2 * s + 1, g = new THREE.BoxBufferGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal;
    const H = [w / 2 - r, h / 2 - r, d / 2 - r], o = [0, 0, 0], b = [0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      const c = [P.getX(i), P.getY(i), P.getZ(i)];
      for (let k = 0; k < 3; k++) {
        const j = Math.round((c[k] + .5) * n);
        if (j <= s) { b[k] = -H[k]; o[k] = -Math.tan((1 - j / s) * Math.PI / 4); } else { b[k] = H[k]; o[k] = Math.tan((j - s - 1) / s * Math.PI / 4); }
      }
      const L = Math.hypot(o[0], o[1], o[2]) || 1;
      N.setXYZ(i, o[0] / L, o[1] / L, o[2] / L);
      P.setXYZ(i, b[0] + r * o[0] / L, b[1] + r * o[1] / L, b[2] + r * o[2] / L);
    }
    return g;
  };
  /* Lathe. Points [r, y] or [r, y, 1] where 1 marks a crisp edge */
  kit.lathe = (pts, seg, a0, a1) => {
    const L = []; pts.forEach((p, i) => { L.push(V2(Math.max(p[0], 0), p[1])); if (p[2] && i > 0 && i < pts.length - 1) L.push(V2(p[0], p[1])); });
    return new THREE.LatheBufferGeometry(L, seg || 24, a0 || 0, a1 || Math.PI * 2);
  };
  kit.cyl = (r0, r1, h, seg) => new THREE.CylinderBufferGeometry(r1, r0, h, seg || 16);   // r0 bottom, r1 top
  kit.rrect = (w, h, r, Cls) => {
    const s = new (Cls || THREE.Shape)(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };
  kit.hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  /* Average normals across soft edges, keep them split across sharp ones */
  kit.smooth = (g, deg) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('normal'); g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, map = new Map(), cos = Math.cos((deg || 40) * Math.PI / 180), n = P.count;
    const key = i => Math.round(P.getX(i) * 2e3) + '_' + Math.round(P.getY(i) * 2e3) + '_' + Math.round(P.getZ(i) * 2e3);
    const area = new Float32Array(n / 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let f = 0; f < n / 3; f++) { a.fromBufferAttribute(P, f * 3); b.fromBufferAttribute(P, f * 3 + 1).sub(a); c.fromBufferAttribute(P, f * 3 + 2).sub(a); area[f] = b.cross(c).length(); }
    const keys = []; for (let i = 0; i < n; i++) { const k = key(i); keys.push(k); const l = map.get(k); if (l) l.push(i); else map.set(k, [i]); }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = N.getX(i), y = N.getY(i), z = N.getZ(i); let X = 0, Y = 0, Z = 0;
      for (const j of map.get(keys[i])) { const u = N.getX(j), v = N.getY(j), w = N.getZ(j); if (u * x + v * y + w * z > cos) { const A = area[(j / 3) | 0]; X += u * A; Y += v * A; Z += w * A; } }
      const L = Math.hypot(X, Y, Z) || 1; out[i * 3] = X / L; out[i * 3 + 1] = Y / L; out[i * 3 + 2] = Z / L;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
  };
  /* Shape in (x, y) extruded along z, bevel included in the outer size, centred on z */
  kit.extrude = (shape, depth, bev, curve) => {
    bev = bev || 0;
    const g = new THREE.ExtrudeBufferGeometry(shape, { depth: Math.max(depth - 2 * bev, .001), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: curve || 8 });
    g.translate(0, 0, -depth / 2 + bev); return kit.smooth(g, 42);
  };
  /* Same, lying flat: shape is (x, -z), bottom at y = 0 */
  kit.slab = (shape, h, bev, curve) => { const g = kit.extrude(shape, h, bev, curve); g.rotateX(-Math.PI / 2); g.translate(0, h / 2, 0); return g; };
  /* Side profile [[z, y]...] extruded along x */
  kit.side = (pts, w, bev) => { const s = new THREE.Shape(pts.map(p => V2(-p[0], p[1]))); const g = kit.extrude(s, w, bev); g.rotateY(Math.PI / 2); return g; };
  kit.pipe = (pts, r, seg, rad) => new THREE.TubeBufferGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), seg || 40, r, rad || 8);

  /* Collects painted parts and joins them into one mesh */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), T = new THREE.Vector3(), Sc = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  kit.batch = () => {
    const parts = [];
    return {
      add(g, hex, p, r, s, ao) {            // ao = [y0, y1, strength]: darker toward y0
        E.set(...(r || [0, 0, 0])); Q.setFromEuler(E); T.set(...(p || [0, 0, 0])); if (typeof s === 'number') s = [s, s, s]; Sc.set(...(s || [1, 1, 1]));
        M.compose(T, Q, Sc); parts.push({ g, m: M.clone(), c: kit.col(hex || '#ffffff'), ao }); return this;
      },
      geo() {
        let nv = 0, ni = 0; for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
        const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, k = 0;
        for (const p of parts) {
          const a = p.g.attributes.position, n = p.g.attributes.normal; nm.getNormalMatrix(p.m);
          for (let i = 0; i < a.count; i++) {
            const j = (o + i) * 3;
            v.fromBufferAttribute(a, i).applyMatrix4(p.m); P[j] = v.x; P[j + 1] = v.y; P[j + 2] = v.z;
            const d = p.ao ? 1 - p.ao[2] * (1 - kit.ease(v.y, p.ao[0], p.ao[1])) : 1; C[j] = p.c.r * d; C[j + 1] = p.c.g * d; C[j + 2] = p.c.b * d;
            v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N[j] = v.x; N[j + 1] = v.y; N[j + 2] = v.z;
          }
          const n0 = p.g.index ? p.g.index.count : a.count; for (let i = 0; i < n0; i++) I[k++] = o + (p.g.index ? p.g.index.getX(i) : i);
          o += a.count;
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
      },
      mesh(mat, cast, recv) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = !!cast; m.receiveShadow = !!recv; return m; }
    };
  };

  /* ---- textures ---- */
  kit.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (draw) draw(x, w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.ctx = x; return t; };
  /* Soft contact shadows: list of [x, z, w, d, strength, round?] merged into one mesh */
  kit.blobs = (list, y, max) => {
    const tex = kit.canvas(128, 64, (x) => {
      const im = x.createImageData(128, 64);
      for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) {
        let a; if (i < 64) { const u = Math.min(i, 63 - i) / 16, w = Math.min(j, 63 - j) / 16; a = kit.ease(u, 0, 1) * kit.ease(w, 0, 1); }
        else { const r = Math.hypot(i - 95.5, j - 31.5) / 31; a = 1 - kit.ease(r, .3, 1); }
        im.data[(j * 128 + i) * 4 + 3] = a * 255;
      } x.putImageData(im, 0, 0);
    });
    const P = [], U = [], C = [], I = [];
    list.forEach((b, i) => { const [x, z, w, d, s, rd] = b, u = rd ? .5 : 0; P.push(x - w / 2, y, z + d / 2, x + w / 2, y, z + d / 2, x + w / 2, y, z - d / 2, x - w / 2, y, z - d / 2); U.push(u + .004, 0, u + .496, 0, u + .496, 1, u + .004, 1); for (let k = 0; k < 4; k++) C.push(0, 0, 0, s); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, opacity: max || 1, depthWrite: false })); m.renderOrder = -5; return m;
  };

  /* ---- the 0.2 mL PCR tube, in mm, tip of the cone at y = 0 ---- */
  const innerR = kit.innerR = y => {
    if (y <= 0) return 0;
    if (y < .85) return 1.02 * Math.sqrt(1 - Math.pow(1 - y / .85, 2) * .999);
    if (y < 12.2) return 1.02 + (y - .85) * .1535;
    return Math.min(2.76 + (y - 12.2) * .02, 2.86);
  };
  const vol = [0]; for (let i = 1; i <= 1700; i++) { const r = innerR((i - .5) * .01); vol.push(vol[i - 1] + Math.PI * r * r * .01); }
  kit.levelFor = uL => { let a = 0, b = 1700; if (uL <= 0) return 0; while (b - a > 1) { const m = (a + b) >> 1; if (vol[m] < uL) a = m; else b = m; } return (a + (uL - vol[a]) / (vol[b] - vol[a])) * .01; };
  kit.tubeBody = seg => {
    const o = [[0, -.32]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2 * .9; o.push([1.36 * Math.sin(a), .98 - 1.3 * Math.cos(a)]); }
    o.push([3.12, 12.3], [3.2, 13], [3.2, 15.6, 1], [3.6, 15.9, 1], [3.6, 17, 1], [3.45, 17.2, 1], [2.88, 17.2, 1]);
    for (let i = 14; i >= 0; i--) { const y = 17.1 * Math.pow(i / 14, 1.5); o.push([innerR(y), y]); }
    const b = kit.batch(); b.add(kit.lathe(o, seg)); b.add(kit.rbox(1.5, .34, 2.2, .15, 1), '', [-4.05, 16.7, 0]); return b.geo();
  };
  kit.capPivot = [-4.8, 17.15];              // hinge line, relative to the tube axis
  kit.tubeCap = seg => {                     // origin at the hinge
    const b = kit.batch(), x = 4.8, y = .08;
    b.add(kit.lathe([[0, 3.0], [2.35, 3.0, 1], [2.6, 2.8], [2.6, 1.35, 1], [3.4, 1.35, 1], [3.6, 1.15], [3.6, .2], [3.4, 0, 1], [2.78, 0, 1], [2.72, -1.9, 1], [2.3, -1.9, 1], [2.3, 2.4, 1], [0, 2.4]].reverse(), seg), '', [x, y, 0]);
    b.add(kit.rbox(1.5, .34, 2.2, .15, 1), '', [.7, .28, 0]); return b.geo();
  };
  /* Pipette tip in mm: opening at y = 0, 46 mm long */
  kit.tipGeo = seg => kit.lathe([[.26, 0], [.44, .02, 1], [.62, 3], [1.5, 17], [2.35, 34, 1], [2.75, 34.6], [2.95, 46, 1], [2.6, 46, 1], [2.3, 34], [1.2, 17], [.35, 3], [.26, 0]], seg);

  /* ---- gel facts shared by the bench, tube and gel scenes ---- */
  const Z0 = -28;                            // front edge of the wells, mm from the gel centre
  /* Position along the lane (mm, minus end negative) of a fragment at run progress p. Distance is linear in log10(bp) */
  PCR.gelY = (bp, p) => Z0 + kit.c01(p === undefined ? 1 : p) * (57 - 36.56 * (Math.log10(bp) - 2));
  kit.laneX = [-22, -11, 0, 11, 22];
  kit.ladder = [1517, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100];
  kit.dyeBp = 300;                           // bromophenol blue runs about here on the teaching lab's gel
  kit.xcY = p => Z0 + kit.c01(p) * .6 * (PCR.gelY(1517, 1) - Z0);   // xylene cyanol, the slow dye: 0.6 of the way to the 1517 band
  const LB = { 1517: .52, 1200: .42, 1000: 1, 900: .3, 800: .27, 700: .27, 600: .29, 500: .95, 400: .34, 300: .28, 200: .24, 100: .27 };
  /* [lane, bp, brightness, thickness mm] ; the two W bands of the sample come last */
  kit.bands = sex => {
    const b = kit.ladder.map(n => [0, n, LB[n], 1.15]);
    b.push([1, 593, .95, 1.5], [2, 593, .8, 1.45], [2, 447, .78, 1.45]);
    for (const l of [1, 2, 3, 4]) b.push([l, 86, l === 3 ? .19 : .13, 2.6]);
    b.push([4, 593, sex === 'ZW' ? .85 : .98, 1.5], [4, 447, sex === 'ZW' ? .8 : 0, 1.45]);
    return b;
  };
  /* The gel as the imager's camera records it: grey, white bands, dark patches where the loading dyes absorb the light.
     The canvas shows the whole 60 x 70 mm gel, wells at the top */
  kit.gelPhoto = (ctx, W, H, sex) => {
    const im = ctx.createImageData(W, H), sx = W / 60, sy = H / 70, bands = kit.bands(sex), rnd = kit.rng(4211), N = Math.ceil(80 * sy), prof = [], xp = [];
    for (let l = 0; l < 5; l++) { // brightness down each lane, and the shape across it
      const a = new Float32Array(N), b = new Float32Array(W); prof.push(a); xp.push(b);
      for (let i = 0; i < W; i++) { const d = Math.abs((i + .5) / sx - 30 - kit.laneX[l]); b[i] = (1 - kit.ease(d, 3.3, 4.1)) + .07 * Math.exp(-Math.pow(d / 5, 4)) * kit.ease(d, 3.3, 4.1); }
      for (const [bl, bp, br, th] of bands) { if (bl !== l || br <= 0) continue; const y0 = PCR.gelY(bp, 1) + 35;
        for (let j = 0; j < N; j++) { const d = (j + .5) / sy - y0; let v; if (bp < 100) v = 1.1 * Math.exp(-d * d / 5); else { const h = th / 2; v = 1.05 * (1 - kit.ease(Math.abs(d), h - .3, h + .5)) + .1 * Math.exp(-d * d / 3.4) + (d < 0 ? .19 * Math.exp(d / 2.1) : 0); } a[j] += br * v; } }
    }
    const box = (x, y, cx, cy, hw, hh, rr) => { const a = Math.max(Math.abs(x - cx) - hw + rr, 0), b = Math.max(Math.abs(y - cy) - hh + rr, 0); return Math.hypot(a, b) - rr; };
    const yB = PCR.gelY(kit.dyeBp, 1) + 35.2, yX = kit.xcY(1) + 35;
    for (let j = 0; j < H; j++) { const y = (j + .5) / sy;
      for (let i = 0; i < W; i++) {
        const x = (i + .5) / sx - 30; let v = .225 + .035 * Math.exp(-(x * x + (y - 30) * (y - 30)) / 900), dark = 0;
        if (x > -20) { dark = .93 * (1 - kit.ease(box(x, y, 5.5, yX, 21, 2.8, 2.6), -2.8, 2.2)); if (y > yX + 5) dark = .84 * (1 - kit.ease(box(x, y, 5.5, yB, 21.4, 3.7, 3.4), -3.6, 2)); }
        v *= 1 - dark;
        for (let l = 0; l < 5; l++) { const b = xp[l][i]; if (b < .004) continue; const u = (x - kit.laneX[l]) / 3.7, jf = Math.min(N - 2, Math.max(0, (y - .22 * u * u) * sy - .5)), jj = jf | 0; v += kit.mix(prof[l][jj], prof[l][jj + 1], jf - jj) * b * (1 - .55 * dark);
          const w = Math.abs(box(x, y, kit.laneX[l], 6, 3.7, .95, .4)); v += .1 * (1 - kit.ease(w, .08, .42)); if (box(x, y, kit.laneX[l], 6, 3.7, .95, .4) < 0) v -= .07; }
        v += (rnd() + rnd() - 1) * .022; const n = (j * W + i) * 4, g = Math.max(0, Math.min(255, v * 255)); im.data[n] = im.data[n + 1] = im.data[n + 2] = g; im.data[n + 3] = 255;
      } }
    ctx.putImageData(im, 0, 0); ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 9; i++) { const q = .1 + .12 * rnd(); ctx.fillRect(rnd() * W, rnd() * H, q * sx, q * sx); }
  };
})();

/* ------------------------------------------------------------------ the bench */
(function () {
  const group = new THREE.Group(), K = () => PCR.kit;
  const X = {};                              // everything update() needs
  const PURP = '#6a3aa0', BLUE = '#1b3fa8', CYAN = '#3a93ba', CREAM = '#f1e8d8', SLATE = '#3d4a52', STEEL = '#b6bfc1', RACK = '#7fc241', TEAL = '#2c9097';
  const TB = .15;                            // PCR tube drawn at 1.5x, reagent tubes at 1.4x real size
  const cyc = { x: 0, z: -4 };
  const REAG = [                             // order of pipetting, last one is the template DNA
    { id: 'water', c: '#8fc3e0', x: -4.9, z: -2.7, v: 35 }, { id: 'buffer', c: '#f3ead6', x: -1.65, z: -3.4, v: 5 }, { id: 'dntp', c: '#7ba84f', x: 1.65, z: -3.4, v: 5 },
    { id: 'primF', c: '#e8a13c', x: 4.9, z: -2.7, v: 1 }, { id: 'primR', c: '#c95277', x: -3.6, z: 2.1, v: 1 }, { id: 'taq', c: '#8f7ca8', x: 0, z: 2.9, v: 1 }, { id: 'dna', c: '#7f949d', x: 3.6, z: 2.1, v: 2 }];
  const BUCKET = [-37, 9], TUBE_Y = 6.4;
  const rackO = [-18.9, 18.8], hole = [rackO[0] - 1.8, rackO[1] - .6], rackTubeY = 3.7 - 15.6 * TB; // collar rests on the deck
  const blockTop = 12.6, blockTubeY = blockTop - 15.6 * TB, bl = 1.2;
  const slotX = cyc.x + (-.5) * bl, slotZ = cyc.z - 5 + 1.5 * bl;
  const tank = { x: 23, z: 14 }, GS = .128, gelTopY = 3.42;       // gel drawn 1.28x
  const sr = [31.3, 15.5];                   // small rack with the five samples
  const psu = { x: 20.3, z: -17 }, img = { x: 45.6, z: -12 }, tbe = [30.8, -3.6];
  const ladT = [31.3, 24.2], wire = [-38.6, 25.8];                                                // ladder tube, steel wire rack
  const LID = { on: [tank.x, 6.35, tank.z], off: [42.3, 1.95, tank.z] };                       // safety lid on the tank, or beside it
  /* four pipettes on the stand: colour code, resting counter, shaft radius */
  const PIP = [{ c: '#2f8a57', rest: '2.00', r: .23 }, { c: '#e3bf2c', rest: '15.0', r: .26 }, { c: '#df7f2a', rest: '039', r: .31 }, { c: '#2c5fae', rest: '0500', r: .43 }];
  const USE = [[2, '035'], [1, '05.0'], [1, '05.0'], [0, '1.00'], [0, '1.00'], [0, '1.00'], [0, '2.00']];  // pipette and setting for each reagent
  const home = [-23, 1.2, -15], slot = i => home[0] + (i - 1.5) * 4.4, OUT = 5, RY = 4;                // OUT: how far a pipette comes forward to leave its slot
  const wellZ = tank.z + (-28.6) * GS;
  const p0 = new Float32Array(3), pA = [0, 0, 0], pB = [0, 0, 0], pF = [0, 0, 0], tubeP = [0, 0, 0];

  function init() {
    const k = K(), add = m => (group.add(m), m);
    const matte = k.paint(), satin = k.paint({ roughness: .38 });
    const S = k.batch(), G = k.batch(), C = k.batch();       // S painted solids, G satin metal, C clear plastic

    /* lights */
    X.hemi = new THREE.HemisphereLight(k.col('#fdf3e6'), k.col('#66747f'), .56); add(X.hemi);
    const L = X.key = new THREE.DirectionalLight(k.col('#fff0dc'), .6); L.position.set(-34, 68, 44); L.target.position.set(3, 0, -2); add(L); add(L.target);
    L.castShadow = true; L.shadow.mapSize.set(1024, 1024); const sc = L.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 46; sc.bottom = -40; sc.near = 10; sc.far = 160; L.shadow.bias = -.0006; L.shadow.normalBias = .12; L.shadow.radius = 2.2;

    /* bench top: pale grey, blue edge tape, teal cabinet doors below */
    const top = k.batch(); top.add(k.rbox(112, 2.6, 64, .5, 3), '#c6cbd0', [4, -1.3, 0]); top.add(k.rbox(111.2, .06, 1.9, .02, 1), '#27518c', [4, .02, 30.2]); top.add(k.rbox(111.2, 1.1, 63, .3, 2), '#39434a', [4, -3, 0]);
    top.add(k.rbox(108, 15, 58, .4, 1), '#2b353b', [4, -11, 0], null, null, [-19, -4, .5]);
    for (let i = 0; i < 6; i++) { top.add(k.rbox(17.2, 13.4, .9, .35, 2), '#2c9097', [-41.2 + i * 18.1, -11, 29.2], null, null, [-19, -5, .55]); top.add(k.rbox(5, .5, .7, .2, 1), '#c9d0d0', [-41.2 + i * 18.1, -6.1, 29.8]); }
    add(top.mesh(k.paint({ roughness: .74 }), false, true));
    add(k.blobs([[4, 0, 176, 122, .55, 1]], -18.6));
    const con = [[BUCKET[0], BUCKET[1], 25, 25, .5, 1], [rackO[0], rackO[1], 19, 14, .4], [cyc.x, cyc.z, 30, 45, .55], [tank.x, tank.z, 14, 28, .4], [psu.x, psu.z, 18, 22, .5], [img.x, img.z - 2.4, 27, 37, .55], [-40, -14.5, 18, 14, .5], [home[0], home[2] - 4, 23, 14, .45], [sr[0], sr[1] + 1, 6.5, 11.6, .4], [ladT[0], ladT[1], 3.2, 3.2, .45, 1], [wire[0], wire[1], 16, 9, .3], [tbe[0], tbe[1], 10, 10, .45, 1]];
    add(k.blobs(con, .03, .8));

    /* ---- ice bucket ---- */
    const [bx, bz] = BUCKET;
    S.add(k.lathe([[0, .2], [7.6, .2], [8.2, .7], [9.45, 10.4, 1], [10.1, 10.6], [10.25, 11], [10.05, 11.4], [9.6, 11.5], [9.25, 11.3], [8.7, 7.6]], 48), '#5c8299', [bx, 0, bz], null, null, [0, 5, .35]);
    S.add(k.lathe([[8.95, 8.5], [0, 8.7]], 32), '#b9cfda', [bx, 0, bz]);
    for (const s of [-1, 1]) S.add(k.rbox(1.5, 1.1, 5, .45), '#4c7088', [bx + s * 10.3, 9.7, bz]);
    const rnd = k.rng(77), ice = new THREE.InstancedMesh(new THREE.DodecahedronBufferGeometry(.62, 0), new THREE.MeshStandardMaterial({ roughness: .3, flatShading: true, color: 0xffffff }), 330);
    const o = new THREE.Object3D(), cc = new THREE.Color(), i0 = k.col('#f4fafc'), i1 = k.col('#b4d3e3'); let n = 0;
    while (n < 330) {
      const a = rnd() * 6.283, r = 8.15 * Math.sqrt(rnd()), x = r * Math.cos(a), z = r * Math.sin(a); if (REAG.some(t => Math.hypot(t.x - x, t.z - z) < 1.25)) continue;
      const near = Math.min(...REAG.map(t => Math.hypot(t.x - x, t.z - z)));
      o.position.set(bx + x, 8.75 + .75 * rnd() * (1 - r / 14) - (near < 1.7 ? .25 : 0), bz + z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); const q = .6 + rnd() * .65; o.scale.set(q, q * (.6 + rnd() * .5), q); o.updateMatrix();
      ice.setMatrixAt(n, o.matrix); ice.setColorAt(n, cc.copy(i0).lerp(i1, Math.pow(rnd(), 1.6))); n++;
    }
    ice.receiveShadow = true; add(ice);

    /* reagent tubes standing in the ice: clear body, tinted liquid, coloured cap */
    const tubeG = k.lathe([[0, 0], [.18, .03], [.27, .16], [.68, 2.0], [.755, 2.5], [.76, 5.0, 1], [.9, 5.05, 1], [.9, 5.4, 1], [.68, 5.4, 1], [.67, 2.5], [.2, .2], [0, .12]], 20);
    const liqG = k.lathe([[0, .14], [.2, .2], [.64, 2.0], [.665, 2.5], [.665, 3.75, 1], [0, 3.7]], 18);
    X.caps = REAG.map((t, i) => {
      t.X = bx + t.x; t.Z = bz + t.z; C.add(tubeG, '#ffffff', [t.X, TUBE_Y, t.Z]); S.add(liqG, i === 0 ? '#b9dcee' : t.c, [t.X, TUBE_Y, t.Z]);
      const b = k.batch(); b.add(k.lathe([[0, .5], [.7, .5], [.92, .38], [.96, .1], [.94, 0, 1], [.66, 0, 1], [.62, -.5, 1], [0, -.5]].reverse(), 22), t.c, [0, 0, 1.05]); b.add(k.rbox(.5, .12, .5, .05, 1), t.c, [0, .06, .1]);
      const g = new THREE.Group(), m = b.mesh(satin, true, true); g.position.set(t.X, TUBE_Y + 5.42, t.Z - 1.05); g.add(m); add(g); return g;
    });

    /* ---- PCR tube rack: a deck on two ends, holes for 0.2 mL tubes ---- */
    const rs = k.rrect(15.4, 10.6, .8); for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) rs.holes.push(k.hole((i - 5.5) * 1.2, (j - 3.5) * 1.2, .5));
    S.add(k.slab(rs, .6, 0, 5), RACK, [rackO[0], 3.1, rackO[1]]);
    for (const s of [-1, 1]) { S.add(k.rbox(.6, 3.2, 10.4, .2), RACK, [rackO[0] + s * 7.35, 1.6, rackO[1]], null, null, [0, 2.6, .3]); S.add(k.rbox(15, 1.5, .4, .15, 1), RACK, [rackO[0], 2.4, rackO[1] + s * 5.05]); }
    S.add(k.rbox(15, .4, 10.4, .18), '#6aa634', [rackO[0], .25, rackO[1]], null, null, [0, .6, .1]);

    /* stainless wire rack for larger tubes */
    { const [wx, wz] = wire, rod = (len, p, ax) => G.add(k.cyl(.1, .1, len, 6), '#c3cacb', p, ax === 'x' ? [0, 0, Math.PI / 2] : ax === 'z' ? [Math.PI / 2, 0, 0] : null);
      for (const y of [.5, 3.2, 5.6]) { for (let i = 0; i < 4; i++) rod(12.6, [wx, y, wz + (i - 1.5) * 2], 'x'); for (let i = 0; i < 7; i++) rod(6.2, [wx + (i - 3) * 2.1, y - .16, wz], 'z'); }
      for (const a of [-6.3, 6.3]) for (const b of [-3, 3]) rod(5.9, [wx + a, 2.95, wz + b]); }

    /* ---- tip box ---- */
    const tx = -40, tz = -14.5;
    S.add(k.rbox(13, 5.6, 9.4, .7), '#3f86c6', [tx, 2.9, tz], null, null, [0, 4, .3]); S.add(k.rbox(12.2, .6, 8.6, .25), '#2f6ca6', [tx, 5.75, tz]);
    C.add(k.rbox(13, 3.4, 9.4, .7), '#ffffff', [tx, 9.6, tz - 6.4], [-1.75, 0, 0]);
    const tips = new THREE.InstancedMesh(k.lathe([[.17, -.6], [.24, .5, 1], [.31, .5, 1], [.33, 1.25, 1], [.24, 1.25, 1], [.2, .2]], 10), k.paint({ vertexColors: false, color: k.col('#a5d3ec'), roughness: .5 }), 95); n = 0;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { if (i === 11 && j === 7) continue; o.position.set(tx + (i - 5.5) * .92, 6.1, tz + (j - 3.5) * .92); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); tips.setMatrixAt(n++, o.matrix); }
    tips.castShadow = true; add(tips);

    /* ---- white acrylic pipette stand: slanted back plate, two rails with open slots ---- */
    const hx = home[0], hz = home[2], ACR = '#eef2f5';
    S.add(k.rbox(18.8, 23.6, .6, .15, 2), ACR, [hx, 11.7, hz - 2.95], [-.13, 0, 0], null, [0, 3, .2]); S.add(k.rbox(18.8, 21.4, .5, .15, 2), '#dfe1de', [hx, 10.5, hz - 6.2], [.2, 0, 0], null, [0, 4, .3]);
    for (const [y, w, back] of [[21, 1.06, 4.1], [11.75, .74, 2.9]]) {
      const q = new THREE.Shape(), W = 9.6, f = -.75; q.moveTo(-W, f); for (let i = 0; i < 4; i++) { const x = slot(i) - hx; q.lineTo(x - w, f); q.lineTo(x - w, 0); q.absarc(x, 0, w, Math.PI, 0, true); q.lineTo(x + w, f); } q.lineTo(W, f); q.lineTo(W, back); q.lineTo(-W, back); q.closePath();
      S.add(k.slab(q, .5, .06, 8), ACR, [hx, y, hz]);
    }

    /* ---- thermal cycler ---- */
    const cx = cyc.x, cz = cyc.z;
    const cy = [cx, 0, cz], DECK = 11.2, bz0 = cz - 5;                                              // recessed deck, centre of the block
    S.add(k.rbox(22.6, .9, 35, .2, 1), '#3b444a', [cx, .5, cz - 1.6]);
    S.add(k.side([[-20, .8], [-20, 9.8], [3.2, 9.8], [3.2, 12.4], [5.2, 12.4], [16.7, 4.5], [16.7, .8]], 24, .45), CREAM, cy, null, null, [.4, 5, .22]);
    const dk = k.rrect(24, 23.4, 1); dk.holes.push(k.rrect(21, 21.2, .9, THREE.Path)); S.add(k.slab(dk, 2.6, .25, 6), CREAM, [cx, 9.8, cz - 8.3]);
    const fl0 = k.rrect(21.02, 21.22, .9), bh = new THREE.Path(); bh.setFromPoints([[-7.5, -8.4], [-7.5, 1.8], [7.5, 1.8], [7.5, -8.4]].map(p => new THREE.Vector2(p[0], p[1]))); fl0.holes.push(bh); S.add(k.slab(fl0, DECK - 9.8, 0, 6), '#e6dccb', [cx, 9.8, cz - 8.3]);
    const tf = k.rrect(17.4, 12.8, .9); tf.holes.push(k.rrect(15.2, 10.4, .35, THREE.Path)); S.add(k.slab(tf, blockTop + .12 - DECK, .14, 6), TEAL, [cx, DECK, bz0]);     // frame around the block
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) S.add(k.rbox(.2, .4, 10, .09, 1), '#a59c8b', [cx + s * 11.98, 3 + i * .95, cz - 12]);
    const HY = blockTop + 1.5, HZ = -12.5; for (const s of [-1, 1]) S.add(k.rbox(1.1, 4, 3, .4), CREAM, [cx + s * 9.45, 12.7, cz + HZ - .1]);                              // hinge posts
    // sloping front panel: ca = its tilt, pan(u, v, l) = a point on it
    const ca = -.9687, pan = X.pan = (u, v, l) => [cx + u, 8.45 + v * Math.cos(ca) - l * Math.sin(ca), cz + 10.95 + v * Math.sin(ca) + l * Math.cos(ca)];

    // sample block, 8 x 12 wells
    const bs = k.rrect(15.2, 10.4, .35); for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) bs.holes.push(k.hole((i - 5.5) * bl, (j - 3.5) * bl, .5));
    const blockB = k.batch(); blockB.add(k.slab(bs, .8, 0, 6), '#c9cfd0', [cx, blockTop - .8, cz - 5]); X.block = add(blockB.mesh(k.paint({ roughness: .4 }), false, true));
    const cup = k.lathe([[.5, 0], [.485, -.4], [.2, -2.3], [0, -2.4]], 12); const cups = new THREE.InstancedMesh(cup, new THREE.MeshStandardMaterial({ color: k.col('#737d80'), roughness: .6, side: THREE.DoubleSide }), 96); n = 0;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { o.position.set(cx + (i - 5.5) * bl, blockTop - .02, cz - 5 + (j - 3.5) * bl); o.updateMatrix(); cups.setMatrixAt(n++, o.matrix); } add(cups); cups.receiveShadow = true;

    // lid, hinged at the back
    const lid = X.lid = new THREE.Group(); lid.position.set(cx, HY, cz + HZ); add(lid);           // origin on the hinge line; underside at y = -1
    const l = k.batch(), BLKF = '#1d2327';
    l.add(k.rbox(17.6, 5.6, 13.4, 1.2, 4), CREAM, [0, 2.4, 7.5]);
    const sf = k.rrect(17, 12.8, 1); sf.holes.push(k.rrect(15.4, 11.2, .5, THREE.Path)); l.add(k.slab(sf, .8, .18, 6), BLKF, [0, -1, 7.5]);                                 // sealing frame
    l.add(k.rbox(15.5, .3, 11.3, .05, 1), '#0f1315', [0, -.45, 7.5]);                                                                                                       // heating plate
    const tri = [[0, 2.3], [-2.35, -1.75], [2.35, -1.75]], ws = new THREE.Shape(tri.map(p => new THREE.Vector2(p[0], p[1]))); ws.holes.push(new THREE.Path(tri.map(p => new THREE.Vector2(p[0] * .78, (p[1] + .4) * .78 - .4)).reverse()));
    const wg = new THREE.ShapeBufferGeometry(ws); l.add(wg, '#f1efe8', [0, -.615, 7.6], [Math.PI / 2, 0, 0]);
    for (const x of [-.55, 0, .55]) { const wv = new THREE.Shape(), a = [], b = []; for (let i = 0; i <= 10; i++) { const y = -1.15 + i * .15, d = .13 * Math.sin(i / 10 * 6.283); a.push(new THREE.Vector2(x + d - .075, y)); b.unshift(new THREE.Vector2(x + d + .075, y)); } wv.setFromPoints(a.concat(b)); l.add(new THREE.ShapeBufferGeometry(wv), '#f1efe8', [0, -.615, 7.6], [Math.PI / 2, 0, 0]); }
    for (const s of [-1, 1]) { l.add(k.rbox(1, 3.2, 5.6, .45), CREAM, [s * 9.4, .9, 1.3]); l.add(k.cyl(.75, .75, .3, 18), SLATE, [s * 9.98, 0, 0], [0, 0, Math.PI / 2]); }
    lid.add(l.mesh(satin, true, true));
    const hd = X.handle = new THREE.Group(), hb0 = k.batch(); hd.position.set(0, 3.2, 5); lid.add(hd);                                                                     // wide pull-down handle
    for (const s of [-1, 1]) { hb0.add(k.rbox(.85, 1.5, 10.4, .38), CREAM, [s * 9.35, .2, 4.6]); hb0.add(k.cyl(.95, .95, .3, 20), SLATE, [s * 9.85, 0, 0], [0, 0, Math.PI / 2]); }
    hb0.add(k.rbox(19.5, .7, 5.4, .3), TEAL, [0, 2.5, 7.3]); hb0.add(k.rbox(19.5, 2.9, .8, .36), TEAL, [0, 1.45, 9.75]); hd.add(hb0.mesh(satin, true, true));

    // glowing seam between lid and body
    const seamS = k.rrect(16.9, 12.5, .9); seamS.holes.push(k.rrect(15.9, 11.4, .5, THREE.Path)); X.seamMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    X.seam = add(new THREE.Mesh(k.slab(seamS, .3, 0, 5), X.seamMat)); X.seam.position.set(cx, blockTop + .16, bz0);
    const halo = k.canvas(64, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.42, 'rgba(255,255,255,.75)'); g.addColorStop(.58, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(.16, '#000'); e.addColorStop(.84, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'destination-in'; c.fillStyle = e; c.fillRect(0, 0, w, h); });
    X.haloMat = new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false });
    const hg = new THREE.PlaneBufferGeometry(1, 1), hb = [[0, 1.82, 15.2, 0], [-8.87, -5, 10.8, -Math.PI / 2], [8.87, -5, 10.8, Math.PI / 2]].map(h => { const g = hg.clone(); g.scale(h[2], 2.5, 1); g.rotateY(h[3]); g.translate(cx + h[0], blockTop + .4, cz + h[1]); return g; });
    X.halos = new THREE.Group(); hb.forEach(g => X.halos.add(new THREE.Mesh(g, X.haloMat))); add(X.halos);

    // displays: one canvas shared by the cycler screen, the power supply and the pipette counter
    X.tex = k.canvas(512, 512); X.tex.minFilter = THREE.LinearFilter; X.tex.generateMipmaps = false;
    const scr = new THREE.MeshBasicMaterial({ map: X.tex });
    const quad = (w, h, u0, v0, u1, v1) => { const g = new THREE.PlaneBufferGeometry(w, h), u = g.attributes.uv; u.setXY(0, u0, 1 - v0); u.setXY(1, u1, 1 - v0); u.setXY(2, u0, 1 - v1); u.setXY(3, u1, 1 - v1); return g; };
    const sg = quad(12.6, 7.88, 0, 0, 1, .625); sg.rotateX(ca); sg.translate(...pan(0, -.3, .1));
    const rg = k.rrect(14.6, 9.9, .8); rg.holes.push(k.rrect(12.7, 7.98, .3, THREE.Path)); S.add(k.slab(rg, .35, .14, 6), '#2b343a', pan(0, -.3, -.05), [ca + Math.PI / 2, 0, 0]);
    X.led = add(new THREE.Mesh(k.rbox(1.5, .34, .2, .09, 1), new THREE.MeshBasicMaterial())); X.led.position.set(...pan(6.2, 5.6, .04)); X.led.rotation.x = ca;
    /* power supply: low box, sloping front panel. on(u, v, l) = a point on that panel */
    const pa = -.82, ps0 = [6.1, 5.35], on = (u, v, l) => [psu.x + u, ps0[1] + v * Math.cos(pa) - l * Math.sin(pa), psu.z + ps0[0] + v * Math.sin(pa) + l * Math.cos(pa)];
    const ps = quad(3.9, 1.74, 0, .65, .5, .87); ps.rotateX(pa); ps.translate(...on(-1.9, .75, .27));
    const lb = new THREE.CylinderBufferGeometry(3.4, 3.4, 3.4, 14, 1, true, -.72, 1.44); { const u = lb.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .73 + .25 * u.getX(i), .1 + .24 * u.getY(i)); } lb.translate(tbe[0], 5.6, tbe[1]); const l2 = new THREE.CylinderBufferGeometry(.79, .79, 1.7, 14, 1, true, -.95, 1.9); { const u = l2.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .505 + .2 * u.getX(i), .15 + .196 * u.getY(i)); } l2.translate(ladT[0], 3.45, ladT[1]);   // paper label
    const q3 = [sg, ps, lb, l2].map(g => new THREE.Mesh(g, scr)); q3.forEach(add);
    S.add(k.side([[-8.4, .7], [-8.4, 6.6], [-7.6, 7.4], [3.6, 7.4], [8.2, 3.1], [8.2, .7]], 14, .45), '#ebe8df', [psu.x, 0, psu.z], null, null, [.4, 3, .2]);
    S.add(k.rbox(12.4, .5, 14, .2, 1), '#3b444a', [psu.x, .4, psu.z]);
    S.add(k.rbox(4.6, 2.5, .3, .13, 2), '#14181a', on(-1.9, .75, .1), [pa, 0, 0]);
    for (let i = 0; i < 3; i++) S.add(k.rbox(1.25, .72, .3, .13, 1), i ? '#c9ccc8' : '#d9845a', on(-3.5 + i * 1.6, -1.45, .15), [pa, 0, 0]);
    for (const v of [1.3, .2]) S.add(k.rbox(.8, .72, .3, .13, 1), '#c9ccc8', on(-5.3, v, .15), [pa, 0, 0]);
    for (const [u, c] of [[2.7, '#23292d'], [4.6, '#c2402f']]) for (const v of [1.2, -.9]) S.add(k.lathe([[.62, 0], [.62, .45, 1], [.3, .45, 1], [.27, .1], [0, .1]], 18), c, on(u, v, .1), [pa + Math.PI / 2, 0, 0]);
    X.vdot = add(new THREE.Mesh(new THREE.SphereBufferGeometry(.17, 10, 8), new THREE.MeshBasicMaterial())); X.vdot.position.set(...on(.95, 1.35, .2));
    const JB = on(2.7, 1.2, .1), JR = on(4.6, 1.2, .1);
    for (const [j, c] of [[JB, '#23292d'], [JR, '#c2402f']]) S.add(k.lathe([[.4, .2], [.42, 1.5], [.3, 2.2, 1], [0, 2.2]], 14), c, j, [pa + Math.PI / 2, 0, 0]);
    const end = j => [[j[0], j[1] + 1.5, j[2] + 1.9], [j[0], j[1] + 1.3, j[2] + 1.45]];                 // cable enters the plug

    /* ---- gel tank: clear box, raised platform, a deep buffer reservoir at each end ---- */
    const T = k.batch(), tz0 = tank.z, HL = 12.6, EZ = 9.6, RED = '#c2402f', BLK = '#23292d';
    S.add(k.rbox(13.4, .07, 12.2, .02, 1), '#1c2124', [tank.x, .06, tz0 - .7]);                          // dark strip under the platform shows up the wells
    T.add(k.rbox(11.4, .35, 2 * HL, .15), '', [tank.x, .32, tz0]);
    for (const s of [-1, 1]) { T.add(k.rbox(.4, 5.9, 2 * HL, .18), '', [tank.x + s * 5.6, 3.1, tz0]); T.add(k.rbox(11.4, 5.9, .4, .18), '', [tank.x, 3.1, tz0 + s * (HL - .2)]); T.add(k.rbox(10.6, 2.1, .3, .1, 1), '', [tank.x, 1.4, tz0 + s * 5.5]); T.add(k.rbox(.22, .95, 74 * GS, .1, 1), '', [tank.x + s * 31.6 * GS, 3.05, tz0]); }
    T.add(k.rbox(10.8, .3, 11.2, .1, 1), '', [tank.x, 2.38, tz0]); T.add(k.rbox(66 * GS, .16, 74 * GS, .07, 1), '', [tank.x, 2.62, tz0]);  // platform, UV tray
    for (const [s, c] of [[-1, BLK], [1, RED]]) {
      S.add(k.rbox(10.4, .55, .3, .1, 1), c, [tank.x, 1.0, tz0 + s * EZ]); S.add(k.rbox(.35, 4.4, .5, .12, 1), c, [tank.x - 5.1, 3, tz0 + s * EZ]);
      S.add(k.lathe([[0, 3.6], [.62, 3.6], [.78, 3.8], [.8, 6.1], [.62, 6.1, 1], [.55, 5], [0, 5]], 20), c, [tank.x - 4.5, 0, tz0 + s * 11.2]); G.add(k.cyl(.13, .1, 1.1, 8), '#d9b45c', [tank.x - 4.5, 5.55, tz0 + s * 11.2]);
    }
    const buf = X.buffer = add(new THREE.Mesh(k.rbox(10.8, 3.4, 2 * HL - .9, .1, 1), k.clear('#86c3d4', .14, .5))); buf.position.set(tank.x, 2.2, tz0); buf.renderOrder = 3;
    X.gel = new THREE.Group(); X.gel.position.set(tank.x, 0, tz0); add(X.gel);
    const gs = k.batch(); gs.add(k.rbox(60 * GS, .62, 70 * GS, .1, 1), '#ffffff', [0, gelTopY - .33, 0]); const gelM = k.clear('#e4ece9', .5, .8), gm = gs.mesh(gelM); gm.renderOrder = 1; X.gel.add(gm);
    const wm = new THREE.MeshBasicMaterial({ color: k.col('#41565f'), transparent: true, opacity: .6, depthWrite: false }), wq = k.batch(), up = new THREE.PlaneBufferGeometry(1, 1); up.rotateX(-Math.PI / 2);
    for (const x of k.laneX) wq.add(up, '', [x * GS, gelTopY, -29 * GS], null, [7.4 * GS, 1, 1.9 * GS]); const wq1 = wq.mesh(wm); wq1.renderOrder = 2; X.gel.add(wq1);
    X.dyeMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); X.dye = new THREE.InstancedMesh(up, X.dyeMat, 9); X.dye.renderOrder = 2.5; X.dye.frustumCulled = false; X.gel.add(X.dye);
    for (let i = 0; i < 9; i++) X.dye.setColorAt(i, k.col(i === 0 ? PURP : i < 5 ? BLUE : CYAN));
    const tk = T.mesh(k.clear('#dcecf0', .08, .75)); tk.renderOrder = 7; add(tk);

    /* safety lid: it carries both leads, so the tank is only live when the lid is on */
    const LG = X.tankLid = add(new THREE.Group()), lc = k.batch(), lp = k.batch();
    lc.add(k.rbox(12.4, .35, 26.2, .15), '', [0, .3, 0]); for (const s of [-1, 1]) { lc.add(k.rbox(.35, 1.7, 26.2, .14, 1), '', [s * 6.05, -.7, 0]); lc.add(k.rbox(12.4, 1.7, .35, .14, 1), '', [0, -.7, s * 12.95]); }
    for (const [s, c] of [[-1, BLK], [1, RED]]) { lp.add(k.cyl(.95, .85, 1.7, 20), '#1f5a42', [-4.5, 1.25, s * 11.2]); lp.add(k.lathe([[.5, 0], [.5, 1.1], [.3, 2.2, 1], [0, 2.2]], 16), c, [-4.5, 2.1, s * 11.2]); }
    LG.add(lp.mesh(matte, true)); const lcm = lc.mesh(k.clear('#dfeef2', .07, .85)); lcm.renderOrder = 8; LG.add(lcm);
    /* leads: eight points each, for the lid on the tank and beside it. The first three follow the lid */
    const zb = tz0 - 11.2, zr = tz0 + 11.2, up3 = [[-4.5, 4.1], [-5.0, 5.6], [-6.6, 5.0]];
    X.leads = [
      { c: BLK, z: [zb, zb - .5, zb - 1.6], on: [[14.6, 4.2, -1.2], [15.6, 1.3, -4], [19.5, .9, -5.6]], off: [[34.6, 1.4, 1.6], [31.4, .4, 2.0], [26.6, .5, -1.4]], end: end(JB) },
      { c: RED, z: [zr, zr - .4, zr - 1.8], on: [[14.1, 1.6, 17], [13.9, .4, 7], [18.5, .5, -2.6]], off: [[34.7, 1.4, 19], [34.6, .4, 9], [30.2, .4, 3.0]], end: end(JR) }];
    X.leads.forEach(L => { L.m = add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: k.col(L.c), roughness: .5 }))); L.m.castShadow = true; L.m.frustumCulled = false; });
    X.setLid = t => { // t = 0 beside the tank, 1 on it
      const h = Math.sin(Math.PI * k.ease(t, 0, 1)) * 5.5, m = k.ease(t, .12, .85), v = k.ease(t, .5, 1), P = [k.mix(LID.off[0], LID.on[0], m), k.mix(LID.off[1], LID.on[1], v) + h, tank.z]; LG.position.set(P[0], P[1], P[2]);
      for (const L of X.leads) { const pts = up3.map((q, i) => [P[0] + q[0], P[1] + q[1], L.z[i]]).concat(L.on.map((q, i) => q.map((a, j) => k.mix(L.off[i][j], a, m) + (j === 1 ? h * .5 * (1 - i * .4) : 0))), L.end); L.m.geometry.dispose(); L.m.geometry = k.pipe(pts, .23, 72, 7); }
    };
    X.bub = new THREE.InstancedMesh(new THREE.IcosahedronBufferGeometry(.09, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40); X.bubR = []; for (let i = 0; i < 40; i++) X.bubR.push([rnd(), rnd(), rnd()]); add(X.bub); X.bub.frustumCulled = false;

    /* 1x TBE: glass bottle, blue screw cap */
    C.add(k.lathe([[0, .1], [3.1, .1], [3.35, .4], [3.35, 9.2], [2.9, 10.6], [1.75, 11.9], [1.65, 12.6]], 32), '#ffffff', [tbe[0], 0, tbe[1]]);
    S.add(k.lathe([[2.0, 12.1, 1], [2.05, 12.2], [2.05, 13.9], [1.85, 14.15], [0, 14.2]], 32), '#2456a8', [tbe[0], 0, tbe[1]]); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; S.add(new THREE.BoxBufferGeometry(.16, 1.45, .16), '#2456a8', [tbe[0] + 2.06 * Math.sin(a), 13.1, tbe[1] + 2.06 * Math.cos(a)], [0, a, 0]); }
    const tl = new THREE.Mesh(k.lathe([[0, .25], [3.0, .25], [3.2, .5], [3.2, 8.4, 1], [0, 8.35]], 32), k.clear('#b9dbe4', .3, .55)); tl.position.set(tbe[0], 0, tbe[1]); tl.renderOrder = 3.5; add(tl);

    /* the four samples beside the tank */
    const s4 = sr[1] + 1, ss = k.rrect(3.6, 8.8, .7); for (let i = 0; i < 4; i++) ss.holes.push(k.hole(0, (i - 1.5) * 2, .51));
    S.add(k.slab(ss, .6, .1, 6), RACK, [sr[0], 3.1, s4]); for (const s of [-1, 1]) S.add(k.rbox(3.4, 3.2, .7, .25), RACK, [sr[0], 1.6, s4 + s * 3.9], null, null, [0, 2.6, .3]); S.add(k.rbox(3.4, .4, 8.4, .18), '#6aa634', [sr[0], .25, s4]);

    /* 100 bp ladder: small screw-cap tube with white cap, already mixed with purple dye */
    C.add(k.lathe([[.66, 0], [.74, .06], [.77, .5], [.77, 4.7], [.84, 4.75, 1], [.84, 5.0, 1], [.66, 5.05, 1], [.66, 5.6, 1], [.56, 5.6, 1], [.6, 4.6], [.6, 2.2], [.16, .7], [0, .6]], 24), '#ffffff', [ladT[0], 0, ladT[1]]);
    S.add(k.lathe([[0, .64], [.16, .72], [.57, 2.2], [.58, 2.5, 1], [0, 2.46]], 20), PURP, [ladT[0], 0, ladT[1]]);
    const lcb = k.batch(); lcb.add(k.lathe([[.68, 0], [.86, .02], [.88, .15], [.88, 1.15], [.78, 1.3], [0, 1.32]], 26), '#f3f3ef'); lcb.add(k.lathe([[0, .9], [.66, .9], [.68, 0]].reverse(), 26), '#dadcda'); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; lcb.add(new THREE.BoxBufferGeometry(.08, .95, .08), '#e4e5e1', [.89 * Math.sin(a), .62, .89 * Math.cos(a)], [0, a, 0]); }
    X.ladCap = add(lcb.mesh(matte, true, true));

    /* ---- gel imager: white bench-top box, tilted dark touchscreen, wide pull-out tray ---- */
    const ix = img.x, iz = img.z, WHT = '#e9ebec', ia = -.482, face2 = (u, v, l) => [ix + u, 18.9 + v * Math.cos(ia) - l * Math.sin(ia), iz + 7.2 + v * Math.sin(ia) + l * Math.cos(ia)];
    for (const s of [-1, 1]) S.add(k.side([[-18, .7], [-18, 26.4], [-16.6, 27.8], [1.6, 28.8], [3.3, 27.9], [12.9, 9], [12.9, .7]], 1.3, .4), WHT, [ix + s * 10.4, 0, iz], null, null, [.4, 6, .2]);
    S.add(k.side([[-17.4, 8.4], [-17.4, 27.2], [2, 28.3], [12.1, 9], [12.1, 8.4]], 19.8, .3), '#4b555b', [ix, 0, iz]);
    for (let i = 0; i < 6; i++) S.add(k.rbox(12, .16, .5, .07, 1), '#2b343a', [ix, 27.36 + i * .068, iz - 14.5 + i * 1.2], [-.057, 0, 0]);
    S.add(k.rbox(20, 8.4, .8, .2, 1), WHT, [ix, 4.6, iz - 17.4]); S.add(k.rbox(19.6, .5, 30, .1, 1), '#2b343a', [ix, .8, iz - 2.5]);
    S.add(k.rbox(19.4, 19.6, .5, .22, 2), '#15191c', face2(0, .3, .05), [ia, 0, 0]);
    X.scrI = k.canvas(512, 480, drawIdle); X.scrM = new THREE.MeshBasicMaterial({ map: X.scrI }); const si = add(new THREE.Mesh(new THREE.PlaneBufferGeometry(16.8, 15.75), X.scrM)); si.position.set(...face2(0, .7, .32)); si.rotation.x = ia;
    X.photo = k.canvas(360, 420); X.photoMat = new THREE.MeshBasicMaterial({ map: X.photo, transparent: true }); X.gelImg = add(new THREE.Mesh(new THREE.PlaneBufferGeometry(11.7, 13.65), X.photoMat)); X.imgC = face2(-1.75, .7, .36); X.gelImg.position.set(...X.imgC); X.gelImg.rotation.x = ia;
    /* the tray */
    const D = X.drawer = add(new THREE.Group()), db = k.batch(); D.position.set(ix, 0, iz);
    db.add(k.rbox(18.8, 3.2, 24, .3, 2), '#22292d', [0, 3.6, .1]); db.add(k.rbox(17.6, .3, 22.4, .12, 1), '#2f383d', [0, 5.2, .3]); db.add(k.rbox(13.8, .12, 14.6, .05, 1), '#0f1315', [0, 5.38, 1.6]);
    db.add(k.rbox(19.3, 6.9, 1.2, .35, 3), WHT, [0, 4.75, 12.7]); db.add(k.rbox(8.4, 1.1, .3, .14, 1), '#2b343a', [0, 6.6, 13.25]); db.add(k.rbox(7.2, .35, .7, .15, 1), WHT, [0, 7.0, 13.4]);
    D.add(db.mesh(satin, true, true));
    const dg = X.gelD = new THREE.Group(), g2 = new THREE.Mesh(gm.geometry, gelM), w2 = new THREE.Mesh(wq1.geometry, wm), t2 = k.batch(); dg.position.set(0, 5.62 - gelTopY + .62, 1.6); D.add(dg);
    t2.add(k.rbox(66 * GS, .16, 74 * GS, .07, 1), '', [0, gelTopY - .72, 0]); for (const s of [-1, 1]) t2.add(k.rbox(.22, .95, 74 * GS, .1, 1), '', [s * 31.6 * GS, gelTopY - .35, 0]);
    const t3 = t2.mesh(k.clear('#dcecf0', .1, .55)); t3.renderOrder = 6; g2.renderOrder = 1; w2.renderOrder = 2; const dd = k.batch(); for (const x of k.laneX) { dd.add(up, x === k.laneX[0] ? PURP : BLUE, [x * GS, gelTopY + .02, PCR.gelY(k.dyeBp, 1) * GS], null, [7.2 * GS, 1, 3 * GS]); if (x !== k.laneX[0]) dd.add(up, CYAN, [x * GS, gelTopY + .02, k.xcY(1) * GS], null, [7.2 * GS, 1, 3 * GS]); } const d2 = dd.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .75, depthWrite: false })); d2.renderOrder = 2.5; dg.add(g2, w2, d2, t3);

    /* finish the static batches */
    add(S.mesh(matte, true, true)); add(G.mesh(satin, true, true)); const cm = C.mesh(k.clear('#e6f1f4', .16, .7)); cm.renderOrder = 4; add(cm);

    /* ---- PCR tubes ---- */
    const plastic = k.clear('#f4f8f8', .3, .95), bodyG = k.tubeBody(22), capG = k.tubeCap(22);
    const mk = () => { const g = new THREE.Group(); g.scale.setScalar(TB); g.rotation.y = -Math.PI / 2; const b = new THREE.Mesh(bodyG, plastic), c = new THREE.Mesh(capG, plastic); b.renderOrder = c.renderOrder = 5; b.castShadow = c.castShadow = true; c.position.set(k.capPivot[0], k.capPivot[1], 0); g.add(b, c); g.cap = c; return g; };
    X.tube = add(mk());
    const lv = []; for (let i = 0; i <= 10; i++) lv.push([k.innerR(i / 10 * 8.2) * .98, i / 10 * 8.2 + .02]); lv.push([lv[10][0], 8.22, 1], [0, 8.1]);
    X.liqMat = new THREE.MeshStandardMaterial({ color: k.col('#9ccbe0'), roughness: .3 }); X.liq = new THREE.Mesh(k.lathe(lv, 18), X.liqMat); X.tube.add(X.liq);
    const four = k.batch(), fl = k.batch(); // M+, F+ and N, mixed with blue loading dye: hinge to the right, caps are instanced
    for (let i = 1; i < 4; i++) { const pos = [sr[0], rackTubeY, sr[1] + (i - 2) * 2]; four.add(bodyG, '', pos, [0, Math.PI, 0], TB); fl.add(X.liq.geometry, '#4a6fc0', pos, null, [TB, TB * .8, TB]); }
    const fm = four.mesh(plastic, true); fm.renderOrder = 5; add(fm); add(fl.mesh(matte));
    X.caps4 = new THREE.InstancedMesh(capG, plastic, 3); X.caps4.renderOrder = 5; X.caps4.frustumCulled = false; add(X.caps4);

    /* ---- four micropipettes, origin at the end of the tip ---- */
    const GREY = '#ccd3d0', G2 = '#b3bcba'; X.dig = k.canvas(256, 256); X.dig.minFilter = THREE.LinearFilter; X.dig.generateMipmaps = false; const digM = new THREE.MeshBasicMaterial({ map: X.dig });
    X.pips = PIP.map((t, i) => {
      const g = new THREE.Group(), b = k.batch(), r = t.r; add(g);
      b.add(k.lathe([[0, 4.1], [.17, 4.1], [.21, 5.05, 1], [r, 5.15], [r + .05, 10.4, 1], [r + .13, 10.5], [r + .13, 11.1], [.66, 12.1]], 18), G2);
      b.add(k.lathe([[.6, 11.7, 1], [.78, 11.9], [.86, 12.7], [.88, 16], [.94, 19.5], [.95, 21.2], [.8, 22.1], [.5, 22.3]], 26), GREY, null, null, [1, 1, 1.14]);
      b.add(k.lathe([[.86, 12.75], [.905, 12.8], [.91, 13.35], [.87, 13.4]], 26), t.c, null, null, [1.01, 1, 1.15]);
      b.add(k.rbox(.96, 3.3, .3, .14, 2), t.c, [0, 17.2, .96], [.025, 0, 0]);
      b.add(k.rbox(.62, .32, 1.5, .14, 2), G2, [0, 20.95, -1.55]); b.add(k.rbox(.62, .9, .34, .14, 2), G2, [0, 20.75, -2.3]);      // finger hook
      b.add(k.lathe([[.3, 22.9], [.3, 24, 1], [.5, 21.9]].slice(0, 2), 12), G2); g.add(b.mesh(satin, true, true));
      const pl = k.batch().add(k.lathe([[.5, 22.0], [.5, 24.7], [.44, 24.9, 1], [0, 24.9]], 20), GREY).add(k.lathe([[.45, 24.75], [.56, 24.8], [.56, 25.15], [.44, 25.3], [0, 25.3]], 20), t.c).mesh(satin, true); g.add(pl); g.plunger = pl;
      const q = quad(.64, 2.56, i / 4, 0, (i + 1) / 4, 1); q.rotateX(.025); q.translate(0, 17.2, 1.13); g.add(new THREE.Mesh(q, digM)); return g;
    });
    const TG = X.tipG = add(new THREE.Group()); X.tip = new THREE.Mesh(k.tipGeo(18), k.clear('#f3e6bf', .3, .8)); X.tip.scale.setScalar(.112); X.tip.renderOrder = 4.5; TG.add(X.tip);
    X.tipLiqMat = new THREE.MeshStandardMaterial({ roughness: .3 }); X.tipLiq = new THREE.Mesh(k.lathe([[0, 0], [.036, .02], [.055, .34], [.155, 1.9], [.25, 3.8, 1], [0, 3.75]], 14), X.tipLiqMat); TG.add(X.tipLiq);
    X.reagCol = REAG.map(t => k.col(t.id === 'water' ? '#8ccbea' : t.id === 'buffer' ? '#e5d8b8' : t.c)); X.blue = k.col('#3358b4'); X.purp = k.col(PURP); X.base = k.col('#9ccbe0');
    X.tc = new THREE.Color(); X.o = o; X.lidKey = 1; X.setLid(1); X.bk = [0, 0, 0]; X.count = ['', '', '', '']; X.act = -1;
  }

  /* Tip end during one transfer: from -> A (draw) -> B (dispense). hi = travelling height, q0 = moment it leaves 'from' */
  function transfer(q, from, A, B, hi, out, q0) {
    const k = PCR.kit; q0 = q0 || 0;
    if (q < .35) { const u = (q - q0) / (.35 - q0), m = k.ease(u, 0.04, .68); out[0] = k.mix(from[0], A[0], m); out[2] = k.mix(from[2], A[2], m); out[1] = u < .62 ? k.mix(from[1], hi, k.ease(u, 0, .4)) : k.mix(hi, A[1], k.ease(u, .62, 1)); }
    else if (q < .5) { out[0] = A[0]; out[1] = A[1]; out[2] = A[2]; }
    else if (q < .75) { const u = (q - .5) / .25, m = k.ease(u, .26, .74); out[0] = k.mix(A[0], B[0], m); out[2] = k.mix(A[2], B[2], m); out[1] = u < .5 ? k.mix(A[1], hi, k.ease(u, 0, .4)) : k.mix(hi, B[1], k.ease(u, .68, 1)); }
    else { out[0] = B[0]; out[2] = B[2]; out[1] = k.mix(B[1], hi, k.ease(q, .945, 1)); }
  }
  /* Slot -> free of the stand (u 0..1): forward first, then up */
  function lift(u, i, out) { const k = PCR.kit; out[0] = slot(i); out[1] = home[1] + .35 * k.ease(u, 0, .2) + (RY - home[1] - .35) * k.ease(u, .55, 1); out[2] = home[2] + OUT * k.ease(u, .1, .9); }
  /* Way back from B to the slot (r 0..1) */
  function giveBack(r, i, B, hi, out) {
    const k = PCR.kit; if (r > .74) return lift((1 - r) / .26, i, out);
    const m = k.ease(r, .17, .66); out[0] = k.mix(B[0], slot(i), m); out[2] = k.mix(B[2], home[2] + OUT, m); out[1] = r < .4 ? k.mix(B[1], hi, k.ease(r, 0, .22)) : k.mix(hi, RY, k.ease(r, .52, .74));
  }

  /* Seven-segment digits for the power supply */
  function seg7(c, ch, x, y, w, h, t) { const on = { 0: 'abcdef', 1: 'bc', 2: 'abged' }[ch], R = { a: [x, y, w, t], g: [x, y + h / 2 - t / 2, w, t], d: [x, y + h - t, w, t], f: [x, y, t, h / 2], b: [x + w - t, y, t, h / 2], e: [x, y + h / 2, t, h / 2], c: [x + w - t, y + h / 2, t, h / 2] }; for (const s of on) c.fillRect(...R[s]); }
  /* Idle picture of the imager screen: an empty viewing frame and a few plain controls */
  function drawIdle(c, W, H) {
    c.fillStyle = '#dfe5e7'; c.fillRect(0, 0, W, H); c.fillStyle = '#b3bec2'; c.fillRect(24, 32, 357, 416);
    c.strokeStyle = '#7f9199'; c.lineWidth = 5; for (const [x, y, a, b] of [[48, 56, 1, 1], [357, 56, -1, 1], [48, 424, 1, -1], [357, 424, -1, -1]]) { c.beginPath(); c.moveTo(x + 40 * a, y); c.lineTo(x, y); c.lineTo(x, y + 40 * b); c.stroke(); }
    const box = (y, h, col) => { c.fillStyle = col; c.fillRect(404, y, 84, h); }; box(32, 60, '#4f8fae'); box(106, 60, '#4f8fae'); box(180, 60, '#4f8fae'); box(388, 60, '#d9845a');
    c.fillStyle = '#eef4f5'; for (let i = 0; i < 3; i++) c.fillRect(420, 58 + i * 74, 52, 8); c.beginPath(); c.fillStyle = '#fffaf0'; c.arc(446, 418, 13, 0, 7); c.fill();
    c.fillStyle = '#9fb0b6'; c.fillRect(442, 262, 8, 104); c.fillStyle = '#4f6570'; c.fillRect(428, 306, 36, 14);
  }
  /* Counter windows of the four pipettes: digits stacked, dot = decimal point */
  function drawDigits(v) {
    const c = X.dig.ctx; c.fillStyle = '#20272a'; c.fillRect(0, 0, 256, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
    v.forEach((t, i) => { const d = t.replace('.', ''), n = d.length, h = 248 / n, dot = t.indexOf('.') - 1, x = i * 64 + 32; for (let j = 0; j < n; j++) { const y = 4 + h * (j + .5); c.fillStyle = '#343d41'; c.fillRect(x - 27, y - h / 2 + 3, 54, h - 6); c.fillStyle = '#fbfbf6'; c.font = '700 ' + (n > 3 ? 56 : 70) + 'px Arial,sans-serif'; c.fillText(d[j], x - (dot >= 0 ? 4 : 0), y + 4); if (j === dot) { c.beginPath(); c.arc(x + 21, y + h / 2 - 14, 5.5, 0, 7); c.fill(); } } });
    X.dig.needsUpdate = true;
  }

  function drawScreens(S) {
    const c = X.tex.ctx, k = PCR.kit; c.fillStyle = '#132029'; c.fillRect(0, 0, 512, 512);
    const run = S.step > 3 && S.step < 10 || S.step === 3 && S.p > .8, done = S.step >= 10;
    c.fillStyle = '#e8edee'; c.fillRect(0, 0, 512, 320); c.fillStyle = '#d3dbdd'; c.fillRect(0, 0, 512, 128); k.tempColor(S.temp, X.tc); const t = '#' + X.tc.convertLinearToSRGB().getHexString();
    c.fillStyle = run || done ? t : '#8fa3aa'; c.fillRect(0, 0, 16, 128); c.fillStyle = '#1c2a32'; c.font = '700 92px Arial,sans-serif'; c.fillText(S.temp.toFixed(0) + ' °C', 38, 96); c.textAlign = 'right';
    if (run || done) { c.font = '700 60px Arial,sans-serif'; c.fillText((done ? 36 : S.cycle) + '/36', 488, 70); c.font = '600 30px Arial,sans-serif'; c.fillStyle = '#566870'; c.fillText(done ? 'hold' : 'cycle', 488, 108); }
    else { c.font = '700 44px Arial,sans-serif'; c.fillText('CHD1', 488, 62); c.font = '600 30px Arial,sans-serif'; c.fillStyle = '#566870'; c.fillText('36 cycles', 488, 104); }
    c.textAlign = 'left';
    // stepped temperature profile of one cycle: 94, 57 (annealing), 72
    const y = T => 300 - (T - 48) * 3.1, pts = [[26, 72], [62, 72], [84, 94], [180, 94], [208, 57], [322, 57], [342, 72], [486, 72]];
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], y(p[1])) : c.moveTo(p[0], y(p[1]))); c.lineTo(486, 304); c.lineTo(26, 304); c.closePath(); c.fillStyle = '#cfdadd'; c.fill();
    c.lineWidth = 7; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#2c6f86'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], y(p[1])) : c.moveTo(p[0], y(p[1]))); c.stroke();
    if (run) { const f = S.phase === 'den' ? 62 + S.pd * 118 : S.phase === 'ann' ? 180 + S.pa * 142 : S.phase === 'ext' ? (S.step === 9 ? 330 : 322 + S.pe * 164) : 30; let i = 0; while (i < pts.length - 2 && f > pts[i + 1][0]) i++; const T = k.mix(pts[i][1], pts[i + 1][1], k.ramp(f, pts[i][0], pts[i + 1][0])); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(f, y(T), 15, 0, 7); c.fill(); c.fillStyle = t; c.beginPath(); c.arc(f, y(T), 11, 0, 7); c.fill(); }
    // power supply: red LED digits
    const on = S.step === 11 && S.p > .06; c.fillStyle = '#17090a'; c.fillRect(0, 332, 256, 114); (on ? '100' : '0').padStart(3, ' ').split('').forEach((d, i) => { c.fillStyle = '#2c1112'; seg7(c, '0', 28 + i * 74, 350, 48, 78, 10); if (d !== ' ') { c.fillStyle = '#ff4a38'; seg7(c, d, 28 + i * 74, 350, 48, 78, 10); } });
    // paper label of the buffer bottle
    c.fillStyle = '#eeeadd'; c.fillRect(368, 332, 144, 134); c.fillStyle = '#27457f'; c.textAlign = 'center'; c.font = '700 44px Arial,sans-serif'; c.fillText('TBE', 440, 392); c.font = '700 36px Arial,sans-serif'; c.fillText('1x', 440, 436); c.textAlign = 'left';
    c.fillStyle = '#f7f6f1'; c.fillRect(256, 332, 108, 108); c.fillStyle = '#20282d'; c.textAlign = 'center'; c.font = '700 46px Arial,sans-serif'; c.fillText('100', 310, 384); c.fillText('bp', 310, 424); c.textAlign = 'left';
    X.tex.needsUpdate = true;
  }
  function drawPhoto(sex) { PCR.kit.gelPhoto(X.photo.ctx, 360, 420, sex); X.photo.needsUpdate = true; } // 6 px per mm of gel

  const capOpen = q => PCR.kit.ease(q, .1, .24) * (1 - PCR.kit.ease(q, .56, .66));   // cap of the tube in use
  let sKey = '', gKey = '';
  function update(S) {
    const k = PCR.kit, st = S.step, p = S.p;
    /* where the PCR tube is */
    let u = st < 3 ? 0 : st === 3 ? k.ramp(p, .05, .45) : 1; const m = k.ease(u, .2, .78);
    const y0 = rackTubeY, y1 = blockTubeY, hiT = 19.5;
    if (st >= 10) { tubeP[0] = sr[0]; tubeP[1] = rackTubeY; tubeP[2] = sr[1] + 4; }
    else { tubeP[0] = k.mix(hole[0], slotX, m); tubeP[2] = k.mix(hole[1], slotZ, m); tubeP[1] = u < .5 ? k.mix(y0, hiT, k.ease(u, 0, .36)) : k.mix(hiT, y1, k.ease(u, .7, 1)); }
    X.tube.position.set(tubeP[0], tubeP[1], tubeP[2]);
    X.tube.rotation.y = st >= 10 ? Math.PI : -Math.PI / 2;
    X.tube.cap.rotation.z = 2.75 * (st < 3 ? 1 : st === 3 ? 1 - k.ease(p, 0, .05) : st === 10 ? capOpen(p * 5 - 4) : 0);
    { const o = X.o, a = [-k.capPivot[0] * TB, k.capPivot[1] * TB]; for (let i = 1; i < 4; i++) { o.position.set(sr[0] + a[0], rackTubeY + a[1], sr[1] + (i - 2) * 2); o.rotation.set(0, Math.PI, st === 10 ? -2.75 * capOpen(p * 5 - i) : 0); o.scale.setScalar(TB); o.updateMatrix(); X.caps4.setMatrixAt(i - 1, o.matrix); } X.caps4.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0); }
    const lev = k.levelFor(st >= 10 ? 40 : S.vol) / 8.22; X.liq.visible = lev > .02; X.liq.scale.set(k.innerR(lev * 8.22) / k.innerR(8.22) * .5 + .5, Math.max(lev, .001), 1); X.liq.scale.x = X.liq.scale.z = k.innerR(Math.max(lev * 8.22, .3)) / k.innerR(8.22);

    /* pipettes: the one that fits the volume leaves the stand, the last one may still be on its way back */
    let use = -1, q = 0, vol = 0, act = -1, back = -1, tipOn = false; const P = X.pips, bk = X.bk;
    for (let i = 0; i < 4; i++) { P[i].position.set(slot(i), home[1], home[2]); P[i].plunger.position.y = 0; }
    if (st >= 10) X.liqMat.color.set(0x4a6fc0).convertSRGBToLinear(); else X.liqMat.color.copy(X.base);
    if (st === 1 || st === 2) {
      if (st === 1) { const f = Math.min(p * 6, 5.9999); use = Math.floor(f); q = p >= 1 ? 1 : f - use; } else { use = 6; q = p < .7 ? p / .7 * .75 : p < .9 ? .75 + (p - .7) : .95 + (p - .9) * .5; }
      const R = REAG[use]; vol = R.v; act = USE[use][0]; pA[0] = R.X; pA[1] = TUBE_Y + 1.5; pA[2] = R.Z; pB[0] = hole[0]; pB[1] = rackTubeY + (k.levelFor(S.vol) + 1.2) * TB; pB[2] = hole[1];
      const fetch = use === 0 || use < 6 && USE[use - 1][0] !== act, leave = use < 5 && USE[use + 1][0] !== act;
      if (fetch && q < .12) lift(q / .12, act, p0);
      else if (st === 2 && p > .9) giveBack((p - .9) / .1, act, pB, 15, p0);
      else if (leave && q > .945) giveBack((q - .945) / .055 * .24, act, pB, 15, p0);
      else { if (fetch) lift(1, act, pF); else { pF[0] = hole[0]; pF[1] = 15; pF[2] = hole[1]; } transfer(q, pF, pA, pB, 15, p0, fetch ? .12 : 0); }
      if (fetch && use > 0 && q < .16) { back = USE[use - 1][0]; const y = pB[1]; giveBack(.24 + .76 * q / .16, back, pB, 15, bk); pB[1] = y; }
      tipOn = fetch ? q > .08 : st === 1 || p < .97; X.tipLiqMat.color.copy(X.reagCol[use]);
      if (q > .75) X.liqMat.color.lerp(X.reagCol[use], .45 * k.ease(q, .78, .86) * (1 - k.ease(q, .9, 1)));
    } else if (st === 10 || st === 11 && p < .06) {
      const f = st === 11 ? 5 : Math.min(p * 5, 5), i = Math.min(4, Math.floor(f)); q = f - i; vol = 10; act = 1; use = 10;
      if (i === 0) { pA[0] = ladT[0]; pA[1] = 1.15; pA[2] = ladT[1]; } else { pA[0] = sr[0]; pA[1] = rackTubeY + .55; pA[2] = sr[1] + (i - 2) * 2; } pB[0] = tank.x + k.laneX[i] * GS; pB[1] = gelTopY - .12; pB[2] = wellZ;
      if (i === 0 && q < .12) lift(q / .12, act, p0);
      else if (i === 4 && q > .95) giveBack((q - .95) / .05 * .4 + (st === 11 ? .6 * p / .06 : 0), act, pB, 26, p0);
      else { if (i === 0) lift(1, act, pF); else { pF[0] = tank.x + k.laneX[i - 1] * GS; pF[1] = 11; pF[2] = wellZ; } transfer(q, pF, pA, pB, i === 0 && q < .35 ? 26 : 11, p0, i === 0 ? .12 : 0); }
      tipOn = st === 10 && (i > 0 || q > .08); X.tipLiqMat.color.copy(i === 0 ? X.purp : X.blue);
    }
    if (back >= 0) P[back].position.set(bk[0], bk[1], bk[2]);
    X.act = act; X.tipG.visible = act >= 0 && tipOn;
    if (act >= 0) {
      P[act].position.set(p0[0], p0[1], p0[2]); X.tipG.position.copy(P[act].position); X.tipG.scale.set(act ? 1 : .84, 1, act ? 1 : .84);
      const drawn = k.ease(q, .37, .49) * (1 - k.ramp(q, .75, .95)); X.tipLiq.visible = drawn > .02; X.tipLiq.scale.setScalar(Math.max(.01, .27 * Math.pow(vol, .19) * Math.cbrt(drawn)));
      P[act].plunger.position.y = -1.05 * Math.max(k.ease(q, .27, .34) * (1 - k.ease(q, .37, .49)), k.ease(q, .75, .93) * (1 - k.ease(q, .965, 1)));
    }
    /* counters keep the last setting */
    const seg = st === 1 ? use : st > 1 ? 6 : -1, C = X.count; C[0] = seg < 3 ? PIP[0].rest : seg < 6 ? '1.00' : '2.00'; C[1] = st >= 10 ? '10.0' : seg < 1 ? PIP[1].rest : '05.0'; C[2] = seg < 0 ? PIP[2].rest : '035'; C[3] = PIP[3].rest; const ck = C.join(); if (ck !== X.ck) { X.ck = ck; drawDigits(C); }
    for (let i = 0; i < 7; i++) X.caps[i].rotation.x = use === i ? -2.5 * k.ease(q, .1, .24) * (1 - k.ease(q, .56, .66)) : 0;

    /* cycler */
    const open = st < 3 ? 1 : st === 3 ? 1 - k.ease(p, .45, .72) : 0, press = st < 3 ? 0 : st === 3 ? k.ease(p, .7, .8) : 1; X.lid.rotation.x = -1.66 * open; X.handle.rotation.x = -.42 * (1 - press); X.led.material.color.setHex(st > 3 && st < 10 || st === 3 && p > .8 ? 0x3fcf5a : 0x7d8a80);
    const hot = st === 3 ? k.ease(p, .8, 1) : st > 3 ? (st < 10 ? 1 : .15) : 0; X.seam.visible = X.halos.visible = hot > .01; k.tempColor(S.temp, X.tc); X.seamMat.color.copy(X.tc).multiplyScalar(.45 + .75 * hot); X.haloMat.color.copy(X.tc).multiplyScalar(1.05); X.haloMat.opacity = hot * .95;
    const key = [st < 3 ? 0 : st === 3 ? (p > .8 ? 1 : 0) : st, S.temp.toFixed(0), S.cycle, S.phase, (S.pd * 40) | 0, (S.pa * 40) | 0, (S.pe * 40) | 0, st === 11 && p > .06].join(); if (key !== sKey) { sKey = key; drawScreens(S); }

    /* gel tank */
X.gel.visible = st < 12; const lt = st === 10 ? 0 : st === 11 ? k.ramp(p, 0, .06) : 1; if (lt !== X.lidKey) { X.lidKey = lt; X.setLid(lt); } X.vdot.material.color.setHex(st === 11 && p > .06 ? 0xffcf3a : 0x4a4a42);
    const run = st === 11 ? k.ramp(p, .06, 1) : 0;
    if (st >= 10) { const o = X.o; o.rotation.set(0, 0, 0); for (let i = 0; i < 9; i++) { const slow = i > 4, lane = slow ? i - 4 : i, a = slow ? k.ease(run, .03, .12) : st > 10 ? 1 : k.ease(p * 5 - i, .76, .95), z = run > 0 ? (slow ? k.xcY(run) : PCR.gelY(k.dyeBp, run)) - 1 + k.ease(run, 0, .06) : -29; o.position.set(k.laneX[lane] * GS, gelTopY + (slow ? .015 : .02), z * GS); o.scale.set(7.2 * GS, 1, (1.7 + run * 1.2) * GS * Math.max(a, .001)); o.updateMatrix(); X.dye.setMatrixAt(i, o.matrix); } X.dye.instanceMatrix.needsUpdate = true; X.dyeMat.opacity = .92 - run * .2; } X.dye.visible = st >= 10;
    { const c = st === 10 && p < .2 ? capOpen(p * 5) : 0, m = k.ease(c, .2, .75); X.ladCap.position.set(ladT[0] + 2.4 * m, k.mix(4.98, .02, k.ease(c, .45, 1)) + 2.2 * Math.sin(Math.PI * k.ramp(c, 0, .9)), ladT[1] + .5 * m); X.ladCap.rotation.y = 7 * k.ease(c, 0, .3); }
    X.bub.visible = st === 11 && p > .07; if (X.bub.visible) { const o = X.o; o.rotation.set(0, 0, 0); for (let i = 0; i < 40; i++) { const b = X.bubR[i], neg = i < 27, h = (b[1] + S.t * (.35 + .3 * b[2])) % 1; o.position.set(tank.x + (b[0] - .5) * 10, 1.3 + h * 2.5, tank.z + (neg ? -9.6 : 9.6) + Math.sin(S.t * 3 + i) * .12); o.scale.setScalar(.6 + b[2] * .9 * (.5 + h)); o.updateMatrix(); X.bub.setMatrixAt(i, o.matrix); } X.bub.instanceMatrix.needsUpdate = true; } // about twice as much H2 at the cathode as O2 at the anode

    /* imager: tray slides in, screen wakes up, picture appears */
    const open12 = st === 12 ? 1 - k.ease(p, .14, .3) : 0, wake = st === 12 ? k.ease(p, .3, .42) : 0, pic = st === 12 ? k.ease(p, .42, .55) : 0;
    X.drawer.position.z = img.z + 18.6 * open12; X.gelD.visible = st === 12; X.scrM.color.setScalar(.72 + .28 * wake); X.gelImg.visible = pic > .01; X.photoMat.opacity = pic; if (st === 12 && gKey !== S.sex) { gKey = S.sex; drawPhoto(S.sex); }
    X.hemi.intensity = .56 * (1 - .18 * wake); X.key.intensity = .6 * (1 - .22 * wake);
  }

  const vw = { target: [0, 0, 0], dist: 0, theta: 0, phi: 1, fitW: 10, fitH: 10 };
  function setV(x, y, z, th, ph, w, h) { vw.target[0] = x; vw.target[1] = y; vw.target[2] = z; vw.theta = th; vw.phi = ph; vw.fitW = w; vw.fitH = h; return vw; }
  function view(S) {
    const port = S.aspect < .9, st = S.step;
    if (st === 0) return port ? setV(5, 9, 0, .1, .98, 112, 74) : setV(4, 11, 0, .1, 1.08, 128, 66);
    if (st <= 2) return port ? setV(-28, 12.5, 7.5, .06, 1.02, 34, 42) : setV(-27, 12.5, 7.5, .08, 1.05, 47, 41);
    if (st === 3) return port ? setV(-8.5, 12.5, 3, -.1, .92, 38, 48) : setV(-6, 13, 3, -.18, .95, 54, 52);
    if (st < 10) return port ? setV(0, 9.5, 0, -.36, .98, 33, 34) : setV(0, 9.5, 0, -.4, 1.02, 46, 32);
    if (st === 10) return port ? setV(29, 6, 10, .1, .84, 38, 38) : setV(30, 6, 10, .12, .9, 50, 36);
    if (st === 11) return port ? setV(22.5, 5, 6, .16, .84, 25, 34) : setV(23, 5, 6, .2, .92, 44, 31);
    return port ? setV(img.x, 11.5, 0, .08, .98, 27, 41) : setV(img.x - 2, 12, 0, .12, 1.0, 52, 39);
  }
  const HYL = blockTop + 1.5, fo = [0, 0, 0];
  function focus(S) {
    if (S.step >= 12) { fo[0] = X.imgC ? X.imgC[0] : img.x; fo[1] = X.imgC ? X.imgC[1] : 19; fo[2] = X.imgC ? X.imgC[2] : img.z + 9; } else if (S.step >= 10) { fo[0] = tank.x; fo[1] = gelTopY; fo[2] = tank.z; }
    else { fo[0] = tubeP[0] || hole[0]; fo[1] = (tubeP[0] ? tubeP[1] : rackTubeY) + .5; fo[2] = tubeP[0] ? tubeP[2] : hole[1]; } return fo;
  }

  const LB = {}, out = [];
  function lab(id, x, y, z, prio) { const l = LB[id] || (LB[id] = { id, pos: [0, 0, 0], show: true, prio: 1 }); l.pos[0] = x; l.pos[1] = y; l.pos[2] = z; l.prio = prio || 1; out.push(l); }
  function labels(S) {
    out.length = 0; const st = S.step, pp = X.act >= 0 ? X.pips[X.act].position : null, lz = tank.z + 9;
    if (st === 0) { lab('cycler', 5, 4, cyc.z + 16.7); lab('ice', BUCKET[0] + 1.6, 9.6, BUCKET[1] + 5.6); lab('pipette', home[0], home[1] + 14, home[2] + 1); lab('rack', rackO[0] + 3, 3.7, rackO[1] + 4.4); lab('geltank', tank.x + 2, 6.8, lz); lab('power', psu.x + 2, 7.4, psu.z - 2, 2); lab('tbe', tbe[0], 13, tbe[1] + 1.9, 2); lab('imager', img.x + 4, 28.6, img.z - 3); }
    else if (st === 1 || st === 2) { const i = st === 2 ? 6 : Math.min(5, Math.floor(S.p * 6)), R = REAG[i]; lab(R.id, R.X + .3, TUBE_Y + 4, R.Z + .7); lab('pipette', pp.x + .5, pp.y + 13.6, pp.z + .7); lab('pcrtube', tubeP[0], tubeP[1] + 2.4, tubeP[2] + .4); }
    else if (st === 3) { const a = -X.lid.rotation.x; if (S.p < .5) lab('pcrtube', tubeP[0], tubeP[1] + 1.6, tubeP[2] + .4); if (S.p < .5) lab('block', 5.4, blockTop, cyc.z - 1.4, 2); lab('lid', 4, X.lid.position.y + 14.2 * Math.sin(a) + 2.4 * Math.cos(a), X.lid.position.z + 14.2 * Math.cos(a) - 2.4 * Math.sin(a)); }
    else if (st < 10) { lab('cycler', 5, 3, cyc.z + 16.7); lab('lid', 4, HYL + 5.2, cyc.z - 6); }
    else if (st === 10) { lab('geltank', tank.x + 4, 5.8, tank.z + 12.4); lab('tbe', tbe[0], 13, tbe[1] + 1.9); lab('ladder', ladT[0] + .5, 1.7, ladT[1] + .4, S.p < .2 ? 1 : 2); if (S.p > .035 && S.p < .985) lab('pipette', pp.x + .3, pp.y + 8, pp.z + .2); }
    else if (st === 11) { lab('geltank', tank.x + 4, 5.8, tank.z + 12.4); lab('power', psu.x - 4, 7.4, psu.z + 1); }
    else lab('imager', img.x + 10.4, 21, img.z + 6.6);
    return out;
  }
  PCR.scenes.bench = { group, init, update, view, focus, labels, bg: '#212c34' };
})();
