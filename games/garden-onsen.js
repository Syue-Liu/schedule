// 富士山雪見溫泉 3D 精緻場景（檜木和風旅館緣廊、「ゆ」暖簾、鹿威し竹泉、苔岩疊池、三色糰子浮木茶盤、雪見燈籠、毛孩頭頂折疊小毛巾與雲海富士山）
export function createOnsen(T, host) {
  const scene = new T.Scene();
  scene.background = new T.Color('#D4E6F4');
  scene.fog = new T.FogExp2('#DCE9F5', .0072);

  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const matCache = {};
  const stdM = (c, opts) => {
    const k = c + JSON.stringify(opts || {});
    if (!matCache[k]) matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .82, metalness: .04 }, opts || {}));
    return matCache[k];
  };
  const mesh = (geo, c, x, y, z, opts) => {
    const m = new T.Mesh(geo, typeof c === 'string' ? stdM(c, opts) : c);
    if (x != null) m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  // ── 精緻手繪程序化貼圖：冬雪地、秘湯波紋、和紙拉門、「ゆ」暖簾、天空漸層、柔霧蒸氣 ──
  function makeSkyTex(top, mid, low) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(.52, mid); gr.addColorStop(.78, low); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    return new T.CanvasTexture(c);
  }

  function makeSnowTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#F2F7FC'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) {
      const rx = rnd(i * 3) * 512, ry = rnd(i * 3 + 1) * 512, rr = 28 + rnd(i * 3 + 2) * 60;
      const gr = g.createRadialGradient(rx, ry, 2, rx, ry, rr);
      gr.addColorStop(0, i % 2 ? 'rgba(220,235,248,.45)' : 'rgba(255,255,255,.72)');
      gr.addColorStop(1, 'rgba(242,247,252,0)');
      g.fillStyle = gr; g.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
    }
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,.85)' : 'rgba(186,208,232,.25)';
      g.fillRect(rnd(i + 5) * 512, rnd(i + 99) * 512, 2, 2);
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(5, 5);
    return tx;
  }

  function makeOnsenWaterTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 256, 30, 256, 256, 256);
    gr.addColorStop(0, '#A6EEF0');
    gr.addColorStop(.55, '#7ADBE0');
    gr.addColorStop(1, '#58B6C2');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const rx = rnd(i * 4) * 512, ry = rnd(i * 4 + 1) * 512, rr = 14 + rnd(i * 4 + 2) * 32;
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.stroke();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(1.4, 1.4);
    return tx;
  }

  function makeShojiTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#FFF5DC'); gr.addColorStop(1, '#FFE3AC');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#7C5638'; g.lineWidth = 6;
    for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y <= 256; y += 42.6) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.fillStyle = '#9E734B'; g.fillRect(0, 198, 256, 58);
    g.strokeStyle = '#6A472C'; g.lineWidth = 5; g.strokeRect(3, 3, 250, 250);
    return new T.CanvasTexture(c);
  }

  function makeNorenTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#334E73'; g.fillRect(0, 0, 128, 192);
    g.strokeStyle = '#F5ECD8'; g.lineWidth = 4; g.beginPath(); g.arc(64, 96, 42, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#FFF9EE'; g.font = 'bold 54px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ゆ', 64, 98);
    return new T.CanvasTexture(c);
  }

  function makeSteamTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,255,255,.52)');
    gr.addColorStop(.5, 'rgba(244,252,255,.22)');
    gr.addColorStop(1, 'rgba(244,252,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function makeRockTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#827E78'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = i % 5 === 0 ? 'rgba(104,132,90,.28)' : i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(42,38,34,.14)';
      g.beginPath(); g.arc(rnd(i) * 256, rnd(i + 50) * 256, 3 + rnd(i + 100) * 9, 0, Math.PI * 2); g.fill();
    }
    return new T.CanvasTexture(c);
  }
  const rockTex = makeRockTex();

  // ── 漸層冬日天空穹頂＆柔美冬陽 ──
  const skyMat = new T.MeshBasicMaterial({ map: makeSkyTex('#79A7D6', '#BDD8EE', '#F4E8EC'), side: T.BackSide, fog: false, depthWrite: false });
  scene.add(new T.Mesh(new T.SphereGeometry(145, 32, 20), skyMat));

  const hemi = new T.HemisphereLight('#EEF6FF', '#99B0C4', 1.15);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#FFF3E0', 1.4);
  sun.position.set(16, 24, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 85;
  sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -20;
  sun.shadow.bias = -.0005;
  scene.add(sun);

  const hits = [];
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  function addHit(r, data, x, y, z, parent) {
    const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), hitMat);
    m.position.set(x || 0, y || 0, z || 0);
    m.userData = data;
    (parent || scene).add(m);
    hits.push(m);
    return m;
  }
  const nightGlows = [], lanternLights = [];

  // ── 起伏細雪庭園地面 ──
  const groundGeo = new T.CircleGeometry(60, 56);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new T.Mesh(groundGeo, stdM('#FFFFFF', { map: makeSnowTex(), roughness: .92 }));
  ground.receiveShadow = true;
  scene.add(ground);
  // 庭園四周起伏雪丘，增添立體層次
  [[-12, -10, 6.5, 1.8], [13, -9.5, 7.2, 2.0], [12.5, 6.5, 6.2, 1.4], [-13.5, 8.5, 6.8, 1.5]].forEach(d => {
    const dr = mesh(new T.SphereGeometry(d[2], 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), '#F6FAFF', d[0], -.35, d[1]);
    dr.scale.set(1.2, d[3] / d[2], 1.1); dr.castShadow = false; scene.add(dr);
  });

  // ── 壯麗雪冠富士山＋晨霧雲海＋層疊雪松山巒（完整露出優雅山頂＋冬日天空！）──
  const fujiG = new T.Group(); fujiG.position.set(1.2, -.4, -74);
  const fujiPts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const r = 2.3 + Math.pow(1 - t, 1.62) * 21.5;
    const y = t * 14.8;
    fujiPts.push(new T.Vector2(r, y));
  }
  const fujiGeo = new T.LatheGeometry(fujiPts, 48);
  const fPos = fujiGeo.attributes.position, fCol = [];
  const cBase = new T.Color('#6480A6'), cMid = new T.Color('#7C9AC0'), cSnow = new T.Color('#FCFEFF');
  for (let i = 0; i < fPos.count; i++) {
    const vx = fPos.getX(i), vy = fPos.getY(i), vz = fPos.getZ(i);
    const ang = Math.atan2(vz, vx), h = vy / 14.8;
    const snowLine = .54 + Math.sin(ang * 8) * .055 + Math.cos(ang * 14) * .03;
    const c = h >= snowLine ? cSnow : cBase.clone().lerp(cMid, h / snowLine);
    fCol.push(c.r, c.g, c.b);
  }
  fujiGeo.setAttribute('color', new T.Float32BufferAttribute(fCol, 3));
  const fujiM = new T.Mesh(fujiGeo, new T.MeshLambertMaterial({ vertexColors: true, fog: false }));
  fujiG.add(fujiM);
  // 富士山腰漂浮的立體粉白雲海
  const fujiClouds = new T.Group();
  for (let c = 0; c < 9; c++) {
    const cm = new T.Mesh(new T.SphereGeometry(4.2 + (c % 3) * 1.2, 12, 8), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .68, fog: false }));
    cm.scale.set(2.4, .34, .85); cm.position.set(-28 + c * 7.2, 3.6 + (c % 2) * 1.1, 14 + (c % 3) * 2);
    cm.userData = { bx: cm.position.x, ph: c * .8 };
    fujiClouds.add(cm);
  }
  fujiG.add(fujiClouds);
  scene.add(fujiG);

  // 遠方層疊雪山與藍灰針葉林山脊（左右包覆，正中讓給富士山！）
  [[-32, -42, 18, 7.2, '#AFC6DC'], [34, -40, 19, 7.6, '#AFC6DC'], [-26, -26, 13, 4.8, '#C8D9EA'], [28, -24, 14, 5.2, '#C8D9EA']].forEach(m => {
    const hm = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * .55), stdM(m[4], { roughness: .95 }));
    hm.position.set(m[0], -.5, m[1]); hm.scale.set(m[2], m[3], m[2] * .8); scene.add(hm);
  });

  // ── 1. 精緻日式露天苔石溫泉池（Rotenburo）──
  const poolG = new T.Group(); poolG.position.set(.2, 0, .7);
  // 池底青石＋動態乳白碧綠溫泉水
  const poolBed = mesh(new T.CylinderGeometry(4.25, 4.25, .14, 32), '#6D8490', 0, .06, 0);
  poolBed.scale.set(1.12, 1, .84); poolBed.castShadow = false; poolG.add(poolBed);
  const onsenWaterTex = makeOnsenWaterTex();
  const waterMat = new T.MeshStandardMaterial({ color: '#FFFFFF', map: onsenWaterTex, emissive: '#3CA6B4', emissiveIntensity: .18, transparent: true, opacity: .88, roughness: .12, metalness: .08 });
  const waterDisc = new T.Mesh(new T.CylinderGeometry(4.12, 4.12, .12, 36), waterMat);
  waterDisc.scale.set(1.12, 1, .84); waterDisc.position.y = .46; waterDisc.receiveShadow = true;
  poolG.add(waterDisc);

  // 天然青灰苔岩環池（前側圓潤低平包覆水面不遮人物與毛孩，後側錯落高疊假山！）
  const rockCols = ['#84827C', '#74726D', '#938E85', '#7B7A74'];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    const front = Math.sin(a) > .26;
    const rx = Math.cos(a) * (4.42 + rnd(i) * .28), rz = Math.sin(a) * (3.35 + rnd(i + 30) * .22);
    const rs = front ? (.64 + rnd(i + 60) * .14) : (.78 + rnd(i + 60) * .42);
    const sy = front ? .56 : (.78 + rnd(i + 90) * .28);
    const rk = mesh(new T.DodecahedronGeometry(rs, 1), stdM(rockCols[i % 4], { map: rockTex, roughness: .9 }), rx, rs * sy * .65, rz);
    rk.scale.set(1.26, sy, 1.12); rk.rotation.set(rnd(i) * .3, a, rnd(i + 15) * .25);
    poolG.add(rk);
    const sn = mesh(new T.SphereGeometry(rs * .78, 12, 8, 0, Math.PI * 2, 0, Math.PI * .52), '#FAFDFF', rx, rs * sy * 1.0, rz);
    sn.scale.set(1.08, front ? .26 : .38, .96); sn.castShadow = false; poolG.add(sn);
  }
  // 池前石庭步道（圓潤青石踏腳石＋碎石緣邊）
  [[-1.35, 4.75, .62], [.05, 5.45, .68], [1.45, 4.9, .58], [-2.5, 4.1, .52]].forEach(sp => {
    const st0 = mesh(new T.CylinderGeometry(sp[2], sp[2] * 1.08, .12, 14), stdM('#98938B', { map: rockTex, roughness: .9 }), sp[0], .06, sp[1]);
    st0.scale.set(1.25, 1, .88); poolG.add(st0);
  });

  // 池邊岩石上擺放「檜木溫泉水桶＋折疊白毛巾＋木杓」
  const tubG = new T.Group(); tubG.position.set(3.55, .74, 2.05); tubG.rotation.y = -.4;
  tubG.add(mesh(new T.CylinderGeometry(.28, .24, .24, 16), '#D8A66C', 0, .12, 0));
  tubG.add(mesh(new T.TorusGeometry(.27, .016, 6, 16), '#A8743E', 0, .18, 0));
  tubG.children[1].rotation.x = Math.PI / 2;
  tubG.add(mesh(new T.BoxGeometry(.32, .08, .22), '#FFFFFF', 0, .27, 0));
  const ladle = mesh(new T.CylinderGeometry(.016, .016, .42, 6), '#C8965E', .24, .18, .08); ladle.rotation.z = -.95; tubG.add(ladle);
  poolG.add(tubG);

  // 會點頭倒水的「竹製鹿威し（Shishi-odoshi）」湧泉裝置（西北岩壁！）
  const spoutG = new T.Group(); spoutG.position.set(-3.75, .86, -1.65); spoutG.rotation.y = .76;
  [-.24, .24].forEach(bx => spoutG.add(mesh(new T.CylinderGeometry(.055, .062, 1.15, 8), '#7AA25B', bx, .48, 0)));
  spoutG.add(mesh(new T.CylinderGeometry(.032, .032, .62, 8), '#5D7D44', 0, .88, 0));
  spoutG.children[2].rotation.z = Math.PI / 2;
  // 會定時上下傾倒的竹筒
  const rocker = new T.Group(); rocker.position.set(0, .88, 0);
  const bTube = mesh(new T.CylinderGeometry(.075, .082, 1.48, 10), '#8FB86E', 0, 0, .22);
  bTube.rotation.x = Math.PI / 2; rocker.add(bTube);
  spoutG.add(rocker);
  const stream = new T.Mesh(new T.CylinderGeometry(.03, .058, 1.05, 8), new T.MeshBasicMaterial({ color: '#E0FCFF', transparent: true, opacity: .82 }));
  stream.position.set(0, .28, 1.02); spoutG.add(stream);
  const spoutRip = new T.Mesh(new T.RingGeometry(.16, .3, 24), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .72, side: T.DoubleSide, depthWrite: false }));
  spoutRip.rotation.x = -Math.PI / 2; spoutRip.position.set(0, -.36, 1.02); spoutG.add(spoutRip);
  poolG.add(spoutG);

  // 漂浮冬至黃金柚子（帶綠葉蒂）＋ 精緻浮木清酒三色糰子茶盤！
  const yuzus = [];
  for (let y = 0; y < 9; y++) {
    const ya = y * .74 + .25, yr = 1.65 + (y % 3) * .78;
    const yg = new T.Group();
    yg.position.set(Math.cos(ya) * yr, .53, Math.sin(ya) * yr * .7);
    yg.add(mesh(new T.SphereGeometry(.125, 10, 8), '#F8C944', 0, 0, 0));
    yg.add(mesh(new T.SphereGeometry(.03, 6, 4), '#559648', 0, .12, 0));
    const yLeaf = mesh(new T.SphereGeometry(.055, 6, 4), '#6BB058', .05, .11, 0); yLeaf.scale.set(1.4, .3, .7); yg.add(yLeaf);
    yg.userData = { ph: y * 1.1, bx: yg.position.x, bz: yg.position.z };
    poolG.add(yg); yuzus.push(yg);
  }
  const trayG = new T.Group(); trayG.position.set(1.15, .54, .75);
  trayG.add(mesh(new T.CylinderGeometry(.48, .44, .065, 20), '#A35C38', 0, 0, 0));
  trayG.add(mesh(new T.TorusGeometry(.46, .028, 8, 20), '#783E22', 0, .035, 0));
  trayG.children[1].rotation.x = Math.PI / 2;
  // 清酒德利壺＋兩只陶瓷豬口杯
  trayG.add(mesh(new T.SphereGeometry(.11, 10, 8), '#FAF6EE', -.18, .12, -.04));
  trayG.add(mesh(new T.CylinderGeometry(.042, .062, .16, 10), '#FAF6EE', -.18, .24, -.04));
  trayG.add(mesh(new T.CylinderGeometry(.062, .052, .11, 10), '#74A86A', .05, .09, .14));
  trayG.add(mesh(new T.CylinderGeometry(.062, .052, .11, 10), '#EA8C9E', -.02, .09, -.18));
  // 可愛三色花見糰子小碟🍡
  trayG.add(mesh(new T.CylinderGeometry(.16, .14, .02, 12), '#FFFDF8', .22, .05, -.06));
  [['#F6A4B8', .14], ['#FFFDF7', .22], ['#8AC278', .30]].forEach(dg => {
    trayG.add(mesh(new T.SphereGeometry(.045, 8, 6), dg[0], dg[1], .09, -.06));
  });
  poolG.add(trayG);
  addHit(1.25, { kind: 'isl_act', k: 'tray' }, 1.35, .7, 1.45);

  // 飄升絲柔漸層白霧蒸氣
  const steamTex = makeSteamTex();
  const steams = [];
  for (let s = 0; s < 20; s++) {
    const sm = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, opacity: .28, depthWrite: false }));
    const a = rnd(s + 10) * Math.PI * 2, r = rnd(s + 20) * 3.3;
    sm.position.set(Math.cos(a) * r, .72 + rnd(s + 30) * 2.1, Math.sin(a) * r * .72);
    sm.userData = { bx: sm.position.x, bz: sm.position.z, ph: rnd(s + 40), spd: .2 + rnd(s + 50) * .14, baseS: 1.15 + rnd(s) * .7 };
    poolG.add(sm); steams.push(sm);
  }
  const soakStar = new T.Mesh(new T.OctahedronGeometry(.17, 0), new T.MeshBasicMaterial({ color: '#FFE470' }));
  soakStar.position.set(0, 1.85, 0); poolG.add(soakStar);
  scene.add(poolG);
  addHit(3.6, { kind: 'isl_act', k: 'soak' }, .2, .75, .7);

  // ── 2. 本格和風檜木溫泉旅館（左側，收進視野左方成為完美日式構圖！）──
  const ryokanPos = { x: -6.8, z: .6 };
  const ryG = new T.Group(); ryG.position.set(ryokanPos.x, 0, ryokanPos.z); ryG.rotation.y = 1.12;
  // 基礎石壇＋溫潤檜木緣廊地板＋側柱
  ryG.add(mesh(new T.BoxGeometry(6.0, .38, 3.0), '#8B857C', 0, .19, 0));
  ryG.add(mesh(new T.BoxGeometry(6.1, .1, 2.85), '#C49462', 0, .43, .22));
  [-2.75, -.95, .95, 2.75].forEach(px => {
    ryG.add(mesh(new T.BoxGeometry(.16, 2.75, .16), '#7C5436', px, 1.82, 1.38));
    ryG.add(mesh(new T.BoxGeometry(.16, 2.75, .16), '#7C5436', px, 1.82, -.42));
  });
  // 細格和紙障子拉門牆（手繪格子貼圖＋暖橘內光！）
  const shojiM = new T.MeshStandardMaterial({ color: '#FFFFFF', map: makeShojiTex(), emissive: '#FFBE58', emissiveIntensity: .42, roughness: .85 });
  const wall = new T.Mesh(new T.BoxGeometry(5.6, 2.55, .14), shojiM); wall.position.set(0, 1.72, -.35); ryG.add(wall);
  nightGlows.push(shojiM);
  // 傳統瓦片屋頂＋瓦壟細節＋厚厚蓬鬆白雪頂＋屋簷小冰柱
  const roof = mesh(new T.BoxGeometry(6.9, .22, 3.85), '#444145', 0, 3.22, .38); roof.rotation.x = .26; ryG.add(roof);
  for (let rv = -3.1; rv <= 3.1; rv += .48) {
    const rib = mesh(new T.CylinderGeometry(.055, .055, 3.8, 6), '#383539', rv, 3.34, .38);
    rib.rotation.x = Math.PI / 2 + .26; ryG.add(rib);
  }
  const roofSn = mesh(new T.BoxGeometry(6.75, .2, 3.65), '#FAFDFF', 0, 3.44, .34); roofSn.rotation.x = .26; ryG.add(roofSn);
  for (let ic = -2.6; ic <= 2.6; ic += .65) {
    const icl = new T.Mesh(new T.ConeGeometry(.032, .22 + rnd(ic + 9) * .16, 5), new T.MeshBasicMaterial({ color: '#E4F7FF', transparent: true, opacity: .82 }));
    icl.rotation.x = Math.PI; icl.position.set(ic, 2.62, 2.15); ryG.add(icl);
  }
  // 手繪「ゆ」紺藍色溫泉暖簾（三片布簾垂墜！）
  const norenTex = makeNorenTex();
  [-.62, 0, .62].forEach((nx, ni) => {
    const nm = ni === 1 ? stdM('#FFFFFF', { map: norenTex, roughness: .9 }) : stdM('#334E73', { roughness: .9 });
    ryG.add(mesh(new T.BoxGeometry(.54, .82, .035), nm, nx, 2.48, 1.38));
  });
  // 緣廊低矮漆木茶桌＋抹茶組＋座墊
  ryG.add(mesh(new T.BoxGeometry(1.22, .3, .72), '#7A4E2F', 0, .62, .68));
  ryG.add(mesh(new T.CylinderGeometry(.1, .08, .12, 10), '#6A9C5C', -.22, .84, .68));
  ryG.add(mesh(new T.CylinderGeometry(.1, .08, .12, 10), '#E68A9A', .22, .84, .68));
  [-.85, .85].forEach((cx, ci) => {
    ryG.add(mesh(new T.BoxGeometry(.56, .1, .56), ci ? '#E88B98' : '#7CAFD0', cx, .52, .72));
  });
  // 屋簷發光和風紅字紙燈籠（Chochin）
  const lanG = new T.Group(); lanG.position.set(2.45, 2.42, 1.65);
  lanG.add(mesh(new T.CylinderGeometry(.14, .14, .06, 10), '#3B3432', 0, .28, 0));
  lanG.add(mesh(new T.CylinderGeometry(.14, .14, .06, 10), '#3B3432', 0, -.28, 0));
  const lanM = new T.MeshStandardMaterial({ color: '#FFE8B6', emissive: '#FF9838', emissiveIntensity: 1.05 });
  const lan = new T.Mesh(new T.SphereGeometry(.22, 12, 10), lanM); lan.scale.set(.9, 1.3, .9); lanG.add(lan);
  nightGlows.push(lanM);
  const lLight = new T.PointLight('#FFB960', 1.4, 14); lLight.position.set(0, -.1, .3); lanG.add(lLight); lanternLights.push(lLight);
  ryG.add(lanG);
  scene.add(ryG);
  addHit(2.6, { kind: 'isl_act', k: 'engawa' }, ryokanPos.x + .8, 1.3, ryokanPos.z + .5);

  // ── 3. 日式庭院造景：寬傘型雪見石燈籠、竹籬笆、祈福繪馬架、多層積雪紅楓、雪松與雪兔！──
  // 兩側低矮竹籬（綁繩細節，正對富士山的方向完全敞開！）
  [[-5.6, -5.8, .28], [6.2, -5.2, -.32], [7.6, .6, -1.42]].forEach(f => {
    const fg = new T.Group(); fg.position.set(f[0], 0, f[1]); fg.rotation.y = f[2];
    for (let b = -7; b <= 7; b++) {
      fg.add(mesh(new T.CylinderGeometry(.052, .06, 1.8, 6), b % 2 ? '#AD9D6C' : '#9B8C5B', b * .26, .9, 0));
    }
    [.52, 1.55].forEach(hy => fg.add(mesh(new T.BoxGeometry(4.0, .09, .12), '#7A6B44', 0, hy, 0)));
    fg.add(mesh(new T.BoxGeometry(4.0, .14, .18), '#FAFDFF', 0, 1.84, 0));
    scene.add(fg);
  });

  // 兩座經典「雪見石燈籠（Yukimi-doro）」（三腳拱足＋寬大六角雪傘＋暖黃燭光！）
  [[-4.4, -3.5], [4.9, -2.5]].forEach(lp => {
    const lg = new T.Group(); lg.position.set(lp[0], 0, lp[1]);
    for (let k = 0; k < 3; k++) {
      const ka = k * Math.PI * 2 / 3;
      const leg = mesh(new T.CylinderGeometry(.07, .1, .68, 6), '#9B978F', Math.cos(ka) * .22, .32, Math.sin(ka) * .22);
      leg.rotation.set(Math.sin(ka) * .24, 0, -Math.cos(ka) * .24); lg.add(leg);
    }
    lg.add(mesh(new T.CylinderGeometry(.38, .32, .14, 6), '#A8A49B', 0, .66, 0));
    const lm = new T.MeshStandardMaterial({ color: '#FFF2C6', emissive: '#FFB640', emissiveIntensity: 1.0 });
    const fire = new T.Mesh(new T.CylinderGeometry(.19, .19, .32, 6), lm); fire.position.y = .9; lg.add(fire); nightGlows.push(lm);
    lg.add(mesh(new T.ConeGeometry(.68, .3, 6), '#8D8981', 0, 1.22, 0));
    lg.add(mesh(new T.ConeGeometry(.62, .16, 6), '#FAFDFF', 0, 1.32, 0));
    lg.add(mesh(new T.SphereGeometry(.09, 8, 6), '#8D8981', 0, 1.44, 0));
    const pl = new T.PointLight('#FFBE5A', 1.0, 10); pl.position.y = .95; lg.add(pl); lanternLights.push(pl);
    scene.add(lg);
  });

  // 東側「祈福繪馬架」（木亭架上掛著整排粉、金、木色繪馬牌！）
  const emaG = new T.Group(); emaG.position.set(6.4, 0, -2.1); emaG.rotation.y = -.75;
  [-.85, .85].forEach(ex => emaG.add(mesh(new T.CylinderGeometry(.065, .075, 2.0, 8), '#8A5D3B', ex, 1.0, 0)));
  const eRoof = mesh(new T.BoxGeometry(2.25, .12, .75), '#54463E', 0, 2.02, 0); eRoof.rotation.x = .15; emaG.add(eRoof);
  const eSn = mesh(new T.BoxGeometry(2.15, .1, .68), '#FAFDFF', 0, 2.1, -.02); eSn.rotation.x = .15; emaG.add(eSn);
  [.92, 1.42].forEach(ey => {
    emaG.add(mesh(new T.CylinderGeometry(.024, .024, 1.72, 6), '#7A5132', 0, ey, 0));
    emaG.children[emaG.children.length - 1].rotation.z = Math.PI / 2;
    for (let m = -3; m <= 3; m++) {
      const col = m % 3 === 0 ? '#FAD6B0' : m % 3 === 1 ? '#F9C4CE' : '#FCE69B';
      emaG.add(mesh(new T.BoxGeometry(.18, .22, .035), col, m * .22, ey - .16, .02));
    }
  });
  scene.add(emaG);

  // 多層次積雪紅葉楓樹＆日式庭園黑松（枝幹分岔＋豐富層次葉簇＋柔白雪帽！）
  function addMaple(x, z, sc, col1, col2) {
    const tg = new T.Group(); tg.position.set(x, 0, z); tg.scale.setScalar(sc);
    tg.add(mesh(new T.CylinderGeometry(.14, .26, 2.1, 8), '#684A38', 0, 1.05, 0));
    const br1 = mesh(new T.CylinderGeometry(.08, .12, 1.1, 6), '#684A38', -.45, 1.9, .15); br1.rotation.z = .55; tg.add(br1);
    const br2 = mesh(new T.CylinderGeometry(.08, .12, 1.05, 6), '#684A38', .48, 1.85, -.12); br2.rotation.z = -.52; tg.add(br2);
    [[0, 2.65, 0, 1.05, col1], [-.88, 2.25, .32, .82, col2], [.85, 2.3, -.28, .85, col1], [-.3, 2.1, -.62, .72, col2], [.35, 2.85, .35, .68, col2]].forEach(b => {
      const cl = mesh(new T.IcosahedronGeometry(b[3], 1), b[4], b[0], b[1], b[2]);
      cl.scale.set(1.22, .72, 1.12); tg.add(cl);
      const cap = mesh(new T.SphereGeometry(b[3] * .9, 10, 6, 0, Math.PI * 2, 0, Math.PI * .46), '#FAFDFF', b[0], b[1] + b[3] * .24, b[2]);
      cap.scale.set(1.12, .38, 1.02); cap.castShadow = false; tg.add(cap);
    });
    scene.add(tg);
  }
  addMaple(-5.2, -5.6, 1.15, '#D95444', '#EC7854');
  addMaple(5.8, -4.6, 1.1, '#E2684C', '#F2945B');
  // 庭園覆雪五葉松
  [[7.6, 2.5, 1.1], [-8.8, -3.5, 1.25]].forEach(p => {
    const pg = new T.Group(); pg.position.set(p[0], 0, p[1]); pg.scale.setScalar(p[2]);
    pg.add(mesh(new T.CylinderGeometry(.16, .24, 2.4, 8), '#6C4F3D', 0, 1.2, 0));
    [[0, 2.1, 0, 1.35], [.55, 2.75, .2, 1.05], [-.45, 3.3, -.15, .82]].forEach(pad => {
      const pd = mesh(new T.CylinderGeometry(pad[3] * .7, pad[3], .36, 12), '#4D7C56', pad[0], pad[1], pad[2]);
      pg.add(pd);
      const sn = mesh(new T.CylinderGeometry(pad[3] * .65, pad[3] * .92, .16, 12), '#FAFDFF', pad[0], pad[1] + .2, pad[2]);
      sn.castShadow = false; pg.add(sn);
    });
    scene.add(pg);
  });

  // 東南側雪地可愛「紅漆木盤上的南天紅果小雪兔」
  const bunnyPos = { x: 4.8, z: 3.1 };
  const bunG = new T.Group(); bunG.position.set(bunnyPos.x, 0, bunnyPos.z); bunG.rotation.y = -.58;
  bunG.add(mesh(new T.CylinderGeometry(.72, .78, .22, 14), '#9C968E', 0, .11, 0));
  bunG.add(mesh(new T.CylinderGeometry(.56, .52, .06, 16), '#A83834', 0, .25, 0));
  const bBody = mesh(new T.SphereGeometry(.42, 16, 12), '#FFFFFF', 0, .58, 0); bBody.scale.set(1.04, .88, 1.24); bunG.add(bBody);
  bunG.add(mesh(new T.SphereGeometry(.12, 8, 6), '#FFFFFF', 0, .48, -.46));
  [-.15, .15].forEach(ex => {
    bunG.add(mesh(new T.SphereGeometry(.052, 8, 6), '#E2443E', ex, .66, .42));
    const ear = mesh(new T.SphereGeometry(.18, 8, 6), '#5C9D52', ex * 1.15, .92, -.05);
    ear.scale.set(.5, .22, 1.7); ear.rotation.set(.34, ex > 0 ? .24 : -.24, 0); bunG.add(ear);
  });
  scene.add(bunG);
  addHit(1.35, { kind: 'isl_act', k: 'bunny' }, bunnyPos.x, .75, bunnyPos.z);

  // 飄落細雪粒子（柔圓雪花）
  const snowPts = [];
  for (let i = 0; i < 200; i++) snowPts.push((rnd(i + 1) - .5) * 34, rnd(i + 200) * 14, (rnd(i + 400) - .5) * 30);
  const snowGeo = new T.BufferGeometry();
  snowGeo.setAttribute('position', new T.Float32BufferAttribute(snowPts, 3));
  const snowPoints = new T.Points(snowGeo, new T.PointsMaterial({ map: steamTex, color: '#FFFFFF', size: .45, transparent: true, opacity: .92, depthWrite: false }));
  scene.add(snowPoints);

  // ── 精緻折疊溫泉白毛巾（帶中線摺痕與柔軟圓邊，進溫泉自動戴在人物與三隻毛孩頭頂，離開時乾淨移除！）──
  function makeTowel(sc) {
    const g = new T.Group();
    const s = sc || 1;
    const base = mesh(new T.BoxGeometry(.36 * s, .085 * s, .24 * s), '#FFFFFF', 0, .045 * s, 0);
    g.add(base);
    const fold = mesh(new T.BoxGeometry(.34 * s, .04 * s, .22 * s), '#EEF5FA', 0, .095 * s, 0);
    g.add(fold);
    const stripe = mesh(new T.BoxGeometry(.37 * s, .02 * s, .045 * s), '#B6D4E8', 0, .065 * s, .07 * s);
    g.add(stripe);
    g.userData.onsenTowel = true;
    return g;
  }

  // ── 狀態與互動 ──
  const st = { now: 0, phase: 'day', act: 'soak', actT: 0, savedPeople: null, savedPets: null, towels: [], trayKick: 0, checkedIn: false };

  function sitPose(p, sitY) {
    p.b.rotation.set(0, 0, 0); p.b.position.y = sitY || -.14;
    p.legs[0].rotation.set(-1.32, 0, 0); p.legs[1].rotation.set(-1.32, 0, 0);
    p.arms[0].rotation.set(-.22, 0, -.26); p.arms[1].rotation.set(-.22, 0, .26);
    if (p.actor) p.actor.pose();
  }

  function enter(people, pets, phase, wx) {
    st.savedPeople = people.map(p => ({
      p, pos: p.g.position.clone(), rot: p.g.rotation.y, by: p.b.position.y,
      l0: p.legs[0].rotation.x, l1: p.legs[1].rotation.x,
      a0x: p.arms[0].rotation.x, a1x: p.arms[1].rotation.x,
      a0z: p.arms[0].rotation.z, a1z: p.arms[1].rotation.z,
      umb: p.umb.visible, can: p.can.visible
    }));
    st.savedPets = pets.map(p => ({ p, pos: p.spr.position.clone(), rot: p.spr.rotation.y }));
    st.towels = [];
    st.act = 'soak'; st.actT = 0;

    people.forEach(p => {
      scene.add(p.g); p.can.visible = false; p.umb.visible = false;
      const tw = makeTowel(1.06);
      tw.position.set(0, .33, 0);
      p.hd.add(tw);
      st.towels.push({ parent: p.hd, obj: tw });
    });

    // 三隻毛孩暖呼呼泡在湯池邊（錯開人物臉部，全部正面超可愛露出頭頂折疊小毛巾！）
    const petSpots = [
      { x: -2.45, y: .36, z: 1.55, rot: .62, ty: .64, tz: .08, sc: .85 }, // Pillow（左池邊）
      { x: 2.35, y: .38, z: 1.55, rot: -.58, ty: .68, tz: .02, sc: .85 }, // 雪球（右池邊）
      { x: -.05, y: .32, z: 2.38, rot: .15, ty: .86, tz: .22, sc: 1.0 }   // 薩摩耶（池中前緣偏低不擋兩人臉！）
    ];
    pets.forEach((p, idx) => {
      scene.add(p.spr);
      const sp = petSpots[idx] || petSpots[0];
      p.spr.position.set(sp.x, sp.y, sp.z);
      p.spr.rotation.set(0, sp.rot, 0);
      const tw = makeTowel(sp.sc);
      const headParent = (p.m && p.m.head) || p.spr;
      if (p.m && p.m.head) tw.position.set(0, p.k === 'dg' ? .28 : p.k === 'pg' ? .27 : .25, 0);
      else tw.position.set(0, sp.ty, sp.tz);
      headParent.add(tw);
      st.towels.push({ parent: headParent, obj: tw });
    });
    applyEnv(phase, wx);
  }

  function leave(homeScene, people, pets) {
    st.towels.forEach(t => { if (t.parent && t.obj) t.parent.remove(t.obj); });
    st.towels = [];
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

  function applyEnv(phase) {
    st.phase = phase || 'day';
    const isNight = st.phase === 'night', isEve = st.phase === 'eve';
    const skyCols = isNight ? ['#101C34', '#1E3152', '#344768']
      : isEve ? ['#5A6A94', '#D498A0', '#F8C4AA']
      : ['#6C9ED2', '#B8D6EE', '#F4EBF0'];
    skyMat.map = makeSkyTex(skyCols[0], skyCols[1], skyCols[2]);
    skyMat.needsUpdate = true;
    const bgHex = isNight ? '#19263E' : isEve ? '#D8A2A4' : '#D2E4F2';
    scene.background.set(bgHex); scene.fog.color.set(bgHex);
    sun.intensity = isNight ? .38 : isEve ? 1.05 : 1.42;
    sun.color.set(isNight ? '#A4C4F8' : isEve ? '#FFC49C' : '#FFF4E2');
    hemi.intensity = isNight ? .5 : 1.15;
    const gl = isNight ? 1.65 : isEve ? 1.15 : .78;
    nightGlows.forEach(m => { m.emissiveIntensity = gl; });
    lanternLights.forEach(l => { l.intensity = isNight ? 2.0 : isEve ? 1.35 : .85; });
  }

  function triggerAct(k, people, pets) {
    if (k === 'soak') {
      st.act = 'soak'; st.actT = 0;
      host.hearts(.2, 1.9, .8, 4);
      host.burst(.2, 1.3, .8, 12, '#A4F0F4');
      pets.forEach(p => { p.hop = .45; p.happyT = 2.0; });
      return { act: 'checkin', world: 'onsen', msg: '♨️ 學、綾和頭頂小毛巾的毛孩們一起泡在暖呼呼的雪見溫泉裡看富士山！', sfx: 'chime' };
    }
    if (k === 'tray') {
      st.trayKick = 3.2;
      host.hearts(1.2, 1.2, 1.3, 2);
      return { msg: '🍡 輕輕推了一下漂浮漆木茶盤，清酒、熱茶和三色花見糰子隨波晃動～', sfx: 'plop' };
    }
    if (k === 'engawa') {
      st.act = 'engawa'; st.actT = 0;
      host.hearts(ryokanPos.x + .8, 2.0, ryokanPos.z + .5, 3);
      return { msg: '🏡 學和綾走上檜木溫泉旅館緣廊，一邊賞雪一邊喝熱抹茶囉！', sfx: 'tap' };
    }
    if (k === 'bunny') {
      host.burst(bunnyPos.x, 1.1, bunnyPos.z, 10, '#FFFFFF');
      pets.forEach(p => { p.hop = .5; p.happyT = 1.8; });
      return { msg: '🐰 毛孩們圍著紅漆盤上的可愛南天果小雪兔開心跳跳！', sfx: 'pop' };
    }
    return null;
  }

  function tick(dt, people, pets, phase) {
    st.now += dt;
    if (phase !== st.phase) applyEnv(phase);
    const now = st.now;

    // 溫泉水面柔緩波紋＋富士山雲海慢飄＋飄雪
    onsenWaterTex.offset.x = Math.sin(now * .18) * .04;
    onsenWaterTex.offset.y = (onsenWaterTex.offset.y - dt * .018) % 1;
    fujiClouds.children.forEach(cm => {
      cm.position.x = cm.userData.bx + Math.sin(now * .12 + cm.userData.ph) * 2.2;
    });
    const sp = snowGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let y = sp.getY(i) - dt * (1.05 + (i % 3) * .25);
      let x = sp.getX(i) + Math.sin(now * .9 + i) * dt * .32;
      if (y < 0) y = 14;
      sp.setXYZ(i, x, y, sp.getZ(i));
    }
    sp.needsUpdate = true;

    // 鹿威し竹筒定時傾倒注水＋漣漪
    const cyc = (now * .35) % 1;
    const tip = cyc > .72 ? Math.sin((cyc - .72) / .28 * Math.PI) * .42 : 0;
    rocker.rotation.x = -.12 + tip;
    stream.material.opacity = .52 + tip * .9;
    const rf = (now * 1.15) % 1;
    spoutRip.scale.setScalar(1 + rf * 3.0);
    spoutRip.material.opacity = (1 - rf) * .72;

    // 絲柔蒸氣緩緩上升
    steams.forEach(s => {
      const u = s.userData;
      const f = (now * u.spd + u.ph) % 1;
      s.position.set(u.bx + Math.sin(now * 1.0 + u.ph * 6) * .28, .72 + f * 2.4, u.bz);
      const sc = u.baseS * (.8 + f * .88);
      s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(f * Math.PI) * .36;
    });
    yuzus.forEach(y => {
      y.position.y = .53 + Math.sin(now * 2.2 + y.userData.ph) * .018;
      y.position.x = y.userData.bx + Math.sin(now * .5 + y.userData.ph) * .12;
      y.rotation.y += dt * .4;
    });
    if (st.trayKick > 0) st.trayKick = Math.max(0, st.trayKick - dt);
    trayG.position.x = 1.15 + Math.sin(now * (st.trayKick > 0 ? 2.4 : .55)) * (st.trayKick > 0 ? .55 : .18);
    trayG.position.y = .54 + Math.sin(now * 2.6) * .018;
    if (soakStar.visible) { soakStar.position.y = 1.85 + Math.sin(now * 3.2) * .12; soakStar.rotation.y += dt * 2.2; }

    // 人物泡湯或坐緣廊
    if (st.act === 'engawa') {
      st.actT += dt;
      people.forEach((p, idx) => {
        const loc = new T.Vector3(idx === 0 ? -.85 : .85, .24, .72);
        ryG.localToWorld(loc);
        p.g.position.copy(loc); p.g.rotation.y = 1.12; p.umb.visible = false;
        sitPose(p, -.16);
      });
      if (st.actT > 16) st.act = 'soak';
    } else {
      people.forEach((p, idx) => {
        p.g.position.set(idx === 0 ? -.92 : .98, -.26 + Math.sin(now * 1.6 + idx) * .015, .52);
        p.g.rotation.y = idx === 0 ? .55 : -.55;
        p.umb.visible = false;
        sitPose(p, -.12);
      });
    }

    // 三隻頭頂毛巾的毛孩悠哉擺尾眨眼
    pets.forEach((p, idx) => {
      if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
      if (p.happyT > 0) p.happyT = Math.max(0, p.happyT - dt);
      const baseY = idx === 0 ? .36 : idx === 1 ? .38 : .32;
      const hy = p.hop > 0 ? Math.sin((1 - p.hop / .5) * Math.PI) * .45 : 0;
      p.spr.position.y = baseY + hy;
      const m = p.m;
      if (m) {
        const happy = p.happyT > 0 || p.hop > 0 || Math.sin(now * .5 + idx) > .3;
        if (m.eyeHappy && m.eyeNorm) { m.eyeHappy.visible = happy; m.eyeNorm.visible = !happy; }
        if (m.tail) m.tail.rotation.z = Math.sin(now * 4 + idx) * .18;
        if (host.tickPetWear) host.tickPetWear(p, false, happy);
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

  function wavePerson() {}
  function setActivityState(s) {
    if (!s) return;
    st.checkedIn = !!s.onsenDone;
    soakStar.visible = !st.checkedIn;
  }
  function spotView(id) {
    if (id === 'fuji') return { x: .2, z: -1.0, r: 12.6, a: .06, e: .11 };
    if (id === 'engawa') return { x: ryokanPos.x + .8, z: ryokanPos.z + .4, r: 10.2, a: 1.15, e: .26 };
    if (id === 'bunny') return { x: bunnyPos.x, z: bunnyPos.z, r: 7.2, a: .55, e: .30 };
    return { x: -.6, z: .2, r: 17.4, a: .18, e: .18 };
  }

  return {
    scene, enter, leave, tick, targetAt, triggerAct, wavePerson, spotView, setActivityState,
    defaultView: () => ({ x: -.6, z: .2, r: 17.4, a: .18, e: .18 }),
    spots: [
      { id: '', e: '♨️', name: '雪見湯池' },
      { id: 'fuji', e: '🗻', name: '雲海富士山' },
      { id: 'engawa', e: '🏡', name: '檜木緣廊' },
      { id: 'bunny', e: '🐰', name: '雪兔庭園' }
    ]
  };
}
