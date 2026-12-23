/* 🏝️ 玻璃海小島 3.0：開闊月牙灣主島 ＋ 獨立燈塔礁岬小島（弧形木橋相連）
 * 大片留白白沙灘＋四大互不遮擋主題區＋畫框邊緣椰林＋流動水波光斑玻璃海＋海底生態。
 */
export function createIsland(T, host) {
  const scene = new T.Scene();
  scene.background = new T.Color('#86DEF5');
  scene.fog = new T.FogExp2('#9CE7F8', .0046);

  const mats = {};
  const GM = host.GM;
  function M(c) {
    if (!mats[c]) mats[c] = new T.MeshToonMaterial({ color: new T.Color(c), gradientMap: GM });
    return mats[c];
  }
  function stdM(c, opt) {
    const k = 's_' + c + '_' + JSON.stringify(opt || {});
    if (!mats[k]) {
      const col = new T.Color(c);
      mats[k] = new T.MeshStandardMaterial(Object.assign({
        color: col, roughness: .78, metalness: 0, emissive: col.clone(), emissiveIntensity: .2
      }, opt || {}));
    }
    return mats[k];
  }
  function mesh(geo, mat, x, y, z) {
    const m = new T.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
  function mkTex(size, draw, rep) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    if (rep) tx.repeat.set(rep, rep);
    return tx;
  }

  // ── 手繪程式貼圖 ──
  const sandTex = mkTex(256, (x, s) => {
    x.fillStyle = '#FDF2DA'; x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(222,193,146,.26)'; x.lineWidth = 4;
    for (let y = 12; y < s; y += 22) {
      x.beginPath();
      for (let px = 0; px <= s; px += 16) x.lineTo(px, y + Math.sin(px / s * Math.PI * 4 + y) * 3.5);
      x.stroke();
    }
    for (let i = 0; i < 420; i++) {
      x.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,.55)' : i % 3 === 1 ? 'rgba(210,175,130,.26)' : 'rgba(244,195,180,.24)';
      x.fillRect(rnd(i) * s, rnd(i + 500) * s, 2.2, 2.2);
    }
  }, 6);

  const grassTex = mkTex(256, (x, s) => {
    x.fillStyle = '#92CE7B'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      x.fillStyle = i % 2 ? 'rgba(122,188,96,.42)' : 'rgba(176,222,140,.35)';
      x.beginPath(); x.arc(rnd(i + 10) * s, rnd(i + 200) * s, 4 + rnd(i + 300) * 8, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 44; i++) {
      x.fillStyle = i % 3 === 0 ? '#FFF9E8' : i % 3 === 1 ? '#FFE47D' : '#FFBBCB';
      x.beginPath(); x.arc(rnd(i + 600) * s, rnd(i + 700) * s, 2.4, 0, Math.PI * 2); x.fill();
    }
  }, 4);

  const causticTex = mkTex(256, (x, s) => {
    x.clearRect(0, 0, s, s);
    x.strokeStyle = 'rgba(255,255,255,.48)';
    x.lineWidth = 3.0;
    for (let i = 0; i < 24; i++) {
      const cx = rnd(i + 11) * s, cy = rnd(i + 44) * s, r = 18 + rnd(i + 77) * 28;
      x.beginPath();
      for (let k = 0; k <= 16; k++) {
        const a = k / 16 * Math.PI * 2, rr = r * (.84 + .18 * Math.sin(a * 3 + i));
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.stroke();
    }
  }, 7);

  const thatchTex = mkTex(128, (x, s) => {
    x.fillStyle = '#E4C57A'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = i % 3 === 0 ? '#C7A254' : i % 3 === 1 ? '#F3DB99' : '#B89146';
      x.lineWidth = 2.4;
      const px = rnd(i + 12) * s;
      x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (rnd(i + 99) - .5) * 10, s); x.stroke();
    }
  }, 3);

  const woodTex = mkTex(128, (x, s) => {
    x.fillStyle = '#C79B6D'; x.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      x.fillStyle = (y / 16) % 2 ? 'rgba(155,108,65,.22)' : 'rgba(245,220,185,.18)';
      x.fillRect(0, y, s, 14);
      x.fillStyle = 'rgba(92,62,38,.35)'; x.fillRect(0, y + 14, s, 2);
    }
  }, 2);

  // ── 燈光、太陽／月亮、星空與層次雲朵 ──
  const hemi = new T.HemisphereLight('#FFFDF6', '#7BE3EB', 1.18);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#FFF7E4', 1.48);
  sun.position.set(22, 30, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 2.8;
  sun.shadow.bias = -.0011;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -24; sc.right = sc.top = 24; sc.near = 1; sc.far = 85;
  scene.add(sun);
  scene.add(sun.target);

  const sunDisc = new T.Mesh(new T.CircleGeometry(7.2, 32), new T.MeshBasicMaterial({ color: '#FFF5CC', fog: false }));
  sunDisc.position.set(60, 30, -82);
  scene.add(sunDisc);
  const moonDisc = new T.Mesh(new T.CircleGeometry(4.8, 28), new T.MeshBasicMaterial({ color: '#FFF8D8', fog: false }));
  moonDisc.position.set(-54, 34, -82);
  moonDisc.visible = false;
  scene.add(moonDisc);

  const starPos = [];
  for (let i = 0; i < 190; i++) {
    const a = rnd(i + 1) * Math.PI * 2, el = .14 + rnd(i + 50) * 1.18, rr = 135;
    starPos.push(Math.cos(el) * Math.cos(a) * rr, Math.sin(el) * rr, Math.cos(el) * Math.sin(a) * rr);
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.Float32BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({ color: '#FFF9DF', size: 1.2, transparent: true, opacity: 0, fog: false });
  const stars = new T.Points(starGeo, starMat);
  scene.add(stars);

  const clouds = new T.Group();
  const cloudMat = new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .92, fog: false });
  for (let i = 0; i < 12; i++) {
    const cg = new T.Group(), ca = i / 12 * Math.PI * 2 + .15, cr = 62 + rnd(i + 8) * 32;
    [[0, 0, 0, 2.7], [-2.3, -.35, .3, 1.85], [2.3, -.28, -.2, 1.95], [.6, .65, .4, 1.7], [-.95, .42, -.3, 1.5]].forEach(b => {
      const m = new T.Mesh(new T.IcosahedronGeometry(b[3], 2), cloudMat);
      m.position.set(b[0], b[1], b[2]); m.scale.set(1.25, .65, .92);
      cg.add(m);
    });
    cg.position.set(Math.cos(ca) * cr, 20 + rnd(i + 20) * 9, Math.sin(ca) * cr);
    clouds.add(cg);
  }
  scene.add(clouds);

  // ── 360° 寬闊多層透明玻璃海＋流動陽光光斑 ──
  const seabed = new T.Mesh(
    new T.CircleGeometry(54, 72),
    new T.MeshStandardMaterial({ map: sandTex, color: '#FAF0D6', roughness: .92, emissive: '#D8C59A', emissiveIntensity: .16 })
  );
  seabed.rotation.x = -Math.PI / 2; seabed.position.y = -.74; seabed.receiveShadow = true;
  scene.add(seabed);

  const deepSeaMat = new T.MeshStandardMaterial({ color: '#2196C4', roughness: .28, metalness: .06, emissive: '#145E84', emissiveIntensity: .26 });
  const deepSea = new T.Mesh(new T.CircleGeometry(210, 64), deepSeaMat);
  deepSea.rotation.x = -Math.PI / 2; deepSea.position.y = -.36;
  scene.add(deepSea);

  const midLagoonMat = new T.MeshStandardMaterial({ color: '#45D6E0', roughness: .18, metalness: .05, transparent: true, opacity: .72, emissive: '#2494AA', emissiveIntensity: .22 });
  const midLagoon = new T.Mesh(new T.CircleGeometry(46, 72), midLagoonMat);
  midLagoon.rotation.x = -Math.PI / 2; midLagoon.position.y = -.13;
  scene.add(midLagoon);

  const glassMat = new T.MeshStandardMaterial({ color: '#8BF7F0', roughness: .12, metalness: .06, transparent: true, opacity: .36, emissive: '#58D9DC', emissiveIntensity: .18 });
  const glassSea = new T.Mesh(new T.CircleGeometry(29, 72), glassMat);
  glassSea.rotation.x = -Math.PI / 2; glassSea.position.y = .02;
  scene.add(glassSea);

  const causticMat = new T.MeshBasicMaterial({ map: causticTex, transparent: true, opacity: .4, depthWrite: false, color: '#E8FFFE' });
  const causticMesh = new T.Mesh(new T.CircleGeometry(34, 72), causticMat);
  causticMesh.rotation.x = -Math.PI / 2; causticMesh.position.y = .032;
  scene.add(causticMesh);

  // 遠方海平線小礁嶼剪影
  [[-62, -58, 10, 3.8], [64, -52, 11.5, 4.4], [-74, 28, 8.2, 2.8], [70, 44, 9.6, 3.3]].forEach((d, idx) => {
    const isl = mesh(new T.IcosahedronGeometry(d[2], 2), idx % 2 ? '#89C8B6' : '#79B9AA', d[0], -1.6, d[1]);
    isl.scale.set(1.6, d[3] / d[2], 1.12); isl.castShadow = false; scene.add(isl);
  });

  // ── 雙子群島統一地形高度函式：
  //    ① 主島（開闊月牙灣，中心 (1.0, 0.0)，寬約 22、深約 18，東南緩凹形成清澈海灣）
  //    ② 西北獨立燈塔礁岬小島（中心 (-13.8, -5.6)，半徑約 4.4）──
  const MAIN_C = { x: 1.0, z: 0.0 };
  const LH_ISLE = { x: -13.8, z: -5.6, r: 4.35 };

  function mainRadius(a) {
    // 橢圓基礎 (rx=11.4, rz=8.8) ＋ 南偏東月牙灣柔和內凹 ＋ 西南沙嘴輕微延伸
    const ca = Math.cos(a), sa = Math.sin(a);
    let r = 1 / Math.hypot(ca / 11.4, sa / 8.8);
    // 月牙灣內凹（東南南面 a≈1.25）
    const cove = Math.exp(-Math.pow(angDiff(a, 1.32) / .68, 2));
    r -= cove * 2.15;
    // 西南花環沙嘴微凸（a≈2.42）
    const spit = Math.exp(-Math.pow(angDiff(a, 2.46) / .48, 2));
    r += spit * 1.15;
    return r;
  }
  function mainNormDist(x, z) {
    const dx = x - MAIN_C.x, dz = z - MAIN_C.z;
    const a = Math.atan2(dz, dx);
    return Math.hypot(dx, dz) / mainRadius(a);
  }
  function hillLift(x, z) {
    // 東北至中北柔和熱帶草丘（中心 (2.2, -3.8)，範圍約 6.5×4.6）
    const d = Math.hypot((x - 2.2) / 6.6, (z + 3.8) / 4.6);
    if (d >= 1) return 0;
    return .50 * Math.pow(Math.cos(d * Math.PI / 2), 1.55);
  }
  function mainH(x, z) {
    const nd = mainNormDist(x, z);
    if (nd >= 1.16) return -.72;
    const t = Math.max(0, Math.min(1, 1 - nd / 1.13));
    return -.68 + 1.14 * Math.pow(t, .44) + hillLift(x, z);
  }
  function lhIsleH(x, z) {
    const d = Math.hypot(x - LH_ISLE.x, z - LH_ISLE.z);
    if (d >= LH_ISLE.r + 1.4) return -.72;
    const t = Math.max(0, Math.min(1, 1 - d / (LH_ISLE.r + 1.1)));
    return -.68 + 1.34 * Math.pow(t, .48);
  }
  function islandH(x, z) { return Math.max(mainH(x, z), lhIsleH(x, z)); }
  function groundY(x, z) { return Math.max(.2, islandH(x, z) + .026); }

  // ① 月牙灣主島網格（極座標平滑生成，完全貼合 mainRadius）
  function buildMainSandMesh() {
    const rings = 18, segs = 80, verts = [], uvs = [], idx = [];
    for (let i = 0; i <= rings; i++) {
      const f = i / rings;
      for (let j = 0; j < segs; j++) {
        const a = j / segs * Math.PI * 2;
        const rr = f * mainRadius(a) * 1.15;
        const wx = MAIN_C.x + Math.cos(a) * rr, wz = MAIN_C.z + Math.sin(a) * rr;
        const wy = i === rings ? -.76 : mainH(wx, wz);
        verts.push(wx, wy, wz);
        uvs.push(wx * .08, wz * .08);
        if (i > 0) {
          const a0 = (i - 1) * segs + j, b0 = (i - 1) * segs + (j + 1) % segs;
          idx.push(a0, b0, b0 + segs,  a0, b0 + segs, a0 + segs);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const sandMat = new T.MeshStandardMaterial({ map: sandTex, color: '#FFF6E4', roughness: .92, emissive: '#D8C49B', emissiveIntensity: .14 });
  const mainSandMesh = mesh(buildMainSandMesh(), sandMat, 0, 0, 0);
  mainSandMesh.castShadow = false;
  scene.add(mainSandMesh);

  // ② 獨立西北燈塔礁岬小島網格
  const lhGeo = new T.CylinderGeometry(LH_ISLE.r + .9, LH_ISLE.r + 1.7, 1.1, 48, 12, false);
  const lhPosA = lhGeo.attributes.position;
  for (let i = 0; i < lhPosA.count; i++) {
    const lx = lhPosA.getX(i), ly = lhPosA.getY(i), lz = lhPosA.getZ(i);
    const a = Math.atan2(lz, lx), wob = 1 + .08 * Math.sin(a * 3 + 1.1);
    const nx = lx * wob, nz = lz * wob;
    lhPosA.setX(i, nx); lhPosA.setZ(i, nz);
    if (ly > 0) lhPosA.setY(i, lhIsleH(LH_ISLE.x + nx, LH_ISLE.z + nz));
    else lhPosA.setY(i, -.76);
  }
  lhGeo.computeVertexNormals();
  const lhSandMesh = mesh(lhGeo, sandMat, LH_ISLE.x, 0, LH_ISLE.z);
  lhSandMesh.castShadow = false;
  scene.add(lhSandMesh);

  // 貼合主島北側草丘的手繪熱帶草坪（絕不浮空、絕不陷腳！）
  const lawnGeo = new T.CircleGeometry(1, 64);
  lawnGeo.rotateX(-Math.PI / 2);
  const lPos = lawnGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i) * 6.2, lz = lPos.getZ(i) * 4.2;
    const wx = 2.2 + lx, wz = -3.8 + lz;
    const nr = Math.hypot(lx / 6.2, lz / 4.2);
    const drop = nr > .88 ? (nr - .88) * 1.4 : 0;
    lPos.setXYZ(i, lx, mainH(wx, wz) + .024 - drop, lz);
  }
  lawnGeo.computeVertexNormals();
  const hillMesh = mesh(lawnGeo, new T.MeshStandardMaterial({ map: grassTex, color: '#A0D889', roughness: .88, emissive: '#588B48', emissiveIntensity: .16 }), 2.2, 0, -3.8);
  hillMesh.castShadow = false;
  scene.add(hillMesh);

  // 蜿蜒暖石板小步道（串聯咖啡吧、營火、海灘、棧道與燈塔木橋，畫面超有動線感！）
  const stones = [
    // 棧道口 → 沙灘中段 → 咖啡吧
    [5.8, 4.4], [5.4, 3.2], [5.6, 1.9], [6.0, .6], [6.3, -.7], [6.5, -1.9],
    // 沙灘中段 → 營火旁 → 燈塔木橋入口
    [3.8, 1.6], [2.4, .8], [1.0, .1], [-.6, -.6], [-2.2, -1.2], [-3.8, -1.8], [-5.4, -2.4], [-7.0, -3.0], [-8.3, -3.4]
  ];
  stones.forEach((p, idx) => {
    const sy = islandH(p[0], p[1]);
    const stn = mesh(new T.CylinderGeometry(.34 + rnd(idx) * .08, .38 + rnd(idx) * .08, .06, 9), idx % 2 ? '#EBE2D2' : '#DFD4C2', p[0], sy + .022, p[1]);
    stn.scale.set(1.18, 1, .86); stn.rotation.y = idx * .7; stn.castShadow = false;
    scene.add(stn);
  });

  // ── 貼合月牙灣主島＋燈塔小島的動態白浪泡沫圈＆海面波光／藍眼淚 ──
  const foamRings = [];
  for (let i = 0; i < 3; i++) {
    const segs = 80, verts = [], idx = [];
    for (let j = 0; j < segs; j++) {
      const a = j / segs * Math.PI * 2, r0 = mainRadius(a) * 1.01, r1 = mainRadius(a) * 1.055;
      verts.push(MAIN_C.x + Math.cos(a) * r0, 0, MAIN_C.z + Math.sin(a) * r0);
      verts.push(MAIN_C.x + Math.cos(a) * r1, 0, MAIN_C.z + Math.sin(a) * r1);
      const a0 = j * 2, b0 = ((j + 1) % segs) * 2;
      idx.push(a0, b0, b0 + 1,  a0, b0 + 1, a0 + 1);
    }
    const fg = new T.BufferGeometry();
    fg.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    fg.setIndex(idx);
    const fm = new T.Mesh(fg, new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .52, depthWrite: false, side: T.DoubleSide }));
    fm.position.y = .044 + i * .003;
    fm.userData = { ph: i / 3, cx: MAIN_C.x, cz: MAIN_C.z };
    scene.add(fm);
    foamRings.push(fm);
  }
  // 燈塔小島的獨立浪花圈
  for (let i = 0; i < 2; i++) {
    const fm = new T.Mesh(new T.RingGeometry(LH_ISLE.r + .05, LH_ISLE.r + .42, 48), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .48, depthWrite: false }));
    fm.rotation.x = -Math.PI / 2;
    fm.position.set(LH_ISLE.x, .045 + i * .003, LH_ISLE.z);
    fm.userData = { ph: i * .5 + .2, isLh: true };
    scene.add(fm);
    foamRings.push(fm);
  }

  const sparkles = [];
  const spkGeo = new T.OctahedronGeometry(.095, 0);
  for (let i = 0; i < 84; i++) {
    const a = rnd(i + 300) * Math.PI * 2, r = 11.8 + rnd(i + 350) * 19.0;
    const sx = MAIN_C.x + Math.cos(a) * r, sz = MAIN_C.z + Math.sin(a) * r;
    if (islandH(sx, sz) > -.05) continue;
    const sm = new T.Mesh(spkGeo, new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .7, depthWrite: false }));
    sm.position.set(sx, .06, sz);
    sm.scale.set(1.25, .22, 1.25);
    sm.userData = { ph: rnd(i + 400) * Math.PI * 2, shore: r < 16.5 };
    scene.add(sm);
    sparkles.push(sm);
  }

  // ── 海底世界（繞著開闊月牙灣與燈塔海峽分布！）──
  const underwaterG = new T.Group();
  const coralCols = ['#FF8DA3', '#FFAC76', '#C69CF7', '#6FE2C4', '#FFD166', '#FF99B8'];
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2 + .14, r = mainRadius(a) + 2.2 + rnd(i + 30) * 6.5;
    const cx = MAIN_C.x + Math.cos(a) * r, cz = MAIN_C.z + Math.sin(a) * r;
    if (lhIsleH(cx, cz) > -.18) continue;
    const cg = new T.Group(); cg.position.set(cx, -.68, cz);
    const col = coralCols[i % coralCols.length];
    if (i % 3 === 0) {
      const br = mesh(new T.IcosahedronGeometry(.38 + rnd(i) * .16, 1), col, 0, .18, 0);
      br.scale.set(1.25, .72, 1.15); br.castShadow = false; cg.add(br);
    } else {
      for (let b = 0; b < 4; b++) {
        const ba = b / 4 * Math.PI * 2 + i;
        const br = mesh(new T.CylinderGeometry(.07, .15, .5 + rnd(i * 5 + b) * .32, 7), col, Math.cos(ba) * .18, .24, Math.sin(ba) * .18);
        br.rotation.z = Math.cos(ba) * .42; br.rotation.x = Math.sin(ba) * .42; br.castShadow = false; cg.add(br);
        const tip = mesh(new T.SphereGeometry(.075, 6, 5), '#FFF4EB', Math.cos(ba) * .3, .46, Math.sin(ba) * .3);
        tip.castShadow = false; cg.add(tip);
      }
    }
    underwaterG.add(cg);
  }
  const kelps = [];
  for (let i = 0; i < 20; i++) {
    const a = rnd(i + 92) * Math.PI * 2, r = mainRadius(a) + 2.4 + rnd(i + 98) * 6.0;
    const kx = MAIN_C.x + Math.cos(a) * r, kz = MAIN_C.z + Math.sin(a) * r;
    if (lhIsleH(kx, kz) > -.18) continue;
    const kg = new T.Group(); kg.position.set(kx, -.7, kz);
    const blade = mesh(new T.CylinderGeometry(.035, .085, .68, 5), i % 2 ? '#4FB088' : '#63C296', 0, .32, 0);
    blade.scale.set(1.8, 1, .35); blade.castShadow = false; kg.add(blade);
    kg.userData = { ph: i * 1.1 };
    underwaterG.add(kg); kelps.push(kg);
  }
  for (let i = 0; i < 18; i++) {
    const a = rnd(i + 77) * Math.PI * 2, r = mainRadius(a) + 1.8 + rnd(i + 88) * 5.2;
    const sx = MAIN_C.x + Math.cos(a) * r, sz = MAIN_C.z + Math.sin(a) * r;
    if (lhIsleH(sx, sz) > -.18) continue;
    const sg = new T.Group(); sg.position.set(sx, -.65, sz); sg.rotation.y = a;
    const sc0 = i % 2 ? '#FF7866' : '#FFCA57';
    for (let k = 0; k < 5; k++) {
      const ka = k / 5 * Math.PI * 2;
      const arm = mesh(new T.ConeGeometry(.11, .4, 4), sc0, Math.cos(ka) * .15, .04, Math.sin(ka) * .15);
      arm.rotation.z = -Math.PI / 2; arm.rotation.y = -ka; arm.castShadow = false; sg.add(arm);
    }
    underwaterG.add(sg);
  }
  // 淺海發亮珍珠巨蚌（位於南灣清澈海域）
  const clamG = new T.Group(); clamG.position.set(3.2, -.64, 11.2); clamG.rotation.y = .4;
  const clamBot = mesh(new T.SphereGeometry(.55, 14, 8, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), '#E3C7EA', 0, .15, 0);
  clamBot.scale.set(1.2, .55, 1.0); clamBot.castShadow = false; clamG.add(clamBot);
  const clamLid = new T.Group(); clamLid.position.set(0, .15, -.40);
  const clamTop = mesh(new T.SphereGeometry(.55, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), '#EED7F4', 0, 0, .40);
  clamTop.scale.set(1.2, .52, 1.0); clamTop.castShadow = false; clamLid.add(clamTop);
  clamG.add(clamLid);
  const pearl = new T.Mesh(new T.SphereGeometry(.19, 14, 12), new T.MeshStandardMaterial({ color: '#FFFDF7', emissive: '#FFF5D0', emissiveIntensity: .55, roughness: .15 }));
  pearl.position.set(0, .18, 0); clamG.add(pearl);
  underwaterG.add(clamG);
  scene.add(underwaterG);

  // 水底熱帶條紋小魚群
  const fishes = [];
  const fishCols = ['#FF8538', '#FFDE4A', '#4EC8FF', '#FF6BA5', '#95EE68'];
  for (let i = 0; i < 22; i++) {
    const fg = new T.Group();
    const fc = fishCols[i % fishCols.length];
    const bd = mesh(new T.SphereGeometry(.17, 10, 8), fc);
    bd.scale.set(1.55, .82, .52); bd.castShadow = false; fg.add(bd);
    if (i % 2 === 0) {
      const str = mesh(new T.CylinderGeometry(.115, .115, .065, 10), '#FFFFFF', .02, 0, 0);
      str.rotation.z = Math.PI / 2; str.scale.set(1, 1, .68); str.castShadow = false; fg.add(str);
    }
    const tail = mesh(new T.ConeGeometry(.125, .21, 4), '#FFFFFF', -.26, 0, 0);
    tail.rotation.z = -Math.PI / 2; tail.castShadow = false; fg.add(tail);
    const a = rnd(i + 201) * Math.PI * 2, rOff = 2.0 + rnd(i + 211) * 5.8;
    fg.userData = { a, rOff, spd: (.12 + rnd(i + 222) * .12) * (i % 2 ? 1 : -1), y: -.26 - rnd(i + 233) * .18, ph: i * 1.3, tail };
    scene.add(fg);
    fishes.push(fg);
  }

  // 悠游小海龜
  const turtleG = new T.Group();
  const shellM = stdM('#5C9E68', { roughness: .55 }), skinM = stdM('#86C47E', { roughness: .7 });
  const tShell = mesh(new T.SphereGeometry(.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * .55), shellM, 0, .02, 0);
  tShell.scale.set(.92, .62, 1.2); tShell.castShadow = false; turtleG.add(tShell);
  const tRim = mesh(new T.TorusGeometry(.46, .065, 8, 18), '#A5D493', 0, .03, 0);
  tRim.rotation.x = Math.PI / 2; tRim.scale.set(.92, 1.2, 1); tRim.castShadow = false; turtleG.add(tRim);
  const tHead = mesh(new T.SphereGeometry(.18, 10, 8), skinM, 0, .06, .62);
  tHead.scale.set(.88, .82, 1.15); tHead.castShadow = false; turtleG.add(tHead);
  [-1, 1].forEach(s => {
    const e = mesh(new T.SphereGeometry(.032, 6, 4), '#2B2422', s * .11, .11, .73); e.castShadow = false; turtleG.add(e);
  });
  const tFins = [-1, 1].map(s => {
    const fg = new T.Group(); fg.position.set(s * .42, .02, .24);
    const fl = mesh(new T.SphereGeometry(.22, 8, 6), skinM, s * .25, 0, .02);
    fl.scale.set(1.6, .25, .62); fl.castShadow = false; fg.add(fl);
    turtleG.add(fg); return fg;
  });
  [-1, 1].forEach(s => {
    const bf = mesh(new T.SphereGeometry(.15, 8, 6), skinM, s * .32, .01, -.48);
    bf.scale.set(1.1, .22, .65); bf.castShadow = false; turtleG.add(bf);
  });
  scene.add(turtleG);

  // ── 熱帶扶桑花叢（退到島緣草丘與路旁點綴，不擠佔主沙灘）──
  function addTropicalCluster(x, z, col) {
    const cg = new T.Group(), y0 = Math.max(.2, islandH(x, z));
    cg.position.set(x, y0, z);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + x;
      const lg = new T.Group(); lg.rotation.y = a;
      const stem = mesh(new T.CylinderGeometry(.016, .022, .45, 5), '#5B9A4F', .12, .22, 0);
      stem.rotation.z = -.45; stem.castShadow = false; lg.add(stem);
      const leaf = mesh(new T.SphereGeometry(.26, 10, 8), i % 2 ? '#5FA854' : '#74BC63', .32, .38, 0);
      leaf.scale.set(1.35, .14, .88); leaf.rotation.z = -.52; lg.add(leaf);
      cg.add(lg);
    }
    for (let f = 0; f < 3; f++) {
      const fa = f * 2.1 + z, fx = Math.cos(fa) * .28, fz = Math.sin(fa) * .28, fy = .48 + (f % 2) * .1;
      const fg = new T.Group(); fg.position.set(fx, fy, fz); fg.rotation.set(.3, fa, .2);
      for (let p = 0; p < 5; p++) {
        const pa = p / 5 * Math.PI * 2;
        const pet = mesh(new T.SphereGeometry(.072, 8, 6), col, Math.cos(pa) * .085, 0, Math.sin(pa) * .085);
        pet.scale.set(1.25, .28, .92); pet.castShadow = false; fg.add(pet);
      }
      fg.add(mesh(new T.SphereGeometry(.035, 6, 4), '#FFF4B8', 0, .03, 0));
      cg.add(fg);
    }
    scene.add(cg);
  }
  addTropicalCluster(-2.2, -5.8, '#F67794');
  addTropicalCluster(3.6, -6.2, '#FFE074');
  addTropicalCluster(9.6, -3.2, '#FF9E80');
  addTropicalCluster(-6.8, -1.6, '#F67794');
  addTropicalCluster(-11.8, -7.2, '#FFE074');

  // 散落岸邊小貝殼
  for (let i = 0; i < 20; i++) {
    const a = rnd(i + 500) * Math.PI * 2, r = mainRadius(a) * (.76 + rnd(i + 520) * .16);
    const sx = MAIN_C.x + Math.cos(a) * r, sz = MAIN_C.z + Math.sin(a) * r, sy = Math.max(.08, islandH(sx, sz));
    const sh = mesh(new T.ConeGeometry(.11, .16, 7), i % 3 === 0 ? '#FFD4DC' : i % 3 === 1 ? '#FFF8EB' : '#F8DCA5', sx, sy + .04, sz);
    sh.rotation.set(Math.PI / 2, a, 0); sh.scale.set(1, 1, .48); sh.castShadow = false;
    scene.add(sh);
  }

  // ── 優雅流線型椰子樹（全部退至外圍畫框邊緣，絕不遮擋燈塔或主角！）──
  const palms = [];
  const obstacles = [];
  function buildPalmFrondGeo() {
    const N = 12, verts = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = t * 2.35;
      const y = Math.sin(t * Math.PI * .78) * .38 - t * t * .95;
      const w = Math.sin(Math.pow(t, .62) * Math.PI) * .44;
      const drop = w * .28;
      verts.push(x, y - drop, -w,  x, y + .05, 0,  x, y - drop, w);
      if (i > 0) {
        const a = (i - 1) * 3, b = i * 3;
        idx.push(a, a + 1, b + 1,  a, b + 1, b,  a + 1, a + 2, b + 2,  a + 1, b + 2, b + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const frondGeo = buildPalmFrondGeo();
  const frondMat1 = stdM('#6EB85A', { roughness: .72, side: T.DoubleSide });
  const frondMat2 = stdM('#82CA6B', { roughness: .72, side: T.DoubleSide });

  function addPalm(x, z, h, leanA, leanAmt) {
    obstacles.push({ x, z, r: .75 });
    const pg = new T.Group(), y0 = Math.max(.18, islandH(x, z) - .06);
    pg.position.set(x, y0, z);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, bend = Math.pow(t, 1.45) * leanAmt;
      pts.push(new T.Vector3(Math.cos(leanA) * bend, t * h, Math.sin(leanA) * bend));
    }
    const cv = new T.CatmullRomCurve3(pts);
    const trunkGeo = new T.TubeGeometry(cv, 18, .18, 10, false);
    const tp = trunkGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const py = tp.getY(i), t = Math.max(0, Math.min(1, py / h));
      const cPt = cv.getPoint(t), scT = 1.42 - t * .76;
      tp.setXYZ(i, cPt.x + (tp.getX(i) - cPt.x) * scT, py, cPt.z + (tp.getZ(i) - cPt.z) * scT);
    }
    trunkGeo.computeVertexNormals();
    pg.add(mesh(trunkGeo, stdM('#A37653', { roughness: .88 }), 0, 0, 0));
    for (let r = 1; r <= 7; r++) {
      const t = r / 8, pt = cv.getPoint(t), tan = cv.getTangent(t);
      const ring = mesh(new T.TorusGeometry(.18 * (1.42 - t * .74), .028, 6, 12), '#885F40', pt.x, pt.y, pt.z);
      ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), tan);
      pg.add(ring);
    }
    const top = pts[pts.length - 1];
    const crown = new T.Group(); crown.position.copy(top);
    crown.add(mesh(new T.SphereGeometry(.22, 10, 8), '#6C9E4F', 0, -.02, 0));
    for (let c = 0; c < 3; c++) {
      const ca = c * 2.1;
      crown.add(mesh(new T.SphereGeometry(.155, 10, 8), stdM('#795131', { roughness: .65 }), Math.cos(ca) * .21, -.15, Math.sin(ca) * .21));
    }
    for (let f = 0; f < 10; f++) {
      const upper = f >= 6;
      const fa = (upper ? (f - 6) / 4 : f / 6) * Math.PI * 2 + leanA + (upper ? .4 : 0);
      const fm = new T.Mesh(frondGeo, f % 2 ? frondMat1 : frondMat2);
      fm.rotation.y = fa; fm.rotation.z = upper ? .32 : -.08; fm.scale.setScalar(upper ? .76 : 1.0);
      fm.castShadow = true; fm.receiveShadow = true;
      crown.add(fm);
    }
    pg.add(crown);
    scene.add(pg);
    palms.push({ crown, ph: x + z });
  }
  // 5 棵退至天然畫框外緣的優雅椰子樹（中心沙灘完全清爽留白！）
  addPalm(-16.1, -4.4, 4.3, 3.0, 1.3);  // 燈塔小島最西角（往海面斜傾）
  addPalm(-4.2, -6.4, 4.7, 2.3, 1.25);  // 主島西北北緣
  addPalm(1.8, -7.2, 4.3, 1.5, 1.1);    // 主島正北高處
  addPalm(9.7, -5.5, 4.6, .6, 1.25);    // 茅草咖啡吧後方東北角
  addPalm(10.6, -.6, 4.1, -.1, 1.15);   // 主島最東端海角

  // ── 互動點與命中球 ──
  const hits = [];
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  function addHit(r, data, x, y, z, parent) {
    const m = new T.Mesh(new T.IcosahedronGeometry(r, 0), hitMat);
    m.position.set(x || 0, y || 0, z || 0);
    m.userData = data;
    (parent || scene).add(m);
    hits.push(m);
    return m;
  }
  const nightGlows = [];
  const pierPlankMat = new T.MeshStandardMaterial({ map: woodTex, color: '#D4AC7F', roughness: .84 });

  // ── 1. 獨立西北「燈塔礁岬小島」：紅白燈塔＋守塔人紅瓦小屋＋弧形跨海小木橋 ──
  const lhPos = { x: -14.3, z: -6.0 };
  const lhG = new T.Group();
  lhG.position.set(lhPos.x, Math.max(.42, lhIsleH(lhPos.x, lhPos.z) - .18), lhPos.z);
  const rockBase = mesh(new T.DodecahedronGeometry(1.75, 1), '#C0B7AC', 0, .28, 0);
  rockBase.scale.set(1.3, .62, 1.2); lhG.add(rockBase);
  const rock2 = mesh(new T.DodecahedronGeometry(1.0, 1), '#ABA196', 1.2, .08, .75);
  rock2.scale.set(1.25, .58, 1.05); lhG.add(rock2);
  lhG.add(mesh(new T.CylinderGeometry(.94, 1.04, .36, 24), '#DFD6C8', 0, .74, 0));
  const bands = [['#FFF9F0', .88, .77, .92], ['#DE584F', .77, .66, .92], ['#FFF9F0', .66, .56, .92], ['#DE584F', .56, .48, .88]];
  let ly = .88;
  bands.forEach(b => {
    lhG.add(mesh(new T.CylinderGeometry(b[2], b[1], b[3], 24), stdM(b[0], { roughness: .74 }), 0, ly + b[3] / 2, 0));
    ly += b[3];
  });
  lhG.add(mesh(new T.BoxGeometry(.46, .74, .14), '#FFF9F0', 0, 1.24, .84));
  lhG.add(mesh(new T.BoxGeometry(.36, .64, .16), '#7D543C', 0, 1.2, .85));
  lhG.add(mesh(new T.SphereGeometry(.036, 8, 6), '#F2C96B', .11, 1.18, .94));
  [2.3, 3.32].forEach((wy, wi) => {
    const wz = wi === 0 ? .71 : .59;
    const f0 = mesh(new T.CylinderGeometry(.175, .175, .09, 16), '#FFF8EE', 0, wy, wz); f0.rotation.x = Math.PI / 2; lhG.add(f0);
    const w0 = mesh(new T.CylinderGeometry(.13, .13, .11, 16), '#8AD8EE', 0, wy, wz + .02); w0.rotation.x = Math.PI / 2; lhG.add(w0);
  });
  lhG.add(mesh(new T.CylinderGeometry(.74, .58, .18, 24), '#4E4440', 0, ly + .08, 0));
  const railRing = mesh(new T.TorusGeometry(.71, .024, 8, 28), '#4E4440', 0, ly + .42, 0);
  railRing.rotation.x = Math.PI / 2; lhG.add(railRing);
  for (let b = 0; b < 12; b++) {
    const ba = b / 12 * Math.PI * 2;
    lhG.add(mesh(new T.CylinderGeometry(.016, .016, .28, 5), '#4E4440', Math.cos(ba) * .70, ly + .28, Math.sin(ba) * .70));
  }
  const glassDome = new T.Mesh(new T.CylinderGeometry(.44, .44, .7, 16), new T.MeshStandardMaterial({ color: '#E8F9FF', transparent: true, opacity: .45, roughness: .12 }));
  glassDome.position.y = ly + .52; lhG.add(glassDome);
  for (let m = 0; m < 8; m++) {
    const ma = m / 8 * Math.PI * 2;
    lhG.add(mesh(new T.CylinderGeometry(.016, .016, .7, 5), '#4E4440', Math.cos(ma) * .44, ly + .52, Math.sin(ma) * .44));
  }
  const lampMat = new T.MeshStandardMaterial({ color: '#FFF5C2', emissive: '#FFD264', emissiveIntensity: .45, roughness: .2 });
  const lampCore = new T.Mesh(new T.OctahedronGeometry(.27, 1), lampMat);
  lampCore.position.y = ly + .52; lhG.add(lampCore);
  lhG.add(mesh(new T.SphereGeometry(.50, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), '#DE584F', 0, ly + .86, 0));
  lhG.add(mesh(new T.CylinderGeometry(.02, .036, .44, 8), '#F2C96B', 0, ly + 1.52, 0));
  lhG.add(mesh(new T.SphereGeometry(.1, 10, 8), '#F6D27A', 0, ly + 1.34, 0));
  // 守塔人紅瓦小屋
  const cotG = new T.Group(); cotG.position.set(1.38, .66, .22); cotG.rotation.y = .32;
  cotG.add(mesh(new T.BoxGeometry(1.18, .88, 1.02), '#FFF7EC', 0, .44, 0));
  const cRoof = mesh(new T.ConeGeometry(.96, .56, 4), '#DE584F', 0, 1.14, 0);
  cRoof.rotation.y = Math.PI / 4; cRoof.scale.set(1.08, 1, .98); cotG.add(cRoof);
  const cWinMat = new T.MeshStandardMaterial({ color: '#FFF1BD', emissive: '#FFCC58', emissiveIntensity: .25, roughness: .3 });
  const cWin = new T.Mesh(new T.BoxGeometry(.3, .3, .05), cWinMat); cWin.position.set(0, .48, .51); cotG.add(cWin);
  nightGlows.push(cWinMat);
  lhG.add(cotG);
  const beamPivot = new T.Group(); beamPivot.position.y = ly + .52;
  const beamMat = new T.MeshBasicMaterial({ color: '#FFE994', transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide });
  [-1, 1].forEach(s => {
    const bm = new T.Mesh(new T.ConeGeometry(2.2, 14, 16, 1, true), beamMat);
    bm.rotation.z = s * Math.PI / 2; bm.position.x = s * 7.1; beamPivot.add(bm);
  });
  lhG.add(beamPivot);
  const lhLight = new T.PointLight('#FFD770', 0, 18); lhLight.position.y = ly + .52; lhG.add(lhLight);
  scene.add(lhG);
  addHit(2.4, { kind: 'isl_act', k: 'lighthouse', x: lhPos.x, z: lhPos.z }, lhPos.x, 2.8, lhPos.z);

  // 連接主島與燈塔小島的「弧形跨海原木小橋」
  const brG = new T.Group();
  const brA = new T.Vector3(-8.4, .34, -3.3), brB = new T.Vector3(-11.2, .44, -4.5);
  const brMid = new T.Vector3(-9.8, .92, -3.9);
  const brCv = new T.CatmullRomCurve3([brA, brMid, brB]);
  const brLen = 11;
  for (let i = 0; i <= brLen; i++) {
    const t = i / brLen, pt = brCv.getPoint(t), tan = brCv.getTangent(t);
    const pl = mesh(new T.BoxGeometry(1.25, .08, .28), i % 2 ? pierPlankMat : '#BC9062', pt.x, pt.y, pt.z);
    pl.rotation.y = Math.atan2(tan.x, tan.z);
    brG.add(pl);
    if (i === 0 || i === 5 || i === brLen) {
      const perp = new T.Vector3(-tan.z, 0, tan.x).normalize();
      [-.58, .58].forEach(s => {
        brG.add(mesh(new T.CylinderGeometry(.055, .065, 1.15, 7), '#7A583D', pt.x + perp.x * s, pt.y - .05, pt.z + perp.z * s));
        brG.add(mesh(new T.SphereGeometry(.065, 7, 5), '#E0B98A', pt.x + perp.x * s, pt.y + .54, pt.z + perp.z * s));
      });
    }
  }
  [-.58, .58].forEach(s => {
    const rPts = [0, .5, 1].map(t => {
      const pt = brCv.getPoint(t), tan = brCv.getTangent(t);
      const perp = new T.Vector3(-tan.z, 0, tan.x).normalize();
      return new T.Vector3(pt.x + perp.x * s, pt.y + .46, pt.z + perp.z * s);
    });
    brG.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rPts), 14, .022, 6, false), '#E8D5B0', 0, 0, 0));
  });
  scene.add(brG);

  // ── 2. 東南延伸長原木棧道＋救生圈＋「回小花園」木牌 ──
  const pierG = new T.Group();
  pierG.position.set(6.4, 0, 5.2);
  pierG.rotation.y = .52;
  for (let i = 0; i < 16; i++) {
    pierG.add(mesh(new T.BoxGeometry(1.86, .09, .42), i % 3 === 0 ? '#BD9164' : pierPlankMat, 0, .42, i * .5));
  }
  [-.74, .74].forEach(bx => { pierG.add(mesh(new T.BoxGeometry(.12, .12, 7.8), '#856042', bx, .34, 3.8)); });
  for (let i = 0; i < 5; i++) {
    const pz = i * 1.85;
    [-.9, .9].forEach(px => {
      pierG.add(mesh(new T.CylinderGeometry(.08, .095, 1.42, 8), '#7B593D', px, .15, pz));
      pierG.add(mesh(new T.SphereGeometry(.092, 8, 6), '#DFB989', px, .88, pz));
      if (i < 4) {
        const ropeCv = new T.CatmullRomCurve3([
          new T.Vector3(px, .76, pz), new T.Vector3(px, .58, pz + .925), new T.Vector3(px, .76, pz + 1.85)
        ]);
        pierG.add(mesh(new T.TubeGeometry(ropeCv, 10, .024, 6, false), '#E8D5B0', 0, 0, 0));
      }
    });
    if (i === 1 || i === 4) {
      const lm = new T.MeshStandardMaterial({ color: '#FFF4C8', emissive: '#FFD060', emissiveIntensity: .32, roughness: .25 });
      const lb = new T.Mesh(new T.CylinderGeometry(.095, .078, .22, 8), lm);
      lb.position.set(.9, 1.12, pz); pierG.add(lb);
      pierG.add(mesh(new T.ConeGeometry(.15, .11, 6), '#4E413B', .9, 1.28, pz));
      nightGlows.push(lm);
    }
  }
  const buoyG = new T.Group(); buoyG.position.set(-.98, .58, 3.7); buoyG.rotation.y = Math.PI / 2;
  buoyG.add(mesh(new T.TorusGeometry(.27, .078, 10, 20), '#FFF9F2', 0, 0, 0));
  for (let q = 0; q < 4; q++) {
    const band = mesh(new T.TorusGeometry(.27, .082, 8, 6, .48), '#E55C54', 0, 0, 0);
    band.rotation.z = q * Math.PI / 2 - .24; buoyG.add(band);
  }
  pierG.add(buoyG);

  // ── 棧橋盡頭「精緻海島釣魚站：多節竹竿＋金銅捲線器＋木質釣魚箱＋活魚水桶＋竹撈網＋浮標游魚」──
  const pierFishStation = new T.Group();
  pierFishStation.position.set(0, .47, 0);
  // 釣魚箱（溫潤雪松木箱＋金屬扣鎖）
  pierFishStation.add(mesh(new T.BoxGeometry(.46, .28, .3), '#C8925A', -.58, .14, 7.15));
  pierFishStation.add(mesh(new T.BoxGeometry(.48, .06, .32), '#B17A45', -.58, .29, 7.15));
  pierFishStation.add(mesh(new T.BoxGeometry(.08, .05, .04), '#F2C96B', -.58, .26, 7.31));
  // 活魚小水桶（裡面有清澈海水與繞圈游動的小橘魚！）
  pierFishStation.add(mesh(new T.CylinderGeometry(.19, .15, .3, 14), '#8AD4E8', -.16, .15, 7.22));
  const bktRim = mesh(new T.TorusGeometry(.19, .016, 6, 16), '#FFFDF8', -.16, .3, 7.22); bktRim.rotation.x = Math.PI / 2; pierFishStation.add(bktRim);
  pierFishStation.add(mesh(new T.CylinderGeometry(.175, .175, .02, 14), '#54E0E8', -.16, .24, 7.22));
  const bktFish = new T.Group(); bktFish.position.set(-.16, .25, 7.22);
  const bfBody = mesh(new T.SphereGeometry(.045, 8, 6), '#FF8642', .06, 0, 0); bfBody.scale.set(1.5, .8, .55); bktFish.add(bfBody);
  pierFishStation.add(bktFish);
  // 靠在木柱旁的手工竹製撈網
  const netG = new T.Group(); netG.position.set(-.76, .02, 6.45); netG.rotation.set(-.18, .25, .14);
  netG.add(mesh(new T.CylinderGeometry(.016, .018, 1.15, 6), '#C99E5E', 0, .55, 0));
  const netHoop = mesh(new T.TorusGeometry(.18, .016, 6, 14), '#B5894B', 0, 1.28, 0); netG.add(netHoop);
  const netMesh = mesh(new T.ConeGeometry(.18, .3, 10, 1, true), new T.MeshBasicMaterial({ color: '#FAF2E2', transparent: true, opacity: .65, side: T.DoubleSide }), 0, 1.28, -.14);
  netMesh.rotation.x = Math.PI / 2; netG.add(netMesh);
  pierFishStation.add(netG);
  // 小木釣魚凳（靠右側退後一點，讓出充裕站位給釣魚人物不穿模）
  pierFishStation.add(mesh(new T.BoxGeometry(.42, .05, .3), '#D8B07E', .52, .24, 5.88));
  [[-.15, -.1], [.15, -.1], [-.15, .1], [.15, .1]].forEach(lg => {
    pierFishStation.add(mesh(new T.CylinderGeometry(.024, .028, .24, 6), '#9E7348', .52 + lg[0], .12, 5.88 + lg[1]));
  });
  pierG.add(pierFishStation);

  // 可動態抬起彎曲的精緻多節竹製釣魚竿＋捲線器＋浮標＋浮標下小魚群
  const rodG = new T.Group(); rodG.position.set(.34, .82, 7.12);
  const rodPivot = new T.Group();
  const rodCv = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0), new T.Vector3(.18, .72, .48), new T.Vector3(.42, 1.24, 1.22), new T.Vector3(.66, 1.38, 2.02)
  ]);
  rodPivot.add(mesh(new T.TubeGeometry(rodCv, 16, .024, 7, false), '#CFA15B', 0, 0, 0));
  [0.25, 0.52, 0.78].forEach(u => {
    const p = rodCv.getPoint(u);
    rodPivot.add(mesh(new T.SphereGeometry(.028, 6, 5), '#7C5432', p.x, p.y, p.z));
  });
  rodPivot.add(mesh(new T.CylinderGeometry(.038, .042, .28, 8), '#6E4A30', .02, .12, .06));
  // 金銅色紡車捲線器
  const reel = mesh(new T.CylinderGeometry(.058, .058, .05, 10), '#E6B85C', .1, .26, .18); reel.rotation.z = Math.PI / 2; rodPivot.add(reel);
  rodPivot.add(mesh(new T.SphereGeometry(.022, 6, 5), '#5A402E', .15, .26, .2));
  rodG.add(rodPivot);
  const fishLine = new T.Mesh(new T.CylinderGeometry(.0055, .0055, 1.56, 4), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .78 }));
  fishLine.position.set(.66, .64, 2.02); rodG.add(fishLine);
  const bobberG = new T.Group(); bobberG.position.set(.66, -.74, 2.02);
  bobberG.add(mesh(new T.SphereGeometry(.105, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#F05E54', 0, 0, 0));
  bobberG.add(mesh(new T.SphereGeometry(.105, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#FFFDF8', 0, 0, 0));
  bobberG.add(mesh(new T.CylinderGeometry(.012, .012, .18, 6), '#FFFDF8', 0, .14, 0));
  const fishRipple = new T.Mesh(new T.RingGeometry(.16, .26, 22), new T.MeshBasicMaterial({ color: '#E8FEFF', transparent: true, opacity: .72, side: T.DoubleSide, depthWrite: false }));
  fishRipple.rotation.x = -Math.PI / 2; fishRipple.position.y = .02; bobberG.add(fishRipple);
  rodG.add(bobberG);
  // 浮標底下繞圈游的 3 隻好奇熱帶小魚
  const pierFishes = ['#FF8538', '#4EC8FF', '#FFDE4A'].map((fc, fi) => {
    const fg = new T.Group();
    const bd = mesh(new T.SphereGeometry(.11, 8, 6), fc); bd.scale.set(1.5, .8, .5); bd.castShadow = false; fg.add(bd);
    const tl = mesh(new T.ConeGeometry(.075, .13, 4), '#FFFFFF', -.17, 0, 0); tl.rotation.z = -Math.PI / 2; tl.castShadow = false; fg.add(tl);
    fg.userData = { ph: fi * 2.1, r: .42 + fi * .16 };
    bobberG.add(fg);
    return fg;
  });
  // 拉竿上鉤時躍出水面的 3D 發亮小魚特效
  const catchFishG = new T.Group(); catchFishG.visible = false;
  const cfBody = mesh(new T.SphereGeometry(.18, 12, 10), '#FF8538', 0, 0, 0); cfBody.scale.set(1.6, .88, .52); catchFishG.add(cfBody);
  const cfStr = mesh(new T.CylinderGeometry(.12, .12, .06, 10), '#FFFFFF', .02, 0, 0); cfStr.rotation.z = Math.PI / 2; catchFishG.add(cfStr);
  const cfTail = mesh(new T.ConeGeometry(.13, .22, 5), '#FFD65A', -.28, 0, 0); cfTail.rotation.z = -Math.PI / 2; catchFishG.add(cfTail);
  rodG.add(catchFishG);
  const fishStar = new T.Mesh(new T.OctahedronGeometry(.14, 0), new T.MeshBasicMaterial({ color: '#FFE066' }));
  fishStar.position.set(.66, 1.85, 2.02); rodG.add(fishStar);
  pierG.add(rodG);
  scene.add(pierG);
  pierG.updateMatrixWorld(true);
  const fishWorld = bobberG.getWorldPosition(new T.Vector3());
  const pierEntryWorld = pierG.localToWorld(new T.Vector3(0, .47, .35));
  const pierAnglerWorld = pierG.localToWorld(new T.Vector3(.24, .47, 6.84));
  const pierCheerWorld = pierG.localToWorld(new T.Vector3(-.46, .47, 6.18));
  addHit(2.3, { kind: 'isl_act', k: 'fish', x: fishWorld.x, z: fishWorld.z }, fishWorld.x, .65, fishWorld.z);

  const signG = new T.Group();
  const sPos = { x: 4.8, z: 4.9 };
  obstacles.push({ x: sPos.x, z: sPos.z, r: .68 });
  signG.position.set(sPos.x, Math.max(.22, islandH(sPos.x, sPos.z)), sPos.z);
  signG.rotation.y = .45;
  signG.add(mesh(new T.CylinderGeometry(.06, .072, 1.4, 8), '#7D5B3E', 0, .68, -.05));
  signG.add(mesh(new T.BoxGeometry(1.18, .4, .07), '#F7E7C8', 0, 1.15, .02));
  const signC = document.createElement('canvas'); signC.width = 256; signC.height = 96;
  const sctx = signC.getContext('2d');
  sctx.fillStyle = '#FAF0DA'; sctx.fillRect(0, 0, 256, 96);
  sctx.strokeStyle = '#735640'; sctx.lineWidth = 7; sctx.strokeRect(6, 6, 244, 84);
  sctx.fillStyle = '#584132'; sctx.font = 'bold 34px sans-serif'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
  sctx.fillText('回小花園 ›', 128, 49);
  const signTex = new T.CanvasTexture(signC);
  const signFace = new T.Mesh(new T.PlaneGeometry(1.08, .35), new T.MeshBasicMaterial({ map: signTex }));
  signFace.position.set(0, 1.15, .06); signG.add(signFace);
  const signBack = signFace.clone(); signBack.rotation.y = Math.PI; signBack.position.z = -.02; signG.add(signBack);
  scene.add(signG);
  addHit(1.0, { kind: 'isl_act', k: 'home', x: sPos.x, z: sPos.z }, sPos.x, 1.1, sPos.z);

  // ── 3. 海上白紗雙人吊床涼亭（獨立置於東側開闊清澈海域，四周全玻璃海！）──
  const hamPos = { x: 13.6, z: 5.2 };
  const hamG = new T.Group();
  hamG.position.set(hamPos.x, 0, hamPos.z);
  hamG.rotation.y = -.42;
  [[-1.38, -.72], [1.38, -.72], [-1.38, .72], [1.38, .72]].forEach(p => {
    hamG.add(mesh(new T.CylinderGeometry(.075, .09, 2.75, 8), '#8A6343', p[0], .78, p[1]));
  });
  [-.72, .72].forEach(pz => { hamG.add(mesh(new T.BoxGeometry(2.9, .1, .1), '#A67C54', 0, 2.15, pz)); });
  [-1.38, 1.38].forEach(px => { hamG.add(mesh(new T.BoxGeometry(.1, .1, 1.58), '#A67C54', px, 2.15, 0)); });
  const drapeMat = new T.MeshStandardMaterial({ color: '#FFFDF8', transparent: true, opacity: .78, roughness: .9, side: T.DoubleSide });
  const topCloth = mesh(new T.BoxGeometry(2.8, .04, 1.52), drapeMat, 0, 2.22, 0);
  topCloth.castShadow = false; hamG.add(topCloth);
  const curtains = [-1.34, 1.34].map(cx => {
    const cm = new T.Mesh(new T.PlaneGeometry(.46, 1.55), drapeMat);
    cm.position.set(cx, 1.42, .7); hamG.add(cm); return cm;
  });
  const hamSwing = new T.Group(); hamSwing.position.y = 1.48;
  const hamCurve = new T.CatmullRomCurve3([
    new T.Vector3(-1.32, 0, 0), new T.Vector3(-.68, -.62, 0), new T.Vector3(0, -.82, 0),
    new T.Vector3(.68, -.62, 0), new T.Vector3(1.32, 0, 0)
  ]);
  const hamPts = hamCurve.getPoints(18);
  const hVerts = [], hIdx = [];
  hamPts.forEach((pt, i) => {
    const w = .74 * Math.sin(Math.max(.1, i / 18) * Math.PI);
    hVerts.push(pt.x, pt.y, -w, pt.x, pt.y, w);
    if (i > 0) { const a = (i - 1) * 2; hIdx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  });
  const hamGeo = new T.BufferGeometry();
  hamGeo.setAttribute('position', new T.Float32BufferAttribute(hVerts, 3));
  hamGeo.setIndex(hIdx); hamGeo.computeVertexNormals();
  const hamCloth = new T.Mesh(hamGeo, new T.MeshToonMaterial({ color: '#FFF5E4', gradientMap: GM, side: T.DoubleSide }));
  hamCloth.castShadow = true; hamSwing.add(hamCloth);
  [-.42, .42].forEach(px => {
    const pil = mesh(new T.SphereGeometry(.23, 10, 8), px < 0 ? '#F69BA8' : '#85D5E0', px, -.66, 0);
    pil.scale.set(1.15, .52, 1.32); hamSwing.add(pil);
  });
  hamG.add(hamSwing);
  scene.add(hamG);
  addHit(1.85, { kind: 'isl_act', k: 'hammock', x: hamPos.x, z: hamPos.z }, hamPos.x, 1.0, hamPos.z);

  // ── 4. 手工尖頭雙人木船（停靠在棧道左側寬敞海域）──
  const boatDock = { x: 6.4, z: 12.8, rot: .52 };
  const boatG = new T.Group();
  boatG.position.set(boatDock.x, .16, boatDock.z);
  boatG.rotation.y = boatDock.rot;
  function buildBoatGeo(inset) {
    const L = 14, verts = [], idx = [];
    for (let i = 0; i <= L; i++) {
      const t = i / L, z = (t - .5) * 3.05;
      const w = Math.sin(t * Math.PI) * (.94 - (inset || 0));
      const yTop = .46 + Math.pow(Math.abs(t - .5) * 2, 2.2) * .16;
      const yBot = -.04 + Math.pow(Math.abs(t - .5) * 2, 2.5) * .28;
      verts.push(-w, yTop, z,  -w * .62, yBot, z,  w * .62, yBot, z,  w, yTop, z);
      if (i > 0) {
        const a = (i - 1) * 4, b = i * 4;
        for (let s = 0; s < 3; s++) idx.push(a + s, a + s + 1, b + s + 1,  a + s, b + s + 1, b + s);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const boatHull = new T.Mesh(buildBoatGeo(0), stdM('#64C0DF', { roughness: .55, side: T.DoubleSide }));
  boatHull.castShadow = true; boatHull.receiveShadow = true; boatG.add(boatHull);
  const boatIn = new T.Mesh(buildBoatGeo(.07), stdM('#F4E2C2', { roughness: .82, side: T.DoubleSide }));
  boatIn.position.y = .02; boatG.add(boatIn);
  const deck = mesh(new T.BoxGeometry(.98, .06, 2.1), '#DFBA88', 0, .14, 0); deck.castShadow = false; boatG.add(deck);
  [-.46, .46].forEach((bz, bi) => {
    boatG.add(mesh(new T.BoxGeometry(1.38, .08, .36), '#C59563', 0, .34, bz));
    boatG.add(mesh(new T.BoxGeometry(.98, .07, .28), bi ? '#F6A8B6' : '#FFF4DC', 0, .40, bz));
  });
  boatG.add(mesh(new T.CylinderGeometry(.016, .02, .68, 6), '#8B6240', 0, .78, 1.42));
  const bFlag = mesh(new T.ConeGeometry(.14, .34, 3), '#F27B8A', 0, 1.0, 1.28);
  bFlag.rotation.x = -Math.PI / 2; bFlag.scale.set(.15, 1, 1); boatG.add(bFlag);
  const oars = [-1, 1].map(s => {
    const og = new T.Group(); og.position.set(s * .85, .46, 0);
    const shaft = mesh(new T.CylinderGeometry(.026, .03, 1.38, 6), '#A87C51', s * .42, -.12, 0);
    shaft.rotation.z = s * 1.15; og.add(shaft);
    const paddle = mesh(new T.BoxGeometry(.38, .045, .17), '#F29A86', s * 1.04, -.38, 0);
    paddle.rotation.z = s * .35; og.add(paddle);
    boatG.add(og); return og;
  });
  scene.add(boatG);
  addHit(1.8, { kind: 'isl_act', k: 'boat', x: boatDock.x, z: boatDock.z }, 0, .5, 0, boatG);

  // ── 5. 東北草丘露台「南洋茅草咖啡花屋」（遠離沙灘獨立成景）──
  const barPos = { x: 6.8, z: -3.6 };
  obstacles.push({ x: barPos.x, z: barPos.z, r: 2.35 });
  const barG = new T.Group();
  barG.position.set(barPos.x, Math.max(.34, islandH(barPos.x, barPos.z) + .09), barPos.z);
  barG.rotation.y = -.22;
  barG.add(mesh(new T.BoxGeometry(3.0, .16, 2.35), pierPlankMat, 0, .07, .22));
  barG.add(mesh(new T.BoxGeometry(2.35, .94, .88), '#C59664', 0, .58, -.1));
  for (let sl = -5; sl <= 5; sl++) {
    barG.add(mesh(new T.CylinderGeometry(.045, .045, .86, 6), sl % 2 ? '#D7AE7A' : '#B68654', sl * .21, .58, .35));
  }
  barG.add(mesh(new T.BoxGeometry(2.58, .11, 1.08), '#F7E7CA', 0, 1.08, -.1));
  [[-1.14, -.48], [1.14, -.48], [-1.14, .38], [1.14, .38]].forEach(p => {
    barG.add(mesh(new T.CylinderGeometry(.07, .08, 2.4, 8), '#855E3F', p[0], 1.26, p[1]));
  });
  const thatchMat = new T.MeshStandardMaterial({ map: thatchTex, color: '#ECD088', roughness: .92 });
  const roof1 = mesh(new T.ConeGeometry(2.2, .94, 6), thatchMat, 0, 2.68, -.05);
  roof1.scale.set(1.2, 1, .88); barG.add(roof1);
  const roof2 = mesh(new T.ConeGeometry(1.58, .66, 6), '#F1D996', 0, 3.0, -.05);
  roof2.scale.set(1.16, 1, .86); barG.add(roof2);
  barG.add(mesh(new T.SphereGeometry(.14, 8, 6), '#855E3F', 0, 3.35, -.05));
  const flagCols = ['#F696A8', '#FFE074', '#86DCF0', '#A4DF8E', '#F8B488'];
  for (let b = 0; b < 5; b++) {
    const bx = -1.05 + b * .525, by = 2.28 - Math.sin(b / 4 * Math.PI) * .12;
    const fl = mesh(new T.ConeGeometry(.14, .24, 3), flagCols[b], bx, by - .09, 1.08);
    fl.rotation.z = Math.PI; fl.scale.set(1, 1, .22); barG.add(fl);
    const bm = new T.MeshStandardMaterial({ color: '#FFF3C4', emissive: '#FFCC5C', emissiveIntensity: .35, roughness: .25 });
    const bulb = new T.Mesh(new T.SphereGeometry(.068, 8, 6), bm);
    bulb.position.set(bx, by + .04, 1.12); barG.add(bulb);
    nightGlows.push(bm);
  }
  [-.52, .52].forEach((cx, i) => {
    barG.add(mesh(new T.SphereGeometry(.15, 10, 8), '#7D5436', cx, 1.24, .05));
    const straw = mesh(new T.CylinderGeometry(.015, .015, .3, 5), '#FFF8EC', cx + .04, 1.40, .05);
    straw.rotation.z = -.25; barG.add(straw);
    barG.add(mesh(new T.ConeGeometry(.15, .08, 8), i ? '#F688A2' : '#7AD5E8', cx + .09, 1.50, .05));
  });
  const pine = mesh(new T.SphereGeometry(.13, 10, 8), '#F5B942', 0, 1.26, -.04); pine.scale.set(.85, 1.25, .85); barG.add(pine);
  barG.add(mesh(new T.ConeGeometry(.09, .18, 5), '#5EA652', 0, 1.45, -.04));
  const surfG = new T.Group(); surfG.position.set(1.48, .9, .12); surfG.rotation.set(-.12, -.35, -.16);
  const sBoard = mesh(new T.SphereGeometry(.38, 12, 10), '#8CE2E6', 0, 0, 0);
  sBoard.scale.set(.78, 2.35, .14); surfG.add(sBoard);
  surfG.add(mesh(new T.BoxGeometry(.14, 1.42, .12), '#FFF7E8', 0, 0, .01));
  surfG.add(mesh(new T.BoxGeometry(.48, .18, .12), '#F58FA0', 0, .28, .01));
  barG.add(surfG);
  [-.58, .58].forEach((sx, si) => {
    barG.add(mesh(new T.CylinderGeometry(.24, .22, .09, 14), '#F5E4C3', sx, .64, .92));
    barG.add(mesh(new T.CylinderGeometry(.2, .2, .05, 14), si ? '#F7A9B8' : '#96DBEC', sx, .70, .92));
    barG.add(mesh(new T.CylinderGeometry(.05, .06, .52, 8), '#855E3F', sx, .38, .92));
  });
  scene.add(barG);
  addHit(2.0, { kind: 'isl_act', k: 'bar', x: barPos.x, z: barPos.z }, barPos.x, 1.5, barPos.z);

  // ── 6. 西側開闊海灘「精緻度假雙人躺椅＆荷葉邊條紋遮陽傘」（四腳實木床架、扶手、條紋軟墊、頭枕、沙灘拖鞋與鳳梨特調！）──
  const lngPos = { x: -3.2, z: 2.2 };
  obstacles.push({ x: lngPos.x, z: lngPos.z, r: 2.35 });
  const lngG = new T.Group();
  lngG.position.set(lngPos.x, Math.max(.22, islandH(lngPos.x, lngPos.z)), lngPos.z);
  lngG.rotation.y = .18;
  const pole = mesh(new T.CylinderGeometry(.055, .068, 2.52, 8), '#EBD8B7', 0, 1.24, -.45);
  pole.rotation.z = .04; lngG.add(pole);
  lngG.add(mesh(new T.CylinderGeometry(.24, .28, .09, 14), '#CBB28D', 0, .045, -.45));
  const umb = new T.Group(); umb.position.set(-.05, 2.42, -.45); umb.rotation.z = .04;
  for (let u = 0; u < 10; u++) {
    const ua = u / 10 * Math.PI * 2;
    umb.add(mesh(new T.ConeGeometry(1.66, .58, 10, 1, false, ua, Math.PI / 5), u % 2 ? '#6EC3E0' : '#FFF9F0', 0, 0, 0));
    const fr = mesh(new T.SphereGeometry(.19, 8, 6), u % 2 ? '#6EC3E0' : '#FFF9F0', Math.cos(ua + .3) * 1.56, -.29, Math.sin(ua + .3) * 1.56);
    fr.scale.set(1.2, .52, .65); umb.add(fr);
  }
  umb.add(mesh(new T.SphereGeometry(.1, 8, 6), '#F2C96B', 0, .33, 0));
  lngG.add(umb);
  [-.92, .92].forEach((lx, i) => {
    const cg = new T.Group(); cg.position.set(lx, 0, .14);
    const padCol = i ? '#F8AEBE' : '#8FD8EE', stripeCol = '#FFFDF8';
    // 四根穩固柚木椅腳＋側邊框條＋木條床架
    [[-.36, -.48], [.36, -.48], [-.36, .66], [.36, .66]].forEach(lg => {
      cg.add(mesh(new T.CylinderGeometry(.038, .044, .28, 8), '#A97C50', lg[0], .14, lg[1]));
    });
    [-.39, .39].forEach(rx => {
      cg.add(mesh(new T.BoxGeometry(.07, .09, 1.38), '#C89866', rx, .27, .08));
      // 圓潤弧形扶手
      cg.add(mesh(new T.BoxGeometry(.075, .055, .72), '#D7AA78', rx, .46, -.02));
      cg.add(mesh(new T.CylinderGeometry(.026, .03, .2, 6), '#A97C50', rx, .36, -.34));
      cg.add(mesh(new T.CylinderGeometry(.026, .03, .2, 6), '#A97C50', rx, .36, .3));
    });
    for (let sl = 0; sl < 6; sl++) {
      cg.add(mesh(new T.BoxGeometry(.74, .04, .14), sl % 2 ? '#D9AF7E' : '#C99C6B', 0, .28, -.44 + sl * .22));
    }
    // 傾斜實木靠背＋後撐桿
    const backG = new T.Group(); backG.position.set(0, .30, -.36); backG.rotation.x = -.58;
    [-.38, .38].forEach(bx => { backG.add(mesh(new T.BoxGeometry(.065, .86, .06), '#C89866', bx, .42, 0)); });
    for (let bs = 0; bs < 4; bs++) {
      backG.add(mesh(new T.BoxGeometry(.72, .12, .04), '#D9AF7E', 0, .14 + bs * .2, 0));
    }
    // 靠背條紋軟墊＋綁帶圓頭枕
    backG.add(mesh(new T.BoxGeometry(.72, .78, .075), padCol, 0, .40, .055));
    for (let st0 = -1; st0 <= 1; st0++) {
      backG.add(mesh(new T.BoxGeometry(.1, .785, .08), stripeCol, st0 * .22, .40, .057));
    }
    const pil = mesh(new T.CylinderGeometry(.095, .095, .52, 12), '#FFFDF7', 0, .68, .12);
    pil.rotation.z = Math.PI / 2; pil.scale.set(1, 1, .75); backG.add(pil);
    cg.add(backG);
    // 靠背後斜木撐架
    const brace = mesh(new T.BoxGeometry(.64, .045, .44), '#A97C50', 0, .34, -.64); brace.rotation.x = .65; cg.add(brace);
    // 躺椅水平條紋軟墊（表面高度 y = 0.365）
    cg.add(mesh(new T.BoxGeometry(.72, .085, 1.12), padCol, 0, .33, .22));
    for (let st1 = -1; st1 <= 1; st1++) {
      cg.add(mesh(new T.BoxGeometry(.1, .088, 1.125), stripeCol, st1 * .22, .332, .22));
    }
    // 躺椅腳邊可愛沙灘拖鞋（擺在沙地上！）
    const slipX = i ? .56 : -.56;
    [-.07, .07].forEach((dx, di) => {
      const slp = mesh(new T.SphereGeometry(.09, 8, 6), i ? '#F68AA2' : '#5EBDE0', slipX + dx, .025, .62 + di * .04);
      slp.scale.set(.68, .22, 1.42); slp.rotation.y = (i ? -.25 : .25) + di * .12; cg.add(slp);
    });
    lngG.add(cg);
  });
  // 中間竹編小圓桌＋鳳梨草莓特調＋小陽傘吸管
  lngG.add(mesh(new T.CylinderGeometry(.32, .3, .06, 16), '#E7C89C', 0, .44, .18));
  lngG.add(mesh(new T.CylinderGeometry(.055, .08, .44, 8), '#A67C54', 0, .22, .18));
  lngG.add(mesh(new T.CylinderGeometry(.22, .24, .04, 14), '#C8A176', 0, .02, .18));
  [-.11, .11].forEach((dx, i) => {
    lngG.add(mesh(new T.CylinderGeometry(.062, .048, .17, 10), i ? '#FF9EB2' : '#FFE074', dx, .55, .18));
    const stw = mesh(new T.CylinderGeometry(.009, .009, .2, 5), '#FFFFFF', dx + .025, .67, .18); stw.rotation.z = -.24; lngG.add(stw);
    lngG.add(mesh(new T.ConeGeometry(.09, .045, 7), i ? '#7AD5E8' : '#F688A2', dx + .05, .74, .18));
  });
  scene.add(lngG);
  addHit(2.15, { kind: 'isl_act', k: 'lounger', x: lngPos.x, z: lngPos.z }, lngPos.x, 1.0, lngPos.z);

  // ── 7. 西南獨立海景沙嘴「漂流木鮮花拍照拱門」（純海景背景，完全無遮擋！）──
  const archPos = { x: -7.8, z: 3.9 };
  obstacles.push({ x: archPos.x, z: archPos.z, r: 1.5 });
  const archG = new T.Group();
  archG.position.set(archPos.x, Math.max(.2, islandH(archPos.x, archPos.z)), archPos.z);
  archG.rotation.y = .48;
  const archCv = new T.CatmullRomCurve3([
    new T.Vector3(-1.12, 0, 0), new T.Vector3(-1.08, 1.5, 0), new T.Vector3(-.68, 2.32, 0),
    new T.Vector3(0, 2.65, 0),
    new T.Vector3(.68, 2.32, 0), new T.Vector3(1.08, 1.5, 0), new T.Vector3(1.12, 0, 0)
  ]);
  archG.add(mesh(new T.TubeGeometry(archCv, 28, .09, 8, false), '#D9C09E', 0, 0, 0));
  for (let f = 0; f < 13; f++) {
    const t = .14 + f / 12 * .72, pt = archCv.getPoint(t);
    const lf = mesh(new T.SphereGeometry(.17, 8, 6), f % 2 ? '#6EB85B' : '#85CB70', pt.x, pt.y, pt.z + (f % 2 ? .06 : -.06));
    lf.scale.set(1.2, .55, .85); archG.add(lf);
    const fc = f % 3 === 0 ? '#FFF9EB' : f % 3 === 1 ? '#FF9EB2' : '#FFE078';
    archG.add(mesh(new T.SphereGeometry(.1, 8, 6), fc, pt.x, pt.y + .06, pt.z + .11));
  }
  scene.add(archG);
  addHit(1.7, { kind: 'isl_act', k: 'arch', x: archPos.x, z: archPos.z }, archPos.x, 1.4, archPos.z);

  // ── 8. 東側海灘「精緻多塔沙堡」＆ 北側草地邊緣「石圈營火」＆ 西南「許願漂流瓶」──
  const casPos = { x: 2.2, z: 5.0 };
  obstacles.push({ x: casPos.x, z: casPos.z, r: 1.35 });
  const casG = new T.Group();
  casG.position.set(casPos.x, Math.max(.18, islandH(casPos.x, casPos.z)), casPos.z);
  casG.add(mesh(new T.CylinderGeometry(.95, 1.08, .14, 16), '#EBD0A2', 0, .06, 0));
  casG.add(mesh(new T.BoxGeometry(.98, .54, .98), '#EED4A6', 0, .35, 0));
  casG.add(mesh(new T.CylinderGeometry(.25, .29, .95, 12), '#F2DCBA', 0, .6, 0));
  casG.add(mesh(new T.ConeGeometry(.31, .44, 12), '#DFBE87', 0, 1.28, 0));
  casG.add(mesh(new T.CylinderGeometry(.012, .012, .38, 4), '#7D5B3E', 0, 1.58, 0));
  casG.add(mesh(new T.BoxGeometry(.22, .12, .02), '#F47C8E', .11, 1.70, 0));
  casG.add(mesh(new T.BoxGeometry(.26, .34, .08), '#A8875B', 0, .28, .49));
  [[-.48, -.48], [.48, -.48], [-.48, .48], [.48, .48]].forEach((t, i) => {
    casG.add(mesh(new T.CylinderGeometry(.17, .21, .74, 10), '#E6C896', t[0], .43, t[1]));
    casG.add(mesh(new T.ConeGeometry(.21, .29, 10), '#D9B67E', t[0], .92, t[1]));
    if (i === 0 || i === 3) {
      casG.add(mesh(new T.CylinderGeometry(.012, .012, .28, 4), '#7D5B3E', t[0], 1.14, t[1]));
      casG.add(mesh(new T.BoxGeometry(.16, .09, .02), i ? '#6CC5E0' : '#FFE074', t[0] + .08, 1.24, t[1]));
    }
  });
  casG.add(mesh(new T.CylinderGeometry(.16, .12, .24, 10), '#FF9EB2', .84, .14, .36));
  scene.add(casG);
  addHit(1.15, { kind: 'isl_act', k: 'castle', x: casPos.x, z: casPos.z }, casPos.x, .65, casPos.z);

  const firePos = { x: .6, z: -2.6 };
  obstacles.push({ x: firePos.x, z: firePos.z, r: 1.15 });
  const fireG = new T.Group();
  fireG.position.set(firePos.x, Math.max(.22, islandH(firePos.x, firePos.z)), firePos.z);
  for (let r = 0; r < 9; r++) {
    const ra = r / 9 * Math.PI * 2;
    const rk = mesh(new T.DodecahedronGeometry(.15, 0), r % 2 ? '#C5BDB2' : '#ADA499', Math.cos(ra) * .52, .06, Math.sin(ra) * .52);
    rk.scale.set(1.2, .65, 1); fireG.add(rk);
  }
  for (let lg = 0; lg < 3; lg++) {
    const l0 = mesh(new T.CylinderGeometry(.06, .07, .62, 6), '#7C563B', 0, .1, 0);
    l0.rotation.set(Math.PI / 2 - .25, lg * 2.1, 0); fireG.add(l0);
  }
  // 營火旁兩顆編織圓坐墊
  [[-.92, .55, '#F8B9C6'], [.92, .55, '#A9DCF0']].forEach(c => {
    const cs = mesh(new T.CylinderGeometry(.32, .34, .12, 14), c[2], c[0], .06, c[1]);
    fireG.add(cs);
  });
  const flameG = new T.Group(); flameG.visible = false;
  const fl1 = new T.Mesh(new T.ConeGeometry(.24, .6, 8), new T.MeshBasicMaterial({ color: '#FF9442', transparent: true, opacity: .88 }));
  fl1.position.y = .34; flameG.add(fl1);
  const fl2 = new T.Mesh(new T.ConeGeometry(.13, .38, 7), new T.MeshBasicMaterial({ color: '#FFF088' }));
  fl2.position.y = .28; flameG.add(fl2);
  const fireLight = new T.PointLight('#FFAE54', 0, 11); fireLight.position.y = .65; flameG.add(fireLight);
  fireG.add(flameG);
  scene.add(fireG);

  const botPos = { x: -8.6, z: 6.4 };
  const botG = new T.Group();
  botG.position.set(botPos.x, Math.max(.12, islandH(botPos.x, botPos.z) + .04), botPos.z);
  botG.rotation.set(.35, .8, 1.18);
  botG.add(mesh(new T.CylinderGeometry(.14, .15, .44, 12), new T.MeshStandardMaterial({ color: '#AEECE6', transparent: true, opacity: .68, roughness: .15 }), 0, 0, 0));
  botG.add(mesh(new T.CylinderGeometry(.06, .075, .17, 10), new T.MeshStandardMaterial({ color: '#AEECE6', transparent: true, opacity: .72, roughness: .15 }), 0, .29, 0));
  botG.add(mesh(new T.CylinderGeometry(.052, .05, .09, 8), '#A97852', 0, .39, 0));
  botG.add(mesh(new T.CylinderGeometry(.058, .058, .27, 8), '#FFF5D6', 0, -.02, 0));
  const botStar = mesh(new T.OctahedronGeometry(.13, 0), new T.MeshBasicMaterial({ color: '#FFE066' }), 0, .82, 0);
  botStar.castShadow = false;
  const botRing = new T.Mesh(new T.RingGeometry(.38, .56, 22), new T.MeshBasicMaterial({ color: '#FF9EB2', transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }));
  botRing.rotation.x = -Math.PI / 2;
  botRing.position.set(botPos.x, Math.max(.14, islandH(botPos.x, botPos.z) + .05), botPos.z);
  scene.add(botG);
  botStar.position.set(botPos.x, .88, botPos.z);
  scene.add(botStar);
  scene.add(botRing);
  addHit(1.25, { kind: 'isl_act', k: 'bottle', x: botPos.x, z: botPos.z }, botPos.x, .45, botPos.z);

  // ── 8.5 每日海島尋寶 3 大發光尋寶點（白沙彩貝、南灣珍珠巨蚌、燈塔潮汐秘寶／夜晚藍眼淚）──
  const findDefs = [
    { idx: 0, x: -3.2, z: 6.2, col: '#FF9EB8', type: 'shell' },
    { idx: 1, x: 3.2, z: 11.2, col: '#FFF2B8', type: 'clam' },
    { idx: 2, x: -8.8, z: -4.8, col: '#C4A6FF', type: 'tide' }
  ];
  const findNodes = findDefs.map(fd => {
    const g = new T.Group();
    const gy = fd.type === 'clam' ? .06 : Math.max(.14, islandH(fd.x, fd.z) + .02);
    g.position.set(fd.x, gy, fd.z);
    if (fd.type === 'shell') {
      // 珊瑚粉海螺＋太陽海星
      const sh = mesh(new T.ConeGeometry(.24, .44, 10), '#F898B0', 0, .14, 0);
      sh.rotation.z = .88; g.add(sh);
      g.add(mesh(new T.SphereGeometry(.18, 10, 8), '#FFD4DF', -.1, .13, .02));
      for (let k = 0; k < 5; k++) {
        const ka = k / 5 * Math.PI * 2;
        const arm = mesh(new T.ConeGeometry(.065, .24, 4), '#FFCA57', .32 + Math.cos(ka) * .09, .05, .14 + Math.sin(ka) * .09);
        arm.rotation.z = -Math.PI / 2; arm.rotation.y = -ka; g.add(arm);
      }
    } else if (fd.type === 'tide') {
      // 白天為紫粉彩螺、夜晚化為發光星光藍眼淚許願瓶！
      const dayShell = new T.Group();
      const cs = mesh(new T.ConeGeometry(.25, .48, 10), '#C8A8F8', 0, .16, 0);
      cs.rotation.z = .82; dayShell.add(cs);
      dayShell.add(mesh(new T.SphereGeometry(.17, 10, 8), '#FFE8F4', -.12, .14, 0));
      g.add(dayShell);
      const nightJar = new T.Group(); nightJar.visible = false;
      nightJar.add(mesh(new T.CylinderGeometry(.17, .19, .36, 12), new T.MeshStandardMaterial({ color: '#70F8FF', emissive: '#38E8FF', emissiveIntensity: 1.4, transparent: true, opacity: .82, roughness: .15 }), 0, .18, 0));
      nightJar.add(mesh(new T.CylinderGeometry(.09, .1, .08, 10), '#A97852', 0, .4, 0));
      g.add(nightJar);
      g.userData.dayShell = dayShell; g.userData.nightJar = nightJar;
    }
    const beacon = new T.Group();
    const ringM = new T.Mesh(new T.RingGeometry(.42, .62, 24), new T.MeshBasicMaterial({ color: fd.col, transparent: true, opacity: .72, side: T.DoubleSide, depthWrite: false }));
    ringM.rotation.x = -Math.PI / 2; ringM.position.y = .04; beacon.add(ringM);
    const starM = new T.Mesh(new T.OctahedronGeometry(.17, 0), new T.MeshBasicMaterial({ color: '#FFE470' }));
    starM.position.y = fd.type === 'clam' ? .82 : .72; beacon.add(starM);
    g.add(beacon);
    scene.add(g);
    addHit(fd.type === 'clam' ? 1.85 : 1.35, { kind: 'isl_act', k: 'find:' + fd.idx, x: fd.x, z: fd.z }, fd.x, fd.type === 'clam' ? .25 : .4, fd.z);
    return { fd, g, beacon, ringM, starM };
  });
  const actState = { found: [false, false, false], bottleUnread: false, fishDone: false };
  function setActivityState(s) {
    if (!s) return;
    if (Array.isArray(s.found)) actState.found = s.found.map(Boolean);
    if ('bottleUnread' in s) actState.bottleUnread = !!s.bottleUnread;
    if ('fishDone' in s) actState.fishDone = !!s.fishDone;
    findNodes.forEach((n, i) => { n.beacon.visible = !actState.found[i]; });
    fishStar.visible = !actState.fishDone;
  }

  // ── 9. 跳躍雙海豚、沙灘螃蟹、盤旋海鷗 ──
  function makeDolphin(col) {
    const g = new T.Group();
    const m = stdM(col, { roughness: .32 }), belly = stdM('#EAF8FD', { roughness: .38 });
    const body = mesh(new T.SphereGeometry(.44, 14, 10), m, 0, 0, 0);
    body.scale.set(.72, .76, 1.98); g.add(body);
    const bl = mesh(new T.SphereGeometry(.36, 12, 8), belly, 0, -.12, .05);
    bl.scale.set(.62, .52, 1.55); g.add(bl);
    const snout = mesh(new T.ConeGeometry(.15, .42, 10), m, 0, -.05, .86);
    snout.rotation.x = Math.PI / 2; g.add(snout);
    const dorsal = mesh(new T.ConeGeometry(.15, .4, 6), m, 0, .38, -.05);
    dorsal.rotation.x = -.45; g.add(dorsal);
    [-1, 1].forEach(s => {
      const fin = mesh(new T.ConeGeometry(.13, .38, 6), m, s * .32, -.1, .1);
      fin.rotation.z = -s * 1.15; fin.rotation.x = -.3; g.add(fin);
      const fluke = mesh(new T.BoxGeometry(.42, .055, .26), m, s * .17, 0, -.92);
      fluke.rotation.y = s * .35; g.add(fluke);
      g.add(mesh(new T.SphereGeometry(.036, 6, 4), '#2B2422', s * .22, .05, .52));
    });
    return g;
  }
  const dolphins = [
    { g: makeDolphin('#6BBEE8'), baseA: 2.18, r: 17.6, jump: 0, dur: 1.6, next: 3.2, splashOut: false, splashIn: false },
    { g: makeDolphin('#8CD0F2'), baseA: 2.38, r: 19.0, jump: 0, dur: 1.6, next: 3.6, splashOut: false, splashIn: false }
  ];
  dolphins.forEach(d => {
    d.g.position.set(Math.cos(d.baseA) * d.r, -1.6, Math.sin(d.baseA) * d.r);
    scene.add(d.g);
    addHit(1.8, { kind: 'isl_act', k: 'dolphin', x: Math.cos(d.baseA) * d.r, z: Math.sin(d.baseA) * d.r }, 0, .2, 0, d.g);
  });
  addHit(3.4, { kind: 'isl_act', k: 'dolphin', x: Math.cos(2.28) * 18.2, z: Math.sin(2.28) * 18.2 }, Math.cos(2.28) * 18.2, .2, Math.sin(2.28) * 18.2);

  const crabs = [];
  for (let i = 0; i < 2; i++) {
    const cg = new T.Group();
    const bd = mesh(new T.SphereGeometry(.17, 10, 8), '#F07563', 0, .1, 0);
    bd.scale.set(1.25, .62, .9); cg.add(bd);
    [-1, 1].forEach(s => {
      cg.add(mesh(new T.SphereGeometry(.058, 6, 4), '#F07563', s * .23, .14, .12));
      cg.add(mesh(new T.SphereGeometry(.028, 6, 4), '#2B2422', s * .07, .19, .08));
    });
    scene.add(cg);
    crabs.push({ g: cg, baseA: i ? 1.82 : -.18, ph: i * 3 });
  }
  const gulls = [];
  for (let i = 0; i < 4; i++) {
    const gg = new T.Group();
    const bd = mesh(new T.SphereGeometry(.15, 8, 6), '#FFFFFF');
    bd.scale.set(.75, .65, 1.8); gg.add(bd);
    const wL = mesh(new T.BoxGeometry(.62, .045, .19), '#FFFFFF', -.31, .04, 0);
    const wR = mesh(new T.BoxGeometry(.62, .045, .19), '#FFFFFF', .31, .04, 0);
    gg.add(wL); gg.add(wR);
    gg.userData = { a: i * 1.6, r: 12.5 + i * 3.4, y: 8.8 + i * 1.1, spd: .21 + i * .04, wL, wR, ph: i * 1.9 };
    scene.add(gg);
    gulls.push(gg);
  }

  // ── 寬敞主沙灘避障與安全漫步取點 ──
  function isBlocked(x, z, pad) {
    if (mainNormDist(x, z) > .84) return true;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (Math.hypot(x - o.x, z - o.z) < o.r + (pad || .4)) return true;
    }
    return false;
  }
  function pickSandSpot() {
    for (let t = 0; t < 30; t++) {
      const a = Math.random() * Math.PI * 2, f = .12 + Math.random() * .66;
      const r = f * mainRadius(a);
      const x = MAIN_C.x + Math.cos(a) * r, z = MAIN_C.z + Math.sin(a) * r;
      if (!isBlocked(x, z, .45)) return { x, z };
    }
    return { x: 1.0, z: 1.6 };
  }

  const st = {
    now: 0, phase: 'day', wx: { w: 'sunny', s: 'summer' },
    act: null, lhBoost: 0, pState: {}, petState: {},
    savedPeople: null, savedPets: null, splashes: []
  };

  function spawnSplash(x, z, n, col) {
    for (let i = 0; i < (n || 6); i++) {
      const m = new T.Mesh(new T.SphereGeometry(.095, 6, 4), new T.MeshBasicMaterial({ color: col || '#FFFFFF', transparent: true, opacity: .88 }));
      m.position.set(x, .08, z); scene.add(m);
      const a = i / (n || 6) * Math.PI * 2 + Math.random() * .4;
      st.splashes.push({ m, vx: Math.cos(a) * 1.25, vy: 2.3 + Math.random() * 1.1, vz: Math.sin(a) * 1.25, t: 0, dur: .75 });
    }
    const rg = new T.Mesh(new T.RingGeometry(.16, .28, 20), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .8, depthWrite: false }));
    rg.rotation.x = -Math.PI / 2; rg.position.set(x, .06, z); scene.add(rg);
    st.splashes.push({ m: rg, ring: true, t: 0, dur: .85 });
  }

  function enter(people, pets, phase, wx) {
    st.savedPeople = people.map(p => ({
      p, pos: p.g.position.clone(), rot: p.g.rotation.y,
      l0: p.legs[0].rotation.x, l1: p.legs[1].rotation.x,
      a0x: p.arms[0].rotation.x, a1x: p.arms[1].rotation.x,
      a0z: p.arms[0].rotation.z, a1z: p.arms[1].rotation.z,
      by: p.b.position.y, umb: p.umb.visible, can: p.can.visible
    }));
    st.savedPets = pets.map(p => ({ p, pos: p.spr.position.clone(), rot: p.spr.rotation.y }));
    st.act = null;
    // 讓學、綾與三隻毛孩一抵達就漫步在開闊中央白沙灘上！
    people.forEach((p, idx) => {
      scene.add(p.g);
      const sx = idx === 0 ? .2 : 1.9, sz = 1.6;
      p.g.position.set(sx, groundY(sx, sz), sz);
      p.g.rotation.set(0, .2, 0);
      p.b.position.y = 0; p.can.visible = false; p.umb.visible = false;
      p.legs[0].rotation.set(0, 0, 0); p.legs[1].rotation.set(0, 0, 0);
      p.arms[0].rotation.set(0, 0, -.12); p.arms[1].rotation.set(0, 0, .12);
      if (p.actor) p.actor.pose();
      const dst = pickSandSpot();
      st.pState[p.k] = { tx: dst.x, tz: dst.z, wait: 1.8 + idx * .9, walkT: 0, stay: 0, waveT: 0 };
    });
    const petStarts = [[-.8, 3.1], [1.4, 3.2], [3.6, 1.4]];
    pets.forEach((p, idx) => {
      scene.add(p.spr);
      const sp = petStarts[idx] || [1.0, 2.8];
      p.spr.position.set(sp[0], groundY(sp[0], sp[1]), sp[1]);
      p.spr.rotation.set(0, .2, 0);
      const dst = pickSandSpot();
      st.petState[p.k] = { tx: dst.x, tz: dst.z, wait: 1.4 + idx * .7, walkT: 0 };
    });
    applyEnv(phase, wx);
  }

  function leave(homeScene, people, pets) {
    st.act = null;
    boatG.position.set(boatDock.x, .16, boatDock.z);
    boatG.rotation.set(0, boatDock.rot, 0);
    if (st.savedPeople) {
      st.savedPeople.forEach(s => {
        homeScene.add(s.p.g);
        s.p.g.position.copy(s.pos); s.p.g.rotation.set(0, s.rot, 0);
        s.p.b.position.y = s.by; s.p.b.rotation.set(0, 0, 0);
        s.p.legs[0].rotation.x = s.l0; s.p.legs[1].rotation.x = s.l1;
        s.p.arms[0].rotation.x = s.a0x; s.p.arms[1].rotation.x = s.a1x;
        s.p.arms[0].rotation.z = s.a0z; s.p.arms[1].rotation.z = s.a1z;
        s.p.umb.visible = s.umb; s.p.can.visible = s.can;
        if (s.p.actor) s.p.actor.pose();
      });
    }
    if (st.savedPets) {
      st.savedPets.forEach(s => { homeScene.add(s.p.spr); s.p.spr.position.copy(s.pos); s.p.spr.rotation.set(0, s.rot, 0); });
    }
    st.savedPeople = null; st.savedPets = null;
  }

  function applyEnv(phase, wx) {
    st.phase = phase || 'day';
    st.wx = wx || { w: 'sunny', s: 'summer' };
    const isEve = st.phase === 'eve', isNight = st.phase === 'night';
    const bgHex = isNight ? '#142748' : isEve ? '#F5AC8E' : '#86DEF5';
    scene.background.set(bgHex); scene.fog.color.set(bgHex);
    sun.intensity = isNight ? .36 : isEve ? 1.22 : 1.5;
    sun.color.set(isNight ? '#A4CAFF' : isEve ? '#FFB580' : '#FFF8E6');
    hemi.intensity = isNight ? .6 : isEve ? .94 : 1.18;
    hemi.color.set(isNight ? '#6082C0' : isEve ? '#FFD6BC' : '#FFFDF6');
    hemi.groundColor.set(isNight ? '#1B4062' : isEve ? '#CD8D7C' : '#78DCE6');
    deepSeaMat.color.set(isNight ? '#0E2442' : isEve ? '#446D99' : '#2196C4');
    midLagoonMat.color.set(isNight ? '#1A4B6C' : isEve ? '#5AAAB8' : '#45D6E0');
    glassMat.color.set(isNight ? '#2C7FA0' : isEve ? '#8FD4D6' : '#8BF7F0');
    causticMat.opacity = isNight ? .14 : isEve ? .32 : .42;
    causticMat.color.set(isNight ? '#60F0FF' : isEve ? '#FFE5B4' : '#E8FFFE');
    sunDisc.visible = !isNight;
    sunDisc.position.set(60, isEve ? 7.5 : 30, -82);
    sunDisc.material.color.set(isEve ? '#FF9468' : '#FFF6CC');
    moonDisc.visible = isNight;
    starMat.opacity = isNight ? .92 : 0;
    const glow = isNight ? 1.45 : isEve ? .95 : .24;
    nightGlows.forEach(m => { m.emissiveIntensity = glow; });
    lampMat.emissiveIntensity = isNight ? 1.8 : isEve ? 1.2 : .42;
    lhLight.intensity = isNight ? 2.6 : isEve ? 1.2 : 0;
    beamMat.opacity = isNight ? .28 : isEve ? .18 : .05;
    flameG.visible = isEve || isNight;
    fireLight.intensity = isNight ? 2.5 : isEve ? 1.3 : 0;
  }

  function triggerAct(k, people, pets) {
    if (k === 'dolphin') {
      dolphins.forEach((d, i) => { d.jump = .001 + i * .001; d.next = 9 + i * 2; d.splashOut = d.splashIn = false; });
      spawnSplash(Math.cos(2.28) * 18.2, Math.sin(2.28) * 18.2, 10, '#E8FBFF');
      return { msg: '🐬 兩隻小海豚開心地躍出玻璃海面！', sfx: 'plop' };
    }
    if (k === 'lighthouse') {
      st.lhBoost = 4.5;
      host.burst(lhPos.x, 5.4, lhPos.z, 10, '#FFE47A');
      return { msg: '🗼 燈塔小島亮起暖黃光束，海鷗跟著盤旋起來了！', sfx: 'chime' };
    }
    if (k === 'castle') {
      host.burst(casPos.x, 1.05, casPos.z, 10, '#FFE07A');
      pets.forEach(p => { p.hop = .5; p.happyT = 1.4; });
      return { msg: '🏰 一起堆了一座精緻的沙灘小城堡！', sfx: 'pop' };
    }
    if (k === 'bottle') {
      host.burst(botPos.x, .65, botPos.z, 10, actState.bottleUnread ? '#FF9EB8' : '#9BECE4');
      return { act: 'bottle', sfx: 'chime' };
    }
    if (k === 'fish') {
      startPierFish(people, pets);
      return { act: 'fish', sfx: 'plop' };
    }
    if (k && k.indexOf('find:') === 0) {
      const idx = +k.slice(5), n = findNodes[idx];
      if (n) {
        // 人物小跑步走過去，彎腰撿起發光貝殼／珍珠蚌／藍眼淚後歡呼領獎！
        const dx0 = n.fd.x - (people[0] ? people[0].g.position.x : 0);
        const dz0 = n.fd.z - (people[0] ? people[0].g.position.z : 0);
        const len0 = Math.max(.01, Math.hypot(dx0, dz0));
        const standR = idx === 1 ? 1.05 : .78;
        const sx = n.fd.x - dx0 / len0 * standR, sz = n.fd.z - dz0 / len0 * standR;
        st.act = {
          k: 'pick', idx, phase: 'walk', t: 0, pT: 0, rewarded: false,
          night: st.phase === 'night',
          tx: n.fd.x, tz: n.fd.z, sx, sz,
          px: sx - dz0 / len0 * .95, pz: sz + dx0 / len0 * .95
        };
        pets.forEach((pt, pi) => {
          const qs = st.petState[pt.k];
          if (qs) { qs.tx = sx + (pi - 1) * .95; qs.tz = sz + .75; qs.wait = 0; }
        });
        return { act: 'pick_walk', idx, sfx: 'tap' };
      }
    }
    if (k === 'hammock' || k === 'lounger' || k === 'bar' || k === 'boat' || k === 'arch') {
      st.act = { k, t: 0, boatA: 0 };
      if (k === 'boat') spawnSplash(boatG.position.x, boatG.position.z, 6, '#FFFFFF');
      if (k === 'arch') host.hearts(archPos.x, 2.3, archPos.z, 5);
      const msgs = {
        hammock: '🏖️ 學和綾坐上白紗水上吊床亭，吹著海風輕輕搖晃～',
        lounger: '⛱️ 學和綾躺在海灘遮陽傘下喝果昔看海放空囉',
        bar: '🥥 學和綾在南洋茅草咖啡吧點了兩杯椰子鳳梨特調！',
        boat: '⛵ 學和綾搭上尖頭小木船，繞著透明玻璃海群島划船兜風囉！',
        arch: '🌸 學和綾走到純海景花環拱門下拍浪漫合照囉！快按拍照留念 📸'
      };
      return { msg: msgs[k], sfx: k === 'arch' ? 'chime' : 'tap' };
    }
    return null;
  }

  function sitPose(p, sitY) {
    p.b.rotation.set(0, 0, 0);
    p.b.position.y = sitY || -.16;
    p.legs[0].rotation.set(-1.32, 0, 0);
    p.legs[1].rotation.set(-1.32, 0, 0);
    p.arms[0].rotation.set(-.32, 0, -.18);
    p.arms[1].rotation.set(-.32, 0, .18);
    if (p.actor) p.actor.pose();
  }

  function loungePose(p, idx, now) {
    // 身體優雅向後仰靠 32° 貼合條紋軟墊靠背，雙腿伸直平鋪於躺椅軟墊上（零懸空！）
    p.b.rotation.set(-.56, 0, 0);
    p.b.position.y = -.38 + Math.sin(now * 1.6 + idx) * .008;
    p.legs[0].rotation.set(-.98, 0, 0);
    p.legs[1].rotation.set(-.98, 0, 0);
    p.arms[0].rotation.set(-.22, 0, -.26);
    p.arms[1].rotation.set(-.22, 0, .26);
    if (p.actor) p.actor.pose();
  }

  function startPierFish(people, pets) {
    spawnSplash(fishWorld.x, fishWorld.z, 6, '#E8FBFF');
    st.act = { k: 'pier_fish', phase: 'walk', t: 0, pullT: 0, pullKind: '', fishArc: 0, walkT: 0 };
    pets.forEach((pt, pi) => {
      const qs = st.petState[pt.k];
      if (qs) { qs.tx = pierEntryWorld.x - 1.2 + pi * .85; qs.tz = pierEntryWorld.z - 1.0; qs.wait = 0; }
    });
    return true;
  }
  function pullPierFish(kind) {
    if (!st.act || st.act.k !== 'pier_fish') return;
    st.act.phase = 'fish';
    st.act.pullT = .85;
    st.act.pullKind = kind || 'good';
    spawnSplash(fishWorld.x, fishWorld.z, kind === 'perfect' ? 12 : 7, kind === 'perfect' ? '#FFE89A' : '#E8FBFF');
    if (kind === 'perfect' || kind === 'good') {
      st.act.fishArc = .001;
      catchFishG.visible = true;
      cfBody.material.color.set(kind === 'perfect' ? '#FF8538' : '#4EC8FF');
      host.burst(fishWorld.x, .65, fishWorld.z, kind === 'perfect' ? 12 : 7, '#FFE074');
      host.hearts(pierAnglerWorld.x, 1.9, pierAnglerWorld.z, kind === 'perfect' ? 3 : 1);
    }
  }
  function endPierFish(people) {
    if (st.act && st.act.k === 'pier_fish') st.act = null;
    rodPivot.rotation.set(0, 0, 0);
    catchFishG.visible = false;
    if (people) {
      people.forEach((p, idx) => {
        const sx = 4.2 + idx * 1.1, sz = 3.6;
        p.g.position.set(sx, groundY(sx, sz), sz);
        p.b.rotation.set(0, 0, 0); p.b.position.y = 0;
        if (p.actor) p.actor.pose();
      });
    }
  }

  function tick(dt, people, pets, phase, wx, drawerMode, followK) {
    st.now += dt;
    if (phase !== st.phase) applyEnv(phase, wx);
    const now = st.now, isNight = st.phase === 'night';

    causticTex.offset.x = (now * .02) % 1;
    causticTex.offset.y = Math.sin(now * .18) * .06;
    clouds.rotation.y += dt * .007;
    palms.forEach(p => {
      p.crown.rotation.z = Math.sin(now * 1.4 + p.ph) * .055;
      p.crown.rotation.x = Math.cos(now * 1.1 + p.ph) * .04;
    });
    curtains.forEach((c, i) => { c.rotation.y = Math.sin(now * 1.8 + i) * .18; c.rotation.z = Math.sin(now * 1.3 + i) * .08; });
    kelps.forEach(k => { k.rotation.z = Math.sin(now * 2.0 + k.userData.ph) * .22; });
    clamLid.rotation.x = -.32 - Math.sin(now * .9) * .24;

    // 小海龜繞著東側玻璃海悠游
    const taT = now * .075 + .5, trT = 15.6 + Math.sin(now * .22) * 1.2;
    turtleG.position.set(MAIN_C.x + Math.cos(taT) * trT, -.32 + Math.sin(now * 1.4) * .05, MAIN_C.z + Math.sin(taT) * trT);
    turtleG.rotation.y = -taT;
    tFins[0].rotation.y = Math.sin(now * 2.4) * .42;
    tFins[1].rotation.y = -Math.sin(now * 2.4) * .42;

    if (flameG.visible) {
      fl1.scale.set(1 + Math.sin(now * 11) * .12, 1 + Math.cos(now * 13) * .18, 1);
      fl2.scale.set(1, 1 + Math.sin(now * 15) * .2, 1);
    }

    foamRings.forEach(fm => {
      const f = (now * .3 + fm.userData.ph) % 1;
      const sc0 = .99 + f * .065;
      if (fm.userData.isLh) fm.scale.set(sc0, sc0, 1);
      else {
        fm.scale.set(sc0, 1, sc0);
        fm.position.x = MAIN_C.x * (1 - sc0);
        fm.position.z = MAIN_C.z * (1 - sc0);
      }
      fm.material.opacity = Math.sin(f * Math.PI) * (isNight ? .44 : .52);
      fm.material.color.set(isNight ? '#7CF7FF' : '#FFFFFF');
    });
    sparkles.forEach(sp => {
      const tw = .5 + .5 * Math.sin(now * 3.1 + sp.userData.ph);
      if (isNight && sp.userData.shore) {
        sp.material.color.set('#55F6FF');
        sp.material.opacity = .25 + tw * .75;
        sp.scale.setScalar(.9 + tw * .85);
      } else {
        sp.material.color.set(st.phase === 'eve' ? '#FFE2A8' : '#FFFFFF');
        sp.material.opacity = isNight ? tw * .25 : .15 + tw * .65;
        sp.scale.set(1.2, .22, 1.2);
      }
    });
    botStar.position.y = .82 + Math.sin(now * 3.2) * .1;
    botStar.rotation.y += dt * 2.2;
    botStar.scale.setScalar(actState.bottleUnread ? 1.38 + Math.sin(now * 5.2) * .22 : 1);
    botStar.material.color.set(actState.bottleUnread ? '#FF7D9C' : '#FFE066');
    botRing.visible = actState.bottleUnread;
    if (actState.bottleUnread) {
      const bp = (now * .85) % 1;
      botRing.scale.setScalar(.8 + bp * 1.15);
      botRing.material.opacity = Math.sin(bp * Math.PI) * .78;
    }
    bktFish.rotation.y = now * 1.8;
    pierFishes.forEach(pf => {
      const a = now * 1.15 + pf.userData.ph, r = pf.userData.r;
      pf.position.set(Math.cos(a) * r, -.18 + Math.sin(now * 2.5 + pf.userData.ph) * .03, Math.sin(a) * r);
      pf.rotation.y = -a - Math.PI / 2;
    });
    const isPulling = st.act && st.act.k === 'pier_fish' && st.act.pullT > 0;
    if (isPulling) {
      st.act.pullT = Math.max(0, st.act.pullT - dt);
      const pk = Math.sin((st.act.pullT / .85) * Math.PI);
      rodPivot.rotation.x = -pk * .52;
      bobberG.position.y = -.74 + pk * .38;
    } else {
      rodPivot.rotation.x *= .86;
      bobberG.position.y = -.74 + Math.sin(now * 3.4) * .045;
    }
    if (st.act && st.act.k === 'pier_fish' && st.act.fishArc > 0) {
      st.act.fishArc += dt;
      const ft = st.act.fishArc / .95;
      if (ft >= 1) { st.act.fishArc = 0; catchFishG.visible = false; }
      else {
        catchFishG.visible = true;
        catchFishG.position.set(.66 - ft * .75, -.45 + Math.sin(ft * Math.PI) * 1.75, 2.02 - ft * 1.85);
        catchFishG.rotation.set(0, .6, Math.cos(ft * Math.PI) * .9);
      }
    } else if (catchFishG.visible) {
      catchFishG.visible = false;
    }
    const fr = (now * .9) % 1;
    fishRipple.scale.setScalar(1 + fr * 2.4);
    fishRipple.material.opacity = (1 - fr) * .62;
    if (fishStar.visible) {
      fishStar.position.y = 1.85 + Math.sin(now * 3.5) * .12;
      fishStar.rotation.y += dt * 2.4;
    }
    findNodes.forEach((n, idx) => {
      if (idx === 2 && n.g.userData.dayShell && n.g.userData.nightJar) {
        n.g.userData.dayShell.visible = !isNight;
        n.g.userData.nightJar.visible = isNight;
        n.ringM.material.color.set(isNight ? '#55F6FF' : n.fd.col);
        n.starM.material.color.set(isNight ? '#68FAFF' : '#FFE470');
      }
      if (!n.beacon.visible) return;
      const fp = (now * .75 + idx * .33) % 1;
      n.ringM.scale.setScalar(.85 + fp * .72);
      n.ringM.material.opacity = Math.sin(fp * Math.PI) * .78;
      n.starM.position.y = (n.fd.type === 'clam' ? .84 : .74) + Math.sin(now * 3.4 + idx) * .12;
      n.starM.rotation.y += dt * 2.5;
    });

    if (st.lhBoost > 0) st.lhBoost = Math.max(0, st.lhBoost - dt);
    beamPivot.rotation.y += dt * (st.lhBoost > 0 ? 2.4 : .65);
    lampCore.rotation.y += dt * 1.4;
    if (st.lhBoost > 0) {
      beamMat.opacity = Math.max(beamMat.opacity, .32);
      lhLight.intensity = Math.max(lhLight.intensity, 2.4);
    }
    hamSwing.rotation.x = Math.sin(now * 1.55) * (st.act && st.act.k === 'hammock' ? .14 : .06);

    fishes.forEach(f => {
      const u = f.userData;
      u.a += dt * u.spd;
      const rr = mainRadius(u.a) + u.rOff;
      f.position.set(MAIN_C.x + Math.cos(u.a) * rr, u.y + Math.sin(now * 2.2 + u.ph) * .04, MAIN_C.z + Math.sin(u.a) * rr);
      f.rotation.y = -u.a + (u.spd > 0 ? -Math.PI / 2 : Math.PI / 2);
      if (u.tail) u.tail.rotation.y = Math.sin(now * 11 + u.ph) * .35;
    });
    crabs.forEach(c => {
      const a = c.baseA + Math.sin(now * .5 + c.ph) * .22;
      const cr = mainRadius(a) * .88;
      const cx = MAIN_C.x + Math.cos(a) * cr, cz = MAIN_C.z + Math.sin(a) * cr;
      c.g.position.set(cx, Math.max(.08, islandH(cx, cz) + .02), cz);
      c.g.rotation.y = -a + Math.PI / 2;
    });
    gulls.forEach(g => {
      const u = g.userData;
      u.a += dt * (st.lhBoost > 0 ? u.spd * 1.8 : u.spd);
      g.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(now * 1.6 + u.ph) * .38, Math.sin(u.a) * u.r);
      g.rotation.y = -u.a + Math.PI / 2;
      const fl = Math.sin(now * 6.5 + u.ph) * .45;
      u.wL.rotation.z = fl; u.wR.rotation.z = -fl;
    });

    dolphins.forEach(d => {
      if (d.jump > 0) {
        d.jump += dt;
        const t = d.jump / d.dur;
        if (t >= 1) { d.jump = 0; d.g.position.y = -1.6; }
        else {
          const arcA = d.baseA + (t - .5) * .36;
          const x = Math.cos(arcA) * d.r, z = Math.sin(arcA) * d.r;
          const y = -1.1 + Math.sin(t * Math.PI) * 3.4;
          d.g.position.set(x, y, z);
          d.g.rotation.y = -arcA;
          d.g.rotation.x = -(Math.cos(t * Math.PI)) * .95;
          if (!d.splashOut && t > .18) { d.splashOut = true; spawnSplash(x, z, 6, '#FFFFFF'); }
          if (!d.splashIn && t > .82) { d.splashIn = true; spawnSplash(x, z, 7, '#FFFFFF'); }
        }
      } else {
        d.next -= dt;
        if (d.next <= 0) { d.jump = .001; d.next = 9 + Math.random() * 6; d.splashOut = d.splashIn = false; }
      }
    });

    for (let i = st.splashes.length - 1; i >= 0; i--) {
      const s = st.splashes[i];
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); st.splashes.splice(i, 1);
      } else if (s.ring) {
        s.m.scale.setScalar(1 + k * 5.4); s.m.material.opacity = .8 * (1 - k);
      } else {
        s.vy -= 7.2 * dt;
        s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt;
        s.m.material.opacity = .88 * (1 - k);
      }
    }

    if (st.act) {
      st.act.t += dt;
      if (st.act.k === 'depart') {
        const dt0 = st.act.t;
        const heading = boatDock.rot + Math.min(.42, dt0 * .14);
        const dist = dt0 * 2.5 + dt0 * dt0 * .62;
        const bx = boatDock.x + Math.sin(heading) * dist;
        const bz = boatDock.z + Math.cos(heading) * dist;
        boatG.position.set(bx, .16 + Math.sin(now * 4.2) * .045, bz);
        boatG.rotation.set(Math.sin(now * 2.8) * .03, heading, Math.cos(now * 2.4) * .04);
        oars[0].rotation.y = Math.sin(now * 6.4) * .56;
        oars[1].rotation.y = -Math.sin(now * 6.4) * .56;
        if (Math.random() < dt * 4.2) spawnSplash(bx - Math.sin(heading) * 1.1, bz - Math.cos(heading) * 1.1, 3, '#E8FBFF');
        people.forEach((p, idx) => {
          const loc = new T.Vector3(0, .02, idx === 0 ? -.46 : .46);
          boatG.localToWorld(loc);
          p.g.position.copy(loc);
          p.g.rotation.y = heading;
          p.umb.visible = false;
          sitPose(p, -.16);
          p.arms[1].rotation.z = .65 + Math.sin(now * 10 + idx) * .28;
          if (p.actor) p.actor.pose();
        });
      } else if (st.act.k === 'boat') {
        st.act.boatA += dt * .24;
        const ba = st.act.boatA;
        if (ba >= Math.PI * 2) {
          st.act = null;
          boatG.position.set(boatDock.x, .16, boatDock.z);
          boatG.rotation.set(0, boatDock.rot, 0);
          people.forEach((p, idx) => {
            const sx = 4.6 + idx * .9, sz = 3.2;
            p.g.position.set(sx, groundY(sx, sz), sz);
            p.b.position.y = 0;
          });
        } else {
          const rx = 18.5, rz = 14.8, a0 = 1.2 + ba;
          const bx = -1.2 + Math.cos(a0) * rx, bz = -.6 + Math.sin(a0) * rz;
          boatG.position.set(bx, .16 + Math.sin(now * 3.4) * .04, bz);
          boatG.rotation.set(Math.sin(now * 2.5) * .03, -Math.atan2(rz * Math.cos(a0), -rx * Math.sin(a0)), Math.cos(now * 2.1) * .04);
          oars[0].rotation.y = Math.sin(now * 4.2) * .48;
          oars[1].rotation.y = -Math.sin(now * 4.2) * .48;
          if (Math.random() < dt * 2.5) spawnSplash(bx, bz, 2, '#E8FBFF');
          people.forEach((p, idx) => {
            const loc = new T.Vector3(0, .02, idx === 0 ? -.46 : .46);
            boatG.localToWorld(loc);
            p.g.position.copy(loc);
            p.g.rotation.y = boatG.rotation.y + (idx === 0 ? 0 : Math.PI);
            p.umb.visible = false;
            sitPose(p, -.16);
          });
        }
      } else if (st.act.k === 'hammock') {
        const sw = Math.sin(now * 1.55) * .12;
        people.forEach((p, idx) => {
          const loc = new T.Vector3(idx === 0 ? -.44 : .44, -1.14, .05);
          hamSwing.localToWorld(loc);
          p.g.position.copy(loc); p.g.rotation.y = -.42; p.umb.visible = false;
          sitPose(p, -.16 + sw * .1);
        });
        if (st.act.t > 16) st.act = null;
      } else if (st.act.k === 'lounger') {
        people.forEach((p, idx) => {
          // 臀部穩穩貼在條紋躺椅軟墊上（零懸空！）、背部輕靠頭枕、雙腿舒展於軟墊上
          const loc = new T.Vector3(idx === 0 ? -.92 : .92, .25, .24);
          lngG.localToWorld(loc);
          p.g.position.copy(loc); p.g.rotation.y = .18; p.umb.visible = false;
          loungePose(p, idx, now);
        });
        if (st.act.t > 18) {
          people.forEach(p => { p.b.rotation.set(0, 0, 0); p.b.position.y = 0; });
          st.act = null;
        }
      } else if (st.act.k === 'bar') {
        people.forEach((p, idx) => {
          const loc = new T.Vector3(idx === 0 ? -.58 : .58, .28, .92);
          barG.localToWorld(loc);
          p.g.position.copy(loc); p.g.rotation.y = -.22 + Math.PI; p.umb.visible = false;
          sitPose(p, -.16);
        });
        if (st.act.t > 14) st.act = null;
      } else if (st.act.k === 'pick') {
        // 人物走過去尋寶點 → 彎腰撿起貝殼／珍珠／藍眼淚 → 開心歡呼領獎！
        const A = st.act;
        A.pT += dt;
        const mainP = people[0], subP = people[1];
        if (A.phase === 'walk') {
          let arrived = true;
          [
            { p: mainP, gx: A.sx, gz: A.sz, spd: 3.1 },
            { p: subP, gx: A.px, gz: A.pz, spd: 2.8 }
          ].forEach(it => {
            if (!it.p) return;
            const dx = it.gx - it.p.g.position.x, dz = it.gz - it.p.g.position.z, d = Math.hypot(dx, dz);
            it.p.umb.visible = false; it.p.b.rotation.set(0, 0, 0);
            if (d > .18 && A.pT < 3.0) {
              arrived = false;
              const step = Math.min(d, it.spd * dt);
              const nx = it.p.g.position.x + dx / d * step, nz = it.p.g.position.z + dz / d * step;
              const gy = Math.max(.04, islandH(nx, nz));
              it.p.g.position.set(nx, gy, nz);
              const ta = Math.atan2(dx, dz);
              it.p.g.rotation.y += angDiff(ta, it.p.g.rotation.y) * Math.min(1, dt * 10);
              const wt = now * 11;
              it.p.legs[0].rotation.x = Math.sin(wt) * .52; it.p.legs[1].rotation.x = -Math.sin(wt) * .52;
              it.p.arms[0].rotation.x = -Math.sin(wt) * .65; it.p.arms[1].rotation.x = Math.sin(wt) * .65;
              it.p.arms[0].rotation.z = -.12; it.p.arms[1].rotation.z = .12;
              it.p.b.position.y = Math.abs(Math.sin(wt)) * .05;
              if (A.idx === 1 && gy < .12 && Math.random() < dt * 4) spawnSplash(nx, nz, 2, '#E8FBFF');
            } else {
              it.p.g.position.set(it.gx, Math.max(.04, islandH(it.gx, it.gz)), it.gz);
              it.p.g.rotation.y = Math.atan2(A.tx - it.gx, A.tz - it.gz);
              it.p.legs[0].rotation.x = it.p.legs[1].rotation.x = 0;
              it.p.arms[0].rotation.x = it.p.arms[1].rotation.x = 0;
              it.p.b.position.y = 0;
            }
            if (it.p.actor) it.p.actor.pose();
          });
          if (arrived || A.pT >= 3.0) { A.phase = 'bend'; A.pT = 0; }
        } else if (A.phase === 'bend') {
          const k = Math.sin(Math.min(1, A.pT / .72) * Math.PI);
          if (mainP) {
            mainP.g.rotation.y = Math.atan2(A.tx - mainP.g.position.x, A.tz - mainP.g.position.z);
            mainP.b.rotation.set(k * .58, 0, 0);
            mainP.b.position.y = -k * .16;
            mainP.legs[0].rotation.set(-k * .35, 0, 0); mainP.legs[1].rotation.set(-k * .35, 0, 0);
            mainP.arms[0].rotation.set(-k * .6, 0, -.16); mainP.arms[1].rotation.set(-k * 1.15, 0, .14);
            if (mainP.actor) mainP.actor.pose();
          }
          if (subP) {
            subP.g.rotation.y = Math.atan2(A.tx - subP.g.position.x, A.tz - subP.g.position.z);
            subP.b.rotation.set(k * .18, 0, 0);
            if (subP.actor) subP.actor.pose();
          }
          if (!A.rewarded && A.pT >= .4) {
            A.rewarded = true;
            const n = findNodes[A.idx];
            if (n) {
              host.burst(n.fd.x, n.g.position.y + .45, n.fd.z, 14, A.idx === 2 && A.night ? '#55F6FF' : '#FFE074');
              host.hearts(n.fd.x, n.g.position.y + 1.3, n.fd.z, 3);
              if (A.idx === 1) spawnSplash(n.fd.x, n.fd.z, 8, '#FFF9D8');
            }
            pets.forEach(p => { p.hop = .5; p.happyT = 1.6; });
            if (host.onIslandPick) host.onIslandPick(A.idx, A.night);
          }
          if (A.pT >= .74) { A.phase = 'cheer'; A.pT = 0; }
        } else {
          const hop = Math.abs(Math.sin(A.pT * 7)) * .16;
          people.forEach((p, idx) => {
            p.b.rotation.set(0, 0, 0);
            p.b.position.y = idx === 0 ? hop : hop * .5;
            p.legs[0].rotation.set(0, 0, 0); p.legs[1].rotation.set(0, 0, 0);
            p.arms[0].rotation.set(0, 0, -(.95 + Math.sin(now * 12) * .25));
            p.arms[1].rotation.set(0, 0, .95 + Math.sin(now * 12) * .25);
            if (p.actor) p.actor.pose();
          });
          if (A.pT >= 1.1) {
            people.forEach(p => { p.b.position.y = 0; p.b.rotation.set(0, 0, 0); p.arms[0].rotation.z = -.12; p.arms[1].rotation.z = .12; if (p.actor) p.actor.pose(); });
            st.act = null;
          }
        }
      } else if (st.act.k === 'pier_fish') {
        // 學＆綾走上木棧板，站在釣魚站盡頭手握竹釣竿實景拉竿釣魚！
        const A = st.act;
        const angler = people[0], cheerer = people[1];
        if (A.phase === 'walk') {
          A.walkT += dt;
          const k = Math.min(1, A.walkT / .85);
          [
            { p: angler, dst: pierAnglerWorld },
            { p: cheerer, dst: pierCheerWorld }
          ].forEach(it => {
            if (!it.p) return;
            const cur = it.p.g.position;
            const tx = pierEntryWorld.x + (it.dst.x - pierEntryWorld.x) * k;
            const tz = pierEntryWorld.z + (it.dst.z - pierEntryWorld.z) * k;
            const nx = cur.x + (tx - cur.x) * Math.min(1, dt * 8);
            const nz = cur.z + (tz - cur.z) * Math.min(1, dt * 8);
            it.p.g.position.set(nx, .47, nz);
            it.p.g.rotation.y = .52;
            it.p.umb.visible = false; it.p.b.rotation.set(0, 0, 0);
            const wt = now * 10;
            it.p.legs[0].rotation.x = Math.sin(wt) * .42; it.p.legs[1].rotation.x = -Math.sin(wt) * .42;
            it.p.arms[0].rotation.x = -Math.sin(wt) * .5; it.p.arms[1].rotation.x = Math.sin(wt) * .5;
            it.p.b.position.y = Math.abs(Math.sin(wt)) * .035;
            if (it.p.actor) it.p.actor.pose();
          });
          if (k >= 1) A.phase = 'fish';
        } else {
          const pk = A.pullT > 0 ? Math.sin((A.pullT / .85) * Math.PI) : 0;
          if (angler) {
            angler.g.position.set(pierAnglerWorld.x, .47, pierAnglerWorld.z);
            angler.g.rotation.y = .52; angler.umb.visible = false;
            angler.b.rotation.set(-pk * .24, 0, 0);
            angler.b.position.y = -.04 + Math.sin(now * 2.1) * .014;
            angler.legs[0].rotation.set(0, 0, 0); angler.legs[1].rotation.set(0, 0, 0);
            angler.arms[0].rotation.set(-.92 - pk * .52, 0, -.12);
            angler.arms[1].rotation.set(-1.05 - pk * .58, 0, .14);
            if (angler.actor) angler.actor.pose();
          }
          if (cheerer) {
            cheerer.g.position.set(pierCheerWorld.x, .47, pierCheerWorld.z);
            cheerer.g.rotation.y = .82; cheerer.umb.visible = false;
            cheerer.b.rotation.set(0, 0, 0);
            cheerer.b.position.y = pk * .12 + Math.sin(now * 2.4) * .014;
            cheerer.legs[0].rotation.set(0, 0, 0); cheerer.legs[1].rotation.set(0, 0, 0);
            cheerer.arms[0].rotation.set(pk > .1 ? -.6 : 0, 0, -(.18 + pk * .8));
            cheerer.arms[1].rotation.set(pk > .1 ? -.6 : 0, 0, .18 + pk * .8);
            if (cheerer.actor) cheerer.actor.pose();
          }
        }
      } else if (st.act.k === 'arch') {
        people.forEach((p, idx) => {
          const loc = new T.Vector3(idx === 0 ? -.42 : .42, .02, .12);
          archG.localToWorld(loc);
          p.g.position.set(loc.x, groundY(loc.x, loc.z), loc.z);
          p.g.rotation.y = .48;
          p.b.position.y = Math.sin(now * 2.2) * .02;
          p.legs[0].rotation.set(0, 0, 0); p.legs[1].rotation.set(0, 0, 0);
          p.arms[0].rotation.set(0, 0, idx === 0 ? -.12 : -.42);
          p.arms[1].rotation.set(0, 0, idx === 0 ? .42 : .12);
          p.umb.visible = false;
          if (p.actor) p.actor.pose();
        });
        if (st.act.t > 14) st.act = null;
      }
    } else {
      boatG.position.y = .16 + Math.sin(now * 2.1) * .04;
      boatG.rotation.z = Math.sin(now * 1.7) * .04;
      oars[0].rotation.y = oars[1].rotation.y = 0;

      people.forEach(p => {
        const ps = st.pState[p.k]; if (!ps) return;
        p.umb.visible = false; p.b.rotation.set(0, 0, 0);
        const hold = drawerMode && followK === p.k;
        if (hold || ps.stay > 0 || ps.wait > 0) {
          if (!hold) { ps.stay = Math.max(0, ps.stay - dt); ps.wait = Math.max(0, ps.wait - dt); }
          p.b.position.y = Math.sin(now * 2.2) * .018;
          p.legs[0].rotation.x *= .85; p.legs[1].rotation.x *= .85;
          p.arms[0].rotation.x *= .85; p.arms[1].rotation.x *= .85;
          if (ps.waveT > 0) {
            ps.waveT = Math.max(0, ps.waveT - dt);
            p.arms[1].rotation.z = .12 + Math.sin(now * 12) * .35 + .95;
          } else { p.arms[0].rotation.z = -.12; p.arms[1].rotation.z = .12; }
          if (p.actor) p.actor.pose();
        } else {
          const dx = ps.tx - p.g.position.x, dz = ps.tz - p.g.position.z, d = Math.hypot(dx, dz);
          if (d < .35) {
            ps.wait = 2.4 + Math.random() * 3.5;
            const nxt = pickSandSpot(); ps.tx = nxt.x; ps.tz = nxt.z;
          } else {
            const spd = 1.2, step = Math.min(d, spd * dt);
            const nx = p.g.position.x + dx / d * step, nz = p.g.position.z + dz / d * step;
            if (isBlocked(nx, nz, .3)) { const nxt = pickSandSpot(); ps.tx = nxt.x; ps.tz = nxt.z; }
            else {
              p.g.position.x = nx; p.g.position.z = nz; p.g.position.y = groundY(nx, nz);
              const ta = Math.atan2(dx, dz);
              p.g.rotation.y += angDiff(ta, p.g.rotation.y) * Math.min(1, dt * 7);
              ps.walkT += dt * 7.2;
              const sw = Math.sin(ps.walkT) * .48;
              p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw;
              p.arms[0].rotation.x = -sw * .65; p.arms[1].rotation.x = sw * .65;
              p.arms[0].rotation.z = -.12; p.arms[1].rotation.z = .12;
              p.b.position.y = Math.abs(Math.sin(ps.walkT)) * .045;
              if (p.actor) p.actor.pose();
            }
          }
        }
      });
    }

    pets.forEach(p => {
      const qs = st.petState[p.k]; if (!qs) return;
      const hold = drawerMode && followK === p.k;
      if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
      if (p.happyT > 0) p.happyT = Math.max(0, p.happyT - dt);
      let walking = false;
      if (hold || qs.wait > 0) { if (!hold) qs.wait = Math.max(0, qs.wait - dt); }
      else {
        const dx = qs.tx - p.spr.position.x, dz = qs.tz - p.spr.position.z, d = Math.hypot(dx, dz);
        if (d < .32) {
          qs.wait = 1.8 + Math.random() * 2.8;
          const nxt = pickSandSpot(); qs.tx = nxt.x; qs.tz = nxt.z;
        } else {
          const spd = p.k === 'pg' ? .98 : 1.4, step = Math.min(d, spd * dt);
          const nx = p.spr.position.x + dx / d * step, nz = p.spr.position.z + dz / d * step;
          if (isBlocked(nx, nz, .32)) { const nxt = pickSandSpot(); qs.tx = nxt.x; qs.tz = nxt.z; }
          else {
            walking = true;
            p.spr.position.x = nx; p.spr.position.z = nz;
            const ta = Math.atan2(dx, dz);
            p.spr.rotation.y += angDiff(ta, p.spr.rotation.y) * Math.min(1, dt * 8);
            p.face = p.spr.rotation.y;
            qs.walkT += dt * (p.k === 'pg' ? 8.5 : 10);
          }
        }
      }
      const gy = groundY(p.spr.position.x, p.spr.position.z);
      const hy = p.hop > 0 ? Math.sin((1 - p.hop / .5) * Math.PI) * .48 : 0;
      p.spr.position.y = gy + hy;
      const m = p.m;
      if (m) {
        const happy = p.happyT > 0 || p.hop > 0;
        if (m.eyeHappy && m.eyeNorm) { m.eyeHappy.visible = happy; m.eyeNorm.visible = !happy; }
        if (m.tail) m.tail.rotation.z = Math.sin(now * (happy ? 11 : 4)) * (happy ? .32 : .14);
        if (m.legs && walking) m.legs.forEach((lg, li) => { lg.rotation.x = Math.sin(qs.walkT + (li % 2 ? Math.PI : 0)) * .38; });
        else if (m.legs) m.legs.forEach(lg => { lg.rotation.x *= .85; });
        if (host.tickPetWear) host.tickPetWear(p, walking, happy);
      }
    });
  }

  function targetAt(ray, people, pets) {
    const ph = ray.intersectObjects(pets.map(p => p.hb || p.spr))[0];
    if (ph) { const pp = pets.find(p => (p.hb || p.spr) === ph.object); if (pp) return { kind: 'pet', p: pp }; }
    const hu = ray.intersectObjects(people.map(p => p.g.children[3]))[0];
    if (hu) { const who = people.find(p => p.k === hu.object.userData.person); if (who) return { kind: 'person', p: who }; }
    const ih = ray.intersectObjects(hits)[0];
    if (ih) return ih.object.userData;
    return null;
  }

  function departByBoat(people, pets) {
    boatG.position.set(boatDock.x, .16, boatDock.z);
    boatG.rotation.set(0, boatDock.rot, 0);
    st.act = { k: 'depart', t: 0 };
    spawnSplash(boatDock.x, boatDock.z, 10, '#FFFFFF');
    host.hearts(boatDock.x, 1.8, boatDock.z, 3);
    people.forEach((p, idx) => {
      const loc = new T.Vector3(0, .02, idx === 0 ? -.46 : .46);
      boatG.localToWorld(loc);
      p.g.position.copy(loc);
      p.g.rotation.y = boatDock.rot;
      p.umb.visible = false;
      sitPose(p, -.16);
    });
    pets.forEach(p => { p.hop = .45; p.happyT = 1.6; });
    return true;
  }

  function wavePerson(k) {
    const ps = st.pState[k]; if (ps) { ps.stay = 4; ps.waveT = 1.4; }
    st.act = null;
  }

  function spotView(id) {
    if (id === 'lighthouse') return { x: lhPos.x + .6, z: lhPos.z + .4, r: 19.8, a: .48, e: .29 };
    if (id === 'pier') return { x: 10.0, z: 7.4, r: 19.0, a: .14, e: .42 };
    if (id === 'bar') return { x: barPos.x, z: barPos.z, r: 11.4, a: -.12, e: .34 };
    if (id === 'arch') return { x: archPos.x, z: archPos.z, r: 9.8, a: .48, e: .24 };
    if (id === 'beach') return { x: -.4, z: 2.0, r: 15.2, a: .26, e: .42 };
    if (id === 'dolphin') return { x: -7.5, z: 11.0, r: 16.5, a: -.45, e: .28 };
    if (id === 'find0') return { x: -3.2, z: 6.2, r: 9.2, a: .22, e: .46 };
    if (id === 'find1') return { x: 3.2, z: 11.2, r: 10.4, a: .35, e: .5 };
    if (id === 'find2') return { x: -8.8, z: -4.8, r: 10.2, a: .58, e: .42 };
    if (id === 'fish') return { x: pierAnglerWorld.x + .4, z: pierAnglerWorld.z + .4, r: 10.6, a: 1.05, e: .36 };
    if (id === 'lounger') return { x: lngPos.x, z: lngPos.z, r: 7.4, a: .55, e: .28 };
    if (id === 'bottle') return { x: botPos.x, z: botPos.z, r: 9.2, a: -.35, e: .44 };
    return { x: -.6, z: 1.4, r: 44.5, a: .28, e: .52 };
  }

  return {
    scene, enter, leave, tick, targetAt, triggerAct, wavePerson, spotView, setActivityState, departByBoat, startPierFish, pullPierFish, endPierFish,
    defaultView: () => ({ x: -.6, z: 1.4, r: 44.5, a: .28, e: .52 }),
    spots: [
      { id: '', e: '🏝️', name: '群島全景' },
      { id: 'beach', e: '⛱️', name: '白沙海灣' },
      { id: 'fish', e: '🎣', name: '棧橋釣魚' },
      { id: 'lighthouse', e: '🗼', name: '燈塔小島' },
      { id: 'bar', e: '🥥', name: '茅草咖啡吧' },
      { id: 'arch', e: '🌸', name: '花環拱門' },
      { id: 'pier', e: '⛵', name: '棧道吊床' },
      { id: 'dolphin', e: '🐬', name: '海豚海域' }
    ]
  };
}
