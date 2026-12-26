// 落日海邊沙灘 3D 精緻場景（原廠 CB350 RS & EZZY 500 雙機車、鎌倉海景咖啡木亭、波西米亞沙灘野餐、落日海浪與 3D 仙女棒）
export function createBeach(T, host) {
  const scene = new T.Scene();
  scene.background = new T.Color('#F3B48A');
  scene.fog = new T.FogExp2('#F0AE84', .0075);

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

  // ── 高解析程序化繪圖貼圖：暖金細沙、石砌海堤、柏油公路、漸層天空、動態海波、柔和光暈 ──
  function makeSandTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#F6DEC0');
    gr.addColorStop(.68, '#ECC99E');
    gr.addColorStop(.86, '#D9AF80');
    gr.addColorStop(1, '#BC9165');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4800; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(255,248,232,.32)' : i % 3 === 1 ? 'rgba(182,132,84,.2)' : 'rgba(255,214,158,.24)';
      g.fillRect(rnd(i) * 512, rnd(i + 77) * 512, 1.8, 1.8);
    }
    g.strokeStyle = 'rgba(255,244,224,.18)'; g.lineWidth = 3;
    for (let y = 18; y < 480; y += 26) {
      g.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const yy = y + Math.sin(x * .03 + y) * 5;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = T.RepeatWrapping; tx.wrapT = T.ClampToEdgeWrapping; tx.repeat.set(3, 1);
    return tx;
  }

  function makeStoneWallTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#D2C5B2'; g.fillRect(0, 0, 256, 128);
    const cols = ['#E8DEC9', '#DDD0BA', '#E4D8C4', '#D6C8B2'];
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 28;
      for (let b = -1; b < 6; b++) {
        g.fillStyle = cols[(r * 3 + b + 6) % 4];
        g.fillRect(b * 52 + off + 2, r * 32 + 2, 48, 28);
      }
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(16, 1);
    return tx;
  }

  function makeRoadTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#4A494D'; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.055)' : 'rgba(20,20,24,.09)';
      g.fillRect(rnd(i + 5) * 512, rnd(i + 99) * 256, 2, 2);
    }
    g.fillStyle = '#F2EBE0'; g.fillRect(0, 14, 512, 9); g.fillRect(0, 232, 512, 9);
    g.fillStyle = '#F6CE68';
    for (let x = 14; x < 512; x += 68) g.fillRect(x, 123, 38, 9);
    const tx = new T.CanvasTexture(c);
    tx.wrapS = T.RepeatWrapping; tx.wrapT = T.ClampToEdgeWrapping; tx.repeat.set(6, 1);
    return tx;
  }

  function makeWoodDeckTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#CFA374'; g.fillRect(0, 0, 256, 256);
    const tones = ['#D8AE80', '#C99B6B', '#D3A676', '#C39464'];
    for (let y = 0; y < 8; y++) {
      g.fillStyle = tones[y % 4];
      g.fillRect(0, y * 32 + 1, 256, 29);
      g.fillStyle = 'rgba(92,58,32,.18)';
      g.fillRect(0, y * 32, 256, 2);
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(14, 1);
    return tx;
  }

  function makeOceanTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#3C7E9E');
    gr.addColorStop(.55, '#4A96B0');
    gr.addColorStop(1, '#68B8C2');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) {
      const rx = rnd(i * 3) * 512, ry = rnd(i * 3 + 1) * 512, rw = 24 + rnd(i * 3 + 2) * 52;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,232,190,.2)' : 'rgba(255,255,255,.14)';
      g.beginPath(); g.ellipse(rx, ry, rw, 2.2, 0, 0, Math.PI * 2); g.fill();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(8, 5);
    return tx;
  }

  function makeGlowTex(c0, c1) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, c0); gr.addColorStop(.52, c1); gr.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function makeSkyDomeTex(top, mid, low) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(.45, mid); gr.addColorStop(.72, low); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    return new T.CanvasTexture(c);
  }

  function makeChalkTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#2F4640'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#E8D6B4'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 144);
    g.fillStyle = '#FFF5DC'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center';
    g.fillText('SUNSET CAFE', 128, 56);
    g.fillStyle = '#FFD38C'; g.font = '18px sans-serif';
    g.fillText('• Peach Sunset Soda', 128, 96);
    g.fillText('• Sea Salt Gelato', 128, 128);
    return new T.CanvasTexture(c);
  }

  function makeSignTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#FFF6E6'; g.fillRect(0, 0, 256, 96);
    g.strokeStyle = '#5C92B8'; g.lineWidth = 7; g.strokeRect(6, 6, 244, 84);
    g.fillStyle = '#385C7A'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center';
    g.fillText('SUNSET COAST', 128, 45);
    g.fillStyle = '#C96D4B'; g.font = 'bold 20px sans-serif';
    g.fillText('落日海岸公路', 128, 76);
    return new T.CanvasTexture(c);
  }

  // ── 漸層落日天空大穹頂＆柔暖光影 ──
  const skyMat = new T.MeshBasicMaterial({ map: makeSkyDomeTex('#5B7EA8', '#F2A388', '#FFD7A4'), side: T.BackSide, fog: false, depthWrite: false });
  const skyDome = new T.Mesh(new T.SphereGeometry(145, 32, 20), skyMat);
  scene.add(skyDome);

  const hemi = new T.HemisphereLight('#FFE6C8', '#786670', 1.05);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#FFD098', 1.65);
  sun.position.set(-28, 16, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 95;
  sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -20;
  sun.shadow.bias = -.0005;
  scene.add(sun);

  // 夕陽大太陽（位於左前方黃金海平線上，進場第一眼就看到燦爛落日！）
  const sunPos = new T.Vector3(-76, 13.5, 24);
  const sunDisc = new T.Mesh(new T.CircleGeometry(7.2, 40), new T.MeshBasicMaterial({ color: '#FFF0B4', fog: false }));
  sunDisc.position.copy(sunPos); sunDisc.lookAt(0, 4, 0); scene.add(sunDisc);
  const sunHalo = new T.Sprite(new T.SpriteMaterial({ map: makeGlowTex('rgba(255,214,132,.85)', 'rgba(255,146,92,.38)'), transparent: true, fog: false, depthWrite: false }));
  sunHalo.position.copy(sunPos); sunHalo.scale.set(36, 36, 1); scene.add(sunHalo);

  const moonDisc = new T.Mesh(new T.CircleGeometry(4.2, 32), new T.MeshBasicMaterial({ color: '#FFF7DC', fog: false }));
  moonDisc.position.set(-68, 26, 28); moonDisc.lookAt(0, 4, 0); moonDisc.visible = false;
  scene.add(moonDisc);

  const starPts = [];
  for (let i = 0; i < 180; i++) {
    const a = rnd(i + 20) * Math.PI * 2, r = 74 + rnd(i + 70) * 42;
    starPts.push(Math.cos(a) * r, 18 + rnd(i + 120) * 40, Math.sin(a) * r);
  }
  const starG = new T.BufferGeometry();
  starG.setAttribute('position', new T.Float32BufferAttribute(starPts, 3));
  const starMat = new T.PointsMaterial({ color: '#FFF9DF', size: .6, transparent: true, opacity: 0, fog: false });
  scene.add(new T.Points(starG, starMat));

  // 層次分明的立體粉橘霞雲
  const clouds = new T.Group();
  const cloudMats = [];
  for (let c = 0; c < 14; c++) {
    const cg = new T.Group();
    const cmTop = new T.MeshBasicMaterial({ color: '#FFE8D4', transparent: true, opacity: .88, fog: false });
    const cmBot = new T.MeshBasicMaterial({ color: '#F9AD8C', transparent: true, opacity: .78, fog: false });
    cloudMats.push(cmTop, cmBot);
    for (let p = 0; p < 5; p++) {
      const r = 1.6 + rnd(c * 7 + p) * 1.4;
      const sp = new T.Mesh(new T.SphereGeometry(r, 12, 10), p < 2 ? cmBot : cmTop);
      sp.position.set((p - 2) * 1.6, p < 2 ? -.25 : .35 + rnd(c * 9 + p) * .35, (p % 2) * .7);
      sp.scale.set(1.75, .48, .9);
      cg.add(sp);
    }
    const ang = -2.4 + c * .22;
    const rad0 = 68 + (c % 3) * 14;
    cg.position.set(Math.cos(ang) * rad0, 17 + (c % 4) * 3.2, Math.sin(ang) * rad0 + 28);
    cg.lookAt(0, 14, 0);
    clouds.add(cg);
  }
  scene.add(clouds);

  // 遠方夕陽江之島輪廓＋白色小燈塔剪影
  const farIsl = new T.Group(); farIsl.position.set(-54, -.6, 46);
  const islM1 = new T.Mesh(new T.SphereGeometry(14, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), new T.MeshBasicMaterial({ color: '#7D748B', fog: true }));
  islM1.scale.set(1.9, .48, .85); farIsl.add(islM1);
  const islM2 = new T.Mesh(new T.SphereGeometry(9, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5), new T.MeshBasicMaterial({ color: '#8A7E96', fog: true }));
  islM2.scale.set(1.6, .42, .8); islM2.position.set(16, 0, 4); farIsl.add(islM2);
  const farLh = new T.Mesh(new T.CylinderGeometry(.35, .5, 3.6, 8), new T.MeshBasicMaterial({ color: '#FFF4E6' }));
  farLh.position.set(-2, 6.2, 0); farIsl.add(farLh);
  const farLight = new T.Mesh(new T.SphereGeometry(.48, 8, 8), new T.MeshBasicMaterial({ color: '#FFE98A', fog: false }));
  farLight.position.set(-2, 8.2, 0); farIsl.add(farLight);
  scene.add(farIsl);

  // ── 地形：微弧緩坡細金沙灘（延展至地平線不斷裂！）＋ 石砌海堤 ＋ 暖木觀景步道 ＋ 濱海公路 ＋ 綠意海岸山丘 ──
  const sandGeo = new T.PlaneGeometry(190, 20, 72, 22);
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i), z = sPos.getZ(i) + 3.2;
    const cove = Math.sin(x * .08) * .55;
    const slope = Math.max(-.22, .68 - (z + 3.4 - cove) * .068);
    const ripple = Math.sin(x * .3 + z * .45) * .04;
    sPos.setY(i, slope + ripple);
  }
  sandGeo.computeVertexNormals();
  const sandMesh = new T.Mesh(sandGeo, stdM('#FFFFFF', { map: makeSandTex(), roughness: .92 }));
  sandMesh.position.set(0, 0, 3.2); sandMesh.receiveShadow = true;
  scene.add(sandMesh);

  function sandY(x, z) {
    if (z <= -3.35) return 1.58;
    const cove = Math.sin(x * .08) * .55;
    return Math.max(.02, .68 - (z + 3.4 - cove) * .068 + Math.sin(x * .3 + z * .45) * .04);
  }

  // 海濱石砌海堤＋木棧觀景步道＋柏油公路（寬展至遠方海岸不露邊界！）
  const wallG = new T.Group();
  const wallFace = mesh(new T.BoxGeometry(180, 1.62, 1.15), stdM('#FFFFFF', { map: makeStoneWallTex(), roughness: .9 }), 0, .78, -3.72);
  wallG.add(wallFace);
  // 石砌壓頂＋暖木紋濱海步道
  wallG.add(mesh(new T.BoxGeometry(180, .14, 1.32), '#F0E6D6', 0, 1.56, -3.72));
  const deckWalk = new T.Mesh(new T.PlaneGeometry(180, 2.3), stdM('#FFFFFF', { map: makeWoodDeckTex(), roughness: .82 }));
  deckWalk.rotation.x = -Math.PI / 2; deckWalk.position.set(0, 1.64, -4.45); deckWalk.receiveShadow = true;
  wallG.add(deckWalk);
  // 柏油公路路面（位於步道後方 z = -5.6..-10.6）
  const roadM = new T.Mesh(new T.PlaneGeometry(180, 5.2), stdM('#FFFFFF', { map: makeRoadTex(), roughness: .88 }));
  roadM.rotation.x = -Math.PI / 2; roadM.position.set(0, 1.62, -8.2); roadM.receiveShadow = true;
  wallG.add(roadM);
  // 海岸層疊柔和綠山丘（不再是平平綠方塊！）
  for (let h = -4; h <= 4; h++) {
    const hm = mesh(new T.SphereGeometry(8.5 + rnd(h + 20) * 3.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), h % 2 ? '#7EAD74' : '#6D9B68', h * 9.5, 1.1, -17.5 - rnd(h + 50) * 3.5);
    hm.scale.set(1.45, .58 + rnd(h + 9) * .22, 1.05); wallG.add(hm);
  }
  const backGround = mesh(new T.BoxGeometry(74, 1.8, 14), '#7AA66F', 0, .7, -17.5);
  wallG.add(backGround);
  // 路邊低矮海岸灌木與粉紅九重葛花叢
  for (let bx = -22; bx <= 22; bx += 2.6) {
    const sh = mesh(new T.DodecahedronGeometry(.65 + rnd(bx + 12) * .4, 1), bx % 2 ? '#5E945C' : '#73A86C', bx, 2.05, -11.3 - rnd(bx + 30) * .9);
    sh.scale.set(1.3, .75, 1.05); wallG.add(sh);
    if (Math.abs(bx) % 5 < 2.2) {
      for (let f = 0; f < 3; f++) {
        wallG.add(mesh(new T.SphereGeometry(.14, 6, 5), f % 2 ? '#F69AB2' : '#FFE08A', bx + (f - 1) * .32, 2.38 + (f % 2) * .12, -10.95));
      }
    }
  }

  // 精緻白色海岸木欄杆（中間留出 x = -.2..2.6 的寬石階出口）
  for (let gx = -26; gx <= 26; gx += 2.0) {
    if (gx > -.4 && gx < 2.6) continue;
    wallG.add(mesh(new T.BoxGeometry(.1, .84, .1), '#FBF6EE', gx, 2.04, -3.32));
    wallG.add(mesh(new T.SphereGeometry(.07, 8, 6), '#F5EBDC', gx, 2.48, -3.32));
    if (gx + 2.0 <= 26 && !(gx + 2.0 > -.4 && gx < 2.6)) {
      wallG.add(mesh(new T.BoxGeometry(2.0, .08, .09), '#FFFBF4', gx + 1.0, 2.34, -3.32));
      wallG.add(mesh(new T.BoxGeometry(2.0, .055, .06), '#EAE0D0', gx + 1.0, 1.98, -3.32));
    }
  }
  // 寬闊暖石階梯（階梯式石側牆完整落地，絕不浮空！）
  for (let st0 = 0; st0 < 5; st0++) {
    const sy = 1.48 - st0 * .22, sz = -3.05 + st0 * .48;
    wallG.add(mesh(new T.BoxGeometry(2.8, sy + .14, .56), st0 % 2 ? '#EFE6D6' : '#E3D8C5', 1.1, (sy - .02) / 2, sz));
    [-.4, 2.6].forEach(sx => wallG.add(mesh(new T.BoxGeometry(.22, sy + .3, .58), '#E6DAC6', sx, (sy + .14) / 2, sz)));
  }
  scene.add(wallG);

  // 夕陽波光大海＋柔和金橘反光水路＋弧形滾動浪花
  const oceanTex = makeOceanTex();
  const seaMat = stdM('#FFFFFF', { map: oceanTex, roughness: .2, metalness: .22 });
  const seaMesh = new T.Mesh(new T.PlaneGeometry(440, 280), seaMat);
  seaMesh.rotation.x = -Math.PI / 2; seaMesh.position.set(-48, -.02, 134);
  scene.add(seaMesh);

  const sunPathMat = new T.MeshBasicMaterial({ map: makeGlowTex('rgba(255,234,162,.86)', 'rgba(255,176,102,.32)'), transparent: true, opacity: .82, depthWrite: false });
  const sunPathStrips = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const w = 4.2 + t * 14, len = 2.4 + t * 3.8;
    const sm = new T.Mesh(new T.PlaneGeometry(w, len), sunPathMat);
    sm.rotation.x = -Math.PI / 2;
    sm.position.set(-4 - t * 62 + Math.sin(i * 1.3) * .8, .018, 9.2 + t * 24);
    sm.userData = { ph: i * .6, baseW: w };
    scene.add(sm); sunPathStrips.push(sm);
  }

  // 多層柔和波浪泡沫（使用柔和半透明漸層貼圖，不再是死板白條！）
  const foamTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,250,242,0)');
    gr.addColorStop(.38, 'rgba(255,250,242,.75)');
    gr.addColorStop(.65, 'rgba(220,246,250,.48)');
    gr.addColorStop(1, 'rgba(220,246,250,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    const tx = new T.CanvasTexture(c);
    tx.wrapS = T.RepeatWrapping; tx.repeat.set(6, 1);
    return tx;
  })();
  const waves = [];
  for (let w = 0; w < 4; w++) {
    const wg = new T.Mesh(new T.PlaneGeometry(74, 1.8), new T.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: .72, depthWrite: false }));
    wg.rotation.x = -Math.PI / 2; wg.position.set(0, .03 + w * .003, 7.6);
    wg.userData = { ph: w / 4 };
    scene.add(wg); waves.push(wg);
  }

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

  // ── 1. 海濱觀景台雙機車（直接共用記憶小森林 100% 原廠精緻 CB350 RS ＆ 牛仔女孩 EZZY 500！）──
  const bikePadPos = { x: -2.4, z: -4.45 };
  // 專屬木質機車停車格線＋手繪海岸路標
  const padMat = mesh(new T.BoxGeometry(4.4, .03, 2.0), '#E6D6BC', bikePadPos.x, 1.65, bikePadPos.z);
  padMat.castShadow = false; scene.add(padMat);
  if (host && host.makeBikes) {
    const pair = host.makeBikes();
    if (pair.syue && pair.syue.g) {
      pair.syue.g.position.set(-3.65, 1.66, -4.42);
      pair.syue.g.rotation.y = .88;
      scene.add(pair.syue.g);
    }
    if (pair.ling && pair.ling.g) {
      pair.ling.g.position.set(-1.35, 1.66, -4.35);
      pair.ling.g.rotation.y = .62;
      scene.add(pair.ling.g);
    }
  }
  addHit(2.3, { kind: 'isl_act', k: 'bikes' }, bikePadPos.x, 2.35, bikePadPos.z);

  // 鎌倉海岸木頭路標「SUNSET COAST 落日海岸公路」
  const signG = new T.Group(); signG.position.set(-5.3, 1.66, -4.1); signG.rotation.y = .35;
  signG.add(mesh(new T.CylinderGeometry(.055, .065, 2.25, 8), '#8C6342', 0, 1.12, 0));
  const signBoard = new T.Mesh(new T.BoxGeometry(1.48, .56, .08), stdM('#FFFFFF', { map: makeSignTex(), roughness: .7 }));
  signBoard.position.set(.2, 1.92, 0); signBoard.castShadow = true; signG.add(signBoard);
  signG.add(mesh(new T.ConeGeometry(.1, .16, 6), '#E69F5C', 0, 2.3, 0));
  scene.add(signG);

  // ── 2. 鎌倉風「落日海景咖啡小木亭」（白木條牆＋藍白條紋帆布棚＋黑板菜單＋暖黃串燈！）──
  const kioskPos = { x: -7.6, z: -4.8 };
  const kiG = new T.Group(); kiG.position.set(kioskPos.x, 1.64, kioskPos.z); kiG.rotation.y = .32;
  // 木亭本體＋前開式點餐木吧台
  kiG.add(mesh(new T.BoxGeometry(3.2, 2.35, 1.9), '#FBF4E6', 0, 1.18, 0));
  kiG.add(mesh(new T.BoxGeometry(3.26, .88, 1.96), '#85B3C8', 0, .44, 0));
  kiG.add(mesh(new T.BoxGeometry(2.4, .92, .12), '#3F3A38', 0, 1.48, .92));
  kiG.add(mesh(new T.BoxGeometry(2.7, .12, .56), '#C99660', 0, .98, 1.1));
  // 兩杯漸層海濱氣泡飲＋小圓杯墊
  [-.55, .45].forEach((dx, di) => {
    kiG.add(mesh(new T.CylinderGeometry(.075, .06, .22, 10), di ? '#FF9EB2' : '#7AD9E6', dx, 1.15, 1.12));
    kiG.add(mesh(new T.CylinderGeometry(.012, .012, .26, 5), '#FFFDF7', dx + .03, 1.24, 1.12));
  });
  // 藍白條紋帆布遮陽棚（立體圓弧波浪棚緣！）
  for (let a = 0; a < 8; a++) {
    const aw = mesh(new T.BoxGeometry(.44, .08, 1.25), a % 2 ? '#FFFFFF' : '#5F9AC4', -1.54 + a * .44, 2.15, 1.25);
    aw.rotation.x = .32; kiG.add(aw);
    kiG.add(mesh(new T.CylinderGeometry(.22, .22, .06, 10, 1, false, 0, Math.PI), a % 2 ? '#FFFFFF' : '#5F9AC4', -1.54 + a * .44, 1.94, 1.84));
  }
  kiG.add(mesh(new T.BoxGeometry(3.5, .24, 2.2), '#C77A56', 0, 2.48, .05));
  // 側掛手繪黑板菜單
  const chalk = new T.Mesh(new T.BoxGeometry(1.18, .78, .06), stdM('#FFFFFF', { map: makeChalkTex(), roughness: .85 }));
  chalk.position.set(1.64, 1.35, .15); chalk.rotation.y = Math.PI / 2; kiG.add(chalk);
  // 棚下暖黃愛迪生小串燈
  for (let b = 0; b < 5; b++) {
    const bm = new T.MeshStandardMaterial({ color: '#FFF4BE', emissive: '#FFB94E', emissiveIntensity: .95 });
    const bulb = new T.Mesh(new T.SphereGeometry(.075, 8, 6), bm);
    bulb.position.set(-1.2 + b * .6, 1.92, 1.62); kiG.add(bulb); nightGlows.push(bm);
  }
  scene.add(kiG);
  addHit(2.1, { kind: 'isl_act', k: 'kiosk' }, kioskPos.x, 2.7, kioskPos.z);

  // 復古公路暖黃路燈（沿公路內側排列，點綴溫馨晚霞夜景且完全不擋看海視角！）
  [-11.5, -5.5, 4.2, 11.2].forEach(lx => {
    const lg = new T.Group(); lg.position.set(lx, 1.64, -10.4);
    lg.add(mesh(new T.CylinderGeometry(.055, .075, 3.8, 8), '#4B484A', 0, 1.9, 0));
    lg.add(mesh(new T.BoxGeometry(.065, .065, .92), '#4B484A', 0, 3.74, .42));
    const lm = new T.MeshStandardMaterial({ color: '#FFF3C4', emissive: '#FFC858', emissiveIntensity: .55 });
    const bulb = new T.Mesh(new T.SphereGeometry(.16, 10, 8), lm); bulb.position.set(0, 3.6, .84); lg.add(bulb);
    nightGlows.push(lm);
    scene.add(lg);
  });

  // ── 3. 海堤看海木長椅＋紅白救生圈（x = 4.6, y = 1.64, z = -4.05）──
  const benchPos = { x: 4.6, z: -4.05 };
  const benchG = new T.Group(); benchG.position.set(benchPos.x, 1.64, benchPos.z);
  [-.88, .88].forEach(bx => {
    benchG.add(mesh(new T.BoxGeometry(.09, .46, .52), '#4F4946', bx, .23, 0));
    benchG.add(mesh(new T.BoxGeometry(.08, .28, .48), '#4F4946', bx, .58, -.02));
  });
  benchG.add(mesh(new T.BoxGeometry(2.16, .08, .54), '#D4A572', 0, .44, .02));
  benchG.add(mesh(new T.BoxGeometry(2.16, .4, .07), '#C69562', 0, .74, -.24));
  // 可愛雙色海景座墊
  benchG.add(mesh(new T.BoxGeometry(.65, .09, .44), '#F8B9C2', -.45, .52, .02));
  benchG.add(mesh(new T.BoxGeometry(.65, .09, .44), '#A6D7E6', .45, .52, .02));
  // 掛在旁邊欄杆上的紅白復古救生圈
  const buoy = new T.Group(); buoy.position.set(1.55, .42, .68);
  buoy.add(mesh(new T.TorusGeometry(.28, .085, 10, 20), '#FFFDF7', 0, 0, 0));
  for (let bi = 0; bi < 4; bi++) {
    const ba = bi * Math.PI / 2;
    buoy.add(mesh(new T.BoxGeometry(.16, .16, .18), '#E65A50', Math.cos(ba) * .28, Math.sin(ba) * .28, 0));
  }
  benchG.add(buoy);
  scene.add(benchG);
  addHit(1.6, { kind: 'isl_act', k: 'bench' }, benchPos.x, 2.2, benchPos.z);

  // ── 4. 波西米亞沙灘野餐營地（條紋流蘇野餐墊＋抱枕＋藤編籃＋精緻木吉他＋煤油露營燈！）──
  const blPos = { x: -2.8, z: 1.5 };
  const blG = new T.Group(); blG.position.set(blPos.x, sandY(blPos.x, blPos.z) + .02, blPos.z); blG.rotation.y = .18;
  blG.add(mesh(new T.BoxGeometry(2.9, .045, 2.25), '#FFF4E2', 0, .022, 0));
  for (let i = -3; i <= 3; i++) {
    blG.add(mesh(new T.BoxGeometry(.16, .048, 2.26), i % 2 ? '#F4A29A' : '#F3CA7A', i * .42, .024, 0));
  }
  // 兩側流蘇
  for (let f = -4; f <= 4; f++) {
    blG.add(mesh(new T.BoxGeometry(.14, .02, .05), '#FFF6E8', -1.52, .012, f * .24));
    blG.add(mesh(new T.BoxGeometry(.14, .02, .05), '#FFF6E8', 1.52, .012, f * .24));
  }
  // 蓬鬆雙色抱枕
  const pil1 = mesh(new T.SphereGeometry(.26, 10, 8), '#F7B4BE', -.85, .14, .56); pil1.scale.set(1.3, .55, 1.0); blG.add(pil1);
  const pil2 = mesh(new T.SphereGeometry(.26, 10, 8), '#9ED4E0', -.22, .14, .62); pil2.scale.set(1.25, .55, 1.0); blG.add(pil2);
  // 藤編野餐籃（露出法國長棍麵包與紅蘋果！）
  blG.add(mesh(new T.BoxGeometry(.58, .36, .42), '#C7935B', -.92, .2, -.55));
  blG.add(mesh(new T.BoxGeometry(.62, .08, .46), '#B07B45', -.92, .4, -.55));
  const bag = mesh(new T.CapsuleGeometry(.065, .28, 6, 8), '#E5B26E', -.82, .44, -.48); bag.rotation.z = -.48; blG.add(bag);
  blG.add(mesh(new T.SphereGeometry(.075, 8, 6), '#E65C54', -1.04, .44, -.5));
  blG.add(mesh(new T.TorusGeometry(.21, .024, 6, 12, Math.PI), '#8F6235', -.92, .42, -.55));
  // 精緻曲面原木民謠吉他（葫蘆琴身＋黑音孔＋琴頸＋弦鈕＋琴橋！）
  const gtG = new T.Group(); gtG.position.set(.88, .16, -.32); gtG.rotation.set(-1.32, .28, -.42);
  const gLow = mesh(new T.SphereGeometry(.23, 12, 10), '#DA9556', 0, -.08, 0); gLow.scale.set(1.02, 1.0, .34); gtG.add(gLow);
  const gUp = mesh(new T.SphereGeometry(.17, 12, 10), '#DA9556', 0, .14, 0); gUp.scale.set(1.0, .95, .34); gtG.add(gUp);
  gtG.add(mesh(new T.CylinderGeometry(.068, .068, .02, 12), '#3D271B', 0, .06, .072));
  gtG.children[gtG.children.length - 1].rotation.x = Math.PI / 2;
  gtG.add(mesh(new T.BoxGeometry(.14, .035, .03), '#4A2F1E', 0, -.12, .076));
  gtG.add(mesh(new T.CylinderGeometry(.032, .038, .64, 6), '#7C5032', 0, .54, .01));
  gtG.add(mesh(new T.BoxGeometry(.095, .14, .03), '#5E3A22', 0, .9, .01));
  blG.add(gtG);
  // 復古暖光露營煤油燈＋漂流木小桌與兩杯飲品
  const lanG = new T.Group(); lanG.position.set(.18, .04, .58);
  lanG.add(mesh(new T.CylinderGeometry(.12, .14, .09, 10), '#5B7C8C', 0, .045, 0));
  const blLanM = new T.MeshStandardMaterial({ color: '#FFF2BC', emissive: '#FFBA4A', emissiveIntensity: .9 });
  lanG.add(new T.Mesh(new T.CylinderGeometry(.085, .085, .2, 10), blLanM)); lanG.children[1].position.y = .19;
  lanG.add(mesh(new T.ConeGeometry(.14, .1, 10), '#5B7C8C', 0, .34, 0));
  nightGlows.push(blLanM);
  blG.add(lanG);
  scene.add(blG);
  addHit(1.9, { kind: 'isl_act', k: 'blanket' }, blPos.x, .65, blPos.z);

  // ── 5. 沙灘仙女棒圓圈（暖燈木柱串燈＋彩繪鐵桶仙女棒＋漂流木火盆圓石！）──
  const spPos = { x: 2.5, z: 2.1 };
  const spG = new T.Group(); spG.position.set(spPos.x, sandY(spPos.x, spPos.z), spPos.z);
  // 兩根海灘串燈木柱牽起暖黃燈串
  [-1.75, 1.75].forEach(px => {
    spG.add(mesh(new T.CylinderGeometry(.055, .07, 2.35, 8), '#8D6644', px, 1.15, -.75));
  });
  for (let b = 0; b < 7; b++) {
    const t = b / 6, bx = -1.75 + t * 3.5, by = 2.2 - Math.sin(t * Math.PI) * .36;
    const bm = new T.MeshStandardMaterial({ color: '#FFF3BD', emissive: '#FFBC4E', emissiveIntensity: .95 });
    const bb = new T.Mesh(new T.SphereGeometry(.075, 8, 6), bm); bb.position.set(bx, by, -.75); spG.add(bb); nightGlows.push(bm);
  }
  // 彩繪復古鐵桶插滿仙女棒
  spG.add(mesh(new T.CylinderGeometry(.24, .18, .36, 14), '#F09A8E', 0, .18, 0));
  spG.add(mesh(new T.TorusGeometry(.23, .022, 6, 14), '#FFF7E8', 0, .35, 0));
  spG.children[spG.children.length - 1].rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const st1 = mesh(new T.CylinderGeometry(.012, .012, .56, 5), '#EAE0D2', Math.cos(a) * .06, .44, Math.sin(a) * .06);
    st1.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); spG.add(st1);
  }
  const spBeacon = new T.Mesh(new T.OctahedronGeometry(.17, 0), new T.MeshBasicMaterial({ color: '#FFE46B' }));
  spBeacon.position.set(0, 1.18, 0); spG.add(spBeacon);
  const spRing = new T.Mesh(new T.RingGeometry(.48, .68, 28), new T.MeshBasicMaterial({ color: '#FFD666', transparent: true, opacity: .72, side: T.DoubleSide, depthWrite: false }));
  spRing.rotation.x = -Math.PI / 2; spRing.position.y = .05; spG.add(spRing);
  scene.add(spG);
  addHit(1.6, { kind: 'isl_act', k: 'sparkler' }, spPos.x, .6, spPos.z);

  // 手持精緻 3D 仙女棒（細金屬絲握柄＋深灰火藥燃燒頭＋多射線綻放星芒＋雙層金光暈＋即時暖光打亮臉龐＋空中流光殘影軌跡！）
  const sparkGlowTex = makeGlowTex('rgba(255,250,200,.98)', 'rgba(255,168,54,.48)');
  const sparkWands = [0, 1].map((wi) => {
    const wg = new T.Group(); wg.visible = false;
    // 金屬細鐵絲握柄（底端精準貼合掌心）＋ 上段火藥塗層
    wg.add(mesh(new T.CylinderGeometry(.009, .009, .34, 6), '#D8D4CE', 0, .17, 0));
    wg.add(mesh(new T.CylinderGeometry(.016, .014, .22, 6), '#5C5754', 0, .44, 0));
    // 白熱高光核心
    const core = new T.Mesh(new T.SphereGeometry(.048, 8, 6), new T.MeshBasicMaterial({ color: '#FFFFFF' }));
    core.position.y = .56; wg.add(core);
    // 6 道立體交叉閃耀星芒射線
    const rays = new T.Group(); rays.position.y = .56;
    const rayMat = new T.MeshBasicMaterial({ color: '#FFE684', transparent: true, opacity: .92 });
    for (let r = 0; r < 6; r++) {
      const rm = new T.Mesh(new T.BoxGeometry(.014, .34 + (r % 2) * .12, .014), rayMat);
      rm.rotation.set(r * .52, r * 1.05, r * .78);
      rays.add(rm);
    }
    wg.add(rays);
    // 雙層柔和金色星火光暈
    const halo = new T.Sprite(new T.SpriteMaterial({ map: sparkGlowTex, transparent: true, depthWrite: false }));
    halo.position.y = .56; halo.scale.set(.68, .68, 1); wg.add(halo);
    // 即時點光源照亮學與綾的笑臉與沙灘！
    const pLight = new T.PointLight('#FFBE58', 0, 5.5);
    pLight.position.y = .56; wg.add(pLight);
    scene.add(wg);
    // 空中金色光繪殘影軌跡（14 顆漸隱光點跟著揮動曲線滑行！）
    const trail = [];
    for (let ti = 0; ti < 14; ti++) {
      const ts = new T.Sprite(new T.SpriteMaterial({ map: sparkGlowTex, color: ti % 2 ? '#FFE88A' : '#FFB962', transparent: true, opacity: 0, depthWrite: false }));
      ts.visible = false;
      scene.add(ts);
      trail.push({ s: ts, pos: new T.Vector3(), life: 0 });
    }
    return { g: wg, core, rays, halo, pLight, trail, trailIdx: 0, trailT: 0, tipPos: new T.Vector3() };
  });
  function hideWands() {
    sparkWands.forEach(w => {
      w.g.visible = false; w.pLight.intensity = 0;
      w.trail.forEach(tr => { tr.s.visible = false; tr.life = 0; });
    });
  }

  // ── 6. 搖曳彎曲海岸椰子樹、海蝕礁石、彩繪衝浪板、海星貝殼與盤旋海鷗 ──
  const palms = [];
  function addPalm(x, y, z, sc, lean) {
    const pg = new T.Group(); pg.position.set(x, y, z); pg.scale.setScalar(sc);
    let cy = 0, cx = 0;
    for (let s = 0; s < 8; s++) {
      const seg = mesh(new T.CylinderGeometry(.17 - s * .012, .2 - s * .012, .62, 8), s % 2 ? '#9C714B' : '#8B6240', cx, cy + .28, 0);
      seg.rotation.z = -lean * (s * .065);
      pg.add(seg);
      cy += .54; cx += Math.sin(lean * s * .065) * .48;
    }
    const crown = new T.Group(); crown.position.set(cx, cy + .12, 0);
    // 椰子果實
    for (let c = 0; c < 3; c++) {
      const ca = c * 2.1;
      crown.add(mesh(new T.SphereGeometry(.16, 8, 6), '#6F4E32', Math.cos(ca) * .2, -.16, Math.sin(ca) * .2));
    }
    // 8 片自然下垂扇形椰葉
    for (let f = 0; f < 8; f++) {
      const fa = f / 8 * Math.PI * 2;
      const fg = new T.Group(); fg.rotation.y = fa;
      for (let k = 0; k < 4; k++) {
        const lf = mesh(new T.SphereGeometry(.42 - k * .06, 8, 6), k % 2 ? '#5A9A58' : '#6DB066', .55 + k * .56, .24 - k * k * .11, 0);
        lf.scale.set(1.6, .16, .62); lf.rotation.z = -.18 - k * .18; fg.add(lf);
      }
      crown.add(fg);
    }
    pg.add(crown);
    scene.add(pg);
    palms.push({ crown, ph: x * .4 });
  }
  addPalm(-10.8, 1.55, -4.6, 1.05, .38);
  addPalm(-14.2, 1.6, -9.8, 1.25, .28);
  addPalm(8.4, 1.55, -5.2, 1.0, -.32);
  addPalm(12.2, 1.6, -10.2, 1.2, -.25);

  // 左側海邊圓潤礁石群＋浪花潮汐池
  [[-9.8, .35, 3.6, 1.35], [-11.4, .5, 2.2, 1.65], [-8.6, .18, 4.8, .88]].forEach(rk => {
    const m = mesh(new T.DodecahedronGeometry(rk[3], 1), '#7C7878', rk[0], rk[1], rk[2]);
    m.scale.set(1.25, .62, 1.05); scene.add(m);
  });

  // 彩繪衝浪板立架（沙灘左側 x = -7.2, z = 1.6）
  const sfG = new T.Group(); sfG.position.set(-7.0, sandY(-7.0, 1.6), 1.6); sfG.rotation.y = .45;
  [['#FF9AB0', '#FFF6E8', -.36, -.12], ['#72D4E4', '#FFE27A', .36, .1]].forEach(b => {
    const bg = new T.Group(); bg.position.set(b[2], .98, 0); bg.rotation.z = b[3];
    const brd = mesh(new T.SphereGeometry(.38, 14, 10), b[0], 0, 0, 0); brd.scale.set(.68, 2.65, .15); bg.add(brd);
    bg.add(mesh(new T.BoxGeometry(.13, 1.65, .14), b[1], 0, 0, 0));
    sfG.add(bg);
  });
  scene.add(sfG);

  // 沙灘彩色海星與小貝殼
  for (let s = 0; s < 8; s++) {
    const sx = -7.5 + s * 2.4, sz = 3.8 + (s % 2) * 1.1;
    const stg = new T.Group(); stg.position.set(sx, sandY(sx, sz) + .03, sz); stg.rotation.y = s;
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2;
      const arm = mesh(new T.ConeGeometry(.065, .24, 4), s % 3 === 0 ? '#FF8A68' : s % 3 === 1 ? '#FFD166' : '#F49AB8', Math.cos(a) * .085, .02, Math.sin(a) * .085);
      arm.rotation.z = -Math.PI / 2; arm.rotation.y = -a; arm.castShadow = false; stg.add(arm);
    }
    scene.add(stg);
  }
  const gulls = [];
  for (let i = 0; i < 5; i++) {
    const gg = new T.Group();
    const bd = mesh(new T.SphereGeometry(.14, 8, 6), '#FFFDF8'); bd.scale.set(.6, .52, 1.75); bd.castShadow = false; gg.add(bd);
    const wL = mesh(new T.BoxGeometry(.52, .03, .14), '#FFFDF8', -.28, .03, 0); wL.castShadow = false; gg.add(wL);
    const wR = mesh(new T.BoxGeometry(.52, .03, .14), '#FFFDF8', .28, .03, 0); wR.castShadow = false; gg.add(wR);
    gg.userData = { a: i * 1.3, r: 12 + i * 3.8, y: 7.2 + i * 1.1, spd: .21 + i * .03, ph: i * 1.4, wL, wR };
    scene.add(gg); gulls.push(gg);
  }

  // ── 狀態與互動 ──
  const st = { now: 0, phase: 'eve', act: null, savedPeople: null, savedPets: null, pState: {}, petState: {}, checkedIn: false };
  function pickSand() { return { x: -5.8 + Math.random() * 11.2, z: -1.0 + Math.random() * 4.8 }; }

  function enter(people, pets, phase, wx) {
    st.savedPeople = people.map(p => ({
      p, pos: p.g.position.clone(), rot: p.g.rotation.y, by: p.b.position.y,
      l0: p.legs[0].rotation.x, l1: p.legs[1].rotation.x,
      a0x: p.arms[0].rotation.x, a1x: p.arms[1].rotation.x,
      a0z: p.arms[0].rotation.z, a1z: p.arms[1].rotation.z,
      umb: p.umb.visible, can: p.can.visible
    }));
    st.savedPets = pets.map(p => ({ p, pos: p.spr.position.clone(), rot: p.spr.rotation.y }));
    st.act = null;
    hideWands();
    people.forEach((p, idx) => {
      scene.add(p.g);
      const sx = idx === 0 ? -.4 : 1.15, sz = 1.45;
      p.g.position.set(sx, sandY(sx, sz), sz); p.g.rotation.set(0, 1.1, 0);
      p.b.position.y = 0; p.b.rotation.set(0, 0, 0); p.can.visible = false; p.umb.visible = false;
      p.legs[0].rotation.set(0, 0, 0); p.legs[1].rotation.set(0, 0, 0);
      p.arms[0].rotation.set(0, 0, -.12); p.arms[1].rotation.set(0, 0, .12);
      if (p.actor) p.actor.pose();
      const dst = pickSand();
      st.pState[p.k] = { tx: dst.x, tz: dst.z, stay: 2.5 + idx * 1.4, waveT: 0, walkT: 0 };
    });
    const petInit = [[-2.0, 2.3], [.4, 2.8], [3.6, 1.3]];
    pets.forEach((p, idx) => {
      scene.add(p.spr);
      const pt = petInit[idx] || [0, 2.2];
      p.spr.position.set(pt[0], sandY(pt[0], pt[1]), pt[1]);
      p.spr.rotation.set(0, .9, 0);
      const dst = pickSand();
      st.petState[p.k] = { tx: dst.x, tz: dst.z, wait: 1.5 + idx, walkT: 0 };
    });
    applyEnv(phase, wx);
  }

  function leave(homeScene, people, pets) {
    hideWands();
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
    st.savedPeople = null; st.savedPets = null; st.act = null;
  }

  function applyEnv(phase) {
    st.phase = phase || 'eve';
    const isNight = st.phase === 'night', isDay = st.phase === 'day';
    const skyCols = isNight ? ['#101A36', '#21355C', '#3A4A6E']
      : isDay ? ['#5A86B8', '#EEA184', '#FFD6A0']
      : ['#4A5488', '#EC8672', '#FFC286'];
    skyMat.map = makeSkyDomeTex(skyCols[0], skyCols[1], skyCols[2]);
    skyMat.needsUpdate = true;
    const fogHex = isNight ? '#1D2944' : isDay ? '#F0B892' : '#EC9A7B';
    scene.background.set(fogHex); scene.fog.color.set(fogHex);
    sunDisc.visible = !isNight; sunHalo.visible = !isNight;
    moonDisc.visible = isNight;
    starMat.opacity = isNight ? .92 : .16;
    sunPathMat.opacity = isNight ? .28 : .84;
    sun.intensity = isNight ? .45 : 1.7;
    sun.color.set(isNight ? '#AFCBFF' : '#FFD094');
    hemi.intensity = isNight ? .55 : 1.1;
    const gEm = isNight ? 1.55 : .8;
    nightGlows.forEach(m => { m.emissiveIntensity = gEm; });
    cloudMats.forEach((cm, i) => {
      cm.color.set(isNight ? '#344162' : i % 2 === 0 ? '#FFEAD6' : '#F8A986');
      cm.opacity = isNight ? .48 : .86;
    });
  }

  function sitPose(p, sitY) {
    p.b.rotation.set(0, 0, 0); p.b.position.y = sitY || -.16;
    p.legs[0].rotation.set(-1.32, 0, 0); p.legs[1].rotation.set(-1.32, 0, 0);
    p.arms[0].rotation.set(-.25, 0, -.2); p.arms[1].rotation.set(-.25, 0, .2);
    if (p.actor) p.actor.pose();
  }

  function triggerAct(k, people, pets) {
    if (k === 'sparkler') {
      st.act = { k: 'sparkler', t: 0, burstT: 0 };
      host.burst(spPos.x, 1.4, spPos.z, 16, '#FFE066');
      host.hearts(spPos.x, 2.0, spPos.z, 3);
      pets.forEach(p => { p.hop = .5; p.happyT = 2.0; });
      return { act: 'checkin', world: 'beach', msg: '✨ 學和綾點起落日沙灘仙女棒，畫出閃亮金色火花囉！', sfx: 'chime' };
    }
    if (k === 'blanket' || k === 'bench' || k === 'bikes' || k === 'kiosk') {
      st.act = { k, t: 0 };
      const msgs = {
        blanket: '🧺 學和綾坐在波西米亞野餐毯上彈木吉他看落日海景 🎸',
        bench: '🌇 兩人坐在海堤長椅吹海風，看金色夕陽慢慢沉進海平面',
        bikes: '🏍️ 學的 CB350 RS 跟綾的牛仔女孩 EZZY 500 停在落日海濱公路超帥氣！',
        kiosk: '🍹 在鎌倉海景咖啡木亭點了兩杯落日蜜桃氣泡飲配海鹽冰淇淋！'
      };
      const hp = k === 'blanket' ? [blPos.x, 1.4, blPos.z] : k === 'bench' ? [benchPos.x, 2.8, benchPos.z] : k === 'kiosk' ? [kioskPos.x, 3.2, kioskPos.z] : [bikePadPos.x, 2.8, bikePadPos.z];
      host.hearts(hp[0], hp[1], hp[2], 3);
      return { msg: msgs[k], sfx: 'tap' };
    }
    return null;
  }

  function tick(dt, people, pets, phase, wx, drawerMode, follow) {
    st.now += dt;
    if (phase !== st.phase) applyEnv(phase, wx);
    const now = st.now;

    // 動態海面波紋＋夕陽反光＋柔和海浪＋搖曳椰葉
    oceanTex.offset.x = (oceanTex.offset.x - dt * .022) % 1;
    oceanTex.offset.y = Math.sin(now * .45) * .04;
    clouds.rotation.y += dt * .005;
    sunPathStrips.forEach(sm => {
      const s = .88 + Math.sin(now * 2.2 + sm.userData.ph) * .16;
      sm.scale.set(s, 1, 1);
    });
    waves.forEach(wg => {
      const f = (now * .28 + wg.userData.ph) % 1;
      wg.position.z = 9.0 - f * 4.4;
      wg.material.opacity = Math.sin(f * Math.PI) * .68;
    });
    palms.forEach(p => {
      p.crown.rotation.z = Math.sin(now * 1.4 + p.ph) * .055;
      p.crown.rotation.x = Math.cos(now * 1.1 + p.ph) * .035;
    });
    gulls.forEach(g => {
      const u = g.userData; u.a += dt * u.spd;
      g.position.set(-14 + Math.cos(u.a) * u.r, u.y + Math.sin(now * 1.8 + u.ph) * .55, 22 + Math.sin(u.a) * u.r * .55);
      g.rotation.y = -u.a;
      const fl = Math.sin(now * 5.2 + u.ph) * .45;
      u.wL.rotation.z = fl; u.wR.rotation.z = -fl;
    });
    if (spBeacon.visible) {
      spBeacon.position.y = 1.18 + Math.sin(now * 3.4) * .12;
      spBeacon.rotation.y += dt * 2.4;
      const rs = 1 + Math.sin(now * 4) * .12;
      spRing.scale.set(rs, rs, 1);
    }

    // 活動互動或自由海灘散步
    if (st.act) {
      st.act.t += dt;
      if (st.act.k === 'sparkler') {
        st.act.burstT += dt;
        const _handV = new T.Vector3(), _upV = new T.Vector3(0, 1, 0);
        const _dirV = new T.Vector3(), _qW = new T.Quaternion();
        people.forEach((p, idx) => {
          // 兩人並肩站在仙女棒沙灘，自然微側身面向鏡頭與彼此（學在左側用右手、綾在右側用左手，兩人一起在空中畫出對稱 8 字流光愛心！）
          const tx = spPos.x + (idx === 0 ? -.42 : .42);
          const tz = spPos.z + (idx === 0 ? .58 : -.46);
          const dWalk = Math.hypot(tx - p.g.position.x, tz - p.g.position.z);
          const targetFace = idx === 0 ? 1.24 : 1.72;
          if (dWalk > .18 && st.act.t < 2.2) {
            const spd = 2.0;
            p.g.position.x += (tx - p.g.position.x) / dWalk * Math.min(dWalk, spd * dt);
            p.g.position.z += (tz - p.g.position.z) / dWalk * Math.min(dWalk, spd * dt);
            p.g.position.y = sandY(p.g.position.x, p.g.position.z);
            const fa = Math.atan2(tx - p.g.position.x, tz - p.g.position.z);
            let df = fa - p.g.rotation.y; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
            p.g.rotation.y += df * Math.min(1, dt * 8);
            const wt = now * 9;
            p.legs[0].rotation.x = Math.sin(wt) * .45; p.legs[1].rotation.x = -Math.sin(wt) * .45;
            p.arms[0].rotation.set(-Math.sin(wt) * .5, 0, -.12); p.arms[1].rotation.set(Math.sin(wt) * .5, 0, .12);
            p.b.position.y = Math.abs(Math.sin(wt)) * .05; p.b.rotation.set(0, 0, 0);
            if (p.actor) p.actor.pose();
            sparkWands[idx].g.visible = false;
            return;
          }
          p.g.position.set(tx, sandY(tx, tz), tz);
          let df = targetFace - p.g.rotation.y; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          p.g.rotation.y += df * Math.min(1, dt * 7);

          // 柔順流暢的 8 字流光手勢＋身體輕晃＋抬頭凝望星火！
          const ph = now * 2.5 + idx * 1.1;
          const figX = Math.sin(ph);           // 左右揮動
          const figY = Math.sin(ph * 2) * .55; // 上下交織成 8 字弧線
          const useL = idx === 1;
          const holdArm = p.arms[useL ? 0 : 1];
          const freeArm = p.arms[useL ? 1 : 0];
          const sideSign = useL ? -1 : 1;

          // 輕快站姿與柔和身體律動
          p.b.position.y = Math.abs(Math.sin(ph)) * .028;
          p.b.rotation.set(-.05 + figY * .04, figX * .08, -figX * .065);
          p.legs[0].rotation.set(.04, 0, -.03);
          p.legs[1].rotation.set(-.04, 0, .03);
          // 握仙女棒的手臂：向前上方自然伸展並畫出優美 8 字光弧
          holdArm.rotation.set(-1.34 + figY * .34, 0, sideSign * (.18 + figX * .36));
          // 另一隻手開心地微舉在胸前／臉頰旁
          freeArm.rotation.set(-.58 + Math.sin(ph * 1.5) * .08, 0, -sideSign * (.26 + Math.cos(ph) * .06));
          // 頭部隨著星火弧線輕輕轉動與微笑歪頭
          p.hd.rotation.set(-.12 + figY * .12, -sideSign * .1 + figX * .18, -figX * .07);
          if (p.actor) p.actor.pose();

          // 精準鎖定在真實手掌骨骼 world 座標上（零懸空、零脫手！）
          const w = sparkWands[idx];
          w.g.visible = true;
          p.g.updateMatrixWorld(true);
          const gotHand = p.actor && p.actor.handWorld && p.actor.handWorld(useL ? 'L' : 'R', _handV);
          if (!gotHand) {
            _handV.set(sideSign * .28, 1.02 - figY * .14, .44).applyAxisAngle(_upV, p.g.rotation.y).add(p.g.position);
          }
          w.g.position.copy(_handV);
          // 仙女棒自然順著手臂向前上方延伸（保持在臉龐前方揮舞不擋笑臉！）
          _dirV.set(sideSign * (.14 + figX * .34), .68 + figY * .28, 1.08).normalize().applyAxisAngle(_upV, p.g.rotation.y);
          _qW.setFromUnitVectors(_upV, _dirV);
          w.g.quaternion.copy(_qW);

          // 星芒高頻旋轉閃爍＋暖光打亮臉龐
          w.rays.rotation.set(now * 11 + idx, now * 15, now * 9);
          const pulse = .85 + Math.sin(now * 34 + idx * 3) * .28;
          w.rays.scale.setScalar(pulse);
          const hs = .62 + Math.sin(now * 26 + idx) * .22;
          w.halo.scale.set(hs, hs, 1);
          w.pLight.intensity = 1.65 + Math.sin(now * 28 + idx) * .55;

          // 更新空中金色光繪殘影軌跡！
          w.g.updateMatrixWorld(true);
          w.tipPos.set(0, .56, 0); w.g.localToWorld(w.tipPos);
          w.trailT += dt;
          if (w.trailT > .042) {
            w.trailT = 0;
            const tr = w.trail[w.trailIdx];
            tr.pos.copy(w.tipPos);
            tr.life = 1.0;
            tr.s.position.copy(tr.pos);
            tr.s.visible = true;
            w.trailIdx = (w.trailIdx + 1) % w.trail.length;
          }
          w.trail.forEach(tr => {
            if (tr.life > 0) {
              tr.life = Math.max(0, tr.life - dt * 1.9);
              tr.s.material.opacity = tr.life * .72;
              const sc = .12 + tr.life * .22;
              tr.s.scale.set(sc, sc, 1);
              if (tr.life <= 0) tr.s.visible = false;
            }
          });
        });

        // 持續撒落細緻金橘星火粒子
        if (st.act.burstT > .22) {
          st.act.burstT = 0;
          sparkWands.forEach(w0 => {
            if (w0.g.visible && Math.random() < .85) {
              host.burst(w0.tipPos.x, w0.tipPos.y, w0.tipPos.z, 3, Math.random() > .35 ? '#FFE878' : '#FFA954');
            }
          });
        }
        if (st.act.t > 20) {
          st.act = null;
          hideWands();
          people.forEach(p => { p.hd.rotation.set(0, 0, 0); p.b.rotation.set(0, 0, 0); if (p.actor) p.actor.pose(); });
        }
      } else if (st.act.k === 'blanket') {
        hideWands();
        people.forEach((p, idx) => {
          const loc = new T.Vector3(idx === 0 ? -.52 : .52, .05, .1);
          blG.localToWorld(loc);
          p.g.position.copy(loc); p.g.rotation.y = .85; p.hd.rotation.set(0, 0, 0);
          sitPose(p, -.22);
        });
        if (st.act.t > 12) st.act = null;
      } else if (st.act.k === 'bench') {
        hideWands();
        people.forEach((p, idx) => {
          p.g.position.set(benchPos.x + (idx === 0 ? -.46 : .46), 1.66, benchPos.z + .04);
          p.g.rotation.y = .15; p.hd.rotation.set(0, 0, 0);
          sitPose(p, -.14);
        });
        if (st.act.t > 12) st.act = null;
      } else if (st.act.k === 'bikes' || st.act.k === 'kiosk') {
        hideWands();
        const cx = st.act.k === 'bikes' ? bikePadPos.x : kioskPos.x + .6;
        const cz = st.act.k === 'bikes' ? -3.7 : -3.85;
        people.forEach((p, idx) => {
          p.g.position.set(cx + (idx === 0 ? -.65 : .65), 1.66, cz);
          p.g.rotation.y = 1.1; p.hd.rotation.set(0, 0, 0);
          p.b.position.y = 0; p.b.rotation.set(0, 0, 0);
          p.legs[0].rotation.set(0, 0, 0); p.legs[1].rotation.set(0, 0, 0);
          p.arms[0].rotation.set(0, 0, -.12); p.arms[1].rotation.set(-.55, 0, .2);
          if (p.actor) p.actor.pose();
        });
        if (st.act.t > 10) st.act = null;
      }
    } else {
      hideWands();
      people.forEach(p => {
        const ps = st.pState[p.k]; if (!ps) return;
        p.umb.visible = false;
        const hold = drawerMode && follow === p.k;
        if (ps.waveT > 0) ps.waveT = Math.max(0, ps.waveT - dt);
        if (hold || ps.stay > 0) {
          if (!hold) ps.stay -= dt;
          p.b.position.y = Math.sin(now * 2.2) * .018; p.b.rotation.set(0, 0, 0);
          p.legs[0].rotation.x *= .85; p.legs[1].rotation.x *= .85;
          p.arms[0].rotation.set(0, 0, -.12);
          p.arms[1].rotation.set(ps.waveT > 0 ? -2.2 + Math.sin(now * 11) * .3 : 0, 0, ps.waveT > 0 ? .3 : .12);
          if (p.actor) p.actor.pose();
        } else {
          const dx = ps.tx - p.g.position.x, dz = ps.tz - p.g.position.z, d = Math.hypot(dx, dz);
          if (d < .32) {
            const nxt = pickSand(); ps.tx = nxt.x; ps.tz = nxt.z; ps.stay = 3 + Math.random() * 3.5;
          } else {
            const spd = 1.12;
            p.g.position.x += dx / d * spd * dt;
            p.g.position.z += dz / d * spd * dt;
            const fa = Math.atan2(dx, dz);
            let df = fa - p.g.rotation.y; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
            p.g.rotation.y += df * Math.min(1, dt * 6);
            ps.walkT += dt * 7;
            const sw = Math.sin(ps.walkT) * .48;
            p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw;
            p.arms[0].rotation.set(-sw * .6, 0, -.12); p.arms[1].rotation.set(sw * .6, 0, .12);
            p.b.position.y = Math.abs(Math.sin(ps.walkT)) * .05;
            if (p.actor) p.actor.pose();
          }
        }
        p.g.position.y = sandY(p.g.position.x, p.g.position.z);
      });
    }

    // 三隻毛孩在黃金沙灘奔跑追浪
    pets.forEach(p => {
      const qs = st.petState[p.k]; if (!qs) return;
      if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
      if (p.happyT > 0) p.happyT = Math.max(0, p.happyT - dt);
      const hold = drawerMode && follow === p.k;
      let walking = false;
      if (hold || qs.wait > 0) {
        if (!hold) qs.wait -= dt;
      } else {
        const dx = qs.tx - p.spr.position.x, dz = qs.tz - p.spr.position.z, d = Math.hypot(dx, dz);
        if (d < .32) {
          const nxt = pickSand(); qs.tx = nxt.x; qs.tz = nxt.z; qs.wait = 1.8 + Math.random() * 2.8;
        } else {
          walking = true;
          const spd = 1.38;
          p.spr.position.x += dx / d * spd * dt;
          p.spr.position.z += dz / d * spd * dt;
          const fa = Math.atan2(dx, dz);
          let df = fa - p.spr.rotation.y; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          p.spr.rotation.y += df * Math.min(1, dt * 7);
          qs.walkT += dt * 9;
        }
      }
      const gy = sandY(p.spr.position.x, p.spr.position.z);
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

  function wavePerson(k) { const ps = st.pState[k]; if (ps) { ps.stay = 4; ps.waveT = 1.4; } st.act = null; }
  function setActivityState(s) {
    if (!s) return;
    st.checkedIn = !!s.beachDone;
    spBeacon.visible = !st.checkedIn;
    spRing.visible = !st.checkedIn;
  }
  function spotView(id) {
    if (id === 'sparkler') return { x: spPos.x, z: spPos.z + .05, r: 6.4, a: 1.48, e: .20 };
    if (id === 'bikes') return { x: bikePadPos.x, z: bikePadPos.z - .3, r: 6.8, a: Math.PI - .52, e: .22 };
    if (id === 'kiosk') return { x: kioskPos.x + .4, z: kioskPos.z + .2, r: 8.8, a: .52, e: .24 };
    if (id === 'blanket') return { x: blPos.x, z: blPos.z, r: 8.6, a: .45, e: .28 };
    if (id === 'bench') return { x: benchPos.x, z: benchPos.z, r: 8.2, a: 1.62, e: .22 };
    return { x: -2.6, z: -.8, r: 17.6, a: 1.48, e: .22 };
  }

  return {
    scene, enter, leave, tick, targetAt, triggerAct, wavePerson, spotView, setActivityState,
    defaultView: () => ({ x: -2.6, z: -.8, r: 17.6, a: 1.48, e: .22 }),
    spots: [
      { id: '', e: '🌊', name: '落日全景' },
      { id: 'bikes', e: '🏍️', name: '公路雙機車' },
      { id: 'sparkler', e: '✨', name: '仙女棒沙灘' },
      { id: 'blanket', e: '🧺', name: '波西米亞野餐' },
      { id: 'kiosk', e: '🍹', name: '海景咖啡亭' },
      { id: 'bench', e: '🌇', name: '海堤長椅' }
    ]
  };
}
