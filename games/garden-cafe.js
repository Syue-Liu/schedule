// 雨聲海景咖啡廳 3D 精緻場景（法式格窗雨滴玻璃花房、遠方燈塔雨海、紅磚拱門壁爐＋毛孩午睡、黑膠唱盤與唱片封套、雙孔義式咖啡機與法式甜點櫃、愛心拉花窗邊咖啡座）
export function createCafe(T, host) {
  const scene = new T.Scene();
  scene.background = new T.Color('#7894A8');
  scene.fog = new T.FogExp2('#809CAE', .0095);

  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const matCache = {};
  const stdM = (c, opts) => {
    const k = c + JSON.stringify(opts || {});
    if (!matCache[k]) matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .78, metalness: .05 }, opts || {}));
    return matCache[k];
  };
  const mesh = (geo, c, x, y, z, opts) => {
    const m = new T.Mesh(geo, typeof c === 'string' ? stdM(c, opts) : c);
    if (x != null) m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  // ── 精緻程序化繪圖貼圖：溫潤木地板、紅磚壁爐、圖騰編織地毯、雨滴玻璃、窗外海波、咖啡看板 ──
  function makeSkyTex(top, mid, low) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(.52, mid); gr.addColorStop(.8, low); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    return new T.CanvasTexture(c);
  }

  function makeFloorTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#B58454'; g.fillRect(0, 0, 512, 512);
    const cols = ['#C18F5E', '#B38151', '#C89868', '#AB7A4B'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 4; x++) {
        const px = (x * 128 + (y % 2) * 64) % 512;
        g.fillStyle = cols[(y * 3 + x) % 4];
        g.fillRect(px + 1, y * 32 + 1, 126, 30);
        g.strokeStyle = 'rgba(78,48,24,.14)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(px + 6, y * 32 + 16); g.bezierCurveTo(px + 42, y * 32 + 10, px + 88, y * 32 + 22, px + 122, y * 32 + 15); g.stroke();
      }
      g.fillStyle = 'rgba(68,42,20,.26)'; g.fillRect(0, y * 32, 512, 2);
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(3.2, 2.4);
    return tx;
  }

  function makeBrickTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#E0D6C6'; g.fillRect(0, 0, 256, 256);
    const cols = ['#C9A48C', '#BA9179', '#D2B098', '#B88D74'];
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let b = -1; b < 5; b++) {
        g.fillStyle = cols[(r * 3 + b + 5) % 4];
        g.fillRect(b * 64 + off + 3, r * 32 + 3, 58, 26);
      }
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 2);
    return tx;
  }

  function makeRugTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#F3E5CE'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#C9A87E'; g.lineWidth = 8; g.strokeRect(12, 12, 232, 136);
    g.strokeStyle = '#9BB899'; g.lineWidth = 3; g.strokeRect(24, 24, 208, 112);
    g.strokeStyle = '#D69A86'; g.lineWidth = 3;
    for (let x = 44; x <= 212; x += 28) {
      g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 14, 80); g.lineTo(x, 100); g.lineTo(x - 14, 80); g.closePath(); g.stroke();
    }
    return new T.CanvasTexture(c);
  }

  function makeRainGlassTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(206,232,244,.22)');
    gr.addColorStop(.5, 'rgba(188,218,234,.12)');
    gr.addColorStop(1, 'rgba(218,238,248,.24)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    // 窗面斜垂細雨痕與圓潤水珠
    for (let i = 0; i < 65; i++) {
      const x = rnd(i * 3) * 512, y = rnd(i * 3 + 1) * 230, len = 14 + rnd(i * 3 + 2) * 32;
      g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + len); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.beginPath(); g.arc(x - 3, y + len, 2.2, 0, Math.PI * 2); g.fill();
    }
    return new T.CanvasTexture(c);
  }

  function makeGlowTex(c0, c1) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60);
    gr.addColorStop(0, c0); gr.addColorStop(.5, c1); gr.addColorStop(1, 'rgba(255,210,130,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function makeMenuBoardTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 144;
    const g = c.getContext('2d');
    g.fillStyle = '#2E3A36'; g.fillRect(0, 0, 256, 144);
    g.strokeStyle = '#DFC69E'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 128);
    g.fillStyle = '#FFF5DF'; g.font = 'bold 24px serif'; g.textAlign = 'center';
    g.fillText('Rainy Sea Cafe', 128, 48);
    g.fillStyle = '#F9C4CE'; g.font = '18px sans-serif';
    g.fillText('Strawberry Shortcake', 128, 88);
    g.fillStyle = '#FFE29E';
    g.fillText('Hot Latte  •  Vinyl Jazz', 128, 118);
    return new T.CanvasTexture(c);
  }

  function makeLatteArtTex() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#B87C4B'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#FFF7EA';
    g.beginPath();
    g.arc(24, 26, 10, 0, Math.PI * 2); g.arc(40, 26, 10, 0, Math.PI * 2);
    g.moveTo(15, 29); g.lineTo(32, 48); g.lineTo(49, 29); g.fill();
    return new T.CanvasTexture(c);
  }

  // ── 迷霧雨海天空穹頂＆溫暖室內外雙層光影 ──
  const skyMat = new T.MeshBasicMaterial({ map: makeSkyTex('#56738A', '#7E9CB0', '#B6C9D4'), side: T.BackSide, fog: false, depthWrite: false });
  scene.add(new T.Mesh(new T.SphereGeometry(140, 28, 18), skyMat));

  const hemi = new T.HemisphereLight('#FFF0D4', '#5A6B78', 1.0);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#D8E8F4', .95);
  sun.position.set(10, 18, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
  sun.shadow.bias = -.0005;
  scene.add(sun);
  const warmLight = new T.PointLight('#FFC276', 2.2, 22);
  warmLight.position.set(.2, 4.2, -.4);
  scene.add(warmLight);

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
  const nightGlows = [];
  const glowTex = makeGlowTex('rgba(255,232,164,.85)', 'rgba(255,180,84,.28)');

  // ── 窗外療癒雨海、遠方岬角燈塔與細雨絲 ──
  const seaMat = stdM('#4E7A92', { roughness: .22, metalness: .18 });
  const sea = new T.Mesh(new T.PlaneGeometry(190, 120), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -2.2, -62);
  scene.add(sea);
  // 遠方雨霧海岬與微光小燈塔
  const farIsl = mesh(new T.SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5), '#618296', -18, -2.0, -48);
  farIsl.scale.set(2.2, .45, .9); farIsl.castShadow = false; scene.add(farIsl);
  const farLh = mesh(new T.CylinderGeometry(.32, .45, 3.2, 8), '#FFF8EC', -13, 3.2, -46); farLh.castShadow = false; scene.add(farLh);
  const farBeacon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .9, fog: false }));
  farBeacon.position.set(-13, 5.2, -46); farBeacon.scale.set(3.2, 3.2, 1); scene.add(farBeacon);
  const farIsl2 = mesh(new T.SphereGeometry(10, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), '#56768A', 20, -2.0, -56);
  farIsl2.scale.set(2.1, .42, .9); farIsl2.castShadow = false; scene.add(farIsl2);

  // 窗外斜落細雨線條（只在玻璃窗外 z < -5.8！）
  const rainPos = [];
  for (let i = 0; i < 210; i++) {
    const rx = (rnd(i + 1) - .5) * 34, ry = rnd(i + 200) * 12, rz = -6.2 - rnd(i + 400) * 18;
    rainPos.push(rx, ry, rz, rx - .1, ry - .58, rz);
  }
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(rainPos, 3));
  const rainLines = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: '#DEF2FC', transparent: true, opacity: .58 }));
  scene.add(rainLines);

  // ── 暖木法式格子窗玻璃花房主體 ──
  const floor = new T.Mesh(new T.BoxGeometry(15.6, .35, 11.4), stdM('#FFFFFF', { map: makeFloorTex(), roughness: .72 }));
  floor.position.set(0, -.18, 0); floor.receiveShadow = true;
  scene.add(floor);
  // 戶外觀海木露台＋花盆＋欄杆
  scene.add(mesh(new T.BoxGeometry(16.4, .28, 2.5), '#956B45', 0, -.22, -6.7));
  for (let rx = -7.6; rx <= 7.6; rx += 1.9) {
    scene.add(mesh(new T.CylinderGeometry(.045, .052, .88, 6), '#785234', rx, .35, -7.8));
  }
  scene.add(mesh(new T.BoxGeometry(15.8, .09, .09), '#88603C', 0, .78, -7.8));

  // 北側全景法式格窗＋雨滴玻璃＋木窗台盆栽與小燭台（z = -5.4）
  const glassMat = new T.MeshStandardMaterial({ map: makeRainGlassTex(), color: '#D8EEF8', transparent: true, opacity: .62, roughness: .08, metalness: .15, depthWrite: false });
  const winPane = new T.Mesh(new T.PlaneGeometry(14.8, 4.7), glassMat);
  winPane.position.set(0, 2.65, -5.4); scene.add(winPane);
  // 精緻格子窗框（主立柱＋細窗欞＋腰牆木鑲板！）
  [-7.4, -3.7, 0, 3.7, 7.4].forEach(wx => scene.add(mesh(new T.BoxGeometry(.22, 5.2, .24), '#6E4A2E', wx, 2.6, -5.4)));
  [-5.55, -1.85, 1.85, 5.55].forEach(wx => scene.add(mesh(new T.BoxGeometry(.065, 4.6, .1), '#8C6342', wx, 2.75, -5.38)));
  [2.55, 4.15].forEach(wy => scene.add(mesh(new T.BoxGeometry(14.8, .065, .1), '#8C6342', 0, wy, -5.38)));
  scene.add(mesh(new T.BoxGeometry(15.2, .24, .28), '#6E4A2E', 0, 5.12, -5.4));
  scene.add(mesh(new T.BoxGeometry(15.2, .72, .28), '#8C623E', 0, .36, -5.4));
  scene.add(mesh(new T.BoxGeometry(15.2, .1, .44), '#C79868', 0, .75, -5.32)); // 寬敞木窗台
  // 窗台上擺放迷你多肉與小暖蠟燭
  [-2.6, -.9, 1.6, 2.6].forEach((px, pi) => {
    scene.add(mesh(new T.CylinderGeometry(.11, .085, .16, 10), pi % 2 ? '#D99B72' : '#E8E0D4', px, .88, -5.28));
    if (pi % 2 === 0) {
      scene.add(mesh(new T.DodecahedronGeometry(.11, 0), '#6CA864', px, 1.0, -5.28));
    } else {
      const cm = new T.MeshStandardMaterial({ color: '#FFF4C8', emissive: '#FFBA4A', emissiveIntensity: 1.0 });
      scene.add(new T.Mesh(new T.SphereGeometry(.055, 8, 6), cm)); scene.children[scene.children.length - 1].position.set(px, 1.0, -5.28);
      nightGlows.push(cm);
    }
  });

  // 兩側屋頂邊樑＋精緻黃銅愛迪生垂墜吊燈（帶柔光暈！）＋垂墜綠植藤編吊盆
  [-7.2, 7.2].forEach(bx => scene.add(mesh(new T.BoxGeometry(.22, .24, 10.8), '#6E4A2E', bx, 5.05, -.2)));
  for (let b = 0; b < 7; b++) {
    const bx = -5.4 + b * 1.8, by = 4.48 - Math.sin(b / 6 * Math.PI) * .22;
    scene.add(mesh(new T.CylinderGeometry(.012, .012, 5.1 - by, 4), '#4A3C34', bx, (5.1 + by) / 2, -4.45));
    scene.add(mesh(new T.ConeGeometry(.22, .16, 12), '#C79B58', bx, by + .1, -4.45));
    const bm = new T.MeshStandardMaterial({ color: '#FFF4C4', emissive: '#FFBB4E', emissiveIntensity: 1.15 });
    const bulb = new T.Mesh(new T.SphereGeometry(.09, 8, 6), bm); bulb.position.set(bx, by, -4.45); scene.add(bulb);
    nightGlows.push(bm);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .48, depthWrite: false }));
    sp.position.set(bx, by, -4.45); sp.scale.set(1.15, 1.15, 1); scene.add(sp);
  }
  [[-4.5, -4.4], [1.9, -4.4], [5.1, -4.4]].forEach(hp => {
    const hg = new T.Group(); hg.position.set(hp[0], 4.18, hp[1]);
    hg.add(mesh(new T.CylinderGeometry(.012, .012, .9, 4), '#9C7856', 0, .45, 0));
    hg.add(mesh(new T.CylinderGeometry(.26, .18, .28, 12), '#C89462', 0, 0, 0));
    for (let l = 0; l < 9; l++) {
      const a = l / 9 * Math.PI * 2;
      const lf = mesh(new T.SphereGeometry(.14, 8, 6), l % 2 ? '#5FA058' : '#78B86A', Math.cos(a) * .22, .08 - (l % 3) * .16, Math.sin(a) * .22);
      lf.scale.set(1.1, 1.45, .6); hg.add(lf);
    }
    scene.add(hg);
  });

  // ── 1. 西側歐風紅磚拱門壁爐＆毛孩午睡大圓針織地毯 ──
  const firePos = { x: -4.85, z: -1.1 };
  const fpG = new T.Group(); fpG.position.set(firePos.x, 0, firePos.z); fpG.rotation.y = Math.PI / 2 - .34;
  const brickM = stdM('#FFFFFF', { map: makeBrickTex(), roughness: .88 });
  fpG.add(mesh(new T.BoxGeometry(2.75, 2.25, 1.18), brickM, 0, 1.12, 0));
  fpG.add(mesh(new T.BoxGeometry(1.55, 2.9, .92), brickM, 0, 3.65, -.1));
  fpG.add(mesh(new T.BoxGeometry(3.05, .14, 1.45), '#9E9388', 0, .07, .12)); // 壁爐石台
  fpG.add(mesh(new T.BoxGeometry(3.08, .2, 1.38), '#734B2E', 0, 2.28, .08)); // 溫潤胡桃木壁爐架
  fpG.add(mesh(new T.BoxGeometry(1.45, 1.18, .62), '#282321', 0, .72, .34));
  // 拱形爐口磚飾＋鍛鐵柴架
  const arch = mesh(new T.TorusGeometry(.72, .12, 8, 16, Math.PI), '#B88D74', 0, 1.24, .54); fpG.add(arch);
  [-.55, -.28, 0, .28, .55].forEach(gx => fpG.add(mesh(new T.CylinderGeometry(.016, .016, .32, 5), '#3A3636', gx, .32, .62)));
  // 壁爐木柴＋三層跳動暖橘火焰
  [-.26, 0, .26].forEach((lx, li) => {
    const lg = mesh(new T.CylinderGeometry(.085, .095, .88, 7), li === 1 ? '#5E3B24' : '#734B30', lx, .25, .44); lg.rotation.z = Math.PI / 2 - lx * .42; fpG.add(lg);
  });
  const fl1 = new T.Mesh(new T.ConeGeometry(.34, .78, 9), new T.MeshBasicMaterial({ color: '#FF7E2E', transparent: true, opacity: .92 }));
  fl1.position.set(0, .62, .44); fpG.add(fl1);
  const fl2 = new T.Mesh(new T.ConeGeometry(.2, .52, 8), new T.MeshBasicMaterial({ color: '#FFE668' }));
  fl2.position.set(.04, .52, .49); fpG.add(fl2);
  const flHalo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .62, depthWrite: false }));
  flHalo.position.set(0, .65, .62); flHalo.scale.set(1.6, 1.6, 1); fpG.add(flHalo);
  const fireLight = new T.PointLight('#FF983E', 2.6, 13); fireLight.position.set(0, .95, 1.1); fpG.add(fireLight);
  // 壁爐架上的居家故事小物：雙人小相框、雙層暖黃蠟燭、精裝書疊、小常春藤盆栽
  fpG.add(mesh(new T.BoxGeometry(.58, .44, .06), '#6E4A2E', -.68, 2.6, .22));
  fpG.add(mesh(new T.BoxGeometry(.46, .34, .07), '#FCEFD8', -.68, 2.6, .23));
  [-.08, .12].forEach((cx, ci) => {
    fpG.add(mesh(new T.CylinderGeometry(.065, .068, ci ? .28 : .2, 10), '#FFF7E6', cx, 2.48 + (ci ? .04 : 0), .24));
    const fm = new T.MeshStandardMaterial({ color: '#FFF0A0', emissive: '#FFAA36', emissiveIntensity: 1.2 });
    const fb = new T.Mesh(new T.SphereGeometry(.042, 6, 6), fm); fb.position.set(cx, 2.64 + (ci ? .06 : 0), .24); fpG.add(fb); nightGlows.push(fm);
  });
  fpG.add(mesh(new T.BoxGeometry(.44, .1, .32), '#D97B72', .66, 2.43, .22));
  fpG.add(mesh(new T.BoxGeometry(.38, .09, .28), '#7AA492', .64, 2.52, .22));
  fpG.add(mesh(new T.CylinderGeometry(.12, .095, .17, 10), '#D69A72', 1.15, 2.46, .22));
  fpG.add(mesh(new T.DodecahedronGeometry(.16, 0), '#68A85E', 1.15, 2.62, .22));
  // 壁爐旁一籃堆疊木柴
  const wbG = new T.Group(); wbG.position.set(1.62, .22, .45);
  wbG.add(mesh(new T.CylinderGeometry(.32, .26, .42, 12), '#9C7046', 0, 0, 0));
  for (let w = 0; w < 5; w++) {
    wbG.add(mesh(new T.CylinderGeometry(.065, .07, .52, 6), '#6F492E', Math.cos(w * 1.25) * .12, .12, Math.sin(w * 1.25) * .12));
  }
  fpG.add(wbG);
  scene.add(fpG);
  addHit(2.1, { kind: 'isl_act', k: 'fireplace' }, firePos.x + 1.2, 1.0, firePos.z);

  // 壁爐前柔軟大圓針織地毯（帶雙色滾邊與軟萌寵物小抱枕！）
  const rugPos = { x: -2.65, z: .15 };
  const rug = mesh(new T.CylinderGeometry(1.98, 1.98, .055, 32), '#F7EAD4', rugPos.x, .028, rugPos.z); rug.castShadow = false; scene.add(rug);
  const rugRing1 = mesh(new T.TorusGeometry(1.75, .035, 6, 32), '#C7D8B6', rugPos.x, .056, rugPos.z); rugRing1.rotation.x = Math.PI / 2; scene.add(rugRing1);
  const rugRing2 = mesh(new T.TorusGeometry(1.38, .025, 6, 28), '#EABBB4', rugPos.x, .056, rugPos.z); rugRing2.rotation.x = Math.PI / 2; scene.add(rugRing2);
  // 中央暖色北歐圖騰長地毯＋矮腳針織腳凳與翻開繪本（讓前景木地板充滿故事溫度！）
  const frontRug = new T.Mesh(new T.BoxGeometry(3.6, .035, 2.0), stdM('#FFFFFF', { map: makeRugTex(), roughness: .95 }));
  frontRug.position.set(.45, .018, 1.85); frontRug.receiveShadow = true; scene.add(frontRug);
  // 迷你圓圓針織腳凳＋小靠枕
  const ott = mesh(new T.CylinderGeometry(.42, .38, .3, 18), '#EBC7B8', 1.55, .18, 2.25); scene.add(ott);
  // 左前景大陶盆琴葉榕／龜背芋
  const potG = new T.Group(); potG.position.set(-4.8, 0, 2.5);
  potG.add(mesh(new T.CylinderGeometry(.38, .28, .54, 14), '#D4926B', 0, .27, 0));
  potG.add(mesh(new T.TorusGeometry(.36, .035, 6, 14), '#C4825C', 0, .52, 0)); potG.children[1].rotation.x = Math.PI / 2;
  potG.add(mesh(new T.CylinderGeometry(.045, .06, 1.25, 8), '#785236', 0, .92, 0));
  [[0, 1.62, 0, .46], [-.38, 1.32, .22, .36], [.4, 1.36, -.18, .38], [-.12, 1.15, -.32, .34]].forEach((b, bi) => {
    const lf = mesh(new T.DodecahedronGeometry(b[3], 1), bi % 2 ? '#599854' : '#6DAE64', b[0], b[1], b[2]);
    lf.scale.set(1.15, .78, 1.05); potG.add(lf);
  });
  scene.add(potG);

  // ── 2. 海景落地窗邊雙人咖啡座（蕾絲桌巾＋愛心拉花熱拿鐵＋雙層草莓蛋糕＋小鬱金香花瓶！）──
  const boothPos = { x: .25, z: -3.45 };
  const btG = new T.Group(); btG.position.set(boothPos.x, 0, boothPos.z);
  btG.add(mesh(new T.CylinderGeometry(.76, .74, .08, 24), '#B27E4E', 0, .74, 0));
  btG.add(mesh(new T.CylinderGeometry(.56, .56, .015, 20), '#FFF8EC', 0, .785, 0)); // 奶油圓桌巾
  btG.add(mesh(new T.CylinderGeometry(.085, .12, .72, 12), '#6B462C', 0, .36, 0));
  btG.add(mesh(new T.CylinderGeometry(.4, .44, .05, 18), '#6B462C', 0, .03, 0));
  // 兩杯有愛心拉花的熱拿鐵（冒著柔白熱氣！）
  const latteTex = makeLatteArtTex();
  const mugSteams = [];
  [-.32, .32].forEach((mx, mi) => {
    btG.add(mesh(new T.CylinderGeometry(.14, .12, .018, 14), '#FFFDF7', mx, .8, .12));
    btG.add(mesh(new T.CylinderGeometry(.09, .076, .15, 14), mi ? '#F7C2CC' : '#A4D4E4', mx, .88, .12));
    btG.add(mesh(new T.CylinderGeometry(.078, .078, .018, 14), stdM('#FFFFFF', { map: latteTex, roughness: .4 }), mx, .955, .12));
    const st0 = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#FFFFFF', transparent: true, opacity: .42, depthWrite: false }));
    st0.position.set(mx, 1.12, .12); st0.scale.set(.24, .24, 1); st0.userData = { ph: mi * .5, bx: mx }; btG.add(st0); mugSteams.push(st0);
  });
  // 雙層鮮奶油草莓戚風蛋糕盤
  btG.add(mesh(new T.CylinderGeometry(.2, .18, .022, 16), '#FFFDF8', 0, .805, -.16));
  btG.add(mesh(new T.CylinderGeometry(.13, .13, .13, 14), '#FFF5E0', 0, .88, -.16));
  btG.add(mesh(new T.CylinderGeometry(.135, .135, .03, 14), '#F9B8C6', 0, .88, -.16));
  [[-.04, 0], [.04, -.02], [0, .04]].forEach(s => btG.add(mesh(new T.SphereGeometry(.032, 8, 6), '#E84C54', s[0], .97, -.16 + s[1])));
  // 小玻璃花瓶＋黃色小鬱金香
  btG.add(mesh(new T.CylinderGeometry(.04, .065, .18, 10), '#CFE8F2', 0, .89, -.46));
  btG.add(mesh(new T.CylinderGeometry(.01, .01, .2, 5), '#5E9B56', 0, 1.02, -.46));
  btG.add(mesh(new T.SphereGeometry(.055, 8, 6), '#FFD45E', 0, 1.14, -.46));
  // 兩張精緻曲線靠背咖啡館木椅（椅背設在局部 -z，開口朝局部 +z 正對餐桌與彼此，背靠椅背不穿模！）
  [-1.12, 1.12].forEach((cx, ci) => {
    const ch = new T.Group(); ch.position.set(cx, 0, .18); ch.rotation.y = ci ? -1.34 : 1.34;
    ch.add(mesh(new T.BoxGeometry(.62, .075, .62), '#A47448', 0, .44, 0));
    ch.add(mesh(new T.BoxGeometry(.54, .065, .54), ci ? '#F5C0CB' : '#B5D4AC', 0, .5, 0));
    [-.22, 0, .22].forEach(bx => ch.add(mesh(new T.CylinderGeometry(.024, .024, .52, 6), '#8D613A', bx, .72, -.26)));
    ch.add(mesh(new T.BoxGeometry(.64, .12, .08), '#A47448', 0, .98, -.26));
    [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]].forEach(lg => ch.add(mesh(new T.CylinderGeometry(.03, .032, .44, 6), '#765032', lg[0], .22, lg[1])));
    btG.add(ch);
  });
  const cafeStar = new T.Mesh(new T.OctahedronGeometry(.15, 0), new T.MeshBasicMaterial({ color: '#FFE470' }));
  cafeStar.position.set(0, 1.76, 0); btG.add(cafeStar);
  scene.add(btG);
  addHit(1.9, { kind: 'isl_act', k: 'booth' }, boothPos.x, 1.0, boothPos.z);

  // ── 3. 復古胡桃木黑膠唱片角（旋轉黑膠＋唱片封套陳列＋復古蘑菇桌燈＋飄升音符！）──
  const vnPos = { x: 3.45, z: -3.15 };
  const vnG = new T.Group(); vnG.position.set(vnPos.x, 0, vnPos.z); vnG.rotation.y = -.42;
  vnG.add(mesh(new T.BoxGeometry(1.65, .94, .76), '#764E32', 0, .54, 0));
  [[-.66, -.28], [.66, -.28], [-.66, .28], [.66, .28]].forEach(lg => vnG.add(mesh(new T.CylinderGeometry(.036, .024, .16, 6), '#523420', lg[0], .08, lg[1])));
  // 復古百葉格紋音響門
  vnG.add(mesh(new T.BoxGeometry(.58, .66, .05), '#D8BA8E', -.42, .54, .38));
  vnG.add(mesh(new T.BoxGeometry(.58, .66, .05), '#D8BA8E', .42, .54, .38));
  // 轉盤＆黑膠唱片＆唱針臂
  const lpG = new T.Group(); lpG.position.set(-.22, 1.03, .02);
  lpG.add(mesh(new T.CylinderGeometry(.3, .3, .025, 24), '#222022', 0, 0, 0));
  lpG.add(mesh(new T.TorusGeometry(.21, .006, 4, 24), '#3E3B3E', 0, .014, 0)); lpG.children[1].rotation.x = Math.PI / 2;
  lpG.add(mesh(new T.CylinderGeometry(.105, .105, .03, 14), '#F28CA2', 0, .006, 0));
  lpG.add(mesh(new T.BoxGeometry(.032, .034, .18), '#FFF5DF', .13, .012, 0));
  vnG.add(lpG);
  const arm = mesh(new T.CylinderGeometry(.012, .012, .38, 6), '#E6C270', .22, 1.08, -.04); arm.rotation.z = Math.PI / 2; arm.rotation.y = .36; vnG.add(arm);
  // 可愛復古奶油蘑菇小桌燈＋彩繪黑膠唱片封套
  vnG.add(mesh(new T.CylinderGeometry(.09, .12, .22, 10), '#F5E8D0', .54, 1.12, -.12));
  const mLamp = new T.MeshStandardMaterial({ color: '#FFF0BE', emissive: '#FFB94E', emissiveIntensity: 1.0 });
  const mCap = new T.Mesh(new T.SphereGeometry(.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * .58), mLamp);
  mCap.position.set(.54, 1.25, -.12); vnG.add(mCap); nightGlows.push(mLamp);
  [['#F29CA8', .56, .2], ['#8ABCE0', .66, .22]].forEach((sl, si) => {
    const rec = mesh(new T.BoxGeometry(.04, .44, .42), sl[0], .92 + si * .07, .24, .08); rec.rotation.z = -.18; vnG.add(rec);
  });
  // 飄升立體金色＆粉色小音符
  const notes = [];
  for (let n = 0; n < 4; n++) {
    const ng = new T.Group();
    const col = n % 2 ? '#FFE072' : '#F8B0C2';
    ng.add(mesh(new T.SphereGeometry(.075, 8, 6), col, 0, 0, 0));
    ng.add(mesh(new T.CylinderGeometry(.014, .014, .22, 5), col, .06, .12, 0));
    ng.add(mesh(new T.BoxGeometry(.09, .04, .02), col, .1, .21, 0));
    ng.position.set(-.22 + (n - 1.5) * .24, 1.48 + n * .22, 0);
    ng.userData = { ph: n * .25, bx: -.22 + (n - 1.5) * .24 };
    vnG.add(ng); notes.push(ng);
  }
  scene.add(vnG);
  addHit(1.45, { kind: 'isl_act', k: 'vinyl' }, vnPos.x, 1.0, vnPos.z);

  // ── 4. 手沖咖啡＆法式甜點展示吧台（雙孔咖啡機＋手沖壺＋玻璃甜點櫃＋手繪菜單黑板！）──
  const barPos = { x: 4.15, z: 1.2 };
  const barG = new T.Group(); barG.position.set(barPos.x, 0, barPos.z); barG.rotation.y = -Math.PI / 2 + .22;
  barG.add(mesh(new T.BoxGeometry(3.4, 1.02, 1.02), '#885D3B', 0, .51, 0));
  // 吧台直條木格裝飾
  for (let fx = -1.5; fx <= 1.5; fx += .24) {
    barG.add(mesh(new T.BoxGeometry(.08, .92, .06), '#734C2E', fx, .5, .52));
  }
  barG.add(mesh(new T.BoxGeometry(3.58, .11, 1.18), '#F7ECE0', 0, 1.07, 0)); // 奶油大理石檯面
  // 復古義式雙孔咖啡機＋頂部疊放馬克杯
  barG.add(mesh(new T.BoxGeometry(.72, .56, .48), '#D6DCE0', -1.02, 1.4, -.1));
  barG.add(mesh(new T.BoxGeometry(.74, .12, .52), '#C74F48', -1.02, 1.66, -.1));
  barG.add(mesh(new T.BoxGeometry(.58, .12, .14), '#444142', -1.02, 1.5, .18));
  [-1.2, -.84].forEach(cx => barG.add(mesh(new T.CylinderGeometry(.065, .058, .11, 10), '#FFFDF7', cx, 1.77, -.08)));
  // 銅色手沖細口壺＋玻璃濾杯
  barG.add(mesh(new T.CylinderGeometry(.085, .11, .2, 10), '#C88956', -.28, 1.22, .14));
  // 透明玻璃法式甜點展示櫃（整顆草莓蛋糕＋檸檬塔＋黃金可頌＋馬卡龍！）
  const caseG = new T.Group(); caseG.position.set(.75, 1.12, .02);
  caseG.add(mesh(new T.BoxGeometry(1.38, .06, .74), '#E8D8C2', 0, .03, 0));
  // 草莓奶油大蛋糕
  caseG.add(mesh(new T.CylinderGeometry(.24, .24, .18, 16), '#FFF5E2', -.38, .15, 0));
  caseG.add(mesh(new T.CylinderGeometry(.25, .25, .035, 16), '#F8B2C2', -.38, .15, 0));
  [[-.44, 0], [-.32, -.04], [-.38, .06]].forEach(s => caseG.add(mesh(new T.SphereGeometry(.04, 8, 6), '#E64B54', s[0], .27, s[1])));
  // 黃檸檬塔＋小可頌＋馬卡龍
  caseG.add(mesh(new T.CylinderGeometry(.16, .14, .09, 14), '#FFE274', .12, .11, -.12));
  caseG.add(mesh(new T.TorusGeometry(.1, .05, 8, 12, Math.PI * 1.3), '#D89652', .14, .12, .16));
  [['#F6A4B8', .42, -.1], ['#9AD6C2', .46, .08], ['#FFE084', .34, .12]].forEach(mc => {
    caseG.add(mesh(new T.CylinderGeometry(.07, .07, .06, 12), mc[0], mc[1], .09, mc[2]));
  });
  const glassBox = new T.Mesh(new T.BoxGeometry(1.36, .58, .7), new T.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: .24, roughness: .08, depthWrite: false }));
  glassBox.position.set(0, .34, 0); caseG.add(glassBox);
  barG.add(caseG);
  // 吧台旁可愛立牌菜單「Rainy Sea Cafe」
  const menuBoard = new T.Mesh(new T.BoxGeometry(1.1, .66, .06), stdM('#FFFFFF', { map: makeMenuBoardTex(), roughness: .85 }));
  menuBoard.position.set(1.15, 1.98, -.42); barG.add(menuBoard);
  scene.add(barG);
  addHit(1.85, { kind: 'isl_act', k: 'cake' }, barPos.x, 1.15, barPos.z);

  // 右前角落：陶瓷雨傘桶插著兩把可愛透明/粉色彩傘！
  const umbG = new T.Group(); umbG.position.set(3.25, 0, 3.35);
  umbG.add(mesh(new T.CylinderGeometry(.24, .2, .56, 12), '#DCE6EC', 0, .28, 0));
  [['#F4A0B4', -.06, .14], ['#8BC8DC', .07, -.12]].forEach(u => {
    const st1 = mesh(new T.CylinderGeometry(.032, .055, .82, 8), u[0], u[1], .54, 0);
    st1.rotation.z = u[2]; umbG.add(st1);
  });
  scene.add(umbG);

  // ── 狀態與互動 ──
  const st = { now: 0, phase: 'day', act: 'booth', actT: 0, savedPeople: null, savedPets: null, vinylBoost: 0, checkedIn: false };

  function sitPose(p, sitY) {
    p.b.rotation.set(0, 0, 0); p.b.position.y = sitY || -.16;
    p.legs[0].rotation.set(-1.32, 0, 0); p.legs[1].rotation.set(-1.32, 0, 0);
    p.arms[0].rotation.set(-.52, 0, -.12); p.arms[1].rotation.set(-.52, 0, .12);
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
    st.act = 'booth'; st.actT = 0;

    people.forEach(p => {
      scene.add(p.g); p.can.visible = false; p.umb.visible = false;
    });
    const petSpots = [[-3.1, -.45, .65], [-1.95, .32, -.4], [-3.2, .92, .95]];
    pets.forEach((p, idx) => {
      scene.add(p.spr);
      const sp = petSpots[idx] || [rugPos.x, rugPos.z, 0];
      p.spr.position.set(sp[0], .06, sp[1]);
      p.spr.rotation.set(0, sp[2], 0);
    });
    applyEnv(phase, wx);
  }

  function leave(homeScene, people, pets) {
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
    const skyCols = isNight ? ['#0E182B', '#1C2E4A', '#2B405E']
      : isEve ? ['#4F5678', '#8D7C92', '#C4A0A0']
      : ['#547188', '#7B99AE', '#B6C9D4'];
    skyMat.map = makeSkyTex(skyCols[0], skyCols[1], skyCols[2]);
    skyMat.needsUpdate = true;
    const bgHex = isNight ? '#19283D' : isEve ? '#8D8096' : '#7A96AA';
    scene.background.set(bgHex); scene.fog.color.set(bgHex);
    seaMat.color.set(isNight ? '#142336' : isEve ? '#50647C' : '#4E7A92');
    sun.intensity = isNight ? .35 : .95;
    warmLight.intensity = isNight ? 2.75 : 2.15;
    const gl = isNight ? 1.55 : 1.1;
    nightGlows.forEach(m => { m.emissiveIntensity = gl; });
  }

  function triggerAct(k, people, pets) {
    if (k === 'booth') {
      st.act = 'booth'; st.actT = 0;
      host.hearts(boothPos.x, 1.85, boothPos.z, 3);
      host.burst(boothPos.x, 1.35, boothPos.z, 10, '#FFE084');
      return { act: 'checkin', world: 'cafe', msg: '☕ 學和綾坐在海景窗邊喝著愛心拉花熱拿鐵聽雨聲，超療癒！', sfx: 'chime' };
    }
    if (k === 'vinyl') {
      st.vinylBoost = 6.0;
      host.burst(vnPos.x, 1.55, vnPos.z, 10, '#F8B0C2');
      return { msg: '🎵 黑膠唱片機換了一張爵士輕音樂，空氣裡飄著溫暖旋律～', sfx: 'piano' };
    }
    if (k === 'fireplace') {
      st.act = 'fire'; st.actT = 0;
      pets.forEach(p => { p.hop = .45; p.happyT = 2.2; });
      host.hearts(rugPos.x, 1.4, rugPos.z, 4);
      return { msg: '🔥 學和綾坐到紅磚壁爐邊陪毛孩一起烤火打盹，暖呼呼的！', sfx: 'chime' };
    }
    if (k === 'cake') {
      host.hearts(barPos.x, 1.8, barPos.z, 3);
      return { msg: '🍰 在法式甜點櫃點了草莓奶油戚風蛋糕、檸檬塔配手沖咖啡！', sfx: 'pop' };
    }
    return null;
  }

  function tick(dt, people, pets, phase) {
    st.now += dt;
    if (phase !== st.phase) applyEnv(phase);
    const now = st.now;

    // 窗外斜落細雨＋遠方小燈塔呼吸微光
    const rp = rainGeo.attributes.position;
    for (let i = 0; i < rp.count; i += 2) {
      let x = rp.getX(i), y = rp.getY(i) - dt * 11.5, z = rp.getZ(i);
      if (y < -2) y = 12;
      rp.setXYZ(i, x, y, z);
      rp.setXYZ(i + 1, x - .1, y - .58, z);
    }
    rp.needsUpdate = true;
    farBeacon.material.opacity = .45 + Math.sin(now * 2.2) * .42;

    // 壁爐跳動火焰＋火光閃爍
    fl1.scale.set(1 + Math.sin(now * 14) * .12, 1 + Math.sin(now * 11 + 1) * .18, 1 + Math.cos(now * 13) * .12);
    fl2.scale.set(1 + Math.cos(now * 16) * .15, 1 + Math.sin(now * 15) * .22, 1);
    fireLight.intensity = 2.4 + Math.sin(now * 9.5) * .35;

    // 黑膠旋轉＋音符緩緩飄升
    if (st.vinylBoost > 0) st.vinylBoost = Math.max(0, st.vinylBoost - dt);
    lpG.rotation.y -= dt * (st.vinylBoost > 0 ? 4.4 : 2.1);
    notes.forEach(n => {
      const f = (now * (st.vinylBoost > 0 ? .62 : .35) + n.userData.ph) % 1;
      n.position.set(n.userData.bx + Math.sin(now * 2.6 + n.userData.ph * 8) * .14, 1.32 + f * 1.15, 0);
      n.rotation.y += dt * 1.8;
      n.scale.setScalar(.85 + Math.sin(f * Math.PI) * .35);
    });

    // 拿鐵熱氣上升
    mugSteams.forEach(s => {
      const f = (now * .44 + s.userData.ph) % 1;
      s.position.set(s.userData.bx + Math.sin(now * 2 + s.userData.ph * 5) * .04, 1.02 + f * .48, .12);
      const sc = .2 + f * .22; s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(f * Math.PI) * .45;
    });
    if (cafeStar.visible) { cafeStar.position.y = 1.76 + Math.sin(now * 3.2) * .1; cafeStar.rotation.y += dt * 2.2; }

    // 學與綾坐在海景咖啡座或壁爐旁地毯
    if (st.act === 'fire') {
      st.actT += dt;
      people.forEach((p, idx) => {
        p.g.position.set(rugPos.x + (idx === 0 ? .85 : 1.05), .05, rugPos.z + (idx === 0 ? -.65 : .55));
        p.g.rotation.y = -Math.PI / 2 - .2;
        p.umb.visible = false;
        sitPose(p, -.22);
      });
      if (st.actT > 14) st.act = 'booth';
    } else {
      people.forEach((p, idx) => {
        const loc = new T.Vector3(idx === 0 ? -1.12 : 1.12, .16, .18);
        btG.localToWorld(loc);
        p.g.position.copy(loc);
        p.g.rotation.y = idx === 0 ? 1.34 : -1.34;
        p.umb.visible = false;
        sitPose(p, -.16);
        const sip = Math.sin(now * 1.4 + idx * 1.9);
        p.hd.rotation.set(.06 + Math.sin(now * 1.1 + idx) * .04, idx === 0 ? -.06 : .06, st.vinylBoost > 0 ? Math.sin(now * 3.5 + idx) * .08 : sip * .03);
        if (sip > .72) {
          const lift = (sip - .72) / .28;
          p.arms[idx === 0 ? 1 : 0].rotation.x = -.52 - lift * .42;
        }
        if (p.actor) p.actor.pose();
      });
    }

    // 壁爐地毯上的三隻毛孩暖呼呼午睡
    pets.forEach((p, idx) => {
      if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
      if (p.happyT > 0) p.happyT = Math.max(0, p.happyT - dt);
      const hy = p.hop > 0 ? Math.sin((1 - p.hop / .5) * Math.PI) * .42 : Math.sin(now * 1.6 + idx) * .01;
      p.spr.position.y = .06 + hy;
      const m = p.m;
      if (m) {
        const happy = p.happyT > 0 || p.hop > 0;
        if (m.eyeHappy && m.eyeNorm) { m.eyeHappy.visible = true; m.eyeNorm.visible = false; }
        if (m.tail) m.tail.rotation.z = Math.sin(now * (happy ? 8 : 1.8) + idx) * (happy ? .25 : .06);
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
    st.checkedIn = !!s.cafeDone;
    cafeStar.visible = !st.checkedIn;
  }
  function spotView(id) {
    if (id === 'booth') return { x: boothPos.x, z: boothPos.z, r: 8.6, a: .2, e: .28 };
    if (id === 'fireplace') return { x: rugPos.x - .7, z: rugPos.z - .3, r: 8.8, a: .9, e: .30 };
    if (id === 'vinyl') return { x: vnPos.x, z: vnPos.z, r: 7.2, a: -.45, e: .28 };
    if (id === 'cake') return { x: barPos.x, z: barPos.z, r: 8.0, a: -1.05, e: .30 };
    return { x: -.1, z: -.8, r: 17.2, a: .08, e: .31 };
  }

  return {
    scene, enter, leave, tick, targetAt, triggerAct, wavePerson, spotView, setActivityState,
    defaultView: () => ({ x: -.1, z: -.8, r: 17.2, a: .08, e: .31 }),
    spots: [
      { id: '', e: '☕', name: '花房全景' },
      { id: 'booth', e: '🌊', name: '海景咖啡座' },
      { id: 'fireplace', e: '🔥', name: '紅磚壁爐' },
      { id: 'vinyl', e: '🎵', name: '黑膠唱片' },
      { id: 'cake', e: '🍰', name: '法式甜點櫃' }
    ]
  };
}
