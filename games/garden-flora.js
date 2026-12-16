/* ============================================================================
 * garden-flora.js — 記憶小森林「吉卜力繪本風」全 74 種 3D 花草與樹木建模引擎
 * - 涵蓋 SP 全部 42 種花草 × 成長階段 0–4 ＋ 全部 32 種樹木 × 成長階段 0–4 / 森林大樹 / 四季變色
 * - 花朵：真實雕塑曲面花瓣（杯狀、微捲、缺口、波浪）＋手繪水彩漸層花脈貼圖＋微透光感
 * - 樹木：有機彎曲水彩樹皮樹幹與柔和樹根＋吉卜力手繪水彩花葉簇卡面（單一合併幾何＋球面法線轉移）
 * - 與 garden3d.js 的 bake()、removePlant()、plantAppearance()、TREE_FORM 完全相容，手機輕量順跑
 * ============================================================================ */
(function(){
  var _T=null, texCache={}, matCache={}, geoCache={};

  function clamp01(v){return v<0?0:v>1?1:v;}
  function rnd(i){var x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}
  function spSeed(sp){var s=0;for(var i=0;i<sp.length;i++)s=(s*31+sp.charCodeAt(i))%997;return s||17;}
  function makeRng(seed){var s=(seed*9973+137)>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

  function hexCol(T,c){c.r=clamp01(c.r);c.g=clamp01(c.g);c.b=clamp01(c.b);return '#'+c.getHexString();}
  function shade(T,hex,f){var c=new T.Color(hex);c.multiplyScalar(f);return hexCol(T,c);}
  function mix(T,a,b,t){var c=new T.Color(a);c.lerp(new T.Color(b),clamp01(t));return hexCol(T,c);}
  function hsl(T,hex,dh,ds,dl){var c=new T.Color(hex);c.offsetHSL(dh||0,ds||0,dl||0);return hexCol(T,c);}

  var BARK={
    cherry:'#744E46',plum:'#5D443C',wintersweet:'#5F483E',peach:'#845F4C',apple:'#825F4B',persimmon:'#7A5A4A',
    orange:'#8D6D54',lemon:'#907058',kumquat:'#8D6D54',pomelo:'#876A52',maple:'#7C6254',ginkgo:'#8E7A66',
    pine:'#76503E',cypress:'#864E38',baldcypress:'#885740',kapok:'#8D7F72',flame:'#917460',jacaranda:'#8D7360',
    trumpet:'#8C725D',tung:'#89715E',fringe:'#8C7664',goldshower:'#82644F',wisteria:'#7B5E4B',willow:'#786250',
    mango:'#765A47',lychee:'#745846',chestnut:'#725745',osmanthus:'#7C6250',holly:'#665246',bougain:'#745440'
  };

  /* ── 1. 手繪水彩風格紋理（高複用快取） ── */
  function petalTex(T,c1,c2,c3,vein,tipGlow){
    var key='pt:'+c1+':'+c2+':'+c3+':'+(vein||'')+':'+(tipGlow||'');
    if(texCache[key])return texCache[key];
    var c=document.createElement('canvas');c.width=128;c.height=128;
    var ctx=c.getContext('2d');
    var g=ctx.createLinearGradient(0,128,0,0);
    g.addColorStop(0,c1);g.addColorStop(.45,c2);g.addColorStop(1,c3);
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    ctx.strokeStyle=vein||'rgba(255,255,255,0.22)';ctx.lineWidth=1.5;
    for(var i=-3;i<=3;i++){
      ctx.beginPath();ctx.moveTo(64+i*4,128);ctx.quadraticCurveTo(64+i*12,64,64+i*18,5);ctx.stroke();
    }
    if(tipGlow){
      var rg=ctx.createRadialGradient(64,20,4,64,20,62);
      rg.addColorStop(0,tipGlow);rg.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=rg;ctx.fillRect(0,0,128,128);
    }
    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
    return texCache[key]=tex;
  }

  function barkTex(T,baseHex){
    var key='bark:'+baseHex;
    if(texCache[key])return texCache[key];
    var dark=shade(T,baseHex,.72), light=mix(T,baseHex,'#DFCBB8',.22);
    var c=document.createElement('canvas');c.width=128;c.height=128;
    var ctx=c.getContext('2d'), rand=makeRng(spSeed(baseHex));
    ctx.fillStyle=light;ctx.fillRect(0,0,128,128);
    for(var i=0;i<44;i++){
      ctx.fillStyle=i%3===0?dark:'rgba(56,36,28,0.26)';
      ctx.globalAlpha=.28+rand()*.28;
      var x=rand()*128,y=rand()*128,w=2+rand()*6,h=18+rand()*46;
      ctx.fillRect(x,y,w,h);
    }
    ctx.globalAlpha=.18;ctx.fillStyle='#FFF2E6';
    for(var j=0;j<18;j++)ctx.fillRect(rand()*116,rand()*128,6+rand()*10,1.5);
    ctx.globalAlpha=1;
    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,3);
    return texCache[key]=tex;
  }

  function sunflowerDiskTex(T){
    if(texCache.sfdisk)return texCache.sfdisk;
    var c=document.createElement('canvas');c.width=256;c.height=256;
    var ctx=c.getContext('2d');
    var g=ctx.createRadialGradient(128,128,10,128,128,126);
    g.addColorStop(0,'#4B2C18');g.addColorStop(.55,'#6B4022');g.addColorStop(.82,'#965928');g.addColorStop(1,'#DC922A');
    ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
    for(var i=0;i<260;i++){
      var a=i*2.39996,r=Math.sqrt(i/260)*118,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,t=r/118;
      ctx.fillStyle=t>.78?'#F5BE3F':t>.54?'#A1642A':'#3D2212';
      ctx.beginPath();ctx.arc(x,y,3.2+t*1.4,0,Math.PI*2);ctx.fill();
    }
    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    return texCache.sfdisk=tex;
  }

  function watermelonTex(T,baseHex){
    var key='wm:'+baseHex;if(texCache[key])return texCache[key];
    var c=document.createElement('canvas');c.width=256;c.height=128;
    var ctx=c.getContext('2d');
    ctx.fillStyle=mix(T,baseHex,'#96D276',.35);ctx.fillRect(0,0,256,128);
    ctx.fillStyle='#24592C';
    for(var s=0;s<8;s++){
      var cx=s*32+16;ctx.beginPath();
      for(var y=0;y<=128;y+=8){var w=5+Math.sin(y*.25+s)*3;ctx.lineTo(cx-w,y);}
      for(var y2=128;y2>=0;y2-=8){var w2=5+Math.cos(y2*.25+s)*3;ctx.lineTo(cx+w2,y2);}
      ctx.closePath();ctx.fill();
    }
    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;
    return texCache[key]=tex;
  }

  function dandelionFluffTex(T){
    if(texCache.dfluff)return texCache.dfluff;
    var c=document.createElement('canvas');c.width=128;c.height=128;
    var ctx=c.getContext('2d');ctx.clearRect(0,0,128,128);
    var rg=ctx.createRadialGradient(64,64,8,64,64,62);
    rg.addColorStop(0,'rgba(255,254,248,0.95)');rg.addColorStop(.55,'rgba(255,253,245,0.75)');
    rg.addColorStop(.85,'rgba(255,252,240,0.28)');rg.addColorStop(1,'rgba(255,252,240,0)');
    ctx.fillStyle=rg;ctx.beginPath();ctx.arc(64,64,62,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.85)';ctx.lineWidth=1.4;
    for(var i=0;i<24;i++){
      var a=(i/24)*Math.PI*2;
      ctx.beginPath();ctx.moveTo(64+Math.cos(a)*12,64+Math.sin(a)*12);
      ctx.lineTo(64+Math.cos(a)*58,64+Math.sin(a)*58);ctx.stroke();
    }
    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    return texCache.dfluff=tex;
  }

  /**
   * 動態手繪水彩葉簇／花簇貼圖 (320x320，高顏值又省手機記憶體)
   * kind: 'sakura' | 'blossom' | 'maple' | 'ginkgo' | 'foliage' | 'pine' | 'drape' | 'willow' | 'bamboo' | 'plume'
   */
  function clusterTex(T,kind,cMain,cAcc){
    var key='cl:'+kind+':'+cMain+':'+(cAcc||'');
    if(texCache[key])return texCache[key];
    var W=320, c=document.createElement('canvas');c.width=W;c.height=W;
    var ctx=c.getContext('2d'), rand=makeRng(spSeed(key));
    ctx.clearRect(0,0,W,W);
    var cx=W/2, cy=W/2, S=W/512;

    if(kind==='sakura'||kind==='blossom'){
      var hi=mix(T,cMain,'#FFFFFF',.55), mid=cMain, heart=cAcc||shade(T,cMain,.78);
      var cols=[hi,mix(T,cMain,'#FFFFFF',.28),mid,mix(T,mid,heart,.35),hi];
      var pts=[];
      for(var i=0;i<22;i++){
        var a=i*2.39996, r=Math.sqrt((i+.35)/22)*184*S;
        pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r, (34+rand()*18)*S, rand()*Math.PI*2]);
      }
      // 柔和底花影
      pts.forEach(function(q){
        ctx.fillStyle=mix(T,mid,heart,.35);
        ctx.beginPath();ctx.arc(q[0],q[1],q[2]*.84,0,Math.PI*2);ctx.fill();
      });
      pts.forEach(function(q,idx){
        ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(q[3]);
        var col=cols[idx%cols.length], sz=q[2];
        for(var p=0;p<5;p++){
          ctx.save();ctx.rotate((p/5)*Math.PI*2);
          var pg=ctx.createLinearGradient(0,0,0,-sz);
          pg.addColorStop(0,heart);pg.addColorStop(.38,col);pg.addColorStop(1,'#FFFDFD');
          ctx.fillStyle=pg;ctx.beginPath();ctx.moveTo(0,0);
          ctx.bezierCurveTo(-sz*.46,-sz*.35,-sz*.48,-sz*.92,-sz*.12,-sz);
          if(kind==='sakura')ctx.lineTo(0,-sz*.84);else ctx.quadraticCurveTo(0,-sz*1.04,sz*.12,-sz);
          ctx.lineTo(sz*.12,-sz);
          ctx.bezierCurveTo(sz*.48,-sz*.92,sz*.46,-sz*.35,0,0);ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle=heart;ctx.beginPath();ctx.arc(0,0,sz*.14,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#FFE896';
        for(var k=0;k<5;k++){var ka=(k/5)*Math.PI*2;ctx.beginPath();ctx.arc(Math.cos(ka)*sz*.2,Math.sin(ka)*sz*.2,sz*.055,0,Math.PI*2);ctx.fill();}
        ctx.restore();
      });
    }else if(kind==='maple'){
      var isAutumn=cAcc==='autumn';
      var pals=isAutumn
        ?[['#B82D26','#E45234'],['#D2402A','#F27A3A'],['#E2602C','#F7AA42'],['#A82626','#DA4A3A'],['#EC8E36','#FAD05C']]
        :[[shade(T,cMain,.74),cMain],[shade(T,cMain,.84),mix(T,cMain,'#D8F296',.28)],[shade(T,cMain,.78),mix(T,cMain,'#FFFFFF',.18)]];
      var lobes=[[-.78,.25],[-.45,.18],[-.95,-.25],[-.42,-.22],[-.52,-.82],[-.18,-.42],[0,-1.05],[.18,-.42],[.52,-.82],[.42,-.22],[.95,-.25],[.45,.18],[.78,.25],[0,.42]];
      for(var i2=0;i2<20;i2++){
        var a2=i2*2.39996,r2=Math.sqrt((i2+.32)/20)*176*S,x2=cx+Math.cos(a2)*r2,y2=cy+Math.sin(a2)*r2,sz2=(44+rand()*18)*S;
        var pl=pals[i2%pals.length];
        ctx.save();ctx.translate(x2,y2);ctx.rotate(rand()*Math.PI*2);
        var lg=ctx.createRadialGradient(0,6*S,3*S,0,-sz2*.2,sz2);
        lg.addColorStop(0,pl[0]);lg.addColorStop(1,pl[1]);ctx.fillStyle=lg;
        ctx.beginPath();ctx.moveTo(0,sz2*.42);
        lobes.forEach(function(lb){ctx.lineTo(lb[0]*sz2,lb[1]*sz2);});ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(255,232,175,0.3)';ctx.lineWidth=1.4;
        [[0,-.84],[-.72,-.22],[.72,-.22]].forEach(function(v){ctx.beginPath();ctx.moveTo(0,sz2*.26);ctx.lineTo(v[0]*sz2,v[1]*sz2);ctx.stroke();});
        ctx.restore();
      }
    }else if(kind==='ginkgo'){
      var gBase=shade(T,cMain,.78),gHi=mix(T,cMain,'#FFF8C2',.52);
      var gCols=[cMain,mix(T,cMain,gHi,.35),shade(T,cMain,.9),gHi];
      for(var i3=0;i3<26;i3++){
        var a3=i3*2.39996,r3=Math.sqrt((i3+.28)/26)*182*S,x3=cx+Math.cos(a3)*r3,y3=cy+Math.sin(a3)*r3,sz3=(40+rand()*18)*S;
        ctx.save();ctx.translate(x3,y3);ctx.rotate(rand()*Math.PI*2);
        var gg=ctx.createLinearGradient(0,sz3*.4,0,-sz3);
        gg.addColorStop(0,gBase);gg.addColorStop(.38,gCols[i3%gCols.length]);gg.addColorStop(1,gHi);
        ctx.fillStyle=gg;ctx.beginPath();ctx.moveTo(0,sz3*.38);
        ctx.bezierCurveTo(-sz3*.86,-sz3*.15,-sz3*.96,-sz3*.85,-sz3*.08,-sz3*.96);
        ctx.lineTo(0,-sz3*.72);ctx.lineTo(sz3*.08,-sz3*.96);
        ctx.bezierCurveTo(sz3*.96,-sz3*.85,sz3*.86,-sz3*.15,0,sz3*.38);ctx.fill();
        ctx.restore();
      }
    }else if(kind==='pine'){
      // 層次感手繪針葉扇束（松樹、紅檜、落羽松）
      var pDk=shade(T,cMain,.72),pLt=mix(T,cMain,'#EBF7C8',.32);
      for(var i4=0;i4<30;i4++){
        var a4=i4*2.39996,r4=Math.sqrt((i4+.25)/30)*176*S,x4=cx+Math.cos(a4)*r4,y4=cy+Math.sin(a4)*r4,sz4=(38+rand()*16)*S;
        ctx.save();ctx.translate(x4,y4);ctx.rotate(rand()*Math.PI*2);
        for(var n=0;n<7;n++){
          var na=(n-3)*.34;
          ctx.strokeStyle=n%2?pLt:(i4%3?cMain:pDk);ctx.lineWidth=4.5*S;ctx.lineCap='round';
          ctx.beginPath();ctx.moveTo(0,sz4*.35);ctx.lineTo(Math.sin(na)*sz4,-Math.cos(na)*sz4);ctx.stroke();
        }
        ctx.restore();
      }
    }else if(kind==='drape'){
      // 垂墜花簾（紫藤／阿勃勒）：上濃→中亮→下淡花苞
      var dTop=shade(T,cMain,.78),dMid=cMain,dBot=mix(T,cMain,'#FFFFFF',.58);
      var dCols=[dTop,dMid,mix(T,dMid,dBot,.45),dBot,'#FFFDF8'];
      ctx.strokeStyle='#6C8D54';ctx.lineWidth=3.5;
      ctx.beginPath();ctx.moveTo(cx,14*S);ctx.lineTo(cx,485*S);ctx.stroke();
      for(var i5=0;i5<34;i5++){
        var t5=i5/33,y5=(38+t5*435)*S,sp5=(1-t5*.72)*86*S,x5=cx+(rand()-.5)*2*sp5,sz5=((1-t5*.45)*34+12)*S;
        var ci=Math.min(dCols.length-1,Math.floor(t5*dCols.length));
        ctx.save();ctx.translate(x5,y5);ctx.rotate((rand()-.5)*.7);
        var wg=ctx.createRadialGradient(0,-sz5*.2,1,0,0,sz5);
        wg.addColorStop(0,'#FFFDFC');wg.addColorStop(.45,dCols[ci]);wg.addColorStop(1,dCols[Math.max(0,ci-1)]);
        ctx.fillStyle=wg;ctx.beginPath();ctx.ellipse(0,0,sz5*.72,sz5*.92,0,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }else if(kind==='willow'){
      // 垂柳柔綠細葉簾
      var wDk=shade(T,cMain,.8),wLt=mix(T,cMain,'#E8F7B5',.35);
      ctx.strokeStyle=wDk;ctx.lineWidth=2.6;
      ctx.beginPath();ctx.moveTo(cx,10*S);ctx.quadraticCurveTo(cx+18*S,cy,cx+8*S,496*S);ctx.stroke();
      for(var i6=0;i6<24;i6++){
        var t6=i6/23,y6=(28+t6*452)*S,sd6=i6%2?1:-1,lx6=cx+10*S*Math.sin(t6*Math.PI);
        ctx.save();ctx.translate(lx6,y6);ctx.rotate(sd6*(.45+.25*rand()));
        ctx.fillStyle=i6%3?cMain:wLt;
        ctx.beginPath();ctx.ellipse(sd6*24*S,0,28*S,8*S,0,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }else if(kind==='bamboo'){
      // 飄逸修長竹葉簇
      var bDk=shade(T,cMain,.78),bLt=mix(T,cMain,'#E2F5A8',.35);
      for(var i7=0;i7<14;i7++){
        var a7=-1.3+(i7/13)*2.6,len7=(120+rand()*75)*S;
        ctx.save();ctx.translate(cx,cy+60*S);ctx.rotate(a7);
        ctx.fillStyle=i7%3===0?bLt:i7%2?cMain:bDk;
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.quadraticCurveTo(-18*S,-len7*.48,0,-len7);
        ctx.quadraticCurveTo(18*S,-len7*.48,0,0);ctx.fill();
        ctx.restore();
      }
    }else if(kind==='plume'){
      // 芒草羽毛狀銀白穗
      var p1=cMain||'#EDE3D2',p2='#FFFDF8';
      ctx.strokeStyle='#C9BEA8';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(cx,W-12*S);ctx.quadraticCurveTo(cx+18*S,cy,cx+46*S,26*S);ctx.stroke();
      for(var i8=0;i8<42;i8++){
        var t8=i8/41,py=W*(.88-t8*.82),px=cx+Math.pow(t8,1.3)*44*S,sd8=i8%2?1:-1,fl=(1-t8*.55)*68*S;
        ctx.strokeStyle=i8%2?p2:p1;ctx.lineWidth=3.4*S;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px+sd8*fl*.5,py-fl*.25,px+sd8*fl,py-fl*.72);ctx.stroke();
      }
    }else{
      // 預設：吉卜力風飽滿水彩綠葉簇（橘子、蘋果、檸檬、芒果等所有常綠與果樹）
      var fDk=shade(T,cMain,.72),fMd=cMain,fLt=mix(T,cMain,'#E5F7B0',.42);
      var fCols=[fMd,mix(T,fMd,fLt,.4),fLt,shade(T,fMd,.86),mix(T,fMd,fLt,.6)];
      for(var i9=0;i9<28;i9++){
        var a9=i9*2.39996,r9=Math.sqrt((i9+.24)/28)*184*S,x9=cx+Math.cos(a9)*r9,y9=cy+Math.sin(a9)*r9,sz9=(36+rand()*20)*S;
        ctx.save();ctx.translate(x9,y9);ctx.rotate(rand()*Math.PI*2);
        var flg=ctx.createLinearGradient(0,sz9*.5,0,-sz9*.8);
        flg.addColorStop(0,fDk);flg.addColorStop(.52,fCols[i9%fCols.length]);flg.addColorStop(1,fLt);
        ctx.fillStyle=flg;ctx.beginPath();ctx.moveTo(0,sz9*.65);
        ctx.bezierCurveTo(-sz9*.68,sz9*.25,-sz9*.65,-sz9*.55,0,-sz9*.9);
        ctx.bezierCurveTo(sz9*.65,-sz9*.55,sz9*.68,sz9*.25,0,sz9*.65);ctx.fill();
        ctx.strokeStyle='rgba(240,255,205,0.28)';ctx.lineWidth=1.3;
        ctx.beginPath();ctx.moveTo(0,sz9*.48);ctx.lineTo(0,-sz9*.62);ctx.stroke();
        ctx.restore();
      }
    }

    var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;tex.needsUpdate=true;
    return texCache[key]=tex;
  }

  /* ── 2. 材質快取（保留陽光柔光與透亮感） ── */
  function stdMat(T,color,opts){
    opts=opts||{};
    var k='sm:'+color+':'+(opts.rough||.75)+':'+(opts.em||'')+':'+(opts.ei||0)+':'+(opts.dbl?1:0)+':'+(opts.at||0)+':'+(opts.texKey||'');
    if(matCache[k])return matCache[k];
    var cfg={
      color:new T.Color(color),
      roughness:opts.rough==null?.76:opts.rough,
      metalness:opts.metal||0,
      side:opts.dbl?T.DoubleSide:T.FrontSide
    };
    if(opts.map)cfg.map=opts.map;
    if(opts.at){cfg.alphaTest=opts.at;cfg.transparent=false;}
    if(opts.trans){cfg.transparent=true;cfg.opacity=opts.op==null?.9:opts.op;cfg.depthWrite=false;}
    if(opts.em){cfg.emissive=new T.Color(opts.em);cfg.emissiveIntensity=opts.ei||.18;}
    return matCache[k]=new T.MeshStandardMaterial(cfg);
  }

  function petalMat(T,c1,c2,c3,emHex,ei){
    var tex=petalTex(T,c1,c2,c3,null,'rgba(255,255,255,0.26)');
    return stdMat(T,'#FFFFFF',{map:tex,texKey:'p_'+c1+'_'+c2+'_'+c3,rough:.52,em:emHex||c2,ei:ei==null?.20:ei,dbl:true});
  }

  function leafMat(T,leafHex,stemHex){
    var dk=shade(T,stemHex||leafHex,.78), lt=mix(T,leafHex,'#E2F5A8',.34);
    var tex=petalTex(T,dk,leafHex,lt,'rgba(235,255,195,0.32)');
    return stdMat(T,'#FFFFFF',{map:tex,texKey:'l_'+dk+'_'+leafHex,rough:.64,em:leafHex,ei:.12,dbl:true});
  }

  function barkMat(T,hex){
    return stdMat(T,'#FFFFFF',{map:barkTex(T,hex),texKey:'b_'+hex,rough:.92});
  }

  /* ── 3. 真實雕塑幾何體快取 ── */
  function petalGeo(T,cfg){
    var key='pg:'+JSON.stringify(cfg);
    if(geoCache[key])return geoCache[key];
    var len=cfg.l||.26, wid=cfg.w||.13, cup=cfg.cup||0, arch=cfg.arch||.04, pinch=cfg.pinch==null?.2:cfg.pinch;
    var notch=cfg.notch||0, wa=cfg.wa||.55, su=cfg.su||6, sv=cfg.sv||8;
    var pos=[],uvs=[],idx=[];
    for(var iv=0;iv<=sv;iv++){
      var v=iv/sv, wp;
      if(v<wa)wp=.14+.86*Math.sin((v/wa)*Math.PI*.5);
      else{var k=(v-wa)/(1-wa);wp=Math.cos(k*Math.PI*.5)*(1-pinch)+pinch*(1-k*k);}
      for(var iu=0;iu<=su;iu++){
        var u=iu/su, s=(u-.5)*2;
        var x=s*(wid*.5)*wp;
        var np=notch*Math.pow(v,5)*Math.exp(-s*s*9);
        var y=(v-np)*len;
        var z=(s*s)*cup*Math.sin(v*Math.PI)+Math.pow(v,1.8)*arch;
        pos.push(x,y,z);uvs.push(u,v);
      }
    }
    for(var iv2=0;iv2<sv;iv2++)for(var iu2=0;iu2<su;iu2++){
      var a=iv2*(su+1)+iu2,b=a+1,c=a+(su+1),d=c+1;
      idx.push(a,b,d,a,d,c);
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(idx);g.computeVertexNormals();
    return geoCache[key]=g;
  }

  function branchGeo(T,pts,r0,r1,segs,rSegs,flare){
    segs=segs||10;rSegs=rSegs||7;
    var curve=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}));
    var frames=curve.computeFrenetFrames(segs,false);
    var pos=[],uvs=[],idx=[];
    for(var i=0;i<=segs;i++){
      var t=i/segs,ct=curve.getPointAt(t),N=frames.normals[i],B=frames.binormals[i];
      var fl=(flare&&t<.2)?Math.pow(1-t/.2,2)*r0*.42:0;
      var r=r0*(1-t)+r1*t+fl;
      for(var j=0;j<=rSegs;j++){
        var a=(j/rSegs)*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
        pos.push(ct.x+(N.x*ca+B.x*sa)*r,ct.y+(N.y*ca+B.y*sa)*r,ct.z+(N.z*ca+B.z*sa)*r);
        uvs.push(j/rSegs,t*2);
      }
    }
    for(var i2=0;i2<segs;i2++)for(var j2=0;j2<rSegs;j2++){
      var a2=i2*(rSegs+1)+j2,b2=a2+1,c2=a2+(rSegs+1),d2=c2+1;
      idx.push(a2,c2,b2,b2,c2,d2);
    }
    var g=new T.BufferGeometry();g.userData.gardenMerged=true;
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(idx);g.computeVertexNormals();
    return g;
  }

  function bellGeo(T){
    if(geoCache.bell)return geoCache.bell;
    var pts=[[0.001,0],[0.032,-0.006],[0.055,-0.03],[0.062,-0.072],[0.072,-0.105]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,14);g.computeVertexNormals();
    return geoCache.bell=g;
  }

  function trumpetCupGeo(T){
    if(geoCache.tcup)return geoCache.tcup;
    var pts=[[0.002,0],[0.025,0.03],[0.048,0.11],[0.105,0.20],[0.165,0.25]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,16);g.computeVertexNormals();
    return geoCache.tcup=g;
  }

  function spatheGeo(T){
    if(geoCache.spathe)return geoCache.spathe;
    var pts=[[0.004,0],[0.03,0.04],[0.07,0.14],[0.13,0.25],[0.15,0.33],[0.11,0.38]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,14);
    var P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01(y/.38);
      P.setXYZ(i,x*(1-.2*t),y+(z<0?.12*t*t:-.06*t),z-(z<0?.08*t*t:0));
    }
    P.needsUpdate=true;g.computeVertexNormals();
    return geoCache.spathe=g;
  }

  function cactusGeo(T){
    if(geoCache.cactus)return geoCache.cactus;
    var g=new T.CylinderGeometry(1,1,1,16,4);
    var P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),rib=1+.1*Math.cos(8*a);
      P.setXYZ(i,x*rib,y,z*rib);
    }
    P.needsUpdate=true;g.computeVertexNormals();
    return geoCache.cactus=g;
  }

  function addM(parent,geo,mat,x,y,z){
    var m=new _T.Mesh(geo,mat);
    if(x||y||z)m.position.set(x||0,y||0,z||0);
    m.castShadow=true;m.receiveShadow=false;
    parent.add(m);return m;
  }

  /* ── 4. 吉卜力水彩雲朵樹冠（單一合併 BufferGeometry ＋ 球面法線轉移，零圓球！） ── */
  function buildCanopy(T,clusters,kind,cMain,cAcc,seed){
    var tex=clusterTex(T,kind,cMain,cAcc);
    var mat=stdMat(T,'#FFFFFF',{map:tex,texKey:'c_'+kind+'_'+cMain+'_'+(cAcc||''),rough:.72,em:cMain,ei:.22,dbl:true,at:.34});
    var center=new T.Vector3();
    clusters.forEach(function(c){center.x+=c.x;center.y+=c.y;center.z+=c.z;});
    if(clusters.length)center.divideScalar(clusters.length);
    center.y-=.3;

    var rand=makeRng(seed);
    var base=new T.PlaneGeometry(1,1,2,2),bp=base.attributes.position;
    for(var b=0;b<bp.count;b++){var bx=bp.getX(b),by=bp.getY(b);bp.setZ(b,-(bx*bx+by*by)*.32);}

    var pos=[],nor=[],uv=[],idx=[],vo=0;
    var tp=new T.Vector3(),tn=new T.Vector3(),m4=new T.Matrix4(),eu=new T.Euler(),qt=new T.Quaternion(),sc=new T.Vector3(),pv=new T.Vector3();

    clusters.forEach(function(cfg){
      var cards=cfg.cards||4;
      for(var k=0;k<cards;k++){
        var sz=cfg.r*(2.08+rand()*.34);
        pv.set(cfg.x+(rand()-.5)*cfg.r*.38,cfg.y+(rand()-.5)*cfg.r*.26,cfg.z+(rand()-.5)*cfg.r*.38);
        eu.set((rand()-.5)*1.0,(k/cards)*Math.PI+rand()*.52,(rand()-.5)*.76);
        qt.setFromEuler(eu);sc.set(sz,sz*(cfg.sy||.92),sz);m4.compose(pv,qt,sc);
        var pa=base.attributes.position,ua=base.attributes.uv,ia=base.index;
        for(var i=0;i<pa.count;i++){
          tp.fromBufferAttribute(pa,i).applyMatrix4(m4);pos.push(tp.x,tp.y,tp.z);
          tn.copy(tp).sub(center).normalize();tn.y=Math.max(tn.y,.06)+.44;tn.normalize();
          nor.push(tn.x,tn.y,tn.z);
          uv.push(ua.getX(i),ua.getY(i));
        }
        for(var j=0;j<ia.count;j++)idx.push(ia.getX(j)+vo);
        vo+=pa.count;
      }
    });
    base.dispose();

    var geo=new T.BufferGeometry();geo.userData.gardenMerged=true;
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeBoundingSphere();

    var mesh=new T.Mesh(geo,mat);
    mesh.castShadow=true;mesh.receiveShadow=false;
    mesh.userData.dyn=true; // 已預先合併成單一 Draw Call，直接跳過 bake()
    return mesh;
  }

  /* ── 5. 花朵共用莖葉工具 ── */
  function stemAndLeaves(T,g,S,o){
    var h=o.h||.85,bx=o.bx||.04,bz=o.bz||.03,r=o.r||.022;
    var sMat=stdMat(T,S.stem||'#5E9B4E',{rough:.76,em:S.stem||'#5E9B4E',ei:.08});
    var pts=[[0,0,0],[bx*.38,h*.5,bz*.38],[bx,h,bz]];
    addM(g,branchGeo(T,pts,r*1.12,r*.76,8,6,false),sMat);
    var lMat=leafMat(T,S.leaf||'#7AB55E',S.stem||'#558C46');
    var lGeo=petalGeo(T,{l:o.ll||.34,w:o.lw||.15,cup:-.02,arch:o.la||.09,pinch:.06,wa:.42,su:4,sv:6});
    var n=o.ln==null?2:o.ln;
    for(var i=0;i<n;i++){
      var a=(i/Math.max(1,n))*Math.PI*2+(o.lo||.5),t=(o.ly||.18)+(i/Math.max(1,n))*.3;
      var lf=addM(g,lGeo,lMat,bx*t*.5,h*t,bz*t*.5);
      lf.rotation.y=a;lf.rotation.x=.84+(i%2)*.14;
    }
    return new T.Vector3(bx,h,bz);
  }

  /* ── 6. 全 42 種花草雕塑建構器 ── */
  function buildFlower(T,sp,S,stage){
    var g=new T.Group(), R=S.like||sp;
    var fs=S.flowerScale||1, k=[0,0,.68,.86,1][stage];
    var c=S.c||'#F2A497', c2=S.c2||mix(T,c,'#FFFFFF',.34), cd=shade(T,c,.76), cl=mix(T,c,'#FFFFFF',.44);

    // 1. 鬱金香 / 仙客來 / 海芋
    if(sp==='calla'){
      var tipC=stemAndLeaves(T,g,S,{h:.92*k,bx:.05,bz:.03,r:.024,ln:3,ll:.42*k,lw:.2*k,ly:.08});
      if(stage===2){addM(g,new T.SphereGeometry(.065,10,8),petalMat(T,S.leaf,c,cl,c),tipC.x,tipC.y+.04,tipC.z);return g;}
      var hdC=new T.Group();hdC.position.copy(tipC);hdC.scale.setScalar((stage===3?.78:1)*fs);
      var spM=addM(g,spatheGeo(T),petalMat(T,'#EBF2D8',c,'#FFFFFF',c,.2),0,0,0);hdC.add(spM);
      addM(hdC,new T.CylinderGeometry(.016,.022,.22,8),stdMat(T,'#F5C842',{rough:.6,em:'#F5C842',ei:.25}),0,.13,0);
      g.add(hdC);return g;
    }
    if(sp==='tulip'||sp==='cyclamen'){
      var isCyc=sp==='cyclamen';
      var list=stage===2?[[0,0,.68,0,0,1]]:stage===3?[[-.14,.05,.72,-.05,.04,.9],[.12,-.04,.84,.04,-.03,1]]:
        [[0,0,.9,.04,.02,1.04],[-.2,.09,.74,-.07,.05,.9],[.19,-.07,.78,.06,-.04,.94]];
      var oGeo=petalGeo(T,isCyc?{l:.28,w:.14,cup:-.02,arch:-.12,pinch:.18,wa:.52,su:6,sv:8}:{l:.31,w:.18,cup:-.052,arch:-.045,pinch:.34,wa:.54,su:6,sv:8});
      var iGeo=petalGeo(T,isCyc?{l:.25,w:.12,cup:-.02,arch:-.1,pinch:.18,wa:.5,su:6,sv:8}:{l:.28,w:.16,cup:-.046,arch:-.062,pinch:.32,wa:.52,su:6,sv:8});
      list.forEach(function(q,bi){
        var sub=new T.Group();sub.position.set(q[0],0,q[1]);
        var tip=stemAndLeaves(T,sub,S,{h:q[2]*k,bx:q[3],bz:q[4],r:.02,ln:2,ll:.44*k,lw:.12*k,ly:.06});
        if(stage===2){addM(sub,new T.SphereGeometry(.07,10,8),petalMat(T,S.leaf,c,cl,c),tip.x,tip.y+.03,tip.z);g.add(sub);return;}
        var cB=bi===1?mix(T,c,'#FFB878',.28):bi===2?mix(T,c,'#E86896',.22):c;
        var pM=petalMat(T,mix(T,cB,'#FFE8BE',.48),cB,mix(T,cB,'#FFFFFF',.42),cB,.22);
        var hd=new T.Group();hd.position.copy(tip);hd.scale.setScalar(q[5]*(stage===3?.82:1)*fs);
        var nP=isCyc?5:3;
        for(var i=0;i<nP;i++){
          var a=(i/nP)*Math.PI*2;
          var p1=addM(hd,iGeo,pM,Math.sin(a)*.024,-.012,Math.cos(a)*.024);p1.rotation.y=a;p1.rotation.x=isCyc?.55:.2;
          if(!isCyc){var ao=a+Math.PI/3,p2=addM(hd,oGeo,pM,Math.sin(ao)*.048,-.024,Math.cos(ao)*.048);p2.rotation.y=ao;p2.rotation.x=.35;}
        }
        addM(hd,new T.SphereGeometry(.034,8,6),stdMat(T,'#FFE07A',{rough:.6,em:'#F5C440',ei:.22}),0,.07,0);
        sub.add(hd);g.add(sub);
      });
      return g;
    }

    // 2. 玫瑰 / 康乃馨 / 山茶花
    if(R==='rose'){
      var isCarn=sp==='carnation',isCam=sp==='camellia';
      var tipR=stemAndLeaves(T,g,S,{h:.92*k,bx:.05,bz:.03,r:.022,ln:4,ll:.28*k,lw:.16*k,ly:.22});
      if(stage===2){addM(g,new T.SphereGeometry(.08,10,8),petalMat(T,cd,c,cl,c),tipR.x,tipR.y+.03,tipR.z);return g;}
      var hdR=new T.Group();hdR.position.copy(tipR);hdR.rotation.x=.22;hdR.scale.setScalar((stage===3?.78:1)*fs);
      var sGeo=petalGeo(T,{l:.18,w:.06,cup:.01,arch:.1,pinch:.04,su:4,sv:5}),sMat=leafMat(T,S.leaf,S.stem);
      for(var si=0;si<5;si++){var sp0=addM(hdR,sGeo,sMat,0,-.01,0);sp0.rotation.y=(si/5)*Math.PI*2;sp0.rotation.x=1.22;}
      var layers=[
        {n:5,r:.03,tl:.24,l:.16,w:.14,ar:-.03,c1:cd,c2:c,c3:mix(T,c,'#FFFFFF',.28)},
        {n:6,r:.056,tl:.56,l:.21,w:.18,ar:.02,c1:mix(T,cd,c,.4),c2:mix(T,c,'#FFFFFF',.12),c3:cl},
        {n:7,r:.086,tl:.92,l:.24,w:.21,ar:.07,c1:c,c2:mix(T,c,'#FFFFFF',.22),c3:mix(T,c,'#FFFFFF',.52)}
      ];
      if(isCam){
        addM(hdR,new T.SphereGeometry(.045,10,8),stdMat(T,'#F9D558',{rough:.55,em:'#F6C53B',ei:.25}),0,.06,0);
      }else{
        var bd=addM(hdR,new T.SphereGeometry(.052,12,10),stdMat(T,c,{rough:.55,em:c,ei:.22}),0,.068,0);bd.scale.set(.92,1.15,.92);
      }
      layers.forEach(function(L,li){
        var pg=petalGeo(T,{l:L.l,w:L.w,cup:-.042,arch:L.ar,pinch:.44,notch:isCarn?.09:0,wa:.64,su:6,sv:8});
        var pm=petalMat(T,L.c1,L.c2,L.c3,L.c2,.22);
        for(var i=0;i<L.n;i++){
          var a=(i/L.n)*Math.PI*2+li*.55;
          var p=addM(hdR,pg,pm,Math.sin(a)*L.r,.01-li*.012,Math.cos(a)*L.r);
          p.rotation.y=a;p.rotation.x=L.tl;
        }
      });
      g.add(hdR);return g;
    }

    // 3. 向日葵
    if(sp==='sunflower'){
      var tipS=stemAndLeaves(T,g,S,{h:1.05*k,bx:.04,bz:.05,r:.03,ln:3,ll:.38*k,lw:.26*k,ly:.22});
      if(stage===2){addM(g,new T.SphereGeometry(.1,10,8),leafMat(T,S.leaf,S.stem),tipS.x,tipS.y+.03,tipS.z);return g;}
      var hdS=new T.Group();hdS.position.copy(tipS);hdS.rotation.x=.26;hdS.scale.setScalar((stage===3?.78:1)*fs);
      var dGeo=new T.SphereGeometry(.185,20,12,0,Math.PI*2,0,Math.PI*.52);
      var dsk=addM(hdS,dGeo,stdMat(T,'#FFFFFF',{map:sunflowerDiskTex(T),texKey:'sfd',rough:.84,em:'#7A461C',ei:.16}));
      dsk.scale.set(1,.42,1);dsk.rotation.x=Math.PI/2;
      var bk=addM(hdS,new T.SphereGeometry(.18,14,8,0,Math.PI*2,Math.PI*.5,Math.PI*.5),stdMat(T,'#558E46',{rough:.8}));
      bk.scale.set(1,.5,1);bk.rotation.x=Math.PI/2;
      var pm1=petalMat(T,'#EE9820','#FFD03B','#FFF69A','#F5B82E',.24);
      var pm2=petalMat(T,'#E28816','#FFC02E','#FFEA82','#E8A520',.2);
      var pg1=petalGeo(T,{l:.27,w:.092,cup:.015,arch:.04,pinch:.08,wa:.45,su:5,sv:7});
      var pg2=petalGeo(T,{l:.25,w:.088,cup:.013,arch:.07,pinch:.08,wa:.45,su:5,sv:7});
      for(var i=0;i<14;i++){
        var a=(i/14)*Math.PI*2,p1=addM(hdS,pg1,pm1,Math.cos(a)*.155,Math.sin(a)*.155,.012);
        p1.rotation.z=a-Math.PI/2;p1.rotation.x=.1;
        var a2=a+Math.PI/14,p2=addM(hdS,pg2,pm2,Math.cos(a2)*.16,Math.sin(a2)*.16,-.014);
        p2.rotation.z=a2-Math.PI/2;p2.rotation.x=.2;
      }
      g.add(hdS);return g;
    }

    // 4. 繡球花 / 牡丹 / 杜鵑花 / 聖誕紅
    if(sp==='poinsettia'){
      var tipP=stemAndLeaves(T,g,S,{h:.62*k,bx:.02,bz:.02,r:.024,ln:4,ll:.32*k,lw:.18*k,ly:.2});
      if(stage===2){addM(g,new T.SphereGeometry(.075,8,6),leafMat(T,S.leaf,S.stem),tipP.x,tipP.y+.02,tipP.z);return g;}
      var hdP=new T.Group();hdP.position.copy(tipP);hdP.scale.setScalar((stage===3?.78:1)*fs);
      var bg1=petalGeo(T,{l:.34,w:.16,cup:-.02,arch:.08,pinch:.06,wa:.44,su:5,sv:7});
      var bg2=petalGeo(T,{l:.23,w:.11,cup:-.016,arch:.05,pinch:.06,wa:.44,su:5,sv:6});
      var bm1=petalMat(T,cd,c,cl,c,.22),bm2=petalMat(T,c,c2,mix(T,c2,'#FFFFFF',.3),c2,.24);
      for(var i=0;i<7;i++){var a=(i/7)*Math.PI*2,p=addM(hdP,bg1,bm1,0,0,0);p.rotation.y=a;p.rotation.x=1.28;}
      for(var j=0;j<5;j++){var a2=(j/5)*Math.PI*2+.4,p2=addM(hdP,bg2,bm2,0,.03,0);p2.rotation.y=a2;p2.rotation.x=.95;}
      for(var b=0;b<5;b++){var ba=(b/5)*Math.PI*2;addM(hdP,new T.SphereGeometry(.024,7,6),stdMat(T,'#F6D448',{rough:.5,em:'#F6C434',ei:.25}),Math.cos(ba)*.03,.05,Math.sin(ba)*.03);}
      g.add(hdP);return g;
    }
    if(sp==='peony'){
      var tipPe=stemAndLeaves(T,g,S,{h:.78*k,bx:.04,bz:.02,r:.026,ln:4,ll:.34*k,lw:.2*k,ly:.2});
      if(stage===2){addM(g,new T.SphereGeometry(.09,10,8),petalMat(T,cd,c,cl,c),tipPe.x,tipPe.y+.03,tipPe.z);return g;}
      var hdPe=new T.Group();hdPe.position.copy(tipPe);hdPe.rotation.x=.16;hdPe.scale.setScalar((stage===3?.78:1.05)*fs);
      [[7,.04,.32,.18,.18,cd,c,c2],[9,.07,.68,.24,.22,c,c2,cl],[10,.095,1.02,.27,.24,c2,cl,'#FFF8FA']].forEach(function(L,li){
        var pg=petalGeo(T,{l:L[3],w:L[4],cup:-.05,arch:.04,pinch:.5,notch:.05,wa:.62,su:5,sv:7});
        var pm=petalMat(T,L[5],L[6],L[7],L[6],.22);
        for(var i=0;i<L[0];i++){var a=(i/L[0])*Math.PI*2+li*.4;var p=addM(hdPe,pg,pm,Math.sin(a)*L[1],.01-li*.01,Math.cos(a)*L[1]);p.rotation.y=a;p.rotation.x=L[2];}
      });
      addM(hdPe,new T.SphereGeometry(.055,10,8),stdMat(T,'#FFE066',{rough:.55,em:'#F8C638',ei:.28}),0,.08,0);
      g.add(hdPe);return g;
    }
    if(R==='hydrangea'){
      var tipH=stemAndLeaves(T,g,S,{h:.66*k,bx:.02,bz:.02,r:.026,ln:4,ll:.4*k,lw:.26*k,ly:.22});
      if(stage===2){addM(g,new T.SphereGeometry(.11,10,8),leafMat(T,S.leaf,S.stem),tipH.x,tipH.y+.05,tipH.z);return g;}
      var dome=new T.Group();dome.position.set(tipH.x,tipH.y+.14,tipH.z);dome.scale.setScalar((stage===3?.78:1)*fs);
      var core=addM(dome,new T.SphereGeometry(.14,12,10),stdMat(T,c,{rough:.85,em:c,ei:.24}));core.scale.set(1.06,.9,1.06);
      var fGeo=petalGeo(T,{l:.138,w:.124,cup:-.018,arch:.025,pinch:.52,wa:.62,su:3,sv:4});
      var mats=[
        petalMat(T,shade(T,c,.82),c,mix(T,c,'#FFFFFF',.52),c,.24),
        petalMat(T,shade(T,c2,.84),c2,mix(T,c2,'#FFFFFF',.5),c2,.24),
        petalMat(T,hsl(T,c,.04,0,-.06),hsl(T,c,.04,0,.06),mix(T,hsl(T,c,.04,0,.08),'#FFFFFF',.48),c,.24),
        petalMat(T,hsl(T,c,-.03,0,-.06),hsl(T,c,-.03,0,.06),mix(T,hsl(T,c,-.03,0,.08),'#FFFFFF',.48),c2,.24)
      ];
      var pearlM=stdMat(T,'#FFF7D6',{rough:.45,em:'#FFEFA8',ei:.25});
      var N=stage===3?32:44, up=new T.Vector3(0,1,0);
      for(var i=0;i<N;i++){
        var u=i*2.39996,v=Math.acos(1-((i+.35)/N)*1.52);
        var dir=new T.Vector3(Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)).normalize();
        var fl=new T.Group();fl.position.set(dir.x*.20,dir.y*.175,dir.z*.20);
        fl.quaternion.setFromUnitVectors(up,dir);fl.rotateY(i*.95);
        var fm=mats[i%mats.length];
        for(var j=0;j<4;j++){var p=addM(fl,fGeo,fm);p.rotation.y=(j/4)*Math.PI*2;p.rotation.x=1.24;}
        addM(fl,new T.SphereGeometry(.02,6,5),pearlM,0,.014,0);
        dome.add(fl);
      }
      g.add(dome);return g;
    }

    // 5. 鈴蘭 / 雪花蓮 / 蝴蝶蘭
    if(R==='lilyvalley'||sp==='orchid'){
      var isOrc=sp==='orchid',isSnow=sp==='snowdrop';
      var lMat=leafMat(T,S.leaf,S.stem);
      var lGeo=petalGeo(T,{l:(isOrc?.44:.66)*k,w:(isOrc?.16:.24)*k,cup:-.04,arch:.13,pinch:.06,wa:.45,su:5,sv:7});
      for(var li=0;li<(isOrc?3:2);li++){
        var sd=li===0?-1:li===1?1:0;
        var lf=addM(g,lGeo,lMat,sd*.05,.02,li===0?-.03:.03);
        lf.rotation.y=isOrc?li*2.1:sd*.9+(li?.3:-.3);lf.rotation.x=isOrc?1.15:.26;
      }
      if(stage>=2){
        var pts=[[0,0,0],[-.03,.5*k,.03],[.12,.9*k,.06],[.33,.8*k,.1],[.44,.6*k,.12]];
        var curve=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}));
        addM(g,branchGeo(T,pts,.018,.008,14,6,false),stdMat(T,S.stem,{rough:.72}));
        if(stage>=3){
          var bGeo=bellGeo(T),bMat=stdMat(T,stage===4?c:'#EEF7E4',{rough:.44,em:c,ei:.18,dbl:true});
          var stM=stdMat(T,'#F6D264',{rough:.55,em:'#F6C440',ei:.25});
          var ts=isOrc?[.58,.76,.93]:isSnow?[.68,.84,.96]:[.44,.54,.64,.74,.84,.94];
          ts.forEach(function(t,bi){
            var p=curve.getPointAt(t),sc=(1.04-bi*.07)*(stage===3?.75:1)*fs;
            if(isOrc){
              var of=new T.Group();of.position.set(p.x,p.y-.04,p.z+.03);of.scale.setScalar(sc);
              var om=petalMat(T,mix(T,c,'#D95A9C',.28),c,cl,c,.22);
              var wg=petalGeo(T,{l:.14,w:.12,cup:-.015,arch:.03,pinch:.4,wa:.56,su:5,sv:6});
              [0,1.25,-1.25,2.45,-2.45].forEach(function(ang,wi){
                var pt=addM(of,wg,om);pt.rotation.z=ang;pt.rotation.x=.22;pt.scale.setScalar(wi===1||wi===2?1.18:.86);
              });
              addM(of,new T.SphereGeometry(.032,8,6),stdMat(T,'#D44A8E',{rough:.5,em:'#C83B80',ei:.22}),0,-.03,.025);
              addM(of,new T.SphereGeometry(.014,6,5),stM,0,0,.038);
              g.add(of);
            }else{
              var bg=new T.Group();bg.position.copy(p);
              var pd=addM(bg,new T.CylinderGeometry(.004,.004,.06,5),stdMat(T,S.stem,{rough:.75}),.015,-.025,0);pd.rotation.z=.4;
              var bl=addM(bg,bGeo,bMat,.025,-.045,0);bl.scale.setScalar(sc*(isSnow?1.25:1));bl.rotation.z=.12;
              addM(bg,new T.SphereGeometry(.016*sc,6,5),isSnow?stdMat(T,'#68B058',{em:'#68B058',ei:.2}):stM,.028,-.045-.075*sc,0);
              g.add(bg);
            }
          });
        }
      }
      return g;
    }

    // 6. 波斯菊 / 雛菊 / 非洲菊 / 勿忘我 / 菊花 / 水仙 / 三色堇 / 百日草 / 金盞花
    if(R==='cosmos'||R==='daisy'){
      var isMulti=sp==='cosmos'||sp==='daisy'||sp==='forgetmenot'||sp==='pansy'||sp==='narcissus';
      var stList=!isMulti?[[0,0,.92,.04,.03,.32,1.1]]:stage===2?[[0,0,.68,0,0,.3,1]]:
        [[0,0,.94,.05,.03,.32,1.0],[-.17,.08,.76,-.11,.08,.44,.86],[.16,-.07,.82,.11,-.07,.38,.9]];
      var isChrys=sp==='chrysanthemum'||sp==='zinnia'||sp==='calendula';
      var isNarc=sp==='narcissus',isPansy=sp==='pansy',isFmn=sp==='forgetmenot';
      var nP=isChrys?16:isNarc?6:isPansy?5:isFmn?5:sp==='gerbera'?16:sp==='daisy'?12:8;
      var pGeo=petalGeo(T,{
        l:isChrys?.18:isFmn?.14:isPansy?.18:.23,
        w:isPansy?.16:isChrys?.068:isFmn?.08:.10,
        cup:isChrys?-.03:.015,arch:isChrys?-.04:.035,
        pinch:sp==='cosmos'||isPansy?.55:.28,
        notch:sp==='cosmos'?.07:0,wa:.68,su:4,sv:6
      });
      var dMat=stdMat(T,sp==='gerbera'?'#5C3B28':'#F6C83E',{rough:.65,em:'#F2B830',ei:.2});
      stList.forEach(function(st,si){
        var sub=new T.Group();sub.position.set(st[0],0,st[1]);
        var tip=stemAndLeaves(T,sub,S,{h:st[2]*k,bx:st[3],bz:st[4],r:.016,ln:3,ll:.24*k,lw:.07*k,ly:.2});
        if(stage===2){addM(sub,new T.SphereGeometry(.055,8,6),petalMat(T,cd,c,cl,c),tip.x,tip.y+.02,tip.z);g.add(sub);return;}
        var hd=new T.Group();hd.position.copy(tip);hd.rotation.x=st[5];hd.rotation.y=st[3]*3.5;
        hd.scale.setScalar(st[6]*(stage===3?.8:1)*fs);
        var fc=si===2&&sp==='cosmos'?'#FFF2F8':c;
        var pm=petalMat(T,shade(T,fc,.78),fc,mix(T,fc,'#FFFFFF',.52),fc,.22);
        var pm2=isPansy?petalMat(T,'#4F3A9A','#7658C8','#C6B2F8','#7658C8',.22):petalMat(T,fc,mix(T,fc,'#FFFFFF',.22),mix(T,fc,'#FFFFFF',.62),fc,.22);
        for(var i=0;i<nP;i++){
          var a=(i/nP)*Math.PI*2;
          var p=addM(hd,pGeo,(isPansy&&i<2)?pm2:pm);p.rotation.z=a;p.rotation.x=.22;
        }
        if(isChrys||sp==='gerbera'){
          for(var j=0;j<nP;j++){
            var a2=(j/nP)*Math.PI*2+Math.PI/nP;
            var p2=addM(hd,pGeo,pm2,0,0,.015);p2.scale.setScalar(.76);p2.rotation.z=a2;p2.rotation.x=.42;
          }
        }
        if(isNarc){
          var cup=addM(hd,new T.CylinderGeometry(.062,.042,.075,12,1,true),stdMat(T,'#F5A424',{rough:.55,em:'#F59818',ei:.25,dbl:true}),0,0,.035);
          cup.rotation.x=Math.PI/2;
        }else{
          var dk=addM(hd,new T.SphereGeometry(.056,12,8),dMat,0,0,.012);dk.scale.set(1,1,.52);
        }
        sub.add(hd);g.add(sub);
      });
      return g;
    }

    // 7. 桔梗 / 牽牛花 / 茉莉花
    if(R==='bellflower'){
      var isMG=sp==='morningglory';
      var listB=stage===2?[[0,0,.68,0,0,1]]:[[0,0,.92,.04,.03,1],[-.16,.07,.76,-.08,.06,.86],[.15,-.06,.8,.08,-.05,.9]];
      listB.forEach(function(st){
        var sub=new T.Group();sub.position.set(st[0],0,st[1]);
        var tip=stemAndLeaves(T,sub,S,{h:st[2]*k,bx:st[3],bz:st[4],r:.017,ln:3,ll:.26*k,lw:.12*k,ly:.2});
        if(stage===2){addM(sub,new T.SphereGeometry(.062,8,6),petalMat(T,cd,c,cl,c),tip.x,tip.y+.03,tip.z);g.add(sub);return;}
        var hd=new T.Group();hd.position.copy(tip);hd.rotation.x=.45;hd.scale.setScalar(st[5]*(stage===3?.8:1)*fs);
        if(isMG){
          addM(hd,trumpetCupGeo(T),petalMat(T,'#FFFFFF',cl,c,c,.22),0,-.02,0);
        }else{
          var pg=petalGeo(T,{l:.21,w:.11,cup:-.025,arch:.04,pinch:.14,wa:.52,su:5,sv:6});
          var pm=petalMat(T,cd,c,cl,c,.22);
          for(var i=0;i<5;i++){var a=(i/5)*Math.PI*2,p=addM(hd,pg,pm);p.rotation.y=a;p.rotation.x=.78;}
        }
        addM(hd,new T.SphereGeometry(.032,8,6),stdMat(T,'#FFE27A',{rough:.55,em:'#F5C642',ei:.24}),0,.05,0);
        sub.add(hd);g.add(sub);
      });
      return g;
    }

    // 8. 百合 / 鳶尾花 / 荷花 / 金針花 / 石蒜 / 扶桑花
    if(R==='lily'){
      var isLotus=sp==='lotus',isIris=sp==='iris',isSpid=sp==='spiderlily',isHib=sp==='hibiscus';
      var tipL=stemAndLeaves(T,g,S,{h:(isLotus?.72:.96)*k,bx:.05,bz:.04,r:.024,ln:isLotus?0:3,ll:.42*k,lw:.14*k,ly:.12});
      if(isLotus){
        var padM=leafMat(T,'#5CA354','#3E7D3C');
        [[-.22,.04,.1,.32],[.22,.03,-.12,.26]].forEach(function(pd){
          var pad=addM(g,new T.CylinderGeometry(pd[3]*k,pd[3]*k,.018,18,1,false,0,Math.PI*1.86),padM,pd[0],pd[1],pd[2]);
          pad.rotation.y=pd[0]*4;
        });
      }
      if(stage===2){addM(g,new T.SphereGeometry(.085,10,8),petalMat(T,cd,c,cl,c),tipL.x,tipL.y+.03,tipL.z);return g;}
      var hdL=new T.Group();hdL.position.copy(tipL);hdL.rotation.x=isLotus?0:.32;hdL.scale.setScalar((stage===3?.78:1)*fs);
      var nL=isLotus?10:isHib?5:6;
      var pgL=petalGeo(T,{
        l:isSpid?.28:isLotus?.26:.30,
        w:isSpid?.052:isHib?.19:isLotus?.14:.12,
        cup:isLotus?-.048:-.018,arch:isSpid?.18:isLotus?-.03:.11,
        pinch:.12,wa:.52,su:5,sv:8
      });
      var pmL=petalMat(T,isLotus?'#FFF4D6':mix(T,c,'#F28AA8',.32),c,cl,c,.22);
      for(var i=0;i<nL;i++){
        var a=(i/nL)*Math.PI*2;
        var p=addM(hdL,pgL,pmL,Math.sin(a)*.03,0,Math.cos(a)*.03);
        p.rotation.y=a;p.rotation.x=isIris?(i%2?.32:1.18):isLotus?.45:.82;
      }
      if(isLotus){
        for(var j=0;j<8;j++){
          var a2=(j/8)*Math.PI*2+.3;
          var p2=addM(hdL,pgL,petalMat(T,'#FFF2D2',c2,'#FFFFFF',c2,.24),Math.sin(a2)*.02,.015,Math.cos(a2)*.02);
          p2.scale.setScalar(.82);p2.rotation.y=a2;p2.rotation.x=.22;
        }
        addM(hdL,new T.CylinderGeometry(.055,.035,.065,10),stdMat(T,'#F5D252',{rough:.6,em:'#F2C438',ei:.22}),0,.06,0);
      }else{
        var stCol=isHib?'#FFE066':'#E8882C';
        addM(hdL,new T.CylinderGeometry(.01,.014,isHib?.22:.16,6),stdMat(T,stCol,{em:stCol,ei:.22}),0,.09,0);
        for(var st=0;st<4;st++){
          var sa=(st/4)*Math.PI*2;
          addM(hdL,new T.SphereGeometry(.016,6,5),stdMat(T,'#F6B832',{em:'#F6B832',ei:.25}),Math.cos(sa)*.045,.15,Math.sin(sa)*.045);
        }
      }
      g.add(hdL);return g;
    }

    // 9. 薰衣草 / 風信子 / 油菜花 / 芒草 / 雞冠花
    if(R==='lavender'){
      var isGrass=sp==='silvergrass',isHya=sp==='hyacinth',isCel=sp==='celosia';
      if(isGrass){
        // 優雅芒草：弧彎細葉＋手繪羽毛狀銀白芒花穗
        var lM=leafMat(T,S.leaf,S.stem),bG=petalGeo(T,{l:.55*k,w:.055,cup:-.01,arch:.18,pinch:.04,wa:.35,su:3,sv:6});
        for(var bi=0;bi<7;bi++){var ba=(bi/7)*Math.PI*2,bl=addM(g,bG,lM);bl.rotation.y=ba;bl.rotation.x=.55+(bi%2)*.2;}
        var pMat=stdMat(T,'#FFFFFF',{map:clusterTex(T,'plume',c,''),texKey:'plume_'+c,rough:.8,em:c,ei:.2,dbl:true,at:.25});
        [[0,0,1.05,0],[-.12,.08,.9,-.3],[.14,-.06,.94,.35]].slice(0,stage===2?2:3).forEach(function(q){
          var st=new T.Group();st.position.set(q[0],0,q[1]);
          addM(st,branchGeo(T,[[0,0,0],[q[3]*.2,.45*q[2]*k,0],[q[3]*.4,.9*q[2]*k,0]],.012,.006,6,5,false),stdMat(T,S.stem,{rough:.8}));
          if(stage>=3){
            var card=addM(st,new T.PlaneGeometry(.32*k,.44*k),pMat,q[3]*.42,.95*q[2]*k,0);
            card.rotation.y=q[3]*2;
            var card2=addM(st,new T.PlaneGeometry(.32*k,.44*k),pMat,q[3]*.42,.95*q[2]*k,0);
            card2.rotation.y=q[3]*2+Math.PI/2;
          }
          g.add(st);
        });
        return g;
      }
      var nSp=isHya||isCel?(stage===4?2:1):(stage===2?3:5);
      var spOff=[[0,0,1],[-.16,.06,.86],[.16,-.05,.88],[-.08,-.12,.92],[.09,.12,.9]];
      var fM1=petalMat(T,cd,c,cl,c,.22),fM2=petalMat(T,c,cl,'#FFFFFF',c,.24);
      var fG=petalGeo(T,{l:.075,w:.058,cup:-.01,arch:.02,pinch:.35,wa:.55,su:3,sv:4});
      for(var si=0;si<nSp;si++){
        var q=spOff[si],hh=(isHya?.86:1.05)*q[2]*k;
        var tip=stemAndLeaves(T,g,S,{h:hh,bx:q[0],bz:q[1],r:.017,ln:si===0?4:0,ll:.38*k,lw:.08*k,ly:.08});
        if(stage>=3){
          var cnt=isHya?16:isCel?14:10;
          for(var fi=0;fi<cnt;fi++){
            var ft=fi/cnt,a=fi*2.39996+si;
            var fy=hh*(.52+ft*.48),fr=(isHya?.065:isCel?.072:.044)*(1-ft*.35)*k;
            var fl=addM(g,fG,fi%2?fM1:fM2,q[0]*(.52+ft*.48)+Math.cos(a)*fr,fy,q[1]*(.52+ft*.48)+Math.sin(a)*fr);
            fl.rotation.y=-a+Math.PI/2;fl.rotation.x=.95;
          }
        }
      }
      return g;
    }

    // 10. 蒲公英（階段 4 夢幻半透絨毛球！）
    if(sp==='dandelion'){
      var tipD=stemAndLeaves(T,g,S,{h:.82*k,bx:.04,bz:.02,r:.018,ln:4,ll:.3*k,lw:.1*k,ly:.06});
      if(stage===4){
        var fm=stdMat(T,'#FFFFFF',{map:dandelionFluffTex(T),texKey:'dfluff',rough:.9,em:'#FFFDF6',ei:.32,dbl:true,trans:true,op:.94});
        addM(g,new T.SphereGeometry(.055,10,8),stdMat(T,'#E6D9BE',{rough:.8}),tipD.x,tipD.y+.1,tipD.z);
        for(var di=0;di<4;di++){
          var crd=addM(g,new T.PlaneGeometry(.42,.42),fm,tipD.x,tipD.y+.1,tipD.z);
          crd.rotation.y=(di/4)*Math.PI;crd.rotation.x=(di%2?.35:-.35);
          crd.userData.dyn=true;
        }
        return g;
      }
      var hdD=new T.Group();hdD.position.copy(tipD);hdD.rotation.x=.32;hdD.scale.setScalar((stage===2?.55:.85)*fs);
      var dg=petalGeo(T,{l:.16,w:.048,cup:0,arch:.03,pinch:.25,wa:.6,su:3,sv:5});
      var dm=petalMat(T,'#E89E1E','#F9D242','#FFF69A','#F6C832',.24);
      for(var i=0;i<14;i++){var a=(i/14)*Math.PI*2,p=addM(hdD,dg,dm);p.rotation.z=a;p.rotation.x=.22;}
      addM(hdD,new T.SphereGeometry(.05,8,6),stdMat(T,'#F2B428',{em:'#F2B428',ei:.2}),0,0,.01);
      g.add(hdD);return g;
    }

    // 11. 多肉（20 片水彩粉尖石蓮花座＋花梗）
    if(sp==='succulent'){
      var rM1=petalMat(T,shade(T,c,.82),c,mix(T,c,'#F6A8B8',.48),c,.16);
      var rM2=petalMat(T,c,mix(T,c,'#FFFFFF',.22),mix(T,c,'#F8B8C6',.42),c,.18);
      var rG=petalGeo(T,{l:.26*k,w:.14*k,cup:-.035,arch:-.03,pinch:.14,wa:.62,su:5,sv:7});
      [[8,.09,1.08,1.0,rM1],[7,.055,.68,.82,rM2],[5,.025,.35,.6,rM2]].forEach(function(L,li){
        for(var i=0;i<L[0];i++){
          var a=(i/L[0])*Math.PI*2+li*.45;
          var p=addM(g,rG,L[4],Math.cos(a)*L[1]*k,.04+li*.035*k,Math.sin(a)*L[1]*k);
          p.scale.setScalar(L[3]);p.rotation.y=-a+Math.PI/2;p.rotation.x=L[2];
        }
      });
      if(stage===4){
        var st=stemAndLeaves(T,g,S,{h:.52,bx:.08,bz:.04,r:.012,ln:0});
        addM(g,new T.SphereGeometry(.055,10,8),petalMat(T,'#F294A8','#FAD0DC','#FFF6F9','#F5A4B8',.24),st.x,st.y+.02,st.z);
      }
      return g;
    }

    // 12. 草莓（三出複葉＋小白花＋光澤心形帶籽紅草莓！）
    if(sp==='strawberry'){
      var lM=leafMat(T,S.leaf,S.stem),lG=petalGeo(T,{l:.22*k,w:.14*k,cup:-.015,arch:.06,pinch:.25,wa:.55,su:4,sv:6});
      for(var i=0;i<6;i++){
        var a=(i/6)*Math.PI*2+.3;
        var lf=addM(g,lG,lM,Math.cos(a)*.12*k,.12*k,Math.sin(a)*.12*k);
        lf.rotation.y=-a+Math.PI/2;lf.rotation.x=1.08;
      }
      if(stage===3){
        var wf=petalGeo(T,{l:.09,w:.065,cup:-.01,arch:.02,pinch:.45,wa:.6,su:3,sv:4});
        var wm=petalMat(T,'#FFFDF8','#FFFFFF','#FFFFFF','#FFFFFF',.22);
        [[.12,.26,.08],[-.11,.24,-.09]].forEach(function(q){
          var fh=new T.Group();fh.position.set(q[0],q[1],q[2]);
          for(var j=0;j<5;j++){var p=addM(fh,wf,wm);p.rotation.y=(j/5)*Math.PI*2;p.rotation.x=1.25;}
          addM(fh,new T.SphereGeometry(.026,8,6),stdMat(T,'#F6D24A',{em:'#F6C438',ei:.22}),0,.015,0);
          g.add(fh);
        });
      }
      if(stage===4){
        var bGeo=new T.ConeGeometry(.072,.155,12);
        var bMat=stdMat(T,c,{rough:.32,metal:.04,em:c,ei:.18});
        var seedM=stdMat(T,'#FFE278',{rough:.5,em:'#F6D456',ei:.2});
        [[.2,.09,.06],[-.19,.1,.09],[.04,.09,-.21],[-.07,.09,.22]].forEach(function(q){
          var br=addM(g,bGeo,bMat,q[0],q[1],q[2]);br.rotation.x=Math.PI;
          addM(g,new T.CylinderGeometry(.055,.02,.025,6),lM,q[0],q[1]+.085,q[2]);
          for(var s=0;s<4;s++){var sa=s*1.57;addM(g,new T.SphereGeometry(.009,5,4),seedM,q[0]+Math.cos(sa)*.048,q[1]+.01,q[2]+Math.sin(sa)*.048);}
        });
      }
      return g;
    }

    // 13. 西瓜（藤蔓＋大葉＋手繪條紋大西瓜）
    if(sp==='watermelon'){
      var lM=leafMat(T,S.leaf,S.stem),lG=petalGeo(T,{l:.28*k,w:.22*k,cup:-.02,arch:.06,pinch:.22,wa:.52,su:4,sv:6});
      [[-.28,.12,.4],[.06,-.26,-.5],[.28,.16,1.4],[-.12,.28,2.4]].forEach(function(v){
        addM(g,branchGeo(T,[[0,.02,0],[v[0]*k*.8,.03,v[1]*k*.8],[v[0]*k*1.5,.02,v[1]*k*1.5]],.014,.01,6,5,false),stdMat(T,S.stem,{rough:.8}));
        var lf=addM(g,lG,lM,v[0]*k*1.3,.06,v[1]*k*1.3);lf.rotation.y=v[2];lf.rotation.x=1.22;
      });
      if(stage===3){
        var yg=petalGeo(T,{l:.09,w:.06,cup:-.01,arch:.02,pinch:.4,wa:.6,su:3,sv:4});
        var ym=petalMat(T,'#E6A222','#F6D24A','#FFF59E','#F6C638',.22);
        [[.18,.09,.1],[-.18,.09,-.12]].forEach(function(q){
          var fh=new T.Group();fh.position.set(q[0],q[1],q[2]);
          for(var j=0;j<5;j++){var p=addM(fh,yg,ym);p.rotation.y=(j/5)*Math.PI*2;p.rotation.x=1.2;}
          g.add(fh);
        });
      }
      if(stage===4){
        var wMat=stdMat(T,'#FFFFFF',{map:watermelonTex(T,c),texKey:'wm_'+c,rough:.38,em:'#3F8A3A',ei:.1});
        [[.06,.02,.21],[-.23,-.19,.16]].forEach(function(m,i){
          var wm=addM(g,new T.SphereGeometry(m[2],18,14),wMat,m[0],m[2]*.78,m[1]);
          wm.scale.set(1.24,.88,1);wm.rotation.y=i*.9;
        });
      }
      return g;
    }

    // 備援通用花朵（萬一未來新增花種未列舉也能漂亮開花）
    var tipX=stemAndLeaves(T,g,S,{h:.85*k,bx:.04,bz:.03,r:.02,ln:3,ll:.3*k,lw:.14*k});
    if(stage>=3){
      var hdX=new T.Group();hdX.position.copy(tipX);hdX.rotation.x=.35;hdX.scale.setScalar((stage===3?.8:1)*fs);
      var pgX=petalGeo(T,{l:.22,w:.11,cup:-.02,arch:.04,pinch:.35,wa:.6,su:5,sv:6});
      var pmX=petalMat(T,cd,c,cl,c,.22);
      for(var i=0;i<6;i++){var a=(i/6)*Math.PI*2,p=addM(hdX,pgX,pmX);p.rotation.z=a;p.rotation.x=.25;}
      addM(hdX,new T.SphereGeometry(.05,8,6),stdMat(T,'#F6D258',{em:'#F6C438',ei:.2}),0,0,.01);
      g.add(hdX);
    }
    return g;
  }

  /* ── 7. 樹木樹幹、樹根、果實工具 ── */
  function addTrunkAndRoots(T,g,H,rBot,rTop,barkHex,seed,lean){
    var bm=barkMat(T,barkHex), a=rnd(seed+11)*6.283, ln=lean==null?.07:lean;
    var bx=Math.cos(a)*H*ln, bz=Math.sin(a)*H*ln;
    var pts=[[0,0,0],[bx*.3,H*.5,bz*.3],[bx,H,bz]];
    var tr=addM(g,branchGeo(T,pts,rBot,rTop,10,8,true),bm);
    tr.receiveShadow=true;
    // 4 條柔和圓潤貼地樹根
    for(var i=0;i<4;i++){
      var ra=i*Math.PI/2+rnd(seed+i*3.7)*.55;
      addM(g,branchGeo(T,[
        [Math.cos(ra)*rBot*.35,.07,Math.sin(ra)*rBot*.35],
        [Math.cos(ra)*rBot*1.05,.02,Math.sin(ra)*rBot*1.05],
        [Math.cos(ra)*rBot*1.45,-.02,Math.sin(ra)*rBot*1.45]
      ],rBot*.36,.02,6,6,false),bm);
    }
    var curve=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}));
    return {top:new T.Vector3(bx,H,bz),at:function(t){return curve.getPointAt(clamp01(t));},mat:bm};
  }

  function addFruit(T,g,sp,col,x,y,z,fr,hang,isLong){
    var m=stdMat(T,col,{rough:.34,metal:.05,em:col,ei:.16});
    var fm=addM(g,new T.SphereGeometry(fr,12,10),m,x,y,z);
    if(isLong)fm.scale.set(.8,1.35,.8);
    else if(sp==='lemon')fm.scale.set(.82,1.28,.82);
    else if(sp==='orange'||sp==='persimmon'||sp==='pomelo')fm.scale.set(1.08,.9,1.08);
    if(hang)addM(g,new T.CylinderGeometry(.007,.009,.065,5),stdMat(T,'#4A7D3D',{rough:.75}),x,y+fr*.95,z);
    if(sp==='persimmon'){
      var cx=addM(g,new T.CylinderGeometry(fr*.65,fr*.3,.022,4),stdMat(T,'#4A7A3A',{rough:.75}),x,y+fr*.88,z);
      cx.rotation.y=.4;
    }
  }

  function addSmallFloret(T,g,col,x,y,z,sc){
    var fg=new T.Group();fg.position.set(x,y,z);fg.scale.setScalar(sc||.75);
    var pg=petalGeo(T,{l:.11,w:.07,cup:-.012,arch:.02,pinch:.4,wa:.58,su:3,sv:4});
    var pm=petalMat(T,mix(T,col,'#FFE8A8',.25),col,'#FFFFFF',col,.24);
    for(var i=0;i<5;i++){var p=addM(fg,pg,pm);p.rotation.y=(i/5)*Math.PI*2;p.rotation.x=1.25;}
    addM(fg,new T.SphereGeometry(.024,6,5),stdMat(T,'#F8D658',{em:'#F6C63A',ei:.25}),0,.015,0);
    g.add(fg);
  }

  /* ── 8. 全 32 種樹木（吉卜力繪本風＋四季自動換裝） ── */
  var BLOSSOM_TREES={cherry:1,peach:1,plum:1,wintersweet:1,jacaranda:1,flame:1,trumpet:1,tung:1,fringe:1,bougain:1,kapok:1};

  function buildTree(T,sp,S,stage,big,F){
    var g=new T.Group(), seed=spSeed(sp), bark=BARK[sp]||'#8A6A56';
    var k=[0,0,.52,.8,1][stage], tk=big?1.16:1, R=function(i){return rnd(seed+i*7.13);};

    // 1. 竹子：微彎淡節竹林＋手繪飄逸竹葉簇
    if(S.shape==='bamboo'){
      var nb=[0,0,3,4,5][stage],BH=[0,0,.95,1.45,1.98][stage],nodeC=mix(T,S.c,'#EDF7D2',.48);
      var bMat=stdMat(T,S.c,{rough:.52,em:S.c,ei:.12}),nMat=stdMat(T,nodeC,{rough:.6});
      var lClusters=[];
      for(var b=0;b<nb;b++){
        var hh=BH*(1-.14*(b%3)),ang=b*2.3+.4,ox=(b-(nb-1)/2)*.18,oz=(b%2?.09:-.08);
        var pts=[[ox,0,oz],[ox+Math.cos(ang)*.05,hh*.5,oz+Math.sin(ang)*.05],[ox+Math.cos(ang)*.12,hh,oz+Math.sin(ang)*.12]];
        addM(g,branchGeo(T,pts,.052,.038,8,7,false),bMat);
        for(var nt=.22;nt<.95;nt+=.22){
          var ny=hh*nt,nx=ox+Math.cos(ang)*.12*nt,nz=oz+Math.sin(ang)*.12*nt;
          addM(g,new T.CylinderGeometry(.054,.054,.024,7),nMat,nx,ny,nz);
          if(nt>.52)lClusters.push({x:nx+Math.cos(ang+nt*5)*.14,y:ny+.08,z:nz+Math.sin(ang+nt*5)*.14,r:.24*k,cards:2});
        }
      }
      if(lClusters.length)g.add(buildCanopy(T,lClusters,'bamboo',S.c,'',seed));
      return g;
    }

    // 2. 椰子樹：S 型環節彎樹幹＋9 片雕塑水彩弧彎大棕櫚葉＋光澤椰子
    if(S.shape==='palm'){
      var seg=[0,0,4,6,8][stage],Hpl=seg*.24*(big?1.15:1),rB=.13*k+.03;
      var trP=addTrunkAndRoots(T,g,Hpl,rB,rB*.52,'#A98462',seed,.22);
      var pMat=leafMat(T,stage===4?S.c:S.leaf,'#4D8642');
      var fGeo=petalGeo(T,{l:.86*k,w:.30*k,cup:-.04,arch:.36*k,pinch:.05,wa:.38,su:5,sv:8});
      var fr=[0,0,5,7,9][stage];
      for(var fi=0;fi<fr;fi++){
        var fa=(fi/fr)*Math.PI*2,tier=fi%2;
        var lf=addM(g,fGeo,pMat,trP.top.x,trP.top.y,trP.top.z);
        lf.rotation.y=fa;lf.rotation.x=tier?.72:1.12;lf.scale.setScalar(tier?.86:1.05);
      }
      if(stage===4){
        for(var cc=0;cc<4;cc++){
          var ca=cc*Math.PI/2+.4;
          addFruit(T,g,'palm',S.dot||'#7A583E',trP.top.x+Math.cos(ca)*.12,trP.top.y-.11,trP.top.z+Math.sin(ca)*.12,.08,false,false);
        }
      }
      return g;
    }

    // 3. 梅花 / 臘梅 / 木棉 / 冬季休眠落葉樹（曲折古枝＋盛開五瓣水彩花簇）
    if(S.shape==='branch'){
      var H6=(big?1.1:.78)*k,rB6=(.13*k+.025)*tk,tips=[];
      var tr6=addTrunkAndRoots(T,g,sp==='kapok'?Math.max(H6*1.4,big?1.45*k:1.08*k):H6,rB6,rB6*.54,bark,seed,.09);
      if(sp==='kapok'){
        [[.48,.58],[.68,.5],[.86,.4],[1,.28]].slice(0,stage===2?2:4).forEach(function(tq,ti){
          var p0=tr6.at(tq[0]);
          for(var b5=0;b5<4;b5++){
            var a5=b5*1.5708+ti*.72,L5=tq[1]*k;
            var ex=new T.Vector3(p0.x+Math.cos(a5)*L5,p0.y+.12*k,p0.z+Math.sin(a5)*L5);
            addM(g,branchGeo(T,[[p0.x,p0.y,p0.z],[p0.x+Math.cos(a5)*L5*.55,p0.y+.04*k,p0.z+Math.sin(a5)*L5*.55],[ex.x,ex.y,ex.z]],.028*k+.008,.012*k+.004,6,5,false),tr6.mat);
            tips.push(ex);
          }
        });
      }else{
        [[-.52,.76,.2],[.48,.7,-.14],[-.22,.94,-.38],[.28,1.0,.34],[.02,1.12,-.04]].slice(0,stage===2?3:5).forEach(function(b){
          var a=tr6.at(.84),m=new T.Vector3(a.x+b[0]*k*.68,a.y+b[1]*k*.38,a.z+b[2]*k*.68);
          var e=new T.Vector3(tr6.top.x+b[0]*k*1.28,tr6.top.y+b[1]*k*.7,tr6.top.z+b[2]*k*1.28);
          addM(g,branchGeo(T,[[a.x,a.y,a.z],[m.x,m.y,m.z],[e.x,e.y,e.z]],.042*k+.012,.015*k+.006,8,5,false),tr6.mat);
          var tw=m.clone().add(new T.Vector3(b[2]*.3*k,.22*k,-b[0]*.3*k));
          addM(g,branchGeo(T,[[m.x,m.y,m.z],[tw.x,tw.y,tw.z]],.02*k+.005,.01*k+.004,5,4,false),tr6.mat);
          tips.push(e,tw,m.clone().lerp(e,.6));
        });
      }
      if(S.dormant&&stage>=3){
        var budM=stdMat(T,'#C48978',{rough:.7});
        tips.forEach(function(t,i){if(i%3===0)addM(g,new T.SphereGeometry(.024*k,6,5),budM,t.x,t.y,t.z);});
      }
      if(stage>=3&&S.dot){
        if(stage===4){
          var bClu=tips.map(function(t){return {x:t.x,y:t.y+.03,z:t.z,r:(sp==='kapok'?.24:.21)*k,cards:2};});
          g.add(buildCanopy(T,bClu,'blossom',sp==='kapok'?S.dot:S.c,S.dot,seed));
        }else{
          var m3=stdMat(T,S.dot,{rough:.55,em:S.dot,ei:.2});
          tips.forEach(function(t){addM(g,new T.SphereGeometry(.038*k,7,6),m3,t.x,t.y,t.z);});
        }
      }
      return g;
    }

    // 4. 垂柳：微傾彎樹幹＋水彩綠冠＋20 條手繪垂柳葉簾
    if(S.shape==='willow'){
      var H7=(big?1.72:.98)*k,rB7=(.14*k+.03)*tk,col7=stage===4?S.c:S.leaf;
      var tr7=addTrunkAndRoots(T,g,H7,rB7,rB7*.56,bark,seed,.13);
      var wClu=[
        {x:tr7.top.x,y:tr7.top.y+.24*k,z:tr7.top.z,r:.46*k,sy:.68,cards:4},
        {x:tr7.top.x-.34*k,y:tr7.top.y+.14*k,z:tr7.top.z+.16*k,r:.34*k,sy:.68,cards:3},
        {x:tr7.top.x+.34*k,y:tr7.top.y+.16*k,z:tr7.top.z-.12*k,r:.34*k,sy:.68,cards:3},
        {x:tr7.top.x,y:tr7.top.y+.15*k,z:tr7.top.z-.32*k,r:.32*k,sy:.68,cards:3},
        {x:tr7.top.x+.05*k,y:tr7.top.y+.14*k,z:tr7.top.z+.32*k,r:.32*k,sy:.68,cards:3}
      ];
      g.add(buildCanopy(T,wClu,'foliage',col7,'',seed));
      var wMat=stdMat(T,'#FFFFFF',{map:clusterTex(T,'willow',col7,''),texKey:'wl_'+col7,rough:.74,em:col7,ei:.16,dbl:true,at:.28});
      var nC=stage===2?10:stage===3?14:18;
      for(var i7=0;i7<nC;i7++){
        var a7=(i7/nC)*Math.PI*2+.2,r7=(.38+(i7%3)*.12)*k,len=(.65+R(i7+9)*.34)*k;
        var wx=tr7.top.x+Math.cos(a7)*r7,wy=tr7.top.y+.12*k,wz=tr7.top.z+Math.sin(a7)*r7;
        var wc=addM(g,new T.PlaneGeometry(.22*k,len),wMat,wx,wy-len*.48,wz);
        wc.rotation.y=-a7+Math.PI/2;
      }
      return g;
    }

    // 5. 仙人掌：雕塑八稜雙臂仙人掌＋盛開立體粉花
    if(S.shape==='cactus'){
      var H8=1.08*k,R8=.17*k+.055,cM=stdMat(T,S.c,{rough:.72,em:S.c,ei:.12});
      var bd=addM(g,cactusGeo(T),cM,0,H8/2,0);bd.scale.set(R8,H8,R8);
      addM(g,new T.SphereGeometry(R8*.94,14,10),cM,0,H8,0);
      if(stage>=3)[[-1,.42,.34,.12],[1,.58,.28,-.18]].forEach(function(q){
        var ay=H8*q[1],ar=R8*.58,ax=q[0]*(R8+.15*k),az=q[3]*k,up=H8*q[2];
        addM(g,branchGeo(T,[[q[0]*R8*.55,ay,0],[ax,ay+.04*k,az],[ax,ay+up,az]],ar*.92,ar*.88,8,8,false),cM);
        addM(g,new T.SphereGeometry(ar*.9,10,8),cM,ax,ay+up,az);
        if(stage===4&&S.dot)addSmallFloret(T,g,S.dot,ax,ay+up+ar*.85,az,.82);
      });
      if(stage===4&&S.dot)addSmallFloret(T,g,S.dot,0,H8+R8*.9,0,1.25);
      return g;
    }

    // 6. 松樹 / 紅檜 / 落羽松（手繪針葉簇塔冠＋冬日積雪金星）
    if(S.shape==='pine'){
      var isCyp=sp==='cypress',isBald=sp==='baldcypress';
      // Leave room beneath the lowest boughs without stretching the crown.
      var lift=big ? .65*k : 0;
      var Htot=(isCyp?2.45:isBald?2.22:2.05)*k*(big?1.12:1),rBase=(isCyp?.16:isBald?.18:.14)*k*tk+.03;
      var colP=stage===4||S.shape==='pine'?S.c:S.leaf;
      var trP2=addTrunkAndRoots(T,g,Htot*.88+lift,rBase,rBase*.22,bark,seed,isCyp?.03:.05);
      if(isBald)for(var kn=0;kn<4;kn++){var ka=kn*1.57+.8;addM(g,new T.ConeGeometry(.034*k,.14*k,6),trP2.mat,Math.cos(ka)*rBase*2.2,.07*k,Math.sin(ka)*rBase*2.2);}
      var pClu=[],tiers=5,yStart=Htot*.28+lift;
      for(var ti=0;ti<tiers;ti++){
        var tt=ti/(tiers-1),yy=yStart+tt*(Htot*.68),wR=(isCyp?.70:isBald?.64:.72)*(1-tt*.72)*k*(big?1.08:1);
        var cc=trP2.at(clamp01(yy/(Htot*.88+lift))),nB=Math.max(3,Math.round(6-tt*3));
        pClu.push({x:cc.x,y:yy+.06*k,z:cc.z,r:Math.max(.18,(.42-tt*.18)*k),sy:.76,cards:3});
        for(var bi=0;bi<nB;bi++){
          var a=bi*Math.PI*2/nB+ti*.72;
          pClu.push({x:cc.x+Math.cos(a)*wR*.78,y:yy,z:cc.z+Math.sin(a)*wR*.78,r:Math.max(.16,(.36-tt*.15)*k),sy:.7,cards:3});
        }
      }
      pClu.push({x:trP2.top.x,y:Htot+lift+.04*k,z:trP2.top.z,r:.22*k,sy:1.1,cards:3});
      g.add(buildCanopy(T,pClu,'pine',colP,'',seed));
      if(stage===4&&!S.plain){
        // 聖誕冬日雪帽與星星
        var snClu=pClu.filter(function(_,idx){return idx%2===0;}).map(function(q){return {x:q.x,y:q.y+.08*k,z:q.z,r:q.r*.72,sy:.45,cards:2};});
        g.add(buildCanopy(T,snClu,'pine','#FFFDFC','',seed+9));
        addM(g,new T.OctahedronGeometry(.14),stdMat(T,'#F8D662',{rough:.3,metal:.25,em:'#F6C43A',ei:.35}),trP2.top.x,Htot+lift+.28*k,trP2.top.z);
      }
      return g;
    }

    // 7. 銀杏（手繪扇形金黃／翠綠銀杏雲冠！）
    if(S.shape==='fan'){
      var Hg=(big?2.05:1.72)*k,rBg=(.14*k+.03)*tk,colG=stage===4?S.c:S.leaf;
      var trG=addTrunkAndRoots(T,g,Hg*.76,rBg,rBg*.42,bark,seed,.05);
      var gClu=[
        {x:trG.top.x,y:Hg*.96,z:trG.top.z,r:.42*k,cards:3},
        {x:trG.top.x,y:Hg*.76,z:trG.top.z,r:.52*k,cards:4},
        {x:trG.top.x-.46*k,y:Hg*.68,z:trG.top.z+.18*k,r:.42*k,cards:3},
        {x:trG.top.x+.48*k,y:Hg*.70,z:trG.top.z-.16*k,r:.42*k,cards:3},
        {x:trG.top.x+.1*k,y:Hg*.66,z:trG.top.z+.44*k,r:.40*k,cards:3},
        {x:trG.top.x-.14*k,y:Hg*.70,z:trG.top.z-.42*k,r:.40*k,cards:3},
        {x:trG.top.x-.26*k,y:Hg*.86,z:trG.top.z-.16*k,r:.36*k,cards:3},
        {x:trG.top.x+.28*k,y:Hg*.86,z:trG.top.z+.18*k,r:.36*k,cards:3}
      ];
      g.add(buildCanopy(T,gClu,'ginkgo',colG,'',seed));
      return g;
    }

    // 8. 紫藤 / 阿勃勒（曲幹＋翠綠水彩傘冠＋20 串雙面手繪垂墜花簾！）
    if(S.shape==='drape'){
      var Hd=(big?1.64:1.1)*k,rBd=(.14*k+.03)*tk,colD=S.leaf||'#86BC6C';
      var trD=addTrunkAndRoots(T,g,Hd,rBd,rBd*.56,bark,seed,.09);
      for(var dl=0;dl<4;dl++){
        var da=dl*Math.PI/2+.4,endD=new T.Vector3(trD.top.x+Math.cos(da)*.62*k,trD.top.y+.32*k,trD.top.z+Math.sin(da)*.62*k);
        addM(g,branchGeo(T,[[trD.at(.84).x,trD.at(.84).y,trD.at(.84).z],[endD.x,endD.y,endD.z]],.045*k+.01,.02*k+.006,6,5,false),trD.mat);
      }
      var dClu=[
        {x:trD.top.x,y:trD.top.y+.52*k,z:trD.top.z,r:.56*k,sy:.66,cards:4},
        {x:trD.top.x-.58*k,y:trD.top.y+.36*k,z:trD.top.z+.22*k,r:.44*k,sy:.65,cards:3},
        {x:trD.top.x+.6*k,y:trD.top.y+.38*k,z:trD.top.z-.2*k,r:.44*k,sy:.65,cards:3},
        {x:trD.top.x+.2*k,y:trD.top.y+.38*k,z:trD.top.z+.54*k,r:.42*k,sy:.65,cards:3},
        {x:trD.top.x-.2*k,y:trD.top.y+.38*k,z:trD.top.z-.54*k,r:.42*k,sy:.65,cards:3}
      ];
      g.add(buildCanopy(T,dClu,'foliage',colD,'',seed));
      if(stage===4&&S.dot){
        var drMat=stdMat(T,'#FFFFFF',{map:clusterTex(T,'drape',S.dot,''),texKey:'dr_'+S.dot,rough:.66,em:S.dot,ei:.2,dbl:true,at:.28});
        for(var c9=0;c9<18;c9++){
          var ring=c9<12?.68:.38,a9=(c9/(c9<12?12:6))*Math.PI*2+(c9>=12?.4:0);
          var rx=trD.top.x+Math.cos(a9)*ring*k,rz=trD.top.z+Math.sin(a9)*ring*k;
          var len=(.56+(c9%4)*.11)*k,wid=(.21+(c9%3)*.035)*k,ry=trD.top.y+.28*k;
          var p1=addM(g,new T.PlaneGeometry(wid,len),drMat,rx,ry-len*.5,rz);p1.rotation.y=a9;
          var p2=addM(g,new T.PlaneGeometry(wid,len),drMat,rx,ry-len*.5,rz);p2.rotation.y=a9+Math.PI/2;
        }
      }
      return g;
    }

    // 9. 全部 23 種 TREE_FORM 樹種（櫻花、楓樹、橘子、蘋果、藍花楹、鳳凰木、風鈴木、九重葛、柿子、芒果、荔枝、冬青…）
    var F0=F||{f:'dome',w:1,h:1,t:1};
    var w=F0.w||1, h=F0.h||1, f=F0.f||'dome';
    var T0=f==='mound'?0:Math.max(k*(big?1.42:1)*(F0.t||1),big?k*1.17:0);
    var col=stage===4?S.c:S.leaf;
    var clusters=[], limbs=[], tr=null, ox=0, oz=0;

    if(f==='mound'){
      for(var m6=0;m6<7;m6++){var a6=(m6/7)*Math.PI*2;clusters.push({x:Math.cos(a6)*.34*w*k,y:(.24+(m6%2)*.09)*k,z:Math.sin(a6)*.34*w*k,r:.32*k,sy:.82,cards:3});}
      clusters.push({x:0,y:.48*h*k,z:0,r:.36*k,sy:.85,cards:4});
    }else if(f==='umbrella'){
      var Rr=.82*w*k,cy2=T0+.44*h*k;
      tr=addTrunkAndRoots(T,g,T0,(.14*k+.028)*tk,(.078*k+.02)*tk,bark,seed,.09);
      ox=tr.top.x;oz=tr.top.z;
      for(var l=0;l<4;l++){var al=l/4*Math.PI*2+R(l)*.5;limbs.push(new T.Vector3(ox+Math.cos(al)*Rr*.68,cy2-.04*k,oz+Math.sin(al)*Rr*.68));}
      clusters.push({x:ox,y:cy2+.28*h*k,z:oz,r:.58*k,sy:.72,cards:4});
      for(var u1=0;u1<6;u1++){var au=u1/6*Math.PI*2+.3;clusters.push({x:ox+Math.cos(au)*Rr*.78,y:cy2+.02*h*k,z:oz+Math.sin(au)*Rr*.78,r:.44*k,sy:.68,cards:3});}
      for(var u2=0;u2<4;u2++){var au2=u2/4*Math.PI*2+.7;clusters.push({x:ox+Math.cos(au2)*Rr*.42,y:cy2+.2*h*k,z:oz+Math.sin(au2)*Rr*.42,r:.42*k,sy:.72,cards:3});}
    }else if(f==='cone'){
      var H4=1.35*h*k,B4=.58*w*k,y0=T0*(big ? .97 : .45);
      tr=addTrunkAndRoots(T,g,y0+H4*.65,(.13*k+.028)*tk,(.05*k+.015)*tk,bark,seed,.03);
      ox=tr.top.x;oz=tr.top.z;
      for(var j4=0;j4<4;j4++){
        var tt4=j4/3,y4=y0+.2*k+tt4*H4*.72,r4=B4*(1-tt4*.72),n4=Math.max(1,5-j4);
        clusters.push({x:ox*.5,y:y4+.08*k,z:oz*.5,r:(.36-tt4*.14)*k,cards:3});
        for(var q4=0;q4<n4;q4++){var a4=q4/n4*Math.PI*2+j4*.6;clusters.push({x:ox*.5+Math.cos(a4)*r4*.68,y:y4,z:oz*.5+Math.sin(a4)*r4*.68,r:(.3-tt4*.1)*k,cards:3});}
      }
    }else if(f==='tiers'){
      tr=addTrunkAndRoots(T,g,T0,(.14*k+.028)*tk,(.068*k+.018)*tk,bark,seed,.04);
      ox=tr.top.x;oz=tr.top.z;
      [[.48,.56],[.72,.44],[.94,.3]].forEach(function(tq,ti){
        var c5=tr.at(tq[0]),y5=T0*tq[0]+.2*k;
        for(var b5=0;b5<4;b5++){
          var a5=b5*1.5708+ti*.72,L5=tq[1]*w*k,ex=new T.Vector3(c5.x+Math.cos(a5)*L5,y5+.08*k,c5.z+Math.sin(a5)*L5);
          addM(g,branchGeo(T,[[c5.x,y5-.04*k,c5.z],[ex.x,ex.y,ex.z]],.026*k+.008,.012*k+.004,5,4,false),tr.mat);
          clusters.push({x:ex.x,y:ex.y+.06*k,z:ex.z,r:.26*k,sy:.68,cards:3});
        }
      });
      clusters.push({x:ox,y:T0+.32*k,z:oz,r:.32*k,cards:3});
    }else{
      // dome / oval / spread / vase
      var ov=f==='oval',RX=(ov?.56:.72)*w*k,RY=(ov?.68:.54)*h*k,cy=T0+RY*.68;
      tr=addTrunkAndRoots(T,g,T0+.18*k,(.14*k+.028)*tk,(.074*k+.02)*tk,bark,seed,.07);
      ox=tr.top.x;oz=tr.top.z;
      for(var c1=0;c1<4;c1++){var a1=c1*Math.PI/2+R(c1)*.6;limbs.push(new T.Vector3(ox+Math.cos(a1)*RX*.65,cy-.04*k,oz+Math.sin(a1)*RX*.65));}
      clusters.push({x:ox,y:cy+.24*RY,z:oz,r:Math.min(RX,RY)*.76,cards:4});
      for(var i2=0;i2<6;i2++){
        var a2=i2/6*Math.PI*2+R(i2)*.35;
        clusters.push({x:ox+Math.cos(a2)*RX*.74,y:cy+(i2%2?.08:-.08)*RY,z:oz+Math.sin(a2)*RX*.74,r:.42*k*(ov?.9:1.02),cards:3});
      }
      clusters.push({x:ox-.24*RX,y:cy+.34*RY,z:oz+.18*RX,r:.38*k,cards:3});
      clusters.push({x:ox+.26*RX,y:cy+.32*RY,z:oz-.2*RX,r:.38*k,cards:3});
    }

    if(tr&&limbs.length){
      var baseBr=tr.at(.84);
      limbs.forEach(function(e){
        var mid=baseBr.clone().lerp(e,.52);mid.y+=.08*k;
        addM(g,branchGeo(T,[[baseBr.x,baseBr.y,baseBr.z],[mid.x,mid.y,mid.z],[e.x,e.y,e.z]],(.052*k+.012)*tk,(.022*k+.007)*tk,6,5,false),tr.mat);
      });
    }

    // 決定該樹種與當前季節的水彩葉冠類型
    var autumnMaple=!!(F0.star&&S.dot);
    var isBlossomCrown=stage===4&&BLOSSOM_TREES[sp]&&S.c!==S.leaf;
    var kind=F0.star?'maple':isBlossomCrown?(sp==='cherry'?'sakura':'blossom'):'foliage';
    var acc=F0.star?(autumnMaple?'autumn':''):(isBlossomCrown?(S.dot||''):'');

    g.add(buildCanopy(T,clusters,kind,col,acc,seed));

    // 果樹果實 / 春日小花 / 冬青紅果 / 桂花 / 油桐花點綴
    if(stage===4&&S.dot&&!autumnMaple&&!isBlossomCrown){
      var fr=F0.fr||(S.sd?.058:.082), isFl=!!(S.florets||sp==='osmanthus'||sp==='tung');
      clusters.forEach(function(cl,ci){
        var d=new T.Vector3(cl.x-ox,0,cl.z-oz);
        if(d.lengthSq()<1e-4)d.set(Math.cos(ci*1.7),0,Math.sin(ci*1.7));
        d.normalize();
        var fx=cl.x+d.x*cl.r*.78, fy=F0.hang?(cl.y-cl.r*.45):(cl.y+cl.r*((ci%3)*.22-.1)), fz=cl.z+d.z*cl.r*.78;
        if(isFl)addSmallFloret(T,g,S.dot,fx,fy,fz,sp==='osmanthus'?.58:.85);
        else addFruit(T,g,sp,S.dot,fx,fy,fz,fr,!!F0.hang,!!F0.long);
      });
    }

    return g;
  }

  /* ── 9. 對外介面：供 garden3d.js 的 model() 呼叫 ── */
  window.GardenFlora={
    build:function(T,sp,S,stage,big,F){
      _T=T;
      var g=new T.Group();
      if(stage===0){
        var sd=addM(g,new T.SphereGeometry(.11,12,10),stdMat(T,'#DFB484',{rough:.75,em:'#C49562',ei:.12}),0,.06,0);
        sd.scale.set(1,.72,.92);return g;
      }
      if(stage===1){
        var tip=stemAndLeaves(T,g,S,{h:.36,bx:.02,bz:.01,r:.024,ln:0});
        var lm=leafMat(T,S.leaf||'#88C468',S.stem||'#5C964A');
        var lg=petalGeo(T,{l:.24,w:.14,cup:-.025,arch:.08,pinch:.22,wa:.55,su:5,sv:6});
        var l1=addM(g,lg,lm,tip.x,tip.y-.02,tip.z);l1.rotation.y=.2;l1.rotation.x=.95;
        var l2=addM(g,lg,lm,tip.x,tip.y-.04,tip.z);l2.rotation.y=Math.PI+.2;l2.rotation.x=1.02;
        return g;
      }
      if(S.kind==='flower')return buildFlower(T,sp,S,stage);
      return buildTree(T,sp,S,stage,big,F);
    }
  };
})();
