// 雨聲海景咖啡廳 3D 精緻場景（溫潤木質玻璃花房、窗外繡球花露台與雨海燈塔、歐風壁爐與壁鐘、書牆黑膠角、義式咖啡與法式甜點櫃、雙人真實端杯碰杯＆喝熱拿鐵動作！）
export function createCafe(T, host) {
  const scene = new T.Scene();
  scene.background = new T.Color('#5A788E');
  scene.fog = new T.FogExp2('#638096', .0085);

  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const matCache = {};
  const stdM = (c, opts) => {
    const k = c + JSON.stringify(opts || {});
    if (!matCache[k]) matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .74, metalness: .05 }, opts || {}));
    return matCache[k];
  };
  const mesh = (geo, c, x, y, z, opts) => {
    const m = new T.Mesh(geo, typeof c === 'string' ? stdM(c, opts) : c);
    if (x != null) m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  // ── 高質感手繪程序化貼圖：人字拼暖橡木地板、歐風暖石壁爐、窗面雨滴、植物花紋地毯、黑板菜單、畫框、愛心拉花 ──
  function makeSkyTex(top, mid, low) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(.48, mid); gr.addColorStop(.78, low); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    return new T.CanvasTexture(c);
  }

  function makeHerringboneTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#9C683E'; g.fillRect(0, 0, 512, 512);
    const cols = ['#B47B4C', '#A66F42', '#BE8556', '#9D673C', '#B98051'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 4; x++) {
        const px = (x * 128 + (y % 2) * 64) % 512;
        g.fillStyle = cols[(y * 5 + x * 3) % cols.length];
        g.fillRect(px + 1, y * 32 + 1, 126, 30);
        // 細膩木紋年輪與微光
        g.strokeStyle = 'rgba(72,38,16,.18)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(px + 4, y * 32 + 11); g.bezierCurveTo(px + 40, y * 32 + 6, px + 88, y * 32 + 18, px + 122, y * 32 + 12); g.stroke();
        g.strokeStyle = 'rgba(255,222,175,.1)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px + 8, y * 32 + 22); g.lineTo(px + 118, y * 32 + 22); g.stroke();
      }
      g.fillStyle = 'rgba(56,30,12,.34)'; g.fillRect(0, y * 32, 512, 2);
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(3.4, 2.6);
    return tx;
  }

  function makeStoneFireplaceTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#DFD5C5'; g.fillRect(0, 0, 256, 256);
    const cols = ['#C99E82', '#BE9175', '#D4AE94', '#B7886C', '#CFA68B'];
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let b = -1; b < 5; b++) {
        g.fillStyle = cols[(r * 3 + b + 6) % cols.length];
        g.beginPath();
        g.roundRect(b * 64 + off + 3, r * 32 + 3, 58, 26, 4);
        g.fill();
      }
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(1.8, 2.0);
    return tx;
  }

  function makeBotanicalRugTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#F2E2CA'; g.fillRect(0, 0, 512, 320);
    // 雙層暖紅陶＋鼠尾草綠織邊
    g.strokeStyle = '#C27E66'; g.lineWidth = 14; g.strokeRect(18, 18, 476, 284);
    g.strokeStyle = '#7E9E82'; g.lineWidth = 5; g.strokeRect(36, 36, 440, 248);
    g.strokeStyle = '#D4A576'; g.lineWidth = 3; g.strokeRect(48, 48, 416, 224);
    // 幾何花菱格與小花紋
    for (let x = 96; x <= 416; x += 80) {
      g.fillStyle = 'rgba(194,126,102,.22)';
      g.beginPath(); g.moveTo(x, 108); g.lineTo(x + 34, 160); g.lineTo(x, 212); g.lineTo(x - 34, 160); g.closePath(); g.fill();
      g.strokeStyle = '#8FA888'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#E6B97A';
      g.beginPath(); g.arc(x, 160, 9, 0, Math.PI * 2); g.fill();
    }
    return new T.CanvasTexture(c);
  }

  function makeRoundRugTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#F7EAD6'; g.fillRect(0, 0, 256, 256);
    [[118, '#DFC4A0', 8], [102, '#9EB89A', 6], [84, '#E8B2A4', 5], [60, '#E8D2B4', 4]].forEach(([r, col, lw]) => {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke();
    });
    return new T.CanvasTexture(c);
  }

  function makeRainGlassTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(198,226,242,.24)');
    gr.addColorStop(.55, 'rgba(178,210,228,.10)');
    gr.addColorStop(1, 'rgba(220,238,248,.28)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 85; i++) {
      const x = rnd(i * 3) * 512, y = rnd(i * 3 + 1) * 225, len = 12 + rnd(i * 3 + 2) * 34;
      g.strokeStyle = 'rgba(255,255,255,.36)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3.5, y + len); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.arc(x - 3.5, y + len, 2.2, 0, Math.PI * 2); g.fill();
    }
    return new T.CanvasTexture(c);
  }

  function makeGlowTex(c0, c1) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60);
    gr.addColorStop(0, c0); gr.addColorStop(.48, c1); gr.addColorStop(1, 'rgba(255,200,115,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function makePaintingTex() {
    const c = document.createElement('canvas'); c.width = 160; c.height = 120;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 120);
    gr.addColorStop(0, '#96B8D6'); gr.addColorStop(.55, '#F5C49E'); gr.addColorStop(1, '#5D8AA4');
    g.fillStyle = gr; g.fillRect(0, 0, 160, 120);
    g.fillStyle = '#FFF0B8'; g.beginPath(); g.arc(114, 44, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6A83A4'; g.beginPath(); g.moveTo(16, 86); g.lineTo(66, 36); g.lineTo(116, 86); g.closePath(); g.fill();
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(52, 50); g.lineTo(66, 36); g.lineTo(80, 50); g.lineTo(66, 56); g.closePath(); g.fill();
    return new T.CanvasTexture(c);
  }

  function makeClockTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#FFF8E8'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6B482E'; g.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      g.beginPath(); g.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      g.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53); g.stroke();
    }
    g.strokeStyle = '#3E322C'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 34); g.stroke();
    g.beginPath(); g.moveTo(64, 64); g.lineTo(88, 72); g.stroke();
    return new T.CanvasTexture(c);
  }

  function makeMenuBoardTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#2A3632'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#DFC49A'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 144);
    g.fillStyle = '#FFF6E0'; g.font = 'bold 26px serif'; g.textAlign = 'center';
    g.fillText('Rainy Sea Cafe', 128, 46);
    g.strokeStyle = '#C99B62'; g.lineWidth = 2; g.beginPath(); g.moveTo(44, 58); g.lineTo(212, 58); g.stroke();
    g.fillStyle = '#FBC6D0'; g.font = '18px sans-serif';
    g.fillText('• Strawberry Shortcake', 128, 92);
    g.fillStyle = '#FFE4A0';
    g.fillText('• Heart Latte  •  Lemon Tart', 128, 126);
    return new T.CanvasTexture(c);
  }

  function makeLatteArtTex() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#B87B4A'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#FFF8EE';
    g.beginPath();
    g.arc(24, 26, 10, 0, Math.PI * 2); g.arc(40, 26, 10, 0, Math.PI * 2);
    g.moveTo(15, 29); g.lineTo(32, 48); g.lineTo(49, 29); g.fill();
    return new T.CanvasTexture(c);
  }

  function makeOceanTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#3F6B82'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      g.strokeStyle = 'rgba(205,232,246,.22)'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(rnd(i * 3) * 256, rnd(i * 3 + 1) * 256, 14 + rnd(i) * 18, 2.2, 0, 0, Math.PI * 2); g.stroke();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(9, 6);
    return tx;
  }

  // ── 迷霧雨海天空穹頂＆「外冷內暖」電影感雙色打光 ──
  const skyMat = new T.MeshBasicMaterial({ map: makeSkyTex('#3F5C73', '#66879E', '#9EB8C8'), side: T.BackSide, fog: false, depthWrite: false });
  scene.add(new T.Mesh(new T.SphereGeometry(140, 28, 18), skyMat));

  const hemi = new T.HemisphereLight('#FFE6BE', '#5D4434', .95);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#CBE0F0', .75);
  sun.position.set(8, 16, -18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -.0005;
  scene.add(sun);
  // 室內中央蜂蜜暖黃吊燈光＋右側甜點吧台暖光（讓原木、拿鐵與甜點閃耀溫暖光澤！）
  const warmLight = new T.PointLight('#FFB962', 2.8, 22);
  warmLight.position.set(.2, 4.1, -.6);
  scene.add(warmLight);
  const barLight = new T.PointLight('#FFCC80', 1.4, 12);
  barLight.position.set(3.8, 3.2, .8);
  scene.add(barLight);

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
  const glowTex = makeGlowTex('rgba(255,232,162,.9)', 'rgba(255,172,72,.32)');
  const steamTex = makeGlowTex('rgba(255,255,255,.62)', 'rgba(245,250,255,.18)');

  // ── 窗外療癒雨海、岩岸岬角、燈塔旋轉光束、繡球花露台與斜落細雨 ──
  const oceanTex = makeOceanTex();
  const seaMat = stdM('#FFFFFF', { map: oceanTex, roughness: .24, metalness: .16 });
  const sea = new T.Mesh(new T.PlaneGeometry(240, 150), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -2.4, -75);
  scene.add(sea);

  // 遠方雨霧海岬＋白色小燈塔＋微光燈塔光暈
  const farIsl = mesh(new T.SphereGeometry(14, 22, 12, 0, Math.PI * 2, 0, Math.PI * .5), '#4E7084', -16, -2.2, -46);
  farIsl.scale.set(2.3, .48, .9); farIsl.castShadow = false; scene.add(farIsl);
  const farLh = mesh(new T.CylinderGeometry(.32, .48, 3.6, 10), '#FFF7E8', -10.5, 3.4, -44); farLh.castShadow = false; scene.add(farLh);
  scene.add(mesh(new T.ConeGeometry(.46, .65, 10), '#D95A50', -10.5, 5.45, -44));
  const farBeacon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .92, fog: false }));
  farBeacon.position.set(-10.5, 5.1, -44); farBeacon.scale.set(4.2, 4.2, 1); scene.add(farBeacon);
  const farIsl2 = mesh(new T.SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5), '#446578', 22, -2.2, -58);
  farIsl2.scale.set(2.2, .44, .9); farIsl2.castShadow = false; scene.add(farIsl2);

  // 咖啡廳底座懸崖礁岩（從任何角度看都不會像飄在空中的薄板！）
  const cliff = mesh(new T.CylinderGeometry(11.2, 13.8, 3.2, 16), '#5C6568', 0, -1.9, -1.2);
  cliff.scale.set(1.15, 1, .92); cliff.castShadow = false; scene.add(cliff);

  // 窗外斜落細雨線條（只在玻璃窗外 z < -5.5！）
  const rainPos = [];
  for (let i = 0; i < 240; i++) {
    const rx = (rnd(i + 1) - .5) * 32, ry = rnd(i + 200) * 12, rz = -5.8 - rnd(i + 400) * 18;
    rainPos.push(rx, ry, rz, rx - .11, ry - .62, rz);
  }
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(rainPos, 3));
  const rainLines = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: '#E2F4FF', transparent: true, opacity: .62 }));
  scene.add(rainLines);

  // ── 暖木歐風海景玻璃花房主體（完整左右壁板、暖橡木地板、法式拱形格窗、窗外繡球花木露台！）──
  const floor = new T.Mesh(new T.BoxGeometry(12.2, .38, 10.6), stdM('#FFFFFF', { map: makeHerringboneTex(), roughness: .62, metalness: .06 }));
  floor.position.set(0, -.19, -.4); floor.receiveShadow = true;
  scene.add(floor);
  // 前緣暖木收邊踢腳線（畫面底端收得乾乾淨淨！）
  scene.add(mesh(new T.BoxGeometry(12.6, .46, .32), '#5A3A22', 0, -.16, 4.95));

  // 左右兩側溫馨奶油灰泥＋深胡桃木腰板半高圍牆（讓空間有包覆感，壁爐與書櫃不再懸空！）
  [-6.05, 6.05].forEach((wx, wi) => {
    // 下半胡桃木護牆板＋上半暖奶油抹灰牆
    scene.add(mesh(new T.BoxGeometry(.28, 1.35, 10.6), '#7C5436', wx, .68, -.4));
    scene.add(mesh(new T.BoxGeometry(.34, .12, 10.7), '#624026', wx, 1.38, -.4));
    scene.add(mesh(new T.BoxGeometry(.24, 3.65, 10.6), '#F2E5CF', wx, 3.22, -.4));
    scene.add(mesh(new T.BoxGeometry(.34, .22, 10.8), '#5B3A22', wx, 5.08, -.4));
    // 牆面木柱分格
    [-4.8, -1.6, 1.8, 4.7].forEach(wz => scene.add(mesh(new T.BoxGeometry(.32, 5.1, .22), '#68442A', wx, 2.55, wz)));
  });

  // 戶外觀海木露台＋雨中盛開的藍紫繡球花盆栽！（正對窗外超浪漫！）
  scene.add(mesh(new T.BoxGeometry(14.2, .32, 2.5), '#7C583B', 0, -.22, -6.9));
  for (let rx = -6.6; rx <= 6.6; rx += 1.65) {
    scene.add(mesh(new T.CylinderGeometry(.048, .055, .92, 8), '#5C3E28', rx, .36, -8.05));
  }
  scene.add(mesh(new T.BoxGeometry(13.6, .1, .1), '#6C4A30', 0, .82, -8.05));
  // 露台木花槽＋滿滿藍紫色＆粉藍色雨季繡球花！
  [-3.8, -1.4, 1.6, 4.1].forEach((hx, hi) => {
    const hg = new T.Group(); hg.position.set(hx, 0, -6.95);
    hg.add(mesh(new T.BoxGeometry(1.55, .42, .56), '#6F4B30', 0, .21, 0));
    for (let l = 0; l < 6; l++) {
      hg.add(mesh(new T.SphereGeometry(.24, 8, 6), '#4B7D52', (l - 2.5) * .25, .46, (l % 2 ? .08 : -.08)));
    }
    const hCols = ['#84B0E2', '#A99CE2', '#95C4EA', '#C4A6E8'];
    for (let b = 0; b < 4; b++) {
      hg.add(mesh(new T.DodecahedronGeometry(.18 + (b % 2) * .04, 1), hCols[(hi + b) % 4], (b - 1.5) * .34, .68 + (b % 2) * .08, (b % 2 ? -.05 : .06)));
    }
    scene.add(hg);
  });

  // 北側全景法式格窗＋雨滴玻璃＋暖木窗台小物（z = -5.5）
  const glassMat = new T.MeshStandardMaterial({ map: makeRainGlassTex(), color: '#D4ECF8', transparent: true, opacity: .66, roughness: .08, metalness: .16, depthWrite: false });
  const winPane = new T.Mesh(new T.PlaneGeometry(11.9, 4.25), glassMat);
  winPane.position.set(0, 2.9, -5.5); scene.add(winPane);
  // 主木柱＋細格法式窗欞＋上緣拱形裝飾木楣
  [-5.95, -2.95, 0, 2.95, 5.95].forEach(wx => scene.add(mesh(new T.BoxGeometry(.22, 5.2, .24), '#5E3D24', wx, 2.6, -5.5)));
  [-4.45, -1.48, 1.48, 4.45].forEach(wx => scene.add(mesh(new T.BoxGeometry(.065, 4.15, .1), '#7C5538', wx, 2.92, -5.48)));
  [2.65, 4.18].forEach(wy => scene.add(mesh(new T.BoxGeometry(11.9, .065, .1), '#7C5538', 0, wy, -5.48)));
  scene.add(mesh(new T.BoxGeometry(12.4, .28, .32), '#5B3A22', 0, 5.08, -5.5));
  scene.add(mesh(new T.BoxGeometry(12.2, .82, .28), '#7C5436', 0, .41, -5.5));
  scene.add(mesh(new T.BoxGeometry(12.2, .11, .46), '#BD8D5E', 0, .84, -5.38)); // 寬大暖木窗台
  // 窗台療癒小物：陶盆小多肉、暖光玻璃燭杯與迷你復古咖啡壺
  [-2.2, -.75, 1.15, 2.25].forEach((px, pi) => {
    if (pi % 2 === 0) {
      scene.add(mesh(new T.CylinderGeometry(.11, .085, .16, 12), '#D48F68', px, .98, -5.34));
      for (let lf = 0; lf < 5; lf++) {
        const la = lf * Math.PI * 2 / 5;
        const pLeaf = mesh(new T.SphereGeometry(.075, 7, 5), '#68A45E', px + Math.cos(la) * .05, 1.09, -5.34 + Math.sin(la) * .05);
        pLeaf.scale.set(1.2, .6, .8); scene.add(pLeaf);
      }
    } else {
      scene.add(mesh(new T.CylinderGeometry(.085, .075, .15, 12), '#F5DFC2', px, .97, -5.34));
      const cm = new T.MeshStandardMaterial({ color: '#FFF4C0', emissive: '#FFAE38', emissiveIntensity: 1.2 });
      const fl = new T.Mesh(new T.SphereGeometry(.045, 8, 6), cm); fl.position.set(px, 1.09, -5.34); scene.add(fl);
      nightGlows.push(cm);
    }
  });

  // 天花板斜木桁架＋暖黃愛迪生垂墜玻璃吊燈（帶柔光暈！）＋垂墜藤編常春藤吊盆
  for (let b = 0; b < 5; b++) {
    const bx = -4.2 + b * 2.1, by = 4.35 - Math.sin(b / 4 * Math.PI) * .25;
    scene.add(mesh(new T.CylinderGeometry(.012, .012, 5.15 - by, 5), '#4A3628', bx, (5.15 + by) / 2, -4.3));
    // 復古黃銅荷葉邊燈罩
    scene.add(mesh(new T.ConeGeometry(.24, .14, 16), '#C99852', bx, by + .1, -4.3));
    const bm = new T.MeshStandardMaterial({ color: '#FFF6CA', emissive: '#FFB644', emissiveIntensity: 1.25 });
    const bulb = new T.Mesh(new T.SphereGeometry(.095, 10, 8), bm); bulb.position.set(bx, by, -4.3); scene.add(bulb);
    nightGlows.push(bm);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .55, depthWrite: false }));
    sp.position.set(bx, by, -4.3); sp.scale.set(1.35, 1.35, 1); scene.add(sp);
  }
  // 細緻垂墜常春藤吊籃（長短錯落的藤蔓葉串，不再是圓球！）
  [[-3.2, -4.35], [2.2, -4.35]].forEach(hp => {
    const hg = new T.Group(); hg.position.set(hp[0], 4.2, hp[1]);
    hg.add(mesh(new T.CylinderGeometry(.01, .01, .95, 4), '#9C7856', 0, .48, 0));
    hg.add(mesh(new T.CylinderGeometry(.25, .17, .24, 14), '#C6905C', 0, 0, 0));
    for (let v = 0; v < 7; v++) {
      const va = v / 7 * Math.PI * 2, len = 3 + (v % 3);
      for (let k = 0; k < len; k++) {
        const lf = mesh(new T.SphereGeometry(.085 - k * .01, 7, 5), (v + k) % 2 ? '#5A9B54' : '#73B466', Math.cos(va) * (.18 + k * .03), .08 - k * .14, Math.sin(va) * (.18 + k * .03));
        lf.scale.set(1.25, .45, .85); lf.rotation.z = va; hg.add(lf);
      }
    }
    scene.add(hg);
  });

  // ── 1. 左牆歐風暖石拱門壁爐（貼齊左牆！內嵌發光炭火床＋壁鐘＋風景畫框＋木柴架＋毛孩暖爐地毯！）──
  const firePos = { x: -5.32, z: -1.1 };
  const fpG = new T.Group(); fpG.position.set(firePos.x, 0, firePos.z); fpG.rotation.y = Math.PI / 2;
  const stoneM = stdM('#FFFFFF', { map: makeStoneFireplaceTex(), roughness: .88 });
  fpG.add(mesh(new T.BoxGeometry(2.65, 2.22, 1.15), stoneM, 0, 1.11, 0));
  fpG.add(mesh(new T.BoxGeometry(1.75, 2.95, .82), '#F0E2CA', 0, 3.68, -.16)); // 奶油抹灰煙囪融入左牆
  fpG.add(mesh(new T.BoxGeometry(2.95, .14, 1.48), '#8C8178', 0, .07, .14)); // 厚實爐前石台
  fpG.add(mesh(new T.BoxGeometry(2.96, .2, 1.38), '#6A4428', 0, 2.26, .08)); // 溫潤胡桃木壁爐架
  // 爐膛暖深色背景＋拱形磚框＋發光橘紅木炭床
  fpG.add(mesh(new T.BoxGeometry(1.42, 1.16, .58), '#2E1E1A', 0, .72, .34));
  fpG.add(mesh(new T.TorusGeometry(.72, .12, 8, 18, Math.PI), '#C2967A', 0, 1.24, .54));
  const emberM = new T.MeshStandardMaterial({ color: '#FF6B24', emissive: '#FF4E14', emissiveIntensity: 1.5 });
  const emberBed = new T.Mesh(new T.BoxGeometry(1.15, .14, .42), emberM); emberBed.position.set(0, .2, .45); fpG.add(emberBed);
  [-.55, -.28, 0, .28, .55].forEach(gx => fpG.add(mesh(new T.CylinderGeometry(.016, .016, .34, 5), '#3A3432', gx, .32, .62)));
  // 堆疊木柴＋三層鮮活跳動火焰＋暖橘大光暈
  [-.26, 0, .26].forEach((lx, li) => {
    const lg = mesh(new T.CylinderGeometry(.085, .095, .88, 7), li === 1 ? '#593722' : '#734A2E', lx, .3, .45); lg.rotation.z = Math.PI / 2 - lx * .42; fpG.add(lg);
  });
  const fl1 = new T.Mesh(new T.ConeGeometry(.34, .82, 10), new T.MeshBasicMaterial({ color: '#FF7B28', transparent: true, opacity: .94 }));
  fl1.position.set(0, .68, .45); fpG.add(fl1);
  const fl2 = new T.Mesh(new T.ConeGeometry(.22, .56, 8), new T.MeshBasicMaterial({ color: '#FFE868' }));
  fl2.position.set(.04, .56, .5); fpG.add(fl2);
  const flHalo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: .78, depthWrite: false }));
  flHalo.position.set(0, .72, .64); flHalo.scale.set(1.9, 1.9, 1); fpG.add(flHalo);
  const fireLight = new T.PointLight('#FF9638', 3.0, 14); fireLight.position.set(0, 1.0, 1.25); fpG.add(fireLight);
  // 壁爐上方圓形復古黃銅壁鐘
  fpG.add(mesh(new T.CylinderGeometry(.42, .42, .08, 22), '#C59652', 0, 3.42, .26));
  fpG.children[fpG.children.length - 1].rotation.x = Math.PI / 2;
  const clockFace = new T.Mesh(new T.CircleGeometry(.36, 22), new T.MeshBasicMaterial({ map: makeClockTex() }));
  clockFace.position.set(0, 3.42, .31); fpG.add(clockFace);
  // 壁爐架上的居家故事小物：海景水彩畫框、三支高矮暖燭、精裝書疊、垂墜綠植
  fpG.add(mesh(new T.BoxGeometry(.76, .56, .06), '#6A4428', -.76, 2.66, .22));
  const pic = new T.Mesh(new T.PlaneGeometry(.64, .44), new T.MeshBasicMaterial({ map: makePaintingTex() }));
  pic.position.set(-.76, 2.66, .26); fpG.add(pic);
  [-.06, .12, .28].forEach((cx, ci) => {
    const h = [.22, .32, .18][ci];
    fpG.add(mesh(new T.CylinderGeometry(.055, .06, h, 10), '#FFF6E4', cx, 2.36 + h / 2, .26));
    const fm = new T.MeshStandardMaterial({ color: '#FFF2A6', emissive: '#FFAC36', emissiveIntensity: 1.3 });
    const fb = new T.Mesh(new T.SphereGeometry(.04, 6, 6), fm); fb.position.set(cx, 2.39 + h, .26); fpG.add(fb); nightGlows.push(fm);
  });
  fpG.add(mesh(new T.BoxGeometry(.44, .1, .32), '#D4726A', .72, 2.41, .22));
  fpG.add(mesh(new T.BoxGeometry(.38, .09, .28), '#729E88', .7, 2.5, .22));
  fpG.add(mesh(new T.CylinderGeometry(.12, .095, .17, 10), '#D69A72', 1.18, 2.45, .24));
  for (let v = 0; v < 4; v++) {
    fpG.add(mesh(new T.SphereGeometry(.075, 7, 5), '#65A45C', 1.18 + (v - 1.5) * .06, 2.58 - v * .06, .3 + v * .04));
  }
  // 壁爐旁藤編木柴籃
  const wbG = new T.Group(); wbG.position.set(1.68, .22, .45);
  wbG.add(mesh(new T.CylinderGeometry(.32, .26, .42, 14), '#9C6D44', 0, 0, 0));
  for (let w = 0; w < 5; w++) {
    wbG.add(mesh(new T.CylinderGeometry(.065, .07, .52, 6), '#6A442A', Math.cos(w * 1.25) * .12, .12, Math.sin(w * 1.25) * .12));
  }
  fpG.add(wbG);
  scene.add(fpG);
  addHit(2.1, { kind: 'isl_act', k: 'fireplace' }, firePos.x + 1.4, 1.0, firePos.z);

  // 壁爐前柔軟大圓針織地毯（細緻同心編織貼圖＋兩顆毛孩午睡軟抱枕！）
  const rugPos = { x: -2.85, z: -.45 };
  const rug = new T.Mesh(new T.CylinderGeometry(1.92, 1.92, .055, 36), stdM('#FFFFFF', { map: makeRoundRugTex(), roughness: .95 }));
  rug.position.set(rugPos.x, .028, rugPos.z); rug.receiveShadow = true; scene.add(rug);
  // 兩顆圓潤毛絨軟抱枕點綴地毯邊緣
  const cush1 = mesh(new T.SphereGeometry(.32, 12, 8), '#E6A89C', -3.7, .12, .85); cush1.scale.set(1.15, .42, 1.0); scene.add(cush1);
  const cush2 = mesh(new T.SphereGeometry(.28, 12, 8), '#A9C4A4', -3.25, .11, 1.12); cush2.scale.set(1.1, .42, 1.0); scene.add(cush2);

  // 中央歐風植物圖騰編織地毯（細緻花紋＋兩側流蘇！）
  const frontRug = new T.Mesh(new T.BoxGeometry(3.75, .035, 2.25), stdM('#FFFFFF', { map: makeBotanicalRugTex(), roughness: .95 }));
  frontRug.position.set(.42, .018, 1.65); frontRug.receiveShadow = true; scene.add(frontRug);
  for (let f = -5; f <= 5; f++) {
    scene.add(mesh(new T.BoxGeometry(.16, .018, .05), '#EFE0C8', .42 - 1.95, .012, 1.65 + f * .19));
    scene.add(mesh(new T.BoxGeometry(.16, .018, .05), '#EFE0C8', .42 + 1.95, .012, 1.65 + f * .19));
  }

  // 左前景：優雅雕塑感「草編盆栽琴葉榕」（細長枝幹＋多片舒展寬大深綠葉片，絕非球塊！）
  const potG = new T.Group(); potG.position.set(-4.75, 0, 2.65);
  potG.add(mesh(new T.CylinderGeometry(.38, .3, .54, 16), '#D4AC7C', 0, .27, 0));
  potG.add(mesh(new T.TorusGeometry(.36, .032, 6, 16), '#BA8E5E', 0, .52, 0)); potG.children[1].rotation.x = Math.PI / 2;
  potG.add(mesh(new T.CylinderGeometry(.32, .32, .06, 14), '#594234', 0, .5, 0));
  // 優雅分枝與寬大琴葉
  [[0, 1.35, 0, 0, 0], [-.18, 1.05, .14, .32, .35], [.2, 1.12, -.12, -.28, -.3]].forEach(br => {
    const st1 = mesh(new T.CylinderGeometry(.024, .036, br[1], 7), '#7A5438', br[0], .5 + br[1] / 2, br[2]);
    st1.rotation.set(br[3], 0, br[4]); potG.add(st1);
  });
  [[0, 1.85, .12, .38, .3, 0], [-.38, 1.55, .28, .34, -.4, .45], [.36, 1.62, -.18, .36, .4, -.42],
   [-.22, 1.32, -.28, .32, -.5, -.25], [.28, 1.38, .3, .32, .45, .35], [0, 1.58, -.32, .34, -.35, 0]].forEach((lf, li) => {
    const m = mesh(new T.SphereGeometry(lf[3], 10, 8), li % 2 ? '#4E8C4C' : '#62A45A', lf[0], lf[1], lf[2]);
    m.scale.set(1.05, .16, 1.48); m.rotation.set(lf[4], li * 1.1, lf[5]); potG.add(m);
  });
  scene.add(potG);

  // ── 2. 海景落地窗邊雙人咖啡座（精緻彎木咖啡椅＋蕾絲圓桌＋雙層草莓蛋糕＋繡球花瓶＋可端起喝的 3D 熱拿鐵！）──
  const boothPos = { x: .15, z: -3.25 };
  const btG = new T.Group(); btG.position.set(boothPos.x, 0, boothPos.z);
  btG.add(mesh(new T.CylinderGeometry(.78, .76, .08, 28), '#A87444', 0, .74, 0));
  btG.add(mesh(new T.CylinderGeometry(.6, .6, .016, 24), '#FFF9EE', 0, .788, 0)); // 奶油蕾絲桌巾
  btG.add(mesh(new T.CylinderGeometry(.085, .13, .72, 14), '#654228', 0, .36, 0));
  btG.add(mesh(new T.CylinderGeometry(.42, .46, .055, 20), '#654228', 0, .03, 0));

  // 建立精緻帶彎把手的陶瓷拿鐵馬克杯（桌面上 2 只 ＋ 手持喝咖啡專用 2 只！）
  const latteTex = makeLatteArtTex();
  function makeMug(color) {
    const mg = new T.Group();
    mg.add(mesh(new T.CylinderGeometry(.092, .078, .155, 16), color, 0, .078, 0));
    const handle = mesh(new T.TorusGeometry(.048, .014, 6, 14, Math.PI), color, .09, .082, 0);
    handle.rotation.z = -Math.PI / 2; mg.add(handle);
    const foam = new T.Mesh(new T.CylinderGeometry(.08, .08, .016, 16), stdM('#FFFFFF', { map: latteTex, roughness: .4 }));
    foam.position.y = .152; mg.add(foam);
    return mg;
  }

  const tableMugs = [], handMugs = [], mugSteams = [];
  [-.34, .34].forEach((mx, mi) => {
    const col = mi ? '#F7C2CC' : '#9FD0E2';
    // 陶瓷咖啡杯碟（固定留在桌上）
    btG.add(mesh(new T.CylinderGeometry(.145, .12, .02, 16), '#FFFDF8', mx, .804, .1));
    // 桌面上的熱拿鐵（喝咖啡時會隱形，切換為握在手中的那一杯！）
    const tm = makeMug(col);
    tm.position.set(mx, .814, .1);
    tm.rotation.y = mi ? Math.PI : 0;
    btG.add(tm);
    tableMugs.push(tm);
    // 手持熱拿鐵（點擊打卡／喝咖啡時出現並精準鎖定在人物掌心！）
    const hm = makeMug(col);
    hm.visible = false;
    scene.add(hm);
    handMugs.push(hm);
    // 柔白拿鐵熱氣（自動跟著桌面或手持杯口飄升！）
    const st0 = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, opacity: .48, depthWrite: false }));
    st0.position.set(mx, 1.12, .1); st0.scale.set(.26, .26, 1); st0.userData = { ph: mi * .5, bx: mx };
    scene.add(st0); mugSteams.push(st0);
  });

  // 高腳白瓷蛋糕盤＋雙層草莓鮮奶油戚風蛋糕
  btG.add(mesh(new T.CylinderGeometry(.04, .07, .07, 10), '#FFFDF8', 0, .82, -.16));
  btG.add(mesh(new T.CylinderGeometry(.21, .19, .024, 18), '#FFFDF8', 0, .86, -.16));
  btG.add(mesh(new T.CylinderGeometry(.135, .135, .14, 16), '#FFF6E2', 0, .94, -.16));
  btG.add(mesh(new T.CylinderGeometry(.14, .14, .032, 16), '#F9B8C6', 0, .94, -.16));
  [[-.045, 0], [.045, -.02], [0, .045]].forEach(s => btG.add(mesh(new T.SphereGeometry(.034, 8, 6), '#E84C54', s[0], 1.03, -.16 + s[1])));
  // 玻璃花瓶＋雨季淡藍繡球小花束
  btG.add(mesh(new T.CylinderGeometry(.045, .07, .18, 12), '#D2EAF5', 0, .89, -.48));
  [[0, 1.08, -.48, '#8CB8E8'], [-.05, 1.05, -.46, '#B4A4E8'], [.05, 1.06, -.5, '#A0CEEE']].forEach(fl => {
    btG.add(mesh(new T.SphereGeometry(.055, 8, 6), fl[3], fl[0], fl[1], fl[2]));
  });

  // 兩張歐風彎木咖啡館木椅（椅背位於局部 -z，開口朝局部 +z 正對餐桌與彼此，絕不穿模！）
  [-1.12, 1.12].forEach((cx, ci) => {
    const ch = new T.Group(); ch.position.set(cx, 0, .16); ch.rotation.y = ci ? -1.34 : 1.34;
    ch.add(mesh(new T.CylinderGeometry(.34, .34, .065, 20), '#9C6C42', 0, .44, 0));
    ch.add(mesh(new T.CylinderGeometry(.3, .3, .055, 20), ci ? '#F5C0CB' : '#B5D2AA', 0, .495, 0));
    // 優雅彎木圓弧椅背框＋三根細木條（設在 -z 背後！）
    [-.2, 0, .2].forEach(bx => ch.add(mesh(new T.CylinderGeometry(.02, .02, .52, 6), '#845936', bx, .72, -.26)));
    const archBack = mesh(new T.TorusGeometry(.27, .034, 8, 16, Math.PI), '#9C6C42', 0, .86, -.26);
    ch.add(archBack);
    [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]].forEach(lg => ch.add(mesh(new T.CylinderGeometry(.028, .022, .44, 7), '#734C2E', lg[0], .22, lg[1])));
    btG.add(ch);
  });
  const cafeStar = new T.Mesh(new T.OctahedronGeometry(.15, 0), new T.MeshBasicMaterial({ color: '#FFE470' }));
  cafeStar.position.set(0, 1.82, 0); btG.add(cafeStar);
  scene.add(btG);
  addHit(1.9, { kind: 'isl_act', k: 'booth' }, boothPos.x, 1.0, boothPos.z);

  // ── 3. 右後角：復古胡桃木黑膠唱片櫃＋落地咖啡書牆＋蘑菇暖光桌燈！──
  const vnPos = { x: 3.65, z: -3.2 };
  const vnG = new T.Group(); vnG.position.set(vnPos.x, 0, vnPos.z); vnG.rotation.y = -.46;
  vnG.add(mesh(new T.BoxGeometry(1.7, .94, .76), '#6E462B', 0, .54, 0));
  [[-.68, -.28], [.68, -.28], [-.68, .28], [.68, .28]].forEach(lg => vnG.add(mesh(new T.CylinderGeometry(.036, .022, .16, 6), '#4C2F1C', lg[0], .08, lg[1])));
  // 復古暖編織喇叭門片＋發光琥珀音量燈條
  vnG.add(mesh(new T.BoxGeometry(.6, .64, .05), '#D8BA8E', -.42, .54, .38));
  vnG.add(mesh(new T.BoxGeometry(.6, .64, .05), '#D8BA8E', .42, .54, .38));
  const vuM = new T.MeshStandardMaterial({ color: '#FFE494', emissive: '#FFAA38', emissiveIntensity: 1.0 });
  const vu = new T.Mesh(new T.BoxGeometry(.38, .05, .04), vuM); vu.position.set(0, .92, .38); vnG.add(vu); nightGlows.push(vuM);
  // 轉盤＆黑膠唱片＆黃銅唱臂
  const lpG = new T.Group(); lpG.position.set(-.22, 1.03, .02);
  lpG.add(mesh(new T.CylinderGeometry(.31, .31, .024, 24), '#1F1D20', 0, 0, 0));
  lpG.add(mesh(new T.TorusGeometry(.22, .006, 4, 24), '#3E3A40', 0, .014, 0)); lpG.children[1].rotation.x = Math.PI / 2;
  lpG.add(mesh(new T.CylinderGeometry(.11, .11, .03, 14), '#F28AA0', 0, .006, 0));
  lpG.add(mesh(new T.BoxGeometry(.032, .034, .18), '#FFF5DF', .13, .012, 0));
  vnG.add(lpG);
  const arm = mesh(new T.CylinderGeometry(.012, .012, .38, 6), '#E6C270', .22, 1.08, -.04); arm.rotation.z = Math.PI / 2; arm.rotation.y = .36; vnG.add(arm);
  // 暖光奶油蘑菇桌燈＋一箱黑膠唱片封套
  vnG.add(mesh(new T.CylinderGeometry(.09, .12, .22, 12), '#F5E8D0', .56, 1.12, -.12));
  const mLamp = new T.MeshStandardMaterial({ color: '#FFF2C0', emissive: '#FFB644', emissiveIntensity: 1.15 });
  const mCap = new T.Mesh(new T.SphereGeometry(.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * .58), mLamp);
  mCap.position.set(.56, 1.25, -.12); vnG.add(mCap); nightGlows.push(mLamp);
  [['#F29CA8', .94], ['#8ABCE0', 1.01], ['#F5CC7A', 1.08]].forEach(sl => {
    const rec = mesh(new T.BoxGeometry(.04, .44, .42), sl[0], sl[1], .24, .08); rec.rotation.z = -.18; vnG.add(rec);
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

  // 右後牆面：木質咖啡層板書架（擺滿彩色精裝書與馬克杯！）
  const shelfG = new T.Group(); shelfG.position.set(5.72, 2.25, -1.35); shelfG.rotation.y = -Math.PI / 2;
  [0, .75].forEach((sy, si) => {
    shelfG.add(mesh(new T.BoxGeometry(2.4, .08, .38), '#734B2E', 0, sy, 0));
    const bCols = ['#D97A70', '#7BA692', '#E8C078', '#8AAEC8', '#D89DB0', '#B69C7A'];
    for (let b = 0; b < 7; b++) {
      const bh = .28 + ((b + si) % 3) * .06;
      shelfG.add(mesh(new T.BoxGeometry(.1, bh, .24), bCols[(b + si * 2) % bCols.length], -.9 + b * .16, sy + .04 + bh / 2, 0));
    }
    shelfG.add(mesh(new T.CylinderGeometry(.085, .072, .14, 10), si ? '#F7C2CC' : '#A4D4E4', .68, sy + .11, 0));
    shelfG.add(mesh(new T.CylinderGeometry(.085, .072, .14, 10), '#FFF6E4', .92, sy + .11, 0));
  });
  scene.add(shelfG);

  // ── 4. 右側：鼠尾草綠木格吧台＋大理石檯面＋銅紅雙孔義式咖啡機＋透明法式甜點櫃＋高腳木椅！──
  const barPos = { x: 4.35, z: 1.2 };
  const barG = new T.Group(); barG.position.set(barPos.x, 0, barPos.z); barG.rotation.y = -Math.PI / 2 + .18;
  barG.add(mesh(new T.BoxGeometry(3.5, 1.02, 1.02), '#6B8874', 0, .51, 0));
  for (let fx = -1.56; fx <= 1.56; fx += .22) {
    barG.add(mesh(new T.BoxGeometry(.075, .92, .06), '#56725E', fx, .5, .52));
  }
  barG.add(mesh(new T.BoxGeometry(3.68, .11, 1.2), '#FAF3EA', 0, 1.07, 0)); // 奶油白大理石檯面
  // 復古雙孔義式咖啡機（拋光金屬＋酒紅機頂＋壓力表＋馬克杯疊）
  barG.add(mesh(new T.BoxGeometry(.74, .56, .48), '#D8DEE2', -1.06, 1.4, -.1));
  barG.add(mesh(new T.BoxGeometry(.76, .12, .52), '#B94642', -1.06, 1.66, -.1));
  barG.add(mesh(new T.BoxGeometry(.6, .12, .14), '#3E3B3C', -1.06, 1.5, .18));
  [-1.24, -.88].forEach(cx => barG.add(mesh(new T.CylinderGeometry(.065, .058, .11, 10), '#FFFDF7', cx, 1.77, -.08)));
  // 細口銅色手沖壺＋玻璃濾壺
  barG.add(mesh(new T.CylinderGeometry(.085, .11, .2, 12), '#C88956', -.28, 1.22, .14));
  // 透明玻璃法式甜點展示櫃（雙層草莓蛋糕、檸檬塔、可頌、馬卡龍！）
  const caseG = new T.Group(); caseG.position.set(.76, 1.12, .02);
  caseG.add(mesh(new T.BoxGeometry(1.42, .06, .74), '#E8D8C2', 0, .03, 0));
  caseG.add(mesh(new T.CylinderGeometry(.24, .24, .18, 16), '#FFF6E4', -.38, .15, 0));
  caseG.add(mesh(new T.CylinderGeometry(.25, .25, .035, 16), '#F8B2C2', -.38, .15, 0));
  [[-.44, 0], [-.32, -.04], [-.38, .06]].forEach(s => caseG.add(mesh(new T.SphereGeometry(.04, 8, 6), '#E64B54', s[0], .27, s[1])));
  caseG.add(mesh(new T.CylinderGeometry(.16, .14, .09, 14), '#FFE274', .12, .11, -.12));
  caseG.add(mesh(new T.TorusGeometry(.1, .05, 8, 12, Math.PI * 1.3), '#D89652', .14, .12, .16));
  [['#F6A4B8', .44, -.1], ['#9AD6C2', .48, .08], ['#FFE084', .36, .12]].forEach(mc => {
    caseG.add(mesh(new T.CylinderGeometry(.07, .07, .06, 12), mc[0], mc[1], .09, mc[2]));
  });
  const glassBox = new T.Mesh(new T.BoxGeometry(1.4, .58, .7), new T.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: .24, roughness: .08, depthWrite: false }));
  glassBox.position.set(0, .34, 0); caseG.add(glassBox);
  barG.add(caseG);
  // 吧台後方掛著手繪黑板菜單「Rainy Sea Cafe」
  const menuBoard = new T.Mesh(new T.BoxGeometry(1.22, .76, .06), stdM('#FFFFFF', { map: makeMenuBoardTex(), roughness: .85 }));
  menuBoard.position.set(.85, 2.25, -.52); barG.add(menuBoard);
  // 吧台前兩張可愛圓木高腳椅
  [-.72, .72].forEach(sx => {
    const stG = new T.Group(); stG.position.set(sx, 0, .92);
    stG.add(mesh(new T.CylinderGeometry(.24, .24, .06, 16), '#B68454', 0, .62, 0));
    for (let k = 0; k < 4; k++) {
      const ka = k * Math.PI / 2 + .4;
      stG.add(mesh(new T.CylinderGeometry(.022, .018, .62, 6), '#6E4A2E', Math.cos(ka) * .16, .31, Math.sin(ka) * .16));
    }
    stG.add(mesh(new T.TorusGeometry(.16, .014, 6, 14), '#6E4A2E', 0, .24, 0)); stG.children[stG.children.length - 1].rotation.x = Math.PI / 2;
    barG.add(stG);
  });
  scene.add(barG);
  addHit(1.85, { kind: 'isl_act', k: 'cake' }, barPos.x, 1.15, barPos.z);

  // 右前門邊：精緻黃銅雨傘架＋帶彎木把手的粉藍彩傘！
  const umbG = new T.Group(); umbG.position.set(3.45, 0, 3.35);
  umbG.add(mesh(new T.CylinderGeometry(.22, .2, .05, 14), '#B88948', 0, .025, 0));
  umbG.add(mesh(new T.TorusGeometry(.21, .018, 6, 16), '#C99B58', 0, .52, 0)); umbG.children[1].rotation.x = Math.PI / 2;
  for (let r = 0; r < 6; r++) {
    const ra = r * Math.PI / 3;
    umbG.add(mesh(new T.CylinderGeometry(.012, .012, .52, 5), '#C99B58', Math.cos(ra) * .2, .26, Math.sin(ra) * .2));
  }
  [['#F29CB0', -.06, .12], ['#82BED6', .07, -.11]].forEach(u => {
    const ug = new T.Group(); ug.position.set(u[1], .45, 0); ug.rotation.z = u[2];
    ug.add(mesh(new T.CylinderGeometry(.025, .048, .68, 8), u[0], 0, 0, 0));
    ug.add(mesh(new T.CylinderGeometry(.012, .012, .24, 6), '#7C5436', 0, .42, 0));
    const hook = mesh(new T.TorusGeometry(.045, .012, 6, 10, Math.PI), '#7C5436', .045, .54, 0);
    ug.add(hook);
    umbG.add(ug);
  });
  scene.add(umbG);

  // ── 狀態與互動（含打卡觸發「雙人舉杯碰杯 Cheers → 端杯吹氣小口喝拿鐵」完整 3D 動畫！）──
  const st = { now: 0, phase: 'day', act: 'booth', actT: 0, drinkT: 0, clinked: false, savedPeople: null, savedPets: null, vinylBoost: 0, checkedIn: false };

  function sitPose(p, sitY) {
    p.b.rotation.set(0, 0, 0); p.b.position.y = sitY || -.16;
    p.legs[0].rotation.set(-1.32, 0, 0); p.legs[1].rotation.set(-1.32, 0, 0);
    p.arms[0].rotation.set(-.52, 0, -.12); p.arms[1].rotation.set(-.52, 0, .12);
    if (p.actor) p.actor.pose();
  }

  function hideHandMugs() {
    handMugs.forEach(m => { m.visible = false; });
    tableMugs.forEach(m => { m.visible = true; });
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
    st.act = 'booth'; st.actT = 0; st.drinkT = 0; st.clinked = false;
    hideHandMugs();

    people.forEach(p => {
      scene.add(p.g); p.can.visible = false; p.umb.visible = false;
    });
    const petSpots = [[-3.3, -1.05, .68], [-2.15, -.28, -.42], [-3.35, .35, .98]];
    pets.forEach((p, idx) => {
      scene.add(p.spr);
      const sp = petSpots[idx] || [rugPos.x, rugPos.z, 0];
      p.spr.position.set(sp[0], .06, sp[1]);
      p.spr.rotation.set(0, sp[2], 0);
    });
    applyEnv(phase, wx);
  }

  function leave(homeScene, people, pets) {
    hideHandMugs();
    if (st.savedPeople) {
      st.savedPeople.forEach(s => {
        homeScene.add(s.p.g);
        s.p.g.position.copy(s.pos); s.p.g.rotation.set(0, s.rot, 0);
        s.p.b.position.y = s.by; s.p.b.rotation.set(0, 0, 0);
        s.p.hd.rotation.set(0, 0, 0);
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
    const skyCols = isNight ? ['#0B1424', '#162742', '#263B58']
      : isEve ? ['#444B6E', '#84748D', '#BC969A']
      : ['#3F5C73', '#66879E', '#9EB8C8'];
    skyMat.map = makeSkyTex(skyCols[0], skyCols[1], skyCols[2]);
    skyMat.needsUpdate = true;
    const bgHex = isNight ? '#152236' : isEve ? '#7D728A' : '#5E7C92';
    scene.background.set(bgHex); scene.fog.color.set(bgHex);
    seaMat.color.set(isNight ? '#445C7A' : isEve ? '#B8A8BA' : '#FFFFFF');
    sun.intensity = isNight ? .28 : .75;
    warmLight.intensity = isNight ? 3.2 : 2.7;
    const gl = isNight ? 1.65 : 1.2;
    nightGlows.forEach(m => { m.emissiveIntensity = gl; });
  }

  function triggerAct(k, people, pets) {
    if (k === 'booth') {
      // 點擊打卡獎勵／咖啡座：立即啟動 12 秒「雙人舉杯碰杯 Cheers → 端杯吹氣啜飲熱拿鐵」動作！
      st.act = 'booth'; st.actT = 0; st.drinkT = 12.0; st.clinked = false;
      host.hearts(boothPos.x, 1.85, boothPos.z, 4);
      host.burst(boothPos.x, 1.35, boothPos.z, 12, '#FFE084');
      return { act: 'checkin', world: 'cafe', msg: '☕ 學和綾端起熱拿鐵輕輕碰杯、小口啜飲聽窗外雨聲，超療癒！', sfx: 'chime' };
    }
    if (k === 'vinyl') {
      st.vinylBoost = 6.5;
      host.burst(vnPos.x, 1.55, vnPos.z, 10, '#F8B0C2');
      return { msg: '🎵 黑膠唱片機換了一張雨天爵士輕音樂，空氣裡飄著溫暖旋律～', sfx: 'piano' };
    }
    if (k === 'fireplace') {
      st.act = 'fire'; st.actT = 0; st.drinkT = 0; hideHandMugs();
      pets.forEach(p => { p.hop = .45; p.happyT = 2.2; });
      host.hearts(rugPos.x, 1.4, rugPos.z, 4);
      return { msg: '🔥 學和綾坐到歐風壁爐邊陪毛孩一起烤火打盹，暖呼呼的！', sfx: 'chime' };
    }
    if (k === 'cake') {
      host.hearts(barPos.x, 1.8, barPos.z, 3);
      return { msg: '🍰 在法式甜點櫃點了草莓奶油戚風蛋糕、檸檬塔配手沖咖啡！', sfx: 'pop' };
    }
    return null;
  }

  const _handV = new T.Vector3(), _mugW = new T.Vector3();

  function tick(dt, people, pets, phase) {
    st.now += dt;
    if (phase !== st.phase) applyEnv(phase);
    const now = st.now;

    // 窗外斜落細雨＋波光雨海＋遠方小燈塔呼吸微光
    oceanTex.offset.x = (oceanTex.offset.x - dt * .018) % 1;
    const rp = rainGeo.attributes.position;
    for (let i = 0; i < rp.count; i += 2) {
      let x = rp.getX(i), y = rp.getY(i) - dt * 11.8, z = rp.getZ(i);
      if (y < -2) y = 12;
      rp.setXYZ(i, x, y, z);
      rp.setXYZ(i + 1, x - .11, y - .62, z);
    }
    rp.needsUpdate = true;
    farBeacon.material.opacity = .42 + Math.sin(now * 2.2) * .48;

    // 壁爐跳動火焰＋火光閃爍
    fl1.scale.set(1 + Math.sin(now * 14) * .12, 1 + Math.sin(now * 11 + 1) * .18, 1 + Math.cos(now * 13) * .12);
    fl2.scale.set(1 + Math.cos(now * 16) * .15, 1 + Math.sin(now * 15) * .22, 1);
    fireLight.intensity = 2.8 + Math.sin(now * 9.5) * .42;

    // 黑膠旋轉＋音符緩緩飄升
    if (st.vinylBoost > 0) st.vinylBoost = Math.max(0, st.vinylBoost - dt);
    lpG.rotation.y -= dt * (st.vinylBoost > 0 ? 4.4 : 2.1);
    notes.forEach(n => {
      const f = (now * (st.vinylBoost > 0 ? .62 : .35) + n.userData.ph) % 1;
      n.position.set(n.userData.bx + Math.sin(now * 2.6 + n.userData.ph * 8) * .14, 1.32 + f * 1.15, 0);
      n.rotation.y += dt * 1.8;
      n.scale.setScalar(.85 + Math.sin(f * Math.PI) * .35);
    });

    if (cafeStar.visible) { cafeStar.position.y = 1.82 + Math.sin(now * 3.2) * .1; cafeStar.rotation.y += dt * 2.2; }

    // 學與綾坐在海景咖啡座（含真實「舉杯碰杯 Cheers → 端杯喝熱拿鐵」動作！）或壁爐旁地毯
    if (st.act === 'fire') {
      st.actT += dt;
      hideHandMugs();
      people.forEach((p, idx) => {
        p.g.position.set(rugPos.x + (idx === 0 ? .95 : 1.15), .05, rugPos.z + (idx === 0 ? -.65 : .55));
        p.g.rotation.y = -Math.PI / 2 - .15;
        p.umb.visible = false;
        p.hd.rotation.set(0, 0, 0);
        sitPose(p, -.22);
      });
      if (st.actT > 14) st.act = 'booth';
    } else {
      let drinking = false;
      let drinkEl = 0;
      if (st.drinkT > 0) {
        st.drinkT = Math.max(0, st.drinkT - dt);
        drinkEl = 12.0 - st.drinkT;
        drinking = true;
      }

      people.forEach((p, idx) => {
        const loc = new T.Vector3(idx === 0 ? -1.12 : 1.12, .16, .16);
        btG.localToWorld(loc);
        p.g.position.copy(loc);
        p.g.rotation.y = idx === 0 ? 1.34 : -1.34;
        p.umb.visible = false;
        p.b.rotation.set(0, 0, 0); p.b.position.y = -.16;
        p.legs[0].rotation.set(-1.32, 0, 0); p.legs[1].rotation.set(-1.32, 0, 0);

        const useL = idx === 1;
        const holdArm = p.arms[useL ? 0 : 1];
        const freeArm = p.arms[useL ? 1 : 0];
        const sideSign = useL ? -1 : 1;

        if (drinking) {
          // 階段 1 (0..2.0s)：舉杯向餐桌中央輕輕碰杯 Cheers！
          // 階段 2 (2.0..9.8s)：兩輪溫柔端杯「高舉貼近嘴邊」小口啜飲熱拿鐵＋微微仰頭微笑點頭！
          // 階段 3 (9.8..12s)：優雅放回杯碟
          let lift = 0, sipTilt = 0, inward = 0;
          if (drinkEl < 2.0) {
            const k = Math.sin(Math.min(1, drinkEl / 1.3) * Math.PI * .5);
            lift = k * .82;
            inward = k * .32;
            if (drinkEl > 1.2 && !st.clinked) {
              st.clinked = true;
              host.burst(boothPos.x, 1.32, boothPos.z + .1, 8, '#FFE884');
              host.hearts(boothPos.x, 1.75, boothPos.z + .1, 2);
            }
          } else if (drinkEl < 9.8) {
            const sub = (drinkEl - 2.0) / 3.9;
            const wave = Math.sin(sub * Math.PI * 2 - idx * .35);
            const sipK = Math.max(0, wave);
            lift = .78 + sipK * .72;
            sipTilt = sipK;
            inward = .22 + sipK * .42;
          } else {
            const k = Math.max(0, (12.0 - drinkEl) / 2.2);
            lift = k * .65;
            inward = k * .15;
          }

          holdArm.rotation.set(-.52 - lift * 1.05, 0, sideSign * (.08 - inward));
          freeArm.rotation.set(-.48 - sipTilt * .16, 0, -sideSign * .14);
          // 喝咖啡時身體微前傾、頭部微微仰起貼近杯緣小口啜飲！
          p.b.rotation.x = .04 + sipTilt * .06;
          p.hd.rotation.set(.04 - sipTilt * .24, idx === 0 ? -.04 : .04, sideSign * sipTilt * .07);
          if (p.actor) p.actor.pose();

          // 桌上的杯子隱藏，將 3D 手持熱拿鐵鎖定在真實手掌掌心並於啜飲時貼近唇邊傾杯！
          tableMugs[idx].visible = false;
          const hm = handMugs[idx];
          hm.visible = true;
          p.g.updateMatrixWorld(true);
          const gotHand = p.actor && p.actor.handWorld && p.actor.handWorld(useL ? 'L' : 'R', _handV);
          if (!gotHand) {
            _handV.set(sideSign * .22, .85 + lift * .32, .38).applyAxisAngle(new T.Vector3(0, 1, 0), p.g.rotation.y).add(p.g.position);
          }
          hm.position.copy(_handV);
          hm.position.y += -.05 + sipTilt * .07;
          // 喝的時候杯身微微拉向嘴邊並朝唇傾倒
          const backToFace = new T.Vector3(0, 0, -sipTilt * .08).applyAxisAngle(new T.Vector3(0, 1, 0), p.g.rotation.y);
          hm.position.add(backToFace);
          hm.rotation.set(0, p.g.rotation.y + (useL ? -Math.PI / 2 : Math.PI / 2), -sideSign * sipTilt * .52);
        } else {
          // 悠閒日常坐姿：雙手輕放桌邊，偶爾微微點頭聽音樂
          tableMugs[idx].visible = true;
          handMugs[idx].visible = false;
          p.arms[0].rotation.set(-.52, 0, -.12);
          p.arms[1].rotation.set(-.52, 0, .12);
          p.hd.rotation.set(.06 + Math.sin(now * 1.1 + idx) * .04, idx === 0 ? -.05 : .05, st.vinylBoost > 0 ? Math.sin(now * 3.5 + idx) * .08 : Math.sin(now * .9 + idx) * .025);
          if (p.actor) p.actor.pose();
        }
      });
    }

    // 拿鐵熱氣自動跟著桌面或手持馬克杯上升！
    mugSteams.forEach((s, idx) => {
      const f = (now * .45 + s.userData.ph) % 1;
      const srcMug = handMugs[idx].visible ? handMugs[idx] : tableMugs[idx];
      srcMug.updateWorldMatrix(true, false);
      _mugW.set(0, .18, 0); srcMug.localToWorld(_mugW);
      s.position.set(_mugW.x + Math.sin(now * 2 + s.userData.ph * 5) * .035, _mugW.y + f * .42, _mugW.z);
      const sc = .2 + f * .22; s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(f * Math.PI) * .48;
    });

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
    if (id === 'booth') return { x: boothPos.x, z: boothPos.z + .05, r: 7.4, a: .12, e: .26 };
    if (id === 'fireplace') return { x: rugPos.x - .6, z: rugPos.z - .3, r: 8.4, a: .88, e: .28 };
    if (id === 'vinyl') return { x: vnPos.x, z: vnPos.z, r: 6.8, a: -.45, e: .26 };
    if (id === 'cake') return { x: barPos.x, z: barPos.z, r: 7.8, a: -1.05, e: .28 };
    return { x: -.05, z: -.95, r: 15.8, a: .06, e: .28 };
  }

  return {
    scene, enter, leave, tick, targetAt, triggerAct, wavePerson, spotView, setActivityState,
    defaultView: () => ({ x: -.05, z: -.95, r: 15.8, a: .06, e: .28 }),
    spots: [
      { id: '', e: '☕', name: '花房全景' },
      { id: 'booth', e: '🌊', name: '海景咖啡座' },
      { id: 'fireplace', e: '🔥', name: '暖石壁爐' },
      { id: 'vinyl', e: '🎵', name: '黑膠唱片' },
      { id: 'cake', e: '🍰', name: '法式甜點櫃' }
    ]
  };
}
