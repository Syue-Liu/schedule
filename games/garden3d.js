/* 記憶小森林的 3D 花園（three.js 0.160）
   地上的小島：一片花園空地，中間是土（花園升級最多 12 塊），外圍一圈森林、一圈沙土小路；一邊有個小泉水池，泉水流成小溪繞過花園、流進旁邊的小湖；
   外面是一直到地平線的草原、小山丘和樹，遠方一圈山脈。升級會開放新土地（用小路接到花園外面），每塊多三塊土、也多很多地方種森林。
   森林的樹可以「移植」：點空地選新位置；長大中的植物可以搬到別塊土（點有植物的土就交換）。
   花園左後方的草地跟著時間換：白天溜滑梯、盪鞦韆，傍晚長椅看夕陽，晚上營火烤棉花糖；學和綾會自己過去玩，點它們也會叫他們來。
   季節（春櫻花瓣、夏天更多螢火蟲、秋天落葉和紅樹、冬天淡淡的）和天氣（晴、多雲、下雨撐傘、下雪）跟著 garden.html 算好的日期走，兩支手機一樣。
   裝飾品（信箱、路燈、花拱門、風車、稻草人、鳥屋、野餐墊）從 garden.html 的 D.decor 傳進來；擺放、移動跟移植一樣點草地選位置。
   紀念日（st.party）：氣球、彩帶紙片、空中的橫幅、生日蛋糕、壽星的派對帽，晚上放煙火。
   學和綾會走去開放的新土地散步：從花園的路口走到外圈沙土小路、沿著小路走到那塊地（過溪走橋），逛一逛再走回來。
   學和綾、三隻寵物在島上散步，偶爾走去摸摸寵物、跟對方打招呼；蝴蝶、蜜蜂、小鳥會飛來玩，害蟲會跑到植物上。
   拖曳轉一圈、兩指（或滾輪）拉近；點土種樹、點植物澆水、點害蟲抓走、點小鳥收禮物、點森林的樹看回憶。天空跟著現在幾點變。
   garden.html：Garden3D.init(盒子,{plot,plant,tree,pest,bird,land,moveSel}) → update({slots,open,lands,forest}) → water(id)、shoo(id)、hop()；
   移植：move('tree'|'plot',id) 開始 → 使用者點了目標就呼叫 hooks.moveSel → moveEnd()；freeSpot()、forestPos() 給 garden.html 存位置。
   植物的種類、顏色都用 garden.html 的 SP。 */
var Garden3D=(function(){
  var SRC='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
  var T=null,R,scene,curScene,activeWorld='home',worldMods={},worldLoads={},homeCam=null,travelBoat=null,travelHit=null,cam,box,hooks,clock,GM,mats={},geos={},cloudMat,dropMat,waterMat,heartTex,hitMat;
  var WORLD_DEF={
    island:{url:'./garden-island.js?v=polish2',fn:'createIsland',maxR:54},
    beach:{url:'./garden-beach.js?v=lux5',fn:'createBeach',maxR:44},
    onsen:{url:'./garden-onsen.js?v=lux3',fn:'createOnsen',maxR:38},
    cafe:{url:'./garden-cafe.js?v=lux4',fn:'createCafe',maxR:32}
  };
  function curW(){return activeWorld!=='home'?worldMods[activeWorld]||null:null;}
  var plots=[],trees={},pets=[],people=[],visitors=[],fx=[],flecks=[],ducks=[],duckRipples=[],koiFish=[],sunMotes=[],sunPatches=[],dandSeeds=[],frogObj=null,seasonDeco={spring:null,summer:null,autumn:null,winter:null},pondRipple=null,lake=null,stars,flies=[],clouds,bgSpinners=[],thSmoke=[],skyBow=null,meteorT=16,sun,hemi,skyAt=0,night=0,nextVisit=0,spots=[],flow=[],bridges=[],lands={},pondP=null,mv=null,lastSt=null,showPlantNames=false,tgoal=null,rgoal=0,agoal=null,egoal=null;
  var tScale=1,az=.45,el=.62,rad=0,fitR=-1,tgt,ptrs={},pinch0=0,rad0=0,down=null,idleAt=Date.now(),running=false,vis=true,now=0;
  // 小島半徑、散步的那一圈、泉水池（溪的源頭）在哪個方向、溪水往小湖流出去的方向
  var ISL=8.6,RING=[4.65,7.1],MT=-2.2,WF=-.15;
  // 遊樂區：花園左後方的草地（中心的方向、離中間多遠）；裡面用「區域座標」：x 沿著圓周、z 往外（正的是外面）
  var AREA_A=-2.75,AREA_R=7.35,AREA_ROT=Math.atan2(Math.cos(AREA_A),Math.sin(AREA_A)),SLIDE_Y=1.82,SWING_Y=1.95;
  function AWp(x,z){var c=Math.cos(AREA_A),s=Math.sin(AREA_A);return {x:c*AREA_R+x*s+z*c,z:s*AREA_R-x*c+z*s};}
  function AP(x,z){var q=AWp(x,z);return {a:Math.atan2(q.z,q.x),r:Math.hypot(q.x,q.z)};}
  function toArea(x,z){var c=Math.cos(AREA_A),s=Math.sin(AREA_A),dx=x-c*AREA_R,dz=z-s*AREA_R;return {x:dx*s-dz*c,z:dx*c+dz*s};}
  function inArea(x,z,m){var l=toArea(x,z);m=m||0;return l.x>-2.6-m&&l.x<2.6+m&&l.z>-.8-m&&l.z<1.45+m;}
  // 溪流最後往外流進小湖的幾個點（半徑、方向）
  var FLOW_OUT=[[6.6,WF-.24],[7.25,WF-.13],[7.95,WF-.05],[ISL+.1,WF],[9.5,WF+.03]];
  // 十二塊土：中間六塊先開，升級再開前後、左右
  // 中間 12 塊土（比一開始拉開 12%，土和花比較不擠）
  var PLOT=[[-2.46,-1.23],[0,-1.23],[2.46,-1.23],[-2.46,1.23],[0,1.23],[2.46,1.23],[-1.23,-3.36],[1.23,-3.36],[-1.23,3.36],[1.23,3.36],[-4.5,0],[4.5,0]];
  // 新土地：四塊，從花園外圈的小路接出去（a 方向、r 中心離島中間多遠、R 半徑、vo 看它的時候鏡頭偏一點，避開樹屋）；每塊三塊土排一排
  // west（樹屋旁的大空地）改建為直接開放的「遊樂區」，白天溜滑梯、雙人鞦韆、雨天涼亭與五款寵物遊樂設施都在這裡；orchard 保持原樣不影響原本花田與果樹
  var LAND_IDS=['orchard','west','hill','lake'],LAND_GEO={orchard:{a:-.95,r:14.6,R:4.6},west:{a:3.0,r:14.6,R:4.6,vo:.9},hill:{a:-1.95,r:14.8,R:4.4},lake:{a:.75,r:14.6,R:4.4}};
  LAND_IDS.forEach(function(id){var L=LAND_GEO[id];L.id=id;var cx=Math.cos(L.a)*L.r,cz=Math.sin(L.a)*L.r,vx=-Math.sin(L.a),vz=Math.cos(L.a);L.c={x:cx,z:cz};L.p0=PLOT.length;[-1.7,0,1.7].forEach(function(k){PLOT.push([+(cx+vx*k).toFixed(2),+(cz+vz*k).toFixed(2)]);});});
  // 新遊樂區座標系（以樹屋旁空地 west 圓心為原點，+z 朝外、-z 朝花園入口、+x 沿順時針切線）；PG_OZ 為學和綾白天設施在園區後方偏移
  var PG_LAND='west',PG_A=LAND_GEO[PG_LAND].a,PG_R=LAND_GEO[PG_LAND].r,PG_ROT=Math.atan2(Math.cos(PG_A),Math.sin(PG_A)),PG_OZ=1.35;
  var FACE_PG_OUT=PG_ROT,FACE_PG_IN=PG_ROT+Math.PI,FACE_PG_X=Math.atan2(Math.sin(PG_A),-Math.cos(PG_A));
  function PGWp(x,z){var L=LAND_GEO[PG_LAND],c=Math.cos(PG_A),s=Math.sin(PG_A);return {x:L.c.x+x*s+z*c,z:L.c.z-x*c+z*s};}
  function PGW(x,y,z){var q=PGWp(x,z);return new T.Vector3(q.x,y,q.z);}
  function PGP(x,z){var q=PGWp(x,z);return {a:Math.atan2(q.z,q.x),r:Math.hypot(q.x,q.z)};}
  function toPlay(x,z){var L=LAND_GEO[PG_LAND],c=Math.cos(PG_A),s=Math.sin(PG_A),dx=x-L.c.x,dz=z-L.c.z;return {x:dx*s-dz*c,z:dx*c+dz*s};}
  function inPlay(x,z,m){var l=toPlay(x,z);m=m||0;return Math.hypot(l.x,l.z)<3.35+m||(Math.abs(l.x)<.95+m&&l.z<=0&&l.z>-4.65-m);}
  function landOf(i){for(var j=0;j<LAND_IDS.length;j++){var L=LAND_GEO[LAND_IDS[j]];if(i>=L.p0&&i<L.p0+3)return L;}return null;}
  // 這個點在不在新土地上（m 多留一點邊）；草原上的樹和灌木要讓開
  function onLand(x,z,m){for(var j=0;j<LAND_IDS.length;j++){var L=LAND_GEO[LAND_IDS[j]];if(Math.hypot(x-L.c.x,z-L.c.z)<L.R+m)return true;var u=x*Math.cos(L.a)+z*Math.sin(L.a),v=-x*Math.sin(L.a)+z*Math.cos(L.a);if(u>ISL&&u<L.r&&Math.abs(v)<.8+m)return true;}return false;}
  var DRYC=null,WETC=null,TRUNK='#B98B6B',SOIL='#9C7258',GRASS='#A7CF8E',WATER='#7FC4E4',PS=1.45;

  /* ── 小工具：卡通材質（三階明暗）、共用的形狀 ── */
  function M(c){if(!mats[c])mats[c]=new T.MeshToonMaterial({color:new T.Color(c),gradientMap:GM});return mats[c];}
  function mesh(g,c,x,y,z){var m=new T.Mesh(g,typeof c==='string'?M(c):c);m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;return m;}
  function ball(r,d){var k='b'+r+'_'+d;return geos[k]||(geos[k]=new T.IcosahedronGeometry(r,d==null?1:d));}
  function cyl(a,b,h,s){var k='c'+[a,b,h,s];return geos[k]||(geos[k]=new T.CylinderGeometry(a,b,h,s||8));}
  function cone(r,h,s){var k='k'+[r,h,s];return geos[k]||(geos[k]=new T.ConeGeometry(r,h,s||8));}
  function rnd(i){var x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}
  function polar(r,a){return {x:Math.cos(a)*r,z:Math.sin(a)*r};}
  function hit(r,data){var m=new T.Mesh(ball(r,0),hitMat);m.visible=false;m.userData=data;return m;}
  /* ── 省效能：把一起動（或都不動）的小零件合成一個，同一種材質合成一份，畫一格少很多次 ──
     root 底下的 mesh 照材質分堆合起來（座標換成 root 自己的）；會自己動的東西標 userData.dyn、或放在 stop 裡就不合 */
  function mergeList(list,inv){
    var pos=[],nor=[],uv=[],hasUv=list.every(function(c){return !!(c.geometry&&c.geometry.attributes&&c.geometry.attributes.uv);});
    var m=new T.Matrix4(),nm=new T.Matrix3(),v=new T.Vector3(),n=new T.Vector3();
    list.forEach(function(c){
      var g=c.geometry.index?c.geometry.toNonIndexed():c.geometry,P=g.attributes.position,N=g.attributes.normal,U=hasUv?g.attributes.uv:null;
      m.multiplyMatrices(inv,c.matrixWorld);nm.getNormalMatrix(m);var flip=m.determinant()<0;
      for(var i=0;i<P.count;i++){
        var j=flip?i-i%3+2-i%3:i;
        v.fromBufferAttribute(P,j).applyMatrix4(m);pos.push(v.x,v.y,v.z);
        if(N){n.fromBufferAttribute(N,j).applyMatrix3(nm).normalize();nor.push(n.x,n.y,n.z);}else nor.push(0,1,0);
        if(U)uv.push(U.getX(j),U.getY(j));
      }
      if(g!==c.geometry)g.dispose();
    });
    var geo=new T.BufferGeometry();geo.userData.gardenMerged=true;
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    if(hasUv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeBoundingSphere();return geo;
  }
  function bake(root,stop){
    root.updateMatrixWorld(true);
    var inv=new T.Matrix4().copy(root.matrixWorld).invert(),bins={};
    (function walk(o){o.children.slice().forEach(function(c){
      if(c.userData.dyn||(stop&&stop.indexOf(c)>=0))return;
      if(c.isMesh&&!c.isInstancedMesh&&c.visible&&c.material!==hitMat&&!Array.isArray(c.material)&&!c.children.length){var k=c.material.uuid+(c.castShadow?'c':'')+(c.receiveShadow?'r':'');(bins[k]=bins[k]||{m:c.material,cs:c.castShadow,rs:c.receiveShadow,list:[]}).list.push(c);}
      else if(!c.isMesh&&!c.isSprite&&!c.isPoints&&!c.isLight)walk(c);
    });})(root);
    Object.keys(bins).forEach(function(k){var B=bins[k];if(B.list.length<2)return;var mm=new T.Mesh(mergeList(B.list,inv),B.m);mm.castShadow=B.cs;mm.receiveShadow=B.rs;B.list.forEach(function(c){c.parent.remove(c);if(c.geometry&&c.geometry.userData&&c.geometry.userData.gardenMerged)c.geometry.dispose();});root.add(mm);});
    return root;
  }
  function angDiff(a,b){var d=a-b;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return d;}

  /* ── 植物：三階卡通光影＋低面數立體植物幾何快取，支援 bake() 合併 ── */
  function clamp01(v){return v<0?0:v>1?1:v;}
  function hex3(c){c.r=clamp01(c.r);c.g=clamp01(c.g);c.b=clamp01(c.b);return '#'+c.getHexString();}
  function shade3(hex,f){var c=new T.Color(hex);c.multiplyScalar(f);return hex3(c);}
  function mix3(a,b,t){var c=new T.Color(a);c.lerp(new T.Color(b),clamp01(t));return hex3(c);}
  function hsl3(hex,dh,ds,dl){var c=new T.Color(hex);c.offsetHSL(dh||0,ds||0,dl||0);return hex3(c);}
  function spSeed(sp){var s=0;for(var i=0;i<sp.length;i++)s=(s*31+sp.charCodeAt(i))%997;return s;}
  var BARK={
    cherry:'#7A564D',plum:'#5F4840',wintersweet:'#5F4840',peach:'#8C6854',apple:'#8A6652',persimmon:'#7E5F4E',
    orange:'#95755B',lemon:'#97785E',kumquat:'#95755B',pomelo:'#8F7259',maple:'#8A7162',ginkgo:'#9E8772',
    pine:'#7D5642',cypress:'#8C533D',baldcypress:'#8F5D46',kapok:'#948679',flame:'#9A7D68',jacaranda:'#967C68',
    trumpet:'#947964',tung:'#927A66',fringe:'#947E6B',goldshower:'#8A6C56',wisteria:'#846652',willow:'#7E6856',
    mango:'#7D604C',lychee:'#7A5E4B',chestnut:'#775C4A',osmanthus:'#826856',holly:'#6B584B',bougain:'#7A5A44'
  };
  function barkOf(sp){return BARK[sp]||TRUNK;}
  function orientY(obj,dir){
    var d=dir.clone(),l=d.length();if(l<1e-5)return obj;d.divideScalar(l);
    if(d.y<-.9999)obj.quaternion.set(1,0,0,0);
    else obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d);
    return obj;
  }
  function rodT(g,a,b,r0,r1,col,seg){
    var d=new T.Vector3().subVectors(b,a),len=d.length();if(len<1e-4)return null;
    var s=seg||6,k0=Math.max(1,Math.round(r0*100)),k1=Math.max(1,Math.round(r1*100)),key='rt'+k0+'_'+k1+'_'+s;
    var geo=geos[key]||(geos[key]=new T.CylinderGeometry(k1/100,k0/100,1,s));
    var m=mesh(geo,col);m.scale.y=len;m.position.copy(a).addScaledVector(d,.5);orientY(m,d);g.add(m);return m;
  }
  function curvedStem(g,h,r,col,bx,bz,segs){
    var n=segs||4,p0=new T.Vector3(0,0,0),p1=new T.Vector3((bx||0)*.35,h*.58,(bz||0)*.35),p2=new T.Vector3(bx||0,h,bz||0);
    var at=function(t){t=clamp01(t);var u=1-t;return new T.Vector3(u*u*p0.x+2*u*t*p1.x+t*t*p2.x,u*u*p0.y+2*u*t*p1.y+t*t*p2.y,u*u*p0.z+2*u*t*p1.z+t*t*p2.z);};
    for(var i=0;i<n;i++){var t0=i/n,t1=(i+1)/n;rodT(g,at(t0),at(t1),r*(1-t0*.32),r*(1-t1*.32),col,5);}
    var tan=new T.Vector3().subVectors(p2,p1);if(tan.lengthSq()<1e-6)tan.set(0,1,0);else tan.normalize();
    return {p:p2,tan:tan,at:at};
  }
  function curvedTrunk(g,H,rBot,rTop,col,seed,lean){
    var ln=lean==null?.08:lean,a=rnd(seed+11)*6.283,bx=Math.cos(a)*H*ln,bz=Math.sin(a)*H*ln;
    var p0=new T.Vector3(0,0,0),p1=new T.Vector3(bx*.28,H*.52,bz*.28),p2=new T.Vector3(bx,H,bz);
    var at=function(t){t=clamp01(t);var u=1-t;return new T.Vector3(u*u*p0.x+2*u*t*p1.x+t*t*p2.x,u*u*p0.y+2*u*t*p1.y+t*t*p2.y,u*u*p0.z+2*u*t*p1.z+t*t*p2.z);};
    var segs=4;
    for(var i=0;i<segs;i++){var t0=i/segs,t1=(i+1)/segs;rodT(g,at(t0),at(t1),rBot+(rTop-rBot)*t0,rBot+(rTop-rBot)*t1,col,7);}
    return {top:p2,at:at};
  }
  function addRoots(g,rBot,col,seed,k){
    var sc=k==null?1:k;
    for(var i=0;i<4;i++){
      var a=i*Math.PI/2+rnd(seed+i*3.7)*.55,rOut=rBot*(1.85+rnd(seed+i*5.1)*.55);
      var p0=new T.Vector3(Math.cos(a)*rBot*.42,rBot*1.25*sc,Math.sin(a)*rBot*.42);
      var p1=new T.Vector3(Math.cos(a)*rOut*.62,rBot*.42*sc,Math.sin(a)*rOut*.62);
      var p2=new T.Vector3(Math.cos(a)*rOut,.005,Math.sin(a)*rOut);
      rodT(g,p0,p1,rBot*.44,rBot*.3,col,5);rodT(g,p1,p2,rBot*.3,rBot*.11,col,5);
    }
  }
  /* ── 快取立體植物幾何（頂點變形 t 一律 clamp [0,1]，避免 Float32 NaN 法向量黑面） ── */
  function fixNormals(g){
    g.computeVertexNormals();
    var N=g.attributes.normal;
    if(N)for(var i=0;i<N.count;i++){
      var nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i);
      if(!isFinite(nx)||!isFinite(ny)||!isFinite(nz)||nx*nx+ny*ny+nz*nz<1e-6)N.setXYZ(i,0,1,0);
    }
    return g;
  }
  function cacheMerged(key,buildFn){
    if(geos[key])return geos[key];
    var grp=new T.Group();buildFn(grp);grp.updateMatrixWorld(true);
    var list=[];grp.traverse(function(c){if(c.isMesh)list.push(c);});
    var geo=mergeList(list,new T.Matrix4());geo.userData.gardenMerged=false;
    return geos[key]=geo;
  }
  function petalG(kind){
    var k='pt_'+kind;if(geos[k])return geos[k];
    var g=new T.SphereGeometry(1,5,4),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01((y+1)*.5),wf,tf,cup,arch,extra=0,xShift=0;
      if(kind==='point'){wf=.42*(.35+.72*Math.sin(Math.pow(t,.72)*Math.PI)+.18*(1-t));tf=.11*(1-.42*t);cup=.14;arch=.26;}
      else if(kind==='cup'){wf=.58*(.55+.55*Math.sin(clamp01(t*.92)*Math.PI));tf=.12*(1-.3*t);cup=.34;arch=-.12;}
      else if(kind==='wide'){wf=.7*(.38+.82*Math.pow(t,.52));tf=.1*(1-.35*t);cup=.16;arch=.25;extra=.045*Math.sin(x*5)*Math.pow(t,1.25);}
      else if(kind==='narrow'){wf=.23*(.48+.55*(1-.45*t));tf=.09*(1-.4*t);cup=.08;arch=.44;}
      else if(kind==='reflex'){wf=.42*(.42+.62*Math.pow(1-t,.38));tf=.1*(1-.35*t);cup=.14;arch=.36;xShift=.05*Math.sin(t*Math.PI);}
      else{wf=.48*(.52+.56*Math.pow(t,.45));tf=.11*(1-.38*t);cup=.18;arch=.2;}
      var nx=x*wf+xShift,nz=z*tf-cup*x*x*Math.sin(t*Math.PI)+arch*t*t+extra;
      P.setXYZ(i,nx,t,nz);
    }
    P.needsUpdate=true;return geos[k]=fixNormals(g);
  }
  function leafG(kind){
    var k='lf_'+kind;if(geos[k])return geos[k];
    if(kind==='pad'){
      var gp=new T.SphereGeometry(1,10,4),Pp=gp.attributes.position;
      for(var ip=0;ip<Pp.count;ip++){
        var xp=Pp.getX(ip),yp=Pp.getY(ip),zp=Pp.getZ(ip),r=clamp01(Math.hypot(xp,zp)),ang=Math.atan2(zp,xp);
        var notch=1-.48*Math.exp(-ang*ang/.14);
        Pp.setXYZ(ip,xp*notch,yp*.055+.075*r*r,zp*notch);
      }
      Pp.needsUpdate=true;return geos[k]=fixNormals(gp);
    }
    var g=new T.SphereGeometry(1,kind==='palm'?7:5,kind==='palm'?5:4),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01((z+1)*.5),nx,ny,nz;
      if(kind==='heart'){
        nx=x*.6*(.52+.82*Math.pow(1-t,.62));
        ny=y*.08+.18*Math.sin(t*Math.PI)-.14*t*t+.1*Math.abs(x)*Math.sin(t*Math.PI);
        nz=t-.11*(1-t)*x*x;
      }else if(kind==='blade'){
        nx=x*.16*(.52+.58*(1-t));
        ny=y*.055+.36*Math.sin(clamp01(t*.86)*Math.PI)-.28*t*t+.045*Math.abs(x);
        nz=t;
      }else if(kind==='palm'){
        nx=x*.34*(.38+.66*Math.sin(t*Math.PI))*(.8+.2*Math.cos(t*Math.PI*10));
        ny=y*.055+.26*Math.sin(clamp01(t*.82)*Math.PI)-.44*t*t+.085*Math.abs(x);
        nz=t;
      }else{
        nx=x*.38*(.42+.68*Math.pow(1-t,.36));
        ny=y*.08+.22*Math.sin(t*Math.PI)-.15*t*t+.1*Math.abs(x)*Math.sin(t*Math.PI);
        nz=t;
      }
      P.setXYZ(i,nx,ny,nz);
    }
    P.needsUpdate=true;return geos[k]=fixNormals(g);
  }
  function trumpetG(){
    if(geos.trumpet)return geos.trumpet;
    var pts=[[0.004,0],[0.06,0],[0.095,0.28],[0.21,0.58],[0.42,0.84],[0.6,0.98],[0.62,1.0],[0.57,1.0],[0.38,0.82],[0.17,0.56],[0.065,0.26],[0.035,0.06],[0.004,0.05]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,10),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01((y-.55)/.45),a=Math.atan2(z,x),sc=1+.085*Math.cos(5*a)*t;
      P.setXYZ(i,x*sc,y,z*sc);
    }
    P.needsUpdate=true;return geos.trumpet=fixNormals(g);
  }
  function bellG(){
    if(geos.bell)return geos.bell;
    var pts=[[0.004,0],[0.16,-0.04],[0.34,-0.2],[0.44,-0.55],[0.54,-0.92],[0.58,-1.0],[0.52,-1.0],[0.44,-0.88],[0.36,-0.52],[0.26,-0.22],[0.12,-0.1],[0.004,-0.08]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,8),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01((-y-.6)/.4),a=Math.atan2(z,x);
      P.setXYZ(i,x,y-.06*Math.cos(6*a)*t,z);
    }
    P.needsUpdate=true;return geos.bell=fixNormals(g);
  }
  function spatheG(){
    if(geos.spathe)return geos.spathe;
    var pts=[[0.004,0],[0.055,0],[0.11,0.22],[0.25,0.52],[0.38,0.78],[0.42,0.92],[0.38,0.97],[0.33,0.9],[0.21,0.55],[0.075,0.22],[0.035,0.06],[0.004,0.05]].map(function(p){return new T.Vector2(p[0],p[1]);});
    var g=new T.LatheGeometry(pts,10),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01(y),front=clamp01(z/.42),back=clamp01(-z/.42);
      var ny=y-.32*front*Math.pow(t,.85)+.34*back*Math.pow(t,1.15);
      var nz=z-.22*back*Math.pow(t,1.9)+.08*front*t;
      var nx=x*(1-.28*back*Math.pow(t,1.6));
      P.setXYZ(i,nx,ny,nz);
    }
    P.needsUpdate=true;return geos.spathe=fixNormals(g);
  }
  function calyxG(){
    return cacheMerged('calyx',function(grp){
      var base=new T.Mesh(new T.CylinderGeometry(.11,.06,.12,6),M('#FFFFFF'));base.position.y=-.04;grp.add(base);
      for(var i=0;i<5;i++){
        var a=i*Math.PI*2/5,s=new T.Mesh(petalG('point'),M('#FFFFFF'));
        s.scale.set(.26,.34,.26);s.position.set(Math.sin(a)*.06,0,Math.cos(a)*.06);
        s.rotation.set(0,a,0);s.rotateX(1.12);grp.add(s);
      }
    });
  }
  function blossom5G(){
    return cacheMerged('blossom5',function(grp){
      var pg=new T.SphereGeometry(1,4,3),P=pg.attributes.position;
      for(var i=0;i<P.count;i++){
        var x=P.getX(i),y=P.getY(i),z=P.getZ(i),t=clamp01((y+1)*.5);
        P.setXYZ(i,x*.52*(.48+.58*Math.pow(t,.45)),t,z*.14-.18*x*x*Math.sin(t*Math.PI)+.16*t*t);
      }
      P.needsUpdate=true;fixNormals(pg);
      for(var j=0;j<5;j++){
        var a=j*Math.PI*2/5,p=new T.Mesh(pg,M('#FFFFFF'));
        p.scale.set(.12,.14,.12);p.position.set(Math.sin(a)*.015,0,Math.cos(a)*.015);
        p.rotation.set(0,a,0);p.rotateX(1.18);grp.add(p);
      }
      pg.dispose();
    });
  }
  function pCalyxG(){
    return cacheMerged('pCalyx',function(grp){
      for(var i=0;i<4;i++){
        var a=i*Math.PI/2+.35,p=new T.Mesh(petalG('point'),M('#FFFFFF'));
        p.scale.set(.12,.16,.12);p.rotation.set(0,a,0);p.rotateX(1.42);grp.add(p);
      }
    });
  }
  function cactusColG(){
    if(geos.cactusCol)return geos.cactusCol;
    var g=new T.CylinderGeometry(1,1,1,16,4),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),rib=.87+.13*Math.cos(8*a),t=clamp01(y+.5),bulge=.96+.06*Math.sin(t*Math.PI);
      P.setXYZ(i,x*rib*bulge,y,z*rib*bulge);
    }
    P.needsUpdate=true;return geos.cactusCol=fixNormals(g);
  }

  /* ── 花葉共用元件 ── */
  function placeLeaf(g,kind,pos,yaw,pitch,sx,sy,sz,col){
    var m=mesh(leafG(kind),col,pos.x,pos.y,pos.z);
    m.rotation.set(0,yaw,0);m.rotateX(pitch);m.scale.set(sx,sy,sz);g.add(m);return m;
  }
  function basalLeaves(g,kind,n,r,y,sx,sy,sz,col,col2,pitch,yaw0){
    for(var i=0;i<n;i++){
      var a=(yaw0||0)+i*Math.PI*2/n,p=new T.Vector3(Math.sin(a)*r,y,Math.cos(a)*r);
      placeLeaf(g,kind,p,a,pitch==null?-.25:pitch,sx,sy,sz,i%2?(col2||col):col);
    }
  }
  function stemLeaves(g,st,ts,kind,s,S,yaw0){
    ts.forEach(function(t,i){
      var p=st.at(t),a=(yaw0||0)+i*2.35;
      placeLeaf(g,kind||'arch',p,a,-.28,.24*s,.22*s,.28*s,i%2?S.leaf:mix3(S.leaf,S.stem,.25));
      placeLeaf(g,kind||'arch',p,a+Math.PI,-.32,.21*s,.2*s,.25*s,S.leaf);
    });
  }
  function addCalyx(g,pos,dir,sc,col){
    var cx=mesh(calyxG(),col,pos.x,pos.y,pos.z);cx.scale.setScalar(sc);if(dir)orientY(cx,dir);g.add(cx);return cx;
  }
  function petalRing(h,kind,n,r,y,sx,sy,sz,tilt,col,yawOff){
    for(var i=0;i<n;i++){
      var a=(yawOff||0)+i*Math.PI*2/n,p=mesh(petalG(kind),col);
      p.scale.set(sx,sy,sz);p.position.set(Math.sin(a)*r,y,Math.cos(a)*r);
      p.rotation.set(0,a,0);p.rotateX(tilt);h.add(p);
    }
  }
  function petals(g,y,k,c,n,len,disk,dr){
    var h=new T.Group();
    h.add(mesh(cyl(dr,dr,.055,10),disk));
    petalRing(h,'std',n,dr*.75,0,.12,.14*len,.12,1.35,c,0);
    h.rotation.x=1.02;h.position.y=y;h.scale.setScalar(k);g.add(h);return h;
  }
  function mountHead(g,h,pos,yaw,tilt,sc){
    var w=new T.Group();w.position.copy(pos);w.rotation.set(0,yaw||0,0);w.rotateX(tilt||0);
    h.scale.setScalar(sc||1);w.add(h);g.add(w);return w;
  }

  /* ── 41 種花朵立體花頭（各自獨立植物造型＋雙色漸層＋立體花萼） ── */
  function makeFlowerHead(sp,S,k){
    var h=new T.Group(),c=S.c,c2=S.c2||mix3(c,'#FFFFFF',.3),cd=shade3(c,.84),cl=mix3(c,'#FFFFFF',.42);
    if(sp==='sunflower'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.85);
      var dk=mesh(cyl(.18,.16,.06,12),'#6E4F3A',0,.02,0);h.add(dk);
      var dm=mesh(ball(.15,1),'#8C6A55',0,.04,0);dm.scale.y=.32;h.add(dm);
      petalRing(h,'point',14,.15,.01,.11,.22,.11,1.38,c,0);
      petalRing(h,'point',14,.14,.025,.095,.18,.095,1.18,shade3(c,.9),Math.PI/14);
    }else if(sp==='tulip'){
      petalRing(h,'cup',3,.045,-.01,.16,.28,.16,.38,cd,0);
      petalRing(h,'cup',3,.06,-.02,.17,.27,.17,.56,c,Math.PI/3);
      h.add(mesh(ball(.04,0),'#F2C84B',0,.08,0));
    }else if(sp==='daisy'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.58);
      var d=mesh(ball(.085,1),'#F6D27A',0,.03,0);d.scale.y=.52;h.add(d);
      h.add(mesh(cyl(.09,.085,.025,10),'#E5A93A',0,.015,0));
      petalRing(h,'std',12,.06,.01,.075,.18,.075,1.38,c,0);
      petalRing(h,'std',12,.055,.02,.065,.15,.065,1.2,cl,Math.PI/12);
    }else if(sp==='cosmos'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.55);
      var d2=mesh(ball(.065,1),'#F6D27A',0,.025,0);d2.scale.y=.5;h.add(d2);
      petalRing(h,'wide',8,.045,.01,.11,.22,.1,1.32,c,0);
      petalRing(h,'std',8,.04,.02,.07,.13,.07,1.12,cd,Math.PI/8);
    }else if(sp==='rose'){
      h.add(mesh(calyxG(),S.stem,0,-.03,0));h.children[0].scale.setScalar(.72);
      h.add(mesh(ball(.055,1),shade3(c,.72),0,.08,0));
      petalRing(h,'cup',5,.035,.01,.11,.17,.11,.36,shade3(c,.8),0);
      petalRing(h,'cup',6,.055,0,.135,.19,.13,.72,c,.5);
      petalRing(h,'wide',7,.075,-.01,.15,.19,.14,1.12,cl,.15);
    }else if(sp==='carnation'){
      var cup=mesh(cyl(.055,.035,.13,7),S.stem,0,-.05,0);h.add(cup);
      h.add(mesh(calyxG(),S.stem,0,.01,0));h.children[1].scale.setScalar(.55);
      petalRing(h,'wide',6,.025,.05,.09,.12,.09,.45,shade3(c,.82),0);
      petalRing(h,'wide',8,.045,.04,.11,.14,.11,.85,c,.3);
      petalRing(h,'wide',10,.06,.02,.12,.15,.11,1.25,cl,.1);
    }else if(sp==='camellia'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.65);
      petalRing(h,'cup',6,.035,.02,.1,.14,.1,.52,shade3(c,.85),0);
      petalRing(h,'cup',7,.055,.01,.125,.17,.12,.92,c,.45);
      petalRing(h,'cup',8,.07,0,.14,.19,.13,1.28,cl,.2);
      for(var cm=0;cm<6;cm++){var ca=cm*1.047;h.add(mesh(ball(.016,0),'#F6D24A',Math.cos(ca)*.03,.085,Math.sin(ca)*.03));}
    }else if(sp==='peony'){
      h.add(mesh(calyxG(),S.stem,0,-.03,0));h.children[0].scale.setScalar(.85);
      for(var py=0;py<5;py++){var pa=py*1.257;h.add(mesh(ball(.02,0),'#F6D24A',Math.cos(pa)*.032,.11,Math.sin(pa)*.032));}
      petalRing(h,'cup',6,.04,.02,.14,.2,.14,.42,shade3(c,.88),0);
      petalRing(h,'cup',8,.07,.01,.17,.23,.16,.78,c,.38);
      petalRing(h,'wide',9,.095,0,.19,.24,.18,1.1,c2,.15);
      petalRing(h,'wide',9,.11,-.01,.2,.24,.18,1.38,mix3(c2,'#FFFFFF',.35),.5);
    }else if(sp==='hydrangea'){
      var c3=mix3(c,'#FFFFFF',.4);
      for(var hi=0;hi<18;hi++){
        var u=hi*2.39996,v=Math.acos(clamp01(1-(hi+.5)/18*1.35)),nx=Math.sin(v)*Math.cos(u),ny=Math.cos(v),nz=Math.sin(v)*Math.sin(u);
        var fl=mesh(blossom5G(),hi%3===0?c2:hi%3===1?c:c3,nx*.19,ny*.15+.06,nz*.19);
        fl.scale.setScalar(.62);orientY(fl,new T.Vector3(nx,ny+.3,nz));h.add(fl);
        h.add(mesh(ball(.014,0),'#FFF8E2',nx*.2,ny*.16+.065,nz*.2));
      }
    }else if(sp==='bellflower'){
      h.add(mesh(calyxG(),S.stem,0,-.01,0));h.children[0].scale.setScalar(.55);
      var tr=mesh(trumpetG(),c,0,0,0);tr.scale.set(.26,.22,.26);h.add(tr);
      petalRing(h,'point',5,.1,.14,.095,.14,.09,1.15,c,0);
      h.add(mesh(ball(.032,0),'#F7F4FF',0,.12,0));
    }else if(sp==='morningglory'){
      h.add(mesh(calyxG(),S.stem,0,-.01,0));h.children[0].scale.setScalar(.5);
      var mg=mesh(trumpetG(),c,0,0,0);mg.scale.set(.32,.25,.32);h.add(mg);
      var th=mesh(trumpetG(),'#FFFFFF',0,.015,0);th.scale.set(.22,.2,.22);h.add(th);
      h.add(mesh(ball(.024,0),'#FFF3A6',0,.09,0));
    }else if(sp==='lily'){
      petalRing(h,'point',3,.03,0,.14,.32,.13,.88,c,0);
      petalRing(h,'point',3,.04,0,.15,.31,.13,1.1,cl,Math.PI/3);
      for(var li=0;li<6;li++){
        var la=li*Math.PI/3;
        h.add(mesh(ball(.022,0),'#F2A0B5',Math.sin(la)*.09,.08,Math.cos(la)*.09));
        rodT(h,new T.Vector3(0,.03,0),new T.Vector3(Math.sin(la)*.075,.2,Math.cos(la)*.075),.005,.004,'#97B868',4);
        h.add(mesh(ball(.018,0),'#D97828',Math.sin(la)*.08,.21,Math.cos(la)*.08));
      }
    }else if(sp==='daylily'){
      petalRing(h,'point',3,.025,0,.13,.3,.13,.82,c,0);
      petalRing(h,'point',3,.035,0,.135,.29,.13,1.08,mix3(c,'#FFE26A',.28),Math.PI/3);
      var dlth=mesh(trumpetG(),'#F6D24A',0,0,0);dlth.scale.set(.16,.13,.16);h.add(dlth);
      for(var dl=0;dl<5;dl++){var da=dl*1.257;rodT(h,new T.Vector3(0,.04,0),new T.Vector3(Math.sin(da)*.06,.21,Math.cos(da)*.06),.004,.003,'#F2B83A',4);h.add(mesh(ball(.014,0),'#7A3B1E',Math.sin(da)*.065,.22,Math.cos(da)*.065));}
    }else if(sp==='lotus'){
      var pod=mesh(cyl(.075,.045,.08,8),'#C5C85A',0,.06,0);h.add(pod);
      for(var ls=0;ls<8;ls++){var lsa=ls*Math.PI/4;h.add(mesh(ball(.014,0),'#F6D24A',Math.cos(lsa)*.075,.1,Math.sin(lsa)*.075));}
      petalRing(h,'cup',6,.05,.01,.13,.24,.13,.45,cl,0);
      petalRing(h,'point',8,.075,0,.145,.28,.14,.85,c,Math.PI/8);
      petalRing(h,'point',8,.09,-.01,.15,.29,.14,1.25,cd,0);
    }else if(sp==='iris'){
      petalRing(h,'cup',3,.03,.02,.13,.26,.13,.22,cl,0);
      petalRing(h,'wide',3,.045,.01,.15,.27,.14,1.65,cd,Math.PI/3);
      for(var ir=0;ir<3;ir++){var ia=ir*Math.PI*2/3+Math.PI/3;var bd=mesh(ball(.024,0),'#F6C83A',Math.sin(ia)*.11,.025,Math.cos(ia)*.11);bd.scale.set(.7,.6,1.8);bd.rotation.y=ia;h.add(bd);}
    }else if(sp==='spiderlily'){
      petalRing(h,'narrow',6,.02,0,.1,.26,.1,1.72,c,0);
      petalRing(h,'narrow',6,.02,.015,.08,.22,.08,1.35,cd,Math.PI/6);
      for(var sl=0;sl<10;sl++){
        var sa=sl*Math.PI/5,pMid=new T.Vector3(Math.sin(sa)*.11,.13,Math.cos(sa)*.11),pTip=new T.Vector3(Math.sin(sa)*.24,.23,Math.cos(sa)*.24);
        rodT(h,new T.Vector3(0,.02,0),pMid,.0045,.0035,c,4);rodT(h,pMid,pTip,.0035,.0025,cl,4);
        h.add(mesh(ball(.012,0),'#F6D24A',pTip.x,pTip.y,pTip.z));
      }
    }else if(sp==='hibiscus'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.65);
      petalRing(h,'wide',5,.05,0,.18,.27,.16,1.24,c,0);
      h.add(mesh(cyl(.065,.05,.025,10),shade3(c,.55),0,.025,0));
      rodT(h,new T.Vector3(0,.02,0),new T.Vector3(0,.28,0),.012,.008,cl,5);
      for(var hb=0;hb<5;hb++){var ha=hb*1.257;h.add(mesh(ball(.016,0),'#F6D24A',Math.cos(ha)*.03,.25+(hb%2)*.02,Math.sin(ha)*.03));}
      h.add(mesh(ball(.018,0),shade3(c,.7),0,.29,0));
    }else if(sp==='narcissus'){
      petalRing(h,'point',6,.045,0,.11,.22,.11,1.38,c,0);
      var cor=mesh(trumpetG(),'#F2A82B',0,.01,0);cor.scale.set(.14,.12,.14);h.add(cor);
      var rim=mesh(cyl(.068,.062,.02,10),'#E26A2B',0,.115,0);h.add(rim);
      h.add(mesh(ball(.02,0),'#FFF29C',0,.07,0));
    }else if(sp==='pansy'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.5);
      var p1=mesh(petalG('wide'),shade3(c,.72));p1.scale.set(.15,.19,.14);p1.position.set(-.055,.01,-.03);p1.rotation.set(0,-.45,0);p1.rotateX(-1.15);h.add(p1);
      var p2=mesh(petalG('wide'),shade3(c,.72));p2.scale.set(.15,.19,.14);p2.position.set(.055,.01,-.03);p2.rotation.set(0,.45,0);p2.rotateX(-1.15);h.add(p2);
      var p3=mesh(petalG('wide'),c);p3.scale.set(.14,.18,.13);p3.position.set(-.06,.02,.01);p3.rotation.set(0,-1.45,0);p3.rotateX(1.22);h.add(p3);
      var p4=mesh(petalG('wide'),c);p4.scale.set(.14,.18,.13);p4.position.set(.06,.02,.01);p4.rotation.set(0,1.45,0);p4.rotateX(1.22);h.add(p4);
      var p5=mesh(petalG('wide'),cl);p5.scale.set(.17,.2,.14);p5.position.set(0,.025,.04);p5.rotateX(1.36);h.add(p5);
      h.add(mesh(ball(.038,0),shade3(c,.4),0,.045,.05));
      h.add(mesh(ball(.022,0),'#F6D24A',0,.052,.02));
    }else if(sp==='calla'){
      var spg=mesh(spatheG(),c,0,0,0);spg.scale.set(.34,.42,.34);h.add(spg);
      var bx=mesh(cyl(.03,.022,.08,7),S.leaf,0,-.02,0);h.add(bx);
      var spx=mesh(cyl(.022,.03,.25,7),'#F4BE2A',0,.15,.02);spx.rotation.x=.14;h.add(spx);
      h.add(mesh(ball(.022,1),'#F6D24A',0,.275,.038));
    }else if(sp==='cyclamen'){
      h.add(mesh(calyxG(),S.stem,0,.02,0));h.children[0].scale.setScalar(.42);
      h.add(mesh(cyl(.042,.035,.04,8),shade3(c,.62),0,-.02,0));
      petalRing(h,'reflex',5,.022,-.01,.11,.22,.1,.32,c,0);
    }else if(sp==='gerbera'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.68);
      h.add(mesh(cyl(.09,.08,.045,10),'#6B472E',0,.02,0));
      h.add(mesh(cyl(.055,.055,.055,10),'#D9952B',0,.025,0));
      petalRing(h,'narrow',16,.07,.01,.12,.21,.1,1.42,c,0);
      petalRing(h,'narrow',16,.065,.025,.095,.16,.09,1.18,cl,Math.PI/16);
    }else if(sp==='chrysanthemum'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.68);
      h.add(mesh(ball(.06,1),shade3(c,.8),0,.08,0));
      petalRing(h,'narrow',10,.03,.03,.1,.14,.1,.45,shade3(c,.85),0);
      petalRing(h,'narrow',14,.055,.02,.11,.17,.1,.88,c,.22);
      petalRing(h,'narrow',16,.07,.01,.12,.19,.1,1.25,cl,.1);
    }else if(sp==='zinnia'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.65);
      var zd=mesh(ball(.065,1),'#7A4A28',0,.04,0);zd.scale.y=.65;h.add(zd);
      for(var zi=0;zi<7;zi++){var za=zi*Math.PI*2/7;h.add(mesh(ball(.014,0),'#F6D24A',Math.cos(za)*.058,.055,Math.sin(za)*.058));}
      petalRing(h,'std',10,.05,.03,.085,.13,.085,1.02,shade3(c,.86),0);
      petalRing(h,'std',12,.06,.02,.095,.16,.095,1.28,c,.25);
      petalRing(h,'std',12,.068,.01,.1,.18,.1,1.45,cl,.1);
    }else if(sp==='calendula'){
      h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.62);
      h.add(mesh(cyl(.07,.065,.04,10),'#8F4A18',0,.02,0));
      petalRing(h,'narrow',14,.055,.01,.12,.18,.1,1.38,c,0);
      petalRing(h,'narrow',12,.045,.025,.1,.14,.09,1.05,mix3(c,'#FFE066',.35),.25);
    }else if(sp==='jasmine'){
      h.add(mesh(cyl(.014,.012,.09,5),S.stem,0,-.04,0));
      petalRing(h,'point',6,.02,.01,.08,.15,.08,1.42,c,0);
      h.add(mesh(ball(.024,0),'#F7E38D',0,.02,0));
    }else if(sp==='dandelion'){
      if(k<1){
        h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.55);
        petalRing(h,'narrow',14,.045,.01,.095,.15,.09,1.35,c,0);
        petalRing(h,'narrow',12,.03,.025,.085,.12,.08,.85,shade3(c,.9),.25);
        h.add(mesh(ball(.035,0),'#E8A628',0,.045,0));
      }else{
        h.add(mesh(calyxG(),S.stem,0,-.02,0));h.children[0].scale.setScalar(.48);
        h.add(mesh(ball(.045,0),'#B9A28A',0,.11,0));
        h.add(mesh(ball(.185,1),'#FFFFFF',0,.13,0));
        for(var di=0;di<20;di++){
          var du=di*2.39996,dv=Math.acos(clamp01(1-(di+.5)/10));
          h.add(mesh(ball(.028,0),di%2?'#FFFFFF':'#EFEAE0',Math.sin(dv)*Math.cos(du)*.195,.13+Math.cos(dv)*.195,Math.sin(dv)*Math.sin(du)*.195));
        }
      }
    }else{
      petalRing(h,'cup',5,.04,0,.13,.2,.13,.75,c,0);
    }
    return h;
  }

  function plant(sp,stage,big){var w=new T.Group(),g=model(sp,stage,big);g.scale.setScalar(PS);w.add(g);return bake(w);}
  // Baked plant meshes own their merged geometry. Primitive shapes and materials are shared.
  function removePlant(parent){
    var old=parent.children[0];if(!old)return;
    old.traverse(function(o){if(o.geometry&&o.geometry.userData.gardenMerged)o.geometry.dispose();});
    parent.remove(old);
  }

  function buildFlower(sp,S,stage,g){
    var fs=S.flowerScale||1,c=S.c,c2=S.c2||mix3(c,'#FFFFFF',.3),cd=shade3(c,.82),cl=mix3(c,'#FFFFFF',.38);
    var k=[0,0,.72,.88,1][stage];
    // 1. 薰衣草：五枝優雅扇狀微彎花穗＋銀綠細葉
    if(sp==='lavender'){
      var H=[0,0,.78,1.02,1.18][stage],col=stage===2?S.leaf:c,col2=stage===2?S.stem:cl;
      basalLeaves(g,'blade',7,.05,.04,.35*k,.35*k,.42*k,S.leaf,S.stem,-.45);
      [[-.18,.04,.86],[.18,-.03,.88],[-.09,-.11,.94],[.09,.12,.92],[0,0,1]].slice(0,stage===2?3:5).forEach(function(q,i){
        var st=curvedStem(g,H*q[2],.02,S.stem,q[0]*1.15,q[1]*1.15,4);
        for(var j=0;j<7;j++){
          var t=.56+j*.068,p=st.at(t),r=(.042-j*.0032)*k,a=j*2.2+i;
          g.add(mesh(ball(r,0),j%2?col:col2,p.x+Math.cos(a)*.024,p.y,p.z+Math.sin(a)*.024));
          g.add(mesh(ball(r*.88,0),j%2?cd:col,p.x-Math.cos(a)*.022,p.y+.012,p.z-Math.sin(a)*.022));
        }
      });
      return g;
    }
    // 2. 油菜花：分枝總狀花序＋金黃十字四瓣小花＋頂端嫩綠花苞
    if(sp==='rapeseed'){
      var Hr=[0,0,.76,1.0,1.16][stage];
      basalLeaves(g,'arch',5,.06,.05,.38*k,.3*k,.44*k,S.leaf,S.stem,-.25);
      [[0,0,1],[-.16,.08,.85],[.17,-.06,.88]].slice(0,stage===2?2:3).forEach(function(q,bi){
        var st=curvedStem(g,Hr*q[2],.022,S.stem,q[0],q[1],4);
        stemLeaves(g,st,[.32],'arch',.72*k,S,bi);
        if(stage===2){g.add(mesh(ball(.045,0),S.leaf,st.p.x,st.p.y+.02,st.p.z));return;}
        var nf=stage===4?7:5;
        for(var fi=0;fi<nf;fi++){
          var t=.54+fi*(.42/nf),p=st.at(t),a=fi*2.35+bi;
          var fp=new T.Vector3(p.x+Math.cos(a)*.065,p.y+.01,p.z+Math.sin(a)*.065);
          rodT(g,p,fp,.006,.005,S.stem,4);
          var fl=new T.Group();
          petalRing(fl,'std',4,.018,0,.052,.075,.05,1.42,fi%2?c:cl,a);
          fl.add(mesh(ball(.016,0),'#D49A22',0,.015,0));
          mountHead(g,fl,fp,a,.55,fs*(stage===3?.82:1));
        }
        g.add(mesh(ball(.032,0),S.leaf,st.p.x,st.p.y+.02,st.p.z));
      });
      return g;
    }
    // 3. 風信子：肥厚彎曲帶狀葉＋飽滿圓柱狀立體星花穗
    if(sp==='hyacinth'){
      var Hh=[0,0,.68,.88,1.04][stage];
      basalLeaves(g,'blade',6,.07,.03,.42*k,.48*k,.56*k,S.leaf,S.stem,-.55);
      [[0,0,1,1],[.15,.08,.74,.78]].slice(0,stage===4?2:1).forEach(function(q,si){
        var st=curvedStem(g,Hh*q[2],.036*q[3],S.stem,q[0],q[1],4);
        if(stage===2){for(var b=0;b<5;b++){var pb=st.at(.6+b*.09);g.add(mesh(ball(.055,0),b%2?S.leaf:c,pb.x,pb.y,pb.z));}return;}
        var nf=stage===4?20:13;
        for(var i=0;i<nf;i++){
          var t=.36+i*(.64/nf),p=st.at(t),a=i*2.39996+si,rad=(.095-.042*clamp01((t-.36)/.64))*q[3]*k;
          var dir=new T.Vector3(Math.cos(a),0.25+t*.3,Math.sin(a));
          var fl=mesh(blossom5G(),i%3===0?cd:i%3===1?c:cl,p.x+Math.cos(a)*rad,p.y,p.z+Math.sin(a)*rad);
          fl.scale.setScalar(.55*q[3]*fs);orientY(fl,dir);g.add(fl);
          g.add(mesh(ball(.013,0),'#FFF4C4',p.x+Math.cos(a)*(rad+.022),p.y+.005,p.z+Math.sin(a)*(rad+.022)));
        }
      });
      return g;
    }
    // 4. 芒草：飄逸弧形細葉叢＋微傾羽狀銀白花穗
    if(sp==='silvergrass'){
      var Hs=[0,0,.86,1.12,1.32][stage];
      basalLeaves(g,'blade',8,.06,.02,.46*k,.62*k,.78*k,S.leaf,S.stem,-.5);
      [[0,0,1,.14,.04],[-.14,.09,.9,-.18,.12],[.15,-.08,.92,.22,-.08],[-.04,-.14,.84,.08,-.2]].slice(0,stage===2?2:stage===3?3:4).forEach(function(q,i){
        var st=curvedStem(g,Hs*q[2],.014,S.stem,q[3],q[4],5);
        if(stage===2){g.add(mesh(ball(.04,0),S.leaf,st.p.x,st.p.y,st.p.z));return;}
        var tip=st.p,plC=stage===4?c:S.leaf,plL=mix3(plC,'#FFFFFF',.52);
        for(var w=0;w<9;w++){
          var wt=w/8,wa=w*1.75+i,wp=st.at(.64+wt*.36);
          var plume=mesh(petalG('point'),w%2?plC:plL,wp.x,wp.y,wp.z);
          plume.scale.set(.13*(1-wt*.32),.26*(1-wt*.22)*k,.11);
          plume.rotation.set(0,wa,0);plume.rotateX(.48+wt*.34);g.add(plume);
          if(w%2===0){var pf=mesh(ball(.044*(1-wt*.35)*k,0),plL,wp.x,wp.y+.02,wp.z);pf.scale.set(.85,1.6,.85);g.add(pf);}
        }
        var topP=mesh(petalG('point'),plL,tip.x,tip.y,tip.z);topP.scale.set(.1,.22*k,.09);topP.rotation.set(.35,i,0);g.add(topP);
      });
      return g;
    }
    // 5. 雞冠花：絨毛皺摺波浪大雞冠＋兩側副冠
    if(sp==='celosia'){
      var Hc=[0,0,.72,.92,1.06][stage];
      var st=curvedStem(g,Hc,.034,S.stem,.03,.02,4);
      stemLeaves(g,st,[.28,.54],'arch',.95*k,S,.4);
      if(stage===2){g.add(mesh(ball(.09,1),c,st.p.x,st.p.y+.03,st.p.z));return g;}
      var addComb=function(pos,sc,yaw){
        var cg=new T.Group();cg.position.copy(pos);cg.rotation.y=yaw;cg.scale.setScalar(sc*fs);
        var crD=shade3(c,.72),crL=mix3(c,'#FF9AA2',.22);
        for(var i=0;i<9;i++){
          var u=(i-4)/4,arcY=Math.cos(u*1.15)*.14,waveZ=Math.sin(i*1.65)*.045;
          var lb=mesh(ball(.085-Math.abs(u)*.022,1),i%3===0?crD:i%3===1?c:crL,u*.2,arcY+.06,waveZ);
          lb.scale.set(.85,1.25,.65);cg.add(lb);
        }
        var base=mesh(ball(.11,1),crD,0,.04,0);base.scale.set(1.4,.85,.65);cg.add(base);
        g.add(cg);
      };
      addComb(st.p,stage===4?1:.76,.2);
      if(stage===4){
        var stL=curvedStem(g,Hc*.72,.022,S.stem,-.19,.08,3);addComb(stL.p,.55,-.6);
        var stR=curvedStem(g,Hc*.76,.022,S.stem,.18,-.07,3);addComb(stR.p,.58,.8);
      }
      return g;
    }
    // 6. 聖誕紅：深綠底葉＋雙層星放射猩紅大苞片＋中央金黃花蕊球
    if(sp==='poinsettia'){
      var Hp=[0,0,.64,.82,.94][stage],dkL=shade3(S.leaf,.72);
      var addStar=function(pos,sc,yaw){
        var h=new T.Group();
        petalRing(h,'point',6,.04,-.02,.22,.34,.14,1.38,dkL,yaw+.3);
        if(stage>=3){
          petalRing(h,'point',6,.035,.01,.2,.32,.14,1.24,c,yaw);
          petalRing(h,'point',5,.02,.035,.15,.22,.12,.92,c2,yaw+.52);
          for(var ci=0;ci<5;ci++){var ca=ci*1.257;h.add(mesh(ball(.02,0),'#F6D24A',Math.cos(ca)*.028,.06,Math.sin(ca)*.028));}
        }
        mountHead(g,h,pos,0,.15,sc*fs);
      };
      var st=curvedStem(g,Hp*.65,.034,S.stem,.02,.01,3);
      addStar(st.p,stage===4?1.08:stage===3?.84:.7,0);
      if(stage===4){
        var st2=curvedStem(g,Hp*.48,.024,S.stem,-.22,.14,3);addStar(st2.p,.66,.8);
        var st3=curvedStem(g,Hp*.52,.024,S.stem,.21,-.12,3);addStar(st3.p,.64,2.1);
      }
      return g;
    }
    // 7. 杜鵑花：低矮木質小花叢＋成簇五瓣雙色粉紅漏斗花＋長花絲
    if(sp==='azalea'){
      var Ha=[0,0,.58,.74,.86][stage];
      basalLeaves(g,'arch',7,.1,.14,.32*k,.24*k,.36*k,shade3(S.leaf,.85),S.leaf,-.18);
      [[0,0,1],[ -.2,.1,.86],[.2,.08,.88],[-.12,-.18,.82],[.14,-.16,.84]].slice(0,stage===2?3:stage===3?4:5).forEach(function(q,i){
        var st=curvedStem(g,Ha*q[2],.02,'#7A5E4B',q[0],q[1],3);
        placeLeaf(g,'arch',st.at(.58),i*1.8,-.2,.24*k,.2*k,.28*k,S.leaf);
        if(stage===2){g.add(mesh(ball(.055,0),c,st.p.x,st.p.y+.02,st.p.z));return;}
        var h=new T.Group(),fc=i%2?c:c2;
        h.add(mesh(calyxG(),S.stem,0,-.01,0));h.children[0].scale.setScalar(.42);
        petalRing(h,'wide',5,.025,0,.11,.16,.1,1.12,fc,i*.4);
        h.add(mesh(ball(.02,0),shade3(c,.62),0,.03,.03));
        for(var as=0;as<3;as++){var aa=as*2.1;rodT(h,new T.Vector3(0,.02,0),new T.Vector3(Math.cos(aa)*.03,.11,Math.sin(aa)*.03),.0035,.003,cl,3);h.add(mesh(ball(.01,0),'#E6A23C',Math.cos(aa)*.03,.115,Math.sin(aa)*.03));}
        mountHead(g,h,st.p,Math.atan2(q[0],q[1]),.35,fs*(i===0?.95:.82)*(stage===3?.82:1));
      });
      return g;
    }
    // 8. 荷花：錯落缺口圓荷葉＋高挺微彎花莖＋多層尖瓣蓮花與蓮蓬＋粉嫩花苞
    if(sp==='lotus'){
      var Hl=[0,0,.78,1.02,1.22][stage];
      [[-.26,.16,.44,.25],[.28,-.1,.52,.22],[.02,-.26,.38,.2]].forEach(function(q,i){
        var ps=curvedStem(g,Hl*q[2],.016,S.stem,q[0],q[1],3);
        var pad=mesh(leafG('pad'),i%2?S.leaf:shade3(S.leaf,.88),ps.p.x,ps.p.y,ps.p.z);
        pad.scale.setScalar(q[3]*k);pad.rotation.set(.12*(i-1),i*2.1,.08*(i%2?1:-1));g.add(pad);
      });
      var st=curvedStem(g,Hl,.026,S.stem,.04,.04,4);
      if(stage===2){
        var bd=mesh(ball(.085,1),c,st.p.x,st.p.y+.06,st.p.z);bd.scale.set(.8,1.45,.8);g.add(bd);
      }else{
        mountHead(g,makeFlowerHead('lotus',S,stage===4?1:.76),st.p,0,.15,(stage===4?1.08:.82)*fs);
        if(stage===4){
          var stB=curvedStem(g,Hl*.76,.018,S.stem,-.2,-.12,4);
          var bud=new T.Group();petalRing(bud,'cup',4,.02,0,.09,.18,.09,.25,c,0);
          mountHead(g,bud,stB.p,-.6,.25,fs);
        }
      }
      return g;
    }
    // 9. 海芋：心形箭葉群＋2-3 朵錯落優雅佛焰苞＋金色肉穗花序
    if(sp==='calla'){
      var Hca=[0,0,.74,.96,1.12][stage];
      [[-.22,.14,.55,.28],[.22,.12,.5,.26],[-.16,-.18,.58,.27],[.18,-.16,.48,.24]].forEach(function(q,i){
        var ls=curvedStem(g,Hca*q[2],.016,S.stem,q[0]*.8,q[1]*.8,3);
        placeLeaf(g,'heart',ls.p,Math.atan2(q[0],q[1]),-.22,q[3]*k,q[3]*k,q[3]*1.35*k,i%2?S.leaf:shade3(S.leaf,.88));
      });
      [[0,0,1,0,.22],[ -.16,.12,.84,-.8,.32],[.17,-.09,.78,1.2,.28]].slice(0,stage===2?1:stage===3?2:3).forEach(function(q,i){
        var st=curvedStem(g,Hca*q[2],.024,S.stem,q[0],q[1],4);
        if(stage===2){var bd=mesh(cone(.055,.22,7),c,st.p.x,st.p.y+.1,st.p.z);g.add(bd);return;}
        mountHead(g,makeFlowerHead('calla',S,1),st.p,q[3],q[4],(i===0?1:.8)*(stage===3?.82:1)*fs);
      });
      return g;
    }
    // 10. 鳶尾花：直立劍葉扇＋2 朵高貴上立下垂三瓣花＋金黃鬚冠
    if(sp==='iris'){
      var Hi=[0,0,.78,1.02,1.2][stage];
      for(var ib=0;ib<5;ib++){
        var ia=(ib-2)*.38;
        placeLeaf(g,'blade',new T.Vector3((ib-2)*.03,.02,0),ia*.5+Math.PI*.5,-.95+(ib%2)*.14,.42*k,.62*k,.72*k,ib%2?S.leaf:S.stem);
      }
      [[0,0,1,0],[.15,.08,.82,1.8]].slice(0,stage===4?2:1).forEach(function(q,i){
        var st=curvedStem(g,Hi*q[2],.024,S.stem,q[0],q[1],4);
        if(stage===2){var bd=mesh(cone(.05,.18,6),c,st.p.x,st.p.y+.08,st.p.z);g.add(bd);return;}
        mountHead(g,makeFlowerHead('iris',S,1),st.p,q[3],.12,(i===0?1.04:.82)*(stage===3?.8:1)*fs);
      });
      return g;
    }
    // 11. 牽牛花：螺旋纏繞藤蔓＋心形葉＋2-3 朵白喉藍紫大喇叭花
    if(sp==='morningglory'){
      var Hm=[0,0,.78,1.02,1.2][stage];
      var nSeg=8,prev=new T.Vector3(0,0,0),pts=[];
      for(var ms=1;ms<=nSeg;ms++){
        var mt=ms/nSeg,ma=mt*Math.PI*2.4,mr=.14*(1-mt*.35),cur=new T.Vector3(Math.cos(ma)*mr,mt*Hm,Math.sin(ma)*mr);
        rodT(g,prev,cur,.016,.014,S.stem,5);pts.push({p:cur,a:ma});prev=cur;
      }
      [1,3,5,6].forEach(function(idx,i){
        var pt=pts[idx];if(!pt)return;
        placeLeaf(g,'heart',pt.p,pt.a,-.25,.24*k,.22*k,.28*k,i%2?S.leaf:shade3(S.leaf,.88));
      });
      if(stage===2){g.add(mesh(cone(.045,.15,6),c,prev.x,prev.y+.06,prev.z));return g;}
      [7,5,3].slice(0,stage===4?3:2).forEach(function(idx,i){
        var pt=pts[idx];if(!pt)return;
        mountHead(g,makeFlowerHead('morningglory',S,1),pt.p,pt.a+.6,.95,(i===0?.95:.82)*(stage===3?.82:1)*fs);
      });
      return g;
    }
    // 12. 仙客來：斑紋心形葉叢＋彎勾花莖＋反捲展翅仙客來花
    if(sp==='cyclamen'){
      var Hcy=[0,0,.6,.78,.92][stage],ltL=mix3(S.leaf,'#DCE8DC',.38);
      basalLeaves(g,'heart',7,.1,.08,.26*k,.22*k,.32*k,S.leaf,ltL,-.12);
      [[0,0,1,0],[-.16,.12,.88,1.9],[.16,.08,.85,-1.4],[-.06,-.16,.8,3.1]].slice(0,stage===2?2:stage===3?3:4).forEach(function(q,i){
        var st=curvedStem(g,Hcy*q[2],.014,'#8F5864',q[0],q[1],4);
        if(stage===2){g.add(mesh(ball(.045,0),c,st.p.x,st.p.y,st.p.z));return;}
        mountHead(g,makeFlowerHead('cyclamen',S,1),st.p,q[3],.22,(i===0?.95:.82)*(stage===3?.8:1)*fs);
      });
      return g;
    }
    // 13. 雪花蓮：細藍綠帶葉＋優雅微垂彎莖＋綠苞片＋內含綠斑三瓣白鈴花
    if(sp==='snowdrop'){
      var Hsn=[0,0,.64,.82,.94][stage],glL=mix3(S.leaf,'#7BA89C',.38);
      basalLeaves(g,'blade',4,.04,.02,.32*k,.44*k,.52*k,glL,S.stem,-.68);
      [[0,0,1,0],[-.14,.09,.88,2.1],[.15,-.07,.84,-1.7]].slice(0,stage===2?1:stage===3?2:3).forEach(function(q,i){
        var st=curvedStem(g,Hsn*q[2],.013,glL,q[0],q[1],4),top=st.p;
        var bract=mesh(petalG('narrow'),glL,top.x,top.y,top.z);bract.scale.set(.05,.12,.05);bract.rotation.set(-.2,q[3],0);g.add(bract);
        var tip=new T.Vector3(top.x+Math.sin(q[3])*.09,top.y-.07,top.z+Math.cos(q[3])*.09);
        rodT(g,top,tip,.008,.006,S.stem,4);
        if(stage===2){var bd=mesh(ball(.045,1),'#E8F4E2',tip.x,tip.y-.04,tip.z);bd.scale.y=1.35;g.add(bd);return;}
        var f=new T.Group();
        var inn=mesh(bellG(),'#FFFFFF',0,0,0);inn.scale.set(.085,.11,.085);f.add(inn);
        var rim=mesh(cyl(.042,.048,.025,8),'#5E9E60',0,-.095,0);f.add(rim);
        for(var j=0;j<3;j++){
          var a=j*Math.PI*2/3,p=mesh(petalG('cup'),c);
          p.scale.set(.09,.17,.09);p.position.set(Math.sin(a)*.02,-.01,Math.cos(a)*.02);
          p.rotation.set(0,a,0);p.rotateX(2.58);f.add(p);
        }
        mountHead(g,f,tip,q[3],.12,(i===0?1:.85)*(stage===3?.82:1)*fs);
      });
      return g;
    }
    // 14. 勿忘我：纖細分枝小花束＋成簇天空藍白環黃心五瓣小花
    if(sp==='forgetmenot'){
      var Hfm=[0,0,.64,.82,.96][stage];
      basalLeaves(g,'arch',6,.07,.06,.3*k,.22*k,.36*k,S.leaf,S.stem,-.22);
      [[0,0,1],[-.16,.1,.88],[.17,.06,.9],[-.1,-.15,.82],[.12,-.14,.85],[.02,.18,.78]].slice(0,stage===2?3:stage===3?4:6).forEach(function(q,i){
        var st=curvedStem(g,Hfm*q[2],.014,S.stem,q[0],q[1],4);
        if(stage===2){g.add(mesh(ball(.04,0),c,st.p.x,st.p.y+.01,st.p.z));return;}
        var h=new T.Group();
        var b5=mesh(blossom5G(),i%2?c:cl,0,0,0);b5.scale.setScalar(.9);h.add(b5);
        h.add(mesh(cyl(.032,.032,.018,8),'#FFFFFF',0,.012,0));
        h.add(mesh(ball(.018,0),'#F6D24A',0,.02,0));
        mountHead(g,h,st.p,i*1.2,.45,(i===0?1:.86)*(stage===3?.82:1)*fs);
      });
      return g;
    }
    // 15. 茉莉花：光亮對生葉叢＋潔白風車六瓣星花與珍珠花苞
    if(sp==='jasmine'){
      var Hj=[0,0,.66,.86,1.0][stage],dkJ=shade3(S.leaf,.8);
      [[0,0,1],[-.18,.09,.88],[.18,.07,.86],[-.08,-.17,.82]].slice(0,stage===2?2:stage===3?3:4).forEach(function(q,i){
        var st=curvedStem(g,Hj*q[2],.018,S.stem,q[0],q[1],4);
        stemLeaves(g,st,[.35,.66],'arch',.78*k,{leaf:dkJ,stem:S.stem},i*1.1);
        if(stage===2){var bd=mesh(ball(.045,1),c,st.p.x,st.p.y+.03,st.p.z);bd.scale.y=1.4;g.add(bd);return;}
        mountHead(g,makeFlowerHead('jasmine',S,1),st.p,i*1.5,.48,(i===0?1.08:.88)*(stage===3?.82:1)*fs);
      });
      return g;
    }
    // 16. 多肉：三層肥厚蓮座葉＋玫瑰紅葉尖＋階段4細彎花梗
    if(sp==='succulent'){
      var tipC='#E697A8';
      [[8,.2,.06,.24,.28,.26,1.02,c],[6,.12,.1,.2,.24,.22,.68,mix3(c,'#FFFFFF',.18)],[4,.05,.14,.15,.18,.16,.34,mix3(c,'#FFFFFF',.34)]].forEach(function(rg,ri){
        for(var i=0;i<rg[0];i++){
          var a=i*Math.PI*2/rg[0]+ri*.45,p=mesh(petalG('cup'),rg[7]);
          p.scale.set(rg[3]*k,rg[4]*k,rg[5]*k);p.position.set(Math.sin(a)*rg[1]*k,rg[2]*k,Math.cos(a)*rg[1]*k);
          p.rotation.set(0,a,0);p.rotateX(rg[6]);g.add(p);
          if(ri<2)g.add(mesh(ball(.018*k,0),tipC,Math.sin(a)*(rg[1]+rg[4]*.72)*k,(rg[2]+rg[4]*.45)*k,Math.cos(a)*(rg[1]+rg[4]*.72)*k));
        }
      });
      if(stage===4){
        var ss=curvedStem(g,.64,.014,S.stem,.1,.04,4);
        [.75,.9,1].forEach(function(t,i){var p=ss.at(t);var bl=mesh(bellG(),'#F8C8D4',p.x,p.y,p.z);bl.scale.setScalar(.09-i*.012);g.add(bl);});
      }
      return g;
    }
    // 17. 西瓜：爬藤＋羽裂大葉＋捲鬚＋小黃花＋雙條紋飽滿西瓜
    if(sp==='watermelon'){
      [[-.34,.1,.4],[.06,-.3,-.5],[.32,.18,1.4],[-.14,.32,2.4]].forEach(function(v,i){
        var p0=new T.Vector3(0,.02,0),p1=new T.Vector3(v[0]*k*.7,.035,v[1]*k*.7),p2=new T.Vector3(v[0]*k*1.3,.02,v[1]*k*1.3);
        rodT(g,p0,p1,.015,.013,S.stem,4);rodT(g,p1,p2,.013,.01,S.stem,4);
        placeLeaf(g,'heart',p1,v[2],-.1,.24*k,.18*k,.28*k,S.leaf);
        placeLeaf(g,'heart',p2,v[2]+.9,-.1,.2*k,.16*k,.24*k,shade3(S.leaf,.88));
      });
      if(stage===3)[[.18,.1],[-.2,-.12]].forEach(function(q){
        var f=mesh(blossom5G(),'#F6D24A',q[0],.12,q[1]);f.scale.setScalar(.72);g.add(f);
        g.add(mesh(ball(.02,0),'#E59A28',q[0],.13,q[1]));
      });
      if(stage===4)[[.07,.02,.21],[-.24,-.2,.155]].forEach(function(m,i){
        var wm=mesh(ball(m[2],2),c,m[0],m[2]*.76,m[1]);wm.scale.set(1.25,.88,1);wm.rotation.y=i*.8;g.add(wm);
        for(var st=0;st<6;st++){var a=st/6*Math.PI*2,sp9=mesh(ball(m[2]*1.025,1),'#2B6330',m[0],m[2]*.76,m[1]);sp9.scale.set(.18*1.25,.89,1);sp9.rotation.set(0,i*.8+a,0);g.add(sp9);}
        rodT(g,new T.Vector3(m[0],m[2]*1.58,m[1]),new T.Vector3(m[0]+.04,m[2]*1.82,m[1]+.02),.01,.008,'#6E5449',4);
      });
      return g;
    }
    // 18. 草莓：三出葉簇＋五瓣白花＋帶星萼與金籽的飽滿紅草莓
    if(sp==='strawberry'){
      for(var i3=0;i3<5;i3++){
        var a3=i3*1.2566+.3,tip=new T.Vector3(Math.cos(a3)*.18*k,.19*k,Math.sin(a3)*.18*k);
        rodT(g,new T.Vector3(Math.cos(a3)*.04,0,Math.sin(a3)*.04),tip,.013,.01,S.stem,4);
        [-.7,0,.7].forEach(function(da){placeLeaf(g,'arch',tip,-a3+Math.PI/2+da,-.18,.15*k,.12*k,.19*k,da===0?S.leaf:shade3(S.leaf,.9));});
      }
      if(stage>=3)[[.12,.09],[-.11,-.1]].slice(0,stage===3?2:1).forEach(function(q){
        var p=new T.Vector3(q[0],.31*k,q[1]);rodT(g,new T.Vector3(q[0]*.4,.05,q[1]*.4),p,.008,.007,S.stem,4);
        var f=mesh(blossom5G(),'#FFFFFF',p.x,p.y,p.z);f.scale.setScalar(.82);g.add(f);
        g.add(mesh(ball(.026,0),'#F6D24A',p.x,p.y+.012,p.z));
      });
      if(stage===4)[[.22,.07],[-.2,.1],[.04,-.22],[-.08,.23]].forEach(function(q){
        var br=mesh(cone(.078,.16,8),c,q[0],.11,q[1]);br.rotation.x=Math.PI;g.add(br);
        var topB=mesh(ball(.076,1),c,q[0],.165,q[1]);topB.scale.y=.6;g.add(topB);
        var cx=mesh(calyxG(),S.stem,q[0],.205,q[1]);cx.scale.setScalar(.36);g.add(cx);
        for(var sd=0;sd<4;sd++)g.add(mesh(ball(.01,0),'#F6E06E',q[0]+Math.cos(sd*1.57)*.058,.12+(sd%2)*.03,q[1]+Math.sin(sd*1.57)*.058));
      });
      return g;
    }
    // 19. 鈴蘭 & 蝴蝶蘭：雙拱葉 / 寬基葉＋優雅長彎花梗
    if(sp==='lilyvalley'||sp==='orchid'){
      var orc=sp==='orchid';
      if(orc)basalLeaves(g,'arch',4,.06,.04,.38*k,.28*k,.52*k,shade3(S.leaf,.82),S.stem,-.15);
      else{
        placeLeaf(g,'arch',new T.Vector3(-.04,.02,0),-1.3,-.92,.36*k,.45*k,.62*k,S.leaf);
        placeLeaf(g,'arch',new T.Vector3(.05,.02,0),1.3,-.85,.34*k,.42*k,.58*k,S.stem);
      }
      if(stage>=3){
        var P0=new T.Vector3(0,orc?.05:0,.02),P1=new T.Vector3(orc?-.06:.02,(orc?1.26:1.28)*k,.05),P2=new T.Vector3((orc?.44:.38)*k,(orc?.94:.84)*k,.12);
        var Q=function(t){t=clamp01(t);var u=1-t;return new T.Vector3(u*u*P0.x+2*u*t*P1.x+t*t*P2.x,u*u*P0.y+2*u*t*P1.y+t*t*P2.y,u*u*P0.z+2*u*t*P1.z+t*t*P2.z);};
        for(var s4=0;s4<6;s4++)rodT(g,Q(s4/6),Q((s4+1)/6),.014,.011,orc?'#7FA86A':S.stem,5);
        (orc?[.52,.72,.92]:[.36,.5,.64,.78,.92]).forEach(function(t,i){
          var p=Q(t);
          if(!orc){
            var pd=new T.Vector3(p.x+.02,p.y-.055,p.z+.015);rodT(g,p,pd,.006,.005,S.stem,4);
            var bl=mesh(bellG(),stage===4?c:'#E9F3DE',pd.x,pd.y,pd.z);
            bl.scale.setScalar((stage===4?.115-i*.008:.075)*fs);g.add(bl);
            return;
          }
          if(stage===3){g.add(mesh(ball(.048,1),c,p.x,p.y-.045,p.z));return;}
          var f=new T.Group();f.position.set(p.x,p.y-.08,p.z+.03);f.rotation.y=.25;
          var spU=mesh(petalG('cup'),cl,0,.01,-.01);spU.scale.set(.12,.14,.1);f.add(spU);
          [-1,1].forEach(function(sd){
            var wing=mesh(petalG('wide'),c,sd*.02,0,0);wing.scale.set(.15,.16,.12);wing.rotation.z=sd*-1.42;f.add(wing);
            var lo=mesh(petalG('point'),cl,sd*.015,-.01,-.015);lo.scale.set(.1,.12,.09);lo.rotation.z=sd*-2.45;f.add(lo);
          });
          var lip=mesh(petalG('cup'),'#C94A8A',0,-.02,.022);lip.scale.set(.09,.1,.09);lip.rotation.x=2.2;f.add(lip);
          f.add(mesh(ball(.016,0),'#F6D24A',0,0,.032));
          f.scale.setScalar((i===2?.86:1)*fs);g.add(f);
        });
      }
      return g;
    }
    // 20. 其餘標準＆花束花種：微彎花莖、依花種搭配拱葉/心葉/劍葉、中型花 2-3 朵豐盛花束
    var hBase=[0,0,.76,1.02,1.2][stage];
    var lfKind=(sp==='tulip'||sp==='narcissus'||sp==='daylily')?'blade':(sp==='sunflower'||sp==='hydrangea'||sp==='pansy')?'heart':'arch';
    var isHero=(sp==='sunflower'||sp==='hydrangea'||sp==='peony');
    var layout;
    if(stage===2){
      layout=[[0,0,1,0,.03,.02,0]];
    }else if(stage===3){
      layout=[[0,0,1,0,.04,.02,.84],[-.15,.08,.82,-.6,-.12,.08,.66]];
    }else if(isHero){
      layout=[[0,0,1,0,.05,.02,1.04],[-.22,.12,.76,-.55,-.18,.1,.72]];
    }else if(sp==='spiderlily'){
      layout=[[0,0,1,0,.04,.02,1.02],[-.18,.1,.82,1.8,-.14,.09,.82]];
    }else{
      layout=[[0,0,1,0,.05,.02,.96],[-.18,.11,.84,-.5,-.15,.09,.78],[.17,-.1,.8,.7,.16,-.08,.74]];
    }
    // 基部葉叢
    if(lfKind==='blade')basalLeaves(g,'blade',6,.05,.02,.38*k,.52*k,.62*k,S.leaf,S.stem,-.6);
    else if(sp==='pansy')basalLeaves(g,'heart',6,.06,.04,.22*k,.18*k,.26*k,S.leaf,shade3(S.leaf,.88),-.16);
    else if(sp==='gerbera'||sp==='dandelion')basalLeaves(g,lfKind,6,.07,.04,.32*k,.22*k,.38*k,S.leaf,shade3(S.leaf,.88),-.22);
    // 每枝花莖＋莖葉＋花頭
    layout.forEach(function(q,idx){
      var hh=hBase*q[2]*(sp==='pansy'?.64:sp==='dandelion'?.84:1),rSt=(sp==='sunflower'?.044:sp==='peony'||sp==='hydrangea'?.034:.024)*(idx===0?1:.82);
      var st=curvedStem(g,hh,rSt,S.stem,q[4],q[5],4);
      if(sp!=='spiderlily'&&sp!=='gerbera'&&sp!=='dandelion'&&lfKind!=='blade'){
        stemLeaves(g,st,stage===2?[.38]:[.32,.62],lfKind,(idx===0?.9:.72)*k,S,idx*1.7);
      }
      if(stage===2){
        addCalyx(g,st.p,st.tan,.55,S.stem);
        var bd=mesh(ball(.095,1),sp==='sunflower'||sp==='hydrangea'?S.leaf:c,st.p.x,st.p.y+.05,st.p.z);bd.scale.y=1.22;g.add(bd);
        return;
      }
      var tilt=(sp==='sunflower'||sp==='daisy'||sp==='cosmos'||sp==='gerbera'||sp==='zinnia'||sp==='calendula'||sp==='pansy'||sp==='narcissus'||sp==='hibiscus')?(idx===0?.78:.92):(sp==='bellflower'||sp==='lily'||sp==='daylily'?.52:.22);
      var yaw=idx===0?q[3]:Math.atan2(q[4],q[5]);
      var hd=makeFlowerHead(sp,S,stage===4&&(sp!=='dandelion'||idx===0)?1:.78);
      mountHead(g,hd,st.p,yaw,tilt,q[6]*fs);
    });
    return g;
  }

  /* ── 樹木：微彎漸細樹幹、4 條抓地樹根、樹種樹皮、五階光影樹冠、立體花簇與果梗綠葉 ── */
  function canopyShades(col,autumnMaple){
    if(autumnMaple)return ['#AE362C','#CC4E35','#E47234','#F09D38','#F7C54A'];
    return [
      hsl3(shade3(col,.76),-.015,.04,-.02),
      shade3(col,.87),
      col,
      hsl3(shade3(col,1.06),.012,.02,.02),
      hsl3(shade3(col,1.14),.02,.03,.04)
    ];
  }
  var FLOWER_TREES={cherry:1,peach:1,jacaranda:1,trumpet:1,tung:1,flame:1,osmanthus:1,bougain:1,fringe:1};
  function addBlossomCluster(g,pos,dir,col,centerCol,sc,pair){
    var m=mesh(blossom5G(),col,pos.x,pos.y,pos.z);m.scale.setScalar(sc);orientY(m,dir);g.add(m);
    var ctr=pos.clone().addScaledVector(dir.clone().normalize(),.022*sc);
    g.add(mesh(ball(.024*sc,0),centerCol||'#F2C14E',ctr.x,ctr.y,ctr.z));
    if(pair){
      var side=new T.Vector3(-dir.z,.25,dir.x).normalize();
      var p2=pos.clone().addScaledVector(side,.09*sc);
      var m2=mesh(blossom5G(),mix3(col,'#FFFFFF',.28),p2.x,p2.y,p2.z);m2.scale.setScalar(sc*.78);orientY(m2,dir);g.add(m2);
    }
  }
  function addFruitDetail(g,sp,S,fx,fy,fz,fr,hang,longF){
    var bark='#6E5449',lfCol=shade3(S.leaf,.88);
    var stemTop=new T.Vector3(fx,fy+fr*(hang?1.45:1.15)+.05,fz),stemBot=new T.Vector3(fx,fy+fr*.65,fz);
    rodT(g,stemTop,stemBot,.008,.006,bark,4);
    placeLeaf(g,'arch',stemTop.clone().lerp(stemBot,.35),fx*5+fz*3,.25,.11,.09,.15,lfCol);
    if(sp==='persimmon'){
      var pm=mesh(ball(fr,1),S.dot,fx,fy,fz);pm.scale.set(1.1,.82,1.1);g.add(pm);
      var pc=mesh(pCalyxG(),'#5F8F48',fx,fy+fr*.76,fz);pc.scale.setScalar(fr*6.2);g.add(pc);
    }else if(sp==='lychee'){
      [[0,0,0],[.055,-.03,.04],[-.045,-.025,.05]].forEach(function(o,j){
        var lx=fx+o[0],ly=fy+o[1],lz=fz+o[2];
        if(j>0)rodT(g,stemTop,new T.Vector3(lx,ly+fr*.5,lz),.005,.004,bark,3);
        g.add(mesh(ball(fr*.9,0),j===1?shade3(S.dot,.88):S.dot,lx,ly,lz));
      });
    }else if(sp==='holly'){
      [[0,0,0],[.045,-.015,.03],[-.04,-.02,.03]].forEach(function(o){g.add(mesh(ball(fr*.78,0),S.dot,fx+o[0],fy+o[1],fz+o[2]));});
    }else if(sp==='pomelo'){
      g.add(mesh(ball(fr,1),S.dot,fx,fy-.015,fz));
      var nk=mesh(cone(fr*.78,fr*1.05,8),S.dot,fx,fy+fr*.68,fz);g.add(nk);
    }else if(sp==='lemon'){
      var lm=mesh(ball(fr,1),S.dot,fx,fy,fz);lm.scale.set(.78,1.24,.78);g.add(lm);
    }else if(sp==='mango'||longF){
      var mg=mesh(ball(fr,1),S.dot,fx,fy,fz);mg.scale.set(.8,1.38,.86);mg.rotation.z=.18;g.add(mg);
    }else if(sp==='chestnut'){
      g.add(mesh(ball(fr*.92,0),'#7FA35A',fx,fy+.02,fz));
      g.add(mesh(ball(fr*.82,1),S.dot,fx,fy-.02,fz));
    }else{
      var fm=mesh(ball(fr,1),S.dot,fx,fy,fz);if(sp==='apple')fm.scale.set(1,.92,1);g.add(fm);
    }
  }

  function model(sp,stage,big){
    var S=plantAppearance(sp,wx.s||seasonOf(today()));
    if(window.GardenFlora){
      return window.GardenFlora.build(T,sp,S,stage,big,window.TREE_FORM&&window.TREE_FORM[sp]);
    }
    var g=new T.Group();
    if(stage===0){var sd=mesh(ball(.12),'#E2B88E',0,.06,0);sd.scale.y=.7;g.add(sd);return g;}
    if(stage===1){
      var s1=curvedStem(g,.38,.032,S.stem,.02,0,3);
      placeLeaf(g,'arch',s1.at(.88),0,-.28,.22,.18,.26,S.leaf);
      placeLeaf(g,'arch',s1.at(.82),Math.PI,-.28,.21,.17,.25,S.leaf);
      return g;
    }
    if(S.kind==='flower')return buildFlower(sp,S,stage,g);

    var seed=spSeed(sp),bark=barkOf(sp),k=[0,0,.52,.8,1][stage],tk=big?1.18:1;
    // 1. 竹子：錯落微傾竹林、明顯淡色竹節、小側枝與飄逸修長竹葉
    if(S.shape==='bamboo'){
      var nb=[0,0,3,4,5][stage],BH=[0,0,.95,1.45,1.98][stage],nodeC=mix3(S.c,'#E6F0C8',.45);
      for(var b=0;b<nb;b++){
        var hh2=BH*(1-.14*(b%3)),ang=b*2.3+.4,ox=(b-(nb-1)/2)*.18,oz=(b%2?.09:-.08)+(b===4?-.06:0);
        var st2=new T.Group();st2.position.set(ox,0,oz);
        var cs=curvedStem(st2,hh2,.054*(1-.06*(b%2)),b%2?S.c:shade3(S.c,.92),Math.cos(ang)*.12,Math.sin(ang)*.12,5);
        for(var nt=.18;nt<.95;nt+=.18){
          var np=cs.at(nt),ring=mesh(cyl(.058,.058,.026,7),nodeC,np.x,np.y,np.z);st2.add(ring);
          if(nt>.5){
            var ba=b*1.7+nt*9,tw=new T.Vector3(np.x+Math.cos(ba)*.18,np.y+.12,np.z+Math.sin(ba)*.18);
            rodT(st2,np,tw,.01,.006,S.stem,4);
            [-.5,0,.5].forEach(function(da,li){placeLeaf(st2,'blade',tw,-ba+Math.PI/2+da,-.12,.38,.3,.42,li===1?S.c:S.stem);});
          }
        }
        g.add(st2);
      }
      return g;
    }
    // 2. 椰子樹：S 型環節彎樹幹、樹根、雙層鋸齒弧形棕櫚葉與成串椰子
    if(S.shape==='palm'){
      var seg=[0,0,4,6,8][stage],c3=stage===4?S.c:S.leaf,c3L=mix3(c3,'#DCE89A',.25),c3D=shade3(c3,.82);
      var Hpl=seg*.24*(big?1.15:1),rB=.13*k+.03;
      addRoots(g,rB,'#AE8A68',seed,k*.7);
      var prev=new T.Vector3(0,0,0),pTop=prev;
      for(var s2=0;s2<seg;s2++){
        var t0=s2/seg,t1=(s2+1)/seg,cur=new T.Vector3(Math.sin(t1*1.4)*.38*k,t1*Hpl,Math.sin(t1*2.2)*.08*k);
        rodT(g,prev,cur,rB*(1-t0*.42),rB*(1-t1*.42),s2%2?'#C8A37D':'#AE8A68',7);
        prev=cur;pTop=cur;
      }
      g.add(mesh(ball(rB*.78,1),'#8F6C4E',pTop.x,pTop.y,pTop.z));
      var fr=[0,0,5,7,9][stage];
      for(var f=0;f<fr;f++){
        var fa=f*Math.PI*2/fr,tier=f%2;
        placeLeaf(g,'palm',pTop,fa,tier?-.45:-.08,(tier?.78:.92)*k,(tier?.82:.75)*k,(tier?.92:1.12)*k,tier?c3L:f%3===0?c3D:c3);
      }
      if(stage===4)for(var cc=0;cc<4;cc++){
        var ca=cc*Math.PI/2+.4;
        g.add(mesh(ball(.078,1),cc%2?S.dot:shade3(S.dot,.85),pTop.x+Math.cos(ca)*.12,pTop.y-.11,pTop.z+Math.sin(ca)*.12));
      }
      return g;
    }
    // 3. 梅花 / 臘梅 / 木棉（春開）/ 冬季休眠落葉樹：微彎古樸枝幹＋樹根＋立體五瓣花簇
    if(S.shape==='branch'){
      var H6=(big?1.1:.76)*k,rB6=(.13*k+.025)*tk,tips=[];
      var tr6=curvedTrunk(g,H6,rB6,rB6*.56,bark,seed,.09);
      addRoots(g,rB6,bark,seed,k);
      if(sp==='kapok'){
        var Hkp=Math.max(H6*1.45,big?1.5*k:1.1*k);
        tr6=curvedTrunk(g,Hkp,rB6*1.05,rB6*.48,bark,seed,.04);
        [[.48,.58],[.68,.5],[.86,.4],[1,.28]].slice(0,stage===2?2:4).forEach(function(tq,ti){
          var p0=tr6.at(tq[0]);
          for(var b5=0;b5<4;b5++){
            var a5=b5*1.5708+ti*.72,L5=tq[1]*k,mid=new T.Vector3(p0.x+Math.cos(a5)*L5*.55,p0.y+.03*k,p0.z+Math.sin(a5)*L5*.55);
            var ex=new T.Vector3(p0.x+Math.cos(a5)*L5,p0.y+.12*k,p0.z+Math.sin(a5)*L5);
            rodT(g,p0,mid,.028*k+.008,.02*k+.006,bark,5);rodT(g,mid,ex,.02*k+.006,.012*k+.004,bark,5);
            tips.push(ex,mid);
          }
        });
      }else{
        [[-.52,.78,.2],[.48,.72,-.14],[-.22,.96,-.38],[.28,1.02,.34],[.02,1.16,-.04]].slice(0,stage===2?3:5).forEach(function(b,bi){
          var a=tr6.at(.84),m=new T.Vector3(a.x+b[0]*k*.68,a.y+b[1]*k*.38,a.z+b[2]*k*.68);
          var e=new T.Vector3(tr6.top.x+b[0]*k*1.32,tr6.top.y+b[1]*k*.72,tr6.top.z+b[2]*k*1.32);
          rodT(g,a,m,.044*k+.012,.03*k+.009,bark,5);rodT(g,m,e,.03*k+.009,.016*k+.006,bark,5);
          var tw=m.clone().add(new T.Vector3(b[2]*.32*k,.24*k,-b[0]*.32*k));
          rodT(g,m,tw,.022*k+.006,.011*k+.004,bark,4);
          var tw2=e.clone().lerp(m,.45).add(new T.Vector3(-b[2]*.24*k,.16*k,b[0]*.24*k));
          rodT(g,e.clone().lerp(m,.45),tw2,.015*k+.005,.009*k+.003,bark,4);
          tips.push(e,tw,tw2,m.clone().lerp(e,.65));
        });
      }
      if(S.dormant&&stage>=3)tips.forEach(function(t,i){if(i%3===0){var bud=mesh(ball(.026*k,0),'#BC8170',t.x,t.y,t.z);bud.scale.y=1.5;g.add(bud);}});
      if(stage>=3&&S.dot)tips.forEach(function(t,i){
        if(stage===3){g.add(mesh(ball(.038,0),S.dot,t.x,t.y,t.z));return;}
        var dir=new T.Vector3(t.x-tr6.top.x,.55,t.z-tr6.top.z).normalize();
        var colB=sp==='kapok'?S.dot:(sp==='wintersweet'?(i%2?S.c:S.dot):(i%3===0?S.dot:i%3===1?S.c:'#F7B8C8'));
        var ctrB=sp==='wintersweet'?'#C8522A':sp==='kapok'?'#F6D24A':'#F4C852';
        addBlossomCluster(g,t,dir,colB,ctrB,sp==='kapok'?1.05:.74,sp!=='kapok');
      });
      return g;
    }
    // 4. 柳樹：微傾彎樹幹＋4 根＋五階輕盈圓冠＋24 條柔和弧垂柳簾
    if(S.shape==='willow'){
      var H7=(big?1.25:.98)*k,rB7=(.14*k+.03)*tk,col7=stage===4?S.c:S.leaf,SH7=canopyShades(col7,false);
      var tr7=curvedTrunk(g,H7,rB7,rB7*.58,bark,seed,.14);addRoots(g,rB7,bark,seed,k);
      for(var lb7=0;lb7<4;lb7++){
        var la7=lb7*Math.PI/2+.5,end7=new T.Vector3(tr7.top.x+Math.cos(la7)*.34*k,tr7.top.y+.18*k,tr7.top.z+Math.sin(la7)*.34*k);
        rodT(g,tr7.at(.84),end7,.04*k+.01,.02*k+.006,bark,5);
      }
      [[0,.24,0,.42,3],[-.28,.12,.14,.32,2],[.28,.14,-.1,.32,2],[0,.14,-.28,.3,1],[.05,.12,.28,.3,1],[0,.36,0,.32,4]].forEach(function(q){
        var cm=mesh(ball(q[3]*k,1),SH7[q[4]],tr7.top.x+q[0]*k,tr7.top.y+q[1]*k,tr7.top.z+q[2]*k);cm.scale.set(1.15,.65,1.15);g.add(cm);
      });
      var nCurt=stage===2?12:stage===3?18:24;
      for(var i7=0;i7<nCurt;i7++){
        var a7=i7*2.39996,r7=(.32+.16*(i7%3))*k,len=(.55+rnd(i7+9)*.42)*k;
        var pTop=new T.Vector3(tr7.top.x+Math.cos(a7)*r7,tr7.top.y+.14*k,tr7.top.z+Math.sin(a7)*r7);
        var pMid=new T.Vector3(pTop.x+Math.cos(a7)*.09*k,pTop.y-len*.48,pTop.z+Math.sin(a7)*.09*k);
        var pEnd=new T.Vector3(pMid.x+Math.cos(a7)*.03*k,Math.max(.08,pTop.y-len),pMid.z+Math.sin(a7)*.03*k);
        var wCol=SH7[1+(i7%3)];
        rodT(g,pTop,pMid,.018*k,.014*k,wCol,4);rodT(g,pMid,pEnd,.014*k,.007*k,SH7[2+(i7%3)],4);
        var lf1=mesh(ball(.048*k,0),wCol,pMid.x,pMid.y,pMid.z);lf1.scale.set(.55,1.7,.55);g.add(lf1);
        var lf2=mesh(ball(.038*k,0),SH7[3],pEnd.x,pEnd.y+.04*k,pEnd.z);lf2.scale.set(.5,1.5,.5);g.add(lf2);
      }
      return g;
    }
    // 5. 仙人掌：八稜柱立體瓜稜主幹、圓弧上彎雙臂、整齊刺座與頭頂立體多瓣花冠
    if(S.shape==='cactus'){
      var H8=1.08*k,R8=.17*k+.055,cDk=shade3(S.c,.84);
      var body=mesh(cactusColG(),S.c,0,H8/2,0);body.scale.set(R8,H8,R8);g.add(body);
      g.add(mesh(ball(R8*.94,2),S.c,0,H8,0));
      for(var i8=0;i8<8;i8++){
        var a8=i8*Math.PI/4;
        for(var r8=0;r8<4;r8++){
          var yy=(.16+r8*.22)*H8;
          g.add(mesh(ball(.013,0),'#FFFCF6',Math.cos(a8)*R8*1.01,yy,Math.sin(a8)*R8*1.01));
        }
      }
      if(stage>=3)[[-1,.42,.34,.12],[1,.58,.28,-.18]].forEach(function(c){
        var ay=H8*c[1],ar=R8*.6,ax=c[0]*(R8+.15*k),az=c[3]*k,up=H8*c[2];
        var p0=new T.Vector3(c[0]*R8*.6,ay,0),p1=new T.Vector3(ax,ay+.04*k,az),p2=new T.Vector3(ax,ay+up,az);
        rodT(g,p0,p1,ar*.92,ar*.88,S.c,7);g.add(mesh(ball(ar*.9,1),cDk,p1.x,p1.y,p1.z));
        var arm=mesh(cactusColG(),S.c,ax,ay+up*.52,az);arm.scale.set(ar,up*.95,ar);g.add(arm);
        g.add(mesh(ball(ar*.92,1),S.c,p2.x,p2.y,p2.z));
        if(stage===4&&S.dot){var af=mesh(blossom5G(),S.dot,p2.x,p2.y+ar*.9,p2.z);af.scale.setScalar(.72);g.add(af);g.add(mesh(ball(.02,0),'#F6D24A',p2.x,p2.y+ar*.96,p2.z));}
      });
      if(stage===4&&S.dot){
        var cf=new T.Group();
        petalRing(cf,'point',8,.03,0,.09,.15,.09,1.25,S.dot,0);
        petalRing(cf,'point',6,.02,.02,.075,.11,.075,.85,mix3(S.dot,'#FFFFFF',.3),.3);
        cf.add(mesh(ball(.032,0),'#F6D24A',0,.04,0));
        mountHead(g,cf,new T.Vector3(0,H8+R8*.88,0),0,0,1.05);
      }
      return g;
    }
    // 6. 照真的長相做的圓冠系樹（TREE_FORM）
    var F0=window.TREE_FORM&&window.TREE_FORM[sp];
    if(F0&&S.shape==='round'&&stage>=2)return formTree(g,sp,S,stage,F0,big);

    // 7. 松 / 紅檜 / 落羽松：多層枝輪＋五階光影針葉墊（松樹冬日積雪與金星、落羽松板根膝根）
    var Ht=k*(big?1.45:1),rB0=(.14*k+.03)*tk,col2=stage===4||S.shape==='pine'?S.c:S.leaf,SH2=canopyShades(col2,false);
    if(S.shape==='pine'){
      var isCyp=sp==='cypress',isBald=sp==='baldcypress';
      var Htot=(isCyp?2.55:isBald?2.3:2.1)*k*(big?1.15:1),rBase=(isCyp?.18:isBald?.2:.15)*k*tk+.03;
      var trP=curvedTrunk(g,Htot*.92,rBase,rBase*.22,bark,seed,isCyp?.03:.06);
      addRoots(g,rBase*(isBald?1.25:1),bark,seed,k);
      if(isBald)for(var kn=0;kn<4;kn++){var ka=kn*1.57+.8;g.add(mesh(cone(.035*k,.14*k,5),bark,Math.cos(ka)*rBase*2.4,.07*k,Math.sin(ka)*rBase*2.4));}
      var tiers=isCyp?6:isBald?6:5,yStart=Htot*(isBald?.22:isCyp?.24:.28);
      for(var ti=0;ti<tiers;ti++){
        var tt=ti/(tiers-1),yy=yStart+tt*(Htot*.72),wR=(isCyp?.78:isBald?.68:.76)*(1-tt*.72)*k*(big?1.1:1);
        var center=trP.at(clamp01(yy/(Htot*.92))),nBr=Math.max(4,Math.round(7-tt*3)),shIx=Math.min(4,Math.floor(tt*4.5));
        for(var bi=0;bi<nBr;bi++){
          var a=bi*Math.PI*2/nBr+ti*.72,droop=isCyp?-.08:isBald?-.04:.04;
          var end=new T.Vector3(center.x+Math.cos(a)*wR,yy+droop*k,center.z+Math.sin(a)*wR);
          rodT(g,center,end,.025*(1-tt*.4)*k,.011*k,bark,4);
          var pad=mesh(ball(Math.max(.11,(.22-tt*.09)*k),1),SH2[Math.min(4,shIx+(bi%2))],end.x,end.y+.04*k,end.z);
          pad.scale.set(1.28,.48,1.15);pad.rotation.y=-a;g.add(pad);
          var midP=center.clone().lerp(end,.55),pad2=mesh(ball(Math.max(.1,(.2-tt*.08)*k),1),SH2[shIx],midP.x,midP.y+.06*k,midP.z);
          pad2.scale.set(1.15,.52,1.15);g.add(pad2);
          if(stage===4&&!S.plain){
            var snp=mesh(ball(Math.max(.09,(.18-tt*.075)*k),1),'#FFFFFF',end.x,end.y+.11*k,end.z);
            snp.scale.set(1.12,.34,1.02);snp.rotation.y=-a;g.add(snp);
          }
        }
      }
      var apex=mesh(cone(.2*k,.44*k,7),SH2[4],trP.top.x,Htot+.06*k,trP.top.z);g.add(apex);
      if(stage===4&&!S.plain)g.add(mesh(geos.pineStar||(geos.pineStar=new T.OctahedronGeometry(.14)),'#F6D27A',trP.top.x,Htot+.36*k,trP.top.z));
      return g;
    }
    // 8. 銀杏：多層金色塔冠（微彎淡褐樹幹＋4 根＋上升枝層與五階扇葉簇）
    if(S.shape==='fan'){
      var Hg=(big?2.1:1.75)*k,trG=curvedTrunk(g,Hg*.88,rB0,rB0*.32,bark,seed,.06);
      addRoots(g,rB0,bark,seed,k);
      var gTiers=[[0.36,.68,6,.24],[0.54,.58,6,.22],[0.71,.46,5,.2],[0.86,.32,4,.18],[0.98,.16,3,.16]];
      gTiers.forEach(function(tq,ti){
        var c0=trG.at(clamp01(tq[0])),y0=Hg*tq[0],rad=tq[1]*k*(big?1.08:1);
        for(var bi=0;bi<tq[2];bi++){
          var a=bi*Math.PI*2/tq[2]+ti*.62,ex=new T.Vector3(c0.x+Math.cos(a)*rad,y0+.16*k,c0.z+Math.sin(a)*rad);
          rodT(g,c0,ex,.026*(1-ti*.14)*k,.012*k,bark,4);
          var clu=mesh(ball(tq[3]*k,1),SH2[Math.min(4,ti+(bi%2?0:1))],ex.x,ex.y+.03*k,ex.z);
          clu.scale.set(1.25,.66,1.15);clu.rotation.y=-a;g.add(clu);
        }
        var core=mesh(ball(tq[3]*1.1*k,1),SH2[Math.min(4,ti)],c0.x,y0+.1*k,c0.z);core.scale.set(1.1,.75,1.1);g.add(core);
      });
      var topG=mesh(ball(.2*k,1),SH2[4],trG.top.x,Hg+.16*k,trG.top.z);topG.scale.set(.95,1.2,.95);g.add(topG);
      if(stage===4&&S.dot){
        for(var gi=0;gi<10;gi++){
          var ga=gi*2.39996,gt=.38+rnd(gi+5)*.54,gr=(.68-gt*.45)*k*(big?1.08:1);
          var lf=mesh(petalG('wide'),gi%2?S.dot:'#FFE58A',trG.at(gt).x+Math.cos(ga)*gr,Hg*gt+.15*k,trG.at(gt).z+Math.sin(ga)*gr);
          lf.scale.set(.12,.14,.08);lf.rotation.set(.4,ga,0);g.add(lf);
        }
      }
      return g;
    }
    // 9. 紫藤 / 阿勃勒（drape）：彎樹幹＋4 根＋傘狀五階綠冠＋漸層垂墜花串
    var trD=curvedTrunk(g,Ht,rB0,rB0*.58,bark,seed,.09);addRoots(g,rB0,bark,seed,k);
    var drP=[];
    for(var dl=0;dl<4;dl++){
      var da=dl*Math.PI/2+.4,endD=new T.Vector3(trD.top.x+Math.cos(da)*.48*k,trD.top.y+.24*k,trD.top.z+Math.sin(da)*.48*k);
      rodT(g,trD.at(.82),endD,.045*k+.01,.022*k+.006,bark,5);
    }
    [[0,.45,0,.44,4],[-.42,.26,.14,.36,2],[.42,.28,-.12,.36,3],[0,.28,-.4,.35,2],[.06,.26,.4,.35,2],[-.28,.38,-.26,.3,3],[.28,.38,.26,.3,3],[-.56,.18,-.08,.26,1],[.56,.2,.1,.26,1]].forEach(function(q){
      var cm=mesh(ball(q[3]*k,1),SH2[q[4]],trD.top.x+q[0]*k,trD.top.y+q[1]*k,trD.top.z+q[2]*k);cm.scale.set(1.18,.68,1.18);g.add(cm);
      drP.push({x:trD.top.x+q[0]*k,y:trD.top.y+q[1]*k,z:trD.top.z+q[2]*k,r:q[3]*k});
    });
    if(stage===4&&S.dot&&S.shape==='drape'){
      var topC=sp==='wisteria'?'#8764C6':'#E5A620',midC=S.dot,tipC=sp==='wisteria'?'#EAE0FA':'#FFF2A8';
      for(var c9=0;c9<16;c9++){
        var a9=c9*Math.PI*2/16+.2,r9=(.54+(c9%3)*.12)*k,n9=5+(c9%3);
        var rx=trD.top.x+Math.cos(a9)*r9,ry=trD.top.y+.14*k,rz=trD.top.z+Math.sin(a9)*r9;
        rodT(g,new T.Vector3(rx,ry+.06,rz),new T.Vector3(rx,ry-.06-n9*.075,rz),.006,.004,'#829656',3);
        for(var j9=0;j9<n9;j9++){
          var jt=j9/(n9-1),rc=jt<.35?topC:jt<.72?midC:tipC,sz=(.054-j9*.0055)*k;
          var drb=mesh(ball(Math.max(.02,sz),0),rc,rx+(j9%2?.018:-.018),ry-.06-j9*.078*k,rz+(j9%2?-.014:.014));
          drb.scale.set(1,1.25,1);g.add(drb);
        }
      }
      return g;
    }
    if(stage===4&&S.dot){
      drP.forEach(function(p,i){
        var d=new T.Vector3(p.x-trD.top.x,.2,p.z-trD.top.z);if(d.lengthSq()<1e-4)d.set(Math.cos(i),.3,Math.sin(i));d.normalize();
        if(S.florets||FLOWER_TREES[sp])addBlossomCluster(g,new T.Vector3(p.x+d.x*p.r*.88,p.y+p.r*.15,p.z+d.z*p.r*.88),d,S.dot,'#E4AD53',.92,true);
        else addFruitDetail(g,sp,S,p.x+d.x*p.r*.8,p.y-p.r*.35,p.z+d.z*p.r*.8,.08,true,false);
      });
    }
    return g;
  }

  /* ── 照樣子做樹：微彎樹幹＋4 樹根＋樹種樹皮＋五階光影樹冠（楓樹紅橘金）＋立體五瓣花簇／果梗綠葉柿萼 ── */
  function formTree(g,sp,S,stage,F,big){
    var sf=[0,0,.5,.8,1][stage],k=sf,w=F.w||1,h=F.h||1,tk=big?1.18:1,col=stage===4?S.c:S.leaf,f=F.f;
    var T0=f==='mound'?0:Math.max(sf*(big?1.5:1)*(F.t||1),big?sf*.95:0);
    var seed=spSeed(sp),bark=barkOf(sp),R=function(i){return rnd(seed+i*7.13);};
    var P=[],limbs=[],top=T0,add=function(x,y,z,r,sy){P.push({x:x,y:y,z:z,r:r,sy:sy||1});};
    var tr=null,ox=0,oz=0;
    if(f==='dome'||f==='oval'){
      var ov=f==='oval',RX=(ov?.52:.72)*w*k,RY=(ov?.7:.5)*h*k,cy=T0+RY*(ov?.8:.68);top=cy;
      tr=curvedTrunk(g,top,(.13*k+.03)*tk,(.07*k+.02)*tk,bark,seed,.07);addRoots(g,(.13*k+.03)*tk,bark,seed,k);
      ox=tr.top.x;oz=tr.top.z;
      add(ox,cy,oz,Math.min(RX,RY)*.95);
      var N=ov?16:20;
      for(var i2=0;i2<N;i2++){var u=i2*2.39996+seed,v=Math.min(2.25,Math.acos(clamp01(1-(i2+.5)/N*1.65)));add(ox+Math.sin(v)*Math.cos(u)*RX*.82,cy+Math.cos(v)*RY*.8,oz+Math.sin(v)*Math.sin(u)*RX*.82,(.21+R(i2)*.07)*k*(ov?.95:1.05));}
      if(!ov)for(var c1=0;c1<3;c1++){var a1=c1*2.1+R(c1);limbs.push(new T.Vector3(ox+Math.cos(a1)*RX*.5,cy-.05*k,oz+Math.sin(a1)*RX*.5));}
    }else if(f==='umbrella'){
      var Rr=.85*w*k,cy2=T0+.42*h*k,nl=4;top=T0;
      tr=curvedTrunk(g,top,(.13*k+.03)*tk,(.075*k+.02)*tk,bark,seed,.1);addRoots(g,(.13*k+.03)*tk,bark,seed,k);
      ox=tr.top.x;oz=tr.top.z;
      for(var l=0;l<nl;l++){var al=l/nl*Math.PI*2+R(l)*.6;limbs.push(new T.Vector3(ox+Math.cos(al)*Rr*.55,cy2-.04*k,oz+Math.sin(al)*Rr*.55));}
      [[7,.5,.2,.27],[11,.92,0,.24],[5,.2,.3,.3]].forEach(function(rg,ri){for(var j=0;j<rg[0];j++){var a=j/rg[0]*Math.PI*2+ri*.4+R(j+ri*20)*.35,d=rg[1]*Rr*(.92+R(j+ri*9)*.16);
        add(ox+Math.cos(a)*d,cy2+rg[2]*h*k+R(j+ri*5)*.05*k,oz+Math.sin(a)*d,rg[3]*k*(.9+R(j)*.2),.66);}});
    }else if(f==='spread'||f==='vase'){
      var va=f==='vase';top=T0;
      tr=curvedTrunk(g,top,(.13*k+.03)*tk,(.075*k+.02)*tk,bark,seed,.09);addRoots(g,(.13*k+.03)*tk,bark,seed,k);
      ox=tr.top.x;oz=tr.top.z;
      for(var c=0;c<4;c++){var a3=c/4*Math.PI*2+R(c)*.8,d3=(va?.5:.44)*w*k*(.85+R(c+5)*.3),y3=T0+(va?.55:.3+R(c+9)*.22)*h*k,cx=ox+Math.cos(a3)*d3,cz=oz+Math.sin(a3)*d3;
        limbs.push(new T.Vector3(ox+(cx-ox)*.85,y3-.05*k,oz+(cz-oz)*.85));
        add(cx,y3,cz,.25*k);for(var e=0;e<5;e++){var b3=e*1.26+R(c*4+e);add(cx+Math.cos(b3)*.18*k,y3+(e%2?.07:-.05)*k,cz+Math.sin(b3)*.18*k,.18*k);}}
      add(ox,T0+(va?.66:.56)*h*k,oz,.3*k);add(ox+.12*k,T0+.72*h*k,oz-.08*k,.2*k);
    }else if(f==='cone'){
      var H4=1.3*h*k,B4=.6*w*k,y0=T0*.45;top=y0+H4*.6;
      tr=curvedTrunk(g,top,(.13*k+.03)*tk,(.06*k+.015)*tk,bark,seed,.04);addRoots(g,(.13*k+.03)*tk,bark,seed,k);
      ox=tr.top.x;oz=tr.top.z;
      g.add(mesh(cone(B4*.92,H4,9),shade3(col,.7),ox*.5,y0+H4/2,oz*.5));
      for(var j4=0;j4<7;j4++){var tt=j4/7,y4=y0+.12*k+tt*H4*.88,R4=B4*(1-tt)*.88,n4=Math.max(1,Math.round(R4/k*15)),cc4=tr.at(clamp01(tt*.85));
        for(var q=0;q<n4;q++){var a4=q/n4*Math.PI*2+j4*.6;add(cc4.x+Math.cos(a4)*R4,y4,cc4.z+Math.sin(a4)*R4,(.2-tt*.08)*k);}}
      add(ox,y0+H4*.95,oz,.09*k);
    }else if(f==='tiers'){
      top=T0;tr=curvedTrunk(g,top,(.14*k+.03)*tk,(.07*k+.018)*tk,bark,seed,.04);addRoots(g,(.14*k+.03)*tk,bark,seed,k);
      ox=tr.top.x;oz=tr.top.z;
      [[.42,.55],[.62,.48],[.8,.38],[.96,.26]].forEach(function(tq,ti){var cc5=tr.at(tq[0]),y5=T0*tq[0]+.22*k;
        for(var b5=0;b5<4;b5++){var a5=b5*1.5708+ti*.75,L5=tq[1]*w*k,ex=new T.Vector3(cc5.x+Math.cos(a5)*L5,y5+.1*k,cc5.z+Math.sin(a5)*L5);
          rodT(g,new T.Vector3(cc5.x,y5-.04*k,cc5.z),ex,.028*k+.008,.014*k+.005,bark,5);
          add(ex.x,ex.y+.04*k,ex.z,.15*k,.62);add(cc5.x+(ex.x-cc5.x)*.72,ex.y+.07*k,cc5.z+(ex.z-cc5.z)*.72,.11*k,.62);}});
      add(ox,T0+.3*k,oz,.17*k,.8);
    }else{
      for(var m6=0;m6<8;m6++){var a6=m6/8*Math.PI*2,d6=(m6%2?.34:.24)*w*k;add(Math.cos(a6)*d6,(.16+(m6%3)*.07)*k,Math.sin(a6)*d6,(.2+R(m6)*.05)*k);}
      add(0,.4*h*k,0,.24*k);add(.08*k,.56*h*k,.04*k,.17*k);
      for(var m7=0;m7<5;m7++){var a7=m7*1.26+.4;rodT(g,new T.Vector3(Math.cos(a7)*.08*k,.05,Math.sin(a7)*.08*k),new T.Vector3(Math.cos(a7)*.42*w*k,.34*k,Math.sin(a7)*.42*w*k),.016*k+.006,.009*k+.004,bark,4);}
    }
    if(tr)limbs.forEach(function(e){rodT(g,tr.at(.84),e,(.052*k+.012)*tk,(.026*k+.008)*tk,bark,5);});

    // 五階光影層次樹冠（楓樹秋天混紅橘金）
    var ymin=1e9,ymax=-1e9;P.forEach(function(p){ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y);});
    var autumnMaple=!!(F.star&&S.dot),SH=canopyShades(col,autumnMaple);
    P.forEach(function(p,i){
      var t=(p.y-ymin)/Math.max(.01,ymax-ymin),jitter=(R(i+40)-.5)*.28;
      var ix=autumnMaple?Math.min(4,Math.floor(R(i+17)*5)):Math.max(0,Math.min(4,Math.floor(clamp01(t+jitter)*5)));
      var m=mesh(ball(Math.round(p.r*100)/100,1),SH[ix],p.x,p.y,p.z);m.scale.y=p.sy;g.add(m);
    });

    // 花樹開立體五瓣小花簇；楓樹秋葉點綴；果樹掛果梗、小綠葉或柿萼
    if(stage===4&&S.dot){
      var out=P.slice().sort(function(a,b){return Math.hypot(b.x-ox,b.z-oz)+b.y*.3-(Math.hypot(a.x-ox,a.z-oz)+a.y*.3);}).slice(0,f==='cone'?14:13);
      var fr=F.fr||(S.sd?.055:.078),isFl=!!(S.florets||FLOWER_TREES[sp]);
      out.forEach(function(p,i){
        var d=new T.Vector3(p.x-ox,0,p.z-oz);if(d.lengthSq()<1e-4)d.set(Math.cos(i),0,Math.sin(i));d.normalize();
        if(isFl){
          var dir=new T.Vector3(d.x,.42,d.z).normalize(),ctrC=sp==='osmanthus'?'#FFF3B0':sp==='flame'?'#FFE066':'#F2C14E';
          var bSc=(sp==='osmanthus'?.68:sp==='bougain'||sp==='cherry'||sp==='peach'?.96:.88);
          addBlossomCluster(g,new T.Vector3(p.x+d.x*p.r*.9,p.y+p.r*p.sy*.22,p.z+d.z*p.r*.9),dir,S.dot,ctrC,bSc,f==='umbrella'||f==='mound'||f==='tiers'||i%2===0);
          return;
        }
        if(autumnMaple){
          var lf=mesh(petalG('wide'),i%2?'#F4B83A':'#D94832',p.x+d.x*p.r*.92,p.y+p.r*.18,p.z+d.z*p.r*.92);
          lf.scale.set(.12,.14,.08);lf.rotation.set(.5,Math.atan2(d.x,d.z),0);g.add(lf);
          return;
        }
        var fx=p.x+d.x*p.r*(F.hang?.58:.9),fy=F.hang?(p.y-p.r*.82*p.sy-fr):(p.y+p.r*p.sy*((i%3)*.28-.14)),fz=p.z+d.z*p.r*(F.hang?.58:.9);
        addFruitDetail(g,sp,S,fx,fy,fz,fr,!!F.hang,!!F.long);
      });
    }
    return g;
  }
  // 九重葛矮矮一叢：拍照、玩的時候站遠一點，不要站進樹叢裡
  function treeGap(sp){var F=window.TREE_FORM&&window.TREE_FORM[sp];return F&&F.f==='mound'?.45:0;}
  // 植物最高點（世界座標）：標籤放在上面
  function height(g){return new T.Box3().setFromObject(g).max.y;}

  /* ── 害蟲：毛毛蟲、蝸牛、甲蟲 ── */
  function pestModel(kind){
    var g=new T.Group();
    if(kind==='bug'){for(var i=0;i<5;i++){var b=mesh(ball(.075,1),i%2?'#A8D86E':'#8CC456',-i*.1,.07,0);b.userData.seg=i;g.add(b);}g.add(mesh(ball(.09,1),'#7FB36E',.11,.11,0));g.add(mesh(ball(.022,0),'#3E3A39',.19,.15,.04));g.add(mesh(ball(.022,0),'#3E3A39',.19,.15,-.04));}
    else if(kind==='snail'){var sh=mesh(ball(.14,1),'#C9A884',0,.17,0);sh.scale.set(1,1,.8);g.add(sh);var sp=new T.Mesh(new T.TorusGeometry(.07,.025,6,14),M('#8C6A55'));sp.position.set(0,.17,.11);g.add(sp);var bd=mesh(ball(.1,1),'#E8D9B8',.08,.05,0);bd.scale.set(2,.5,.7);g.add(bd);[.04,-.04].forEach(function(z){g.add(mesh(cyl(.01,.01,.12,4),'#E8D9B8',.25,.14,z));g.add(mesh(ball(.022,0),'#3E3A39',.25,.2,z));});}
    else{var sh2=mesh(ball(.13,1),'#6B5B95',0,.09,0);sh2.scale.set(1.2,.6,1);g.add(sh2);g.add(mesh(ball(.07,1),'#3E3A39',.14,.07,0));g.add(mesh(new T.BoxGeometry(.24,.02,.015),'#3E3A39',0,.155,0));}
    g.scale.setScalar(1.4);return g;
  }
  function setPest(p,kind,key){
    if(p.pest&&p.pest.key===key)return;
    if(p.pest){scene.remove(p.pest.g);p.pest=null;}
    if(!kind)return;
    var a=(key.length*1.7+key.charCodeAt(key.length-1))%6.28,pos=polar(.62,a),g=pestModel(kind);
    g.position.set(p.x+pos.x,.12,p.z+pos.z);g.rotation.y=-a+Math.PI/2;
    var hb=hit(.5,{pest:p.id});hb.position.y=.15;g.add(hb);
    scene.add(g);p.pest={g:g,key:key,kind:kind,hb:hb,y0:.12};
  }
  // 抓走：跳起來飛走
  function shoo(id){
    var p=plots.filter(function(q){return q.id===id;})[0];if(!p||!p.pest)return;
    var g=p.pest.g,v=new T.Vector3((Math.random()-.5)*3,4,(Math.random()-.5)*3);p.pest=null;burst(g.position.x,g.position.y+.3,g.position.z,6,'#FFFFFF');
    addFx({dur:.9,up:function(f,dt){v.y-=9*dt;g.position.addScaledVector(v,dt);g.rotation.x+=dt*10;g.scale.multiplyScalar(1-dt*1.2);},end:function(){scene.remove(g);}});
  }

  /* ── 標籤：名字＋長大進度（畫在小畫布上，永遠看得到） ── */
  function label(w,h,sx,sy){var c=document.createElement('canvas');c.width=w||320;c.height=h||120;var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;var s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.renderOrder=10;s.center.set(.5,0);s.scale.set(sx||2.6,sy||.98,1);s.userData={c:c,t:t,key:''};return s;}
  function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();}
  function dropPath(x,cx,cy,k){x.beginPath();x.moveTo(cx,cy-15*k);x.bezierCurveTo(cx-4*k,cy-8*k,cx-10*k,cy-3*k,cx-10*k,cy+3*k);x.arc(cx,cy+3*k,10*k,Math.PI,0,true);x.bezierCurveTo(cx+10*k,cy-3*k,cx+4*k,cy-8*k,cx,cy-15*k);x.closePath();}
  function heartPath(x,cx,cy,k){x.beginPath();x.moveTo(cx,cy+7*k);x.bezierCurveTo(cx-9*k,cy+1*k,cx-8*k,cy-7*k,cx-3.5*k,cy-6*k);x.bezierCurveTo(cx-1.5*k,cy-6*k,cx,cy-4.5*k,cx,cy-3*k);x.bezierCurveTo(cx,cy-4.5*k,cx+1.5*k,cy-6*k,cx+3.5*k,cy-6*k);x.bezierCurveTo(cx+8*k,cy-7*k,cx+9*k,cy+1*k,cx,cy+7*k);x.closePath();}
  function drawLabel(s,o){
    var key=JSON.stringify(o);if(s.userData.key===key)return;s.userData.key=key;
    var c=s.userData.c,x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);
    // 沒有第三行的時候整個往下挪，標籤底部貼著植物
    if(o.frac!=null&&!o.sub)x.translate(0,28);
    var wd=o.wd||[],dw=wd.length?wd.length*30+4:0;
    x.font='30px Huninn, "PingFang TC", sans-serif';var line=GardenIcons.line(x,o.text,30),tw=Math.min(296,Math.max(o.empty?60:150,line.width+44+dw)),l=(320-tw)/2;
    x.globalAlpha=o.empty?.82:1;rr(x,l,6,tw,52,26);x.fillStyle=o.pest?'#FCE6E1':o.ready?'#FDF2D2':'#FFFCF6';x.fill();x.lineWidth=5;x.strokeStyle='#594C43';x.stroke();
    wd.forEach(function(d,i){var cx=l+28+i*30,cy=31;dropPath(x,cx,cy,1);x.fillStyle=d.on?'#79BDDA':'#EEF3F4';x.fill();x.lineWidth=2.5;x.strokeStyle=d.on?'#397D9E':'#B4C3C8';x.stroke();
      if(d.c){x.font='bold 15px Huninn, "PingFang TC", sans-serif';x.fillStyle=d.on?'#FFFFFF':'#A3B1B6';x.textAlign='center';x.textBaseline='middle';x.fillText(d.c,cx,cy+4);}});
    if(wd.length===2&&wd[0].on&&wd[1].on){heartPath(x,l+43,15,1.15);x.fillStyle='#F2A497';x.fill();x.lineWidth=2;x.strokeStyle='#594C43';x.stroke();}
    x.font='30px Huninn, "PingFang TC", sans-serif';x.fillStyle=o.empty?'#8C6A55':'#3E3A39';x.textAlign='center';x.textBaseline='middle';line.draw(x,160+dw/2,33,tw-20-dw);
    if(o.frac!=null){rr(x,70,68,180,22,11);x.fillStyle='#FFFCF6';x.fill();x.lineWidth=4;x.strokeStyle='#594C43';x.stroke();if(o.frac>0){rr(x,72,70,Math.max(18,176*o.frac),18,9);x.fillStyle=o.thirsty?'#A8D3E6':'#7FB36E';x.fill();}}
    if(o.sub){rr(x,56,92,208,27,13);x.fillStyle=o.pest?'#FCE6E1':o.ready?'#FDF2D2':o.thirsty?'#EAF4F8':'#F5FBF9';x.fill();x.font='24px Huninn, sans-serif';x.fillStyle=o.pest?'#9A4A3E':o.ready?'#7A5A1E':'#385F71';x.fillText(o.sub,160,106,196);}
    s.userData.t.needsUpdate=true;
  }
  // 人物頭上的名字
  function nameTag(text,bg){var s=label(160,64,1.25,.5),c=s.userData.c,x=c.getContext('2d');x.font='34px Huninn, "PingFang TC", sans-serif';rr(x,30,6,100,52,26);x.fillStyle=bg;x.fill();x.lineWidth=5;x.strokeStyle='#594C43';x.stroke();x.fillStyle='#3E3A39';x.textAlign='center';x.textBaseline='middle';x.fillText(text,80,33);s.userData.t.needsUpdate=true;return s;}
  function heartTexture(){var c=document.createElement('canvas');c.width=c.height=64;var x=c.getContext('2d');x.fillStyle='#F2A497';x.strokeStyle='#594C43';x.lineWidth=4;x.beginPath();x.moveTo(32,54);x.bezierCurveTo(6,36,6,12,22,12);x.bezierCurveTo(28,12,32,18,32,22);x.bezierCurveTo(32,18,36,12,42,12);x.bezierCurveTo(58,12,58,36,32,54);x.closePath();x.fill();x.stroke();var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
  function hearts(x,y,z,n){var sc0=curScene||scene;for(var i=0;i<(n||3);i++)(function(i){var s=new T.Sprite(new T.SpriteMaterial({map:heartTex,transparent:true,depthWrite:false}));s.scale.setScalar(.38);s.position.set(x+(Math.random()-.5)*.5,y,z+(Math.random()-.5)*.5);sc0.add(s);var d=i*.18;addFx({dur:1.3+d,up:function(f,dt){if(f.t<d)return;s.position.y+=dt*.9;s.material.opacity=1-(f.t-d)/1.3;},end:function(){sc0.remove(s);s.material.dispose();}});})(i);}

  /* ── 場景：花園空地、泉水池、溪流、小橋、小湖、草原、遠方的山 ── */
  function ribbon(pts,w,y,mat){
    var pos=[],uv=[],idx=[],acc=0;
    pts.forEach(function(p,i){
      if(i)acc+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);
      var a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],tx=b.x-a.x,tz=b.z-a.z,l=Math.hypot(tx,tz)||1,nx=-tz/l,nz=tx/l,ww=(typeof w==='function'?w(i/(pts.length-1)):w)/2;
      pos.push(p.x+nx*ww,y,p.z+nz*ww,p.x-nx*ww,y,p.z-nz*ww);
      uv.push(0,acc*.42,1,acc*.42);
      if(i)idx.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);
    });
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    var m=new T.Mesh(g,mat);m.receiveShadow=true;return m;
  }
  function along(t){var n=flow.length-1,f=Math.max(0,Math.min(n-1e-6,t*n)),i=Math.floor(f),k=f-i,a=flow[i],b=flow[i+1];return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};}
  /* ── 樹屋：在小島左前方，陽台朝向預設鏡頭；陽台上有兩人座長椅（學和綾可以一起坐），梯子在靠島中間那邊 ── */
  var holdAI=false,TH_A=2.35,TH_R=6.3,TH_ROT=Math.PI-2.35,treeHome=null,thLight=null,TSW={x:-2.25,z:-.4,py:3.43,L:2.93}; // TH_ROT：讓梯子那邊朝島中間、陽台朝前面
  function gableGeo(w,h,d){
    var hw=w/2,hd=d/2,pos=[
      // 兩側三角形山牆（x = -hw, +hw）
      -hw,0,-hd, -hw,0,hd, -hw,h,0,
       hw,0,hd,  hw,0,-hd,  hw,h,0,
      // 兩側屋頂坡面＋底面（封閉無縫）
      -hw,0,hd,  hw,0,hd,  hw,h,0,  -hw,0,hd,  hw,h,0, -hw,h,0,
       hw,0,-hd,-hw,0,-hd,-hw,h,0,   hw,0,-hd,-hw,h,0,  hw,h,0,
      -hw,0,-hd, hw,0,-hd, hw,0,hd, -hw,0,-hd, hw,0,hd,-hw,0,hd
    ];
    var uv=[
      0,0, 1,0, .5,1,
      0,0, 1,0, .5,1,
      0,0, 2,0, 2,1,  0,0, 2,1, 0,1,
      0,0, 2,0, 2,1,  0,0, 2,1, 0,1,
      0,0, 1,0, 1,1,  0,0, 1,1, 0,1
    ];
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return fixNormals(g);
  }
  function addTreehouse(){
    var c=polar(TH_R,TH_A),g=new T.Group(),Y=2.38,CZ=-.82,BZ=.42;g.position.set(c.x,0,c.z);g.rotation.y=TH_ROT;scene.add(g);
    var EM=envMats(),V=function(x,y,z){return new T.Vector3(x,y,z);};
    function box(w,h,d,col,x,y,z){var m=mesh(new T.BoxGeometry(w,h,d),col,x,y,z);g.add(m);return m;}
    function blossomAt(x,y,z,sc,col,rx,ry,rz){
      var b=mesh(blossom5G(),col,x,y,z);b.scale.setScalar(sc);b.rotation.set(rx||0,ry||0,rz||0);b.castShadow=false;g.add(b);
      var ct=mesh(ball(sc*.034,0),'#FFE07A',x,y+sc*.012,z);ct.castShadow=false;g.add(ct);return b;
    }
    var BARK1=EM.bark,BARK2=EM.bark;
    var winGlow=glowMat('#9ED2DE','#FFD77A'),lanGlow=glowMat('#F6E8C8','#FFD266');
    var bulbCols=['#FFE7A2','#F8C8D4','#CDE6BF','#A8D3E6'],bulbNite=['#FFE38A','#FFB8C8','#C8EA9E','#9FDDF5'];
    var bulbMats=bulbCols.map(function(col,i){return glowMat(col,bulbNite[i]);});

    // 1. 雕塑感老樹幹（微彎漸細＋樹節＋樹洞＋攀爬藤蔓＋六條抓地樹根＋苔石小菇）
    var tPts=[V(0,0,-.75),V(-.07,1.1,-.78),V(.04,2.35,-.84),V(-.05,3.75,-.98),V(.02,5.05,-1.04),V(-.04,6.15,-.95)];
    var tRad=[.74,.58,.50,.45,.39,.26];
    for(var ti=0;ti<tPts.length-1;ti++)rodT(g,tPts[ti],tPts[ti+1],tRad[ti],tRad[ti+1],ti%2?BARK2:BARK1,12);
    // 樹幹基部凸脊與小樹洞（在正左下方，避開梯子與鞦韆）
    for(var rb=0;rb<6;rb++){
      var ra=rb*Math.PI/3+.28,rm=rodT(g,V(Math.cos(ra)*.42,.05,-.75+Math.sin(ra)*.42),V(Math.cos(ra)*.32,1.55,-.77+Math.sin(ra)*.32),.19,.09,rb%2?BARK2:BARK1,6);
      if(rm)rm.castShadow=true;
    }
    var holRim=mesh(cyl(.19,.21,.12,10),BARK2,-.26,.92,-.26);holRim.rotation.x=Math.PI/2+.12;holRim.rotation.z=.32;g.add(holRim);
    var holIn=mesh(cyl(.13,.13,.14,10),'#422E24',-.27,.92,-.24);holIn.rotation.x=Math.PI/2+.12;holIn.rotation.z=.32;g.add(holIn);
    // 六條抓地老樹根（分段彎曲貼地，避開梯子落點 x≈2.5, z≈.85）
    [.22,1.18,2.08,3.02,4.05,5.18].forEach(function(a,i){
      var rOut=1.22+rnd(i*7+3)*.42,cx=Math.cos(a),sz=Math.sin(a);
      var p0=V(cx*.42,.82,-.75+sz*.42),p1=V(cx*rOut*.6,.3,-.75+sz*rOut*.6),p2=V(cx*rOut,.02,-.75+sz*rOut);
      rodT(g,p0,p1,.23,.14,i%2?BARK2:BARK1,7);rodT(g,p1,p2,.14,.055,BARK1,6);
    });
    // 樹根旁的青苔石、草叢、小紅菇
    [[-1.02,.08,-.25,.22,'#C8C1B8'],[-.62,.06,.16,.16,'#B7B0A7'],[.95,.07,-1.35,.2,'#C8C1B8'],[.42,.05,-.02,.13,'#93B37E'],[-.92,.06,-1.25,.18,'#B7B0A7']].forEach(function(st){
      var m=mesh(new T.DodecahedronGeometry(st[3]),st[4],st[0],st[1],st[2]);m.scale.set(1.25,.58,1.05);g.add(m);
    });
    [[-.88,.02,.05,1],[-.76,.02,.12,.72],[.64,.02,-.12,.8]].forEach(function(ms){
      var sc=ms[3];g.add(mesh(cyl(.022*sc,.03*sc,.13*sc,6),'#F6ECDA',ms[0],.065*sc,ms[2]));
      var cap=mesh(ball(.075*sc,1),'#E06D5E',ms[0],.14*sc,ms[2]);cap.scale.set(1.1,.68,1.1);g.add(cap);
      g.add(mesh(ball(.016*sc,0),'#FFFCF6',ms[0]+.03*sc,.17*sc,ms[2]+.02*sc));
      g.add(mesh(ball(.014*sc,0),'#FFFCF6',ms[0]-.035*sc,.155*sc,ms[2]-.015*sc));
    });
    // 繞著樹幹攀爬的小常春藤
    for(var iv=0;iv<8;iv++){
      var it=iv/7,ia=1.05+it*2.4,iy=.35+it*1.75,ir=.62-it*.11;
      var il=mesh(leafG('heart'),iv%2?'#77AA74':'#86B67C',Math.cos(ia)*ir,iy,-.75+Math.sin(ia)*ir);
      il.scale.setScalar(.22);il.rotation.set(.5,ia+Math.PI/2,.25);il.castShadow=false;g.add(il);
    }
    // 撐住平台的粗彎斜枝＋向上伸進樹冠的分枝
    [[-1,1.08],[1,1.08]].forEach(function(q){
      var s2=q[0];
      rodT(g,V(s2*.25,1.05,-.75),V(s2*.92,1.65,-.38),.16,.11,BARK1,7);
      rodT(g,V(s2*.92,1.65,-.38),V(s2*1.48,Y-.18,.08),.11,.085,BARK1,6);
      rodT(g,V(s2*.28,1.25,-.85),V(s2*1.32,Y-.18,-.92),.13,.085,BARK2,6);
    });
    rodT(g,V(0,1.2,-.52),V(0,Y-.18,.58),.14,.095,BARK2,7);
    // 上方伸入大樹冠的主枝幹
    [[V(-.12,4.7,-1.02),V(-1.35,5.65,-.55),.16,.09],[V(.12,4.8,-1.02),V(1.42,5.75,-.75),.16,.09],[V(0,5.05,-1.0),V(.15,5.75,.05),.13,.07],[V(-.05,5.25,-1.04),V(-.65,6.25,-1.45),.13,.075]].forEach(function(br){
      rodT(g,br[0],br[1],br[2],br[3],BARK2,7);
    });

    // 2. 精細手繪木紋平台＋圍邊大樑＋木板縫
    box(3.96,.18,2.96,EM.woodDark,0,Y-.11,0);
    box(3.84,.08,2.84,EM.woodMid,0,Y-.04,0);
    for(var k=0;k<11;k++)box(3.88,.03,.24,k%2===0?EM.woodLight:EM.woodMid,0,Y+.008,-1.32+k*.264);

    // 3. 繪本風半木結構小木屋（手繪奶油抹灰牆、深橡木柱框、手繪魚鱗紅瓦雙坡屋頂、圓窗閣樓老虎窗、石砌煙囪）
    var WH=1.56,yWall=Y+WH,yRidge=Y+2.14;
    box(2.4,WH,1.15,EM.plaster,0,Y+WH/2,CZ);
    // 下緣護牆板＋水平木壁板條
    box(2.44,.22,1.19,EM.woodMid,0,Y+.11,CZ);
    for(var l=0;l<5;l++)box(2.43,.022,1.17,EM.woodLight,0,Y+.32+l*.25,CZ);
    // 四角橡木主柱＋上下橫樑（半木骨架）
    [-1.2,1.2].forEach(function(cx){[-.575,.575].forEach(function(dz){box(.11,WH+.04,.11,EM.woodDark,cx,Y+WH/2,CZ+dz);});});
    box(2.5,.09,1.23,EM.woodDark,0,yWall-.02,CZ);
    box(.08,WH,.08,EM.woodDark,.08,Y+WH/2,CZ+.575);
    // 兩側山牆三角（無縫銜接雙坡屋頂）
    var gb=mesh(gableGeo(2.4,yRidge-yWall,1.15),EM.plaster,0,yWall,CZ);g.add(gb);
    // 兩側山牆半木裝飾樑
    [-1.21,1.21].forEach(function(gx){
      box(.05,.06,1.16,EM.woodDark,gx,yWall+.02,CZ);
      box(.05,yRidge-yWall-.06,.07,EM.woodDark,gx,yWall+(yRidge-yWall)/2,CZ);
    });
    // 雙坡懸挑屋頂＋手繪魚鱗紅瓦坡面＋脊樑與端飾
    var eDz=.82,slope=(yRidge-yWall)/.575,yEave=yRidge-slope*eDz,sLen=Math.hypot(eDz,yRidge-yEave),sAng=Math.atan2(yRidge-yEave,eDz);
    var rw=2.84;
    [-1,1].forEach(function(sd){
      var slab=box(rw,.085,sLen,EM.woodDark,0,(yRidge+yEave)/2-.01,CZ+sd*eDz/2);slab.rotation.x=sd*sAng;
      var topS=box(rw+.06,.075,sLen+.04,EM.shingle,0,(yRidge+yEave)/2+.05,CZ+sd*eDz/2);topS.rotation.x=sd*sAng;
      [-rw/2+.02,rw/2-.02].forEach(function(vx){
        var vb=box(.065,.11,sLen+.05,EM.woodDark,vx,(yRidge+yEave)/2+.02,CZ+sd*eDz/2);vb.rotation.x=sd*sAng;
      });
    });
    box(rw+.12,.11,.13,EM.woodDark,0,yRidge+.07,CZ);
    [-rw/2-.05,rw/2+.05].forEach(function(fx){g.add(mesh(ball(.085,1),'#EBC77F',fx,yRidge+.08,CZ));});

    // 可愛的正面閣樓小老虎窗（圓形發光小窗＋小紅瓦屋頂）
    var dmZ=CZ+.42,dmY=Y+1.66;
    box(.62,.36,.46,EM.plaster,0,dmY+.08,dmZ);
    var dGb=mesh(gableGeo(.62,.24,.46),EM.plaster,0,dmY+.26,dmZ);g.add(dGb);
    [-1,1].forEach(function(sd){
      var dr=box(.42,.05,.62,EM.shingle,sd*.18,dmY+.38,dmZ+.04);dr.rotation.z=-sd*.72;
    });
    var pFrame=mesh(new T.TorusGeometry(.115,.024,6,14),'#FFF3D6',0,dmY+.11,dmZ+.235);g.add(pFrame);
    var pGlass=new T.Mesh(cyl(.105,.105,.02,12),winGlow);pGlass.rotation.x=Math.PI/2;pGlass.position.set(0,dmY+.11,dmZ+.23);g.add(pGlass);
    box(.21,.018,.03,'#FFF3D6',0,dmY+.11,dmZ+.245);box(.018,.21,.03,'#FFF3D6',0,dmY+.11,dmZ+.245);

    // 手繪石砌煙囪＋帽蓋＋裊裊輕煙
    var chX=1.02,chZ=CZ+.14;
    box(.3,.88,.3,EM.stone,chX,Y+1.94,chZ);
    box(.38,.08,.38,EM.stone,chX,Y+2.4,chZ);
    box(.22,.06,.22,'#5E544C',chX,Y+2.46,chZ);
    [-.1,.1].forEach(function(dx){box(.025,.14,.025,'#544840',chX+dx,Y+2.54,chZ);});
    box(.36,.04,.34,'#6A5A4E',chX,Y+2.61,chZ);
    for(var sm=0;sm<4;sm++){
      var spMat=new T.SpriteMaterial({map:EM.smokeTex,color:'#FFFDF8',transparent:true,opacity:.48,depthWrite:false});
      var sp=new T.Sprite(spMat);sp.scale.setScalar(.28);sp.position.set(chX,Y+2.72+sm*.22,chZ);sp.userData={dyn:true,bx:chX,by:Y+2.7,bz:chZ,ph:sm/4};g.add(sp);thSmoke.push(sp);
    }

    // 拱頂木門（帶小圓窺窗、鍛鐵合頁、黃銅門把、小木門檻）
    var dx=.62,dz=CZ+.585;
    box(.62,.92,.06,'#7E5842',dx,Y+.46,dz);
    var dArch=mesh(cyl(.31,.31,.06,12),'#7E5842',dx,Y+.92,dz);dArch.rotation.x=Math.PI/2;g.add(dArch);
    box(.50,.84,.06,'#AE7B58',dx,Y+.45,dz+.02);
    var dArchIn=mesh(cyl(.25,.25,.06,12),'#AE7B58',dx,Y+.87,dz+.02);dArchIn.rotation.x=Math.PI/2;g.add(dArchIn);
    [-.14,0,.14].forEach(function(px){box(.015,.88,.07,'#8E6245',dx+px,Y+.48,dz+.022);});
    var dWin=new T.Mesh(cyl(.085,.085,.03,10),winGlow);dWin.rotation.x=Math.PI/2;dWin.position.set(dx,Y+.76,dz+.045);g.add(dWin);
    g.add(mesh(new T.TorusGeometry(.09,.016,5,12),'#7E5842',dx,Y+.76,dz+.055));
    [.32,.66].forEach(function(hy){box(.16,.035,.03,'#52463E',dx-.17,Y+hy,dz+.052);});
    g.add(mesh(ball(.042,2),'#F0CA78',dx+.17,Y+.48,dz+.065));
    box(.66,.06,.16,'#9C7052',dx,Y+.03,dz+.08);

    // 正面繪本花窗（夜晚發光＋內部暖柔奶油小窗簾＋左右百葉木窗扇＋立體五瓣花花台＋垂葉）
    var wx=-.5,wy=Y+.89,wz=CZ+.585;
    box(.68,.58,.06,'#FFF3D6',wx,wy,wz);
    var wPane=new T.Mesh(new T.BoxGeometry(.54,.46,.05),winGlow);wPane.position.set(wx,wy,wz+.02);g.add(wPane);
    // 窗內兩側柔和拉開的奶油布窗簾
    [-1,1].forEach(function(csd){
      var cr=box(.11,.42,.025,'#FFF5E4',wx+csd*.21,wy+.01,wz+.026);cr.rotation.z=csd*.09;
      box(.06,.04,.032,'#E8B8A8',wx+csd*.22,wy-.04,wz+.03);
    });
    box(.035,.48,.07,'#FFF3D6',wx,wy,wz+.03);box(.56,.035,.07,'#FFF3D6',wx,wy,wz+.03);
    box(.76,.065,.1,'#EBD7B4',wx,wy+.32,wz+.02);
    // 左右灰綠百葉窗扇（微敞開）
    [-1,1].forEach(function(sd){
      var sh=box(.21,.52,.04,'#84AF9A',wx+sd*.44,wy,wz+.04);sh.rotation.y=-sd*.26;
      for(var sl=0;sl<4;sl++){var lb=box(.17,.025,.048,'#6E9884',wx+sd*.44,wy-.15+sl*.1,wz+.046);lb.rotation.y=-sd*.26;}
    });
    // 立體窗台花箱＋五瓣立體小花＋垂落綠葉
    box(.78,.15,.2,'#B9845E',wx,Y+.53,wz+.11);box(.82,.04,.22,'#966847',wx,Y+.61,wz+.11);
    box(.72,.05,.15,'#7A5641',wx,Y+.6,wz+.11);
    [-.74,-.6,-.48,-.36,-.25].forEach(function(fx,i){
      var flCol=['#F2A497','#F6D27A','#F8C8D4','#B9A6DE','#FFFCF6'][i];
      blossomAt(fx,Y+.67+(i%2)*.03,wz+.13+(i%2)*.03,.64,flCol,.35,i*1.1,0);
      var lf=mesh(leafG('arch'),i%2?'#73A864':'#89BC76',fx,Y+.62,wz+.19);lf.scale.setScalar(.18);lf.rotation.set(.95,(i-2)*.22,0);lf.castShadow=false;g.add(lf);
    });
    // 左側屋簷下吊掛小花籃（與右側提燈呼應）
    var bx0=-1.18,by0=Y+1.16,bz0=CZ+.72;
    g.add(mesh(cyl(.008,.008,.2,4),'#594C43',bx0,by0+.16,bz0));
    g.add(mesh(cyl(.12,.08,.11,8),'#C6795A',bx0,by0,bz0));
    blossomAt(bx0-.05,by0+.08,bz0+.04,.55,'#F8C8D4',.4,0,0);
    blossomAt(bx0+.05,by0+.09,bz0+.03,.5,'#F6D27A',.35,1.4,0);
    blossomAt(bx0,by0+.07,bz0-.04,.48,'#FFFFFF',.3,2.5,0);

    // 左右側牆小圓拱發光窗（轉鏡頭從側面看也很精緻）
    [-1,1].forEach(function(sd){
      var sx=sd*1.21;
      box(.06,.48,.46,'#FFF3D6',sx,Y+.88,CZ);
      var sp=new T.Mesh(new T.BoxGeometry(.05,.36,.34),winGlow);sp.position.set(sx+sd*.015,Y+.88,CZ);g.add(sp);
      box(.07,.38,.03,'#FFF3D6',sx+sd*.02,Y+.88,CZ);box(.07,.03,.36,'#FFF3D6',sx+sd*.02,Y+.88,CZ);
      box(.12,.06,.52,'#B9845E',sx+sd*.04,Y+.62,CZ);
      blossomAt(sx+sd*.07,Y+.68,CZ-.1,.45,'#F8C8D4',0,sd*Math.PI/2,.4);
      blossomAt(sx+sd*.07,Y+.68,CZ+.1,.45,'#F6D27A',0,sd*Math.PI/2,.4);
    });

    // 門上愛心歡迎木牌
    box(.4,.28,.045,'#B9845E',dx,Y+1.16,dz+.015);
    box(.34,.22,.05,'#FFFCF6',dx,Y+1.16,dz+.022);
    g.add(mesh(ball(.052,2),'#F29288',dx-.032,Y+1.18,dz+.05));
    g.add(mesh(ball(.052,2),'#F29288',dx+.032,Y+1.18,dz+.05));
    var tip=mesh(cone(.072,.085,6),'#F29288',dx,Y+1.12,dz+.05);tip.rotation.z=Math.PI;g.add(tip);

    // 門旁鍛鐵吊掛溫暖提燈（夜晚點亮＋柔和光暈）
    var lx=1.12,ly=Y+1.22,lz=CZ+.72;
    box(.045,.18,.045,'#4D423A',lx,ly+.22,CZ+.6);
    box(.035,.035,.22,'#4D423A',lx,ly+.26,CZ+.68);
    g.add(mesh(cyl(.008,.008,.12,4),'#4D423A',lx,ly+.18,lz));
    g.add(mesh(cone(.11,.08,6),'#4D423A',lx,ly+.11,lz));
    var lanCore=new T.Mesh(cyl(.075,.06,.15,6),lanGlow);lanCore.position.set(lx,ly,lz);g.add(lanCore);
    g.add(mesh(cyl(.065,.085,.035,6),'#4D423A',lx,ly-.09,lz));

    // 4. 陽台兩人座長椅（保留 seats 座標：學綠、綾粉＋弧形扶手＋靠背條＋小抱枕）
    box(1.82,.08,.44,'#B9845E',0,Y+.3,BZ);
    [-.86,.86].forEach(function(ax){
      box(.08,.3,.08,'#8E6247',ax,Y+.15,BZ+.16);box(.08,.78,.08,'#8E6247',ax,Y+.39,BZ-.19);
      box(.09,.06,.44,'#9C6F51',ax,Y+.5,BZ);
      g.add(mesh(cyl(.035,.035,.2,6),'#8E6247',ax,Y+.4,BZ+.17));
    });
    for(var sb=0;sb<3;sb++)box(1.76,.09,.055,'#C99A6F',0,Y+.46+sb*.135,BZ-.21);
    box(1.88,.07,.1,'#956C50',0,Y+.81,BZ-.21);
    // 兩個圓潤坐墊＋小靠墊（左：學的薄荷綠，右：綾的櫻花粉）
    [[-.42,'#CDE6BF','#A8CF97'],[.42,'#F8C8D4','#EBA6B8']].forEach(function(cs){
      var c0=mesh(new T.BoxGeometry(.64,.075,.38),cs[1],cs[0],Y+.375,BZ+.01);g.add(c0);
      var p0=mesh(ball(.13,1),cs[2],cs[0]+(cs[0]<0?-.24:.24),Y+.48,BZ-.09);p0.scale.set(1.05,.9,.55);p0.rotation.z=cs[0]<0?.18:-.18;g.add(p0);
    });

    // 陽台長椅下方的溫馨小編織地毯（讓陽台像真正的秘密客廳！）
    var bRug=mesh(new T.BoxGeometry(2.05,.022,.96),EM.gingham,0,Y+.022,BZ+.14);bRug.castShadow=false;g.add(bRug);
    box(2.12,.016,1.02,'#FAF0DC',0,Y+.016,BZ+.14);

    // 陽台左前角小茶几＋雙人拿鐵點心組＋小銅桌燈＋陶盆花（遠離人物走動與長椅動線）
    var tx=-1.52,tz=.92;
    g.add(mesh(cyl(.26,.25,.045,14),EM.woodLight,tx,Y+.38,tz));
    g.add(mesh(cyl(.045,.068,.36,8),EM.woodDark,tx,Y+.19,tz));
    g.add(mesh(cyl(.14,.16,.035,10),EM.woodDark,tx,Y+.02,tz));
    // 雙人馬克杯（薄荷藍＋櫻花粉）＋迷你莓果小塔＋微光小桌燈
    [[-.07,-.05,'#A4D4E6'],[.09,-.03,'#F7C2CC']].forEach(function(mc){
      g.add(mesh(cyl(.048,.04,.078,10),mc[2],tx+mc[0],Y+.442,tz+mc[1]));
      g.add(mesh(cyl(.04,.04,.01,10),'#B57A50',tx+mc[0],Y+.48,tz+mc[1]));
    });
    g.add(mesh(cyl(.072,.065,.012,10),'#FFFDF8',tx+.01,Y+.408,tz+.08));
    g.add(mesh(cyl(.048,.045,.038,10),'#F2C57C',tx+.01,Y+.432,tz+.08));
    g.add(mesh(ball(.02,0),'#E6585C',tx+.01,Y+.458,tz+.08));
    var tLamp=new T.Mesh(cyl(.032,.036,.075,8),lanGlow);tLamp.position.set(tx-.12,Y+.44,tz+.07);g.add(tLamp);
    g.add(mesh(cone(.052,.035,8),EM.brass,tx-.12,Y+.49,tz+.07));
    // 小陶盆開滿三朵小花
    var px0=-1.52,pz0=.36;
    g.add(mesh(cyl(.12,.09,.17,10),'#C9785A',px0,Y+.09,pz0));
    g.add(mesh(cyl(.135,.125,.04,10),'#B5684C',px0,Y+.175,pz0));
    blossomAt(px0,Y+.26,pz0,.55,'#F8C8D4',.15,0,0);
    blossomAt(px0-.06,Y+.24,pz0+.05,.45,'#F6D27A',.35,1.2,0);
    blossomAt(px0+.06,Y+.23,pz0-.04,.45,'#FFFFFF',.35,2.4,0);

    // 5. 精緻木欄杆（轉角柱＋橡實頂飾＋細木柵欄，右邊保留梯子出口）
    function post(x,z,fin){
      box(.085,.64,.085,'#8E6247',x,Y+.32,z);
      if(fin){box(.115,.04,.115,'#A97853',x,Y+.65,z);g.add(mesh(ball(.052,1),'#D9B282',x,Y+.71,z));}
    }
    for(var px=-1.86;px<=1.87;px+=.62)post(px,1.39,Math.abs(px)>1.5||Math.abs(px)<.1);
    for(var bx=-1.68;bx<=1.7;bx+=.21){if(Math.abs(((bx+1.86)/.62)-Math.round((bx+1.86)/.62))<.16)continue;box(.035,.5,.035,'#C4966C',bx,Y+.31,1.39);}
    box(3.86,.065,.1,'#B9845E',0,Y+.62,1.39);box(3.82,.045,.065,'#9C6F51',0,Y+.1,1.39);
    for(var pz=-1.32;pz<=1.4;pz+=.54)post(-1.89,pz,pz<-1.1||pz>1.1);
    for(var bz=-1.15;bz<=1.2;bz+=.22)box(.035,.5,.035,'#C4966C',-1.89,Y+.31,bz);
    box(.1,.065,2.86,'#B9845E',-1.89,Y+.62,.04);box(.065,.045,2.78,'#9C6F51',-1.89,Y+.1,.04);
    for(var pz2=-1.32;pz2<=.12;pz2+=.48)post(1.89,pz2,pz2<-1.1||pz2>0);
    for(var bz2=-1.15;bz2<=0;bz2+=.22)box(.035,.5,.035,'#C4966C',1.89,Y+.31,bz2);
    box(.1,.065,1.54,'#B9845E',1.89,Y+.62,-.58);box(.065,.045,1.46,'#9C6F51',1.89,Y+.1,-.58);
    // 左前欄杆柱上的迷你小鳥屋
    box(.2,.22,.18,'#F5DFBD',-1.89,Y+.84,.28);
    var bhR=mesh(gableGeo(.26,.14,.24),'#B86F52',-1.89,Y+.95,.28);bhR.rotation.y=Math.PI/2;g.add(bhR);
    var bhH=mesh(cyl(.042,.042,.02,8),'#4A362C',-1.79,Y+.85,.28);bhH.rotation.z=Math.PI/2;g.add(bhH);

    // 6. 串燈＋慶典彩色小三角旗串（沿著前欄杆垂掛＋從屋簷牽到鞦韆樹枝的浪漫小串燈）
    var wirePts=[],extraHalos=[];
    var flagCols=['#F4A296','#F8D67E','#B5DBA6','#9FD2E8','#F8C2D2'];
    for(var li=0;li<=10;li++){
      var f=li/10,lx00=-1.84+f*3.68,sag=Math.sin(f*Math.PI)*.14;
      wirePts.push(V(lx00,Y+.92-sag,1.39));
      var bulb=new T.Mesh(ball(.052,1),bulbMats[li%4]);bulb.position.set(lx00,Y+.87-sag,1.39);g.add(bulb);
      g.add(mesh(cyl(.016,.02,.03,5),'#594C43',lx00,Y+.92-sag,1.39));
      if(li<10){
        var fx00=-1.84+(li+.5)/10*3.68,fsag=Math.sin((li+.5)/10*Math.PI)*.14;
        var flg=mesh(new T.ConeGeometry(.072,.13,3),flagCols[li%5],fx00,Y+.84-fsag,1.39);
        flg.rotation.z=Math.PI;flg.scale.set(1,1,.25);flg.castShadow=false;g.add(flg);
      }
    }
    for(var wi=0;wi<wirePts.length-1;wi++)rodT(g,wirePts[wi],wirePts[wi+1],.008,.008,'#594C43',4);
    [-1.86,1.86].forEach(function(px){rodT(g,V(px,Y+.62,1.39),V(px,Y+.95,1.39),.022,.018,EM.woodDark,5);});
    // 屋簷到鞦韆樹枝的暖黃小串燈＋彩色小旗
    var swWire=[];
    for(var si=0;si<=6;si++){
      var sf=si/6,sx0=-1.35-sf*1.28,sy0=Y+1.36+sf*.18-Math.sin(sf*Math.PI)*.22,sz0=CZ+.68-sf*1.06;
      swWire.push(V(sx0,sy0,sz0));
      if(si>0&&si<6){
        var sb=new T.Mesh(ball(.044,1),bulbMats[si%4]);sb.position.set(sx0,sy0-.045,sz0);g.add(sb);
        extraHalos.push(V(sx0,sy0-.045,sz0));
      }
    }
    for(var swi=0;swi<swWire.length-1;swi++)rodT(g,swWire[swi],swWire[swi+1],.007,.007,'#594C43',4);
    // 樹冠下懸掛兩只發光小玻璃螢火蟲瓶（傍晚與夜晚散發溫柔暖暈！）
    [[-1.62,4.45,.18],[1.58,4.55,.05]].forEach(function(jp){
      g.add(mesh(cyl(.006,.006,.65,4),'#6E5848',jp[0],jp[1]+.36,jp[2]));
      g.add(mesh(cyl(.045,.045,.03,8),EM.woodDark,jp[0],jp[1]+.07,jp[2]));
      var jar=new T.Mesh(cyl(.068,.062,.14,10),lanGlow);jar.position.set(jp[0],jp[1]-.01,jp[2]);g.add(jar);
      extraHalos.push(V(jp[0],jp[1]-.01,jp[2]));
    });
    // 梯腳入口前鋪上 3 塊圓潤石階踏石（導引動線超自然！）
    [[2.75,.85,.24],[3.15,1.02,.21],[3.52,.92,.18]].forEach(function(ts,ti){
      var stm=mesh(new T.SphereGeometry(ts[2],10,6),ti%2?'#D6CEC4':'#C8C0B4',ts[0],.01,ts[1]);
      stm.scale.set(1.2,.18,.9);stm.castShadow=false;g.add(stm);
    });

    // 7. 精緻木梯（右邊靠島中間，精準保留 lx0/lx1/LZ 與人物爬梯座標）
    var lx0=2.5,lx1=1.92,LZ=.85,len=Math.hypot(lx1-lx0,Y),tilt=Math.atan2(lx1-lx0,Y);
    [-.23,.23].forEach(function(dz){
      var rail=mesh(cyl(.036,.042,len+.32,7),'#8E6247',(lx0+lx1)/2-.03,Y/2+.12,LZ+dz);rail.rotation.z=-tilt;g.add(rail);
      g.add(mesh(ball(.042,1),'#C99A6F',lx1-.07,Y+.28,LZ+dz));
    });
    for(var j=0;j<8;j++){var f=(j+.6)/8.6;box(.095,.055,.52,'#DAB58A',lx0+(lx1-lx0)*f,Y*f,LZ);}

    // 8. 左邊樹枝＋花藤鞦韆（精準保留 TSW 座標、sw.userData.dyn=true 與 swHit）
    rodT(g,V(-.1,3.3,-.9),V(-1.35,3.55,-.55),.16,.11,BARK1,7);
    rodT(g,V(-1.35,3.55,-.55),V(-2.68,3.44,-.4),.11,.065,BARK1,7);
    // 鞦韆樹枝末端一小叢綠葉
    [[-2.58,3.56,-.32,.34,'#86B67C'],[-2.74,3.46,-.44,.28,'#9AC58C']].forEach(function(lf){var m=mesh(ball(lf[3],1),lf[4],lf[0],lf[1],lf[2]);m.scale.set(1.2,.8,1.1);g.add(m);});
    var sw=new T.Group();sw.position.set(TSW.x,TSW.py,TSW.z);sw.userData.dyn=true;g.add(sw);
    [-.21,.21].forEach(function(dx){
      sw.add(mesh(cyl(.016,.016,TSW.L,5),'#C9A884',dx,-TSW.L/2,0));
      // 繩子上的小藤葉點綴
      for(var vl=0;vl<4;vl++){
        var vy=-.55-vl*.62,va=vl*2.1+(dx>0?1:0),lv=mesh(leafG('heart'),vl%2?'#86B67C':'#9AC58C',dx+Math.cos(va)*.025,vy,Math.sin(va)*.025);
        lv.scale.setScalar(.13);lv.rotation.set(.7,va,.2);lv.castShadow=false;sw.add(lv);
      }
    });
    sw.add(mesh(new T.BoxGeometry(.58,.065,.32),'#B9845E',0,-TSW.L,0));
    sw.add(mesh(new T.BoxGeometry(.52,.022,.26),'#D4AA7E',0,-TSW.L+.035,0));
    var swF1=mesh(blossom5G(),'#F8C8D4',.2,-TSW.L+.055,.08);swF1.scale.setScalar(.55);swF1.castShadow=false;sw.add(swF1);
    var swF2=mesh(blossom5G(),'#FFFFFF',.13,-TSW.L+.05,.1);swF2.scale.setScalar(.42);swF2.castShadow=false;sw.add(swF2);
    bake(sw);
    var swHit=new T.Mesh(cyl(.6,.6,3.2,12),hitMat);swHit.position.set(TSW.x,1.6,TSW.z);swHit.rotation.y=.13;swHit.visible=false;swHit.userData={act:'tswing',hr:.85};g.add(swHit);
    ACTS.tswing={occ:[null,null],x:[TSW.x,TSW.x],phi:0,vel:0,amp:0,t:0,g:sw};ACTS.hits.all=[swHit];

    // 9. 豐盛多層次手繪水彩大樹冠（採用季節會自動變色的 EM.thLeaf1/2/3＋波浪葉團＋立體五瓣小花簇＋垂落藤蔓）
    var thCanGeo=bgCrownGeo();
    [
      [-1.55,5.45,-.45,1.15,EM.thLeaf1],[1.62,5.55,-.65,1.15,EM.thLeaf1],[-.2,5.6,-1.85,1.25,EM.thLeaf1],[1.15,5.5,-1.6,1.05,EM.thLeaf1],[-1.3,5.55,-1.45,1.05,EM.thLeaf1],
      [0,6.25,-.95,1.65,EM.thLeaf2],[-1.35,6.05,-.58,1.22,EM.thLeaf2],[1.38,6.15,-.75,1.24,EM.thLeaf2],[.18,5.88,.08,1.08,EM.thLeaf2],[-.95,5.9,.1,1.0,EM.thLeaf2],
      [-.32,7.05,-1.18,1.18,EM.thLeaf3],[.85,7.0,-1.08,1.05,EM.thLeaf3],[.15,7.4,-.92,.92,EM.thLeaf3],[-1.12,6.65,-.82,.96,EM.thLeaf3],[1.18,6.7,-.58,.92,EM.thLeaf3],[.52,6.45,.18,.88,EM.thLeaf3]
    ].forEach(function(q,qi){
      var m=new T.Mesh(thCanGeo,q[4]);m.position.set(q[0],q[1],q[2]);m.scale.set(q[3]*1.18,q[3]*.78,q[3]*1.08);m.rotation.y=qi*1.3;m.castShadow=true;m.receiveShadow=true;g.add(m);
    });
    // 樹冠外緣綻放的立體五瓣小花簇與垂落常春藤串
    [
      [-1.92,5.62,.58,'#F8C8D4',1.08],[-1.15,5.58,1.02,'#FFFFFF',1.02],[-.35,5.46,1.18,'#F8C8D4',1.08],
      [.55,5.52,1.14,'#F6D27A',1.0],[1.42,5.58,.78,'#F8C8D4',1.05],[2.05,5.72,.28,'#FFFFFF',.98],
      [-1.58,6.45,.52,'#F6D27A',.98],[-.48,6.48,1.06,'#FFFFFF',1.0],[.72,6.52,.98,'#F8C8D4',1.02],
      [1.62,6.45,.42,'#F6D27A',.96],[-.82,7.22,.02,'#F8C8D4',.95],[.38,7.35,.06,'#FFFFFF',.92]
    ].forEach(function(q,i){
      blossomAt(q[0],q[1],q[2],q[4],q[3],1.05,i*.7,0);
    });
    [[-1.92,5.2,-.15],[1.98,5.28,-.35],[-1.22,5.15,.58],[1.26,5.22,.48]].forEach(function(vn,vi){
      for(var vk=0;vk<4;vk++){
        var vl=mesh(leafG('heart'),vk%2?'#86B67C':'#9AC58C',vn[0]+Math.sin(vk*1.2)*.05,vn[1]-vk*.24,vn[2]+Math.cos(vk*1.2)*.05);
        vl.scale.setScalar(.22-vk*.025);vl.rotation.set(1.35,vi+vk*1.1,0);vl.castShadow=false;g.add(vl);
      }
    });

    // 人物用的位置（世界座標）＋夜晚溫暖光暈
    g.updateMatrixWorld(true);
    function w(x,y,z){return g.localToWorld(new T.Vector3(x,y,z));}
    [
      [w(wx,wy,wz+.12),1.35,'#FFE29C'],
      [w(0,dmY+.11,dmZ+.3),0.85,'#FFE5A4'],
      [w(lx,ly,lz),1.25,'#FFD97D'],
      [w(-1.45,Y+.84,1.44),.62,'#FFEAB0'],
      [w(-.72,Y+.79,1.44),.65,'#FFEAB0'],
      [w(0,Y+.76,1.44),.75,'#FFEAB0'],
      [w(.72,Y+.79,1.44),.65,'#FFEAB0'],
      [w(1.45,Y+.84,1.44),.62,'#FFEAB0']
    ].forEach(function(hl){halo(hl[0].x,hl[0].y,hl[0].z,hl[1],hl[2]);});
    extraHalos.forEach(function(ep){var wp=w(ep.x,ep.y,ep.z);halo(wp.x,wp.y,wp.z,.52,'#FFE5A4');});
    // 樹屋陽台夜晚專屬溫暖小點光源
    thLight=new T.PointLight('#FFCE80',0,7.5,1.6);thLight.position.copy(w(0,Y+1.25,.85));scene.add(thLight);
    bake(g);
    // 冬季限定：樹屋屋頂厚雪帽、屋簷垂掛晶瑩小冰柱、陽台欄杆積雪與梯口迷你紅圍巾雪人！
    var thWinter=new T.Group();thWinter.userData.dyn=true;thWinter.visible=false;g.add(thWinter);
    var snowM=new T.MeshStandardMaterial({color:'#F7FAFE',roughness:.88,metalness:0});
    var iceM=new T.MeshStandardMaterial({color:'#D8F2FF',emissive:'#9FD8F5',emissiveIntensity:.22,roughness:.12,metalness:.1,transparent:true,opacity:.82});
    // 屋脊＋前後雙坡柔軟積雪＋老虎窗與煙囪雪帽
    var rSnow=new T.Mesh(new T.BoxGeometry(rw+.08,.12,.22),snowM);rSnow.position.set(0,yRidge+.11,CZ);thWinter.add(rSnow);
    [-1,1].forEach(function(sd){
      var slSnow=new T.Mesh(new T.BoxGeometry(rw+.04,.065,sLen*.82),snowM);
      slSnow.position.set(0,(yRidge+yEave)/2+.1,CZ+sd*eDz*.42);slSnow.rotation.x=sd*sAng;slSnow.receiveShadow=true;thWinter.add(slSnow);
    });
    for(var scI=0;scI<6;scI++){
      var sp0=new T.Mesh(ball(.16+rnd(scI+81)*.06,1),snowM);sp0.scale.set(1.5,.52,1.1);sp0.position.set(-1.18+scI*.47,yEave+.06,CZ+eDz*.82);thWinter.add(sp0);
    }
    var dmSnow=new T.Mesh(ball(.24,1),snowM);dmSnow.scale.set(1.45,.45,1.25);dmSnow.position.set(0,dmY+.46,dmZ+.04);thWinter.add(dmSnow);
    var chSnow=new T.Mesh(ball(.18,1),snowM);chSnow.scale.set(1.2,.45,1.2);chSnow.position.set(chX,Y+2.65,chZ);thWinter.add(chSnow);
    // 前屋簷與左右兩側屋簷垂掛 14 根晶瑩小冰柱
    for(var ic=0;ic<10;ic++){
      var ih=.16+rnd(ic+31)*.18,ix=-1.26+ic*.28;
      var icM=new T.Mesh(cone(.026+rnd(ic+41)*.012,ih,6),iceM);
      icM.rotation.x=Math.PI;icM.position.set(ix,yEave-.02-ih/2,CZ+eDz-.02);thWinter.add(icM);
    }
    [-1.4,1.4].forEach(function(sx,si){
      for(var ic2=0;ic2<2;ic2++){
        var ih2=.15+rnd(si*7+ic2+55)*.14;
        var icM2=new T.Mesh(cone(.024,ih2,6),iceM);icM2.rotation.x=Math.PI;icM2.position.set(sx,yEave+.12-ih2/2,CZ+.18+ic2*.36);thWinter.add(icM2);
      }
    });
    // 陽台前欄杆與左欄杆積雪條
    var fRailSnow=new T.Mesh(new T.BoxGeometry(3.8,.055,.11),snowM);fRailSnow.position.set(0,Y+.675,1.39);thWinter.add(fRailSnow);
    var lRailSnow=new T.Mesh(new T.BoxGeometry(.11,.055,2.78),snowM);lRailSnow.position.set(-1.89,Y+.675,.04);thWinter.add(lRailSnow);
    // 梯子旁的小巧紅圍巾雪人（站在踏石旁超應景！）
    var smG=new T.Group();smG.position.set(3.42,0,.15);smG.rotation.y=-.5;thWinter.add(smG);
    var smB=new T.Mesh(ball(.24,1),snowM);smB.position.set(0,.22,0);smG.add(smB);
    var smH=new T.Mesh(ball(.165,1),snowM);smH.position.set(0,.52,0);smG.add(smH);
    var smScarf=mesh(new T.TorusGeometry(.145,.036,6,14),'#E65B5B',0,.4,0);smScarf.rotation.x=Math.PI/2;smG.add(smScarf);
    var smTail=mesh(new T.BoxGeometry(.06,.16,.03),'#E65B5B',.11,.32,.09);smTail.rotation.z=.22;smG.add(smTail);
    var smNose=mesh(cone(.024,.11,6),'#F28D38',0,.52,.18);smNose.rotation.x=Math.PI/2;smG.add(smNose);
    [-.055,.055].forEach(function(ex){smG.add(mesh(ball(.018,0),'#3A322E',ex,.56,.14));});
    var smHat=mesh(cyl(.11,.12,.14,10),'#5B6E8C',0,.72,0);smG.add(smHat);
    var smBrim=mesh(cyl(.16,.16,.025,10),'#5B6E8C',0,.66,0);smG.add(smBrim);

    treeHome={g:g,Y:Y,winter:thWinter,occ:[null,null],entry:w(2.75,0,LZ),top:w(1.62,Y,LZ),seats:[w(-.42,Y+.1,BZ+.04),w(.42,Y+.1,BZ+.04)],c:c,trunk:w(0,0,-.75)};
  }
  function THp(x,z){var c=treeHome.c,cs=Math.cos(TH_ROT),sn=Math.sin(TH_ROT),px=c.x+x*cs+z*sn,pz=c.z-x*sn+z*cs;return {a:Math.atan2(pz,px),r:Math.hypot(px,pz)};}
  function THw(x,y,z){return treeHome.g.localToWorld(new T.Vector3(x,y,z));}
  function bakeScene(){
    var st=new T.Group();scene.add(st);
    scene.children.slice().forEach(function(c){if(c===st||c.userData.dyn)return;if((c.isMesh&&!c.isInstancedMesh&&c.material!==hitMat&&!c.children.length)||(c.isGroup&&c.userData.still))st.attach(c);});
    bake(st);
  }
  function nearTree(x,z){return treeHome&&Math.hypot(x-treeHome.c.x,z-treeHome.c.z)<2.6;}
  // 散步的目的地：避開樹屋、移植進來的樹、溪水和泉水池
  function blocked(x,z){
    if(bikes.length&&nearBike(x,z,1.0))return true;
    if(nearTree(x,z)||inArea(x,z,.2)||inPlay(x,z,.05))return true;
    if(centerSign&&Math.hypot(x-centerSign.x,z-centerSign.z)<.8)return true;
    for(var id in trees){if(Math.hypot(trees[id].x-x,trees[id].z-z)<(isTreeSp(trees[id].sp)?1.05:.8))return true;}
    for(var di in decors){if(Math.hypot(decors[di].x-x,decors[di].z-z)<(DECOR_R[decors[di].k]||.5)+.4)return true;}
    for(var j=0;j<flow.length-1;j++)if(segDist(x,z,flow[j],flow[j+1])<.6)return true;
    return !!pondP&&Math.hypot(x-pondP.x,z-pondP.z)<.95;
  }
  /* ── 過溪：溪水把花園分成「這邊」和「溪的對面」；不能直接走過水，要從橋上過 ── */
  // 這個方向上，溪水（或泉水池）在多遠：比它遠就是對面
  function waterR(a){
    a=angDiff(a,0);if(a<MT-.12||a>WF+.03)return Infinity;
    if(a<MT+.16)return 5.5;
    if(a<=WF-.38)return 6.25+Math.sin(a*4)*.16;
    var pts=[[6.25+Math.sin((WF-.38)*4)*.16,WF-.38]].concat(FLOW_OUT);
    for(var i=0;i<pts.length-1;i++){var A=pts[i],B=pts[i+1];if(a<=B[1])return A[0]+(B[0]-A[0])*(a-A[1])/(B[1]-A[1]);}
    return Infinity;
  }
  function far(a,r){return r>waterR(a);}
  // 從 (a0,r0) 走到 (a1,r1)（走路是方向、距離一起慢慢變）中間有沒有跑到另一邊
  function crosses(a0,r0,a1,r1){var s0=far(a0,r0),da=angDiff(a1,a0);for(var i=1;i<=14;i++){var k=i/14;if(far(a0+da*k,r0+(r1-r0)*k)!==s0)return true;}return false;}
  // 橋的兩頭：先走到自己這邊的橋頭、過橋、再走到對面
  function bridgeVia(fromFar){var B=bridges[0],e=[1,-1].map(function(sg){var x=B.x+B.ux*.8*sg,z=B.z+B.uz*.8*sg;return {a:Math.atan2(z,x),r:Math.hypot(x,z)};});if(far(e[0].a,e[0].r)!==fromFar)e.reverse();return e;}
  // 路線不要踩進泉水池
  function hitsPond(a0,r0,a1,r1){var da=angDiff(a1,a0),tk=treeHome&&treeHome.trunk;for(var i=0;i<=16;i++){var k=i/16,a=a0+da*k,r=r0+(r1-r0)*k,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.hypot(x-pondP.x,z-pondP.z)<.9||inArea(x,z,0)||(tk&&Math.hypot(x-tk.x,z-tk.z)<.95))return true;}return false;}
  // 路線不要貼著溪走到水裡（溪邊的草地可以，水裡不行）
  function wetPath(a0,r0,a1,r1){var da=angDiff(a1,a0);for(var i=0;i<=14;i++){var k=i/14,a=a0+da*k,r=r0+(r1-r0)*k,x=Math.cos(a)*r,z=Math.sin(a)*r;for(var j=0;j<flow.length-1;j++)if(segDist(x,z,flow[j],flow[j+1])<.45)return true;}return false;}
  function legOk(a0,r0,a1,r1){return !crosses(a0,r0,a1,r1)&&!wetPath(a0,r0,a1,r1);}
  function pathOk(a0,r0,a1,r1){if(hitsPond(a0,r0,a1,r1))return false;var s0=far(a0,r0);if(s0===far(a1,r1))return legOk(a0,r0,a1,r1);var v=bridgeVia(s0);return legOk(a0,r0,v[0].a,v[0].r)&&legOk(v[1].a,v[1].r,a1,r1);}
  // 換新的目的地時排一次路線：要過溪就先走橋；每一段如果會斜斜地踩到溪對岸（走路是沿著弧線走），先往花園裡面繞，
  // 不然走到一半跑到對岸，又會被叫回去過橋，一直繞圈圈
  function needVia(p){if(p.via&&p.via.length)return;if(p.r>ISL+.4&&p.tr>ISL+.4)return;var key=p.ta.toFixed(3)+','+p.tr.toFixed(3),sd=far(p.ang,p.r)!==far(p.ta,p.tr);if(!sd&&p.vk===key)return;p.vk=key;
    var pts=[{a:p.ang,r:p.r}].concat(sd?bridgeVia(far(p.ang,p.r)):[],[{a:p.ta,r:p.tr}]),out=[];
    for(var i=0;i<pts.length-1;i++){var A=pts[i],B=pts[i+1];if(i>0)out.push(A);if(sd&&i===1)continue;
      if(!far(A.a,A.r)&&!legOk(A.a,A.r,B.a,B.r)){var ri=Math.min(4.6,A.r,B.r);if(ri<A.r-.05)out.push({a:A.a,r:ri});out.push({a:B.a,r:ri});}}
    p.via=out;}
  function legTarget(p){return p.via&&p.via.length?p.via[0]:{a:p.ta,r:p.tr};}
  // 走在橋上：跟著拱起來的橋面高一點（橋頭有個小斜坡）
  function bridgeY(x,z){for(var i=0;i<bridges.length;i++){var B=bridges[i],dx=x-B.x,dz=z-B.z,u=Math.abs(dx*B.ux+dz*B.uz)/B.s,w=Math.abs(-dx*B.uz+dz*B.ux);if(w>.5||u>.8)continue;var top=function(t){return .19+.09*Math.cos(Math.min(1,t/.51)*1.3);};return u<=.51?top(u):top(.51)*(.8-u)/.29;}return 0;}
  function addBridge(t,sc){
    var bp=along(t),bq=along(Math.min(1,t+.02)),dir=Math.atan2(bq.z-bp.z,bq.x-bp.x),g=new T.Group(),EM=envMats();
    var V=function(x,y,z){return new T.Vector3(x,y,z);};
    var archY=function(x){return .16+.09*Math.cos(Math.min(1,Math.abs(x)/.51)*1.3);};
    // 9 片微拱手繪木紋橋板（保留原本橋面高度曲線）
    for(var pk=-4;pk<=4;pk++){
      var px=pk*.132,py=archY(px),nxt=archY(px+.04),sl=Math.atan2(nxt-py,.04);
      var plank=mesh(new T.BoxGeometry(.125,.058,.92),pk%2?EM.woodLight:EM.woodMid,px,py,0);
      plank.rotation.z=sl*.65;g.add(plank);
    }
    // 兩側拱形橋身大樑＋彎曲扶手＋立柱＋橡實頂飾＋暖黃小串燈＋橋頭提燈
    var bGlow=glowMat('#F6E9CB','#FFD770');
    var fairyPts=[];
    [-.43,.43].forEach(function(z){
      for(var s=-3;s<3;s++){
        var x0=s*.185,x1=(s+1)*.185;
        rodT(g,V(x0,archY(x0)-.035,z),V(x1,archY(x1)-.035,z),.038,.038,EM.woodDark,6);
        rodT(g,V(x0,archY(x0)+.31,z),V(x1,archY(x1)+.31,z),.022,.022,EM.woodDark,6);
        rodT(g,V(x0,archY(x0)+.16,z),V(x1,archY(x1)+.16,z),.014,.014,EM.woodMid,5);
      }
      for(var q=-3;q<=3;q+=2){
        var qx=q*.185,qy=archY(qx),end=Math.abs(q)===3;
        g.add(mesh(cyl(end?.032:.024,end?.038:.026,end?.36:.31,6),EM.woodDark,qx,qy+(end?.17:.15),z));
        if(end){
          g.add(mesh(new T.BoxGeometry(.09,.028,.09),EM.woodMid,qx,qy+.35,z));
          g.add(mesh(ball(.034,1),EM.woodLight,qx,qy+.39,z));
        }
      }
      // 沿著拱橋扶手下緣垂掛的暖黃小串燈
      for(var bi=0;bi<5;bi++){
        var bx=(bi-2)*.22,by=archY(bx)+.25-Math.abs(Math.sin((bi+.5)*1.2))*.03;
        var fb=new T.Mesh(ball(.024,1),bGlow);fb.position.set(bx,by,z);g.add(fb);
        if(bi%2===0)fairyPts.push(V(bx,by,z));
      }
    });
    // 橋身兩側中央掛上精緻小木花箱（開滿粉黃小花，過橋超有繪本氛圍！）
    [-.49,.49].forEach(function(fz,fi){
      var fby=archY(0)+.18;
      g.add(mesh(new T.BoxGeometry(.34,.085,.09),EM.woodLight,0,fby,fz));
      g.add(mesh(new T.BoxGeometry(.3,.03,.065),'#7A5641',0,fby+.042,fz));
      [-.1,0,.1].forEach(function(fx,i){
        var fl0=mesh(blossom5G(),['#F8C8D4','#F6D27A','#FFFFFF'][(i+fi)%3],fx,fby+.085,fz+(fz>0?.01:-.01));
        fl0.scale.setScalar(.48);fl0.castShadow=false;g.add(fl0);
      });
    });
    // 對角兩端橋頭迷你提燈（夜晚亮起暖光）
    [[-.555,.43],[.555,-.43]].forEach(function(lp){
      var ly=archY(lp[0])+.44;
      g.add(mesh(cyl(.045,.038,.085,6),bGlow,lp[0],ly,lp[1]));
      g.add(mesh(cone(.065,.045,6),'#594C43',lp[0],ly+.06,lp[1]));
    });
    g.position.set(bp.x,0,bp.z);g.rotation.y=-dir-Math.PI/2;g.scale.set(sc,1,1);g.userData.still=true;scene.add(g);
    g.updateMatrixWorld(true);
    [[-.555,.43],[.555,-.43]].forEach(function(lp){
      var wp=g.localToWorld(V(lp[0],archY(lp[0])+.44,lp[1]));
      halo(wp.x,wp.y,wp.z,.78,'#FFE29C');
    });
    fairyPts.forEach(function(fp){var wp=g.localToWorld(fp.clone());halo(wp.x,wp.y,wp.z,.42,'#FFE6A6');});
    return {x:bp.x,z:bp.z,ux:-Math.sin(dir),uz:Math.cos(dir),s:sc};
  }
  /* ── 新土地：草地、一圈沙土小路、接回花園的小路、幾朵小花；路口有木牌（點了鏡頭飛過去）。還沒開放的只有木牌和小柵欄 ── */
  /* ── 木牌上的小插圖：木紋底、細框，每個區域畫不一樣的（中間：小花園、果樹坡：果樹和小苗、西邊花田：一排鬱金香、
     山腳草地：山坡和太陽、湖畔小園：小鴨子和荷葉）；名字可以改，插圖跟著區域 ── */
  function signArt(id){
    var W=344,H=160,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d'),INK='#5A3E2B';
    var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#D8AD80');g.addColorStop(1,'#C2905F');x.fillStyle=g;x.fillRect(0,0,W,H);
    x.strokeStyle='rgba(120,80,45,.22)';x.lineWidth=2;for(var i=0;i<6;i++){var yy=18+i*26+(i%2)*5;x.beginPath();x.moveTo(0,yy);x.bezierCurveTo(W*.3,yy-6,W*.6,yy+7,W,yy-2);x.stroke();}
    x.strokeStyle='rgba(90,62,43,.55)';x.lineWidth=5;rr(x,8,8,W-16,H-16,14);x.stroke();
    var ln=function(){x.lineWidth=3.2;x.strokeStyle=INK;x.lineJoin='round';x.lineCap='round';};
    var blob=function(cx,cy,r,col){x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fillStyle=col;x.fill();ln();x.stroke();};
    var stemL=function(sx,sy,h){ln();x.strokeStyle='#5E8F4E';x.lineWidth=4;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx,sy-h);x.stroke();
      x.fillStyle='#8DBA77';x.beginPath();x.ellipse(sx-8,sy-h*.45,9,4.5,-.6,0,Math.PI*2);x.fill();x.beginPath();x.ellipse(sx+8,sy-h*.6,9,4.5,.6,0,Math.PI*2);x.fill();};
    var tulip=function(tx,ty,col){stemL(tx,ty,38);var hy=ty-44;x.beginPath();x.moveTo(tx-11,hy-6);x.lineTo(tx-11,hy+4);x.quadraticCurveTo(tx,hy+16,tx+11,hy+4);x.lineTo(tx+11,hy-6);x.lineTo(tx+5,hy);x.lineTo(tx,hy-9);x.lineTo(tx-5,hy);x.closePath();x.fillStyle=col;x.fill();ln();x.stroke();};
    var daisy=function(dx,dy,col){stemL(dx,dy,34);var hy=dy-40;for(var k=0;k<8;k++){var a=k*Math.PI/4;x.beginPath();x.ellipse(dx+Math.cos(a)*9,hy+Math.sin(a)*9,6.5,4,a,0,Math.PI*2);x.fillStyle=col;x.fill();x.lineWidth=2;x.strokeStyle=INK;x.stroke();}blob(dx,hy,5.5,'#F6D27A');};
    var grass=function(){x.fillStyle='#8DBA77';x.beginPath();x.moveTo(14,H-14);for(var k=0;k<=12;k++){var gx=14+k*(W-28)/12;x.quadraticCurveTo(gx-6,H-30-(k%2)*5,gx,H-24);}x.lineTo(W-14,H-14);x.closePath();x.fill();};
    var heart=function(hx,hy,s0,col){x.save();x.translate(hx,hy);x.scale(s0,s0);x.beginPath();x.moveTo(0,8);x.bezierCurveTo(-14,-2,-8,-14,0,-6);x.bezierCurveTo(8,-14,14,-2,0,8);x.fillStyle=col;x.fill();x.lineWidth=2.4/s0;x.strokeStyle=INK;x.stroke();x.restore();};
    var tree=function(tx,ty,s0,col,dots){x.save();x.translate(tx,ty);x.scale(s0,s0);x.fillStyle='#9C7258';x.beginPath();x.moveTo(-6,0);x.lineTo(-4,-30);x.lineTo(4,-30);x.lineTo(6,0);x.closePath();x.fill();ln();x.lineWidth=3/s0;x.stroke();
      [[0,-48,20],[-15,-38,14],[15,-38,14]].forEach(function(q){x.beginPath();x.arc(q[0],q[1],q[2],0,Math.PI*2);x.fillStyle=col;x.fill();});x.lineWidth=3/s0;x.strokeStyle=INK;[[0,-48,20],[-15,-38,14],[15,-38,14]].forEach(function(q){x.beginPath();x.arc(q[0],q[1],q[2],0,Math.PI*2);x.stroke();});
      x.fillStyle=col;[[0,-48,18],[-15,-38,12],[15,-38,12]].forEach(function(q){x.beginPath();x.arc(q[0],q[1],q[2],0,Math.PI*2);x.fill();});
      (dots||[]).forEach(function(d){x.beginPath();x.arc(d[0],d[1],4.5,0,Math.PI*2);x.fillStyle=d[2];x.fill();x.lineWidth=1.8/s0;x.stroke();});x.restore();};
    var sun=function(sx,sy,r){x.strokeStyle='#E8A93A';x.lineWidth=3;for(var k=0;k<8;k++){var a=k*Math.PI/4;x.beginPath();x.moveTo(sx+Math.cos(a)*(r+4),sy+Math.sin(a)*(r+4));x.lineTo(sx+Math.cos(a)*(r+10),sy+Math.sin(a)*(r+10));x.stroke();}blob(sx,sy,r,'#F6D27A');};
    var cloud=function(cx,cy){x.fillStyle='#FFFCF6';[[0,0,10],[11,-5,12],[23,0,9]].forEach(function(q){x.beginPath();x.arc(cx+q[0],cy+q[1],q[2],0,Math.PI*2);x.fill();});};
    // 圖案放大一點（以底部中間為基準），框框不動
    x.save();x.beginPath();rr(x,10,10,W-20,H-20,12);x.clip();x.translate(W/2,H-12);x.scale(1.18,1.18);x.translate(-W/2,-(H-12));
    if(id==='center'){grass();tulip(70,H-22,'#F2A497');daisy(118,H-22,'#FFFFFF');tree(W/2+6,H-22,1.05,'#A6D391',[[-8,-50,'#F8C8D4'],[9,-42,'#F8C8D4'],[-16,-36,'#F8C8D4']]);daisy(W-118,H-22,'#F8C8D4');tulip(W-70,H-22,'#B9A6DE');heart(W/2+6,30,1.1,'#F2A497');}
    else if(id==='orchard'){grass();tree(90,H-22,1.15,'#9CCB85',[[-8,-50,'#E2675A'],[9,-44,'#E2675A'],[-15,-36,'#E2675A'],[14,-34,'#E2675A']]);
      ln();x.strokeStyle='#8C6A55';x.lineWidth=4;x.setLineDash([2,9]);x.beginPath();x.moveTo(140,62);x.quadraticCurveTo(W/2+10,30,W-130,62);x.stroke();x.setLineDash([]);x.fillStyle='#8C6A55';x.beginPath();x.moveTo(W-128,70);x.lineTo(W-140,56);x.lineTo(W-122,56);x.closePath();x.fill();
      x.fillStyle='#9C7258';x.beginPath();x.ellipse(W-96,H-26,30,9,0,0,Math.PI*2);x.fill();stemL(W-96,H-30,30);x.fillStyle='#8DBA77';x.beginPath();x.ellipse(W-104,H-62,10,5,-.5,0,Math.PI*2);x.fill();x.beginPath();x.ellipse(W-88,H-64,10,5,.5,0,Math.PI*2);x.fill();}
    else if(id==='west'){grass();
      // 遊樂區木牌插圖：彩色小旗串、童話溜滑梯、可愛氣球與毛孩小爪印
      ln();x.strokeStyle='#8C6A55';x.lineWidth=3;x.beginPath();x.moveTo(22,30);x.quadraticCurveTo(W/2,54,W-22,30);x.stroke();
      ['#F2A497','#F6D27A','#A8D3E6','#B9DAA5','#F8C8D4','#D8C3EC'].forEach(function(col,fi){
        var t=(fi+1)/7,fx=22+(W-44)*t,fy=30+Math.sin(t*Math.PI)*18;
        x.beginPath();x.moveTo(fx-10,fy);x.lineTo(fx+10,fy);x.lineTo(fx,fy+18);x.closePath();x.fillStyle=col;x.fill();x.lineWidth=2.2;x.strokeStyle=INK;x.stroke();
      });
      x.fillStyle='#C99A6F';x.fillRect(62,74,10,56);x.fillRect(102,74,10,56);x.fillRect(58,72,58,10);ln();x.strokeRect(62,74,10,56);x.strokeRect(102,74,10,56);x.strokeRect(58,72,58,10);
      x.beginPath();x.moveTo(54,74);x.lineTo(87,44);x.lineTo(120,74);x.closePath();x.fillStyle='#E89282';x.fill();x.stroke();
      x.beginPath();x.moveTo(110,80);x.quadraticCurveTo(136,118,176,126);x.lineTo(174,134);x.quadraticCurveTo(130,126,106,90);x.closePath();x.fillStyle='#F2A497';x.fill();x.stroke();
      x.strokeStyle='#8C6A55';x.lineWidth=2.6;x.beginPath();x.moveTo(W-92,84);x.quadraticCurveTo(W-86,108,W-94,130);x.stroke();
      blob(W-92,70,18,'#F6D27A');x.fillStyle='#FFFCF6';x.beginPath();x.arc(W-98,64,4,0,Math.PI*2);x.fill();
      blob(W-130,114,13,'#F8C8D4');[[-11,-14],[-3,-18],[6,-18],[13,-13]].forEach(function(q){blob(W-130+q[0],114+q[1],4.8,'#F8C8D4');});}
    else if(id==='hill'){sun(W-64,42,14);cloud(52,40);cloud(150,30);x.fillStyle='#A6D391';x.beginPath();x.moveTo(14,H-14);x.quadraticCurveTo(100,40,200,H-14);x.closePath();x.fill();ln();x.stroke();
      x.fillStyle='#86B67C';x.beginPath();x.moveTo(120,H-14);x.quadraticCurveTo(230,58,W-14,H-14);x.closePath();x.fill();ln();x.stroke();daisy(84,H-20,'#FFFFFF');tree(240,H-36,.7,'#6FA37E');}
    else if(id==='lake'){x.fillStyle='#8CC9E6';rr(x,14,H-62,W-28,48,14);x.fill();x.strokeStyle='#FFFFFF';x.lineWidth=3;[[60,H-38],[150,H-28],[250,H-40]].forEach(function(q){x.beginPath();x.arc(q[0],q[1],8,Math.PI*1.1,Math.PI*1.9);x.stroke();});
      x.fillStyle='#7FB36E';x.beginPath();x.ellipse(W-80,H-36,20,8,0,.3,Math.PI*2-.3);x.lineTo(W-80,H-36);x.fill();blob(W-72,H-42,4,'#F8C8D4');
      x.fillStyle='#FFFFFF';x.beginPath();x.ellipse(120,H-56,24,13,0,0,Math.PI*2);x.fill();ln();x.stroke();blob(140,H-76,10,'#FFFFFF');x.fillStyle='#F2A15B';x.beginPath();x.moveTo(149,H-78);x.lineTo(160,H-75);x.lineTo(149,H-72);x.closePath();x.fill();x.fillStyle=INK;x.beginPath();x.arc(143,H-79,1.8,0,Math.PI*2);x.fill();
      tulip(46,H-60,'#F8C8D4');sun(W-50,36,12);}
    x.restore();
    var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  /* ── 晚上的花園燈：木牌旁邊掛一盞小燈籠；白天不亮，傍晚微亮，晚上亮起來還有一圈光暈 ── */
  var halos=[],haloTex=null;
  function makeHalo(s0,col){if(!haloTex){var c=document.createElement('canvas');c.width=c.height=64;var g2=c.getContext('2d'),gr=g2.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,240,190,.9)');gr.addColorStop(.4,'rgba(255,220,140,.35)');gr.addColorStop(1,'rgba(255,210,120,0)');g2.fillStyle=gr;g2.fillRect(0,0,64,64);haloTex=new T.CanvasTexture(c);}
    var sp=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:new T.Color(col||'#FFE6A8'),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));sp.scale.setScalar(s0);sp.userData={s:s0,ph:Math.random()*6.28,dyn:true};sp.visible=false;return sp;}
  function halo(x,y,z,s0,col){var sp=makeHalo(s0,col);sp.position.set(x,y,z);scene.add(sp);halos.push(sp);return sp;}
  // 木牌：右邊伸一根小橫桿，掛一盞小燈籠
  function signLamp(sg){var arm=mesh(new T.BoxGeometry(.32,.035,.035),'#7A5A44',.56,1.16,.04);sg.add(arm);
    var lg=new T.Group();lg.position.set(.68,1.0,.04);lg.add(mesh(cyl(.006,.006,.12,4),'#594C43',0,.1,0));lg.add(mesh(cyl(.07,.055,.03,8),'#594C43',0,.045,0));
    var bulb=new T.Mesh(cyl(.055,.045,.12,8),glowMat('#F3E6C8','#FFD36B'));lg.add(bulb);lg.add(mesh(cyl(.045,.06,.025,8),'#594C43',0,-.07,0));lg.userData.dyn=true;sg.add(lg);
    sg.updateMatrixWorld(true);var w=bulb.getWorldPosition(new T.Vector3());halo(w.x,w.y,w.z,.9);}
  function tickHalos(dt){var k=night>.5?1:phase==='eve'?.62:0;halos.forEach(function(h){h.visible=k>0;if(k>0){h.material.opacity=k*(.82+.18*Math.sin(now*2.1+h.userData.ph));var sc=h.userData.s*(1+.08*Math.sin(now*1.7+h.userData.ph));h.scale.setScalar(sc);}});}
  // 板子兩面都貼上插圖（板子 .86×.4×.06、中心 (0,.92,.04)）
  function signFace(sg,id){var tx=signArt(id),m=new T.MeshToonMaterial({map:tx,gradientMap:GM,emissive:new T.Color('#FFFFFF'),emissiveMap:tx,emissiveIntensity:.28});[[.071,0],[.009,Math.PI]].forEach(function(q){var pl=new T.Mesh(new T.PlaneGeometry(.84,.38),m);pl.position.set(0,.92,q[0]);pl.rotation.y=q[1];pl.userData.dyn=true;sg.add(pl);});}
  // 中間花園的木牌：在花園前面的小路邊（一開始的鏡頭看得到），牌子朝外；名字在 garden.html 取
  var centerSign=null,CS_A=1.571,CS_R=5.6;
  function addCenterSign(){var c=polar(CS_R,CS_A),ca=Math.cos(CS_A),sa=Math.sin(CS_A),sg=new T.Group(),EM=envMats();sg.position.set(c.x,0,c.z);sg.rotation.y=Math.atan2(ca,sa);scene.add(sg);
    sg.add(mesh(cyl(.05,.06,1.05,6),EM.woodDark,0,.52,0));sg.add(mesh(new T.BoxGeometry(.86,.4,.06),EM.woodLight,0,.92,.04));sg.add(mesh(new T.BoxGeometry(.94,.065,.09),EM.woodMid,0,1.14,.04));
    var f1=mesh(blossom5G(),'#F8C8D4',-.32,1.2,.06);f1.scale.setScalar(.72);sg.add(f1);var f2=mesh(blossom5G(),'#F6D27A',.34,1.19,.06);f2.scale.setScalar(.66);sg.add(f2);
    var lb=label(320,120,1.7,.64);lb.position.set(c.x,1.25,c.z);lb.layers.set(1);scene.add(lb);
    var hb=hit(.75,{land:'center'});hb.position.set(c.x,.9,c.z);scene.add(hb);bake(sg);signFace(sg,'center');signLamp(sg);
    centerSign={g:sg,lb:lb,hb:hb,x:c.x,z:c.z};drawLabel(lb,{text:'🌳 中間的花園'});}
  function addLands(){
    var EM=envMats();
    LAND_IDS.forEach(function(id,j){
      var L=LAND_GEO[id],g=new T.Group(),ca=Math.cos(L.a),sa=Math.sin(L.a);g.position.set(L.c.x,0,L.c.z);scene.add(g);L.g=g;
      var yd=new T.Mesh(new T.CircleGeometry(L.R,48),EM.landYard);yd.rotation.x=-Math.PI/2;yd.position.y=-.006;yd.receiveShadow=true;g.add(yd);
      var rg=new T.Mesh(new T.RingGeometry(L.R+.05,L.R+.7,56),EM.path);rg.rotation.x=-Math.PI/2;rg.position.y=-.013;rg.receiveShadow=true;g.add(rg);
      var r0=ISL+.45,r1=L.r-L.R+.25,cg=new T.Group();cg.position.set(-L.c.x,0,-L.c.z);cg.rotation.y=-L.a;g.add(cg);
      var cn=new T.Mesh(new T.PlaneGeometry(r1-r0,1.3),EM.path);cn.rotation.x=-Math.PI/2;cn.position.set((r0+r1)/2,-.011,0);cn.receiveShadow=true;cg.add(cn);
      for(var f=0;f<12;f++){var fa=rnd(j*40+f)*6.28,fr=(id===PG_LAND?3.55+rnd(j*40+f+20)*.82:.6+rnd(j*40+f+20)*(L.R-1)),fx0=Math.cos(fa)*fr,fz0=Math.sin(fa)*fr,u=fx0*ca+fz0*sa;if(Math.abs(u)<.9&&Math.hypot(fx0,fz0)<2.8)continue;if(id===PG_LAND&&Math.abs(angDiff(fa,L.a+Math.PI))<.42)continue;var fo=mesh(blossom5G(),['#FFFFFF','#F8C8D4','#F6D27A','#B9A6DE'][f%4],fx0,.045,fz0);fo.scale.setScalar(.55+rnd(j*13+f)*.22);fo.rotation.y=fa;fo.castShadow=false;g.add(fo);}
      for(var k=0;k<3;k++){var sa2=L.a+Math.PI+.9+k*1.6,st=mesh(new T.DodecahedronGeometry(.14+rnd(j*9+k)*.1),'#C9C2BB',Math.cos(sa2)*(L.R+.9),.02,Math.sin(sa2)*(L.R+.9));st.scale.y=.6;g.add(st);}
      // 森林在這塊地上可以放的位置：靠外圈一圈（避開接回花園的路口、土）
      L.spots=[];for(var q=0;q<20;q++){var qa=q/20*Math.PI*2+.08,sp=polar(L.R-.8,qa),wx=L.c.x+sp.x,wz=L.c.z+sp.z;if(Math.abs(angDiff(qa,L.a+Math.PI))<.45)continue;if(PLOT.slice(L.p0,L.p0+3).some(function(pp){return Math.hypot(pp[0]-wx,pp[1]-wz)<1.25;}))continue;L.spots.push({x:wx,z:wz});}
      // 路口的木牌（朝花園中間）＋還沒開放時的小柵欄
      var sp0=polar(ISL+1.2,L.a),off=1.05,sx=sp0.x-sa*off,sz=sp0.z+ca*off,face=Math.atan2(-ca,-sa);
      var sg=new T.Group();sg.position.set(sx,0,sz);sg.rotation.y=face;scene.add(sg);
      sg.add(mesh(cyl(.05,.06,1.05,6),'#8C6A55',0,.52,0));sg.add(mesh(new T.BoxGeometry(.86,.4,.06),'#C99A6F',0,.92,.04));sg.add(mesh(new T.BoxGeometry(.92,.06,.07),'#A97853',0,1.14,.04));
      var lb=label(320,120,1.7,.64);lb.position.set(sx,1.25,sz);lb.layers.set(1);scene.add(lb);
      var hb=hit(.75,{land:id});hb.position.set(sx,.9,sz);scene.add(hb);
      var lk=new T.Group(),fp=polar(ISL+.95,L.a);lk.position.set(fp.x,0,fp.z);lk.rotation.y=face;scene.add(lk);
      [-.75,0,.75].forEach(function(x){lk.add(mesh(cyl(.045,.05,.6,6),'#8C6A55',x,.3,0));});lk.add(mesh(new T.BoxGeometry(1.6,.07,.05),'#B9845E',0,.45,0));lk.add(mesh(new T.BoxGeometry(1.6,.06,.05),'#B9845E',0,.22,0));
      sg.userData.still=true;bake(g);bake(lk);
      signFace(sg,id);signLamp(sg);L.sign={g:sg,lb:lb,hb:hb};L.lock=lk;L.open=false;g.visible=false;
    });
  }
  /* ── 第 1＋2 階段：繪本手繪場景材質、漸層天空穹頂、波光水體、立體草叢、木框花圃、連綿水彩遠山與背景林 ── */
  var _envM=null,skyDome=null,grassInst=null,grassWind={value:0},fuji=null,fujiClouds=null;
  function envMats(){
    if(_envM)return _envM;
    function grassCanvas(){
      var c=document.createElement('canvas');c.width=512;c.height=512;var x=c.getContext('2d');
      // 淺中性水彩草底（保留給季節 tint 染色，春夏秋冬都能自然顯色不發灰）
      x.fillStyle='#F4F8EE';x.fillRect(0,0,512,512);
      // 柔和日光與樹蔭水彩暈斑
      for(var i=0;i<36;i++){
        var bx=rnd(i*7+1)*512,by=rnd(i*7+2)*512,br=34+rnd(i*7+3)*76;
        var g=x.createRadialGradient(bx,by,4,bx,by,br);
        var lt=i%2===0;
        g.addColorStop(0,lt?'rgba(255,255,244,.32)':'rgba(196,214,178,.28)');
        g.addColorStop(1,'rgba(244,248,238,0)');
        x.fillStyle=g;x.beginPath();x.arc(bx,by,br,0,Math.PI*2);x.fill();
      }
      // 細膩手繪草葉筆觸與柔和小三葉草點綴
      for(var j=0;j<820;j++){
        var gx=rnd(j*5+11)*512,gy=rnd(j*5+12)*512,gl=6+rnd(j*5+13)*12,ga=-Math.PI/2+(rnd(j*5+14)-.5)*.72;
        x.strokeStyle=j%3===0?'rgba(255,255,244,.48)':j%3===1?'rgba(172,196,154,.44)':'rgba(216,232,198,.38)';
        x.lineWidth=1.1+rnd(j*5+15)*1.25;x.lineCap='round';
        x.beginPath();x.moveTo(gx,gy);x.lineTo(gx+Math.cos(ga)*gl,gy+Math.sin(ga)*gl);x.stroke();
      }
      for(var cl=0;cl<64;cl++){
        var cx0=rnd(cl*7+301)*512,cy0=rnd(cl*7+302)*512,cr0=2.2+rnd(cl*7+303)*2.2;
        x.fillStyle=cl%4===0?'rgba(255,252,232,.46)':'rgba(166,194,148,.34)';
        for(var lf=0;lf<3;lf++){
          var la=lf*2.09+cl;x.beginPath();x.arc(cx0+Math.cos(la)*cr0,cy0+Math.sin(la)*cr0,cr0*.85,0,Math.PI*2);x.fill();
        }
      }
      return c;
    }
    var gCan=grassCanvas();
    function makeGrassTex(rep){
      var tx=new T.CanvasTexture(gCan);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(rep,rep);return tx;
    }
    function pathTex(rep){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.fillStyle='#F7EEDB';x.fillRect(0,0,256,256);
      // 柔和手繪暖石板與微苔縫隙（讓花園步道更有歐洲小徑質感！）
      for(var r=0;r<5;r++){
        var off=(r%2)*26;
        for(var k=-1;k<6;k++){
          var sx=k*52+off+rnd(r*11+k*7+19)*6,sy=r*51+rnd(r*13+k*5+23)*5;
          var sw=38+rnd(r*7+k*3+29)*9,sh=34+rnd(r*5+k*9+31)*8;
          x.fillStyle=(r+k)%3===0?'rgba(255,251,240,.65)':(r+k)%3===1?'rgba(232,216,188,.55)':'rgba(218,199,168,.5)';
          rr(x,sx,sy,sw,sh,11);x.fill();
          x.strokeStyle='rgba(176,158,128,.34)';x.lineWidth=1.6;x.stroke();
        }
      }
      // 細砂與點點青苔顆粒
      for(var j=0;j<240;j++){
        var px=rnd(j*6+31)*256,py=rnd(j*6+32)*256,pr=1.2+rnd(j*6+33)*2.8;
        x.fillStyle=j%7===0?'rgba(154,186,136,.32)':j%3===0?'rgba(255,253,248,.62)':'rgba(196,174,142,.42)';
        x.beginPath();x.ellipse(px,py,pr*1.3,pr*.9,rnd(j*6+34)*3,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(rep,rep);return tx;
    }
    function makeWaterTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var wg=x.createLinearGradient(0,0,0,256);wg.addColorStop(0,'#74C6E6');wg.addColorStop(.5,'#8ED8EE');wg.addColorStop(1,'#74C6E6');
      x.fillStyle=wg;x.fillRect(0,0,256,256);
      // 晶瑩手繪吉卜力水光焦散網紋與柔和波紋
      for(var i=0;i<30;i++){
        var wy=i/30*256,amp=5+rnd(i*4+5)*6,ph=rnd(i*4+6)*6.28;
        x.strokeStyle=i%2?'rgba(255,255,255,.42)':'rgba(98,176,214,.38)';
        x.lineWidth=1.8+rnd(i*4+7)*2.0;x.lineCap='round';
        x.beginPath();
        for(var sx=0;sx<=256;sx+=16){
          var yy=wy+Math.sin(sx/256*Math.PI*4+ph)*amp;
          if(sx===0)x.moveTo(sx,yy);else x.lineTo(sx,yy);
        }
        x.stroke();
      }
      for(var k=0;k<58;k++){
        var lx=rnd(k*5+41)*256,ly=rnd(k*5+42)*256,lr=2.5+rnd(k*5+43)*5.5;
        var g=x.createRadialGradient(lx,ly,0,lx,ly,lr);
        g.addColorStop(0,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');
        x.fillStyle=g;x.beginPath();x.ellipse(lx,ly,lr*1.9,lr*.72,0,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(1.5,1.5);return tx;
    }
    function soilTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      // 淺中性泥土顆粒貼圖（乘上 p.soil.color 後乾土暖褐、濕土深潤！）
      x.fillStyle='#ECE5DC';x.fillRect(0,0,256,256);
      for(var i=0;i<420;i++){
        var sx=rnd(i*5+51)*256,sy=rnd(i*5+52)*256,sr=1.5+rnd(i*5+53)*4.8;
        x.fillStyle=i%3===0?'rgba(255,250,242,.45)':i%3===1?'rgba(164,148,132,.44)':'rgba(130,114,98,.34)';
        x.beginPath();x.ellipse(sx,sy,sr*1.2,sr*.85,rnd(i*5+54)*3,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(2,2);return tx;
    }
    function woodTex(c0,c1,c2,seed){
      var c=document.createElement('canvas');c.width=128;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,128,0);g.addColorStop(0,c0||'#B08159');g.addColorStop(.48,c1||'#C6986E');g.addColorStop(1,c2||'#9E704B');
      x.fillStyle=g;x.fillRect(0,0,128,256);
      var sd0=seed||61;
      // 柔和木板分縫與自然木紋筆觸
      for(var p=1;p<4;p++){x.fillStyle='rgba(74,46,26,.16)';x.fillRect(p*32-1,0,2,256);}
      for(var i=0;i<44;i++){
        var wx0=rnd(i*4+sd0)*128;
        x.strokeStyle=i%2?'rgba(82,50,28,.26)':'rgba(250,226,192,.22)';x.lineWidth=1.1+rnd(i*4+sd0+1)*1.6;
        x.beginPath();x.moveTo(wx0,0);x.quadraticCurveTo(wx0+(rnd(i*4+sd0+2)-.5)*14,128,wx0+(rnd(i*4+sd0+3)-.5)*8,256);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    function barkTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,256,0);g.addColorStop(0,'#75523E');g.addColorStop(.5,'#8B644D');g.addColorStop(1,'#6B4B39');
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<90;i++){
        var bx=rnd(i*5+111)*256,by=rnd(i*5+112)*256,bh=24+rnd(i*5+113)*52;
        x.strokeStyle=i%3===0?'rgba(56,36,24,.36)':i%3===1?'rgba(168,128,98,.26)':'rgba(122,148,96,.18)';
        x.lineWidth=1.8+rnd(i*5+114)*2.8;x.lineCap='round';
        x.beginPath();x.moveTo(bx,by);x.quadraticCurveTo(bx+(rnd(i*5+115)-.5)*10,by+bh*.5,bx+(rnd(i*5+116)-.5)*8,by+bh);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(2,2);return tx;
    }
    function plasterTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#FAF0DC');g.addColorStop(.6,'#F3E2C5');g.addColorStop(1,'#E5CFAF');
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<42;i++){
        var px=rnd(i*6+121)*256,py=rnd(i*6+122)*256,pr=14+rnd(i*6+123)*32;
        var rg=x.createRadialGradient(px,py,2,px,py,pr);
        rg.addColorStop(0,i%2?'rgba(255,252,244,.32)':'rgba(206,180,144,.22)');rg.addColorStop(1,'rgba(243,226,197,0)');
        x.fillStyle=rg;x.beginPath();x.arc(px,py,pr,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    function shingleTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.fillStyle='#B46B4F';x.fillRect(0,0,256,256);
      // 繪本手繪魚鱗紅瓦片層（帶柔暖色差與微苔點）
      var rows=8,cols=8,rh=256/rows,cw=256/cols;
      for(var r=0;r<rows;r++){
        var off=(r%2)*(cw*.5);
        for(var k=-1;k<=cols;k++){
          var sx=k*cw+off,sy=r*rh;
          var shade=rnd(r*17+k*7+131);
          x.fillStyle=shade<.33?'#C37A5C':shade<.66?'#B56C4F':'#A35E44';
          x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+cw,sy);x.lineTo(sx+cw,sy+rh*.65);x.quadraticCurveTo(sx+cw*.5,sy+rh*1.12,sx,sy+rh*.65);x.closePath();x.fill();
          x.strokeStyle='rgba(76,38,24,.34)';x.lineWidth=1.8;x.stroke();
        }
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(1.6,1.2);return tx;
    }
    function stoneTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.fillStyle='#A69E95';x.fillRect(0,0,256,256);
      for(var r=0;r<6;r++){
        var sy=r*42.6,off=(r%2)*24;
        for(var k=-1;k<6;k++){
          var sx=k*48+off+2,sw=43,sh=38,shd=rnd(r*13+k*5+141);
          x.fillStyle=shd<.33?'#CEC6BC':shd<.66?'#BFB7AE':'#B3ABA1';
          rr(x,sx,sy+2,sw,sh,8);x.fill();
          x.strokeStyle='rgba(92,84,76,.32)';x.lineWidth=1.8;x.stroke();
        }
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    function bgLeafTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      // 淺亮水彩葉團貼圖（支援 InstancedMesh setColorAt 四季換色：春櫻粉、夏嫩綠、秋紅楓、冬霜白）
      var g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#FFFFFF');g.addColorStop(.55,'#EEF2EA');g.addColorStop(1,'#CBD4C6');
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<260;i++){
        var lx=rnd(i*5+71)*256,ly=rnd(i*5+72)*256,lr=6+rnd(i*5+73)*14;
        x.fillStyle=i%3===0?'rgba(255,255,250,.48)':i%3===1?'rgba(180,192,174,.36)':'rgba(224,232,218,.4)';
        x.beginPath();x.ellipse(lx,ly,lr*1.15,lr*.85,rnd(i*5+74)*3,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    function mtFarTex(){
      var c=document.createElement('canvas');c.width=512;c.height=256;var x=c.getContext('2d');
      // 遠山繪本水彩漸層（左右無縫循環）：底部薄霧青灰 → 山腰柔藍嵐 → 山頂暖雪白
      var g=x.createLinearGradient(0,0,0,256);
      g.addColorStop(0,'#F9FCFF');g.addColorStop(.2,'#EEF5FC');g.addColorStop(.35,'#9BB7CE');
      g.addColorStop(.7,'#88A4BE');g.addColorStop(1,'#BACFD9');
      x.fillStyle=g;x.fillRect(0,0,512,256);
      for(var i=0;i<44;i++){
        var mx=rnd(i*6+81)*512,my=32+rnd(i*6+82)*150,mw=28+rnd(i*6+83)*64,mh=24+rnd(i*6+84)*56;
        x.fillStyle=my<76?'rgba(248,252,255,.42)':i%2?'rgba(116,144,172,.2)':'rgba(182,206,222,.2)';
        [-512,0,512].forEach(function(ox){
          x.beginPath();x.moveTo(mx+ox,my);x.lineTo(mx+ox-mw*.6,my+mh);x.lineTo(mx+ox+mw*.5,my+mh*.85);x.closePath();x.fill();
        });
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=T.RepeatWrapping;tx.repeat.set(3,1);return tx;
    }
    function mtNearTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,256);
      g.addColorStop(0,'#FFFFFF');g.addColorStop(.45,'#EDF4E6');g.addColorStop(1,'#D2E0C9');
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<90;i++){
        var hx=rnd(i*5+91)*256,hy=rnd(i*5+92)*256,hr=12+rnd(i*5+93)*28;
        x.fillStyle=i%2?'rgba(255,255,246,.32)':'rgba(176,198,166,.24)';
        [-256,0,256].forEach(function(ox){
          x.beginPath();x.ellipse(hx+ox,hy,hr*1.4,hr*.8,0,0,Math.PI*2);x.fill();
        });
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=T.RepeatWrapping;tx.repeat.set(4,1);return tx;
    }
    function cloudTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,128);
      g.addColorStop(0,'#FFFFFF');g.addColorStop(.62,'#FFFDF9');g.addColorStop(1,'#E6EAF2');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    var wTex=makeWaterTex(),wMat=new T.MeshStandardMaterial({color:'#8CD4EE',map:wTex,emissive:'#68BCE0',emissiveIntensity:.16,roughness:.12,metalness:.14,transparent:true,opacity:.86});
    function softDiscTex(c0,c1){
      var c=document.createElement('canvas');c.width=c.height=64;var g2=c.getContext('2d'),gr=g2.createRadialGradient(32,32,2,32,32,31);
      gr.addColorStop(0,c0);gr.addColorStop(.55,c1);gr.addColorStop(1,'rgba(0,0,0,0)');
      g2.fillStyle=gr;g2.fillRect(0,0,64,64);return new T.CanvasTexture(c);
    }
    var contactTex=softDiscTex('rgba(58,72,44,.34)','rgba(58,72,44,.14)');
    var smokeTex=softDiscTex('rgba(255,253,248,.65)','rgba(255,253,248,.24)');
    var moteTex=softDiscTex('rgba(255,248,200,.95)','rgba(255,232,150,.35)');
    var bladeMat=new T.MeshStandardMaterial({color:'#8FC274',roughness:.92,metalness:0,side:T.DoubleSide});
    // 微風吹拂草叢頂點動畫（純 GPU 計算，不耗 CPU！）
    bladeMat.onBeforeCompile=function(sh){
      sh.uniforms.uWind=grassWind;
      sh.vertexShader='uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfloat wPhase=uWind*1.85+instanceMatrix[3][0]*0.65+instanceMatrix[3][2]*0.55;\ntransformed.x+=sin(wPhase)*0.055*position.y;\ntransformed.z+=cos(wPhase*0.8)*0.032*position.y;');
    };
    function ginghamTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      x.fillStyle='#FFF9EE';x.fillRect(0,0,128,128);
      x.fillStyle='rgba(238,146,134,.42)';
      for(var i=0;i<4;i++){x.fillRect(i*32,0,16,128);x.fillRect(0,i*32,128,16);}
      x.fillStyle='rgba(222,110,98,.38)';
      for(var r=0;r<4;r++)for(var k=0;k<4;k++)x.fillRect(k*32,r*32,16,16);
      x.strokeStyle='rgba(255,255,255,.32)';x.lineWidth=1;
      for(var s=0;s<128;s+=8){x.beginPath();x.moveTo(s,0);x.lineTo(s,128);x.moveTo(0,s);x.lineTo(128,s);x.stroke();}
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(2.5,2);return tx;
    }
    function wickerTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      x.fillStyle='#C69458';x.fillRect(0,0,128,128);
      for(var r=0;r<8;r++){
        for(var k=0;k<8;k++){
          var alt=(r+k)%2===0;
          x.fillStyle=alt?'#DCAD70':'#B48046';
          rr(x,k*16+1,r*16+1,14,14,3);x.fill();
          x.strokeStyle='rgba(92,56,24,.32)';x.lineWidth=1.4;x.stroke();
        }
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(2,1.5);return tx;
    }
    function terracottaTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#D9865E');g.addColorStop(.55,'#C8724B');g.addColorStop(1,'#B15F3B');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      for(var i=0;i<140;i++){
        var px=rnd(i*4+171)*128,py=rnd(i*4+172)*128,pr=.8+rnd(i*4+173)*2.2;
        x.fillStyle=i%2?'rgba(255,224,196,.24)':'rgba(116,54,28,.22)';
        x.beginPath();x.arc(px,py,pr,0,Math.PI*2);x.fill();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    var lfT=bgLeafTex(),wdT=woodTex('#B08159','#C6986E','#9E704B',61),wdLT=woodTex('#D2A77C','#E2BC93','#C2966B',161),wdDT=woodTex('#7E573E','#946A4E','#6F4B35',261),ggT=ginghamTex();
    _envM={
      ground:new T.MeshStandardMaterial({color:'#97C383',map:makeGrassTex(44),roughness:.95,metalness:0}),
      yard:new T.MeshStandardMaterial({color:GRASS,map:makeGrassTex(4.5),roughness:.94,metalness:0}),
      landYard:new T.MeshStandardMaterial({color:GRASS,map:makeGrassTex(2.6),roughness:.94,metalness:0}),
      hill:new T.MeshStandardMaterial({color:'#99C584',map:makeGrassTex(2.4),roughness:.95,metalness:0}),
      path:new T.MeshStandardMaterial({color:'#E6D3A6',map:pathTex(8),roughness:.93,metalness:0}),
      sand:new T.MeshStandardMaterial({color:'#ECDAB0',map:pathTex(4),roughness:.93,metalness:0}),
      bank:new T.MeshStandardMaterial({color:'#93C27E',map:makeGrassTex(6),roughness:.94,metalness:0}),
      water:wMat,waterTex:wTex,contactTex:contactTex,smokeTex:smokeTex,moteTex:moteTex,
      waterFoam:new T.MeshBasicMaterial({color:'#EBF8FF',transparent:true,opacity:.56,depthWrite:false}),
      soil:new T.MeshStandardMaterial({color:SOIL,map:soilTex(),roughness:.95,metalness:0}),
      plotWood:new T.MeshStandardMaterial({color:'#C4966C',map:wdT,roughness:.88,metalness:0}),
      woodLight:new T.MeshStandardMaterial({color:'#FFFFFF',map:wdLT,roughness:.88,metalness:0}),
      woodMid:new T.MeshStandardMaterial({color:'#FFFFFF',map:wdT,roughness:.88,metalness:0}),
      woodDark:new T.MeshStandardMaterial({color:'#FFFFFF',map:wdDT,roughness:.9,metalness:0}),
      bark:new T.MeshStandardMaterial({color:'#FFFFFF',map:barkTex(),roughness:.94,metalness:0}),
      plaster:new T.MeshStandardMaterial({color:'#FFFFFF',map:plasterTex(),roughness:.94,metalness:0}),
      shingle:new T.MeshStandardMaterial({color:'#FFFFFF',map:shingleTex(),roughness:.88,metalness:0}),
      stone:new T.MeshStandardMaterial({color:'#FFFFFF',map:stoneTex(),roughness:.92,metalness:0}),
      iron:new T.MeshStandardMaterial({color:'#4A4644',roughness:.44,metalness:.36}),
      brass:new T.MeshStandardMaterial({color:'#E5BA57',emissive:'#5A4010',emissiveIntensity:.08,roughness:.34,metalness:.42}),
      gingham:new T.MeshStandardMaterial({color:'#FFFFFF',map:ggT,roughness:.92,metalness:0}),
      ginghamSide:new T.MeshStandardMaterial({color:'#FFFFFF',map:ggT,roughness:.92,metalness:0,side:T.DoubleSide}),
      wicker:new T.MeshStandardMaterial({color:'#FFFFFF',map:wickerTex(),roughness:.9,metalness:0}),
      terracotta:new T.MeshStandardMaterial({color:'#FFFFFF',map:terracottaTex(),roughness:.86,metalness:0}),
      thLeaf1:new T.MeshStandardMaterial({color:'#77AA74',map:lfT,emissive:'#EEF6EA',emissiveIntensity:.06,roughness:.92,metalness:0}),
      thLeaf2:new T.MeshStandardMaterial({color:'#86B67C',map:lfT,emissive:'#F2F8EC',emissiveIntensity:.07,roughness:.92,metalness:0}),
      thLeaf3:new T.MeshStandardMaterial({color:'#9AC58C',map:lfT,emissive:'#F6FAE8',emissiveIntensity:.08,roughness:.92,metalness:0}),
      grassBlade:bladeMat,
      mtFar:new T.MeshStandardMaterial({color:'#FFFFFF',map:mtFarTex(),roughness:.96,metalness:0,emissive:'#9AB5CC',emissiveIntensity:.1}),
      mtNear:new T.MeshStandardMaterial({color:'#94BC8D',map:mtNearTex(),roughness:.95,metalness:0}),
      bgTrunk:new T.MeshStandardMaterial({color:'#9E765A',map:wdT,roughness:.92,metalness:0}),
      bgLeaf:new T.MeshStandardMaterial({color:'#FFFFFF',map:lfT,emissive:'#FFF6E8',emissiveIntensity:.08,roughness:.92,metalness:0}),
      bgPine:new T.MeshStandardMaterial({color:'#FFFFFF',map:lfT,emissive:'#EEF6EA',emissiveIntensity:.07,roughness:.92,metalness:0}),
      cloud:new T.MeshStandardMaterial({color:'#FFFFFF',map:cloudTex(),emissive:'#FFF6EB',emissiveIntensity:.24,roughness:.96,metalness:0,transparent:true,opacity:.96})
    };
    return _envM;
  }
  function makeSkyDome(){
    var mat=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,fog:false,
      uniforms:{uTop:{value:new T.Color('#5CAEE6')},uMid:{value:new T.Color('#A8DAF5')},uHor:{value:new T.Color('#FFF4DF')}},
      vertexShader:'varying vec3 vPos;void main(){vPos=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform vec3 uTop;uniform vec3 uMid;uniform vec3 uHor;varying vec3 vPos;void main(){float h=clamp(vPos.y,0.0,1.0);vec3 col=mix(uHor,uMid,smoothstep(0.0,0.12,h));col=mix(col,uTop,smoothstep(0.08,0.42,h));gl_FragColor=vec4(col,1.0);}'
    });
    var m=new T.Mesh(new T.SphereGeometry(195,28,16),mat);m.userData.dyn=true;return m;
  }
  // 連綿柔和的水彩遠山環（360 度起伏山脊＋遊樂區方向柔和河谷缺口，絕非尖角圓錐！）
  function makeMountainRing(rBase,rCrest,minH,maxH,segs,seed,mat,isFar){
    var rows=5,pos=[],uv=[],idx=[];
    for(var i=0;i<=segs;i++){
      var t=i/segs,a=t*Math.PI*2;
      // 多頻諧波自然起伏山勢
      var w=Math.sin(a*5+seed)*.34+Math.sin(a*9+seed*1.7)*.24+Math.cos(a*13+seed*2.3)*.16+Math.sin(a*3-seed)*.26;
      var n=Math.max(0,Math.min(1,(w+1)*.5));
      // 遊樂區方向 AREA_A 保留開闊河谷，讓遠方富士山與夕陽月亮完美呈現
      var dA=Math.abs(angDiff(a,AREA_A+.04));
      var valley=dA<.72?Math.pow(dA/.72,2.3):1;
      var h=(minH+Math.pow(n,isFar?1.35:1.05)*(maxH-minH))*valley;
      var vPeak=isFar?Math.min(1,.42+h/Math.max(1,maxH)*.65):1;
      var ca=Math.cos(a),sa=Math.sin(a);
      for(var j=0;j<=rows;j++){
        var s=j/rows;
        var rad=rBase+(rCrest-rBase)*Math.pow(s,1.15);
        var yy=-2.2+(h+2.2)*Math.sin(s*Math.PI*.5);
        pos.push(ca*rad,yy,sa*rad);
        uv.push(t*4,s*vPeak);
      }
    }
    var stride=rows+1;
    for(var i2=0;i2<segs;i2++)for(var j2=0;j2<rows;j2++){
      var a0=i2*stride+j2,b0=(i2+1)*stride+j2,c0=a0+1,d0=b0+1;
      idx.push(a0,b0,c0,b0,d0,c0);
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    // 讓 0° 與 360° 接縫處法線完全一致，消除山坡垂直接線
    var N=g.attributes.normal;
    for(var j3=0;j3<=rows;j3++){
      var k0=j3,k1=segs*stride+j3;
      var nx=(N.getX(k0)+N.getX(k1))*.5,ny=(N.getY(k0)+N.getY(k1))*.5,nz=(N.getZ(k0)+N.getZ(k1))*.5,nl=Math.hypot(nx,ny,nz)||1;
      N.setXYZ(k0,nx/nl,ny/nl,nz/nl);N.setXYZ(k1,nx/nl,ny/nl,nz/nl);
    }
    var m=new T.Mesh(g,mat);m.castShadow=false;m.receiveShadow=false;return m;
  }
  // 遠方繪本富士山：經典凹弧火山剪影＋自然雪溪紋理＋四季換色（冬大白頭、春殘雪、夏青翠、秋楓初雪）＋夕陽紅富士柔光
  var FUJI_A=AREA_A+.09,FUJI_R=110;
  function makeFuji(){
    var segs=72,rings=28,H=22.5,R=35.5,rTop=3.4;
    var pos=[],ang=[],ht=[],idx=[];
    for(var j=0;j<=rings;j++){
      var s=j/rings;
      for(var i=0;i<=segs;i++){
        var t=i/segs,a=t*Math.PI*2;
        var rad,yy,hNorm;
        if(s<.055){
          var cu=s/.055;
          rad=2.2+(rTop-2.2)*cu;
          yy=H-.55*(1-cu*cu);
          hNorm=1;
        }else{
          var u=(s-.055)/.945;
          rad=rTop+(R-rTop)*u;
          var baseH=Math.pow(1-u,1.55);
          // 細膩火山稜線與經典寶永山右側微肩
          var flute=(Math.sin(a*9+.4)*.48+Math.sin(a*17+1.9)*.26+Math.cos(a*25-.7)*.14)*Math.sin(u*Math.PI)*.48;
          var hoei=Math.exp(-Math.pow(angDiff(a,AREA_A+1.85)/.28,2)-Math.pow((u-.44)/.16,2))*.95;
          yy=-2.2+(H+2.2)*baseH+flute+hoei;
          hNorm=Math.max(0,Math.min(1,(yy+2.2)/(H+2.2)));
        }
        pos.push(Math.cos(a)*rad,yy,Math.sin(a)*rad);
        ang.push(a);ht.push(hNorm);
      }
    }
    var stride=segs+1;
    for(var j2=0;j2<rings;j2++)for(var i2=0;i2<segs;i2++){
      var a0=j2*stride+i2,b0=a0+1,c0=a0+stride,d0=c0+1;
      idx.push(a0,b0,c0,b0,d0,c0);
    }
    var geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('aAng',new T.Float32BufferAttribute(ang,1));
    geo.setAttribute('aH',new T.Float32BufferAttribute(ht,1));
    geo.setIndex(idx);geo.computeVertexNormals();
    // 焊接接縫處法線
    var N=geo.attributes.normal;
    for(var j3=0;j3<=rings;j3++){
      var k0=j3*stride,k1=k0+segs;
      var nx=(N.getX(k0)+N.getX(k1))*.5,ny=(N.getY(k0)+N.getY(k1))*.5,nz=(N.getZ(k0)+N.getZ(k1))*.5,nl=Math.hypot(nx,ny,nz)||1;
      N.setXYZ(k0,nx/nl,ny/nl,nz/nl);N.setXYZ(k1,nx/nl,ny/nl,nz/nl);
    }
    var mat=new T.ShaderMaterial({
      fog:false,
      uniforms:{
        uBaseCol:{value:new T.Color('#8BA6C4')},
        uMidCol:{value:new T.Color('#5C7FA8')},
        uSnowCol:{value:new T.Color('#FCFDFE')},
        uSunTint:{value:new T.Color('#FFA478')},
        uFogCol:{value:new T.Color('#FFF4DF')},
        uSunDir:{value:new T.Vector3(-.6,.45,.65)},
        uSnowLine:{value:.62},
        uEve:{value:0},
        uNight:{value:0},
        uMist:{value:.22}
      },
      vertexShader:[
        'attribute float aAng;',
        'attribute float aH;',
        'varying float vAng;',
        'varying float vH;',
        'varying vec3 vNor;',
        'void main(){',
        '  vAng=aAng;vH=aH;',
        '  vNor=normalize(mat3(modelMatrix)*normal);',
        '  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);',
        '}'
      ].join('\n'),
      fragmentShader:[
        'uniform vec3 uBaseCol,uMidCol,uSnowCol,uSunTint,uFogCol,uSunDir;',
        'uniform float uSnowLine,uEve,uNight,uMist;',
        'varying float vAng,vH;',
        'varying vec3 vNor;',
        'void main(){',
        '  float lit=clamp(dot(normalize(vNor),normalize(uSunDir))*0.5+0.5,0.0,1.0);',
        '  float stepLit=mix(lit,smoothstep(0.18,0.85,lit),0.42);',
        '  float ridge=sin(vAng*11.0+0.3)*0.5+sin(vAng*23.0+1.4)*0.3+cos(vAng*37.0-0.8)*0.2;',
        '  vec3 slope=mix(uBaseCol,uMidCol,smoothstep(0.08,0.72,vH));',
        '  slope*=0.94+0.08*ridge*smoothstep(0.12,0.78,vH);',
        '  vec3 shadowCol=mix(vec3(0.32,0.42,0.62),vec3(0.16,0.22,0.42),uNight);',
        '  slope=mix(slope*shadowCol*1.55,slope*(1.04+0.12*stepLit),0.45+0.55*stepLit);',
        '  // 自然鋸齒狀雪溪邊界（冬白頭深、春殘雪美、夏幾無雪、秋初雪）',
        '  float gully=sin(vAng*11.0+0.3)*0.055+sin(vAng*19.0+1.8)*0.032+cos(vAng*29.0-0.9)*0.016;',
        '  float snowMask=smoothstep(uSnowLine+gully-0.024,uSnowLine+gully+0.032,vH);',
        '  vec3 snow=mix(uSnowCol*vec3(0.84,0.90,0.98),uSnowCol*1.04,0.35+0.65*stepLit);',
        '  vec3 col=mix(slope,snow,snowMask);',
        '  // 夕陽紅富士暖金柔光（照亮雪頂與迎光山坡）',
        '  float sunKiss=uEve*smoothstep(0.22,0.92,vH)*(0.26+0.52*stepLit);',
        '  col=mix(col,mix(uSunTint,vec3(1.0,0.84,0.72),snowMask*0.55),sunKiss*0.68);',
        '  // 夜晚月光柔藍剪影（雪頂保留柔和月光亮色）',
        '  vec3 nightSlope=col*vec3(0.42,0.49,0.68);',
        '  vec3 nightSnow=col*vec3(0.68,0.76,0.94);',
        '  col=mix(col,mix(nightSlope,nightSnow,snowMask),uNight*0.78);',
        '  // 山腳自然融入地平線柔霧，山頂維持清晰繪本輪廓',
        '  float mist=clamp(smoothstep(0.48,0.0,vH)*0.58+uMist,0.0,0.74);',
        '  col=mix(col,uFogCol,mist);',
        '  gl_FragColor=vec4(col,1.0);',
        '}'
      ].join('\n')
    });
    var fp=polar(FUJI_R,FUJI_A);
    var m=new T.Mesh(geo,mat);m.position.set(fp.x,0,fp.z);m.castShadow=false;m.receiveShadow=false;m.userData.dyn=true;
    return m;
  }
  // 隨風輕搖的立體草叢（單一 InstancedMesh 批次繪製，手機零負擔）
  function addGrassTufts(EM,pond){
    // 一叢 3 片微彎交叉小嫩草（6 個三角形、柔順弧度）
    var pos=[],nor=[],idx=[];
    for(var b=0;b<3;b++){
      var a=b*Math.PI/3+.2,ca=Math.cos(a),sa=Math.sin(a),w=.042,h=.24+(b%2?.05:0),lean=.06;
      var base=pos.length/3;
      pos.push(-ca*w,0,-sa*w, ca*w,0,sa*w, -ca*w*.45+sa*lean*.4,h*.55,-sa*w*.45-ca*lean*.4, ca*w*.45+sa*lean*.4,h*.55,sa*w*.45-ca*lean*.4, sa*lean,h,-ca*lean);
      for(var k=0;k<5;k++)nor.push(0,1,0);
      idx.push(base,base+1,base+2, base+1,base+3,base+2, base+2,base+3,base+4);
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    g.setIndex(idx);
    var MAX=260,im=new T.InstancedMesh(g,EM.grassBlade,MAX),dmy=new T.Object3D(),col=new T.Color(),n=0;
    var cols=['#A5D686','#93C678','#B6DF94','#84B86E'];
    for(var i=0;i<MAX*3&&n<MAX;i++){
      var r=i<MAX*1.9?(3.2+rnd(i*4+901)*5.1):(ISL+1.1+rnd(i*4+901)*5.2);
      var ang=rnd(i*4+902)*Math.PI*2,px=Math.cos(ang)*r,pz=Math.sin(ang)*r;
      if(inArea(px,pz,.25)||Math.hypot(px-pond.x,pz-pond.z)<1.05||Math.hypot(px-lake.x,pz-lake.z)<lake.r+.35)continue;
      if(flow.some(function(q){return Math.hypot(q.x-px,q.z-pz)<.52;}))continue;
      if(PLOT.slice(0,12).some(function(pp){return Math.hypot(pp[0]-px,pp[1]-pz)<1.08;}))continue;
      if(r>ISL-.1&&r<ISL+1.0)continue;
      var sc=.72+rnd(i*4+903)*.68;
      dmy.position.set(px,-.004,pz);dmy.rotation.set(0,rnd(i*4+904)*6.28,0);dmy.scale.set(sc,sc*(.85+rnd(i*4+905)*.4),sc);
      dmy.updateMatrix();im.setMatrixAt(n,dmy.matrix);im.setColorAt(n,col.set(cols[n%4]));n++;
    }
    im.count=n;im.castShadow=false;im.receiveShadow=true;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;
    im.userData.dyn=true;scene.add(im);grassInst=im;
  }
  // 背景 84 棵手繪水彩樹專用幾何（微張根樹幹、蓬鬆波浪闊葉雲團、柔順垂枝松葉層）
  function bgTrunkGeo(){
    var pts=[new T.Vector2(.26,0),new T.Vector2(.2,.16),new T.Vector2(.16,.55),new T.Vector2(.12,1)];
    var g=new T.LatheGeometry(pts,8);g.translate(0,-.5,0);return g;
  }
  function bgCrownGeo(){
    var g=new T.SphereGeometry(1,16,12),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i);
      var billow=1+.085*Math.sin(x*4.2+z*3.6)*Math.cos(y*3.8)+.05*Math.cos(x*6-y*5);
      P.setXYZ(i,x*billow,y*(y<0?.86:1.02)*billow,z*billow);
    }
    g.computeVertexNormals();return g;
  }
  function bgPineTierGeo(){
    var g=new T.ConeGeometry(1,1,16,3),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),low=Math.max(0,.5-y);
      var sc=1+.11*Math.sin(a*7)*low;
      P.setXYZ(i,x*sc,y-.08*low*low*Math.cos(a*7),z*sc);
    }
    g.computeVertexNormals();return g;
  }
  function build(){
    scene=new T.Scene();
    cam=new T.PerspectiveCamera(38,1,.1,260);cam.layers.enable(1);tgt=new T.Vector3(0,.7,0);tgoal=tgt.clone();
    var d=new Uint8Array([110,190,255]);GM=new T.DataTexture(d,3,1,T.RedFormat);GM.minFilter=GM.magFilter=T.NearestFilter;GM.needsUpdate=true;
    hitMat=new T.MeshBasicMaterial();heartTex=heartTexture();
    var EM=envMats();
    // 漸層繪本天空穹頂
    skyDome=makeSkyDome();scene.add(skyDome);
    hemi=new T.HemisphereLight('#FFFDF9','#EFE3CC',1.18);scene.add(hemi);
    sun=new T.DirectionalLight('#FFF4D6',1.62);sun.castShadow=true;
    var smSz=window.innerWidth>768?2048:1024;
    sun.shadow.mapSize.set(smSz,smSz);sun.shadow.radius=3.2;var sc=sun.shadow.camera;sc.left=sc.bottom=-13;sc.right=sc.top=13;sc.near=1;sc.far=60;sun.shadow.bias=-.0012;scene.add(sun);scene.add(sun.target);
    // 地面：手繪水彩草原＋柔和草色光斑；花園空地顏色亮一點，外圍一圈手繪砂石小路
    var ground=new T.Mesh(new T.CircleGeometry(175,72),EM.ground);ground.rotation.x=-Math.PI/2;ground.position.y=-.03;ground.receiveShadow=true;scene.add(ground);
    for(var mp0=0;mp0<16;mp0++){
      var pa=mp0/16*Math.PI*2+rnd(mp0+610)*.3,pr=15+rnd(mp0+620)*26,pp=polar(pr,pa),ps=4.5+rnd(mp0+630)*6.5;
      var pm=new T.Mesh(new T.CircleGeometry(ps,24),M(['#A1CB8B','#93C07E','#8CB878'][mp0%3]));
      pm.rotation.x=-Math.PI/2;pm.position.set(pp.x,-.024+mp0*.0002,pp.z);pm.scale.set(1.35,1,1);pm.rotation.z=pa;pm.receiveShadow=true;scene.add(pm);
    }
    var yard=new T.Mesh(new T.CircleGeometry(ISL,64),EM.yard);yard.rotation.x=-Math.PI/2;yard.position.y=-.005;yard.receiveShadow=true;scene.add(yard);
    var path=new T.Mesh(new T.RingGeometry(ISL+.1,ISL+.85,72),EM.path);path.rotation.x=-Math.PI/2;path.position.y=-.012;path.receiveShadow=true;scene.add(path);
    // 小路邊點綴 30 塊溫潤手繪扁平鵝卵石踏步板
    for(var st0=0;st0<30;st0++){
      var sa0=st0/30*Math.PI*2+.12,sr0=ISL+.48+(st0%2?-.16:.16),sp0=polar(sr0,sa0);
      if(Math.abs(angDiff(sa0,WF))<.15)continue;
      var stM=mesh(new T.SphereGeometry(.21+rnd(st0+650)*.08,10,6),st0%3===0?'#E4DCD0':st0%3===1?'#D6CDC0':'#C9BFB2',sp0.x,-.004,sp0.z);
      stM.scale.set(1.28,.13,.88);stM.rotation.y=sa0+rnd(st0)*.4;stM.castShadow=false;scene.add(stM);
    }
    // 溪流：山腳的苔石泉水池出發，沿著花園外圈流，最後穿過小路流進旁邊的小湖（動態波光水彩水面！）
    var pond=polar(6.15,MT+.02);pondP=pond;
    flow=[{x:pond.x,z:pond.z}];for(var a=MT+.16;a<=WF-.38;a+=.07){var p2=polar(6.25+Math.sin(a*4)*.16,a);flow.push(p2);}
    FLOW_OUT.forEach(function(q){flow.push(polar(q[0],q[1]));});
    waterMat=EM.water;
    scene.add(ribbon(flow,function(t){return .84+t*.26;},.012,EM.bank));
    scene.add(ribbon(flow,function(t){return .64+t*.22;},.024,EM.waterFoam));
    scene.add(ribbon(flow,function(t){return .56+t*.2;},.032,waterMat));
    var pd=mesh(cyl(.64,.64,.05,24),waterMat,pond.x,.03,pond.z);pd.castShadow=false;scene.add(pd);
    var pdFoam=new T.Mesh(new T.RingGeometry(.58,.7,28),EM.waterFoam);pdFoam.rotation.x=-Math.PI/2;pdFoam.position.set(pond.x,.036,pond.z);scene.add(pdFoam);
    // 泉水池周圍的苔石假山、小水花與水邊嫩草
    var pondG=new T.Group();pondG.userData.still=true;scene.add(pondG);
    for(var s0=0;s0<11;s0++){
      var sa=s0/11*Math.PI*2,r0=.66+rnd(s0+30)*.14,sz=.12+rnd(s0+35)*.1;
      var st=mesh(new T.DodecahedronGeometry(sz),['#D9D2CA','#C5BEB5','#B5AEA5'][s0%3],pond.x+Math.cos(sa)*r0,.04,pond.z+Math.sin(sa)*r0);
      st.scale.set(1.15,.58,1);st.rotation.y=sa;pondG.add(st);
    }
    // 泉源外側兩層苔石湧泉小疊石＋小竹筒湧泉＋擴散水波漣漪
    var outA=MT+.02,ox=pond.x+Math.cos(outA)*.58,oz=pond.z+Math.sin(outA)*.58;
    var rk1=mesh(new T.DodecahedronGeometry(.36),'#BEB7AE',ox,.17,oz);rk1.scale.set(1.25,.88,1.1);pondG.add(rk1);
    var rk2=mesh(new T.DodecahedronGeometry(.25),'#89AD74',ox+Math.cos(outA+.5)*.22,.3,oz+Math.sin(outA+.5)*.22);rk2.scale.set(1.12,.78,1);pondG.add(rk2);
    var rk3=mesh(new T.DodecahedronGeometry(.21),'#D2CBC2',ox+Math.cos(outA-.6)*.28,.12,oz+Math.sin(outA-.6)*.28);rk3.scale.set(1.2,.65,1);pondG.add(rk3);
    // 迷你山泉竹筒流水入池
    var bSpG=new T.Group();bSpG.position.set(ox,.34,oz);bSpG.rotation.y=-outA+Math.PI/2;
    bSpG.add(mesh(cyl(.035,.04,.38,8),'#7DA65C',0,-.08,0));
    var bPipe=mesh(cyl(.03,.032,.46,8),'#8FB86E',0,.06,-.18);bPipe.rotation.x=Math.PI/2+.22;bSpG.add(bPipe);
    var bWater=new T.Mesh(cyl(.014,.024,.34,6),new T.MeshBasicMaterial({color:'#E6FAFF',transparent:true,opacity:.82}));bWater.position.set(0,-.14,-.4);bSpG.add(bWater);
    pondG.add(bSpG);
    pondRipple=new T.Mesh(new T.RingGeometry(.08,.14,24),new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.62,depthWrite:false}));
    pondRipple.rotation.x=-Math.PI/2;pondRipple.position.set(pond.x+Math.cos(outA)*.18,.042,pond.z+Math.sin(outA)*.18);pondRipple.userData.dyn=true;scene.add(pondRipple);
    for(var spk=0;spk<4;spk++){var fm0=mesh(ball(.055-spk*.008,1),'#FFFFFF',pond.x+Math.cos(outA)*(.38-spk*.05),.08+spk*.015,pond.z+Math.sin(outA)*(.38-spk*.05)+(spk%2?.06:-.05));fm0.scale.y=.5;fm0.castShadow=false;pondG.add(fm0);}
    for(var pr=0;pr<5;pr++){
      var pra=outA+.55+pr*.26,prx=pond.x+Math.cos(pra)*.76,prz=pond.z+Math.sin(pra)*.76;
      var rb=mesh(leafG('blade'),pr%2?'#77AA74':'#86B67C',prx,.02,prz);rb.scale.set(.32,.48,.32);rb.rotation.set(-1.1,pra,0);rb.castShadow=false;pondG.add(rb);
    }
    for(var fl=0;fl<16;fl++){var fk=mesh(ball(.035,0),'#FFFFFF');fk.scale.set(2.2,.4,1);fk.castShadow=false;fk.userData.t=fl/16;fk.userData.dyn=true;scene.add(fk);flecks.push(fk);}
    // 小木橋：花園裡那座是學和綾、寵物過溪走的；外圈沙土小路被溪切斷的地方也有一座
    bridges.push(addBridge(.36,1));var nf=flow.length-1;bridges.push(addBridge((nf-1+.46)/nf,1.25));
    // 小湖：溪水流進來；淺水泡沫邊、手繪沙岸、立體缺口荷葉＋多瓣粉紅荷花、蘆葦香蒲、迷你木頭小碼頭、兩隻小鴨子
    var LK=polar(12.5,WF+.05),LR=3.4;lake={x:LK.x,z:LK.z,r:LR};
    var lw=new T.Mesh(new T.CircleGeometry(LR,48),waterMat);lw.rotation.x=-Math.PI/2;lw.position.set(LK.x,.02,LK.z);scene.add(lw);
    var lwRim=new T.Mesh(new T.RingGeometry(LR-.28,LR+.04,48),EM.waterFoam);lwRim.rotation.x=-Math.PI/2;lwRim.position.set(LK.x,.026,LK.z);scene.add(lwRim);
    var sand=new T.Mesh(new T.RingGeometry(LR-.05,LR+.82,48),EM.sand);sand.rotation.x=-Math.PI/2;sand.position.set(LK.x,.008,LK.z);sand.receiveShadow=true;scene.add(sand);
    var lakeG=new T.Group();lakeG.userData.still=true;scene.add(lakeG);
    // 立體缺口荷葉＋立體多瓣荷花
    for(var lp=0;lp<9;lp++){
      var la=lp*.72+.35,lr=.85+rnd(lp+150)*2.05,px=LK.x+Math.cos(la)*lr,pz=LK.z+Math.sin(la)*lr,ps=.28+rnd(lp+160)*.14;
      var pad=mesh(leafG('pad'),lp%2?'#75AC67':'#86BC75',px,.04,pz);pad.scale.set(ps,ps,ps);pad.rotation.y=la+lp;pad.castShadow=false;lakeG.add(pad);
      if(lp%3===0){
        var lot=new T.Group();lot.position.set(px,.055,pz);
        for(var pt=0;pt<6;pt++){var pa2=pt*Math.PI/3,p0=mesh(petalG('cup'),pt%2?'#F8C8D4':'#F6B4C6',Math.sin(pa2)*.04,0,Math.cos(pa2)*.04);p0.scale.set(.15,.18,.15);p0.rotation.set(0,pa2,0);p0.rotateX(.95);p0.castShadow=false;lot.add(p0);}
        for(var pt2=0;pt2<5;pt2++){var pa3=pt2*Math.PI*2/5+.3,p1=mesh(petalG('cup'),'#FDE3EA',Math.sin(pa3)*.022,.02,Math.cos(pa3)*.022);p1.scale.set(.11,.14,.11);p1.rotation.set(0,pa3,0);p1.rotateX(.55);p1.castShadow=false;lot.add(p1);}
        var stc=mesh(ball(.045,1),'#F6D27A',0,.06,0);stc.castShadow=false;lot.add(stc);
        lakeG.add(lot);
      }
    }
    // 湖邊層次蘆葦、香蒲、水邊黃鳶尾與卵石（避開小碼頭與溪水入口）
    var pierA=WF+Math.PI-.35;
    for(var rd=0;rd<18;rd++){
      var ra=rd*.34+1.85;
      if(Math.abs(angDiff(ra,pierA))<.42||Math.abs(angDiff(ra,WF+Math.PI))<.3)continue;
      var rp2=polar(LR+.16+rnd(rd+165)*.22,ra),rx=LK.x+rp2.x,rz=LK.z+rp2.z,rh=.68+rnd(rd+170)*.52;
      var stalk=mesh(cyl(.016,.024,rh,4),rd%3?'#689C58':'#7BB169',rx,rh/2,rz);stalk.rotation.z=(rnd(rd+175)-.5)*.16;stalk.castShadow=false;lakeG.add(stalk);
      if(rd%2){var ct=mesh(cyl(.04,.04,.19,6),'#845E45',rx+(rnd(rd+175)-.5)*.08,rh+.01,rz);ct.castShadow=false;lakeG.add(ct);}
      if(rd%4===0){var bl=mesh(leafG('blade'),'#7CB06A',rx,.04,rz);bl.scale.set(.38,.62,.38);bl.rotation.set(-1.05,ra+.4,0);bl.castShadow=false;lakeG.add(bl);}
      if(rd%5===1){var wf=mesh(blossom5G(),'#F6D27A',rx+.06,rh*.55,rz+.04);wf.scale.setScalar(.55);wf.castShadow=false;lakeG.add(wf);}
    }
    for(var ls=0;ls<8;ls++){
      var lsa=ls*.8+.2,lsp=polar(LR+.45+rnd(ls+185)*.25,lsa),lsr=mesh(new T.DodecahedronGeometry(.11+rnd(ls+190)*.09),ls%2?'#D5CEC6':'#BEB6AC',LK.x+lsp.x,.02,LK.z+lsp.z);
      lsr.scale.set(1.2,.52,1);lsr.castShadow=false;lakeG.add(lsr);
    }
    // 湖畔迷你手繪木頭小碼頭＋碼頭溫暖小吊燈（朝向花園一側，不擋小鴨子游水）
    var pp0=polar(LR-.1,pierA),pierG=new T.Group();
    pierG.position.set(LK.x+pp0.x,0,LK.z+pp0.z);pierG.rotation.y=-pierA;
    for(var ppk=0;ppk<5;ppk++)pierG.add(mesh(new T.BoxGeometry(.16,.045,.82),ppk%2?EM.woodLight:EM.woodMid,-.36+ppk*.18,.15,0));
    [-.36,.34].forEach(function(px2){[-.36,.36].forEach(function(pz2){pierG.add(mesh(cyl(.035,.04,.38,6),EM.woodDark,px2,.16,pz2));pierG.add(mesh(ball(.038,0),EM.woodLight,px2,.36,pz2));});});
    // 碼頭角柱上立起一盞暖黃小提燈（夜晚映照在湖畔超溫馨！）
    var pLanGlow=glowMat('#F5E8C8','#FFD56E');
    pierG.add(mesh(cyl(.03,.038,.92,6),EM.woodDark,.34,.52,.36));
    pierG.add(mesh(new T.BoxGeometry(.22,.03,.03),EM.woodDark,.25,.95,.36));
    var pBulb=new T.Mesh(cyl(.05,.042,.11,6),pLanGlow);pBulb.position.set(.16,.84,.36);pierG.add(pBulb);
    pierG.add(mesh(cone(.07,.05,6),'#594C43',.16,.91,.36));
    lakeG.add(pierG);
    pierG.updateMatrixWorld(true);
    var pLw=pBulb.getWorldPosition(new T.Vector3());halo(pLw.x,pLw.y,pLw.z,.95,'#FFE29C');
    // 碼頭旁停靠一艘迷你粉藍小木船（點它可搭船出發去玻璃海小島！）
    var bp0=polar(LR-1.05,pierA-.26),tb=new T.Group();
    tb.position.set(LK.x+bp0.x,.04,LK.z+bp0.z);tb.rotation.y=-pierA+.55;
    var tbHull=mesh(new T.SphereGeometry(.48,14,8,0,Math.PI*2,Math.PI*.48,Math.PI*.52),'#7FC9E0',0,.21,0);tbHull.scale.set(.82,.52,1.52);tb.add(tbHull);
    var tbRim=mesh(new T.TorusGeometry(.48,.038,6,18),'#F5E4C3',0,.21,0);tbRim.rotation.x=Math.PI/2;tbRim.scale.set(.82,1.5,1);tb.add(tbRim);
    tb.add(mesh(new T.BoxGeometry(.62,.04,.16),'#D4AA79',0,.15,0));
    var tbMast=mesh(cyl(.018,.022,.78,6),'#8A6343',0,.48,-.12);tb.add(tbMast);
    var tbSail=mesh(new T.ConeGeometry(.28,.56,3),'#FFF8EC',.12,.56,-.06);tbSail.scale.set(.25,1,1.1);tb.add(tbSail);
    var tbFlag=mesh(new T.BoxGeometry(.16,.09,.02),'#F48C9C',.08,.84,-.12);tb.add(tbFlag);
    tb.userData={dyn:true,bx:tb.position.x,bz:tb.position.z};
    travelHit=hit(.95,{travel:'island'});travelHit.position.set(0,.35,0);tb.add(travelHit);
    scene.add(tb);travelBoat=tb;
    for(var dk=0;dk<2;dk++){var duck=new T.Group(),bd=mesh(ball(.2,1),'#FFFFFF');bd.scale.set(1.25,.75,.95);duck.add(bd);[-1,1].forEach(function(sd){var wg=mesh(ball(.13,1),'#F3F0EA',-.02,.04,sd*.14);wg.scale.set(1.3,.6,.45);duck.add(wg);});duck.add(mesh(ball(.12,1),'#FFFFFF',.2,.17,0));var bk=mesh(cone(.045,.12,6),'#F2A15B',.33,.16,0);bk.rotation.z=-Math.PI/2;duck.add(bk);[-.05,.05].forEach(function(z){duck.add(mesh(ball(.018,0),'#3E3A39',.27,.21,z));});var tl=mesh(cone(.07,.14,5),'#FFFFFF',-.25,.08,0);tl.rotation.z=Math.PI/2+.5;duck.add(tl);duck.userData={a:dk*Math.PI,r:1.6+dk*.6,s:dk?-.12:.15};scene.add(bake(duck));ducks.push(duck);
      for(var dr=0;dr<2;dr++){var rp=new T.Mesh(new T.RingGeometry(.16,.215,24),new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.38,depthWrite:false}));rp.rotation.x=-Math.PI/2;rp.position.y=.028;rp.userData={dyn:true,duck:duck,ph:dr*.5+dk*.25};scene.add(rp);duckRipples.push(rp);}
    }
    // 可愛毛絨絨黃色小鴨寶寶緊跟在第一隻白鴨後面划水！
    var dkl=new T.Group(),dbd=mesh(ball(.11,1),'#FFE066');dbd.scale.set(1.2,.8,.95);dkl.add(dbd);dkl.add(mesh(ball(.072,1),'#FFE67A',.11,.1,0));
    var dbk=mesh(cone(.026,.065,5),'#F29A4B',.185,.095,0);dbk.rotation.z=-Math.PI/2;dkl.add(dbk);
    [-.03,.03].forEach(function(z){dkl.add(mesh(ball(.012,0),'#3E3A39',.15,.12,z));});
    dkl.userData={a:-.32,r:1.6,s:.15,baby:true};scene.add(bake(dkl));ducks.push(dkl);
    // 湖面下悠游的 3 條紅白與金黃小錦鯉（透出半透明湖水超療癒！）
    [['#F2684B','#FFFFFF',1.05,.24,0],['#F7B948','#FFF4CC',1.85,-.19,2.1],['#E85A50','#FFFDF8',2.45,.16,4.2]].forEach(function(kf){
      var kg=new T.Group();
      var kbd=mesh(ball(.11,1),kf[0]);kbd.scale.set(1.85,.45,.62);kbd.castShadow=false;kg.add(kbd);
      var ksp=mesh(ball(.07,1),kf[1],.04,.02,0);ksp.scale.set(1.1,.45,.68);ksp.castShadow=false;kg.add(ksp);
      var ktl=mesh(cone(.07,.16,4),kf[0],-.22,0,0);ktl.rotation.z=-Math.PI/2;ktl.scale.set(1,1,.35);ktl.castShadow=false;kg.add(ktl);
      kg.userData={dyn:true,a:kf[4],r:kf[2],s:kf[3],tail:ktl};
      scene.add(kg);koiFish.push(kg);
    });
    // 隨風輕搖的立體草叢（單一 InstancedMesh 批次繪製）
    // 保留柔和手繪水彩草地底紋（不放雜亂立體細草，讓中央花園花圃與角色更清爽）
    // 草地上的立體五瓣小花簇、溪邊卵石與嫩草叢
    var flG=new T.Group();flG.userData.still=true;scene.add(flG);
    for(var j=0;j<50;j++){
      var b=j*2.39996,rr2=4.3+rnd(j+40)*4.0,fp=polar(rr2,b);
      if(Math.hypot(fp.x-pond.x,fp.z-pond.z)<1.0||inArea(fp.x,fp.z,.1))continue;
      var near=flow.some(function(q){return Math.hypot(q.x-fp.x,q.z-fp.z)<.55;});if(near)continue;
      var fCol=['#FFFFFF','#F8C8D4','#F6D27A','#B9A6DE','#F4B6A4'][j%5],fSc=.52+rnd(j+55)*.26;
      var fo=mesh(blossom5G(),fCol,fp.x,.045,fp.z);fo.scale.setScalar(fSc);fo.rotation.y=b;fo.castShadow=false;flG.add(fo);
      var fc=mesh(ball(fSc*.03,0),'#FFE07A',fp.x,.055,fp.z);fc.castShadow=false;flG.add(fc);
      if(j%2===0){var lv=mesh(leafG('arch'),'#7FB36E',fp.x,.015,fp.z);lv.scale.setScalar(.18);lv.rotation.set(.3,b+1.2,0);lv.castShadow=false;flG.add(lv);}
    }
    for(var k=0;k<24;k++){
      var t0=.05+k*.04,q=along(t0),side=k%2?1:-1,nb=along(Math.min(.999,t0+.01)),tx=nb.x-q.x,tz=nb.z-q.z,l=Math.hypot(tx,tz)||1;
      var sx2=q.x-tz/l*(.46+rnd(k+61)*.1)*side,sz2=q.z+tx/l*(.46+rnd(k+61)*.1)*side;
      var rs=mesh(new T.DodecahedronGeometry(.09+rnd(k+60)*.11),k%3===0?'#CFC8C0':k%3===1?'#BDB5AB':'#9BB488',sx2,.03,sz2);rs.scale.set(1.18,.56,1);rs.castShadow=false;flG.add(rs);
      if(k%2){var gr=mesh(leafG('blade'),'#77AA74',sx2-tz/l*.14*side,.02,sz2+tx/l*.14*side);gr.scale.set(.24,.38,.24);gr.rotation.set(-1.15,k*1.3,0);gr.castShadow=false;flG.add(gr);}
      if(k%3===1){var sfl=mesh(blossom5G(),k%2?'#A6D4F4':'#F6D87A',sx2-tz/l*.18*side,.08,sz2+tx/l*.18*side);sfl.scale.setScalar(.46);sfl.castShadow=false;flG.add(sfl);}
    }
    // 遠方的連綿水彩繪本山脈（雙層連續起伏山脊＋河谷正中央的四季繪本富士山＋漂浮山腰柔雲）
    var mtG=new T.Group();mtG.userData.still=true;scene.add(mtG);
    mtG.add(makeMountainRing(74,94,8,29,96,1.3,EM.mtFar,true));
    mtG.add(makeMountainRing(48,64,2.8,10.5,84,3.7,EM.mtNear,false));
    fuji=makeFuji();scene.add(fuji);
    fujiClouds=new T.Group();fujiClouds.position.copy(fuji.position);fujiClouds.userData.dyn=true;scene.add(fujiClouds);
    [[18,9.2,10,1.45],[-16,11.6,12,1.25],[4,7.4,19,1.1]].forEach(function(fc,fi){
      var fcg=new T.Group();fcg.position.set(fc[0],fc[1],fc[2]);fcg.userData={bx:fc[0],by:fc[1],bz:fc[2],ph:fi*2.1};
      [[0,0,0,2.8],[2.4,-.2,.2,2.1],[-2.3,-.15,-.1,2.2],[1.1,.7,0,1.6],[-1.2,.6,.1,1.5]].forEach(function(q){
        var cm=new T.Mesh(new T.SphereGeometry(q[3],12,8),EM.cloud);cm.position.set(q[0],q[1],q[2]);cm.scale.set(1.55,.46,.9);fcg.add(cm);
      });
      fcg.scale.setScalar(fc[3]);fcg.rotation.y=-FUJI_A+Math.PI/2;fujiClouds.add(fcg);
    });
    // 鄉村小景座標（避開小山丘，確保木屋和風車穩穩站在草坡上不被埋住）
    var lmSpots=[polar(35,-2.26),polar(33,-1.72),polar(36,.32),polar(38,1.48)];
    // 草原上起伏的柔和水彩草丘
    for(var hl=0;hl<18;hl++){
      var ha=hl/18*Math.PI*2+rnd(hl+200)*.24;
      if(Math.abs(angDiff(ha,AREA_A+.04))<.36)continue;
      var hr=28+rnd(hl+210)*20,hs=7.2+rnd(hl+220)*7.5,hp=polar(hr,ha);
      if(lmSpots.some(function(lp3){return Math.hypot(lp3.x-hp.x,lp3.z-hp.z)<hs*.95;}))continue;
      var hm=new T.Mesh(new T.SphereGeometry(1,20,12),EM.hill);hm.position.set(hp.x,-hs*.12,hp.z);
      hm.scale.set(hs*1.45,hs*.22,hs*1.02);hm.rotation.y=ha;hm.castShadow=hm.receiveShadow=false;mtG.add(hm);
    }
    // 遠方草原上的樹：精簡為 26 棵並退至遠處草坡（至少離主花園與新土地外緣 23.5m 以上、彼此間隔 >= 6.5m），保留大片開闊草地讓自己種的森林成為主角
    var nT=26,dmy=new T.Object3D(),col=new T.Color(),trI=new T.InstancedMesh(bgTrunkGeo(),EM.bgTrunk,nT),crI=new T.InstancedMesh(bgCrownGeo(),EM.bgLeaf,nT*3),cnI=new T.InstancedMesh(bgPineTierGeo(),EM.bgPine,nT*4),nt=0,nc=0,nk=0,rtIdx=0,bgPts=[];
    crTreeIdx=[];
    function inst(m,i,x,y,z,sx,sy,sz,c){dmy.position.set(x,y,z);dmy.scale.set(sx,sy,sz);dmy.rotation.set(0,rnd(i+77)*6,0);dmy.updateMatrix();m.setMatrixAt(i,dmy.matrix);if(c)m.setColorAt(i,col.set(c));}
    for(var ti=0;ti<nT*12&&nt<nT;ti++){
      var tr=23.5+rnd(ti+300)*26,ta=rnd(ti+310)*Math.PI*2,tp=polar(tr,ta);
      if(Math.hypot(tp.x-lake.x,tp.z-lake.z)<lake.r+4.2||onLand(tp.x,tp.z,5.2))continue;
      if(lmSpots.some(function(lp3){return Math.hypot(lp3.x-tp.x,lp3.z-tp.z)<5.5;}))continue;
      if(bgPts.some(function(bp0){return Math.hypot(bp0.x-tp.x,bp0.z-tp.z)<6.5;}))continue;
      if(Math.abs(angDiff(ta,AREA_A+.04))<.36)continue;
      bgPts.push(tp);
      var pine=rnd(ti+320)<.38,th=pine?.95:1.25+rnd(ti+330)*.65,ts=.85+rnd(ti+340)*.52;
      inst(trI,nt++,tp.x,th*ts/2,tp.z,ts,th*ts,ts);
      if(pine){
        [[1.36,1.3,.48],[1.1,1.16,1.12],[.84,1.02,1.72],[.56,.86,2.24]].forEach(function(c2,k){
          inst(cnI,nk++,tp.x,(th+c2[2])*ts,tp.z,c2[0]*ts,c2[1]*ts,c2[0]*ts,['#649972','#71A87F','#7FB58C','#8EC299'][k]);
        });
      }else{
        var baseC=['#8CC082','#A0CC92','#7CB078','#ABD294'][ti%4];
        var hiC=mix3(baseC,'#E2F2CE',.26),loC=shade3(baseC,.9);
        var a0=rnd(ti+350)*6.28,dx1=Math.cos(a0)*.48*ts,dz1=Math.sin(a0)*.48*ts;
        inst(crI,nc++,tp.x,(th+.82)*ts,tp.z,1.22*ts,.98*ts,1.22*ts,baseC);crTreeIdx.push(rtIdx);
        inst(crI,nc++,tp.x+dx1,(th+.44)*ts,tp.z+dz1,.86*ts,.72*ts,.86*ts,loC);crTreeIdx.push(rtIdx);
        inst(crI,nc++,tp.x-dx1*.65,(th+1.16)*ts,tp.z-dz1*.65,.8*ts,.66*ts,.8*ts,hiC);crTreeIdx.push(rtIdx);
        rtIdx++;
      }
    }
    trI.count=nt;crI.count=nc;cnI.count=nk;crI0=crI;crN=nc;crBase=[];for(var ci=0;ci<nc;ci++){var cb=new T.Color();crI.getColorAt(ci,cb);crBase.push(cb);}[trI,crI,cnI].forEach(function(m){m.castShadow=m.receiveShadow=false;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;scene.add(m);});
    // 小路外面精簡為 12 叢零星小灌木點綴，維持開闊清爽不雜亂
    var buG=new T.Group();buG.userData.still=true;scene.add(buG);
    var bushGeo=bgCrownGeo();
    for(var bu=0;bu<12;bu++){
      var ba=bu*.52+rnd(bu+400)*.22,bp=polar(ISL+2.4+rnd(bu+410)*2.6,ba);
      if(Math.hypot(bp.x-lake.x,bp.z-lake.z)<lake.r+1.6||onLand(bp.x,bp.z,1.8))continue;
      var bs0=.32+rnd(bu+420)*.22,mA=[EM.thLeaf2,EM.thLeaf3,EM.thLeaf1][bu%3],mB=[EM.thLeaf3,EM.thLeaf2,EM.thLeaf2][bu%3];
      var b1=mesh(bushGeo,mA,bp.x,bs0*.52,bp.z);b1.scale.set(bs0*1.15,bs0*.78,bs0*1.1);b1.castShadow=false;buG.add(b1);
      var b2=mesh(bushGeo,mB,bp.x+Math.cos(ba+1.2)*bs0*.75,bs0*.4,bp.z+Math.sin(ba+1.2)*bs0*.75);b2.scale.set(bs0*.84,bs0*.58,bs0*.8);b2.castShadow=false;buG.add(b2);
      var b3=mesh(bushGeo,EM.thLeaf1,bp.x-Math.cos(ba+.4)*bs0*.65,bs0*.36,bp.z-Math.sin(ba+.4)*bs0*.65);b3.scale.set(bs0*.72,bs0*.48,bs0*.72);b3.castShadow=false;buG.add(b3);
      if(bu%3===0){
        for(var bf=0;bf<2;bf++){var fb=mesh(blossom5G(),['#F8C8D4','#F6D27A','#FFFFFF'][(bu+bf)%3],bp.x+(bf?.16:-.12),bs0*1.08,bp.z+(bf?-.08:.12));fb.scale.setScalar(.55);fb.castShadow=false;buG.add(fb);}
      }
      if(bu%5===2){var rk=mesh(new T.DodecahedronGeometry(.18+rnd(bu+440)*.1),EM.stone,bp.x-Math.sin(ba)*.45,.06,bp.z+Math.cos(ba)*.45);rk.scale.set(1.25,.58,1.05);rk.castShadow=false;buG.add(rk);}
    }
    // 遠方山坡上的繪本鄉村小景（手繪抹灰牆、石砌基座、紅瓦屋頂、緩緩轉動小風車、夜晚遠方溫暖窗光！）
    var bgG=new T.Group();bgG.userData.still=true;scene.add(bgG);
    var bgWinGlow=glowMat('#A2C8D8','#FFD87A');
    function addDistantCottage(ang,dist,sc0){
      var cp=polar(dist,ang),cg=new T.Group();cg.position.set(cp.x,0,cp.z);cg.rotation.y=Math.atan2(-Math.cos(ang),-Math.sin(ang));cg.scale.setScalar(sc0);
      var wall=mesh(new T.BoxGeometry(2.4,1.6,1.8),EM.plaster,0,.8,0);wall.castShadow=wall.receiveShadow=false;cg.add(wall);
      var base=mesh(new T.BoxGeometry(2.5,.34,1.9),EM.stone,0,.17,0);base.castShadow=base.receiveShadow=false;cg.add(base);
      var rf=mesh(gableGeo(2.86,1.28,2.3),EM.shingle,0,1.6,0);rf.castShadow=rf.receiveShadow=false;cg.add(rf);
      var ch=mesh(new T.BoxGeometry(.34,.95,.34),EM.stone,.75,2.35,-.35);ch.castShadow=ch.receiveShadow=false;cg.add(ch);
      [-.58,.58].forEach(function(wx2){
        var wf2=mesh(new T.BoxGeometry(.5,.52,.05),'#FFF4DC',wx2,.94,.91);wf2.castShadow=false;cg.add(wf2);
        var w0=new T.Mesh(new T.BoxGeometry(.4,.42,.06),bgWinGlow);w0.position.set(wx2,.94,.92);cg.add(w0);
      });
      var dr=mesh(new T.BoxGeometry(.44,.82,.06),EM.woodDark,0,.41,.92);dr.castShadow=dr.receiveShadow=false;cg.add(dr);
      bgG.add(cg);
      cg.updateMatrixWorld(true);
      var cw=cg.localToWorld(new T.Vector3(0,.95,1.05));halo(cw.x,cw.y,cw.z,2.4,'#FFE094');
    }
    addDistantCottage(-2.26,35,1.18);
    addDistantCottage(.32,36,1.12);
    addDistantCottage(1.48,38,1.08);
    // 遠坡上的童話小風車（面向花園，手繪抹灰與石磚塔身＋紅瓦尖帽，葉片緩慢轉動）
    var wmAng=-1.72,wmP=polar(33,wmAng),wmRot=Math.atan2(-Math.cos(wmAng),-Math.sin(wmAng)),wmG=new T.Group();
    wmG.position.set(wmP.x,0,wmP.z);wmG.rotation.y=wmRot;
    var wmBody=mesh(cyl(.95,1.55,4.2,12),EM.plaster,0,2.1,0);wmBody.castShadow=wmBody.receiveShadow=false;wmG.add(wmBody);
    var wmBase=mesh(cyl(1.58,1.72,.88,12),EM.stone,0,.44,0);wmBase.castShadow=wmBase.receiveShadow=false;wmG.add(wmBase);
    var wmCap=mesh(cone(1.25,1.48,12),EM.shingle,0,4.85,0);wmCap.castShadow=wmCap.receiveShadow=false;wmG.add(wmCap);
    var wmWin=new T.Mesh(new T.BoxGeometry(.44,.54,.08),bgWinGlow);wmWin.position.set(0,2.25,1.25);wmG.add(wmWin);
    var wmDr=mesh(new T.BoxGeometry(.55,.95,.08),EM.woodDark,0,.5,1.62);wmDr.castShadow=wmDr.receiveShadow=false;wmG.add(wmDr);
    bgG.add(wmG);
    wmG.updateMatrixWorld(true);
    var wmLw=wmG.localToWorld(new T.Vector3(0,2.25,1.4));halo(wmLw.x,wmLw.y,wmLw.z,2.2,'#FFE094');
    var wmBlades=new T.Group();
    wmBlades.position.set(wmP.x+Math.sin(wmRot)*1.12,3.85,wmP.z+Math.cos(wmRot)*1.12);
    wmBlades.rotation.y=wmRot;wmBlades.userData.dyn=true;
    wmBlades.add(mesh(ball(.24,1),EM.woodDark,0,0,0));
    for(var wb=0;wb<4;wb++){
      var wg=new T.Group();wg.rotation.z=wb*Math.PI/2+.3;
      var spar=mesh(new T.BoxGeometry(.12,2.55,.08),EM.woodDark,0,1.3,0);spar.castShadow=spar.receiveShadow=false;wg.add(spar);
      var sail=mesh(new T.BoxGeometry(.58,1.95,.04),'#FAF1DC',.26,1.55,.03);sail.castShadow=sail.receiveShadow=false;wg.add(sail);
      wmBlades.add(wg);
    }
    scene.add(bake(wmBlades));bgSpinners.push(wmBlades);
    // 遠處幾段田園木柵欄與金黃草捲
    [[-1.96,26],[-.48,27],[1.05,29]].forEach(function(fn){
      var fp3=polar(fn[1],fn[0]),fg=new T.Group();fg.position.set(fp3.x,0,fp3.z);fg.rotation.y=Math.atan2(-Math.cos(fn[0]),-Math.sin(fn[0]));
      for(var p=0;p<4;p++){var po=mesh(cyl(.06,.07,.75,5),EM.woodDark,-1.5+p*1.0,.37,0);po.castShadow=po.receiveShadow=false;fg.add(po);}
      [.26,.54].forEach(function(ry){var rl=mesh(new T.BoxGeometry(3.2,.07,.05),EM.woodMid,0,ry,0);rl.castShadow=rl.receiveShadow=false;fg.add(rl);});
      var hay=mesh(cyl(.48,.48,.85,10),'#E5C272',2.2,.44,-.35);hay.rotation.z=Math.PI/2;hay.castShadow=hay.receiveShadow=false;fg.add(hay);
      bgG.add(fg);
    });
    // 草地繪本微景小道具：小紅白蘑菇叢、苔石小花園燈籠（夜晚暖光）、年輪小木樁與低矮木柵欄
    var mpG=new T.Group();mpG.userData.still=true;scene.add(mpG);
    var slanGlow=glowMat('#F4E8CC','#FFD670');
    // 5 處可愛小蘑菇叢（點綴在溪邊與小路旁，避開土塊與遊樂區）
    [[polar(5.35,-1.55),1],[polar(6.85,1.02),.9],[polar(8.35,2.78),1.05],[polar(8.45,-.82),.88],[polar(5.85,3.05),.92]].forEach(function(m0,mi){
      var p=m0[0],s=m0[1];
      [[0,0,1],[.14,.09,.68],[-.11,.12,.58]].forEach(function(q,qi){
        var sc=s*q[2],mx=p.x+q[0],mz=p.z+q[1];
        mpG.add(mesh(cyl(.022*sc,.032*sc,.13*sc,6),'#FAF0DC',mx,.065*sc,mz));
        var cap=mesh(new T.SphereGeometry(.078*sc,10,8,0,Math.PI*2,0,Math.PI*.6),qi===1?'#F2B872':'#DE695A',mx,.115*sc,mz);
        cap.scale.set(1.12,.76,1.12);cap.castShadow=false;mpG.add(cap);
        if(qi!==1){
          var d1=mesh(ball(.015*sc,0),'#FFFCF6',mx+.032*sc,.152*sc,mz+.02*sc);d1.castShadow=false;mpG.add(d1);
          var d2=mesh(ball(.013*sc,0),'#FFFCF6',mx-.03*sc,.142*sc,mz-.02*sc);d2.castShadow=false;mpG.add(d2);
        }
      });
    });
    // 2 座小路邊的繪本苔石小燈籠（夜晚溫柔發光！）
    [polar(ISL+1.15,2.02),polar(ISL+1.15,-.52)].forEach(function(lp){
      var lg=new T.Group();lg.position.set(lp.x,0,lp.z);
      lg.add(mesh(cyl(.18,.22,.14,6),EM.stone,0,.07,0));
      lg.add(mesh(cyl(.08,.1,.32,6),EM.stone,0,.28,0));
      lg.add(mesh(cyl(.17,.14,.07,6),EM.stone,0,.46,0));
      var core=new T.Mesh(cyl(.085,.085,.15,6),slanGlow);core.position.set(0,.56,0);lg.add(core);
      lg.add(mesh(cone(.23,.15,6),EM.stone,0,.7,0));
      lg.add(mesh(ball(.045,1),EM.stone,0,.79,0));
      mpG.add(lg);
      halo(lp.x,.56,lp.z,.92,'#FFE29C');
    });
    // 3 座小路外緣的年輪小木樁（上面開著一朵小花）
    [polar(ISL+1.55,.68),polar(ISL+1.48,3.62),polar(ISL+1.62,-1.32)].forEach(function(sp,si){
      var h=.24+si*.05;
      mpG.add(mesh(cyl(.17,.21,h,9),EM.bark,sp.x,h/2,sp.z));
      mpG.add(mesh(cyl(.155,.155,.02,9),'#E8CCA0',sp.x,h+.005,sp.z));
      var fl=mesh(blossom5G(),['#F8C8D4','#F6D27A','#FFFFFF'][si],sp.x+.05,h+.035,sp.z-.03);fl.scale.setScalar(.58);fl.castShadow=false;mpG.add(fl);
    });
    // 中央花園牌子旁的溫馨園藝小角落（復古薄荷綠灑水壺＋疊放紅陶花盆＋種子木箱）
    var gnP=polar(5.42,CS_A-.26),gnG=new T.Group();gnG.position.set(gnP.x,0,gnP.z);gnG.rotation.y=-.45;
    // 種子小木箱＋嫩綠小苗
    gnG.add(mesh(new T.BoxGeometry(.42,.18,.28),EM.woodLight,0,.09,0));
    gnG.add(mesh(new T.BoxGeometry(.36,.04,.22),'#7A5641',0,.17,0));
    [-.09,.08].forEach(function(sx){var sp=mesh(leafG('heart'),'#7FB86E',sx,.22,0);sp.scale.setScalar(.18);sp.rotation.set(.4,sx*8,0);sp.castShadow=false;gnG.add(sp);});
    // 復古薄荷綠灑水壺
    var wcG=new T.Group();wcG.position.set(.36,0,.06);wcG.rotation.y=.55;
    wcG.add(mesh(cyl(.1,.12,.2,12),'#8BC8B4',0,.1,0));
    var wcSp=mesh(cyl(.016,.026,.24,6),'#8BC8B4',.14,.14,0);wcSp.rotation.z=-.85;wcG.add(wcSp);
    wcG.add(mesh(cyl(.038,.02,.04,8),'#E5BA57',.24,.22,0));
    var wcHd=mesh(new T.TorusGeometry(.085,.014,6,12,Math.PI*1.3),'#75B29E',-.09,.12,0);wcHd.rotation.z=1.1;wcG.add(wcHd);
    gnG.add(wcG);
    // 兩個小紅陶盆（一正一斜靠）
    gnG.add(mesh(cyl(.1,.075,.15,10),EM.terracotta,-.32,.075,.04));
    gnG.add(mesh(cyl(.11,.102,.032,10),EM.terracotta,-.32,.148,.04));
    var tp2=mesh(cyl(.085,.065,.13,10),EM.terracotta,-.22,.055,.2);tp2.rotation.z=1.15;tp2.rotation.y=.4;gnG.add(tp2);
    mpG.add(gnG);
    // 森林可以放的位置：兩圈，避開泉水池、溪水出口、樹屋，還有新土地的路口（學和綾從那裡走出去）
    [[7.15,22,0],[7.95,26,.12]].forEach(function(rg){for(var i=0;i<rg[1];i++){var fa=i/rg[1]*Math.PI*2+rg[2]+.05;var sp0=polar(rg[0],fa);if(Math.hypot(sp0.x-pond.x,sp0.z-pond.z)<1.5||inArea(sp0.x,sp0.z,.45)||Math.abs(angDiff(fa,WF))<.2||Math.abs(angDiff(fa,TH_A))<.5||LAND_IDS.some(function(id){return Math.abs(angDiff(fa,LAND_GEO[id].a))<.2;}))continue;spots.push({r:rg[0],a:fa});}});
    addLands();addCenterSign();
    // 土：柔和落地接觸陰影＋雙色圓木圍邊＋編織麻繩環＋鬆軟顆粒花圃土丘（中間十二塊＋每塊新土地三塊）
    var soilMoundG=new T.SphereGeometry(.68,20,12,0,Math.PI*2,0,Math.PI*.56);
    var logPegG=new T.CapsuleGeometry(.068,.15,4,8);
    var plotShadowMat=new T.MeshBasicMaterial({map:EM.contactTex,transparent:true,opacity:.72,depthWrite:false});
    var twineMat=new T.MeshStandardMaterial({color:'#D9BE8F',roughness:.92,metalness:0});
    PLOT.forEach(function(p,i){
      var base=new T.Group();base.position.set(p[0],0,p[1]);scene.add(base);
      var shDisc=new T.Mesh(new T.PlaneGeometry(1.88,1.88),plotShadowMat);shDisc.rotation.x=-Math.PI/2;shDisc.position.y=.003;base.add(shDisc);
      var smat=EM.soil.clone();
      var soil=new T.Mesh(soilMoundG,smat);soil.scale.set(1.06,.3,1.06);soil.position.set(0,.02,0);soil.receiveShadow=true;soil.castShadow=false;base.add(soil);
      // 一圈溫馨可愛的雙色圓木花圃圍邊＋麻繩綁圈＋偶爾冒出的小三葉草與苔石
      var rimG=new T.Group();
      for(var lp0=0;lp0<16;lp0++){
        var la0=lp0/16*Math.PI*2,lr0=.72+(lp0%2?.01:-.01);
        var peg=new T.Mesh(logPegG,lp0%3===0?EM.woodLight:EM.plotWood);
        peg.position.set(Math.cos(la0)*lr0,.095+(rnd(i*20+lp0)-.5)*.024,Math.sin(la0)*lr0);
        peg.rotation.set((rnd(i*20+lp0+3)-.5)*.08,la0,(rnd(i*20+lp0+7)-.5)*.08);
        peg.castShadow=true;peg.receiveShadow=true;rimG.add(peg);
      }
      var twine=new T.Mesh(new T.TorusGeometry(.745,.018,6,28),twineMat);twine.rotation.x=Math.PI/2;twine.position.y=.105;rimG.add(twine);
      for(var mc0=0;mc0<3;mc0++){
        var ma0=rnd(i*31+mc0)*Math.PI*2;
        var stp=mesh(new T.DodecahedronGeometry(.065),mc0%2?'#C9C2B8':'#9BB488',Math.cos(ma0)*.82,.025,Math.sin(ma0)*.82);
        stp.scale.set(1.2,.52,1);stp.castShadow=false;rimG.add(stp);
      }
      bake(rimG);base.add(rimG);
      var coll=new T.Mesh(cyl(.95,.95,3.4,8),hitMat);coll.position.y=1.6;coll.visible=false;coll.userData={slot:i};base.add(coll);
      var lab=label(320,120,2.35,.885);lab.position.set(p[0],.6,p[1]);lab.layers.set(1);scene.add(lab);
      var pg=new T.Group();pg.position.y=.17;base.add(pg);
      base.visible=lab.visible=false;
      plots.push({i:i,x:p[0],z:p[1],base:base,holder:pg,coll:coll,lab:lab,key:'',id:null,stage:-1,top:.3,pop:1,sc:1,spk:[],on:false,grow:1,pest:null,soil:smat,wet:0,wetT:0});
    });
    // 雲：柔光底平膨頂的吉卜力繪本積雲，繞著天空慢慢飄
    cloudMat=EM.cloud;
    clouds=new T.Group();
    for(var c=0;c<14;c++){
      var cg=new T.Group(),ca=c/14*Math.PI*2+rnd(c)*.38,cr=56+rnd(c+20)*26;
      [[0,.12,0,1.02],[.88,-.06,.08,.76],[-.9,-.04,.05,.78],[.28,.48,-.12,.72],[-.38,.36,.14,.66],[1.48,-.14,-.05,.54],[-1.48,-.12,-.06,.56]].forEach(function(q2){
        var m=new T.Mesh(new T.SphereGeometry(q2[3],14,10),cloudMat);m.position.set(q2[0],q2[1],q2[2]);m.scale.set(1.16,.72,1.02);cg.add(m);
      });
      cg.position.set(Math.cos(ca)*cr,11.5+rnd(c+5)*7.5,Math.sin(ca)*cr);cg.rotation.y=-ca;cg.scale.setScalar(2.6+rnd(c+1)*2.2);clouds.add(bake(cg));
    }
    scene.add(clouds);
    dropMat=new T.MeshBasicMaterial({color:'#7FC4E4'});
    // 星星（暖金、純白、淺藍微色差星空）、螢火蟲（晚上才看得到）
    var sp=[],sc2=[],stCols=[new T.Color('#FFF4D6'),new T.Color('#FFFFFF'),new T.Color('#DDEEFF'),new T.Color('#FFE4B5')];
    for(var k3=0;k3<460;k3++){
      var u=rnd(k3+100)*Math.PI*2,v=.07+rnd(k3+700)*.9,R0=92;
      sp.push(Math.cos(u)*Math.cos(v)*R0,Math.sin(v)*R0-6,Math.sin(u)*Math.cos(v)*R0);
      var cc0=stCols[k3%4];sc2.push(cc0.r,cc0.g,cc0.b);
    }
    var sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));sg.setAttribute('color',new T.Float32BufferAttribute(sc2,3));
    stars=new T.Points(sg,new T.PointsMaterial({vertexColors:true,size:.72,transparent:true,opacity:0,depthWrite:false,fog:false}));scene.add(stars);
    for(var f=0;f<28;f++){var fm=new T.Sprite(new T.SpriteMaterial({map:EM.moteTex,color:'#FFF3A2',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));fm.scale.setScalar(.26);fm.userData={a:rnd(f)*6.28,r:1.5+rnd(f+3)*5.5,y:.5+rnd(f+6)*1.6,s:.28+rnd(f+8)*.48,dyn:true};scene.add(fm);flies.push(fm);}
    // 日間與傍晚在花園上空緩緩漂浮的吉卜力柔光微塵（陽光花粉光點！）
    for(var smi=0;smi<22;smi++){var smS=new T.Sprite(new T.SpriteMaterial({map:EM.moteTex,color:'#FFF7D6',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));smS.scale.setScalar(.18+rnd(smi+91)*.16);smS.userData={a:rnd(smi+11)*6.28,r:1.0+rnd(smi+21)*7.8,y:.85+rnd(smi+31)*3.4,s:.12+rnd(smi+41)*.18,ph:rnd(smi+51)*6.28,dyn:true};scene.add(smS);sunMotes.push(smS);}
    // 遠空柔和粉彩小彩虹（春夏晴朗白天悄悄掛在遠山上方）
    skyBow=new T.Group();skyBow.userData.dyn=true;
    var rbA=-1.78,rbP=polar(94,rbA);
    skyBow.position.set(rbP.x,5.5,rbP.z);skyBow.rotation.y=Math.atan2(-rbP.x,-rbP.z);
    ['#F6A9BE','#FCD19C','#FAF0A6','#B2E3BA','#A8D4F4'].forEach(function(col,ri){
      var r0=34-ri*1.3,r1=r0+1.34;
      var rm=new T.Mesh(new T.RingGeometry(r0,r1,44,1,0,Math.PI),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false,fog:false}));
      skyBow.add(rm);
    });
    skyBow.visible=false;scene.add(skyBow);
    // 吉卜力陽光樹影光斑（晴天白天／傍晚在樹屋周邊與草地溫柔閃爍呼吸）
    var thC0=polar(TH_R,TH_A);
    [
      [thC0.x+.8,thC0.z+1.2,1.65],[thC0.x-1.2,thC0.z+.6,1.35],[thC0.x+1.9,thC0.z-.9,1.25],
      [-2.8,3.6,1.5],[2.4,4.2,1.4],[-4.2,-2.4,1.35],[3.5,-3.6,1.45],[0.4,5.4,1.25],[-1.5,-4.8,1.3]
    ].forEach(function(sp0,si){
      var pm=new T.Mesh(new T.PlaneGeometry(sp0[2]*2,sp0[2]*2),new T.MeshBasicMaterial({map:EM.moteTex,color:'#FFF1B8',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
      pm.rotation.x=-Math.PI/2;pm.position.set(sp0[0],.028,sp0[1]);
      pm.userData={dyn:true,bx:sp0[0],bz:sp0[1],s:sp0[2],ph:si*1.15};
      scene.add(pm);sunPatches.push(pm);
    });
    // 四季限定草地／湖畔生態細節（隨季節自動切換！）
    function makeSeasonGroup(key){var sg0=new T.Group();sg0.userData.dyn=true;sg0.visible=false;scene.add(sg0);seasonDeco[key]=sg0;return sg0;}
    // 🌸 春季：草地飄落櫻花瓣＋毛茸茸白色蒲公英＋隨風飄飛的白色小絨毛
    var spG=makeSeasonGroup('spring');
    var spCols=['#FAD2E0','#FFE4EE','#F5B9CE','#FFF8FA'];
    for(var spi=0;spi<38;spi++){
      var sa=spi*2.39996+.4,sr=2.1+rnd(spi+301)*6.4,sq=polar(sr,sa);
      if(inArea(sq.x,sq.z,.15))continue;
      var pt=new T.Mesh(new T.CircleGeometry(.075+rnd(spi+305)*.04,7),M(spCols[spi%4]));
      pt.rotation.set(-Math.PI/2+(rnd(spi+309)-.5)*.12,rnd(spi+311)*6.28,0);pt.scale.set(1.35,.78,1);
      pt.position.set(sq.x,.026+rnd(spi+313)*.006,sq.z);spG.add(pt);
    }
    var puffM=new T.MeshStandardMaterial({color:'#FFFFFF',transparent:true,opacity:.82,roughness:.95});
    for(var di=0;di<7;di++){
      var da=-1.8+di*.85,dr=5.6+rnd(di+321)*2.4,dq=polar(dr,da);
      if(inArea(dq.x,dq.z,.3)||Math.hypot(dq.x-pond.x,dq.z-pond.z)<1.2)continue;
      var dg=new T.Group();dg.position.set(dq.x,0,dq.z);
      dg.add(mesh(cyl(.012,.016,.38,5),'#7AB268',0,.19,0));
      var pf=new T.Mesh(ball(.095,1),puffM);pf.position.set(0,.41,0);dg.add(pf);
      dg.add(mesh(ball(.038,0),'#E8D59C',0,.4,0));
      spG.add(dg);
    }
    for(var dsi=0;dsi<10;dsi++){
      var dsS=new T.Sprite(new T.SpriteMaterial({map:EM.moteTex,color:'#FFFFFF',transparent:true,opacity:.78,depthWrite:false}));
      dsS.scale.setScalar(.18+rnd(dsi+341)*.1);
      dsS.userData={a:rnd(dsi+345)*6.28,r:1.5+rnd(dsi+349)*6.5,y:.5+rnd(dsi+351)*2.8,s:.18+rnd(dsi+355)*.2,ph:rnd(dsi+359)*6.28};
      spG.add(dsS);dandSeeds.push(dsS);
    }
    // ☀️ 夏季：鴨鴨湖盛開粉白睡蓮＋荷葉上圓滾滾小綠蛙（會不時輕輕跳一下！）
    var suG=makeSeasonGroup('summer');
    [[LK.x-.9,LK.z+1.1,.34,'#F9C6D6'],[LK.x+1.35,LK.z+.65,.3,'#FFFDF6'],[LK.x-.45,LK.z-1.55,.32,'#F8B8CE'],[LK.x+1.1,LK.z-1.2,.28,'#FFE8F0']].forEach(function(lp,lpi){
      var pad=new T.Mesh(new T.CircleGeometry(lp[2],14,0,Math.PI*1.82),M('#68A85B'));
      pad.rotation.x=-Math.PI/2;pad.rotation.z=lpi*1.5;pad.position.set(lp[0],.032,lp[1]);suG.add(pad);
      var lt=mesh(blossom5G(),lp[3],lp[0],.07,lp[1]);lt.scale.setScalar(.82);lt.castShadow=false;suG.add(lt);
      suG.add(mesh(ball(.045,0),'#FFE066',lp[0],.085,lp[1]));
    });
    var fpPad=new T.Mesh(new T.CircleGeometry(.34,14,0,Math.PI*1.85),M('#5FA052'));
    fpPad.rotation.x=-Math.PI/2;fpPad.position.set(LK.x-1.65,.034,LK.z-.35);suG.add(fpPad);
    var frG=new T.Group();frG.position.set(LK.x-1.65,.08,LK.z-.35);frG.rotation.y=.85;
    var fbd=mesh(ball(.1,1),'#76C262');fbd.scale.set(1.1,.78,1.2);frG.add(fbd);
    frG.add(mesh(ball(.08,1),'#D9F0B8',0,-.02,.04));
    [-.05,.05].forEach(function(ex){
      frG.add(mesh(ball(.034,0),'#76C262',ex,.07,.055));
      frG.add(mesh(ball(.02,0),'#FFF8C6',ex,.078,.072));
      frG.add(mesh(ball(.012,0),'#2C2623',ex,.078,.084));
    });
    frG.userData={by:.08,ph:0};suG.add(frG);frogObj=frG;
    // 🍁 秋季：草地暖紅金黃楓葉地毯＋樹屋旁紅白斑點小蘑菇與亮晶晶橡實
    var auG=makeSeasonGroup('autumn');
    var auCols=['#E26B48','#F2B849','#D4523C','#C9833C','#EE9A4E'];
    for(var aui=0;aui<44;aui++){
      var aa=aui*2.39996+.9,ar=2.0+rnd(aui+401)*6.6,aq=polar(ar,aa);
      if(inArea(aq.x,aq.z,.15))continue;
      var lf2=new T.Mesh(new T.CircleGeometry(.095+rnd(aui+405)*.045,5),M(auCols[aui%5]));
      lf2.rotation.set(-Math.PI/2+(rnd(aui+409)-.5)*.14,rnd(aui+411)*6.28,0);
      lf2.position.set(aq.x,.026+rnd(aui+413)*.006,aq.z);auG.add(lf2);
    }
    for(var msi=0;msi<6;msi++){
      var ma=TH_A+(msi-2.5)*.38,mr=TH_R+1.6+rnd(msi+421)*1.4,mq=polar(mr,ma);
      var mg=new T.Group();mg.position.set(mq.x,0,mq.z);
      mg.add(mesh(cyl(.026,.036,.12,6),'#FAF2E2',0,.06,0));
      var cap=mesh(new T.SphereGeometry(.095,10,6,0,Math.PI*2,0,Math.PI*.55),'#DD5446',0,.11,0);mg.add(cap);
      mg.add(mesh(ball(.018,0),'#FFFFFF',.04,.16,.04));mg.add(mesh(ball(.015,0),'#FFFFFF',-.04,.15,-.03));
      auG.add(mg);
    }
    // ❄️ 冬季：草地與小路邊緣柔和羽化薄雪光斑（自然水彩融雪感，不生硬！）
    var wiG=makeSeasonGroup('winter');
    var wiSoftM=new T.MeshBasicMaterial({map:EM.moteTex,color:'#F7FBFF',transparent:true,opacity:.62,depthWrite:false});
    for(var wii=0;wii<18;wii++){
      var wa=wii/18*Math.PI*2+rnd(wii+501)*.28,wr=6.8+rnd(wii+505)*2.6,wq=polar(wr,wa),ws=1.2+rnd(wii+509)*1.15;
      var drift0=new T.Mesh(new T.PlaneGeometry(ws*2.1,ws*1.45),wiSoftM);
      drift0.rotation.x=-Math.PI/2;drift0.rotation.z=wa+rnd(wii+513);drift0.position.set(wq.x,.024,wq.z);wiG.add(drift0);
    }
    sky();
  }
  // 天空：跟著現在幾點（清晨粉橘、白天柔藍、黃昏金橘、晚上星空深藍）
  var SKY=[[0,'#2A3563','#B4C6F0',.75,.95,'#141B3E'],[5,'#2E3968','#B4C6F0',.75,.95,'#182046'],[6.5,'#F6C9B4','#FFD9B0',1.1,1,'#7FA0D2'],[9,'#BFE3F2','#FFF4D6',1.65,1.12,'#62B0E6'],[16,'#BFE3F2','#FFF4D6',1.65,1.12,'#62B0E6'],[18,'#F3B28C','#FFB98A',1.2,1,'#6272B2'],[19.5,'#4F5F92','#C9B8F0',.85,.9,'#263262'],[21,'#2A3563','#B4C6F0',.75,.95,'#141B3E'],[24,'#2A3563','#B4C6F0',.75,.95,'#141B3E']];
  function sky(){
    var t=new Date(),fh=/[?&]time=night/.test(location.search)?21.5:/[?&]time=eve/.test(location.search)?17.8:/[?&]time=day/.test(location.search)?12.5:null;
    var h=fh!=null?fh:(t.getHours()+t.getMinutes()/60),i=1;hourNow=h;while(i<SKY.length-1&&h>=SKY[i][0])i++;
    var A=SKY[i-1],B=SKY[i],k=(h-A[0])/(B[0]-A[0]),bg=new T.Color(A[1]).lerp(new T.Color(B[1]),k),lc=new T.Color(A[2]).lerp(new T.Color(B[2]),k),topC=new T.Color(A[5]).lerp(new T.Color(B[5]),k);
    var wet=wx.w==='rain'||wx.w==='snow',nt0=h<5.5||h>19.5;
    if(wet){bg.lerp(new T.Color(nt0?'#252C3C':'#A9B3BB'),nt0?.3:.5);topC.lerp(new T.Color(nt0?'#181E2C':'#8A9AA6'),.55);}else if(wx.w==='cloudy'&&!nt0){bg.lerp(new T.Color('#CDD6DA'),.3);topC.lerp(new T.Color('#9AB2C4'),.35);}
    night=h<5.5||h>19.5?1:h<6.5?(6.5-h):h>18.5?(h-18.5):0;night=Math.max(0,Math.min(1,night));
    var eveGlow=Math.max(0,1-Math.abs(h-17.8)/1.8)+Math.max(0,1-Math.abs(h-6.4)/1.4);eveGlow=Math.min(1,eveGlow);
    var horC=bg.clone().lerp(new T.Color(eveGlow>.25?'#FFE0B2':'#FFF7E4'),(1-night)*(wet?.15:.52));
    scene.background=horC;scene.fog=new T.Fog(horC,wet?32:44,wet?118:145);
    if(skyDome){var u=skyDome.material.uniforms;u.uTop.value.copy(topC);u.uMid.value.copy(bg);u.uHor.value.copy(horC);}
    if(fuji){
      var fu=fuji.material.uniforms;
      fu.uFogCol.value.copy(horC);
      fu.uEve.value=eveGlow*(wet?.35:1);
      fu.uNight.value=night;
      fu.uMist.value=wet?.36:wx.w==='cloudy'?.26:.14;
      fu.uSunTint.value.set(h<10?'#FFB89E':'#FF9A6E');
      var fa=eveGlow>.2?AREA_A-.35:FUJI_A+1.1;
      fu.uSunDir.value.set(Math.cos(fa),.42-eveGlow*.16,Math.sin(fa)).normalize();
    }
    sun.color=lc;sun.intensity=(A[3]+(B[3]-A[3])*k)*(wet?.62:wx.w==='cloudy'?.84:1);hemi.intensity=(A[4]+(B[4]-A[4])*k)*(wet?.93:1);hemi.color=new T.Color('#FFFFFF').lerp(bg,.2);
    if(cloudMat){
      cloudMat.color.set(wet?'#D5D9DE':wx.w==='cloudy'?'#EEF0F2':'#FFFFFF').lerp(new T.Color('#FFD7B0'),eveGlow*.38).lerp(new T.Color('#7C8BB0'),night*.55);
      cloudMat.emissive.set(eveGlow>.2?'#FFC994':night>.5?'#2E3B64':'#FFF6EB');
      cloudMat.emissiveIntensity=night>.5?.14:.22;
    }
    var ang=(h-6)/12*Math.PI;sun.position.set(Math.cos(ang)*14,Math.max(5,Math.sin(Math.abs(ang))*16+5),7);
    hemi.groundColor=new T.Color('#EFE3CC').lerp(new T.Color('#44584E'),night);
    if(actG){setPhase(phaseOf(h),!phase);sunAt(h);}
    if(thLight)thLight.intensity=night>.25?1.5*night:phase==='eve'?.55:0;
    stars.material.opacity=night*(wet?.15:wx.w==='cloudy'?.6:1);if(sunDisc){sunDisc.visible=phase==='eve'&&!wet;moonDisc.visible=phase==='night'&&!wet;}if(skyBow)skyBow.visible=phase==='day'&&!wet&&wx.w!=='cloudy'&&(wx.s==='spring'||wx.s==='summer')&&qTier<2;pets.forEach(function(p){if(p.spr&&p.spr.material&&p.spr.material.color)p.spr.material.color=new T.Color('#FFFFFF').lerp(new T.Color('#8C96B8'),night*.7);});
  }

  /* ── Pillow 精緻立體波斯貓建構器（手繪奶油毛絨質感＋柔和蓬鬆腮毛胸毛＋透亮天空藍半瞇眼＋柔順羽毛大尾） ── */
  var _pillowM=null;
  function pillowMats(){
    if(_pillowM)return _pillowM;
    function furTex(top,mid,bot,stroke1,stroke2){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,top);g.addColorStop(.62,mid);g.addColorStop(1,bot);
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<360;i++){
        var sx=rnd(i*3+1)*256,sy=rnd(i*3+2)*256,len=16+rnd(i*3+3)*26,ang=Math.PI/2+(rnd(i*7)-.5)*.32;
        x.strokeStyle=i%2===0?stroke1:stroke2;x.lineWidth=1.0+rnd(i*5)*1.4;x.lineCap='round';
        x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo(sx+Math.cos(ang)*len*.5+(rnd(i*9)-.5)*2.5,sy+Math.sin(ang)*len*.5,sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    function eyeTex(sd){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      // 透明底：只畫出眼眶、天空藍虹膜與俐落上眼線，眼皮以上直接透出貓頭本體柔毛（零白塊接縫！）
      x.clearRect(0,0,256,256);
      var yIn=102,yOut=88,yMid=100;
      var xL=22,yL=sd<0?yOut:yIn,xR=234,yR=sd<0?yIn:yOut;
      // 柔和半月杏仁眼白裁切區（上緣由慵懶眼瞼切齊，下緣圓潤弧線）
      x.save();
      x.beginPath();
      x.moveTo(xL,yL);
      x.quadraticCurveTo(128,yMid,xR,yR);
      x.quadraticCurveTo(238,166,182,196);
      x.quadraticCurveTo(128,218,74,196);
      x.quadraticCurveTo(18,166,xL,yL);
      x.closePath();
      x.fillStyle='#FFFDFB';x.fill();
      x.clip();
      // 招牌透亮天空藍虹膜
      var cx=128-sd*6,cy=134;
      x.save();
      x.beginPath();x.ellipse(cx,cy,76,72,0,0,Math.PI*2);x.clip();
      var ig=x.createLinearGradient(cx,cy-72,cx,cy+72);
      ig.addColorStop(0,'#2868A6');ig.addColorStop(.3,'#52A2E8');ig.addColorStop(.7,'#83CAFA');ig.addColorStop(1,'#D2F1FF');
      x.fillStyle=ig;x.fillRect(cx-82,cy-76,164,152);
      // 下半柔亮透光月牙
      var glow=x.createRadialGradient(cx,cy+34,4,cx,cy+34,48);
      glow.addColorStop(0,'rgba(238,252,255,.9)');glow.addColorStop(1,'rgba(238,252,255,0)');
      x.fillStyle=glow;x.fillRect(cx-64,cy-8,128,90);
      // 深海藍黑瞳孔
      x.fillStyle='#181F2D';x.beginPath();x.ellipse(cx,cy-4,34,35,0,0,Math.PI*2);x.fill();
      // 靈動雙高光星點
      x.fillStyle='#FFFFFF';
      x.beginPath();x.ellipse(cx-sd*22,cy-10,18,13,-.22*sd,0,Math.PI*2);x.fill();
      x.beginPath();x.ellipse(cx+sd*22,cy+22,8,6.5,0,0,Math.PI*2);x.fill();
      // 虹膜外圈深藍描邊
      x.strokeStyle='rgba(28,62,102,.78)';x.lineWidth=6.5;x.beginPath();x.ellipse(cx,cy,74,70,0,0,Math.PI*2);x.stroke();
      x.restore();
      // 上眼瞼在眼球上投下的淡淡陰影（立體水潤感）
      var sh=x.createLinearGradient(0,yMid-4,0,yMid+30);
      sh.addColorStop(0,'rgba(24,30,45,.32)');sh.addColorStop(1,'rgba(24,30,45,0)');
      x.fillStyle=sh;x.fillRect(0,yMid-6,256,38);
      x.restore();
      // 柔和下眼框細棕線
      x.strokeStyle='#6A5349';x.lineWidth=5.5;x.lineCap='round';
      x.beginPath();x.moveTo(xL+10,yL+34);x.quadraticCurveTo(128,224,xR-10,yR+34);x.stroke();
      // 俐落深咖貓眼上眼線（眼尾輕盈微挑）
      x.strokeStyle='#241B18';x.lineWidth=18;x.lineCap='round';
      x.beginPath();x.moveTo(xL-(sd<0?10:0),yL+(sd<0?-6:2));x.quadraticCurveTo(128,yMid+2,xR+(sd>0?10:0),yR+(sd>0?-6:2));x.stroke();
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function earInTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#FAD5CE');g.addColorStop(.55,'#F3B7AF');g.addColorStop(1,'#E69890');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function blushTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createRadialGradient(64,64,6,64,64,58);
      g.addColorStop(0,'rgba(244,162,154,.72)');g.addColorStop(.55,'rgba(244,172,162,.36)');g.addColorStop(1,'rgba(244,172,162,0)');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    var eLT=eyeTex(-1),eRT=eyeTex(1);
    _pillowM={
      fur:new T.MeshStandardMaterial({map:furTex('#FFFFFF','#FFF9F0','#F3E7D6','rgba(255,255,255,.72)','rgba(232,213,190,.28)'),emissive:'#FFF4E4',emissiveIntensity:.11,roughness:.93,metalness:0}),
      furSoft:new T.MeshStandardMaterial({map:furTex('#FFFBF3','#F7ECDC','#EAD9C2','rgba(255,253,248,.6)','rgba(218,198,172,.32)'),emissive:'#FFF0DC',emissiveIntensity:.09,roughness:.94,metalness:0}),
      furEdge:new T.MeshStandardMaterial({map:furTex('#F5E8D6','#E9D7BF','#D8C2A6','rgba(255,250,242,.45)','rgba(196,174,148,.35)'),emissive:'#F5E6D0',emissiveIntensity:.07,roughness:.92,metalness:0}),
      earIn:new T.MeshStandardMaterial({map:earInTex(),emissive:'#F5C6BE',emissiveIntensity:.08,roughness:.88,metalness:0}),
      nose:new T.MeshStandardMaterial({color:'#EE9495',emissive:'#EE9495',emissiveIntensity:.08,roughness:.36,metalness:0}),
      pad:new T.MeshStandardMaterial({color:'#F4B5B0',roughness:.68,metalness:0}),
      line:new T.MeshStandardMaterial({color:'#5A423A',roughness:.85,metalness:0}),
      toeCrease:new T.MeshStandardMaterial({color:'#CCB79F',roughness:.9,metalness:0}),
      whisker:new T.MeshStandardMaterial({color:'#735D52',roughness:.85,metalness:0}),
      blush:new T.MeshBasicMaterial({map:blushTex(),transparent:true,depthWrite:false,side:T.DoubleSide}),
      eyeL:new T.MeshStandardMaterial({map:eLT,emissiveMap:eLT,emissive:'#FFFFFF',emissiveIntensity:.28,roughness:.18,metalness:.02,transparent:true,alphaTest:.08}),
      eyeR:new T.MeshStandardMaterial({map:eRT,emissiveMap:eRT,emissive:'#FFFFFF',emissiveIntensity:.28,roughness:.18,metalness:.02,transparent:true,alphaTest:.08})
    };
    return _pillowM;
  }
  // 柔軟圓潤的雲朵毛簇（鈍圓垂墜感，絕不尖刺）
  function pillowFluffGeo(len,rad,bend){
    var pts=[
      new T.Vector2(0,0),new T.Vector2(rad*.82,len*.1),new T.Vector2(rad*1.02,len*.34),
      new T.Vector2(rad*.92,len*.62),new T.Vector2(rad*.62,len*.84),new T.Vector2(rad*.26,len*.96),new T.Vector2(0,len)
    ];
    var g=new T.LatheGeometry(pts,12),P=g.attributes.position;
    for(var i=0;i<P.count;i++){var y=P.getY(i),t=y/len;P.setZ(i,P.getZ(i)+(bend||0)*t*t);}
    g.computeVertexNormals();return g;
  }
  function pillowEarGeo(inner){
    var g=new T.SphereGeometry(1,16,12),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),v=(y+1)*.5;
      var wx=(inner?.056:.088)*(1-.68*Math.pow(v,1.42))*(.92+.18*Math.sin(v*Math.PI));
      var ny=v*(inner?.086:.128);
      var nz;
      if(inner){
        nz=z*.008*(1-.5*v)-.008*Math.max(0,1-x*x*1.5)*Math.sin(v*Math.PI)+.007*v*v;
      }else{
        nz=(z>0?z*.012*(1-.5*v)-.012*Math.max(0,1-x*x*1.5)*Math.sin(v*Math.PI):z*.03*(1-.52*v))+.009*v*v;
      }
      P.setXYZ(i,x*wx,ny,nz);
    }
    g.computeVertexNormals();return g;
  }
  // 一體成形柔順高翹波斯羽毛大尾（流暢豐厚水滴弧線＋溫柔縱向毛流波浪，絕無拼球感）
  function pillowPlumeGeo(){
    var curve=new T.CatmullRomCurve3([
      new T.Vector3(0,0,0),new T.Vector3(0,.07,-.115),new T.Vector3(0,.22,-.215),
      new T.Vector3(0,.39,-.20),new T.Vector3(0,.50,-.085),new T.Vector3(0,.46,.055)
    ]);
    var segs=34,rseg=20,pos=[],uvs=[],idx=[];
    for(var i=0;i<=segs;i++){
      var t=i/segs,pt=curve.getPoint(t),tan=curve.getTangent(t);
      var bi=new T.Vector3(1,0,0),nor=new T.Vector3().crossVectors(bi,tan).normalize();
      // 尾根柔細、中上段華麗豐厚如孔雀羽扇、尾尖溫柔圓收
      var env=Math.sin(Math.pow(t,.65)*Math.PI);
      var baseR=.052+.135*env;
      var r=i===segs?.001:baseR;
      for(var j=0;j<=rseg;j++){
        var a=j/rseg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
        // 細膩的順毛縱向蓬鬆波紋
        var wave=i===segs||i===0?1:(1+.042*Math.sin(a*5+t*4)*Math.sin(t*Math.PI)+.028*Math.cos(t*14));
        var rx=r*.86*wave,rn=r*1.16*wave;
        var px=pt.x+bi.x*ca*rx+nor.x*sa*rn;
        var py=pt.y+bi.y*ca*rx+nor.y*sa*rn;
        var pz=pt.z+bi.z*ca*rx+nor.z*sa*rn;
        pos.push(px,py,pz);uvs.push(j/rseg,t);
      }
    }
    var stride=rseg+1;
    for(var i2=0;i2<segs;i2++)for(var j2=0;j2<rseg;j2++){
      var a0=i2*stride+j2,b0=a0+stride,c0=a0+1,d0=b0+1;
      idx.push(a0,b0,c0,c0,b0,d0);
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function buildPillowCat(body,head,tail,legs,eyeNorm,hatMount){
    var PM=pillowMats();
    function addP(parent,geo,mat,x,y,z,sx,sy,sz,rx,ry,rz,noSh){
      var m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      if(sx!=null)m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
      if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);
      m.castShadow=!noSh;m.receiveShadow=!noSh;parent.add(m);return m;
    }
    // ── 1. 一體成形圓潤蓬鬆波斯貓軀幹（豐厚胸毛、柔順腰腹裙襬、圓翹屁屁） ──
    var torsoG=new T.SphereGeometry(1,30,22),TP=torsoG.attributes.position;
    for(var ti=0;ti<TP.count;ti++){
      var tx=TP.getX(ti),ty=TP.getY(ti),tz=TP.getZ(ti);
      var chest=tz>0?1+.22*tz:1;
      var rump=tz<0?1+.14*(-tz):1;
      // 柔和的波斯長毛垂墜下擺（下半身略寬、胸前自然隆起圍脖）
      var skirt=ty<0?1+(-ty)*.22:1;
      var ruff=tz>.35&&ty<.25?(.042*(tz-.35)*(1-Math.abs(tx)*.6)):0;
      var fluff=1+.018*Math.sin(tx*7+tz*5)*Math.cos(ty*6);
      var nx=tx*.225*chest*skirt*fluff;
      var ny=ty*.195*(ty<0?.96:1.05)*fluff+(tz<-.08?.02*(-tz-.08):0)-(tz>.3&&ty<-.1?.03*(tz-.3):0);
      var nz=tz*.28*rump*fluff+ruff;
      TP.setXYZ(ti,nx,ny,nz);
    }
    torsoG.computeVertexNormals();
    addP(body,torsoG,PM.fur,0,.27,-.02);
    // 胸前一片柔和自然垂墜的波斯圍脖心形毛墊（緊貼胸膛不突兀）
    var bibG=new T.SphereGeometry(.145,18,14),BP=bibG.attributes.position;
    for(var bi=0;bi<BP.count;bi++){
      var bx=BP.getX(bi)*1.18,by=BP.getY(bi)*1.08,bz=BP.getZ(bi)*.65;
      if(by<0){bx*=(1+by*2.2);bz-=by*.14;}
      BP.setXYZ(bi,bx,by,bz);
    }
    bibG.computeVertexNormals();
    addP(body,bibG,PM.fur,0,.255,.195);

    // ── 2. 四隻短胖絨毛小腿＋圓潤三趾貓掌（無縫柔順銜接） ──
    var legPts=[new T.Vector2(.05,0),new T.Vector2(.058,.045),new T.Vector2(.066,.108),new T.Vector2(.076,.158),new T.Vector2(.022,.178)];
    var legG=new T.LatheGeometry(legPts,12),toeG=new T.SphereGeometry(.029,12,10);
    var creaseG=new T.CylinderGeometry(.0022,.0022,.024,4);
    [[-.102,.175,.142,0],[.102,.175,.142,0],[-.112,.18,-.168,1],[.112,.18,-.168,1]].forEach(function(lp){
      var lg=new T.Group();lg.position.set(lp[0],lp[1],lp[2]);
      var lmat=lp[3]?PM.furSoft:PM.fur;
      addP(lg,legG,lmat,0,-.165,0,lp[3]?1.06:1,1,lp[3]?1.12:1);
      addP(lg,new T.SphereGeometry(.06,14,10),lmat,0,-.148,.022,1.12,.64,1.18);
      [-.027,0,.027].forEach(function(tx,ti){
        addP(lg,toeG,lmat,tx,-.154,.058+(ti===1?.008:0),.98,.72,1.1);
      });
      [-.0135,.0135].forEach(function(cx){
        addP(lg,creaseG,PM.toeCrease,cx,-.155,.074,1,1,1,.78,0,0,true);
      });
      addP(lg,new T.SphereGeometry(.024,8,6),PM.pad,0,-.174,.032,1.15,.35,1.05,0,0,0,true);
      bake(lg);body.add(lg);legs.push(lg);
    });

    // ── 3. 一體成形招牌扁臉圓蓬波斯貓頭（自然寬腮毛輪廓，絕無拼球接縫）＋圓尖立體貓耳 ──
    head.position.set(0,.415,.205);
    var hdG=new T.SphereGeometry(.202,32,24),HP=hdG.attributes.position;
    for(var hi=0;hi<HP.count;hi++){
      var hx=HP.getX(hi),hy=HP.getY(hi),hz=HP.getZ(hi);
      var ux=hx/.202,uy=hy/.202,uz=hz/.202;
      // 波斯貓寬圓腮毛輪廓（下半臉蓬鬆飽滿、臉正面微扁平）
      var cheekFlare=uy<.15?(1+(.15-uy)*.26*(.45+.55*Math.abs(ux))):1;
      var nx=hx*1.24*cheekFlare;
      var ny=hy*.95*(uy<-.35?1.04:1);
      var nz=hz*.97;
      if(nz>.062)nz=.062+(nz-.062)*.84;
      // 柔和的波斯臉側微蓬毛浪
      var wave=1+.016*Math.sin(Math.atan2(uy,ux)*5)*Math.abs(ux)*(1-Math.max(0,uz)*.7);
      HP.setXYZ(hi,nx*wave,ny*wave,nz);
    }
    hdG.computeVertexNormals();
    addP(head,hdG,PM.fur,0,0,0);

    // 寬距圓尖立體波斯貓耳（淺暖邊外耳＋凹面粉紅內耳＋耳內柔白絨毛）
    var earOutG=pillowEarGeo(false),earInG=pillowEarGeo(true),earFluffG=pillowFluffGeo(.045,.017,.01);
    [-1,1].forEach(function(sd){
      var eg=new T.Group();eg.position.set(sd*.155,.124,-.006);eg.rotation.set(.12,sd*.16,-sd*.36);
      addP(eg,earOutG,PM.fur,0,0,0);
      addP(eg,earOutG,PM.furEdge,0,.003,-.006,1.02,1.02,.72);
      addP(eg,earInG,PM.earIn,0,.016,.007,1,1,1,0,0,0,true);
      addP(eg,earFluffG,PM.fur,-sd*.022,.024,.013,1,1,.75,.2,0,-sd*1.12,true);
      bake(eg);head.add(eg);
    });

    // ── 4. 靈魂五官：透明去邊天空藍半瞇眼＋柔彩腮紅＋高鼻位小粉鼻＋可愛「^」小嘴＋弧形細鬍鬚 ──
    var eyeY=.016;
    eyeNorm.position.set(0,eyeY,0);
    var eyePatchG=new T.SphereGeometry(.068,20,14,Math.PI/2-.56,1.12,Math.PI/2-.44,.88);
    [-1,1].forEach(function(sd){
      var eg=new T.Group();eg.position.set(sd*.08,0,.139);eg.rotation.y=sd*.2;
      addP(eg,eyePatchG,sd<0?PM.eyeL:PM.eyeR,0,0,0,1.12,.92,.48,0,0,0,true);
      eyeNorm.add(eg);
      // 柔和手繪水彩粉腮紅（貼合眼尾下方臉頰）
      var bl=addP(head,new T.PlaneGeometry(.096,.052),PM.blush,sd*.124,-.032,.160,1,1,1,0,sd*.4,-sd*.06,true);
      bl.renderOrder=2;
      // 三根自然微彎細鬍鬚
      for(var wi=0;wi<3;wi++){
        var wy=-.032+(wi-1)*.012,wlen=.112+(wi===1?.016:0);
        var wCurve=new T.CatmullRomCurve3([
          new T.Vector3(sd*.07,wy,.168),
          new T.Vector3(sd*(.07+wlen*.52),wy-.004+(wi-1)*.008,.162),
          new T.Vector3(sd*(.07+wlen),wy-.018+(wi-1)*.015,.138)
        ]);
        addP(head,new T.TubeGeometry(wCurve,8,.0021,4,false),PM.whisker,0,0,0,1,1,1,0,0,0,true);
      }
    });
    head.add(eyeNorm);
    var eyeHappy=makeHappyEyes(.08,eyeY,.174,.034,'#3A2E2A');
    head.add(eyeHappy);

    // 扁臉高鼻位小粉紅心形鼻＋兩顆小嘴肉墊＋經典「^」微撇嘴
    addP(head,new T.SphereGeometry(.024,10,8),PM.fur,-.022,-.033,.165,1.12,.88,.85,0,0,0,true);
    addP(head,new T.SphereGeometry(.024,10,8),PM.fur,.022,-.033,.165,1.12,.88,.85,0,0,0,true);
    addP(head,new T.SphereGeometry(.0155,12,10),PM.nose,0,-.009,.182,1.18,.78,.72,0,0,0,true);
    var philCurve=new T.CatmullRomCurve3([new T.Vector3(0,-.017,.187),new T.Vector3(0,-.029,.188)]);
    addP(head,new T.TubeGeometry(philCurve,4,.0032,5,false),PM.line,0,0,0,1,1,1,0,0,0,true);
    [-1,1].forEach(function(sd){
      var mCurve=new T.CatmullRomCurve3([
        new T.Vector3(0,-.029,.188),
        new T.Vector3(sd*.015,-.038,.187),
        new T.Vector3(sd*.027,-.050,.181)
      ]);
      addP(head,new T.TubeGeometry(mCurve,6,.0034,5,false),PM.line,0,0,0,1,1,1,0,0,0,true);
    });
    hatMount.position.set(0,.188,.008);

    // ── 5. 一體成形招牌高翹羽毛大尾巴（零拼球痕跡，柔順華麗波斯羽尾） ──
    tail.position.set(0,.275,-.245);
    addP(tail,pillowPlumeGeo(),PM.fur,0,0,0);
    body.add(tail);
    return eyeHappy;
  }

  /* ── 雪球 精緻立體小企鵝建構器（一體手繪毛絨麻糬身形＋無縫愛心奶白臉＋立體針織珊瑚紅流蘇圍巾＋圓潤三趾橘掌） ── */
  var _pgM=null;
  function penguinMats(){
    if(_pgM)return _pgM;
    function downStrokes(x,n,c1,c2,seed){
      for(var i=0;i<n;i++){
        var sx=rnd(i*3+seed)*512,sy=rnd(i*3+seed+1)*512,len=14+rnd(i*3+seed+2)*22,ang=Math.PI/2+(rnd(i*7+seed)-.5)*.34;
        x.strokeStyle=i%2===0?c1:c2;x.lineWidth=1.2+rnd(i*5+seed)*1.4;x.lineCap='round';
        x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo(sx+Math.cos(ang)*len*.5,sy+Math.sin(ang)*len*.5,sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);x.stroke();
      }
    }
    function pgBodyTex(){
      var c=document.createElement('canvas');c.width=512;c.height=512;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#5C677A');g.addColorStop(.52,'#495365');g.addColorStop(1,'#3A4352');
      x.fillStyle=g;x.fillRect(0,0,512,512);
      downStrokes(x,620,'rgba(128,142,164,.3)','rgba(38,45,58,.28)',17);
      // 正面（u=0.5 → cx=256）飽滿梨形奶油白毛絨肚肚（邊緣帶自然絨毛筆觸）
      x.save();
      var bg=x.createRadialGradient(256,280,28,256,315,155);
      bg.addColorStop(0,'#FFFDF8');bg.addColorStop(.72,'#FAF2E4');bg.addColorStop(1,'#EDE0CC');
      x.fillStyle=bg;
      x.beginPath();
      x.moveTo(256,142);
      x.bezierCurveTo(328,144,352,242,344,348);
      x.bezierCurveTo(336,422,302,456,256,458);
      x.bezierCurveTo(210,456,176,422,168,348);
      x.bezierCurveTo(160,242,184,144,256,142);
      x.closePath();x.fill();
      // 邊緣柔和羽化毛筆觸
      x.strokeStyle='rgba(250,242,228,.75)';x.lineWidth=8;x.stroke();
      // 肚肚上幾筆可愛的絨毛小 V 紋（還原插畫細節）
      x.strokeStyle='rgba(218,200,176,.55)';x.lineWidth=3.2;x.lineCap='round';
      [[238,274],[272,286],[252,316],[228,334],[278,332],[254,362]].forEach(function(pt){
        x.beginPath();x.moveTo(pt[0]-7,pt[1]-5);x.lineTo(pt[0],pt[1]+4);x.lineTo(pt[0]+7,pt[1]-5);x.stroke();
      });
      x.restore();
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function pgHeadTex(){
      var c=document.createElement('canvas');c.width=512;c.height=512;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#616C80');g.addColorStop(.55,'#4B5568');g.addColorStop(1,'#3E4758');
      x.fillStyle=g;x.fillRect(0,0,512,512);
      downStrokes(x,520,'rgba(134,148,172,.3)','rgba(40,46,58,.26)',91);
      // 正面（u=0.5 → cx=256）一體無縫愛心奶白臉（額頭中央自然可愛小 V 弧度！）
      var fg=x.createRadialGradient(256,262,22,256,278,140);
      fg.addColorStop(0,'#FFFDF9');fg.addColorStop(.78,'#FCF4E8');fg.addColorStop(1,'#F0E3D0');
      x.fillStyle=fg;
      x.beginPath();
      x.moveTo(256,196);
      x.bezierCurveTo(282,150,334,166,338,244);
      x.bezierCurveTo(342,318,310,378,256,384);
      x.bezierCurveTo(202,378,170,318,174,244);
      x.bezierCurveTo(178,166,230,150,256,196);
      x.closePath();x.fill();
      x.strokeStyle='rgba(252,244,232,.7)';x.lineWidth=7;x.stroke();
      // 甜美柔彩珊瑚粉腮紅＋細微斜線筆觸
      [-1,1].forEach(function(sd){
        var bx=256+sd*50,by=290;
        var rg=x.createRadialGradient(bx,by,3,bx,by,24);
        rg.addColorStop(0,'rgba(244,162,148,.68)');rg.addColorStop(.6,'rgba(244,172,158,.32)');rg.addColorStop(1,'rgba(244,172,158,0)');
        x.fillStyle=rg;x.beginPath();x.ellipse(bx,by,26,20,0,0,Math.PI*2);x.fill();
        x.strokeStyle='rgba(226,128,116,.38)';x.lineWidth=2.2;x.lineCap='round';
        for(var k=-1;k<=1;k++){x.beginPath();x.moveTo(bx+k*7-2,by+4);x.lineTo(bx+k*7+2,by-4);x.stroke();}
      });
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function pgSlateTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#5D687B');g.addColorStop(.55,'#4B5567');g.addColorStop(1,'#3C4554');
      x.fillStyle=g;x.fillRect(0,0,256,256);
      for(var i=0;i<260;i++){
        var sx=rnd(i*3+5)*256,sy=rnd(i*3+6)*256,len=12+rnd(i*3+7)*18;
        x.strokeStyle=i%2?'rgba(130,144,166,.3)':'rgba(40,47,60,.25)';x.lineWidth=1.2;x.lineCap='round';
        x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+(rnd(i*9)-.5)*4,sy+len);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function pgScarfTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.fillStyle='#F28C7F';x.fillRect(0,0,256,256);
      // 手工針織粗毛線羅紋質感（立體凹凸織紋＋柔和紗線顆粒）
      for(var col=0;col<16;col++){
        var cx=col*16;
        var rg=x.createLinearGradient(cx,0,cx+16,0);
        rg.addColorStop(0,'#D96E62');rg.addColorStop(.3,'#F79D90');rg.addColorStop(.58,'#F38B7E');rg.addColorStop(1,'#D5685C');
        x.fillStyle=rg;x.fillRect(cx,0,16,256);
        x.strokeStyle='rgba(178,74,64,.38)';x.lineWidth=1.5;
        for(var row=0;row<16;row++){
          var cy=row*16;
          x.beginPath();x.moveTo(cx+2,cy+4);x.lineTo(cx+8,cy+11);x.lineTo(cx+14,cy+4);x.stroke();
        }
      }
      for(var i=0;i<480;i++){
        x.fillStyle=i%2?'rgba(255,222,214,.22)':'rgba(170,74,64,.16)';
        x.fillRect(rnd(i*4+1)*256,rnd(i*4+2)*256,2.2,1.6);
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(3,1);return tx;
    }
    function pgEyeTex(sd){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.clearRect(0,0,256,256);
      // 暖焦糖栗棕水靈圓眼（還原雪球超溫柔眼神）
      var cx=128,cy=128;
      x.save();
      x.beginPath();x.ellipse(cx,cy,84,92,0,0,Math.PI*2);x.clip();
      var ig=x.createLinearGradient(cx,cy-92,cx,cy+92);
      ig.addColorStop(0,'#241610');ig.addColorStop(.48,'#432A1E');ig.addColorStop(.86,'#6E4934');ig.addColorStop(1,'#8C6146');
      x.fillStyle=ig;x.fillRect(cx-90,cy-96,180,192);
      // 深色瞳心
      x.fillStyle='#1A110D';x.beginPath();x.ellipse(cx,cy-4,44,48,0,0,Math.PI*2);x.fill();
      // 靈動雙高光
      x.fillStyle='#FFFFFF';
      x.beginPath();x.ellipse(cx+26,cy-26,24,22,.15,0,Math.PI*2);x.fill();
      x.beginPath();x.ellipse(cx-24,cy+30,9,8,0,0,Math.PI*2);x.fill();
      x.restore();
      x.strokeStyle='#241812';x.lineWidth=6;x.beginPath();x.ellipse(cx,cy,82,90,0,0,Math.PI*2);x.stroke();
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function pgBeakTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#FCC863');g.addColorStop(.55,'#F5A93D');g.addColorStop(1,'#DE8622');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    var eLT=pgEyeTex(-1),eRT=pgEyeTex(1),scT=pgScarfTex(),scTailT=scT.clone();
    scTailT.needsUpdate=true;scTailT.repeat.set(.75,1.2);
    _pgM={
      body:new T.MeshStandardMaterial({map:pgBodyTex(),emissive:'#464E5E',emissiveIntensity:.09,roughness:.92,metalness:0}),
      head:new T.MeshStandardMaterial({map:pgHeadTex(),emissive:'#5A5F6A',emissiveIntensity:.1,roughness:.92,metalness:0}),
      slate:new T.MeshStandardMaterial({map:pgSlateTex(),emissive:'#3E4757',emissiveIntensity:.08,roughness:.92,metalness:0}),
      scarf:new T.MeshStandardMaterial({map:scT,emissive:'#D86B5E',emissiveIntensity:.08,roughness:.9,metalness:0}),
      scarfTail:new T.MeshStandardMaterial({map:scTailT,emissive:'#D86B5E',emissiveIntensity:.08,roughness:.9,metalness:0}),
      fringe:new T.MeshStandardMaterial({color:'#F49A8E',emissive:'#E07E72',emissiveIntensity:.07,roughness:.9,metalness:0}),
      beak:new T.MeshStandardMaterial({map:pgBeakTex(),emissive:'#E89A34',emissiveIntensity:.1,roughness:.42,metalness:0}),
      foot:new T.MeshStandardMaterial({map:pgBeakTex(),emissive:'#E29430',emissiveIntensity:.09,roughness:.58,metalness:0}),
      mouthLine:new T.MeshStandardMaterial({color:'#6C4528',roughness:.8,metalness:0}),
      mouthIn:new T.MeshStandardMaterial({color:'#E67A7C',roughness:.65,metalness:0}),
      eyeL:new T.MeshStandardMaterial({map:eLT,emissiveMap:eLT,emissive:'#FFFFFF',emissiveIntensity:.24,roughness:.16,metalness:.03,transparent:true,alphaTest:.08}),
      eyeR:new T.MeshStandardMaterial({map:eRT,emissiveMap:eRT,emissive:'#FFFFFF',emissiveIntensity:.24,roughness:.16,metalness:.03,transparent:true,alphaTest:.08})
    };
    return _pgM;
  }
  function buildSnowballPenguin(body,head,legs,wings,eyeNorm,hatMount){
    var PM=penguinMats();
    function addP(parent,geo,mat,x,y,z,sx,sy,sz,rx,ry,rz,noSh){
      var m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      if(sx!=null)m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
      if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);
      m.castShadow=!noSh;m.receiveShadow=!noSh;parent.add(m);return m;
    }
    // ── 1. 一體胖麻糬企鵝身軀（上圓下豐的軟萌蛋形＋手繪無縫奶油白肚肚＋小尾羽） ──
    var bG=new T.SphereGeometry(.295,32,24,-Math.PI/2,Math.PI*2),BP=bG.attributes.position;
    for(var bi=0;bi<BP.count;bi++){
      var bx=BP.getX(bi),by=BP.getY(bi),bz=BP.getZ(bi);
      var uy=by/.295;
      // 下腹飽滿圓潤、肩膀自然收束銜接圍巾
      var pear=uy<0?1+(-uy)*.14:1-uy*.06;
      var nx=bx*1.06*pear,ny=by*1.08,nz=bz*.98*pear;
      if(uy<-.78)ny=-.295*1.08*.78+(ny+.295*1.08*.78)*.55;
      BP.setXYZ(bi,nx,ny,nz);
    }
    bG.computeVertexNormals();
    addP(body,bG,PM.body,0,.315,0);
    // 背後可愛微翹小尾羽
    addP(body,pillowFluffGeo(.11,.056,.018),PM.slate,0,.165,-.265,1.15,.95,.9,-1.28,0,0);

    // ── 2. 一體成形圓頭＋無縫手繪愛心奶白臉＋單撮柔順頭頂翹毛 ──
    head.position.set(0,.535,.006);
    var hG=new T.SphereGeometry(.238,32,24,-Math.PI/2,Math.PI*2),HP=hG.attributes.position;
    for(var hi=0;hi<HP.count;hi++){
      var hx=HP.getX(hi),hy=HP.getY(hi),hz=HP.getZ(hi);
      var uy2=hy/.238;
      var chubby=uy2<0?1+(-uy2)*.14:1;
      HP.setXYZ(hi,hx*1.08*chubby,hy*.96,hz*1.02*chubby);
    }
    hG.computeVertexNormals();
    addP(head,hG,PM.head,0,0,0);
    // 頭頂可愛柔順小翹毛（還原插畫右上微翹的呆毛！）
    addP(head,pillowFluffGeo(.082,.028,.025),PM.slate,-.006,.218,.012,1.15,1,.78,-.28,.15,-.72);
    addP(head,pillowFluffGeo(.055,.022,.018),PM.slate,.025,.215,.008,1,1,.75,-.22,.12,-.95);

    // ── 3. 水靈暖棕大圓眼＋開心彎彎笑眼＋圓潤菱形橘黃小嘴 ──
    var eyeY=.018;
    eyeNorm.position.set(0,eyeY,0);
    var ePatchG=new T.SphereGeometry(.052,18,12,Math.PI/2-.58,1.16,Math.PI/2-.58,1.16);
    [-1,1].forEach(function(sd){
      var eg=new T.Group();eg.position.set(sd*.082,0,.213);eg.rotation.y=sd*.24;
      addP(eg,ePatchG,sd<0?PM.eyeL:PM.eyeR,0,0,0,1.02,1.06,.45,0,0,0,true);
      eyeNorm.add(eg);
    });
    head.add(eyeNorm);
    var eyeHappy=makeHappyEyes(.082,eyeY,.244,.034,'#2E221D');
    head.add(eyeHappy);
    // 圓潤飽滿的橘黃小嘴（上喙柔弧＋下喙微收＋溫暖微笑嘴縫）
    var ubG=new T.SphereGeometry(.046,16,12),UBP=ubG.attributes.position;
    for(var ui=0;ui<UBP.count;ui++){
      var ux=UBP.getX(ui),uy3=UBP.getY(ui),uz=UBP.getZ(ui);
      var tip=uz>0?1-uz*6.5:1;
      UBP.setXYZ(ui,ux*1.12*Math.max(.35,tip),uy3*.56*(uy3<0?.5:1.1),uz*1.28);
    }
    ubG.computeVertexNormals();
    addP(head,ubG,PM.beak,0,-.012,.238);
    addP(head,new T.SphereGeometry(.034,12,10),PM.beak,0,-.034,.235,1.05,.52,.98,.18,0,0);
    // 柔和嘴角微笑細線
    var bLine=new T.CatmullRomCurve3([new T.Vector3(-.042,-.02,.242),new T.Vector3(0,-.024,.295),new T.Vector3(.042,-.02,.242)]);
    addP(head,new T.TubeGeometry(bLine,10,.0034,5,false),PM.mouthLine,0,0,0,1,1,1,0,0,0,true);
    hatMount.position.set(0,.228,0);

    // ── 4. 招牌雙圈厚實手工針織珊瑚紅圍巾＋流蘇圍巾尾 ──
    addP(body,new T.TorusGeometry(.248,.044,12,28),PM.scarf,0,.435,.01,1.06,1.03,.94,Math.PI/2,0,0);
    addP(body,new T.TorusGeometry(.256,.044,12,28),PM.scarf,0,.392,.012,1.07,1.04,.94,Math.PI/2,0,0);
    // 右側圓潤針織圍巾結
    addP(body,new T.SphereGeometry(.066,14,12),PM.scarf,.155,.412,.215,1.18,1.12,.92,0,.35,.15);
    // 垂落流蘇圍巾尾（俐落俏皮長度＋微微外擺，完整露出軟萌白肚肚與小腳蹼！）
    var scarfTail=new T.Group();scarfTail.position.set(.162,.392,.222);
    var stG=new T.BoxGeometry(.102,.135,.036,4,8,2),STP=stG.attributes.position;
    for(var si=0;si<STP.count;si++){
      var sx=STP.getX(si),sy=STP.getY(si),sz=STP.getZ(si);
      var t=(.0675-sy)/.135;
      STP.setXYZ(si,sx*(1+t*.08),sy,sz+Math.sin(t*Math.PI)*.014);
    }
    stG.computeVertexNormals();
    addP(scarfTail,stG,PM.scarfTail,.038,-.072,.018,1,1,1,-.18,.28,.34);
    // 五根圓滾滾毛線流蘇
    for(var fr=0;fr<5;fr++){
      var fx=-.005+fr*.021;
      addP(scarfTail,new T.CapsuleGeometry(.0092,.034,5,8),PM.fringe,fx+.044,-.152,.036,1,1,1,-.18,.28,.34,true);
    }
    bake(scarfTail);body.add(scarfTail);

    // ── 5. 柔順弧形水滴小翅膀（貼合身側、開心高舉拍拍！） ──
    var wingG=new T.SphereGeometry(.11,16,12),WP=wingG.attributes.position;
    for(var wi=0;wi<WP.count;wi++){
      var wx=WP.getX(wi),wy=WP.getY(wi),wz=WP.getZ(wi);
      var t2=(.11-wy)/.22;
      // 順暢水滴企鵝鰭翅（上厚下微收圓弧、內側微彎包覆肚子）
      var taper=1-.35*t2*t2;
      WP.setXYZ(wi,wx*.42*taper-Math.sin(t2*Math.PI)*.018,wy*1.48,wz*.84*taper);
    }
    wingG.computeVertexNormals();
    [-1,1].forEach(function(sd){
      var wg=new T.Group();wg.position.set(sd*.278,.375,.01);
      addP(wg,wingG,PM.slate,sd*.035,-.075,0,sd,1,1,0,0,sd*.22);
      bake(wg);body.add(wg);wings.push(wg);
    });

    // ── 6. 圓潤三趾橘黃小腳蹼（可愛企鵝搖擺步！） ──
    [-1,1].forEach(function(sd){
      var lg=new T.Group();lg.position.set(sd*.115,.046,.038);
      addP(lg,new T.SphereGeometry(.064,14,10),PM.foot,0,0,.02,1.18,.44,1.12);
      [-.038,0,.038].forEach(function(tx,ti){
        addP(lg,new T.SphereGeometry(.032,12,10),PM.foot,tx,-.003,.076+(ti===1?.012:0),1.05,.46,1.35,0,tx*3.2,0);
      });
      bake(lg);body.add(lg);legs.push(lg);
    });
    return {eyeHappy:eyeHappy,scarfTail:scarfTail};
  }

  /* ── 薩摩耶 精緻立體微笑大白雲建構器（超蓬鬆多層波浪獅子圍脖＋手繪羽狀蓬毛輪廓＋招牌天使微笑與小粉舌＋華麗高捲白雲大尾） ── */
  var _dgM=null;
  function samoyedMats(){
    if(_dgM)return _dgM;
    var PM=pillowMats();
    function dgFurTex(top,mid,bot,s1,s2,s3){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,top);g.addColorStop(.56,mid);g.addColorStop(1,bot);
      x.fillStyle=g;x.fillRect(0,0,256,256);
      // 層層柔和長毛筆觸（淺白高光毛＋暖奶米色層次毛影，立體蓬鬆不死白）
      for(var i=0;i<520;i++){
        var sx=rnd(i*3+11)*256,sy=rnd(i*3+12)*256,len=18+rnd(i*3+13)*32,ang=Math.PI/2+(rnd(i*7+11)-.5)*.38;
        x.strokeStyle=i%3===0?s1:i%3===1?s2:s3;x.lineWidth=1.1+rnd(i*5+11)*1.8;x.lineCap='round';
        x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo(sx+Math.cos(ang)*len*.5+(rnd(i*9)-.5)*3,sy+Math.sin(ang)*len*.5,sx+Math.cos(ang)*len,sy+Math.sin(ang)*len);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;return tx;
    }
    // 手繪羽狀毛簇透空卡片（用來包覆腮邊、獅子圍脖、腿後飾毛與大蓬尾邊緣，營造真插畫級蓬鬆毛感！）
    function dgTuftCardTex(){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.clearRect(0,0,256,256);
      // 柔和飽滿的多瓣波浪白雲毛束（基底厚實無縫，邊緣散開成柔順細毛尖＋微暖米棕輪廓影）
      var locks=[
        [-64,218,-94,110,-62,74,34],
        [-34,226,-52,82,-24,38,38],
        [0,232,2,66,4,22,42],
        [34,226,52,82,24,38,38],
        [64,218,94,110,62,74,34]
      ];
      // 基底柔暖毛團陰影層（柔亮奶油米白，側面背光也絕不發灰！）
      locks.forEach(function(L){
        var bx=128+L[0],by=L[1],cx=128+L[2],cy=L[3],tx=128+L[4],ty=L[5],w=L[6];
        x.fillStyle='#EFE1CE';
        x.beginPath();x.moveTo(bx-w,by);x.quadraticCurveTo(cx-w*.55,cy,tx,ty-4);x.quadraticCurveTo(cx+w*.55,cy,bx+w,by);x.closePath();x.fill();
      });
      // 雪白奶油蓬鬆毛層
      locks.forEach(function(L){
        var bx=128+L[0],by=L[1],cx=128+L[2],cy=L[3],tx=128+L[4],ty=L[5],w=L[6]*.9;
        var g=x.createLinearGradient(bx,by,tx,ty);
        g.addColorStop(0,'#FFFDF8');g.addColorStop(.55,'#FFFBF2');g.addColorStop(1,'#F5E8D6');
        x.fillStyle=g;
        x.beginPath();x.moveTo(bx-w,by);x.quadraticCurveTo(cx-w*.52,cy+2,tx,ty+3);x.quadraticCurveTo(cx+w*.52,cy+2,bx+w,by);x.closePath();x.fill();
      });
      // 內部細緻順毛絲線筆觸
      for(var i=0;i<90;i++){
        var t=rnd(i*5+1),ang=(t-.5)*1.2,r0=20+rnd(i*5+2)*70,r1=r0+35+rnd(i*5+3)*60;
        var x0=128+Math.sin(ang)*r0,y0=224-Math.cos(ang)*r0*.7,x1=128+Math.sin(ang)*r1,y1=224-Math.cos(ang)*r1*.92;
        x.strokeStyle=i%2?'rgba(255,255,255,.78)':'rgba(218,196,170,.36)';x.lineWidth=1.8+rnd(i*7)*1.8;x.lineCap='round';
        x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke();
      }
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function dgEyeTex(sd){
      var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');
      x.clearRect(0,0,256,256);
      // 招牌「薩摩耶天使微笑眼」（還原 samoyed-idle.png 溫柔彎彎的月牙笑眼，隨時都像在開心地笑！）
      // 柔和的眼角微笑弧度：內眼角微低、中段圓潤上揚、外眼角帶俏皮微翹
      var xIn=sd<0?208:48,xOut=sd<0?44:212;
      var yIn=148,yOut=134,yMid=86;
      // 彎月下緣微透出一絲溫柔深棕眼眸光影（近看更有靈氣不單薄）
      x.strokeStyle='rgba(74,50,40,.45)';x.lineWidth=14;x.lineCap='round';
      x.beginPath();x.moveTo(xIn-sd*6,yIn+6);x.quadraticCurveTo(128,yMid+18,xOut+sd*6,yOut+6);x.stroke();
      // 主體柔潤深咖笑眼月牙弧（中間微飽滿、兩端自然尖收，像手繪水彩筆觸）
      x.fillStyle='#241B19';
      x.beginPath();
      x.moveTo(xOut,yOut);
      x.quadraticCurveTo(128,yMid-14,xIn,yIn);
      x.quadraticCurveTo(128,yMid+16,xOut,yOut);
      x.closePath();x.fill();
      // 一點點柔和反光讓笑眼更有神
      x.fillStyle='rgba(255,255,255,.55)';
      x.beginPath();x.ellipse(128-sd*18,yMid+2,11,4.5,-sd*.22,0,Math.PI*2);x.fill();
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    function dgEarInTex(){
      var c=document.createElement('canvas');c.width=128;c.height=128;var x=c.getContext('2d');
      var g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#FCE6E1');g.addColorStop(.55,'#F5CBC5');g.addColorStop(1,'#E7ABA4');
      x.fillStyle=g;x.fillRect(0,0,128,128);
      var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;
    }
    var eLT=dgEyeTex(-1),eRT=dgEyeTex(1),tuftT=dgTuftCardTex();
    _dgM={
      fur:new T.MeshStandardMaterial({map:dgFurTex('#FFFFFF','#FFFBF2','#F1E3CE','rgba(255,255,255,.82)','rgba(232,213,188,.34)','rgba(210,188,160,.24)'),emissive:'#FFF6E8',emissiveIntensity:.14,roughness:.93,metalness:0}),
      furSoft:new T.MeshStandardMaterial({map:dgFurTex('#FFFDF8','#F7ECDC','#E7D5BC','rgba(255,254,250,.68)','rgba(220,198,170,.36)','rgba(198,174,146,.26)'),emissive:'#FFF2DF',emissiveIntensity:.1,roughness:.94,metalness:0}),
      furCard:new T.MeshStandardMaterial({map:tuftT,emissive:'#FFF8EE',emissiveIntensity:.24,roughness:.95,metalness:0,alphaTest:.34,side:T.DoubleSide}),
      furEdge:PM.furEdge,
      earIn:new T.MeshStandardMaterial({map:dgEarInTex(),emissive:'#F7D6D0',emissiveIntensity:.1,roughness:.9,metalness:0}),
      blush:PM.blush,
      toeCrease:PM.toeCrease,
      nose:new T.MeshStandardMaterial({color:'#241F20',roughness:.2,metalness:.06}),
      lip:new T.MeshStandardMaterial({color:'#2A2221',roughness:.52,metalness:0}),
      mouthIn:new T.MeshStandardMaterial({color:'#5E3232',roughness:.75,metalness:0}),
      tongue:new T.MeshStandardMaterial({color:'#F7929E',emissive:'#F7929E',emissiveIntensity:.1,roughness:.42,metalness:0}),
      pad:new T.MeshStandardMaterial({color:'#463D3A',roughness:.75,metalness:0}),
      eyeL:new T.MeshStandardMaterial({map:eLT,emissiveMap:eLT,emissive:'#FFFFFF',emissiveIntensity:.24,roughness:.18,metalness:.03,transparent:true,alphaTest:.08}),
      eyeR:new T.MeshStandardMaterial({map:eRT,emissiveMap:eRT,emissive:'#FFFFFF',emissiveIntensity:.24,roughness:.18,metalness:.03,transparent:true,alphaTest:.08})
    };
    return _dgM;
  }
  // 薩摩耶專屬厚實毛絨直立犬耳（飽滿圓尖厚耳殼＋細窄柔和淺粉內耳，絕不扁薄像貓耳！）
  function samoyedEarGeo(inner){
    var g=new T.SphereGeometry(1,18,14),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i),v=(y+1)*.5;
      // 寬厚圓潤的犬耳輪廓，耳尖柔圓不銳利
      var wx=(inner?.033:.082)*(1-.64*Math.pow(v,1.45))*(.95+.18*Math.sin(v*Math.PI));
      var ny=v*(inner?.098:.172);
      var nz;
      if(inner){
        nz=z*.01*(1-.45*v)-.005*Math.max(0,1-x*x*1.6)*Math.sin(v*Math.PI)+.004*v*v;
      }else{
        // 厚實飽滿的毛絨耳厚度（前緣厚圓、耳背豐厚飽滿）
        nz=(z>0?z*.036*(1-.45*v)-.01*Math.max(0,1-x*x*2.2)*Math.sin(v*Math.PI):z*.056*(1-.48*v))+.006*v*v;
      }
      P.setXYZ(i,x*wx,ny,nz);
    }
    g.computeVertexNormals();return g;
  }
  // 蓬鬆波浪毛領／圍脖殼層（厚實圓潤多瓣垂墜毛浪，像現打鮮奶油般澎軟）
  function samoyedRuffGeo(rx,ry,rz,lobes,amp){
    var g=new T.SphereGeometry(1,36,24),P=g.attributes.position;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),z=P.getZ(i);
      var a=Math.atan2(x,z);
      // 下擺與外側形成柔和厚實的波浪長毛瓣（正面更豐厚垂墜！）
      var frontBoost=z>0?1+.22*z:1;
      var lowMask=Math.max(0,1-Math.max(0,y)*1.3);
      var sc=1+amp*Math.sin(a*lobes)*lowMask;
      var drop=y<0?(1+amp*1.1*Math.cos(a*lobes)*(-y)):1;
      P.setXYZ(i,x*rx*sc,y*ry*drop-(z>.2&&y<0?.045*z*(-y):0),z*rz*frontBoost*sc);
    }
    g.computeVertexNormals();return g;
  }
  // 微弧曲面的蓬鬆羽毛卡片（貼合立體曲線＋柔順向上法線，360 度受光均勻雪白不發灰）
  function samoyedCardGeo(w,h,curve){
    var g=new T.PlaneGeometry(w,h,4,4),P=g.attributes.position,N=g.attributes.normal;
    for(var i=0;i<P.count;i++){
      var x=P.getX(i),y=P.getY(i),u=x/(w*.5),v=(y+h*.5)/h;
      P.setXYZ(i,x,y+h*.5,-(u*u)*(curve||.025)+v*v*(curve||.025)*.7);
      var nv=new T.Vector3(u*.28,.72,.64).normalize();
      N.setXYZ(i,nv.x,nv.y,nv.z);
    }
    return g;
  }
  function samoyedPlumeGeo(){
    // 比例勻稱的高捲薩摩耶雲朵尾（柔順蓬鬆、大小與身軀協調，不喧賓奪主！）
    var curve=new T.CatmullRomCurve3([
      new T.Vector3(0,0,0),new T.Vector3(0,.07,-.095),new T.Vector3(0,.20,-.135),
      new T.Vector3(0,.32,-.075),new T.Vector3(0,.335,.055),new T.Vector3(0,.24,.12)
    ]);
    var segs=32,rseg=20,pos=[],uvs=[],idx=[];
    for(var i=0;i<=segs;i++){
      var t=i/segs,pt=curve.getPoint(t),tan=curve.getTangent(t);
      var bi=new T.Vector3(1,0,0),nor=new T.Vector3().crossVectors(bi,tan).normalize();
      var env=Math.sin(Math.pow(t,.64)*Math.PI);
      var baseR=.048+.112*env;
      var r=i===segs?.001:baseR;
      for(var j=0;j<=rseg;j++){
        var a=j/rseg*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
        var wave=i===segs||i===0?1:(1+.048*Math.sin(a*6+t*4)*Math.sin(t*Math.PI)+.03*Math.cos(t*14));
        var rx=r*.88*wave,rn=r*1.12*wave;
        pos.push(pt.x+bi.x*ca*rx+nor.x*sa*rn,pt.y+bi.y*ca*rx+nor.y*sa*rn,pt.z+bi.z*ca*rx+nor.z*sa*rn);
        uvs.push(j/rseg,t);
      }
    }
    var stride=rseg+1;
    for(var i2=0;i2<segs;i2++)for(var j2=0;j2<rseg;j2++){
      var a0=i2*stride+j2,b0=a0+stride,c0=a0+1,d0=b0+1;
      idx.push(a0,b0,c0,c0,b0,d0);
    }
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function buildSamoyedDog(body,head,tail,legs,eyeNorm,hatMount){
    var DM=samoyedMats();
    function addP(parent,geo,mat,x,y,z,sx,sy,sz,rx,ry,rz,noSh){
      var m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
      if(sx!=null)m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
      if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);
      m.castShadow=!noSh;m.receiveShadow=!noSh;parent.add(m);return m;
    }
    // ── 1. 修長優雅且蓬鬆適中的薩摩耶身軀＋整理服貼的胸前大圍脖（標準中型雪橇犬身形比例！） ──
    var torsoG=new T.SphereGeometry(1,36,26),TP=torsoG.attributes.position;
    for(var ti=0;ti<TP.count;ti++){
      var tx=TP.getX(ti),ty=TP.getY(ti),tz=TP.getZ(ti);
      var chest=tz>0?1+.24*tz:1;
      var rump=tz<0?1+.1*(-tz):1;
      var waist=tz<-.05&&tz>-.55&&ty<-.15?1-.1*(1-Math.abs(tz+.3)/.25):1;
      var skirt=ty<0?1+(-ty)*.13:1;
      var fluff=1+.022*Math.sin(tx*8+tz*7)*Math.cos(ty*7);
      var nx=tx*.224*chest*skirt*fluff;
      var ny=ty*.208*(tz>0?1+.14*tz:1)*waist*fluff+(tz>.24?.046*(tz-.24):0);
      var nz=tz*.405*rump*fluff;
      TP.setXYZ(ti,nx,ny,nz);
    }
    torsoG.computeVertexNormals();
    addP(body,torsoG,DM.fur,0,.36,-.025);

    // 柔順服貼的薩摩耶胸前長毛圍脖（隨修長身形前移，自然順毛下垂）
    addP(body,samoyedRuffGeo(.222,.202,.198,10,.042),DM.fur,0,.425,.215);
    var ruffCard=samoyedCardGeo(.14,.13,.022);
    [
      [0,.345,.345,1.08,1.02,1,2.82,0,0],
      [-.11,.365,.305,.96,.95,1,2.72,-.48,.2],
      [.11,.365,.305,.96,.95,1,2.72,.48,-.2],
      [-.19,.285,-.01,.94,.88,1,2.85,-1.52,.18],
      [.19,.285,-.01,.94,.88,1,2.85,1.52,-.18],
      [-.185,.29,-.19,.9,.86,1,2.82,-1.62,.18],
      [.185,.29,-.19,.9,.86,1,2.82,1.62,-.18]
    ].forEach(function(q){addP(body,ruffCard,DM.furCard,q[0],q[1],q[2],q[3],q[4],q[5],q[6],q[7],q[8],true);});

    // ── 2. 四隻挺拔毛絨腿（前後腿距拉開成修長犬型步態）＋適度腿後羽毛飾毛＋三趾大雪掌 ──
    var legPts=[
      new T.Vector2(.05,0),new T.Vector2(.058,.055),new T.Vector2(.07,.135),
      new T.Vector2(.086,.215),new T.Vector2(.092,.27),new T.Vector2(.035,.3)
    ];
    var legG=new T.LatheGeometry(legPts,14),toeG=new T.SphereGeometry(.029,12,10);
    var creaseG=new T.CylinderGeometry(.0022,.0022,.025,4);
    var legFeather=samoyedCardGeo(.082,.105,.016);
    [[-.118,.215,.22,0],[.118,.215,.22,0],[-.128,.22,-.275,1],[.128,.22,-.275,1]].forEach(function(lp){
      var lg=new T.Group();lg.position.set(lp[0],lp[1],lp[2]);
      var lmat=lp[3]?DM.furSoft:DM.fur;
      addP(lg,legG,lmat,0,-.205,0,lp[3]?1.08:1.02,1,lp[3]?1.16:1.05);
      addP(lg,legFeather,DM.furCard,0,-.068,-.058,.95,.95,1,-2.35,0,0,true);
      addP(lg,new T.SphereGeometry(.062,14,10),lmat,0,-.188,.024,1.1,.62,1.2);
      [-.027,0,.027].forEach(function(tx,ti){
        addP(lg,toeG,lmat,tx,-.194,.062+(ti===1?.009:0),.96,.72,1.12);
      });
      [-.0135,.0135].forEach(function(cx){
        addP(lg,creaseG,DM.toeCrease,cx,-.195,.078,1,1,1,.78,0,0,true);
      });
      addP(lg,new T.SphereGeometry(.026,8,6),DM.pad,0,-.212,.034,1.12,.35,1.08,0,0,0,true);
      bake(lg);body.add(lg);legs.push(lg);
    });

    // ── 3. 溫柔心形毛絨薩摩耶大頭（恰到好處的柔順腮毛＋立體白吻部＋圓尖白耳） ──
    head.position.set(0,.575,.285);
    var hdG=new T.SphereGeometry(.208,34,26),HP=hdG.attributes.position;
    for(var hi=0;hi<HP.count;hi++){
      var hx=HP.getX(hi),hy=HP.getY(hi),hz=HP.getZ(hi);
      var ux=hx/.208,uy=hy/.208,uz=hz/.208,ang=Math.atan2(uy,ux);
      // 恰到好處的柔順寬腮輪廓（蓬鬆有層次但絕不爆炸）
      var halo=1+.11*Math.abs(ux)*(1-Math.max(0,uz)*.65)+Math.max(0,.16-uy)*.14;
      var wave=1+.022*Math.sin(ang*8)*(1-Math.max(0,uz)*.75);
      HP.setXYZ(hi,hx*1.14*halo*wave,hy*.99*wave,hz*1.01);
    }
    hdG.computeVertexNormals();
    addP(head,hdG,DM.fur,0,0,0);
    // 臉頰下緣柔和服貼的細絨毛（自然順著下腮往下融進胸毛）
    var cheekCard=samoyedCardGeo(.115,.105,.02);
    [-1,1].forEach(function(sd){
      addP(head,cheekCard,DM.furCard,sd*.195,-.025,.025,.95,.95,1,.14,sd*.32,-sd*1.85,true);
      addP(head,cheekCard,DM.furCard,sd*.162,-.105,.055,.95,.92,1,.26,sd*.26,-sd*2.35,true);
    });

    // 柔順一體延伸的立體狐狸犬白吻部
    var snG=new T.SphereGeometry(.108,22,16),SP2=snG.attributes.position;
    for(var si2=0;si2<SP2.count;si2++){
      var sx=SP2.getX(si2),sy=SP2.getY(si2),sz=SP2.getZ(si2);
      var f=sz>0?1-sz*2.7:1;
      SP2.setXYZ(si2,sx*1.04*Math.max(.52,f),sy*.8*Math.max(.6,f),sz*1.3);
    }
    snG.computeVertexNormals();
    addP(head,snG,DM.fur,0,-.044,.156);

    // 厚實毛絨直立薩摩耶犬耳（偏靠頭頂直立、純雪白厚毛無縫融入頭頂、內耳僅露細窄柔粉＋厚實耳內白毛）
    var earOutG=samoyedEarGeo(false),earInG=samoyedEarGeo(true);
    var earBaseG=new T.SphereGeometry(.072,12,10),earFluffG=pillowFluffGeo(.062,.028,.012);
    [-1,1].forEach(function(sd){
      var eg=new T.Group();eg.position.set(sd*.102,.132,.004);eg.rotation.set(.07,sd*.1,-sd*.11);
      addP(eg,earOutG,DM.fur,0,0,0);
      // 耳根厚實蓬毛座（讓耳朵自然從毛絨頭頂長出來，沒有貼片感）
      addP(eg,earBaseG,DM.fur,0,.018,-.004,1.18,.82,.92);
      // 柔和細窄的淡粉內耳（自然藏在厚毛耳框裡）
      addP(eg,earInG,DM.earIn,0,.042,.02,1,1,1,0,0,0,true);
      // 耳內下半部厚實蓬鬆白耳毛（還原薩摩耶毛茸茸的耳洞絨毛！）
      addP(eg,earFluffG,DM.fur,-sd*.024,.032,.024,1.05,1.0,.85,.12,0,-sd*.9,true);
      addP(eg,earFluffG,DM.fur,sd*.018,.026,.024,.88,.82,.8,.14,0,sd*.75,true);
      bake(eg);head.add(eg);
    });

    // ── 4. 靈魂五官：隨時都在溫柔微笑的薩摩耶彎彎月牙眼＋油亮黑鼻頭＋招牌天使大微笑＋搖擺小粉舌 ──
    var eyeY=.036;
    eyeNorm.position.set(0,eyeY,0);
    var ePatchG=new T.SphereGeometry(.058,18,12,Math.PI/2-.56,1.12,Math.PI/2-.48,.96);
    [-1,1].forEach(function(sd){
      var eg=new T.Group();eg.position.set(sd*.084,0,.174);eg.rotation.y=sd*.24;
      addP(eg,ePatchG,sd<0?DM.eyeL:DM.eyeR,0,0,0,1.16,.84,.48,0,0,0,true);
      eyeNorm.add(eg);
      // 柔和粉嫩腮紅
      var bl=addP(head,new T.PlaneGeometry(.088,.046),DM.blush,sd*.136,-.026,.174,1,1,1,0,sd*.42,-sd*.05,true);
      bl.renderOrder=2;
    });
    head.add(eyeNorm);
    // 開心摸摸時彎得更燦爛的大笑月牙眼
    var eyeHappy=new T.Group();
    [-1,1].forEach(function(sd){
      var ec=new T.CatmullRomCurve3([
        new T.Vector3(sd*.05,eyeY-.008,.204),
        new T.Vector3(sd*.084,eyeY+.022,.206),
        new T.Vector3(sd*.118,eyeY-.004,.190)
      ]);
      addP(eyeHappy,new T.TubeGeometry(ec,12,.0078,6,false),DM.lip,0,0,0,1,1,1,0,0,0,true);
    });
    eyeHappy.visible=false;head.add(eyeHappy);

    // 油亮心形小黑鼻＋白色高光
    var nG=new T.SphereGeometry(.034,16,12),NP=nG.attributes.position;
    for(var ni=0;ni<NP.count;ni++){
      var nx2=NP.getX(ni)*1.24,ny2=NP.getY(ni)*.84,nz2=NP.getZ(ni)*.88;
      if(ny2<0)nx2*=(1+ny2*9);
      NP.setXYZ(ni,nx2,ny2,nz2);
    }
    nG.computeVertexNormals();
    addP(head,nG,DM.nose,0,-.012,.28,1,1,1,0,0,0,true);
    addP(head,new T.SphereGeometry(.0085,8,6),new T.MeshBasicMaterial({color:'#FFFFFF'}),.011,-.002,.306,1.2,.8,.6,0,0,0,true);

    // 招牌薩摩耶「大大的天使微笑」（上揚黑唇線＋張口微笑＋可愛搖晃小粉舌）
    var smileIn=addP(head,new T.SphereGeometry(.05,14,10),DM.mouthIn,0,-.068,.218,1.26,.84,.72,0,0,0,true);
    smileIn.castShadow=false;
    var lipCurve=new T.CatmullRomCurve3([
      new T.Vector3(-.08,-.036,.216),new T.Vector3(-.046,-.074,.25),
      new T.Vector3(0,-.082,.262),
      new T.Vector3(.046,-.074,.25),new T.Vector3(.08,-.036,.216)
    ]);
    addP(head,new T.TubeGeometry(lipCurve,18,.0065,6,false),DM.lip,0,0,0,1,1,1,0,0,0,true);
    var philCurve=new T.CatmullRomCurve3([new T.Vector3(0,-.034,.28),new T.Vector3(0,-.062,.27)]);
    addP(head,new T.TubeGeometry(philCurve,5,.0045,5,false),DM.lip,0,0,0,1,1,1,0,0,0,true);
    var tongue=new T.Group();tongue.position.set(0,-.074,.248);
    var tG=new T.SphereGeometry(.042,14,10),TGP=tG.attributes.position;
    for(var tgi=0;tgi<TGP.count;tgi++){
      var tgx=TGP.getX(tgi)*.86,tgy=TGP.getY(tgi)*1.24,tgz=TGP.getZ(tgi)*.38;
      tgz+=Math.max(0,-tgy)*.34;
      TGP.setXYZ(tgi,tgx,tgy,tgz);
    }
    tG.computeVertexNormals();
    addP(tongue,tG,DM.tongue,0,-.024,.014,1,1,1,-.32,0,0,true);
    bake(tongue);head.add(tongue);
    hatMount.position.set(0,.216,.01);

    // ── 5. 比例勻稱的柔順高捲薩摩耶雲朵尾（適中蓬鬆＋點綴四片輕柔羽毛） ──
    tail.position.set(0,.395,-.38);
    addP(tail,samoyedPlumeGeo(),DM.fur,0,0,0);
    var tCard=samoyedCardGeo(.135,.115,.022);
    [
      [0,.22,-.18,1.0,1.0,1,-1.25,0,0],
      [0,.34,-.11,1.05,1.0,1,-.35,0,0],
      [0,.36,.03,.95,.95,1,.45,0,0],
      [0,.12,-.14,.92,.9,1,-1.85,0,0]
    ].forEach(function(q){addP(tail,tCard,DM.furCard,q[0],q[1],q[2],q[3],q[4],q[5],q[6],q[7],q[8],true);});
    body.add(tail);
    return {eyeHappy:eyeHappy,tongue:tongue};
  }

  /* ── 三隻寵物：立體 Q 版 3D 模型（白波斯貓 Pillow、珊瑚紅圍巾企鵝雪球、微笑大白雲薩摩耶），在土和森林中間散步、搖尾拍翅 ── */
  function petPart(g,geo,col,x,y,z,sx,sy,sz,rx,ry,rz){
    var m=mesh(geo,col,x,y,z);if(sx!=null)m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
    if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);g.add(m);return m;
  }
  function makeHappyEyes(eyeX,eyeY,eyeZ,r,col){
    var g=new T.Group();
    [-1,1].forEach(function(sd){
      var arc=mesh(new T.TorusGeometry(r,.0095,5,10,Math.PI),col||'#342D2B',sd*eyeX,eyeY-.005,eyeZ+.005);
      arc.castShadow=false;g.add(arc);
    });
    g.visible=false;return g;
  }
  function makePet3D(k){
    var root=new T.Group();root.userData.dyn=true;
    var scaleBox=new T.Group(),body=new T.Group(),head=new T.Group(),tail=new T.Group(),hatMount=new T.Group();
    var sc=k==='dg'?1.26:k==='pg'?.96:1;
    var legs=[],wings=[],scarfTail=null,tongue=null,eyeNorm=new T.Group(),eyeHappy=null,H=k==='pg'?.86:k==='dg'?1.26:.84;
    scaleBox.scale.setScalar(sc);root.add(scaleBox);scaleBox.add(body);body.add(head);head.add(hatMount);

    if(k==='cat'){
      eyeHappy=buildPillowCat(body,head,tail,legs,eyeNorm,hatMount);

    }else if(k==='pg'){
      var pgRes=buildSnowballPenguin(body,head,legs,wings,eyeNorm,hatMount);
      eyeHappy=pgRes.eyeHappy;scarfTail=pgRes.scarfTail;

    }else{
      var dgRes=buildSamoyedDog(body,head,tail,legs,eyeNorm,hatMount);
      eyeHappy=dgRes.eyeHappy;tongue=dgRes.tongue;
    }

    // 合併各關節靜態網格，維持高效能與流暢動態；保留頭飾、領飾、背飾掛點供即時 3D 換裝
    var wearHat=new T.Group(),wearNeck=new T.Group(),wearBack=new T.Group();
    wearHat.userData.dyn=wearNeck.userData.dyn=wearBack.userData.dyn=true;
    hatMount.add(wearHat);body.add(wearNeck);body.add(wearBack);
    bake(eyeNorm);bake(eyeHappy);bake(tail);
    bake(head,[eyeNorm,eyeHappy,hatMount].concat(tongue?[tongue]:[]));
    var stopB=[head,tail,wearNeck,wearBack].concat(legs,wings,scarfTail?[scarfTail]:[]);
    bake(body,stopB);
    // 隱藏點擊範圍球（供滑鼠／手指點寵物跳跳與跟隨）
    var hb=hit(k==='dg'?.65:.52,{pet:k});hb.position.set(0,k==='dg'?.54:.42,0);root.add(hb);
    return {root:root,body:body,head:head,tail:tail,legs:legs,wings:wings,scarfTail:scarfTail,tongue:tongue,eyeNorm:eyeNorm,eyeHappy:eyeHappy,hatMount:hatMount,wearHat:wearHat,wearNeck:wearNeck,wearBack:wearBack,wearAnim:{},hb:hb,H:H};
  }
  /* ── 3D 寵物服裝系統：頭飾（13款）、領飾／泳圈（11款）、背飾披風翅膀書包海灘配件（10款）＋12組一鍵套裝，貼合三隻毛孩各自骨架並支援動態晃動 ── */
  var PET_FIT={
    cat:{hatSc:.96,neck:{y:.325,z:.14,r:.148,sc:.92,tilt:.34,frontZ:.155},ring:{y:.275,z:-.02,r:.305,tube:.072,sx:1.02,sz:1.18},back:{y:.415,z:-.04,sc:.96,len:.32,up:false}},
    pg:{hatSc:1.08,neck:{y:.395,z:.012,r:.246,sc:1.06,tilt:0,frontZ:.255},ring:{y:.235,z:0,r:.355,tube:.072,sx:1.04,sz:.98},back:{y:.375,z:-.225,sc:1.0,len:.32,up:true}},
    dg:{hatSc:1.06,neck:{y:.43,z:.22,r:.218,sc:1.16,tilt:.36,frontZ:.225},ring:{y:.365,z:-.02,r:.305,tube:.075,sx:1.05,sz:1.42},back:{y:.55,z:-.04,sc:1.16,len:.42,up:false}}
  };
  var PET_SETS=[
    {id:'none',e:'🐾',name:'原本的樣子',hat:'none',neck:'none',back:'none'},
    {id:'swim_duck',e:'🦆',name:'小鴨戲水裝',hat:'snorkel',neck:'ring_duck',back:'tank'},
    {id:'swim_donut',e:'🍩',name:'甜心泳圈裝',hat:'hibiscus',neck:'ring_donut',back:'shell_pack'},
    {id:'swim_surf',e:'🏄',name:'衝浪小高手',hat:'shades',neck:'lei',back:'surf'},
    {id:'royal',e:'👑',name:'童話小王子',hat:'crown',neck:'bow',back:'cape_red'},
    {id:'strawberry',e:'🍰',name:'草莓甜點裝',hat:'strawberry',neck:'bib',back:'bag_berry'},
    {id:'bee',e:'🐝',name:'嗡嗡小蜜蜂',hat:'bee',neck:'bee',back:'wings_bee'},
    {id:'sailor',e:'🧢',name:'航海小水手',hat:'sailor',neck:'sailor',back:'bag_sailor'},
    {id:'cowboy',e:'hat-bucket',name:'荒野小牛仔',hat:'cowboy',neck:'bandana',back:'cape_red'},
    {id:'angel',e:'🪶',name:'天使雲朵裝',hat:'halo',neck:'flower',back:'wings_angel'},
    {id:'gardener',e:'👒',name:'小小園丁裝',hat:'straw',neck:'bib',back:'bag_carrot'},
    {id:'wizard',e:'🌌',name:'星空魔法師',hat:'wizard',neck:'bowtie',back:'cape_star'}
  ];
  var PET_HATS=[
    {id:'none',e:'🙆',name:'不戴頭飾'},
    {id:'snorkel',e:'🤿',name:'潛水蛙鏡'},
    {id:'hibiscus',e:'🌺',name:'海島扶桑花'},
    {id:'shades',e:'🕶️',name:'海灘墨鏡'},
    {id:'crown',e:'👑',name:'金色小皇冠'},
    {id:'beret',e:'hat-beret',name:'莓果貝雷帽'},
    {id:'straw',e:'👒',name:'蝴蝶結草帽'},
    {id:'strawberry',e:'🍒',name:'草莓小帽'},
    {id:'cowboy',e:'hat-bucket',name:'焦糖牛仔帽'},
    {id:'sailor',e:'🧢',name:'純白水手帽'},
    {id:'flower',e:'hat-flower',name:'森林花圈'},
    {id:'halo',e:'🌟',name:'天使小光環'},
    {id:'bee',e:'🐝',name:'蜜蜂小觸角'},
    {id:'wizard',e:'🎩',name:'星空魔法帽'}
  ];
  var PET_NECKS=[
    {id:'none',e:'🙆',name:'不戴領飾'},
    {id:'ring_duck',e:'🦆',name:'小黃鴨泳圈'},
    {id:'ring_donut',e:'🍩',name:'草莓甜甜圈'},
    {id:'lei',e:'🌺',name:'夏威夷花圈'},
    {id:'bow',e:'🎀',name:'蝴蝶結領結'},
    {id:'sailor',e:'🧢',name:'條紋水手領'},
    {id:'bandana',e:'💝',name:'牛仔紅領巾'},
    {id:'bib',e:'🍰',name:'草莓蕾絲兜'},
    {id:'bell',e:'🔔',name:'招財金鈴鐺'},
    {id:'flower',e:'🌼',name:'雛菊小頸環'},
    {id:'bee',e:'🐝',name:'蜜蜂小圍脖'},
    {id:'bowtie',e:'⭐',name:'星空小領結'}
  ];
  var PET_BACKS=[
    {id:'none',e:'☁️',name:'不戴背飾'},
    {id:'tank',e:'🫧',name:'迷你氧氣瓶'},
    {id:'surf',e:'🏄',name:'迷你衝浪板'},
    {id:'shell_pack',e:'🐚',name:'貝殼小背包'},
    {id:'cape_red',e:'🎁',name:'皇家紅披風'},
    {id:'cape_star',e:'🌌',name:'星空小披風'},
    {id:'wings_angel',e:'🪶',name:'天使小翅膀'},
    {id:'wings_bee',e:'🦋',name:'透明小蜂翅'},
    {id:'bag_berry',e:'🎒',name:'草莓小書包'},
    {id:'bag_carrot',e:'🧺',name:'胡蘿蔔背包'},
    {id:'bag_sailor',e:'👕',name:'水手小背包'}
  ];
  var lastPetLook={};
  function clearGroup(g){
    while(g.children.length){var ch=g.children[0];g.remove(ch);}
  }
  function makePetHat3D(id,k,anim){
    if(!id||id==='none')return null;
    var g=new T.Group(),sc=PET_FIT[k].hatSc;g.scale.setScalar(sc);
    if(id==='crown'){
      g.add(mesh(cyl(.082,.072,.058,12),'#F5CB5C',0,.028,0));
      var crRing=mesh(new T.TorusGeometry(.075,.012,6,16),'#E8B33C',0,.008,0);crRing.rotation.x=Math.PI/2;g.add(crRing);
      for(var i=0;i<5;i++){
        var a=i/5*Math.PI*2;
        var pt=mesh(cone(.026,.065,4),'#F8D674',Math.cos(a)*.068,.075,Math.sin(a)*.068);g.add(pt);
        g.add(mesh(ball(.014,1),i%2?'#A8D3E6':'#E8645A',Math.cos(a)*.068,.112,Math.sin(a)*.068));
      }
      g.add(mesh(ball(.02,1),'#E8645A',0,.032,.08));
    }else if(id==='beret'){
      var cap=mesh(ball(.118,2),'#E58A99',-.012,.042,0);cap.scale.set(1.22,.56,1.15);cap.rotation.z=.22;g.add(cap);
      var brim=mesh(new T.TorusGeometry(.088,.014,6,16),'#C96D7D',-.005,.012,0);brim.rotation.x=Math.PI/2;brim.rotation.y=.2;g.add(brim);
      var stem=mesh(cyl(.009,.011,.04,5),'#6A4B3E',-.025,.108,0);stem.rotation.z=.25;g.add(stem);
      g.add(mesh(ball(.018,1),'#F6D27A',.072,.042,.072));
    }else if(id==='straw'){
      var brm=mesh(cyl(.185,.195,.018,20),'#F1D79B',0,.016,0);g.add(brm);
      g.add(mesh(cyl(.095,.11,.085,16),'#E9C982',0,.06,0));
      g.add(mesh(cyl(.108,.112,.024,16),'#F29A8E',0,.034,0));
      [-1,1].forEach(function(sd){var bw=mesh(cone(.026,.05,4),'#F29A8E',sd*.036,.038,.114);bw.rotation.z=sd*Math.PI/2;g.add(bw);});
      g.add(mesh(ball(.016,1),'#FFF1D8',0,.038,.118));
    }else if(id==='strawberry'){
      var sb=mesh(ball(.105,2),'#E85D66',0,.072,0);sb.scale.set(1.06,1.12,1.02);g.add(sb);
      for(var sd0=0;sd0<8;sd0++){var sa=sd0/8*Math.PI*2;g.add(mesh(ball(.01,0),'#FFE89E',Math.cos(sa)*.104,.068+(sd0%2)*.03,Math.sin(sa)*.102));}
      for(var lf=0;lf<5;lf++){var la=lf/5*Math.PI*2,lm=mesh(cone(.034,.095,4),'#7CB56B',Math.cos(la)*.052,.165,Math.sin(la)*.052);lm.rotation.z=-Math.cos(la)*1.15;lm.rotation.x=Math.sin(la)*1.15;lm.scale.set(1,1,.35);g.add(lm);}
      g.add(mesh(cyl(.011,.013,.045,5),'#5E8F4E',0,.19,0));
    }else if(id==='cowboy'){
      var cb=mesh(cyl(.18,.185,.02,20),'#C68B59',0,.022,0);cb.scale.set(1.06,1,1.15);g.add(cb);
      [-1,1].forEach(function(sd){var curl=mesh(cyl(.026,.026,.22,8),'#B57A49',sd*.168,.038,0);curl.rotation.x=Math.PI/2;g.add(curl);});
      var cr=mesh(cyl(.085,.108,.11,14),'#B87D4B',0,.075,0);cr.scale.set(.95,1,1.14);g.add(cr);
      g.add(mesh(cyl(.102,.106,.024,14),'#5A3E2B',0,.04,0));
      g.add(mesh(new T.BoxGeometry(.04,.032,.018),'#F6D27A',0,.042,.112));
    }else if(id==='sailor'){
      g.add(mesh(cyl(.105,.12,.045,18),'#FFFCF6',0,.024,0));
      var top=mesh(ball(.115,2),'#FFFCF6',0,.07,0);top.scale.set(1.08,.58,1.08);g.add(top);
      g.add(mesh(cyl(.116,.118,.024,18),'#4A77A8',0,.026,0));
      g.add(mesh(ball(.02,1),'#F6D27A',0,.032,.12));
      [-1,1].forEach(function(sd){var rb=mesh(new T.BoxGeometry(.024,.09,.008),'#4A77A8',sd*.028,-.01,-.118);rb.rotation.z=sd*.25;rb.rotation.x=.3;g.add(rb);});
    }else if(id==='flower'){
      var ring=mesh(new T.TorusGeometry(.108,.018,6,18),'#7FB36E',0,.018,0);ring.rotation.x=Math.PI/2;g.add(ring);
      var fCols=['#F8C8D4','#F6D27A','#FFFFFF','#A8D3E6','#F2A497','#D8C3EC'];
      for(var fi=0;fi<6;fi++){
        var fa=fi/6*Math.PI*2,fl=mesh(blossom5G(),fCols[fi],Math.cos(fa)*.11,.036,Math.sin(fa)*.11);
        fl.scale.setScalar(.62);fl.rotation.x=.22*Math.sin(fa);fl.rotation.z=-.22*Math.cos(fa);g.add(fl);
      }
    }else if(id==='halo'){
      var hg=new T.Group();hg.position.set(0,.12,0);
      var hMat=glowMat('#FFE99B','#FFD858');
      var ring2=new T.Mesh(new T.TorusGeometry(.11,.018,8,22),hMat);ring2.rotation.x=Math.PI/2;hg.add(ring2);
      g.add(hg);anim.halo=hg;
    }else if(id==='bee'){
      var band=mesh(new T.TorusGeometry(.098,.014,6,16,Math.PI),'#3E3A39',0,-.02,0);g.add(band);
      var ants=[];
      [-1,1].forEach(function(sd){
        var ag=new T.Group();ag.position.set(sd*.05,.055,.02);
        var st=mesh(cyl(.009,.011,.13,6),'#3E3A39',sd*.028,.06,0);st.rotation.z=-sd*.35;ag.add(st);
        ag.add(mesh(ball(.032,1),'#F7CE46',sd*.058,.125,0));
        g.add(ag);ants.push(ag);
      });
      anim.ants=ants;
    }else if(id==='wizard'){
      var wb=mesh(cyl(.175,.185,.018,20),'#3B4C7A',0,.016,0);g.add(wb);
      var wc=mesh(cone(.105,.24,14),'#3B4C7A',-.012,.13,0);wc.rotation.z=.18;g.add(wc);
      g.add(mesh(cyl(.102,.106,.028,16),'#F6D27A',0,.038,0));
      g.add(mesh(new T.OctahedronGeometry(.026,0),'#FFE282',.025,.125,.068));
      g.add(mesh(ball(.02,1),'#FFE282',-.042,.245,0));
    }else if(id==='snorkel'){
      var sband=mesh(new T.TorusGeometry(.115,.014,6,18),'#3BBDE3',0,.028,-.005);sband.rotation.x=Math.PI/2;g.add(sband);
      [-1,1].forEach(function(sd){
        var srm=mesh(new T.TorusGeometry(.044,.012,7,16),'#3BBDE3',sd*.054,.036,.106);srm.scale.set(1.08,.86,1);g.add(srm);
        var sln=mesh(cyl(.04,.04,.01,14),'#A8F2FF',sd*.054,.036,.103);sln.rotation.x=Math.PI/2;sln.scale.set(1.06,1,.84);g.add(sln);
        g.add(mesh(ball(.009,0),'#FFFFFF',sd*.054-.014,.05,.11));
      });
      g.add(mesh(new T.BoxGeometry(.032,.015,.016),'#3BBDE3',0,.038,.108));
      var stube=mesh(cyl(.014,.014,.165,10),'#3BBDE3',.118,.095,.005);stube.rotation.z=-.14;g.add(stube);
      var stip=mesh(cyl(.016,.016,.038,10),'#FF8A65',.132,.182,.005);stip.rotation.z=-.14;g.add(stip);
    }else if(id==='hibiscus'){
      var hbg=new T.Group();hbg.position.set(.092,.048,.048);hbg.rotation.set(.25,.35,-.42);
      var hfl=mesh(blossom5G(),'#F76E8E',0,0,0);hfl.scale.setScalar(.92);hfl.rotation.x=Math.PI/2;hbg.add(hfl);
      var hst=mesh(cyl(.008,.01,.045,6),'#FFE066',0,0,.024);hst.rotation.x=Math.PI/2;hbg.add(hst);
      hbg.add(mesh(ball(.014,1),'#FFCC33',0,0,.048));
      [-1,1].forEach(function(sd){var hlf=mesh(ball(.038,1),'#52A96B',sd*.036,-.032,-.02);hlf.scale.set(1.35,.55,.35);hlf.rotation.z=sd*.55;hbg.add(hlf);});
      g.add(hbg);
    }else if(id==='shades'){
      var shb=mesh(new T.TorusGeometry(.11,.011,6,18,Math.PI),'#FF8C9E',0,.016,.01);shb.rotation.x=Math.PI/2;g.add(shb);
      [-1,1].forEach(function(sd){
        var sf=mesh(new T.TorusGeometry(.044,.011,7,16),'#FF8C9E',sd*.056,.038,.105);g.add(sf);
        var sl=mesh(cyl(.04,.04,.01,14),'#2B5B6E',sd*.056,.038,.103);sl.rotation.x=Math.PI/2;g.add(sl);
        g.add(mesh(ball(.009,0),'#E6FBFF',sd*.056-.014,.052,.11));
      });
      g.add(mesh(new T.BoxGeometry(.032,.012,.014),'#FF8C9E',0,.042,.106));
    }
    return g;
  }
  function makePetNeck3D(id,k){
    if(!id||id==='none')return null;
    var F=PET_FIT[k].neck,g=new T.Group();
    g.position.set(0,F.y,F.z);g.rotation.x=F.tilt;
    var fz=F.frontZ;
    if(id==='bow'){
      var col=mesh(new T.TorusGeometry(F.r,.018,7,20),'#F29A8E',0,0,0);col.rotation.x=Math.PI/2;g.add(col);
      [-1,1].forEach(function(sd){var b=mesh(cone(.042,.082,5),'#F28B82',sd*.046,-.01,fz);b.rotation.z=sd*Math.PI/2;b.scale.set(1,1,.55);g.add(b);});
      g.add(mesh(ball(.024,1),'#FFF1D8',0,-.01,fz+.014));
      g.add(mesh(ball(.022,1),'#F6D27A',0,-.05,fz+.012));
    }else if(id==='sailor'){
      var c2=mesh(new T.TorusGeometry(F.r,.028,8,20),'#4A77A8',0,.008,0);c2.rotation.x=Math.PI/2;g.add(c2);
      var trim=mesh(new T.TorusGeometry(F.r+.012,.009,6,20),'#FFFCF6',0,.006,0);trim.rotation.x=Math.PI/2;g.add(trim);
      // 胸前紅領結與雙垂帶
      [-1,1].forEach(function(sd){
        var rb=mesh(new T.BoxGeometry(.028,.095,.018),'#E2554A',sd*.026,-.055,fz+.01);rb.rotation.z=sd*.24;g.add(rb);
      });
      g.add(mesh(ball(.024,1),'#E2554A',0,-.014,fz+.018));
    }else if(id==='bandana'){
      var c3=mesh(new T.TorusGeometry(F.r,.022,7,20),'#D94B3B',0,.006,0);c3.rotation.x=Math.PI/2;g.add(c3);
      var tri=mesh(cone(.095,.14,4),'#D94B3B',0,-.07,fz+.006);tri.rotation.x=Math.PI;tri.scale.set(1.18,1,.32);g.add(tri);
      [[-.035,-.045],[.035,-.045],[0,-.088]].forEach(function(d){g.add(mesh(ball(.012,0),'#FFFCF6',d[0],d[1],fz+.025));});
    }else if(id==='bib'){
      var c4=mesh(new T.TorusGeometry(F.r,.018,7,20),'#F8C8D4',0,.005,0);c4.rotation.x=Math.PI/2;g.add(c4);
      var bib=mesh(ball(.095,2),'#FFF6EC',0,-.065,fz+.005);bib.scale.set(1.15,1.05,.32);g.add(bib);
      for(var fr=0;fr<5;fr++){var fa=-.9+fr*.45;g.add(mesh(ball(.022,1),'#F8C8D4',Math.sin(fa)*.095,-.095-Math.cos(fa)*.04,fz+.012));}
      g.add(mesh(ball(.026,1),'#E85D66',0,-.065,fz+.036));
      g.add(mesh(ball(.014,0),'#7CB56B',0,-.042,fz+.038));
    }else if(id==='bell'){
      var c5=mesh(new T.TorusGeometry(F.r,.024,8,20),'#D94B3B',0,0,0);c5.rotation.x=Math.PI/2;g.add(c5);
      var bl=mesh(ball(.044,2),'#F7CE46',0,-.038,fz+.02);g.add(bl);
      var blRing=mesh(new T.TorusGeometry(.042,.007,5,12),'#D9A520',0,-.038,fz+.02);blRing.rotation.x=Math.PI/2;g.add(blRing);
    }else if(id==='flower'){
      var c6=mesh(new T.TorusGeometry(F.r,.018,7,20),'#84B872',0,0,0);c6.rotation.x=Math.PI/2;g.add(c6);
      for(var di=0;di<7;di++){
        var da=di/7*Math.PI*2,fl2=mesh(blossom5G(),di%2?'#FFFFFF':'#FFF1B8',Math.sin(da)*(F.r+.012),-.004,Math.cos(da)*(F.r+.012));
        fl2.scale.setScalar(.55);fl2.rotation.y=da;fl2.rotation.x=Math.PI/2;g.add(fl2);
      }
    }else if(id==='bee'){
      for(var bi=0;bi<2;bi++){
        var sc0=mesh(new T.TorusGeometry(F.r+(bi?.014:.006),.028,8,20),bi?'#3E3A39':'#F7CE46',0,bi?-.026:.01,0);sc0.rotation.x=Math.PI/2;g.add(sc0);
      }
      var btail=mesh(new T.BoxGeometry(.055,.11,.025),'#F7CE46',.06,-.075,fz+.01);btail.rotation.z=.22;g.add(btail);
      var bst=mesh(new T.BoxGeometry(.057,.026,.028),'#3E3A39',.065,-.08,fz+.011);bst.rotation.z=.22;g.add(bst);
    }else if(id==='bowtie'){
      var c8=mesh(new T.TorusGeometry(F.r,.018,7,20),'#3B4C7A',0,0,0);c8.rotation.x=Math.PI/2;g.add(c8);
      [-1,1].forEach(function(sd){var b2=mesh(cone(.042,.08,5),'#3B4C7A',sd*.046,-.01,fz);b2.rotation.z=sd*Math.PI/2;b2.scale.set(1,1,.5);g.add(b2);});
      g.add(mesh(new T.OctahedronGeometry(.024,0),'#FFE282',0,-.01,fz+.018));
    }else if(id==='ring_duck'||id==='ring_donut'){
      var R=PET_FIT[k].ring;
      g.position.set(0,R.y,R.z);g.rotation.x=0;
      if(id==='ring_duck'){
        var dt=mesh(new T.TorusGeometry(R.r,R.tube,12,26),'#FFD64D',0,0,0);dt.rotation.x=Math.PI/2;dt.scale.set(R.sx,R.sz,1);g.add(dt);
        // 胸前超萌立體小黃鴨頭＋橘色鴨嘴＋側邊小鴨翅＋背後小鴨尾
        var dz=R.r*R.sz+R.tube*.38;
        var dHead=new T.Group();dHead.position.set(0,.072,dz);
        dHead.add(mesh(ball(.074,2),'#FFD64D',0,0,0));
        var dCrest=mesh(ball(.024,1),'#FFD64D',0,.074,-.008);dCrest.scale.set(.75,1.3,1.1);dHead.add(dCrest);
        var dBill=mesh(ball(.038,1),'#FF8B3D',0,-.012,.072);dBill.scale.set(1.18,.48,1.32);dHead.add(dBill);
        [-1,1].forEach(function(sd){
          dHead.add(mesh(ball(.014,1),'#2E2A2A',sd*.036,.016,.058));
          dHead.add(mesh(ball(.005,0),'#FFFFFF',sd*.036-.004,.021,.069));
          var dBlush=mesh(ball(.016,1),'#FF9E9E',sd*.052,-.012,.044);dBlush.scale.set(1.1,.65,.5);dHead.add(dBlush);
        });
        g.add(dHead);
        [-1,1].forEach(function(sd){
          var dw=mesh(ball(.052,1),'#F7C331',sd*(R.r*R.sx+R.tube*.52),.012,-.01);dw.scale.set(.45,.75,1.45);g.add(dw);
        });
        var dTail=mesh(cone(.045,.09,6),'#FFD64D',0,.048,-(R.r*R.sz+R.tube*.36));dTail.rotation.x=-.7;g.add(dTail);
      }else{
        var dnB=mesh(new T.TorusGeometry(R.r,R.tube,12,28),'#EAB87D',0,0,0);dnB.rotation.x=Math.PI/2;dnB.scale.set(R.sx,R.sz,1);g.add(dnB);
        var dnI=mesh(new T.TorusGeometry(R.r,R.tube*.92,10,26),'#F79BB3',0,.016,0);dnI.rotation.x=Math.PI/2;dnI.scale.set(R.sx,R.sz,1);g.add(dnI);
        var spC=['#FFF8D6','#7FE3D6','#FFE169','#FFFFFF','#F47B8E'];
        for(var si=0;si<16;si++){
          var sa=si/16*Math.PI*2,sr=R.r+(si%3-1)*.024;
          var sp=mesh(new T.BoxGeometry(.028,.01,.01),spC[si%5],Math.cos(sa)*sr*R.sx,R.tube*.86,Math.sin(sa)*sr*R.sz);
          sp.rotation.y=sa+.5;g.add(sp);
        }
      }
    }else if(id==='lei'){
      var cl=mesh(new T.TorusGeometry(F.r,.02,7,20),'#6BB674',0,0,0);cl.rotation.x=Math.PI/2;g.add(cl);
      var lc=['#F77A94','#FFE066','#FFFFFF','#6CD6CE'];
      for(var li=0;li<8;li++){
        var la=li/8*Math.PI*2,lf=mesh(blossom5G(),lc[li%4],Math.sin(la)*(F.r+.016),-.004,Math.cos(la)*(F.r+.016));
        lf.scale.setScalar(.62);lf.rotation.y=la;lf.rotation.x=Math.PI/2;g.add(lf);
      }
    }
    return g;
  }
  function makePetBack3D(id,k,anim){
    if(!id||id==='none')return null;
    var F=PET_FIT[k].back,g=new T.Group();
    g.position.set(0,F.y,F.z);g.scale.setScalar(F.sc);
    if(id==='cape_red'||id==='cape_star'){
      var col=id==='cape_red'?'#C83E46':'#35487A',trimCol='#F6D27A';
      var cg=new T.Group();
      var cp=new T.Mesh(new T.CylinderGeometry(.14,.26,F.len,14,1,true,Math.PI*.62,Math.PI*.76),new T.MeshToonMaterial({color:col,gradientMap:GM,side:T.DoubleSide}));
      if(F.up){cp.position.set(0,-.14,.06);cp.rotation.x=.28;}
      else{cp.position.set(0,.02,-.06);cp.rotation.x=1.42;}
      cp.castShadow=true;cg.add(cp);
      // 披風金色滾邊與領扣
      var hem=mesh(new T.TorusGeometry(.25,.014,6,14,Math.PI*.76),trimCol,0,F.up?-.29:-.02,F.up?.02:-.24);
      hem.rotation.x=F.up?Math.PI/2+.25:.15;hem.rotation.z=Math.PI*.62;cg.add(hem);
      cg.add(mesh(ball(.028,1),trimCol,0,F.up?.02:.03,F.up?-.04:.14));
      if(id==='cape_star'){
        [[-.07,-.06,-.12],[.08,-.04,-.16],[0,-.08,-.2]].forEach(function(st){
          cg.add(mesh(new T.OctahedronGeometry(.022,0),'#FFE282',st[0],F.up?st[1]-.08:st[1]+.05,F.up?-.08:st[2]));
        });
      }
      g.add(cg);anim.cape=cg;
    }else if(id==='wings_angel'||id==='wings_bee'){
      var isBee=id==='wings_bee',ws=[];
      var wMat=isBee
        ?new T.MeshToonMaterial({color:'#DCF4FF',gradientMap:GM,transparent:true,opacity:.78})
        :new T.MeshToonMaterial({color:'#FFFDF8',gradientMap:GM});
      [-1,1].forEach(function(sd){
        var wg=new T.Group();
        wg.position.set(sd*(F.up?.07:.085),F.up?.04:.04,F.up?-.02:.02);
        if(isBee){
          var w1=new T.Mesh(new T.SphereGeometry(.11,14,10),wMat);w1.scale.set(1.35,.72,.22);w1.position.set(sd*.11,.05,-.02);w1.rotation.z=sd*.35;wg.add(w1);
          var w2=new T.Mesh(new T.SphereGeometry(.075,12,8),wMat);w2.scale.set(1.25,.68,.2);w2.position.set(sd*.085,-.03,-.03);w2.rotation.z=-sd*.15;wg.add(w2);
        }else{
          for(var f0=0;f0<3;f0++){
            var fm=new T.Mesh(new T.SphereGeometry(.092-f0*.014,14,10),wMat);
            fm.scale.set(1.45,.62,.28);fm.position.set(sd*(.105+f0*.012),.045-f0*.045,-.01-f0*.02);fm.rotation.z=sd*(.42-f0*.24);fm.castShadow=true;wg.add(fm);
          }
          wg.add(mesh(ball(.024,1),'#F6D27A',sd*.02,.01,.01));
        }
        g.add(wg);ws.push(wg);
      });
      anim.wings=ws;anim.bee=isBee;
    }else if(id==='bag_berry'||id==='bag_carrot'||id==='bag_sailor'){
      var bg=new T.Group();
      if(F.up){bg.position.set(0,-.04,-.06);}else{bg.position.set(0,.05,-.02);bg.rotation.x=-.15;}
      if(id==='bag_berry'){
        var bb=mesh(ball(.11,2),'#E85D66',0,0,0);bb.scale.set(1.05,1.12,.78);bg.add(bb);
        for(var s0=0;s0<5;s0++)bg.add(mesh(ball(.01,0),'#FFE89E',(s0-2)*.032,-.01+(s0%2)*.035,-.08));
        for(var l0=0;l0<4;l0++){var la0=l0*1.57+.4;bg.add(mesh(cone(.028,.07,4),'#7CB56B',Math.cos(la0)*.04,.11,Math.sin(la0)*.03));}
      }else if(id==='bag_carrot'){
        var bc=mesh(cone(.095,.24,12),'#F28D43',0,-.01,0);bc.rotation.x=Math.PI;bc.scale.set(1.05,1,.78);bg.add(bc);
        for(var cl0=0;cl0<3;cl0++){var lf0=mesh(cone(.024,.095,4),'#7CB56B',(cl0-1)*.032,.14,0);lf0.rotation.z=(cl0-1)*-.28;bg.add(lf0);}
      }else{
        var bs=mesh(new T.BoxGeometry(.18,.18,.11),'#4A77A8',0,0,0);bg.add(bs);
        bg.add(mesh(new T.BoxGeometry(.186,.036,.116),'#FFFCF6',0,.035,0));
        bg.add(mesh(new T.BoxGeometry(.186,.036,.116),'#FFFCF6',0,-.04,0));
        bg.add(mesh(ball(.024,1),'#F6D27A',0,.035,-.062));
      }
      // 可愛奶油背帶
      [-1,1].forEach(function(sd){var str=mesh(new T.TorusGeometry(.095,.012,5,12),'#FFF1D8',sd*.072,0,.04);str.rotation.y=Math.PI/2;bg.add(str);});
      g.add(bg);
    }else if(id==='tank'||id==='surf'||id==='shell_pack'){
      var sg=new T.Group();
      if(F.up){sg.position.set(0,-.04,-.06);}else{sg.position.set(0,.06,-.02);sg.rotation.x=-.15;}
      if(id==='tank'){
        [-1,1].forEach(function(sd){
          var tk=mesh(cyl(.042,.042,.17,12),'#F6C846',sd*.052,0,0);sg.add(tk);
          sg.add(mesh(ball(.042,1),'#F6C846',sd*.052,.085,0));
          sg.add(mesh(ball(.042,1),'#F6C846',sd*.052,-.085,0));
          sg.add(mesh(cyl(.014,.016,.038,8),'#8BB8D4',sd*.052,.135,0));
          sg.add(mesh(ball(.018,1),'#3E3A39',sd*.052,.155,0));
        });
        sg.add(mesh(new T.BoxGeometry(.16,.024,.095),'#4E7AA8',0,.03,0));
        sg.add(mesh(new T.BoxGeometry(.16,.024,.095),'#4E7AA8',0,-.04,0));
        [-1,1].forEach(function(sd){var str2=mesh(new T.TorusGeometry(.088,.011,5,12),'#FFF1D8',sd*.068,0,.036);str2.rotation.y=Math.PI/2;sg.add(str2);});
        var bubs=[],bMat=new T.MeshToonMaterial({color:'#B8F4FF',gradientMap:GM,transparent:true,opacity:.78});
        for(var bi=0;bi<3;bi++){
          var bm=new T.Mesh(new T.SphereGeometry(.016+bi*.005,10,8),bMat);
          bm.position.set((bi-1)*.04,.22+bi*.04,-.02);sg.add(bm);bubs.push(bm);
        }
        anim.bubbles=bubs;
      }else if(id==='surf'){
        var sbG=new T.Group();sbG.rotation.z=.48;
        if(!F.up)sbG.rotation.x=1.42;
        var brd=mesh(ball(.13,2),'#67D4CA',0,0,0);brd.scale.set(.68,2.25,.2);sbG.add(brd);
        var stp=mesh(ball(.126,2),'#F78C9C',0,0,.003);stp.scale.set(.24,2.18,.21);sbG.add(stp);
        var strp1=mesh(new T.BoxGeometry(.165,.032,.056),'#FFF8EC',0,.09,0);sbG.add(strp1);
        var strp2=mesh(new T.BoxGeometry(.155,.032,.056),'#FFF8EC',0,-.09,0);sbG.add(strp2);
        var fin=mesh(cone(.03,.075,4),'#FFF8EC',0,-.17,-.042);fin.rotation.x=-Math.PI/2;fin.scale.set(.4,1,1);sbG.add(fin);
        sg.add(sbG);
        [-1,1].forEach(function(sd){var str3=mesh(new T.TorusGeometry(.085,.011,5,12),'#FFF1D8',sd*.062,0,.032);str3.rotation.y=Math.PI/2;sg.add(str3);});
      }else{
        var shG=new T.Group();
        for(var ri=-2;ri<=2;ri++){
          var rib=mesh(ball(.062,2),ri%2?'#E9D6FF':'#D4B3FA',ri*.028,.012-Math.abs(ri)*.01,0);
          rib.scale.set(.56,1.55-Math.abs(ri)*.16,.65);rib.rotation.z=-ri*.24;shG.add(rib);
        }
        shG.add(mesh(ball(.03,1),'#FFFDF8',0,-.055,-.042));
        sg.add(shG);
        [-1,1].forEach(function(sd){var str4=mesh(new T.TorusGeometry(.09,.011,5,12),'#FFF1D8',sd*.068,0,.036);str4.rotation.y=Math.PI/2;sg.add(str4);});
      }
      g.add(sg);
    }
    return g;
  }
  function setPetLook(p,cfg){
    if(!p||!p.m)return;
    cfg=cfg||{};
    var hat=cfg.hat||'none',neck=cfg.neck||'none',back=cfg.back||'none';
    var sig=hat+'|'+neck+'|'+back;
    if(p.lookSig===sig)return;
    p.lookSig=sig;p.look={hat:hat,neck:neck,back:back};
    clearGroup(p.m.wearHat);clearGroup(p.m.wearNeck);clearGroup(p.m.wearBack);
    var anim={};p.m.wearAnim=anim;
    var hObj=makePetHat3D(hat,p.k,anim);if(hObj)p.m.wearHat.add(hObj);
    var nObj=makePetNeck3D(neck,p.k);if(nObj)p.m.wearNeck.add(nObj);
    var bObj=makePetBack3D(back,p.k,anim);if(bObj)p.m.wearBack.add(bObj);
    // 有戴自選頭飾時先收起節日帽避免重疊
    p.m.hatMount.children.forEach(function(ch){if(ch!==p.m.wearHat)ch.visible=(hat==='none');});
  }
  function applyPetLooks(map){
    lastPetLook=map||{};
    pets.forEach(function(p){setPetLook(p,lastPetLook[p.k]);});
  }
  function petInfo(k){
    var p=pets.filter(function(o){return o.k===k;})[0];if(!p)return null;
    var petted=people.some(function(h){return h.state==='play'&&h.with===p;});
    var d='idle',x='';
    if(p.pAct){d='act';x=p.pAct.k;}
    else if(p.goPAct){d='goact';x=p.goPAct.k;}
    else if(petted){d='petted';}
    else if(p.nap>0){d='nap';}
    else if(p.wait>12){d='stay';}
    else if(p.inPG){d='pg';}
    else if(p.wait<=0){d='walk';}
    return {k:k,d:d,x:x,set:PET_PG.set,pgOpen:!!(LAND_GEO[PG_LAND]&&LAND_GEO[PG_LAND].open),look:p.look||lastPetLook[k]||{hat:'none',neck:'none',back:'none'}};
  }
  function petCmd(k,cmd){
    var p=pets.filter(function(o){return o.k===k;})[0];if(!p)return 'fail';
    if(cmd==='stop'){
      if(p.pAct||p.goPAct)endPetAct(p);
      p.via=[];p.ta=p.ang;p.tr=p.r;p.nap=0;p.napT=0;p.wait=20;p.face=az;p.hop=.45;p.happyT=1.4;
      return 'ok';
    }
    if(cmd==='hop'){tapPet(p);return 'ok';}
    if(cmd==='nap'){
      if(p.pAct||p.goPAct)endPetAct(p);
      p.via=[];p.ta=p.ang;p.tr=p.r;p.nap=1;p.napT=12;p.wait=12;p.zzzT=.3;
      return 'ok';
    }
    if(cmd==='walk'){
      if(p.pAct||p.goPAct)endPetAct(p);
      p.nap=0;p.napT=0;
      if(p.inPG){petRouteHome(p);return 'ok';}
      for(var n=0;n<8;n++){
        var ta=p.ang+(Math.random()<.5?1:-1)*(.9+Math.random()*1.4),tr=RING[0]+Math.random()*(RING[1]-RING[0]);
        if(!blocked(Math.cos(ta)*tr,Math.sin(ta)*tr)&&pathOk(p.ang,p.r,ta,tr)){p.via=[];p.ta=ta;p.tr=tr;p.wait=0;return 'ok';}
      }
      p.wait=0;return 'ok';
    }
    if(cmd==='who:syue'||cmd==='who:ling'){
      var hk=cmd.slice(4),hu=people.filter(function(o){return o.k===hk;})[0];if(!hu)return 'fail';
      if(p.pAct||p.goPAct)endPetAct(p);
      p.nap=0;p.napT=0;
      if(hu.land===LAND_GEO[PG_LAND]){
        var tpg=PGP((Math.random()-.5)*2.2,-2.4);petRouteToPG(p,tpg);return 'ok';
      }
      if(hu.land||TREE_STATES[hu.state])return 'fail';
      var ta0=hu.ang+(Math.random()<.5?.18:-.18),tr0=Math.max(RING[0],Math.min(RING[1],hu.r));
      if(p.inPG){var L0=LAND_GEO[PG_LAND];p.via=[gate(L0),{a:PG_A,r:RINGW},{a:PG_A,r:EXIT_R}];p.ta=ta0;p.tr=tr0;p.inPG=false;p.wait=0;return 'ok';}
      p.via=[];p.ta=ta0;p.tr=tr0;p.wait=0;return 'ok';
    }
    if(cmd==='swap'){switchPetSet(1-PET_PG.set,true);return 'ok';}
    if(cmd.indexOf('act:')===0){
      var ak=cmd.slice(4);
      if(!LAND_GEO[PG_LAND]||!LAND_GEO[PG_LAND].open)return 'fail';
      var needSet=(ak==='pet_seesaw'||ak==='pet_carousel')?1:0;
      if(PET_PG.set!==needSet)switchPetSet(needSet,false);
      var obj=ak==='pet_tower'?PET_PG.tower:ak==='pet_pool'?PET_PG.pool:ak==='pet_tramp'?PET_PG.tramp:ak==='pet_seesaw'?PET_PG.seesaw:ak==='pet_carousel'?PET_PG.carousel:null;
      if(!obj)return 'fail';
      if(Array.isArray(obj.occ)){
        var si=obj.occ.indexOf(p);if(si>=0)return 'ok';
        si=obj.occ.indexOf(null);if(si<0)return 'busy';
        goPetAct(p,ak,si,'main');return 'ok';
      }
      if(obj.occ&&obj.occ!==p)return 'busy';
      goPetAct(p,ak,0,ak==='pet_tower'&&p.k==='cat'?'full':'main');return 'ok';
    }
    return 'fail';
  }
  function tickPetWear(p,walking,happy){
    var A=p&&p.m&&p.m.wearAnim;if(!A)return;
    if(A.halo){A.halo.position.y=.12+Math.sin(now*3.2+p.ang)*.014;A.halo.rotation.y=now*.8;}
    if(A.ants){A.ants.forEach(function(ag,i){ag.rotation.z=Math.sin(now*(happy?14:5.5)+i*1.2)*(happy?.22:.1);});}
    if(A.wings){
      var freq=A.bee?(happy?26:16):(happy?12:walking?7.5:3.2);
      var amp=A.bee?.38:(happy?.34:walking?.22:.1);
      var fl=Math.sin(now*freq+p.ang)*amp;
      A.wings[0].rotation.y=-.25-fl;A.wings[1].rotation.y=.25+fl;
    }
    if(A.cape){A.cape.rotation.x=Math.sin(now*(walking?9:2.2))*(walking?.1:.03);}
    if(A.bubbles){A.bubbles.forEach(function(bm,i){var ph=(now*1.1+i*.34)%1;bm.position.y=.18+ph*.18;bm.position.x=(i-1)*.04+Math.sin(now*3+i*2)*.018;bm.scale.setScalar(.7+.45*Math.sin(ph*Math.PI));});}
  }
  var PET_LINES={
    cat:['喵～ 🐾','呼嚕呼嚕…','今天想曬太陽 ☀️','摸摸頭好舒服','魚乾在哪裡 🐟','本喵很優雅 🎀'],
    pg:['啾啾！ 🐧','紅圍巾暖暖的 ❤️','搖搖擺擺散步中','想跟你們去玩！','拍拍小翅膀 ✨','今天好開心～'],
    dg:['汪汪！ ☁️','最喜歡學和綾了 💗','尾巴搖不停～','一起去追蝴蝶！','微笑大白雲出動 ✨','摸摸我摸摸我！']
  };
  function petLine(p){
    var L=(PET_LINES[p.k]||['～']).slice();
    if(wx.w==='rain')L.push(p.k==='pg'?'雨天也喜歡 ☔':'毛毛淋濕了 ☔');
    if(wx.w==='snow')L.push(p.k==='pg'?'下雪了好棒！❄️':'毛毛好暖和 ❄️');
    if(phase==='night')L.push('星星好亮 ✨');
    return L[Math.floor(Math.random()*L.length)];
  }
  function petBubble(p,t,dur){
    if(!p||!p.spr)return;
    if(p.bub){p.spr.remove(p.bub);p.bub.material.map.dispose();p.bub.material.dispose();p.bub=null;}
    var c=document.createElement('canvas'),x=c.getContext('2d'),f='26px Huninn, "PingFang TC", sans-serif';x.font=f;
    var line=GardenIcons.line(x,t,26),w=Math.min(400,line.width+38);c.width=w+12;c.height=76;x=c.getContext('2d');x.font=f;
    rr(x,6,6,w,48,20);x.fillStyle='#FFFCF6';x.fill();x.lineWidth=4.5;x.strokeStyle='#594C43';x.stroke();
    x.beginPath();x.moveTo(c.width/2-8,52);x.lineTo(c.width/2,70);x.lineTo(c.width/2+8,52);x.fillStyle='#FFFCF6';x.fill();x.stroke();x.fillRect(c.width/2-6,48,12,6);
    x.fillStyle='#3E3A39';x.textAlign='center';x.textBaseline='middle';line.draw(x,6+w/2,31,w-16);
    var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
    var s=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:false}));
    s.renderOrder=12;s.center.set(.5,0);var k=.0062;s.scale.set(c.width*k,c.height*k,1);s.position.y=(p.H||.85)+.28;s.layers.set(1);
    p.spr.add(s);p.bub=s;p.bubT=dur||2.4;
  }
  function tapPet(p,txt){
    if(!p)return;
    p.nap=0;p.napT=0;p.hop=.5;p.happyT=1.6;
    if(cam)p.face=Math.atan2(cam.position.x-p.x,cam.position.z-p.z);
    petBubble(p,txt||petLine(p),2.5);
    hearts(p.x,(p.H||.85)+.28,p.z,2);
  }
  function addPets(){
    ['cat','pg','dg'].forEach(function(k,i){
      var m=makePet3D(k);
      var sh=new T.Mesh(new T.CircleGeometry(k==='dg'?.52:.34,16),new T.MeshBasicMaterial({color:'#000000',transparent:true,opacity:.13,depthWrite:false}));
      sh.rotation.x=-Math.PI/2;
      scene.add(m.root);scene.add(sh);
      var ang=i*2.1+.9;
      var petObj={k:k,spr:m.root,hb:m.hb,sh:sh,m:m,H:m.H,ang:ang,r:5.25,ta:ang,tr:5.25,face:ang+Math.PI/2,wait:1+i,walkT:0,hop:0,blink:1.5+i*1.1,happyT:0,nap:0,napT:0,zzzT:0,bub:null,bubT:0,x:Math.cos(ang)*5.25,z:Math.sin(ang)*5.25,look:{hat:'none',neck:'none',back:'none'},lookSig:''};
      pets.push(petObj);
      if(lastPetLook[k])setPetLook(petObj,lastPetLook[k]);
    });
    return Promise.resolve();
  }
  // ── 寵物遊樂區互動系統：五款設施（兩組輪流呈現）＋跨區尋路＋專屬遊玩動畫 ──
  var PET_PG_LINES={
    pet_tower:{cat:['呼嚕嚕～最高的地方！','毛線球別跑～','視野超好喵 🐾'],pg:['哇～好高的塔！'],dg:['汪！我在下面看你！']},
    pet_pool:{pg:['衝呀～咕嚕嚕！','滑水好涼快 💧','小鴨陪我玩～'],cat:['水冰冰的喵…'],dg:['汪！水花噴起來了！']},
    pet_tramp:{dg:['ㄉㄨㄞ ㄉㄨㄞ～飛高高！','哈哈超好玩汪！','彈起來囉 ✨'],cat:['好彈喔喵！'],pg:['噗通噗通跳起來！']},
    pet_seesaw:{cat:['換我高高囉喵～'],pg:['一上一下好好玩！'],dg:['汪！一起翹翹板！']},
    pet_carousel:{cat:['旋轉木馬好夢幻喵 ✨'],pg:['轉圈圈囉～嘎嘎！'],dg:['汪汪！一起搭木馬！']}
  };
  function petSayPG(p,k){
    var m=PET_PG_LINES[k],arr=(m&&(m[p.k]||m.cat))||['好玩～'];
    petBubble(p,arr[Math.floor(Math.random()*arr.length)],2.2);
  }
  function petRouteToPG(p,t){
    var L=LAND_GEO[PG_LAND];
    if(p.inPG||p.r>ISL+.4){p.via=[];p.ta=t.a;p.tr=t.r;}
    else{
      var isFar=far(p.ang,p.r),X=exitTo(isFar?['orchard','hill']:['west','lake'],PG_A),v=[];
      if(!isFar)v.push({a:p.ang,r:Math.min(p.r,INNER)},{a:X.a,r:INNER});
      v.push({a:X.a,r:EXIT_R},{a:X.a,r:RINGW},{a:PG_A,r:RINGW},gate(L));
      p.via=v;p.ta=t.a;p.tr=t.r;
    }
    p.inPG=true;p.wait=0;p.nap=0;p.napT=0;
  }
  function petRouteHome(p){
    var L=LAND_GEO[PG_LAND],ta=PG_A+.25+(Math.random()-.5)*.8,tr=RING[0]+Math.random()*(RING[1]-RING[0]);
    for(var n=0;n<6;n++){var a0=PG_A+(Math.random()-.5)*1.4,r0=RING[0]+Math.random()*(RING[1]-RING[0]);if(!blocked(Math.cos(a0)*r0,Math.sin(a0)*r0)&&pathOk(PG_A,EXIT_R,a0,r0)){ta=a0;tr=r0;break;}}
    p.via=[gate(L),{a:PG_A,r:RINGW},{a:PG_A,r:EXIT_R}];p.ta=ta;p.tr=tr;p.inPG=false;p.wait=0;p.nap=0;
  }
  function petPGFree(p){return !p.pAct&&!p.goPAct;}
  function petActEntry(k,i,mode){
    if(k==='pet_tower'){var tw=PET_PG.tower;return PGP(tw.x+.32,tw.z-.74);}
    if(k==='pet_pool'){var pl=PET_PG.pool;return PGP(pl.x-1.26,pl.z);}
    if(k==='pet_tramp'){var tr=PET_PG.tramp;return PGP(tr.x,tr.z-.92);}
    if(k==='pet_seesaw'){var ss=PET_PG.seesaw;return PGP(ss.x+(i===0?-.86:.86),ss.z-.48);}
    if(k==='pet_carousel'){var cr=PET_PG.carousel;return PGP(cr.x,cr.z-1.26);}
    return PGP(0,-3.2);
  }
  function endPetAct(p){
    var g=p.pAct||p.goPAct;
    if(g){
      var obj=g.k==='pet_tower'?PET_PG.tower:g.k==='pet_pool'?PET_PG.pool:g.k==='pet_tramp'?PET_PG.tramp:g.k==='pet_seesaw'?PET_PG.seesaw:g.k==='pet_carousel'?PET_PG.carousel:null;
      if(obj){
        if(Array.isArray(obj.occ)){if(obj.occ[g.i]===p)obj.occ[g.i]=null;}
        else if(obj.occ===p)obj.occ=null;
      }
      if(p.pAct){var ex=petActEntry(g.k,g.i,g.mode);p.ang=ex.a;p.r=ex.r;}
    }
    p.pAct=null;p.goPAct=null;p.via=[];p.wait=1.2+Math.random()*2;
    if(p.m){p.m.body.rotation.x=0;p.m.body.rotation.z=0;p.m.body.position.y=0;}
  }
  function goPetAct(p,k,i,mode){
    if(!LAND_GEO[PG_LAND]||!LAND_GEO[PG_LAND].open)return false;
    if(p.pAct||p.goPAct)endPetAct(p);
    var obj=k==='pet_tower'?PET_PG.tower:k==='pet_pool'?PET_PG.pool:k==='pet_tramp'?PET_PG.tramp:k==='pet_seesaw'?PET_PG.seesaw:k==='pet_carousel'?PET_PG.carousel:null;
    if(!obj)return false;
    if(Array.isArray(obj.occ))obj.occ[i]=p;else obj.occ=p;
    p.goPAct={k:k,i:i||0,mode:mode||'main'};
    petRouteToPG(p,petActEntry(k,i||0,mode||'main'));
    return true;
  }
  function startPetAct(p){
    var g=p.goPAct;p.goPAct=null;p.via=[];
    var st0=g.k==='pet_pool'?'climb':g.k==='pet_tower'?(g.mode==='perch'?'jump1':'yarn'):'on';
    p.pAct={k:g.k,i:g.i,mode:g.mode,step:st0,t:0,left:10+Math.random()*5,n:2,fxT:.5};
    p.happyT=Math.max(p.happyT,2.2);
    petSayPG(p,g.k);
  }
  function tryPetAct(p){
    if(!LAND_GEO[PG_LAND]||!LAND_GEO[PG_LAND].open)return false;
    if(PET_PG.set===0){
      var pref=p.k==='cat'?['pet_tower','pet_tramp']:p.k==='pg'?['pet_pool','pet_tramp']:['pet_tramp','pet_pool','pet_tower'];
      for(var j=0;j<pref.length;j++){
        var ak=pref[j],obj=ak==='pet_tower'?PET_PG.tower:ak==='pet_pool'?PET_PG.pool:PET_PG.tramp;
        if(obj&&!obj.occ){
          var md=ak==='pet_tower'?(p.k==='cat'?'full':'yarn'):'main';
          return goPetAct(p,ak,0,md);
        }
      }
      return false;
    }else{
      var cr=PET_PG.carousel,ss=PET_PG.seesaw;
      // 有人在木馬或翹翹板上時，其他毛孩很喜歡跑去湊熱鬧！
      var hasSS=ss&&ss.occ.some(Boolean),hasCR=cr&&cr.occ.some(Boolean);
      var order=(hasSS&&!hasCR)?['pet_seesaw','pet_carousel']:(hasCR&&!hasSS)?['pet_carousel','pet_seesaw']:(Math.random()<.5?['pet_seesaw','pet_carousel']:['pet_carousel','pet_seesaw']);
      for(var j2=0;j2<order.length;j2++){
        var ak2=order[j2],o2=ak2==='pet_seesaw'?ss:cr;
        if(!o2)continue;
        var slot=o2.occ.indexOf(null);
        if(slot>=0)return goPetAct(p,ak2,slot,'main');
      }
      return false;
    }
  }
  function switchPetSet(nextIdx,manual){
    if(!PET_PG.setA||!PET_PG.setB)return PET_PG.set;
    var to=nextIdx!=null?(nextIdx%2):(1-PET_PG.set);
    if(to===PET_PG.set&&!manual)return PET_PG.set;
    pets.forEach(function(p){if(p.pAct||p.goPAct)endPetAct(p);});
    var oldG=PET_PG.set===0?PET_PG.setA:PET_PG.setB,newG=to===0?PET_PG.setA:PET_PG.setB;
    PET_PG.set=to;PET_PG.autoT=95;PET_PG.swSpin=2.2;
    oldG.visible=false;newG.visible=true;
    var cc=PGWp(0,-1.4);growIn(newG,cc.x,cc.z);
    for(var b=0;b<2;b++)burst(cc.x+(b?1.2:-1.2),.5,cc.z,10,b?'#F6D27A':'#F8C8D4');
    if(manual){
      SND.sfx('chime');
      // 切換後馬上邀請 1～2 隻空閒毛孩來體驗新設施！
      var invited=0;
      pets.forEach(function(p){if(invited<2&&petPGFree(p)){if(tryPetAct(p))invited++;}});
      actHook('pet_switch',[to===0?'setA':'setB']);
    }
    return PET_PG.set;
  }
  function callPetAct(k){
    if(k==='pet_switch'){switchPetSet(1-PET_PG.set,true);return [PET_PG.set===0?'setA':'setB'];}
    var who=[];
    if(k==='pet_tower'){
      if(PET_PG.tower){
        var tw0=PET_PG.tower;tw0.vel+=4.6;tw0.spVel+=6.4;
        var twW=PGW(tw0.x+.32,.78,tw0.z-.34);burst(twW.x,twW.y,twW.z,8,'#F8C8D4');
        var spW0=PGW(tw0.x+.52,1.25,tw0.z-.24);burst(spW0.x,spW0.y,spW0.z,6,'#F6D27A');
      }
      var list=pets.filter(petPGFree).sort(function(a,b){return (a.k==='cat'?0:1)-(b.k==='cat'?0:1);});
      if(PET_PG.tower&&!PET_PG.tower.occ&&list[0]){
        var md=list[0].k==='cat'?'full':'yarn';
        goPetAct(list[0],'pet_tower',0,md);who.push(list[0].k);
      }
    }else if(k==='pet_pool'){
      if(PET_PG.pool){PET_PG.pool.splash=1;var plW=PGW(PET_PG.pool.x,.22,PET_PG.pool.z);burst(plW.x,plW.y,plW.z,10,'#9BE2FA');}
      var list2=pets.filter(petPGFree).sort(function(a,b){return (a.k==='pg'?0:1)-(b.k==='pg'?0:1);});
      if(PET_PG.pool&&!PET_PG.pool.occ&&list2[0]){goPetAct(list2[0],'pet_pool',0,'main');who.push(list2[0].k);}
    }else if(k==='pet_tramp'){
      if(PET_PG.tramp){PET_PG.tramp.dip=-.11;var trW=PGW(PET_PG.tramp.x,.42,PET_PG.tramp.z);burst(trW.x,trW.y,trW.z,8,'#F6D27A');}
      var list3=pets.filter(petPGFree).sort(function(a,b){return (a.k==='dg'?0:1)-(b.k==='dg'?0:1);});
      if(PET_PG.tramp&&!PET_PG.tramp.occ&&list3[0]){goPetAct(list3[0],'pet_tramp',0,'main');who.push(list3[0].k);}
    }else if(k==='pet_seesaw'){
      if(PET_PG.seesaw)PET_PG.seesaw.vel+=1.4;
      pets.filter(petPGFree).forEach(function(p){var si=PET_PG.seesaw.occ.indexOf(null);if(si>=0){goPetAct(p,'pet_seesaw',si,'main');who.push(p.k);}});
    }else if(k==='pet_carousel'){
      if(PET_PG.carousel)PET_PG.carousel.spd=1.25;
      pets.filter(petPGFree).forEach(function(p){var ci=PET_PG.carousel.occ.indexOf(null);if(ci>=0){goPetAct(p,'pet_carousel',ci,'main');who.push(p.k);}});
    }
    SND.sfx('pop');actHook(k,who);return who;
  }
  function petActStep(p,dt){
    var A=p.pAct,m=p.m;A.t+=dt;p.happyT=Math.max(p.happyT,.45);
    var posW=null,face=p.face,yOff=0,pitchX=0,rollZ=0;
    if(A.k==='pet_tower'){
      var tw=PET_PG.tower;
      if(A.step==='yarn'){
        // 雙爪立起來歡快撲抓珊瑚粉毛線球（連帶震動彈簧逗貓棒！）
        posW=PGW(tw.x+.32,0,tw.z-.74);face=FACE_PG_OUT;
        var bat=Math.sin(A.t*9.5),hopY=Math.abs(Math.sin(A.t*4.75))*.14;
        posW.y+=hopY;pitchX=p.k==='pg'?-.12:-.32-Math.max(0,bat)*.12;
        A.fxT-=dt;
        if(A.fxT<=0){
          A.fxT=.95+Math.random()*.45;
          tw.vel+=(A.t%1.9<.95?1:-1)*(3.4+Math.random()*1.6);
          tw.spVel+=(Math.random()<.5?1:-1)*3.2;
          var yw=PGW(tw.x+.32,.78,tw.z-.34);burst(yw.x,yw.y,yw.z,5,'#F8C8D4');
        }
        if(p.k==='pg'){m.wings[0].rotation.z=-1.15-Math.abs(bat)*.38;m.wings[1].rotation.z=1.15+Math.abs(bat)*.38;}
        else{m.legs[0].rotation.x=-1.15-Math.max(0,bat)*.75;m.legs[1].rotation.x=-1.15-Math.max(0,-bat)*.75;}
        if(A.mode==='full'&&A.t>=4.2){A.step='jump1';A.t=0;tw.vel+=2.8;}
        else if(A.mode!=='full'){A.left-=dt;if(A.left<=0)endPetAct(p);}
      }else if(A.step==='jump1'){
        // 第一躍：從前面輕盈躍上中層雲朵跳台（y=0.92）
        var u=Math.min(1,A.t/.46);
        var p0=PGW(tw.x+.32,0,tw.z-.74),p1=PGW(tw.x+.34,.92,tw.z-.08);
        posW=p0.lerp(p1,u);posW.y+=Math.sin(u*Math.PI)*.38;face=FACE_PG_OUT+.25;pitchX=-.22*Math.sin(u*Math.PI);
        if(A.t>=.46){A.step='mid';A.t=0;tw.spVel+=6.2;var sw1=PGW(tw.x+.52,1.25,tw.z-.24);burst(sw1.x,sw1.y,sw1.z,6,'#F6D27A');}
      }else if(A.step==='mid'){
        // 中層停一下：開心拍打彈簧羽毛逗貓棒，讓它ㄉㄨㄞ ㄉㄨㄞ晃！
        posW=PGW(tw.x+.34,.92,tw.z-.08);face=FACE_PG_IN-.55;
        var swat=Math.sin(A.t*11);
        if(p.k!=='pg'){m.legs[0].rotation.x=-1.05-Math.max(0,swat)*.7;m.legs[1].rotation.x=0;}
        posW.y+=Math.max(0,swat)*.05;
        if(A.t>=1.55){A.step='jump2';A.t=0;tw.spVel-=4.5;}
      }else if(A.step==='jump2'){
        // 第二躍：高高躍進頂層皇家貓耳軟窩（y=1.60）！
        var u2=Math.min(1,A.t/.5);
        var p2=PGW(tw.x+.34,.92,tw.z-.08),p3=PGW(tw.x-.18,1.6,tw.z+.1);
        posW=p2.lerp(p3,u2);posW.y+=Math.sin(u2*Math.PI)*.42;face=FACE_PG_IN;pitchX=-.2*Math.sin(u2*Math.PI);
        if(A.t>=.5){A.step='perch';A.t=0;A.left=6.2+Math.random()*2.5;A.fxT=1.2;hearts(p3.x,p3.y+.58,p3.z,3);petBubble(p,'最高的地方風景最棒喵 ✨',2.4);}
      }else if(A.step==='perch'){
        // 頂層伸懶腰＋微晃巡視整個遊樂區＋冒愛心打呼嚕！
        posW=PGW(tw.x-.18,1.6,tw.z+.1);face=FACE_PG_IN+Math.sin(now*.9)*.34;
        A.left-=dt;A.fxT-=dt;
        if(A.fxT<=0){A.fxT=2.2;hearts(posW.x,posW.y+.55,posW.z,1);tw.vel+=(Math.random()<.5?1:-1)*1.4;}
        var str=Math.max(0,Math.sin(A.t*1.6));
        pitchX=str*.16;m.body.position.y=-.04+str*.04;
        if(p.k!=='pg'){m.legs[0].rotation.x=m.legs[1].rotation.x=-.45-str*.35;m.legs[2].rotation.x=m.legs[3].rotation.x=.42;}
        if(A.left<=0){A.step='down';A.t=0;}
      }else{
        var ud=Math.min(1,A.t/.56);
        var pd0=PGW(tw.x-.18,1.6,tw.z+.1),pd1=PGW(tw.x+.32,0,tw.z-.74);
        posW=pd0.lerp(pd1,ud);posW.y+=Math.sin(ud*Math.PI)*.44;face=FACE_PG_IN;
        if(A.t>=.56)endPetAct(p);
      }
    }else if(A.k==='pet_pool'){
      var pl=PET_PG.pool;
      if(A.step==='climb'){
        var uc=Math.min(1,A.t/.9);
        posW=PGW(pl.x-1.22+.48*uc,.88*uc,pl.z);face=FACE_PG_X;
        var cl=Math.sin(A.t*12);
        if(p.k==='pg'){m.legs[0].rotation.x=cl*.5;m.legs[1].rotation.x=-cl*.5;rollZ=cl*.16;}
        else{m.legs[0].rotation.x=m.legs[3].rotation.x=cl*.5;m.legs[1].rotation.x=m.legs[2].rotation.x=-cl*.5;}
        if(A.t>=.9){A.step='top';A.t=0;}
      }else if(A.step==='top'){
        posW=PGW(pl.x-.74,.88,pl.z);face=FACE_PG_X;
        if(p.k==='pg'){var wf=Math.sin(now*20)*.38;m.wings[0].rotation.z=-1.15-wf;m.wings[1].rotation.z=1.15+wf;}
        if(A.t>=.45){A.step='slide';A.t=0;SND.sfx('swish');}
      }else if(A.step==='slide'){
        var us=Math.min(1,A.t/.65),es=us*us*(3-2*us),ic=pl.iceAt(es);
        posW=PGW(pl.x+ic.x,ic.y+.08,pl.z);face=FACE_PG_X;
        pitchX=p.k==='pg'?.92:.35;
        if(A.t>=.65){A.step='splash';A.t=0;pl.splash=1;var spW=PGW(pl.x+.06,.24,pl.z);burst(spW.x,spW.y,spW.z,12,'#9DE5FF');hearts(spW.x,spW.y+.5,spW.z,2);SND.sfx('pop');}
      }else{
        var bob=Math.sin(A.t*5.5)*.05;
        posW=PGW(pl.x+.06+Math.sin(A.t*1.6)*.14,.14+bob,pl.z+Math.cos(A.t*1.3)*.12);
        face=FACE_PG_IN+Math.sin(A.t*2.1)*.45;rollZ=Math.sin(A.t*6)*.12;
        if(p.k==='pg'){var wf2=Math.sin(now*16)*.34;m.wings[0].rotation.z=-1.05-wf2;m.wings[1].rotation.z=1.05+wf2;}
        A.fxT-=dt;if(A.fxT<=0){A.fxT=1.1;burst(posW.x,posW.y+.18,posW.z,4,'#B4ECFF');}
        if(A.t>=4.2){if(--A.n>0){A.step='climb';A.t=0;}else endPetAct(p);}
      }
    }else if(A.k==='pet_tramp'){
      var tr=PET_PG.tramp;
      if(A.step==='on'){
        var uo=Math.min(1,A.t/.45);
        posW=PGW(tr.x,0,tr.z-.92).lerp(PGW(tr.x,.31,tr.z),uo);posW.y+=Math.sin(uo*Math.PI)*.32;face=FACE_PG_OUT;
        if(A.t>=.45){A.step='use';A.t=0;tr.dip=-.1;}
      }else if(A.step==='use'){
        A.left-=dt;
        var ph=A.t*4.5,arc=Math.abs(Math.sin(ph)),ramp=Math.min(1,.55+A.t*.1);
        var prevArc=Math.abs(Math.sin(Math.max(0,(A.t-dt)*4.5)));
        if(Math.floor(ph/Math.PI)>Math.floor(Math.max(0,(A.t-dt)*4.5)/Math.PI)){
          tr.dip=-.12*ramp;var bw=PGW(tr.x,.36,tr.z);burst(bw.x,bw.y,bw.z,5,'#F6D27A');
          if(Math.random()<.45)hearts(bw.x,bw.y+.95,bw.z,1);
        }
        posW=PGW(tr.x,.31+arc*.98*ramp+tr.dip*.6,tr.z);
        face=FACE_PG_IN+Math.sin(A.t*2.4)*.48;
        m.body.scale.set(1/Math.sqrt(1+arc*.16),1+arc*.16,1/Math.sqrt(1+arc*.16));
        if(p.k==='pg'){m.wings[0].rotation.z=-1.15-arc*.3;m.wings[1].rotation.z=1.15+arc*.3;}
        else{m.legs[0].rotation.x=m.legs[1].rotation.x=-.45*arc;m.legs[2].rotation.x=m.legs[3].rotation.x=.45*arc;}
        if(A.left<=0){A.step='off';A.t=0;}
      }else{
        var uf=Math.min(1,A.t/.45);
        posW=PGW(tr.x,.31,tr.z).lerp(PGW(tr.x,0,tr.z-.92),uf);posW.y+=Math.sin(uf*Math.PI)*.28;face=FACE_PG_IN;
        if(A.t>=.45)endPetAct(p);
      }
    }else if(A.k==='pet_seesaw'){
      var ss=PET_PG.seesaw,sx=A.i===0?-.82:.82;
      var seatW=ss.beam.localToWorld(new T.Vector3(sx,.08,0));
      var entW=PGW(ss.x+(A.i===0?-.86:.86),0,ss.z-.48);
      if(A.step==='on'){
        var u3=Math.min(1,A.t/.45);posW=entW.lerp(seatW,u3);posW.y+=Math.sin(u3*Math.PI)*.25;face=A.i===0?FACE_PG_X:FACE_PG_X+Math.PI;
        if(A.t>=.45){A.step='use';A.t=0;}
      }else if(A.step==='use'){
        A.left-=dt;posW=seatW;face=A.i===0?FACE_PG_X:FACE_PG_X+Math.PI;
        var lift=(A.i===0?-ss.tilt:ss.tilt);
        if(lift>.12)posW.y+=(lift-.12)*.18;
        A.fxT-=dt;if(A.fxT<=0){A.fxT=3.2;if(ss.occ[0]&&ss.occ[1]&&A.i===0){var midW=PGW(ss.x,.95,ss.z);hearts(midW.x,midW.y,midW.z,2);}else hearts(posW.x,posW.y+.5,posW.z,1);}
        if(A.left<=0){A.step='off';A.t=0;}
      }else{
        var u4=Math.min(1,A.t/.45);posW=seatW.lerp(entW,u4);posW.y+=Math.sin(u4*Math.PI)*.22;face=FACE_PG_IN;
        if(A.t>=.45)endPetAct(p);
      }
    }else if(A.k==='pet_carousel'){
      var cr=PET_PG.carousel,pony=cr.ponies[A.i]||cr.ponies[0];
      var saddleW=pony.g.localToWorld(new T.Vector3(0,.15,0));
      var entC=PGW(cr.x,0,cr.z-1.26);
      if(A.step==='on'){
        var u5=Math.min(1,A.t/.5);posW=entC.lerp(saddleW,u5);posW.y+=Math.sin(u5*Math.PI)*.32;face=PG_ROT+cr.ang-pony.ang;
        if(A.t>=.5){A.step='use';A.t=0;}
      }else if(A.step==='use'){
        A.left-=dt;posW=saddleW;face=PG_ROT+cr.ang-pony.ang;
        A.fxT-=dt;if(A.fxT<=0){A.fxT=3.4;burst(posW.x,posW.y+.52,posW.z,3,'#F6D27A');if(A.i===0)hearts(posW.x,posW.y+.6,posW.z,1);}
        if(A.left<=0){A.step='off';A.t=0;}
      }else{
        var u6=Math.min(1,A.t/.5);posW=saddleW.lerp(entC,u6);posW.y+=Math.sin(u6*Math.PI)*.26;face=FACE_PG_IN;
        if(A.t>=.5)endPetAct(p);
      }
    }
    if(posW&&p.pAct){
      p.x=posW.x;p.z=posW.z;p.ang=Math.atan2(posW.z,posW.x);p.r=Math.hypot(posW.x,posW.z);p.face=face;
      p.spr.position.set(posW.x,posW.y+yOff,posW.z);
      p.spr.rotation.y+=angDiff(p.face,p.spr.rotation.y)*Math.min(1,dt*10);
      p.sh.position.set(posW.x,.02,posW.z);p.sh.scale.setScalar(Math.max(.35,1-posW.y*.42));
      m.body.rotation.x=pitchX;m.body.rotation.z=rollZ;
      if(p.k!=='pg'){m.tail.rotation.y=Math.sin(now*(p.k==='dg'?16:10)+p.ang)*(p.k==='dg'?.52:.34);m.head.rotation.z=Math.sin(now*5)*.1;}
      else{m.head.rotation.z=Math.sin(now*6)*.1;if(m.scarfTail)m.scarfTail.rotation.z=Math.sin(now*8)*.18;}
      m.eyeHappy.visible=true;m.eyeNorm.visible=false;
      tickPetWear(p,true,true);
    }
  }
  function tickPetActs(dt){
    if(!pgG||!LAND_GEO[PG_LAND]||!LAND_GEO[PG_LAND].open)return;
    // 自動輪流呈現（每 ~95 秒，等沒有毛孩正在設施上時溫柔換下一組）
    var anyRiding=pets.some(function(p){return !!(p.pAct||p.goPAct);});
    if(!follow3){
      PET_PG.autoT-=dt;
      if(PET_PG.autoT<=0&&!anyRiding)switchPetSet(1-PET_PG.set,false);
    }
    // 彩虹風車轉動
    if(PET_PG.sw){
      PET_PG.swSpin=Math.max(0,PET_PG.swSpin-dt*1.1);
      PET_PG.sw.wheel.rotation.z-=dt*(1.1+PET_PG.swSpin*6.5);
    }
    // 貓跳台雙動態玩具物理：微風自然輕晃＋撲抓彈簧大晃！
    if(PET_PG.tower&&PET_PG.setA.visible){
      var tw=PET_PG.tower;
      tw.vel+=(-15*tw.phi-1.35*tw.vel)*dt;tw.phi+=tw.vel*dt;
      tw.yarn.rotation.z=tw.phi+Math.sin(now*2.1)*.08;
      tw.yarn.rotation.x=Math.sin(now*1.65)*.06+tw.phi*.25;
      if(tw.spring){
        tw.spVel+=(-28*tw.spPhi-2.1*tw.spVel)*dt;tw.spPhi+=tw.spVel*dt;
        tw.spring.rotation.z=tw.spPhi+Math.sin(now*3.1+1)*.09;
        tw.spring.rotation.x=Math.cos(now*2.6)*.07+tw.spPhi*.2;
      }
    }
    // 企鵝戲水小池漣漪＋小黃鴨浮動
    if(PET_PG.pool&&PET_PG.setA.visible){
      var pl=PET_PG.pool;
      pl.splash=Math.max(0,pl.splash-dt*.9);
      pl.ripples.forEach(function(rp){
        var t=(now*(.48+pl.splash*.65)+rp.userData.ph)%1;
        rp.scale.setScalar(.6+t*(2.2+pl.splash*.8));
        rp.material.opacity=(1-t)*(.42+pl.splash*.35);
      });
      pl.duck.position.y=.18+Math.sin(now*3.2)*.022+pl.splash*.04*Math.sin(now*16);
      pl.duck.rotation.y=Math.sin(now*.7)*.45;pl.duck.rotation.z=Math.sin(now*2.8)*.08;
    }
    // 彈跳床彈性回彈＋沙灘球微晃
    if(PET_PG.tramp&&PET_PG.setA.visible){
      var tr=PET_PG.tramp;
      tr.vel+=(-65*tr.dip-9*tr.vel)*dt;tr.dip+=tr.vel*dt;
      tr.mat.position.y=.295+tr.dip;
      tr.ball.rotation.z=Math.sin(now*1.3)*.12;
    }
    // 寵物翹翹板擺動
    if(PET_PG.seesaw&&PET_PG.setB.visible){
      var ss=PET_PG.seesaw,nOcc=(ss.occ[0]?1:0)+(ss.occ[1]?1:0);
      if(nOcc>0){
        ss.t+=dt*(nOcc===2?2.35:1.9);
        var goalTilt=(nOcc===2?.28:.22)*Math.sin(ss.t);
        ss.tilt+=(goalTilt-ss.tilt)*Math.min(1,dt*6);ss.vel=0;
      }else{
        ss.vel+=(-8*ss.tilt-1.5*ss.vel)*dt;ss.tilt+=ss.vel*dt;
      }
      ss.beam.rotation.z=ss.tilt;
    }
    // 迷你旋轉小木馬轉動＋三匹粉嫩木馬上下起伏
    if(PET_PG.carousel&&PET_PG.setB.visible){
      var cr=PET_PG.carousel,hasR=cr.occ.some(Boolean);
      var goalSpd=hasR?.72:.28;
      cr.spd+=(goalSpd-cr.spd)*Math.min(1,dt*1.6);
      cr.ang=(cr.ang+dt*cr.spd)%(Math.PI*2);
      cr.turn.rotation.y=cr.ang;
      cr.ponies.forEach(function(po){po.g.position.y=.42+Math.sin(now*(hasR?3.2:1.8)+po.ph)*.1;});
    }
  }
  function movePets(dt){
    pets.forEach(function(p){
      if(p.pAct){petActStep(p,dt);return;}
      var walking=false,dx=0,dz=0;
      if(p.wait>0){
        p.wait-=dt;
        if(p.wait<=0&&follow3)p.wait=.5;
        else if(p.wait<=0){
          p.nap=0;p.napT=0;p.via=[];var okT=false;
          // 如果正在新遊樂區內，多玩一次設施或散步回主島
          if(p.inPG){
            if(Math.random()<.52&&tryPetAct(p)){okT=true;}
            else if(Math.random()<.45){petRouteHome(p);okT=true;}
            else{
              var tp=PGP((Math.random()-.5)*4.6,-2.7-Math.random()*.7);
              p.ta=tp.a;p.tr=tp.r;okT=true;
            }
          }
          // 在主島時，偶爾開心地跑去新遊樂區玩寵物遊樂設施！
          if(!okT&&!p.inPG&&LAND_GEO[PG_LAND]&&LAND_GEO[PG_LAND].open&&Math.random()<.24&&tryPetAct(p)){okT=true;}
          // 偶爾開心地跑去跟著學或綾身邊散步
          if(!okT&&!p.inPG&&people.length&&Math.random()<.24){
            var hu0=people[Math.floor(Math.random()*people.length)];
            if(hu0&&!hu0.land&&!TREE_STATES[hu0.state]&&hu0.r>=RING[0]-.2&&hu0.r<=RING[1]+.2){
              var ta0=hu0.ang+(Math.random()<.5?.18:-.18),tr0=Math.max(RING[0],Math.min(RING[1],hu0.r+(Math.random()-.5)*.4));
              if(!blocked(Math.cos(ta0)*tr0,Math.sin(ta0)*tr0)&&pathOk(p.ang,p.r,ta0,tr0)){p.ta=ta0;p.tr=tr0;okT=true;}
            }
          }
          for(var n=0;n<6&&!okT;n++){
            if(n<2&&Math.random()<(phase==='night'?.45:.12)){var fp=AP((Math.random()-.5)*3.6,-1.3);p.ta=fp.a;p.tr=fp.r;}
            else{p.ta=p.ang+(Math.random()-.5)*3.2;p.tr=RING[0]+Math.random()*(RING[1]-RING[0]);}
            okT=!blocked(Math.cos(p.ta)*p.tr,Math.sin(p.ta)*p.tr)&&pathOk(p.ang,p.r,p.ta,p.tr);
          }
          if(!okT){p.ta=p.ang;p.tr=p.r;}
        }
      }else{
        p.nap=0;needVia(p);var lg=legTarget(p),da=angDiff(lg.a,p.ang),dr=lg.r-p.r,dist=Math.hypot(da*p.r,dr),step=(p.goPAct?1.35:p.inPG?.75:.52)*dt;
        if(dist<step){
          p.ang=lg.a;p.r=lg.r;
          if(p.via&&p.via.length)p.via.shift();
          else if(p.goPAct){startPetAct(p);return;}
          else{
            p.wait=1.5+Math.random()*3;
            if(!follow3&&!p.inPG&&Math.random()<(phase==='night'?.36:.18)){p.nap=1;p.napT=6+Math.random()*6;p.wait=p.napT;p.zzzT=.8;}
          }
        }
        else{
          var x0=Math.cos(p.ang)*p.r,z0=Math.sin(p.ang)*p.r,k0=step/dist;
          p.ang+=da*k0;p.r+=dr*k0;
          dx=Math.cos(p.ang)*p.r-x0;dz=Math.sin(p.ang)*p.r-z0;
          if(dx*dx+dz*dz>1e-8)p.face=Math.atan2(dx,dz);
          p.walkT+=dt;walking=true;
        }
      }
      // 如果學或綾正在旁邊摸摸，醒來並轉向面對他們露出超幸福笑眼！
      var petted=false;
      for(var pi=0;pi<people.length;pi++){
        var hu=people[pi];
        if(hu.state==='play'&&hu.with===p){
          petted=true;p.nap=0;p.napT=0;p.face=Math.atan2(hu.g.position.x-p.x,hu.g.position.z-p.z);break;
        }
      }
      var y=0,hopP=0;
      if(p.hop>0){p.nap=0;p.napT=0;p.hop=Math.max(0,p.hop-dt);hopP=1-p.hop/.5;y=Math.sin(hopP*Math.PI)*.48;p.happyT=Math.max(p.happyT,.7);}
      if(petted)p.happyT=Math.max(p.happyT,.4);
      if(p.happyT>0)p.happyT=Math.max(0,p.happyT-dt);
      var napping=p.nap>0&&!walking&&!petted&&p.hop<=0;
      if(napping){p.zzzT-=dt;if(p.zzzT<=0){p.zzzT=3.2+Math.random()*1.4;if(!p.bub)petBubble(p,'Zzz 💤',1.7);}}
      var dk2=Math.exp(-dt*5);p.ox=(p.ox||0)*dk2;p.oz=(p.oz||0)*dk2;
      p.x=Math.cos(p.ang)*p.r+p.ox;p.z=Math.sin(p.ang)*p.r+p.oz;
      var by=bridgeY(p.x,p.z);
      p.spr.position.set(p.x,y+by,p.z);
      p.spr.rotation.y+=angDiff(p.face,p.spr.rotation.y)*Math.min(1,dt*8);
      p.sh.position.set(p.x,.02+by,p.z);p.sh.scale.setScalar((napping?1.08:1)-y*.55);

      // ── 活靈活現的 3D 肢體、尾巴、翅膀、打盹、眨眼與笑眼動畫 ──
      var m=p.m,happy=p.happyT>0||petted;
      // 跳躍彈性微壓縮／伸展，或打盹慢呼吸
      var sy=p.hop>0?1+Math.sin(hopP*Math.PI)*.12:napping?.93+Math.sin(now*1.9+p.ang)*.024:1+Math.sin(now*3.2+p.ang)*.015;
      var sxz=1/Math.sqrt(sy);
      m.body.scale.set(sxz,sy,sxz);

      if(p.k==='pg'){
        // 雪球企鵝：左右搖擺企鵝步、拍翅、紅圍巾飄動
        var wt=p.walkT*10;
        m.body.rotation.z=walking?Math.sin(wt)*.15:napping?Math.sin(now*1.6)*.03:Math.sin(now*2.2+p.ang)*.025;
        m.body.position.y=walking?Math.abs(Math.sin(wt))*.035:napping?-.055:0;
        m.legs[0].rotation.x=walking?Math.sin(wt)*.45:0;
        m.legs[1].rotation.x=walking?-Math.sin(wt)*.45:0;
        if(happy){
          var fl=Math.sin(now*18)*.32;
          m.wings[0].rotation.z=-1.05-fl;m.wings[1].rotation.z=1.05+fl;
        }else if(napping){
          m.wings[0].rotation.z=-.08;m.wings[1].rotation.z=.08;
        }else{
          var wg=walking?Math.sin(wt)*.28:Math.sin(now*2.4)*.05;
          m.wings[0].rotation.z=-.14-Math.abs(wg);m.wings[1].rotation.z=.14+Math.abs(wg);
        }
        if(m.scarfTail)m.scarfTail.rotation.z=(walking?Math.sin(wt-.5)*.2:Math.sin(now*2.1)*.06);
        m.head.rotation.z=happy?Math.sin(now*6)*.1:napping?.1:(!walking?Math.sin(now*1.3+1)*.07:0);
        m.head.rotation.x=napping?.16:0;
      }else{
        // Pillow 貓咪 & 薩摩耶：四足對角邁步、尾巴搖擺、小歪頭、窩著打盹
        var spd=p.k==='dg'?11:9.5,wt2=p.walkT*spd,sw=walking?Math.sin(wt2)*.55:0;
        m.legs[0].rotation.x=napping?-.45:sw;m.legs[3].rotation.x=napping?.45:sw;
        m.legs[1].rotation.x=napping?-.45:-sw;m.legs[2].rotation.x=napping?.45:-sw;
        m.body.position.y=walking?Math.abs(Math.sin(wt2))*.03:napping?-.095:0;
        m.body.rotation.z=walking?Math.sin(wt2)*.045:0;
        var tailFreq=happy?(p.k==='dg'?16:9):napping?1.2:(p.k==='dg'?6.5:2.8);
        var tailAmp=happy?(p.k==='dg'?.52:.34):napping?.08:(p.k==='dg'?.28:.16);
        m.tail.rotation.y=Math.sin(now*tailFreq+p.ang)*tailAmp;
        m.tail.rotation.x=happy?.14:napping?-.18:0;
        m.head.rotation.z=happy?Math.sin(now*5)*.11:napping?.14:(!walking?Math.sin(now*1.1+p.ang)*.09:0);
        m.head.rotation.x=napping?.22:walking?-.04+Math.abs(Math.sin(wt2))*.04:Math.sin(now*2.1)*.03;
        if(m.tongue)m.tongue.rotation.x=napping?0:Math.sin(now*(happy?14:6))*.16;
      }
      // 眨眼、打盹瞇眼與開心笑眼切換（薩摩耶平時就常露天使笑眼！）
      var showHappy=!napping&&(happy||(p.k==='dg'&&!walking&&Math.sin(now*.7+p.ang)>-.15));
      m.eyeHappy.visible=showHappy;m.eyeNorm.visible=!showHappy;
      if(!showHappy){
        if(napping){m.eyeNorm.scale.y=.12;}
        else{
          p.blink-=dt;
          if(p.blink<=0)p.blink=2.8+Math.random()*2.8;
          m.eyeNorm.scale.y=p.blink<.11?.14:1;
        }
      }
      tickPetWear(p,walking,happy);
    });
  }
  function hop(k){var list=k?pets.filter(function(p){return p.k===k;}):[pets[Math.floor(Math.random()*pets.length)]];list.forEach(function(p){if(p&&p.hop<=0){p.nap=0;p.napT=0;p.hop=.5;p.happyT=1.1;}});}

  /* ── 學和綾：Q 版人物，在小島上散步；偶爾走去摸摸寵物、或跟對方打招呼 ── */
  /* ── 髮型：新版立體黏土風（參考 garden-characters.glb 漸細髮束＋霧面黏土材質）＋經典髮型 ── */
  var clayMats={},CS=1/1.94;
  function clayM(c,rough,metal){
    var r=rough==null?.8:rough,mt=metal||0,k=c+'_'+r+'_'+mt;
    if(!clayMats[k]){var col=new T.Color(c);clayMats[k]=new T.MeshStandardMaterial({color:col,roughness:r,metalness:mt,emissive:col.clone(),emissiveIntensity:.23});}
    return clayMats[k];
  }
  function b2h(bx,by,bz){return new T.Vector3(bx*.928*CS,(1.795+(bz-1.795)*.96-2.31)*CS,-by*.952*CS);}
  function b2n(nx,ny,nz){return new T.Vector3(nx*.928,nz*.96,-ny*.952);}
  function clayGeo(verts,idx,mat){
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    var m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;return m;
  }
  function clayCap(h,mat,girl,opt){
    opt=opt||{};
    var R=opt.rings||18,S=opt.segs||40,rx=opt.rx||.614,ry=opt.ry||.548,rz=opt.rz||.609;
    var backEnd=opt.backEnd||2.25,frontCut=opt.frontCut==null?1.19:opt.frontCut;
    var verts=[],idx=[];
    for(var i=0;i<=R;i++){
      for(var j=0;j<S;j++){
        var ang=j/S*Math.PI*2,front=Math.max(0,-Math.sin(ang));
        var end=backEnd-frontCut*Math.pow(Math.min(1,front*1.28),2);
        if(!girl)end-=.24*Math.pow(Math.cos(ang),4);
        var th=.002+(i/R)*end;
        var v=b2h(rx*Math.sin(th)*Math.cos(ang),ry*Math.sin(th)*Math.sin(ang)+.035,2.34+rz*Math.cos(th));
        verts.push(v.x,v.y,v.z);
        if(i>0){
          var a=(i-1)*S+j,b=(i-1)*S+(j+1)%S;
          idx.push(a,a+S,b+S, a,b+S,b);
        }
      }
    }
    var m=clayGeo(verts,idx,mat);h.add(m);return m;
  }
  function clayLock(h,pts,width,depth,mat,normal,steps,taperPow){
    var cv=new T.CatmullRomCurve3(pts.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}),false,'catmullrom',.5);
    var N=steps||16,R=10,spts=cv.getPoints(N),tp=taperPow||.61;
    var refN=normal?new T.Vector3(normal[0],normal[1],normal[2]):new T.Vector3(0,1,0);
    if(refN.lengthSq()<1e-6)refN.set(0,1,0);else refN.normalize();
    var verts=[],idx=[],prevU=null;
    for(var i=0;i<=N;i++){
      var p=spts[i],t=i/N;
      var tan=new T.Vector3().subVectors(spts[Math.min(i+1,N)],spts[Math.max(0,i-1)]);
      if(tan.lengthSq()<1e-8)tan.set(0,0,-1);else tan.normalize();
      var u=new T.Vector3().crossVectors(tan,refN);
      if(u.lengthSq()<1e-5){
        var fb=Math.abs(tan.z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
        u.crossVectors(tan,fb);
      }
      u.normalize();
      if(prevU&&u.dot(prevU)<0)u.negate();
      prevU=u.clone();
      var w=new T.Vector3().crossVectors(tan,u).normalize();
      var taper=Math.max(.014,Math.pow(Math.sin(Math.PI*t),tp));
      var wt=width*taper,dt=depth*taper;
      for(var j=0;j<R;j++){
        var a=j/R*Math.PI*2,ca=Math.cos(a)*wt,sa=Math.sin(a)*dt;
        var v=b2h(p.x+u.x*ca+w.x*sa,p.y+u.y*ca+w.y*sa,p.z+u.z*ca+w.z*sa);
        verts.push(v.x,v.y,v.z);
      }
      if(i>0){
        for(var j2=0;j2<R;j2++){
          var a0=(i-1)*R+j2,b0=(i-1)*R+(j2+1)%R;
          idx.push(a0,b0,b0+R, a0,b0+R,a0+R);
        }
      }
    }
    for(var c0=1;c0<R-1;c0++)idx.push(0,c0+1,c0);
    var base=N*R;
    for(var c1=1;c1<R-1;c1++)idx.push(base,base+c1,base+c1+1);
    var m=clayGeo(verts,idx,mat);h.add(m);return m;
  }
  function clayTube(h,pts,rad,mat,steps){
    var cv=new T.CatmullRomCurve3(pts.map(function(p){return b2h(p[0],p[1],p[2]);}),false,'catmullrom',.5);
    var m=new T.Mesh(new T.TubeGeometry(cv,steps||14,rad*.94*CS,8,false),mat);
    m.castShadow=true;m.receiveShadow=true;h.add(m);return m;
  }
  function clayEll(h,pos,rad,mat,rx,ry,rz){
    var p=b2h(pos[0],pos[1],pos[2]);
    var m=new T.Mesh(new T.SphereGeometry(1,14,10),mat);
    m.position.copy(p);
    m.scale.set(rad[0]*.928*CS,rad[2]*.96*CS,rad[1]*.952*CS);
    if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);
    m.castShadow=true;m.receiveShadow=true;h.add(m);return m;
  }
  function clayBow(h,pos,col,col2,sc,angY){
    sc=sc||1;var m1=clayM(col,.76),m2=clayM(col2||col,.78);
    var cx=pos[0],cy=pos[1],cz=pos[2],ca=Math.cos(angY||0),sa=Math.sin(angY||0);
    function pt(lx,ly,lz){return [cx+lx*ca-ly*sa,cy+lx*sa+ly*ca,cz+lz];}
    clayEll(h,pt(0,.02*sc,0),[.065*sc,.052*sc,.056*sc],m2);
    [-1,1].forEach(function(s){
      clayLock(h,[pt(0,.01*sc,.01*sc),pt(s*.13*sc,.05*sc,.085*sc),pt(s*.25*sc,.03*sc,.01*sc),pt(s*.17*sc,.02*sc,-.075*sc),pt(0,.01*sc,-.01*sc)],.072*sc,.038*sc,m1,[0,1,0],14,.48);
      clayLock(h,[pt(s*.03*sc,.02*sc,-.02*sc),pt(s*.11*sc,.06*sc,-.18*sc),pt(s*.16*sc,.09*sc,-.35*sc),pt(s*.19*sc,.10*sc,-.47*sc)],.052*sc,.024*sc,m1,[0,1,0],12,.45);
    });
  }
  function clayDaisy(h,pos,sc,nrm){
    sc=sc||1;var pm=clayM('#FFF9E6',.85),cm=clayM('#F7B746',.7);
    var n=new T.Vector3(nrm?nrm[0]:0,nrm?nrm[1]:-1,nrm?nrm[2]:0).normalize();
    var up=Math.abs(n.z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
    var u=new T.Vector3().crossVectors(up,n).normalize(),v=new T.Vector3().crossVectors(n,u).normalize();
    for(var i=0;i<7;i++){
      var a=i/7*Math.PI*2,ox=Math.cos(a)*.06*sc,oy=Math.sin(a)*.06*sc;
      var pp=[pos[0]+u.x*ox+v.x*oy,pos[1]+u.y*ox+v.y*oy,pos[2]+u.z*ox+v.z*oy];
      clayEll(h,pp,[.034*sc,.034*sc,.034*sc],pm);
    }
    clayEll(h,[pos[0]+n.x*.022*sc,pos[1]+n.y*.022*sc,pos[2]+n.z*.022*sc],[.036*sc,.036*sc,.036*sc],cm);
  }
  function clayBoyBack(h,base,light,napeZ,flare){
    napeZ=napeZ||2.03;flare=flare||0;
    for(var i=0;i<11;i++){
      var ang=-.16+i*(Math.PI+.32)/10,ca=Math.cos(ang),sa=Math.sin(ang);
      var st=function(r,z,tw){tw=tw||0;return [ca*r-sa*tw,.032+.91*r*sa+ca*tw,z];};
      var wv=.038*Math.cos(i*2.1);
      var pts=[st(.065,2.93),st(.36,2.855,.022),st(.565,2.635,-.02),st(.56,2.34,.06+wv),st(.51+flare*.5,2.16+wv,-.018),st(.445+flare,napeZ+wv,-.065)];
      clayLock(h,pts,.168,.11,base,[ca,sa,0],14);
      if(i===1||i===5||i===9){
        var acc=[st(.42,2.81,-.06),st(.585,2.66,-.04),st(.635,2.48,.03),st(.61,2.34,.10)];
        clayLock(h,acc,.04,.026,light,[ca,sa,0],10);
      }
    }
  }
  function clayGirlBangs(h,base,light,partX){
    partX=partX==null?.05:partX;
    var bs=[
      [[[partX,-.18,2.91],[-.18,-.375,2.83],[-.36,-.43,2.625],[-.525,-.34,2.445],[-.605,-.23,2.40]],.135,.078],
      [[[partX,-.195,2.91],[partX-.12,-.395,2.805],[partX-.17,-.505,2.625],[partX-.11,-.502,2.465]],.078,.048],
      [[[partX,-.195,2.91],[partX+.09,-.415,2.79],[partX+.22,-.505,2.605],[partX+.36,-.42,2.445],[partX+.50,-.31,2.365]],.138,.08],
      [[[.17,-.34,2.815],[.33,-.405,2.70],[.46,-.33,2.595],[.54,-.235,2.41]],.112,.064],
      [[[partX+.02,-.24,2.865],[partX-.02,-.435,2.695],[partX+.03,-.502,2.548],[partX+.12,-.502,2.498]],.046,.034],
      [[[-.18,-.395,2.79],[-.29,-.462,2.648],[-.365,-.415,2.525],[-.45,-.345,2.485]],.046,.032]
    ];
    bs.forEach(function(b,i){clayLock(h,b[0],b[1],b[2],(i===1||i===4)?light:base,[0,1,0],14);});
  }
  function hBall(h,c,r,x,y,z,sx,sy,sz){var m=mesh(ball(r,2),c,x,y,z);m.scale.set(sx||1,sy||1,sz||1);h.add(m);return m;}
  function syueBase(h,c,c2,bangs){h.add(hairCap(c,.42));var crown=mesh(ball(.21,2),c2,-.065,.19,-.04);crown.scale.set(1.1,.5,1);h.add(crown);
    if(bangs!==false)[-.13,-.04,.05,.13].forEach(function(x,i){var t=mesh(ball(.07,2),c,x,.19-(i%2)*.025,.215);t.scale.set(1.15,.62,.8);t.rotation.z=x*1.4;h.add(t);});
    [-1,1].forEach(function(sd){hBall(h,c,.07,sd*.245,.04,.06,.55,1.25,.9);});hBall(h,c,.2,0,-.06,-.12,1.15,.75,.85);}
  function lingBase(h,c,c2){h.add(hairCap(c,.36));[-.13,-.045,.045,.13].forEach(function(x,i){hBall(h,c2,.068,x,.16-(i===1||i===2?.03:0),.205,1.05,.72,.7);});}
  var HAIRS={
    syue:{
      default:function(h){syueBase(h,'#2E2A2A','#403735');},
      brown:function(h){syueBase(h,'#6B4A3A','#7A5544');},
      comma:function(h){
        h.userData.clay=true;
        var base=clayM('#482E26',.8),light=clayM('#5F3E30',.78);
        clayCap(h,base,false,{rx:.598,ry:.535,rz:.594});
        clayBoyBack(h,base,light,2.04);
        // 6:4 韓系逗號瀏海：左弧大彎向內勾、右弧清爽外撥
        clayLock(h,[[.14,-.25,2.915],[-.08,-.46,2.86],[-.29,-.53,2.71],[-.35,-.52,2.54],[-.22,-.525,2.455]],.152,.09,base,[0,1,0],16);
        clayLock(h,[[.10,-.29,2.89],[-.11,-.50,2.80],[-.28,-.56,2.65],[-.31,-.55,2.52],[-.20,-.54,2.46]],.068,.048,light,[0,1,0],14);
        clayLock(h,[[.06,-.20,2.91],[-.24,-.40,2.82],[-.47,-.40,2.64],[-.56,-.30,2.44],[-.53,-.22,2.24]],.145,.084,base,[0,1,0],15);
        clayLock(h,[[.14,-.26,2.91],[.33,-.44,2.81],[.48,-.43,2.63],[.55,-.31,2.43],[.53,-.22,2.23]],.142,.084,base,[0,1,0],15);
        clayLock(h,[[.16,-.32,2.87],[.26,-.50,2.73],[.29,-.54,2.58],[.21,-.535,2.47]],.066,.046,light,[0,1,0],14);
        clayLock(h,[[.24,-.22,2.87],[.47,-.33,2.72],[.57,-.24,2.52],[.58,-.13,2.30]],.115,.072,base,[0,1,0],13);
        clayLock(h,[[.10,-.11,2.87],[.13,-.20,3.04],[.03,-.21,3.11],[-.09,-.16,3.08],[-.17,-.12,3.02]],.038,.03,base,[0,1,0],12);
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.50,-.20,2.54],[s*.54,-.21,2.35],[s*.50,-.18,2.17]],.076,.062,base,[0,1,0],10);
          clayLock(h,[[.03,-.06,2.87],[s*.22,-.22,2.95],[s*.40,-.19,2.86],[s*.53,-.10,2.86]],.095,.072,light,[0,1,0],12);
        });
      },
      parted:function(h){
        h.userData.clay=true;
        var base=clayM('#6E4C3B',.8),light=clayM('#805B47',.78);
        clayCap(h,base,false,{rx:.598,ry:.535,rz:.594});
        clayBoyBack(h,base,light,2.03);
        // 韓系氣質中分：自然微拱 S 弧幕簾瀏海（頭頂平滑服貼）
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.02,-.24,2.91],[s*.18,-.47,2.84],[s*.38,-.51,2.67],[s*.51,-.38,2.44],[s*.53,-.25,2.20]],.154,.092,base,[0,1,0],16);
          clayLock(h,[[s*.04,-.30,2.88],[s*.17,-.51,2.75],[s*.30,-.525,2.58],[s*.38,-.44,2.44]],.06,.042,light,[0,1,0],14);
          clayLock(h,[[s*.12,-.16,2.90],[s*.42,-.31,2.77],[s*.57,-.23,2.54],[s*.56,-.10,2.24]],.134,.082,base,[0,1,0],14);
          clayLock(h,[[s*.49,-.19,2.52],[s*.53,-.20,2.33],[s*.48,-.17,2.15]],.074,.06,base,[0,1,0],10);
        });
      },
      wolf:function(h){
        h.userData.clay=true;
        var base=clayM('#3B2B25',.8),light=clayM('#4F3A31',.78);
        clayCap(h,base,false,{rx:.598,ry:.535,rz:.594,backEnd:2.38});
        // 上層蓬鬆層次短髮（單一主色融合、細束微光澤避免條紋感）
        clayBoyBack(h,base,light,2.14,.02);
        // 下層外翹柔和狼尾髮尾（從耳後延伸到後頸，自然輕微外翻）
        for(var i=0;i<9;i++){
          var ang=.08+i*(Math.PI-.16)/8,ca=Math.cos(ang),sa=Math.sin(ang);
          var flip=.05*Math.cos(i*1.7),tipZ=1.79+.06*(i%2);
          var pts=[
            [ca*.53,.04+sa*.49,2.38],
            [ca*.56,.08+sa*.53,2.14],
            [ca*.55+flip,.14+sa*.54,1.94],
            [ca*.60+flip*1.2,.20+sa*.59,tipZ]
          ];
          clayLock(h,pts,.122,.078,base,[ca,sa,0],14);
          if(i===2||i===6){
            clayLock(h,[[ca*.58,.09+sa*.55,2.20],[ca*.58+flip,.16+sa*.57,1.96],[ca*.62+flip*1.2,.22+sa*.61,tipZ+.03]],.038,.026,light,[ca,sa,0],10);
          }
        }
        // 空氣微碎瀏海＋臉側羽毛鬢角
        [
          [[[.06,-.22,2.91],[-.16,-.44,2.85],[-.36,-.49,2.70],[-.53,-.36,2.52]],.145,.082,base],
          [[[.04,-.30,2.90],[-.08,-.50,2.75],[-.18,-.55,2.57],[-.12,-.52,2.45]],.092,.064,light],
          [[[.05,-.28,2.90],[.14,-.49,2.76],[.18,-.55,2.57],[.09,-.52,2.45]],.095,.066,base],
          [[[.08,-.23,2.91],[.29,-.42,2.82],[.45,-.45,2.64],[.54,-.32,2.44]],.14,.082,base],
          [[[-.05,-.38,2.86],[-.22,-.53,2.71],[-.33,-.50,2.55]],.05,.034,light],
          [[[.16,-.38,2.85],[.33,-.51,2.69],[.44,-.43,2.54]],.05,.034,light]
        ].forEach(function(b){clayLock(h,b[0],b[1],b[2],b[3],[0,1,0],14);});
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.49,-.22,2.58],[s*.55,-.24,2.34],[s*.51,-.20,2.08],[s*.45,-.16,1.94]],.086,.062,base,[0,1,0],12);
          clayLock(h,[[.02,-.06,2.88],[s*.21,-.18,2.97],[s*.38,-.14,2.90],[s*.50,-.05,2.91]],.084,.062,light,[0,1,0],11);
        });
      },
      fluffy:function(h){
        h.userData.clay=true;
        var base=clayM('#7D573F',.8),light=clayM('#8F664B',.78);
        // 內縮頭殼避免與立體微捲髮束共面閃爍
        clayCap(h,base,false,{rx:.586,ry:.524,rz:.585});
        // 日系空氣微捲：飽滿外擴 S 彎黏土捲束＋零穿插細亮面
        for(var i=0;i<13;i++){
          var ang=-.18+i*(Math.PI+.36)/12,ca=Math.cos(ang),sa=Math.sin(ang);
          var st=function(r,z,tw){return [ca*r-sa*tw,.03+r*.92*sa+ca*tw,z];};
          var dir=(i%2?1:-1);
          var pts=[
            st(.06,2.93,0),
            st(.38,2.88,dir*.045),
            st(.615,2.67,-dir*.055),
            st(.625,2.38,dir*.07),
            st(.56,2.17,-dir*.045),
            st(.47,2.03,dir*.03)
          ];
          clayLock(h,pts,.172,.12,base,[ca,sa,0],15);
          if(i===1||i===4||i===8||i===11){
            var hi=[st(.43,2.84,-dir*.03),st(.65,2.62,dir*.04),st(.66,2.36,-dir*.04),st(.60,2.18,dir*.02)];
            clayLock(h,hi,.042,.028,light,[ca,sa,0],11);
          }
        }
        // 蓬鬆捲捲空氣瀏海（髮根深埋入頭頂無縫銜接）
        [
          [[[.06,-.16,2.92],[-.12,-.42,2.85],[-.31,-.51,2.69],[-.24,-.51,2.53],[-.37,-.44,2.45]],.135,.092,base],
          [[[.02,-.20,2.91],[.10,-.48,2.78],[-.03,-.54,2.61],[.06,-.52,2.47]],.112,.08,light],
          [[[.08,-.17,2.92],[.27,-.42,2.83],[.42,-.48,2.66],[.35,-.47,2.52],[.46,-.38,2.44]],.135,.092,base],
          [[[-.18,-.26,2.86],[-.44,-.38,2.67],[-.56,-.31,2.47],[-.49,-.25,2.30],[-.53,-.19,2.16]],.118,.084,base],
          [[[.18,-.26,2.86],[.45,-.38,2.67],[.57,-.30,2.47],[.50,-.25,2.30],[.54,-.19,2.16]],.118,.084,base],
          [[[-.06,-.10,2.91],[-.24,-.29,2.96],[-.40,-.23,2.85]],.074,.056,light],
          [[[.08,-.10,2.91],[.26,-.28,2.96],[.41,-.22,2.84]],.074,.056,light]
        ].forEach(function(b){clayLock(h,b[0],b[1],b[2],b[3],[0,1,0],14);});
      },
      side:function(h){syueBase(h,'#2E2A2A','#403735',false);[[-.16,.2],[-.07,.215],[.02,.205],[.1,.17],[.17,.12]].forEach(function(q,i){var t=hBall(h,'#2E2A2A',.072,q[0],q[1],.2,1.35,.6,.8);t.rotation.z=-.45;});},
      curly:function(h){syueBase(h,'#3A2E2B','#4A3A35',false);for(var i=0;i<30;i++){var u=i*2.39996,v=Math.acos(1-(i+.5)/30*1.15);var x=Math.sin(v)*Math.cos(u)*.3,y=Math.cos(v)*.3+.02,z=Math.sin(v)*Math.sin(u)*.3;if(y<.02||(z>.16&&y<.14))continue;hBall(h,i%3?'#3A2E2B':'#4A3A35',.075,x,y,z);}},
      spiky:function(h){syueBase(h,'#2E2A2A','#403735');[[0,1,0],[.5,.85,.2],[-.5,.85,.2],[.3,.9,-.4],[-.3,.9,-.4],[0,.8,.5],[0,.7,-.65]].forEach(function(d){var n=new T.Vector3(d[0],d[1],d[2]).normalize(),c0=mesh(cone(.065,.17,6),'#2E2A2A',n.x*.27,n.y*.27+.02,n.z*.27);c0.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),n);h.add(c0);});},
      mid:function(h){syueBase(h,'#2E2A2A','#403735');hBall(h,'#2E2A2A',.21,0,-.16,-.12,1.15,1.15,.75);[-1,1].forEach(function(sd){hBall(h,'#2E2A2A',.08,sd*.25,-.1,.02,.6,1.5,.8);});}},
    ling:{
      default:function(h){lingBase(h,'#6B4A3A','#795343');hBall(h,'#6B4A3A',.22,0,-.16,-.14,1.15,1.25,.7);
        [-.25,.25].forEach(function(x){hBall(h,'#6B4A3A',.1,x,-.12,.02,.7,1.5,.8);hBall(h,'#795343',.06,x*1.05,-.27,.05,1,.8,.9);});
        [-.16,0,.16].forEach(function(x){hBall(h,'#795343',.075,x,-.38,-.15,1,.75,.8);});},
      halfup:function(h){
        h.userData.clay=true;
        var base=clayM('#854D33',.8),light=clayM('#9C6142',.78);
        clayCap(h,base,true);
        clayGirlBangs(h,base,light,.05);
        // 兩側收攏扭轉髮束往後集中於蝴蝶結處
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.46,-.24,2.62],[s*.61,-.04,2.52],[s*.55,.26,2.46],[s*.28,.51,2.42],[0,.57,2.40]],.115,.075,base,[s,.4,0],16);
          clayLock(h,[[s*.48,-.19,2.64],[s*.63,.02,2.56],[s*.53,.31,2.49],[s*.25,.54,2.44],[0,.58,2.41]],.05,.036,light,[s,.5,0],14);
          // 臉側柔美觸角捲
          clayLock(h,[[s*.43,-.28,2.66],[s*.53,-.25,2.39],[s*.52,-.26,2.14],[s*.43,-.23,1.90],[s*.35,-.25,1.72]],.074,.056,light,[0,1,0],16);
        });
        // 後方立體霧面玫瑰絨蝴蝶結
        clayBow(h,[0,.58,2.40],'#E88B97','#D66F7E',1.02,0);
        // 下層溫柔波浪披肩長髮（安全閃開身體背部）
        for(var i=0;i<11;i++){
          var a=.04+i*(Math.PI-.08)/10,cx=Math.cos(a),cy=Math.sin(a),x=1-i/5;
          var wv=.035*Math.sin(i*1.6),endZ=1.38+.14*x*x+.04*Math.cos(i*2.2);
          var pts=[
            [cx*.42,.18+cy*.34,2.42],
            [cx*.56,.20+cy*.38,2.15],
            [.42*x+cx*.16+wv,.30+cy*.24,1.88],
            [.48*x+cx*.08-wv,.36+cy*.18,1.62],
            [.43*x+wv,.40+cy*.15,endZ]
          ];
          clayLock(h,pts,.148,.095,i%3===1?light:base,[cx,.55+.5*cy,0],18);
        }
      },
      highpony:function(h){
        h.userData.clay=true;
        var base=clayM('#6F412C',.8),light=clayM('#89543B',.78);
        clayCap(h,base,true,{backEnd:2.08});
        clayGirlBangs(h,base,light,.04);
        // 往高馬尾處收攏的立體髮絲紋理
        for(var k=0;k<8;k++){
          var a=-.15+k*(Math.PI+.30)/7,ca=Math.cos(a),sa=Math.sin(a);
          clayLock(h,[[ca*.56,.04+sa*.50,2.24],[ca*.46,.18+sa*.44,2.52],[ca*.18,.38+sa*.14,2.71],[0,.46,2.75]],.085,.052,k%3===1?light:base,[ca,sa,0],12);
        }
        // 臉側甜美小捲鬚
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.44,-.27,2.62],[s*.53,-.25,2.36],[s*.50,-.24,2.12],[s*.41,-.21,1.94]],.068,.052,light,[0,1,0],14);
        });
        // 奶油黃皺褶大腸髮圈（8 顆立體澎澎波紋）
        var sc1=clayM('#F6D27A',.78),sc2=clayM('#E9BC58',.78);
        for(var s0=0;s0<8;s0++){
          var sa0=s0/8*Math.PI*2;
          clayEll(h,[Math.cos(sa0)*.11,.50+Math.sin(sa0)*.05,2.75+Math.sin(sa0)*.095],[.072,.065,.072],s0%2?sc1:sc2);
        }
        // 高馬尾：7 束大弧度彈跳漸細波浪，從髮圈往上拱再自然垂墜
        var tails=[
          [0,0,1.66,.155,.102,base],
          [-.18,.04,1.76,.132,.088,light],
          [.18,.04,1.76,.132,.088,light],
          [-.30,.02,1.88,.112,.076,base],
          [.30,.02,1.88,.112,.076,base],
          [-.10,.10,1.72,.092,.064,base],
          [.10,.10,1.72,.092,.064,light]
        ];
        tails.forEach(function(t,ti){
          var ox=t[0],oy=t[1],ez=t[2],wv=(ti%2?1:-1)*.04;
          var pts=[
            [ox*.15,.49,2.76],
            [ox*.45,.66+oy*.5,2.90-.04*Math.abs(ox)],
            [ox*.85+wv,.80+oy,2.60],
            [ox*1.05-wv,.76+oy,2.18],
            [ox*.92+wv,.65+oy,ez+.16],
            [ox*.72,.58+oy,ez]
          ];
          clayLock(h,pts,t[3],t[4],t[5],[ox*.6,1,0],18);
        });
      },
      doublebun:function(h){
        h.userData.clay=true;
        var base=clayM('#8F5638',.8),light=clayM('#AA6B49',.78);
        clayCap(h,base,true,{backEnd:2.06});
        clayGirlBangs(h,base,light,.03);
        // 兩側耳邊小捲鬚
        [-1,1].forEach(function(s){
          clayLock(h,[[s*.44,-.27,2.63],[s*.53,-.25,2.36],[s*.51,-.25,2.12],[s*.43,-.21,1.92],[s*.36,-.22,1.82]],.072,.054,light,[0,1,0],14);
          // 雙丸子：基底澎球＋三圈螺旋纏繞立體髮辮
          var bx=s*.45,by=.09,bz=2.87;
          clayEll(h,[bx,by,bz],[.205,.195,.20],base);
          for(var c=0;c<3;c++){
            var coil=[],ph=c*Math.PI*2/3;
            for(var st=0;st<=8;st++){
              var f=st/8,a=ph+f*Math.PI*1.65,rr=.185*(1-.28*f);
              coil.push([bx+Math.cos(a)*rr,by+Math.sin(a)*rr,bz-.05+.19*f]);
            }
            clayLock(h,coil,.074,.054,c===1?light:base,[s*.5,0,1],14,.46);
          }
          // 櫻花粉絲帶綁圈＋迷你蝴蝶結
          var rbPts=[];
          for(var r=0;r<=10;r++){var ra=r/10*Math.PI*2;rbPts.push([bx*.92+Math.cos(ra)*.17,by+Math.sin(ra)*.16,bz-.12]);}
          clayTube(h,rbPts,.026,clayM('#F4A5B5',.75),16);
          clayBow(h,[bx+s*.10,by-.12,bz-.10],'#F4A5B5','#E4869A',.55,-s*.55);
        });
      },
      braid:function(h){
        h.userData.clay=true;
        var base=clayM('#945B3C',.8),light=clayM('#B0714F',.78);
        clayCap(h,base,true);
        clayGirlBangs(h,base,light,-.04);
        // 右額側順滑銜接髮束（讓瀏海自然過渡到鬢角與編髮）
        clayLock(h,[[.16,-.29,2.83],[.36,-.38,2.71],[.50,-.28,2.52],[.54,-.12,2.30]],.115,.068,base,[0,1,0],14);
        // 左側小捲鬚
        clayLock(h,[[-.44,-.27,2.63],[-.53,-.25,2.37],[-.50,-.24,2.10],[-.41,-.20,1.90]],.074,.056,light,[0,1,0],14);
        // 後腦斜收向綾右耳後的編髮匯集紋理
        for(var k=0;k<7;k++){
          var a=Math.PI+.10-k*(Math.PI+.10)/6,ca=Math.cos(a),sa=Math.sin(a);
          clayLock(h,[[ca*.56,.04+sa*.52,2.46],[ca*.35+.16,.24+sa*.32,2.24],[.47,.06,2.14]],.112,.072,k%3===1?light:base,[ca,sa,0],14);
        }
        // 右肩前立體交錯三股麻花辮（閃開肩帶與前胸）
        var spine=[[.49,.05,2.24],[.51,-.14,2.04],[.45,-.26,1.84],[.39,-.31,1.62],[.35,-.32,1.42]];
        var bcv=new T.CatmullRomCurve3(spine.map(function(p){return new T.Vector3(p[0],p[1],p[2]);}),false,'catmullrom',.5);
        for(var n=0;n<9;n++){
          var t0=n/9.4,t1=Math.min(1,(n+1.35)/9.4),tm=(t0+t1)*.5;
          var p0=bcv.getPoint(t0),pm=bcv.getPoint(tm),p1=bcv.getPoint(t1);
          var side=(n%2?1:-1),w=.105*(1-.26*t0);
          clayLock(h,[
            [p0.x+side*w*.45,p0.y-.02,p0.z+.02],
            [pm.x+side*w*.95,pm.y-.055,pm.z],
            [p1.x-side*w*.35,p1.y-.025,p1.z-.01]
          ],.078*(1-.22*t0),.056*(1-.22*t0),n%2?light:base,[.2,-1,0],10,.52);
        }
        // 尾端微捲髮尾＋鼠尾草綠蝴蝶結＋辮子小雛菊
        clayLock(h,[[.35,-.32,1.45],[.33,-.34,1.34],[.38,-.33,1.24]],.068,.052,base,[0,-1,0],10);
        clayLock(h,[[.35,-.32,1.45],[.31,-.35,1.35],[.35,-.34,1.26]],.042,.032,light,[0,-1,0],10);
        clayBow(h,[.35,-.35,1.46],'#A5C896','#84AF74',.58,Math.PI);
        clayDaisy(h,[.49,-.24,1.98],.95,[.45,-.88,.15]);
      },
      shortbob:function(h){
        h.userData.clay=true;
        var base=clayM('#5E3A2B',.8),light=clayM('#744A38',.78);
        clayCap(h,base,true,{rx:.598,ry:.535,rz:.595});
        clayGirlBangs(h,base,light,.04);
        // 14 束包覆臉頰與後頸的日系 C 字內彎短鮑伯（柔滑單主色＋細束柔亮絲）
        for(var i=0;i<14;i++){
          var ang=-.24+i*(Math.PI+.48)/13,ca=Math.cos(ang),sa=Math.sin(ang);
          var frontSide=Math.abs(ca)>.72;
          var endZ=frontSide?1.90:1.96+.025*Math.cos(i*2);
          var pts=[
            [ca*.08,.03+sa*.08,2.92],
            [ca*.38,.03+sa*.36,2.82],
            [ca*.58,.03+sa*.54,2.58],
            [ca*.63,.03+sa*.58,2.28],
            [ca*.59,.05+sa*.55,2.06],
            [ca*.49,.07+sa*.47,endZ]
          ];
          clayLock(h,pts,.156,.098,base,[ca,sa,0],16);
          if(i===2||i===5||i===8||i===11){
            clayLock(h,[[ca*.44,.04+sa*.41,2.76],[ca*.635,.04+sa*.585,2.48],[ca*.635,.05+sa*.585,2.18],[ca*.54,.06+sa*.51,endZ+.07]],.036,.024,light,[ca,sa,0],12);
          }
        }
        // 右側兩支極簡金珍珠髮夾
        var gm=clayM('#EBBF5D',.35,.25),pm=clayM('#FFF8EC',.42);
        [0,1].forEach(function(idx){
          var dz=idx*.058;
          clayTube(h,[[.39,-.52,2.56+dz],[.52,-.43,2.53+dz]],.011,gm,8);
          for(var p=0;p<3;p++){
            var f=.2+p*.3;
            clayEll(h,[.39+.13*f,-.532+.09*f,2.56+dz-.03*f],[.019,.019,.019],pm);
          }
        });
      },
      pony:function(h){lingBase(h,'#6B4A3A','#795343');hBall(h,'#6B4A3A',.22,0,-.05,-.14,1.15,1,.7);hBall(h,'#F2A0B5',.05,0,.06,-.27);
        [[0,-.02,-.33,.07],[0,-.14,-.37,.078],[0,-.27,-.35,.068],[0,-.38,-.31,.05]].forEach(function(q){hBall(h,'#6B4A3A',q[3],q[0],q[1],q[2]);});},
      bun:function(h){lingBase(h,'#6B4A3A','#795343');hBall(h,'#6B4A3A',.22,0,-.06,-.13,1.15,1,.75);hBall(h,'#795343',.11,0,.3,-.1);var tie=mesh(new T.TorusGeometry(.07,.018,6,14),'#F6D27A',0,.23,-.08);tie.rotation.x=Math.PI/2-.3;h.add(tie);},
      long:function(h){lingBase(h,'#5A3E30','#6B4A3A');hBall(h,'#5A3E30',.22,0,-.28,-.13,1.2,2.0,.65);[-1,1].forEach(function(sd){hBall(h,'#5A3E30',.09,sd*.25,-.22,.02,.65,2.3,.8);});},
      twin:function(h){lingBase(h,'#6B4A3A','#795343');hBall(h,'#6B4A3A',.22,0,-.06,-.13,1.15,1,.75);
        [-1,1].forEach(function(sd){hBall(h,'#F2A0B5',.045,sd*.27,.06,-.08);[[.32,-.02,-.08,.07],[.36,-.14,-.07,.075],[.36,-.27,-.05,.065],[.33,-.37,-.03,.048]].forEach(function(q){hBall(h,'#6B4A3A',q[3],sd*q[0],q[1],q[2]);});});},
      bob:function(h){lingBase(h,'#6B4A3A','#795343');hBall(h,'#6B4A3A',.22,0,-.07,-.1,1.28,1.05,1.0);[-1,1].forEach(function(sd){hBall(h,'#6B4A3A',.1,sd*.24,-.08,.03,.75,1.15,.95);hBall(h,'#795343',.06,sd*.25,-.19,.07,1.1,.6,.9);});}}};
  // Keep the original short hair and shoulder-length bob as menu choices.
  HAIRS.syue.classic=HAIRS.syue.default;
  HAIRS.ling.classic=HAIRS.ling.default;
  /* ── 帽子：跟衣服分開選（look.hat：auto＝跟著衣服、none＝不戴、其他＝這頂）；學的頭髮比較蓬，帽子放大一點 ── */
  function hatBand(h,c,r){var t=new T.Mesh(new T.TorusGeometry(r||.29,.022,6,20,Math.PI),M(c));t.position.set(0,.02,-.02);t.castShadow=true;h.add(t);return t;}
  var HAT_DOME={bucket:1,beanie:1,cap:1,straw:1,beret:1,tophat:1};
  var HATS={
    bucket:function(h){h.add(mesh(cyl(.25,.3,.16,16),'#EFE3CB',0,.24,-.01));h.add(mesh(cyl(.38,.38,.035,28),'#EFE3CB',0,.16,0));h.add(mesh(cyl(.255,.255,.035,22),'#8C6A55',0,.195,-.01));},
    beanie:function(h){h.add(mesh(new T.SphereGeometry(.292,18,9,0,Math.PI*2,0,Math.PI/2),'#8FB8E8',0,.07,0));h.add(mesh(cyl(.298,.298,.08,20),'#6F9FD6',0,.08,0));h.add(mesh(ball(.075,1),'#FFFFFF',0,.38,0));},
    cap:function(h){h.add(mesh(new T.SphereGeometry(.288,18,9,0,Math.PI*2,0,Math.PI/2),'#E2675A',0,.08,0));var br=mesh(cyl(.17,.17,.022,16),'#FFFFFF',0,.1,.24);br.scale.set(1,1,.85);br.rotation.x=.12;h.add(br);h.add(mesh(ball(.025,1),'#FFFFFF',0,.37,0));},
    straw:function(h){h.add(mesh(cyl(.24,.27,.17,16),'#E8C77A',0,.24,-.01));h.add(mesh(cyl(.5,.5,.03,30),'#EBCD86',0,.15,0));h.add(mesh(cyl(.272,.272,.05,20),'#E2675A',0,.18,-.01));},
    beret:function(h){var b2=mesh(ball(.3,2),'#B5443A',-.03,.2,-.01);b2.scale.set(1.12,.42,1.06);b2.rotation.z=.22;h.add(b2);h.add(mesh(cyl(.012,.018,.05,5),'#B5443A',-.05,.33,-.01));},
    tophat:function(h){h.add(mesh(cyl(.2,.22,.3,18),'#2E2A2C',0,.34,-.01));h.add(mesh(cyl(.34,.34,.03,26),'#2E2A2C',0,.19,0));h.add(mesh(cyl(.222,.222,.06,18),'#C9524A',0,.23,-.01));},
    bow:function(h){hatBand(h,'#F2A0B5');[-1,1].forEach(function(sd){var w=mesh(ball(.07,1),'#F2A0B5',.17+sd*.06,.25,.1);w.scale.set(1.2,.75,.5);w.rotation.z=sd*.5;h.add(w);});h.add(mesh(ball(.03,1),'#E88FA6',.17,.25,.12));},
    flower:function(h){var r=new T.Mesh(new T.TorusGeometry(.27,.025,6,24),M('#7FB36E'));r.rotation.x=Math.PI/2-.25;r.position.set(0,.2,-.02);h.add(r);
      for(var i=0;i<9;i++){var a=i/9*Math.PI*2,y=.2+Math.sin(a)*.07,c=['#F8C8D4','#FFFFFF','#F6D27A'][i%3];h.add(mesh(ball(.042,1),c,Math.cos(a)*.27,y,Math.sin(a)*.27-.02));}},
    crown:function(h){var g=new T.Group();g.position.set(.06,.31,0);g.rotation.z=-.15;g.add(mesh(cyl(.13,.13,.08,10,true),'#F6D27A',0,0,0));
      for(var i=0;i<5;i++){var a=i/5*Math.PI*2;g.add(mesh(cone(.035,.09,4),'#F6D27A',Math.cos(a)*.12,.08,Math.sin(a)*.12));}g.add(mesh(ball(.03,1),'#E2556A',0,.01,.13));h.add(g);},
    cat:function(h){hatBand(h,'#3E3A39');[-1,1].forEach(function(sd){
      // 耳朵從髮箍上緣伸出，讓蓬鬆瀏海上方仍看得到粉色內耳。
      var ear=mesh(cone(.094,.18,4),'#3E3A39',sd*.179,.312,.045);ear.rotation.z=-sd*.35;h.add(ear);
      var inner=mesh(cone(.055,.111,4),'#F2A0B5',sd*.178,.307,.086);inner.rotation.z=-sd*.35;h.add(inner);
    });},
    bunny:function(h){hatBand(h,'#FFFFFF');[-1,1].forEach(function(sd){var e=mesh(ball(.06,1),'#FFFFFF',sd*.1,.42,0);e.scale.set(.75,2.6,.45);e.rotation.z=-sd*.18;h.add(e);var i2=mesh(ball(.035,1),'#F8C8D4',sd*.1,.42,.025);i2.scale.set(.7,2.6,.3);i2.rotation.z=-sd*.18;h.add(i2);});},
    hibiscus:function(h){var fg=new T.Group();fg.position.set(.215,.185,.085);fg.rotation.set(.18,.42,-.38);
      var fl=mesh(blossom5G(),'#F76E8E',0,0,0);fl.scale.setScalar(1.35);fl.rotation.x=Math.PI/2;fg.add(fl);
      fg.add(mesh(cyl(.01,.012,.06,6),'#FFE066',0,0,.03));fg.children[1].rotation.x=Math.PI/2;
      fg.add(mesh(ball(.018,1),'#FFCC33',0,0,.064));
      [-1,1].forEach(function(sd){var lf=mesh(ball(.052,1),'#52A96B',sd*.048,-.045,-.025);lf.scale.set(1.35,.55,.35);lf.rotation.z=sd*.55;fg.add(lf);});
      h.add(fg);},
    snorkel:function(h){var g=new T.Group();g.position.set(0,.12,0);
      var band=mesh(new T.TorusGeometry(.278,.018,7,24),'#3BBDE3',0,.01,-.01);band.rotation.x=Math.PI/2;g.add(band);
      [-1,1].forEach(function(sd){
        var rim=mesh(new T.TorusGeometry(.072,.018,7,18),'#3BBDE3',sd*.092,.015,.252);rim.scale.set(1.08,.86,1);g.add(rim);
        var lens=mesh(cyl(.066,.066,.014,16),'#A8F2FF',sd*.092,.015,.248);lens.rotation.x=Math.PI/2;lens.scale.set(1.06,1,.84);g.add(lens);
        g.add(mesh(ball(.014,0),'#FFFFFF',sd*.092-.022,.038,.258));
      });
      g.add(mesh(new T.BoxGeometry(.052,.024,.026),'#3BBDE3',0,.018,.254));
      var tube=mesh(cyl(.02,.02,.27,10),'#3BBDE3',.272,.13,.01);tube.rotation.z=-.12;g.add(tube);
      g.add(mesh(cyl(.022,.022,.055,10),'#FF8A65',.29,.265,.01));g.children[g.children.length-1].rotation.z=-.12;
      h.add(g);}};
  /* ── 表情：眉毛、嘴巴、腮紅、眼睛（eyes：1 兩眼、0 換成別的眼睛、'L' 只留左眼） ── */
  var EXPR={
    smile:{eyes:1,brow:'n',mouth:'smile',blush:1},
    laugh:{eyes:0,eye:'arc',brow:'up',mouth:'open',blush:1.25},
    shy:{eyes:1,brow:'worry',mouth:'small',blush:1.9,lines:1},
    surprise:{eyes:1,eyeS:1.28,brow:'high',mouth:'o',blush:.6},
    wink:{eyes:'L',eye:'arcR',brow:'n',mouth:'tongue',blush:1.1},
    love:{eyes:0,eye:'heart',brow:'up',mouth:'smile',blush:1.5},
    sleepy:{eyes:0,eye:'line',brow:'n',mouth:'osmall',blush:.8},
    pout:{eyes:1,brow:'angry',mouth:'pout',blush:1.3}};
  function exprGroup(E,browC,sculpted){var g=new T.Group(),INK='#362B29';
    var BR={n:[.06,.12],up:[.07,.12],high:[.088,.05],worry:[.064,-.3],angry:[.052,-.36]}[E.brow]||[.06,.12];
    [-.09,.09].forEach(function(x){var bz=.96*Math.sqrt(Math.max(0,.0729-x*x-BR[0]*BR[0]))+.004,br=mesh(ball(.032,1),browC,x,BR[0],bz);br.scale.set(1.05,.22,.25);br.rotation.z=x>0?-BR[1]:BR[1];g.add(br);
      if(sculpted){
        br.position.z-=.022;
      }else{
        var bl=mesh(ball(.04,1),E.blush>1.6?'#F4A0A0':'#F7B5A8',x*1.62,-.065,.21);bl.scale.set(E.blush,.5*Math.min(E.blush,1.3),.3);g.add(bl);
        if(E.lines)for(var j=0;j<3;j++){var ln=mesh(new T.BoxGeometry(.006,.026,.004),'#E07A7A',x*1.62+(j-1)*.017,-.062,.245);ln.rotation.z=.4;g.add(ln);}
      }
      var right=x>0,firstEye=g.children.length;
      if(E.eye==='arc'||(E.eye==='arcR'&&right)){var a=mesh(new T.TorusGeometry(.027,.007,6,12,Math.PI),INK,x,-.005,.25);g.add(a);}
      else if(E.eye==='line'){g.add(mesh(new T.BoxGeometry(.05,.008,.006),INK,x,-.005,.25));}
      else if(E.eye==='heart'){var hm=new T.Mesh(new T.ExtrudeGeometry(heartShape(.042),{depth:.012,bevelEnabled:false}),M('#E2556A'));hm.position.set(x,.005,.243);g.add(hm);}
      if(sculpted&&g.children.length>firstEye){
        var lid=g.children[firstEye];lid.position.y-=.037;lid.position.z-=.011;
        lid.position.x*=1.14;lid.scale.setScalar(1.24);
      }});
    var firstMouth=g.children.length,MC='#A76C65';
    if(E.mouth==='smile'||E.mouth==='tongue'){var sm=mesh(new T.TorusGeometry(.035,.006,6,16,Math.PI),MC,0,-.094,.245);sm.rotation.z=Math.PI;g.add(sm);if(E.mouth==='tongue')g.add(mesh(ball(.014,1),'#F28C95',.012,-.128,.236));}
    else if(E.mouth==='small'){var s2=mesh(new T.TorusGeometry(.02,.005,6,12,Math.PI),MC,0,-.098,.246);s2.rotation.z=Math.PI;g.add(s2);}
    else if(E.mouth==='open'){g.add(mesh(new T.CircleGeometry(.042,18,Math.PI,Math.PI),'#8C4A4A',0,-.088,.252));g.add(mesh(new T.CircleGeometry(.022,12,Math.PI,Math.PI),'#F28C95',0,-.112,.2535));}
    else if(E.mouth==='o'){g.add(mesh(new T.TorusGeometry(.018,.007,6,14),MC,0,-.1,.248));}
    else if(E.mouth==='osmall'){g.add(mesh(new T.TorusGeometry(.011,.005,6,12),MC,0,-.1,.249));}
    else if(E.mouth==='pout'){var po=mesh(ball(.016,1),'#C77A70',0,-.1,.25);po.scale.set(1.2,.7,.5);g.add(po);}
    if(sculpted)g.children.slice(firstMouth).forEach(function(m){m.position.y-=.029;m.position.z-=.022;});
    g.traverse(function(m){if(m.isMesh)m.castShadow=false;});return g;}
  function sculptedExpressions(p){
    var result={};
    Object.keys(EXPR).forEach(function(id){
      result[id]=id==='smile'?new T.Group():bake(exprGroup(EXPR[id],p.k==='ling'?'#854D33':'#482E26',true));
    });
    return result;
  }
  function setHair(p,id){if(!p.hairs[id])id='default';if(p.hair===id)return;p.hair=id;for(var k in p.hairs)p.hairs[k].visible=k===id;}
  function setExpr(p,id){if(!p.exprs[id])id='smile';if(p.expr===id)return;p.expr=id;for(var k in p.exprs)p.exprs[k].visible=k===id;var E=EXPR[id];p.eyes[0].visible=!!E.eyes;p.eyes[1].visible=E.eyes===1;p.eyeS=E.eyeS||1;if(p.actor)p.actor.expression();}
  // 自動表情：牽手→愛心眼、在玩→大笑、晚上坐著→想睡、揮手→眨眼、平常→微笑
  function autoExpr(p){var A=p.A&&p.A.k;if(p.hand)return 'love';if(A==='swing'||A==='slide'||A==='tswing'||(p.tp&&(p.tp.k==='catch'||p.tp.k==='leaf'))||(p.state==='play'&&p.with&&p.with.spr))return 'laugh';
    if(night>.6&&(p.state==='pic'||p.state==='sit'))return 'sleepy';if(p.waveT>0)return 'wink';if(p.tp&&p.tp.k==='poke')return 'surprise';return 'smile';}
  function hairCap(c,tilt){var m=mesh(new T.SphereGeometry(.29,18,10,0,Math.PI*2,0,Math.PI*.56),c,0,.02,-.01);m.rotation.x=-tilt;return m;}
  function human(o){
    var g=new T.Group(),b=new T.Group();b.scale.y=1.23;g.add(b);
    o.skin=new T.MeshToonMaterial({color:new T.Color(o.skin),gradientMap:GM,emissive:new T.Color('#6B4636'),emissiveIntensity:.22});
    // 腿：大腿（褲子或絲襪）＋小腿＋襪子＋鞋子
    function leg(x){var pv=new T.Group();pv.position.set(x,.4,0);
      pv.add(mesh(cyl(.066,.07,.26,10),o.legs,0,-.13,0));pv.add(mesh(cyl(.058,.064,.16,10),o.shin||o.legs,0,-.31,0));
      if(o.socks)pv.add(mesh(cyl(.062,.062,.05,10),o.socks,0,-.37,0));
      var sh=mesh(ball(.075,2),o.shoe,0,-.4,.03);sh.scale.set(1,.6,1.45);pv.add(sh);var sole=mesh(ball(.075,2),'#E9DCCB',0,-.425,.045);sole.scale.set(1.02,.16,1.45);pv.add(sole);
      b.add(pv);return pv;}
    // 手：袖子＋袖口＋手掌
    function arm(x){var pv=new T.Group();pv.position.set(x,.8,0);
      pv.add(mesh(cyl(.054,.056,.2,10),o.top,0,-.1,0));pv.add(mesh(cyl(.047,.051,.15,10),o.fore||o.top,0,-.265,0));
      pv.add(mesh(cyl(.053,.053,.03,10),o.cuff,0,-.345,0));var hand=mesh(ball(.05,2),o.skin,0,-.385,.005);hand.scale.set(.9,1.12,.8);pv.add(hand);
      pv.rotation.z=x>0?.12:-.12;b.add(pv);return pv;}
    var L1=leg(-.09),L2=leg(.09);
    var torso=mesh(new T.CylinderGeometry(.175,.20,.44,18),o.top,0,.62,0);torso.scale.z=.76;b.add(torso);
    var shoulder=mesh(ball(.17,2),o.top,0,.79,0);shoulder.scale.set(1.22,.48,.76);b.add(shoulder);
    if(o.skirt){b.add(mesh(cone(.28,.34,16),o.skirt,0,.46,0));b.add(mesh(cyl(.28,.28,.025,18),'#596A8A',0,.295,0));}
    b.add(mesh(cyl(.105,.13,.035,16),'#F8EFE2',0,.835,.01));
    var A1=arm(-.23),A2=arm(.23);
    if(o.k==='syue'){
      // 學：外套裡面一件白襯衫、扣子、口袋、皮帶、手錶
      b.add(mesh(new T.BoxGeometry(.105,.25,.025),'#DFE5E7',0,.67,.194));
      [-1,1].forEach(function(side){var lap=mesh(new T.BoxGeometry(.055,.24,.025),'#344C70',side*.08,.69,.195);lap.rotation.z=side*.13;b.add(lap);});
      for(var j=0;j<3;j++)b.add(mesh(ball(.012,1),'#E7C990',0,.72-j*.07,.215));
      b.add(mesh(new T.BoxGeometry(.075,.055,.015),'#344C70',-.105,.66,.183));
      var belt=mesh(cyl(.2,.2,.04,18),'#5A4A42',0,.42,0);belt.scale.z=.78;b.add(belt);b.add(mesh(new T.BoxGeometry(.05,.036,.02),'#E7C990',0,.42,.16));
      A1.add(mesh(cyl(.056,.056,.03,10),'#3E3A39',0,-.32,0));A1.add(mesh(new T.BoxGeometry(.03,.012,.03),'#DFE5E7',0,-.32,.05));
    }else{
      // 綾：上衣胸前一片白、扣子、斜背小包包
      b.add(mesh(new T.BoxGeometry(.12,.16,.022),'#FFF9EF',0,.735,.19));
      for(var j2=0;j2<3;j2++)b.add(mesh(ball(.011,1),'#C8A484',0,.715-j2*.055,.215));
      var strap=mesh(new T.BoxGeometry(.025,.5,.02),'#B98D76',.02,.63,.2);strap.rotation.z=.62;b.add(strap);
      var bag=mesh(new T.BoxGeometry(.15,.12,.06),'#C9A27E',.17,.45,.14);b.add(bag);b.add(mesh(new T.BoxGeometry(.15,.05,.065),'#B98D76',.17,.49,.145));b.add(mesh(ball(.012,1),'#E7C990',.17,.465,.18));
    }
    var hd=new T.Group();hd.position.y=1.1;hd.scale.setScalar(.82);b.add(hd);
    var face=mesh(new T.SphereGeometry(.27,26,18),o.skin);face.scale.set(1,.97,.96);hd.add(face);
    [-1,1].forEach(function(side){var ear=mesh(ball(.055,2),o.skin,side*.265,-.015,-.005);ear.scale.set(.68,1,.7);hd.add(ear);});
    // 髮型：每一種先做好藏起來（HAIRS），換髮型只是換哪一組看得到；綾的漁夫帽是另外一組（衣服可以拿掉）
    var hairs={},HS=HAIRS[o.k]||{default:o.hair};Object.keys(HS).forEach(function(id){var hg=new T.Group();HS[id](hg);hg.visible=id==='default';hd.add(hg);hairs[id]=hg;});
    var hatG=null;if(o.hat){hatG=new T.Group();o.hat(hatG);hatG.scale.setScalar(1.06);hd.add(hatG);}
    var hats={};Object.keys(HATS).forEach(function(id){var hg=new T.Group();HATS[id](hg);hg.visible=false;if(HAT_DOME[id])hg.scale.setScalar(o.k==='syue'?1.2:1.08);hd.add(hg);hats[id]=hg;});
    // 臉：眼睛（亮點）、鼻子；眉毛、嘴巴、腮紅跟著表情換（EXPR）
    var eyes=[];
    [-.09,.09].forEach(function(x){
      var ey=new T.Group();ey.position.set(x,0,.244);hd.add(ey);
      var eye=mesh(ball(.031,2),'#362B29');eye.scale.set(.8,1.12,.5);ey.add(eye);ey.add(mesh(ball(.008,1),'#FFF9F1',-.008,.013,.016));ey.add(mesh(ball(.004,1),'#FFF9F1',.008,-.01,.016));
      if(o.k==='ling'){var lash=mesh(ball(.009,1),'#362B29',x>0?.022:-.022,.03,0);lash.scale.set(1.4,.45,.4);ey.add(lash);}
      eyes.push(ey);
    });
    var nose=mesh(ball(.017,2),'#E5B9A6',0,-.055,.257);nose.scale.set(.7,.6,.5);hd.add(nose);
    var exprs={};Object.keys(EXPR).forEach(function(id){var eg=exprGroup(EXPR[id],o.brow);eg.visible=id==='smile';hd.add(eg);exprs[id]=eg;});
    var tag=nameTag(o.name,o.bg);tag.position.y=1.94;tag.layers.set(1);g.add(tag);
    var sh2=new T.Mesh(new T.CircleGeometry(.32,16),new T.MeshBasicMaterial({color:'#000000',transparent:true,opacity:.16,depthWrite:false}));sh2.rotation.x=-Math.PI/2;sh2.position.y=.02;g.add(sh2);
    var hb=hit(.5,{person:o.k});hb.position.y=1;hb.scale.set(1,2.15,1);g.add(hb);
    var hat=new T.Group();hat.add(mesh(cone(.16,.38,12),o.k==='syue'?'#A8D3E6':'#F8C8D4',0,.42,0));hat.add(mesh(new T.TorusGeometry(.15,.025,5,14),'#F6D27A',0,.25,0));hat.children[1].rotation.x=Math.PI/2;hat.add(mesh(ball(.05,1),'#F6D27A',0,.63,0));hat.rotation.z=-.15;hat.visible=false;hd.add(hat);bake(hat);
    var wcan=new T.Group();wcan.add(mesh(cyl(.07,.08,.16,10),o.k==='syue'?'#A8D3E6':'#F8C8D4',0,0,0));var spout=mesh(cyl(.012,.02,.2,5),'#E9DCCB',0,.03,.12);spout.rotation.x=1.1;wcan.add(spout);var hdl=mesh(new T.TorusGeometry(.06,.012,4,10,Math.PI),'#E9DCCB',0,.08,-.02);hdl.rotation.y=Math.PI/2;wcan.add(hdl);wcan.position.set(0,-.45,.06);wcan.visible=false;wcan.userData.dyn=true;A2.add(wcan);bake(wcan);
    var lift=o.k==='ling'?.1:0,santa=new T.Group();santa.add(mesh(cone(.17,.36,12),'#E2554A',0,.43+lift,0));var sbr=mesh(new T.TorusGeometry(.17,.045,6,16),'#FFFFFF',0,.26+lift,0);sbr.rotation.x=Math.PI/2;santa.add(sbr);santa.add(mesh(ball(.06,1),'#FFFFFF',0,.63+lift,0));santa.rotation.z=-.2;santa.visible=false;hd.add(santa);bake(santa);
    var pom=new T.Group();pom.add(mesh(new T.SphereGeometry(.26,14,6,0,Math.PI*2,0,Math.PI/2),'#D3DC6A',0,.17+lift,0));pom.add(mesh(cyl(.02,.025,.08,5),'#7A6A3A',0,.45+lift,0));var plf=mesh(ball(.05,1),'#8DBB5E',.06,.46+lift,0);plf.scale.set(1.6,.4,.8);pom.add(plf);pom.visible=false;hd.add(pom);bake(pom);
    var umb=new T.Group();umb.add(mesh(cyl(.014,.014,.95,5),'#594C43',.2,1.3,.06));var can=mesh(cone(.62,.3,10),o.k==='syue'?'#7FA8CB':'#F2A497',.2,1.86,.06);umb.add(can);umb.add(mesh(ball(.035,1),'#594C43',.2,2.03,.06));umb.visible=false;g.add(umb);bake(umb);
    g.scale.setScalar(1.15);scene.add(g);
    var hdStop=eyes.concat([hat,santa,pom]),hg0=[];for(var hk in hairs)hg0.push(hairs[hk]);for(var ek in exprs)hg0.push(exprs[ek]);if(hatG)hg0.push(hatG);for(var hk2 in hats)hg0.push(hats[hk2]);
    [L1,L2,A1,A2].concat(eyes).concat(hg0).forEach(function(n){var v=n.visible;n.visible=true;bake(n);n.visible=v;});bake(hd,hdStop.concat(hg0));bake(b,[L1,L2,A1,A2,hd]);
    // 配件（換衣服用）：圍巾、毛帽、棒球帽、太陽眼鏡、耳罩；main＝跟著衣服換顏色的那幾塊
    var acc={};function accG(par,k){var ag=new T.Group();ag.visible=false;ag.userData.dyn=true;par.add(ag);acc[k]=ag;return ag;}
    function am(ag,geo,x,y,z,sub){var m=new T.Mesh(geo,M(sub||'#E2675A'));m.position.set(x,y,z);m.castShadow=true;m.userData.main=!sub;ag.add(m);return m;}
    var sc=accG(b,'scarf'),sct=am(sc,new T.TorusGeometry(.135,.048,8,18),0,.86,0);sct.rotation.x=Math.PI/2;sct.scale.set(1,.85,1);var tail=am(sc,new T.BoxGeometry(.075,.2,.035),.075,.73,.16);tail.rotation.z=.18;
    var bn=accG(hd,'beanie');am(bn,new T.SphereGeometry(.292,18,9,0,Math.PI*2,0,Math.PI/2),0,.07,0);am(bn,cyl(.298,.298,.08,20),0,.08,0);am(bn,ball(.075,1),0,.38,0,'#FFFFFF');
    var cp=accG(hd,'cap');am(cp,new T.SphereGeometry(.288,18,9,0,Math.PI*2,0,Math.PI/2),0,.08,0);var brim=am(cp,cyl(.17,.17,.022,16),0,.1,.24);brim.scale.set(1,1,.85);brim.rotation.x=.12;am(cp,ball(.025,1),0,.37,0);
    var gl=accG(hd,'glasses');[-1,1].forEach(function(sd){var ln=am(gl,cyl(.058,.058,.014,14),sd*.095,.008,.262,'#2E2A2A');ln.rotation.x=Math.PI/2;});am(gl,new T.BoxGeometry(.07,.014,.012),0,.025,.27,'#2E2A2A');
    // 學的瀏海比較蓬：帽子做大一點才蓋得住
    if(o.k==='syue'){bn.scale.setScalar(1.2);cp.scale.setScalar(1.2);}else{bn.scale.setScalar(1.08);cp.scale.setScalar(1.08);}
    var em=accG(hd,'earmuffs');am(em,new T.TorusGeometry(.295,.022,6,18,Math.PI),0,0,-.02);[-1,1].forEach(function(sd){var mf=am(em,ball(.08,1),sd*.285,-.02,0);mf.scale.set(.75,1,1);});
    // 夏日泳裝 3D 配件：條紋泳圈、草莓甜甜圈泳圈、額頭潛水蛙鏡＋呼吸管、夏威夷扶桑花環
    var fl=accG(b,'float'),flRing=am(fl,new T.TorusGeometry(.265,.076,12,26),0,.48,0);flRing.rotation.x=Math.PI/2;
    for(var fsi=0;fsi<6;fsi++){var fsa=fsi/6*Math.PI*2,fs=am(fl,new T.TorusGeometry(.079,.014,6,14),Math.cos(fsa)*.265,.48,Math.sin(fsa)*.265,'#FFFFFF');fs.rotation.y=-fsa;}
    am(fl,cyl(.014,.014,.025,8),.265,.56,0,'#FFF5D6');
    var dn=accG(b,'donut'),dnBase=am(dn,new T.TorusGeometry(.265,.076,12,26),0,.48,0,'#EAB87D');dnBase.rotation.x=Math.PI/2;
    var dnTop=am(dn,new T.TorusGeometry(.265,.069,10,24),0,.498,0);dnTop.rotation.x=Math.PI/2;
    var spCols=['#FFF8D6','#7FE3D6','#FFE169','#FFFFFF','#F47B8E'];
    for(var dni=0;dni<14;dni++){var dna=dni/14*Math.PI*2,dnr=.24+(dni%3-.8)*.024,sp=am(dn,new T.BoxGeometry(.026,.009,.009),Math.cos(dna)*dnr,.566,Math.sin(dna)*dnr,spCols[dni%5]);sp.rotation.y=dna+.6;}
    var sn=accG(hd,'snorkel');var snb=am(sn,new T.TorusGeometry(.278,.018,7,24),0,.13,-.01);snb.rotation.x=Math.PI/2;
    [-1,1].forEach(function(sd){
      var srm=am(sn,new T.TorusGeometry(.072,.018,7,18),sd*.092,.135,.252);srm.scale.set(1.08,.86,1);
      var sln=am(sn,cyl(.066,.066,.014,16),sd*.092,.135,.248,'#A8F2FF');sln.rotation.x=Math.PI/2;sln.scale.set(1.06,1,.84);
      am(sn,ball(.013,0),sd*.092-.022,.158,.258,'#FFFFFF');
    });
    am(sn,new T.BoxGeometry(.052,.024,.026),0,.138,.254);
    var snt=am(sn,cyl(.02,.02,.27,10),.272,.25,.01);snt.rotation.z=-.12;
    var sntip=am(sn,cyl(.022,.022,.055,10),.29,.385,.01,'#FF8A65');sntip.rotation.z=-.12;
    var le=accG(b,'lei'),ler=am(le,new T.TorusGeometry(.155,.022,7,20),0,.84,0,'#6BB674');ler.rotation.x=Math.PI/2;ler.scale.set(1,.88,1);
    var leiCols=['#F77A94','#FFE066','#FFFFFF','#6CD6CE','#FF9A76'];
    for(var li=0;li<10;li++){var la=li/10*Math.PI*2,lf=am(le,blossom5G(),Math.cos(la)*.162,.845+Math.sin(la*2)*.008,Math.sin(la)*.145,leiCols[li%5]);lf.scale.setScalar(.72);lf.rotation.set(Math.PI/2+.25*Math.sin(la),0,-la);}
    // 換衣服用：身體、手腳、頭上（不含眼睛、節日帽子）每一塊合起來的網格和它原本的顏色
    var parts=[];[b,L1,L2,A1,A2,hd].concat(hatG?[hatG]:[]).forEach(function(gp){gp.children.forEach(function(c){if(c.isMesh&&c.material&&c.material.color&&c.material!==o.skin)parts.push({m:c,orig:'#'+c.material.color.getHexString().toUpperCase(),hd:gp===hd||gp===hatG,hat:gp===hatG});});});
    return {parts:parts,acc:acc,hats:hats,outfitHat:hatG,hatSel:'auto',peek:false,hairs:hairs,hair:'default',exprs:exprs,expr:'smile',exprSel:'auto',exprT:0,eyeS:1,outfit:'daily',tag:tag,can:wcan,hat:hat,santa:santa,pomelo:pom,umb:umb,k:o.k,g:g,b:b,legs:[L1,L2],arms:[A1,A2],hd:hd,eyes:eyes,sh:sh2,ang:o.ang,r:5.3,ta:o.ang,tr:5.3,state:'idle',timer:1+Math.random()*2,walkT:0,face:0,with:null,act:0,ph:Math.random()*6,blink:2+Math.random()*3,waveT:0,seat:-1};
  }
  /* ── 衣服：每一套是「原本的顏色 → 新的顏色」；綾的帽子可以拿掉或換顏色。兩支手機穿一樣（存在 garden.html 的 outfit） ── */
  // s：季節（spring 春、summer 夏、autumn 秋、winter 冬、special 特別）；acc：配件和顏色（glasses 不用顏色）
  var OUTFIT={
    syue:[{id:'daily',s:'spring',name:'鼠尾草綠外套',c:{'#4A5F86':'#8D9E77','#DFE5E7':'#FFF4DF','#7C7F86':'#C19B73','#344C70':'#7B8C65','#584B43':'#FFF4DF'}},
      {id:'classic',s:'spring',name:'深藍外套',c:{'#4A5F86':'#4A5F86','#344C70':'#344C70','#7C7F86':'#7C7F86','#584B43':'#584B43'}},
      {id:'hoodie',s:'spring',name:'綠色帽T',c:{'#4A5F86':'#8DBA77','#344C70':'#7AA866','#DFE5E7':'#F4F1EA','#7C7F86':'#4F6A8F','#584B43':'#F4F1EA','#5A4A42':'#3E3A39'}},
      {id:'denim',s:'spring',name:'牛仔外套',c:{'#4A5F86':'#6F8FB8','#344C70':'#5A7AA3','#DFE5E7':'#FFFFFF','#7C7F86':'#D9CBB0','#584B43':'#FFFFFF','#5A4A42':'#8C6A55'}},
      {id:'summer',s:'summer',name:'白T卡其褲',c:{'#4A5F86':'#FBF8F1','#344C70':'#EDE6D8','#DFE5E7':'#FBF8F1','#7C7F86':'#C9A27E','#584B43':'#8C6A55','#5A4A42':'#8C6A55'}},
      {id:'hawaii',s:'summer',name:'夏威夷襯衫',acc:{glasses:1},c:{'#4A5F86':'#4FB3B0','#344C70':'#3E9C99','#DFE5E7':'#F6D27A','#7C7F86':'#E8DCC4','#584B43':'#8C6A55','#5A4A42':'#8C6A55'}},
      {id:'sport',s:'summer',name:'運動服・棒球帽',acc:{cap:'#F2A15B'},c:{'#4A5F86':'#F2A15B','#344C70':'#E08A44','#DFE5E7':'#FFFFFF','#7C7F86':'#3E3A39','#584B43':'#FFFFFF','#5A4A42':'#3E3A39'}},
      {id:'swim_surf',s:'swim',name:'衝浪防曬泳衣',acc:{snorkel:'#3AB8E6'},c:{'#4A5F86':'#39B4DE','#344C70':'#2892BA','#DFE5E7':'#FFFFFF','#7C7F86':'#F6C956','#584B43':'#F6D8C4','#5A4A42':'#E8A86C'}},
      {id:'swim_ring',s:'swim',name:'藍白條紋泳圈裝',acc:{float:'#4BAEE8'},c:{'#4A5F86':'#63BEE8','#344C70':'#419BC7','#DFE5E7':'#FFFFFF','#7C7F86':'#3A6294','#584B43':'#F6D8C4','#5A4A42':'#4BAEE8'}},
      {id:'swim_aloha',s:'swim',name:'海島花環沙灘裝',acc:{lei:1,glasses:1},c:{'#4A5F86':'#5CC9BA','#344C70':'#44ABA0','#DFE5E7':'#FFF3D1','#7C7F86':'#F28A78','#584B43':'#F6D8C4','#5A4A42':'#D4A574'}},
      {id:'sweater',s:'autumn',name:'紅色毛衣',c:{'#4A5F86':'#C9524A','#344C70':'#B34840','#DFE5E7':'#F4E3C9','#7C7F86':'#5B5650','#584B43':'#6B4A3A','#5A4A42':'#4A3A33'}},
      {id:'trench',s:'autumn',name:'卡其風衣',acc:{scarf:'#D9654F'},c:{'#4A5F86':'#C9A27E','#344C70':'#B08A66','#DFE5E7':'#FFFFFF','#7C7F86':'#5B5650','#584B43':'#6B4A3A','#5A4A42':'#8C6A55'}},
      {id:'plaid',s:'autumn',name:'格子襯衫',c:{'#4A5F86':'#B5643C','#344C70':'#8C4A2B','#DFE5E7':'#F4E3C9','#7C7F86':'#4F6A8F','#584B43':'#6B4A3A','#5A4A42':'#5A4A42'}},
      {id:'puffer',s:'winter',name:'羽絨外套・毛帽',acc:{scarf:'#E2675A',beanie:'#E2675A'},c:{'#4A5F86':'#2F4F6F','#344C70':'#263F59','#DFE5E7':'#E8E8E8','#7C7F86':'#3E3A39','#584B43':'#5A4A42','#5A4A42':'#3E3A39'}},
      {id:'xmas',s:'winter',name:'聖誕毛衣',acc:{scarf:'#2F5D3A'},c:{'#4A5F86':'#C93B3B','#344C70':'#A83232','#DFE5E7':'#FFFFFF','#7C7F86':'#2F5D3A','#584B43':'#5A4A42','#5A4A42':'#3E3A39'}},
      {id:'camel',s:'winter',name:'駝色大衣',acc:{scarf:'#E9DCCB'},c:{'#4A5F86':'#A9805C','#344C70':'#8E6A4A','#DFE5E7':'#3E3A39','#7C7F86':'#3E3A39','#584B43':'#2A2423','#5A4A42':'#2A2423'}},
      {id:'suit',s:'special',name:'約會西裝',c:{'#4A5F86':'#33343A','#344C70':'#25262B','#DFE5E7':'#FFFFFF','#7C7F86':'#33343A','#584B43':'#2A2423','#5A4A42':'#2A2423'}},
      {id:'couple',s:'special',name:'粉紅情侶T',c:{'#4A5F86':'#F2A0B5','#344C70':'#E88FA6','#DFE5E7':'#FFFFFF','#7C7F86':'#4F6A8F','#584B43':'#FFFFFF','#5A4A42':'#3E3A39'}}],
    ling:[{id:'daily',s:'spring',name:'粉色吊帶裙',noHat:1,c:{'#F6E7D8':'#F5E6CF','#6E7C9A':'#E29992','#816B60':'#844D38','#596A8A':'#D48680'}},
      {id:'classic',s:'spring',name:'米白上衣・漁夫帽',c:{'#F6E7D8':'#F6E7D8','#6E7C9A':'#6E7C9A','#596A8A':'#596A8A','#816B60':'#816B60'}},
      {id:'pink',s:'spring',name:'粉紅洋裝',noHat:1,c:{'#F6E7D8':'#F8C8D4','#FFF9EF':'#FFF0F4','#6E7C9A':'#F2A0B5','#596A8A':'#E88FA6','#816B60':'#E88FA6'}},
      {id:'floral',s:'spring',name:'薄荷綠小洋裝',c:{'#F6E7D8':'#FBE3EA','#FFF9EF':'#FFFFFF','#6E7C9A':'#B9D7A0','#596A8A':'#9CC283','#816B60':'#F2A0B5','#3E3A39':'#F6F1E7'}},
      {id:'straw',s:'summer',name:'黃色洋裝・草帽',c:{'#F6E7D8':'#F6E3A0','#FFF9EF':'#FFFBEA','#6E7C9A':'#F6D27A','#596A8A':'#E8B84A','#816B60':'#C9A27E','#3E3A39':'#E8C77A'}},
      {id:'sailor',s:'summer',name:'水手服',noHat:1,c:{'#F6E7D8':'#FFFFFF','#FFF9EF':'#4A5F86','#6E7C9A':'#4A5F86','#596A8A':'#3A4D70','#816B60':'#3E3A39'}},
      {id:'beach',s:'summer',name:'海灘洋裝・墨鏡',acc:{glasses:1},c:{'#F6E7D8':'#8FD3E0','#FFF9EF':'#FFFFFF','#6E7C9A':'#8FD3E0','#596A8A':'#6BBFD0','#816B60':'#F6D27A','#3E3A39':'#F2E3B3'}},
      {id:'swim_coral',s:'swim',name:'珊瑚粉甜甜圈泳裝',noHat:1,acc:{donut:'#F793AC'},c:{'#F6E7D8':'#F6D8C4','#FFF9EF':'#F6D8C4','#6E7C9A':'#F6829B','#596A8A':'#E56683','#F1D2C0':'#F6D8C4','#FFFFFF':'#F6D8C4','#816B60':'#F8B4C4'}},
      {id:'swim_mint',s:'swim',name:'薄荷海鹽潛水裝',noHat:1,acc:{snorkel:'#F593A8'},c:{'#F6E7D8':'#F6D8C4','#FFF9EF':'#F6D8C4','#6E7C9A':'#64D0C8','#596A8A':'#46B3AC','#F1D2C0':'#F6D8C4','#FFFFFF':'#F6D8C4','#816B60':'#94E4DC'}},
      {id:'swim_flower',s:'swim',name:'熱帶花環泳圈裝',noHat:1,acc:{lei:1,float:'#F9C95A'},c:{'#F6E7D8':'#F6D8C4','#FFF9EF':'#F6D8C4','#6E7C9A':'#F9D66B','#596A8A':'#F0A44B','#F1D2C0':'#F6D8C4','#FFFFFF':'#F6D8C4','#816B60':'#F29A7E'}},
      {id:'cardigan',s:'autumn',name:'芥末黃毛衣',c:{'#F6E7D8':'#D9A35A','#FFF9EF':'#FFF9EF','#6E7C9A':'#6B4A3A','#596A8A':'#5A3E2B','#816B60':'#6B4A3A','#F1D2C0':'#8C6A55','#FFFFFF':'#8C6A55','#3E3A39':'#6B4A3A'}},
      {id:'plaid',s:'autumn',name:'紅格紋裙',c:{'#F6E7D8':'#FFFFFF','#FFF9EF':'#FFFFFF','#6E7C9A':'#C0503A','#596A8A':'#8C3A2A','#816B60':'#3E3A39','#F1D2C0':'#3E3A39','#FFFFFF':'#3E3A39'}},
      {id:'leaf',s:'autumn',name:'楓葉圍巾',noHat:1,acc:{scarf:'#D9654F'},c:{'#F6E7D8':'#E9DCCB','#FFF9EF':'#FFFFFF','#6E7C9A':'#7A5A44','#596A8A':'#5A3E2B','#816B60':'#6B4A3A'}},
      {id:'coat',s:'winter',name:'冬天紅大衣',c:{'#F6E7D8':'#D9584E','#FFF9EF':'#FFFFFF','#6E7C9A':'#6B4A3A','#596A8A':'#5A3E2B','#F1D2C0':'#5A4A42','#FFFFFF':'#5A4A42','#816B60':'#6B4A3A','#3E3A39':'#F6F1E7'}},
      {id:'knit',s:'winter',name:'白色針織・毛帽',noHat:1,acc:{beanie:'#F2A0B5',scarf:'#F2A0B5'},c:{'#F6E7D8':'#F4F1EA','#FFF9EF':'#E9DCCB','#6E7C9A':'#8C9AB5','#596A8A':'#6E7C9A','#F1D2C0':'#6B6670','#FFFFFF':'#6B6670','#816B60':'#6B4A3A'}},
      {id:'xmas',s:'winter',name:'聖誕洋裝・耳罩',noHat:1,acc:{earmuffs:'#FFFFFF',scarf:'#2F5D3A'},c:{'#F6E7D8':'#C93B3B','#FFF9EF':'#FFFFFF','#6E7C9A':'#C93B3B','#596A8A':'#FFFFFF','#816B60':'#2A2423'}},
      {id:'black',s:'special',name:'黑色小洋裝',noHat:1,c:{'#F6E7D8':'#3A3638','#FFF9EF':'#3A3638','#6E7C9A':'#2E2A2C','#596A8A':'#232022','#816B60':'#2A2423'}},
      {id:'couple',s:'special',name:'粉紅情侶T',noHat:1,c:{'#F6E7D8':'#F2A0B5','#FFF9EF':'#FFFFFF','#6E7C9A':'#4F6A8F','#596A8A':'#3E5577','#816B60':'#FFFFFF'}}]};
  function dress(p,id){var L=OUTFIT[p.k]||[],O=L.filter(function(o){return o.id===id;})[0]||L[0];if(!O||p.outfit===O.id&&p.dressed)return;p.outfit=O.id;p.outfitO=O;p.dressed=true;
    p.parts.forEach(function(q){var c=O.c[q.orig];q.m.material=M(c||q.orig);});
    var A=O.acc||{};for(var k in p.acc){var ag=p.acc[k],col=A[k];ag.visible=!!col;if(col&&col!==1)ag.children.forEach(function(m){if(m.userData.main)m.material=M(col);});}}
  // 帽子：auto 照衣服（綾的漁夫帽、衣服的毛帽和棒球帽）；none 全部拿掉；其他只戴那一頂；peek＝選髮型的時候先拿下來看
  function applyHat(p){var O=p.outfitO||{},sel=p.hatSel||'auto',auto=sel==='auto'&&!p.peek,A=O.acc||{};
    p.parts.forEach(function(q){if(q.hat)q.m.visible=auto&&!O.noHat;});
    ['beanie','cap','snorkel'].forEach(function(k){if(p.acc[k])p.acc[k].visible=auto&&!!A[k];});
    for(var k in p.hats)p.hats[k].visible=!p.peek&&k===sel;
    if(p.actor)p.actor.style();}
  // 狀態欄：現在在做什麼（給 garden.html 翻成中文）、可以叫他去做什麼
  function personInfo(k){var p=people.filter(function(o){return o.k===k;})[0];if(!p)return null;
    var st=p.state,d='idle',x='';
    if(st==='ride'||st==='push'||st==='mount'||p.goBike)d='ride';
    else if(TREE_STATES[st]||p.toTree)d='treehouse';
    else if(st==='act'||p.goAct){d='act';x=(p.A||p.goAct).k;}
    else if(st==='pic'||p.goPic){d='pic';x=(p.goPic||{}).k||'';}
    else if(st==='tplay'||p.tp){d='tplay';x=(p.tp||{}).k||'';}
    else if(st==='water'||p.goWater)d='water';
    else if(p.land){d='land';x=landId(p.land)||'';}
    else if(p.hand)d='stroll';
    else if(st==='play'||p.with){d=p.with&&p.with.spr?'pet':'play';x=p.with?p.with.k:'';}
    else if(st==='walk')d='walk';
    else if(p.stay>0)d='stay';
    var acts=[],ph=phase,wt=wx.w==='rain'||wx.w==='snow';
    if(ph==='day'&&!wt)acts.push('slide','swing');if(ph==='day'&&wt)acts.push('cafe','swing');if(ph==='eve')acts.push('bench');if(ph==='night')acts.push('fire');
    if(ph!=='night'&&!wt&&ACTS.tswing)acts.push('tswing');
    return {k:k,d:d,x:x,acts:acts,outfit:p.outfit,trees:Object.keys(trees).some(function(id){return !!treeSpot(id);}),pets:pets.length,plants:plots.some(function(q){return q.on&&q.id;}),lands:openLands().length,ride:st==='ride'||st==='push'||st==='mount'||!!p.goBike};}
  // 停下手邊的事（樹屋上的會先下來；騎車的時候不行）
  function freeUp(p){
    if(p.state==='act'||p.goAct)endAct(p);strollEnd(p);
    if(p.state==='pic'||p.goPic){p.goPic=null;}
    p.tp=null;p.goWater=null;p.with=null;p.via=[];
    if(p.land)p.land=null;
    if(p.state==='sit'){p.timer=0;return false;}
    if(TREE_STATES[p.state]||p.toTree)return false;
    p.state='idle';p.timer=1;return true;}
  function personCmd(k,cmd){var p=people.filter(function(o){return o.k===k;})[0];if(!p)return 'none';
    if(p.state==='ride'||p.state==='push'||p.state==='mount'||p.goBike)return 'ride';
    var down=freeUp(p);if(!down&&cmd!=='stop')return 'tree';
    var o=partner(p);p.stay=0;
    if(cmd==='stop'){if(down){p.stay=12;p.timer=12;p.face=Math.atan2(cam.position.x-p.g.position.x,cam.position.z-p.g.position.z);p.waveT=1.2;}return down?'ok':'tree';}
    if(cmd==='walk'){var okT=false;for(var n=0;n<10&&!okT;n++){p.ta=p.ang+(Math.random()-.5)*2.4;p.tr=RING[0]+Math.random()*(RING[1]-RING[0]);okT=!blocked(Math.cos(p.ta)*p.tr,Math.sin(p.ta)*p.tr)&&pathOk(p.ang,p.r,p.ta,p.tr);}if(!okT)return 'fail';p.state='walk';return 'ok';}
    if(cmd==='treehouse'){var fi=treeHome?treeHome.occ.indexOf(null):-1;if(fi<0)return 'fail';goTree(p,fi);return 'ok';}
    if(cmd.indexOf('act:')===0){var ak=cmd.slice(4);if(!ACTS[ak])return 'fail';if(ak==='slide'){if(ACTS.slide.occ)return 'busy';goAct(p,'slide',0,2);return 'ok';}
      if(ak==='tswing'){var TS=ACTS.tswing;var ti=!TS.occ[0]?0:!TS.occ[1]?1:-1;if(ti<0)return 'busy';goAct(p,'tswing',ti);return 'ok';}
      var si=seatFor(p,ak);if(si<0)return 'busy';goAct(p,ak,si);return 'ok';}
    if(cmd==='treeSit'){if(goTreeSit(p))return 'ok';var ids=Object.keys(trees).filter(function(id){return treeSpot(id);});for(var t=0;t<ids.length;t++){if(goPic(p,treeSpot(ids[Math.floor(Math.random()*ids.length)])))return 'ok';}return 'fail';}
    if(cmd==='treePlay'){if(goTreePlay(p))return 'ok';var ids2=Object.keys(trees).filter(function(id){return isTreeSp(trees[id].sp);});for(var t2=0;t2<6&&ids2.length;t2++)if(goTreePlay(p,ids2[Math.floor(Math.random()*ids2.length)]))return 'ok';return 'fail';}
    if(cmd==='pet'){var mp=pets.filter(function(a){return !a.inPG&&!a.pAct&&!a.goPAct;});if(!mp.length)return 'fail';var pt=mp.slice().sort(function(a,b){return Math.abs(angDiff(a.ang,p.ang))-Math.abs(angDiff(b.ang,p.ang));})[0];p.with=pt;pt.wait=Math.max(pt.wait,8);p.state='walk';return 'ok';}
    if(cmd==='stroll'){if(!o||o.state==='ride'||o.goBike)return 'busy';if(!freeUp(o))return 'busy';o.stay=0;return strollStart(p,o)?'ok':'fail';}
    if(cmd==='water'){var ps=plots.filter(function(q){return q.on&&q.id;});if(!ps.length)return 'fail';ps.sort(function(a,b){return (b.thirsty?1:0)-(a.thirsty?1:0)||Math.random()-.5;});for(var w=0;w<ps.length;w++)if(goWater(p,ps[w],1))return 'ok';return 'fail';}
    if(cmd==='land'){var ls=openLands();if(!ls.length)return 'fail';goLand(p,ls[Math.floor(Math.random()*ls.length)]);return 'ok';}
    return 'fail';}
  function addPeople(){
    var SK='#F6D8C4';
    // 先畫輕量版，模型載入後沿用同一組動作、換裝、配件及點擊範圍。
    people.push(human({k:'syue',name:'學',bg:'#EEF6E8',ang:.3,skin:SK,top:'#4A5F86',legs:'#7C7F86',shoe:'#584B43',cuff:'#DFE5E7',brow:'#2E2A2A',hair:HAIRS.syue.default}));
    // 綾：咖啡色及肩髮（瀏海、兩側、後面捲捲的髮尾）、黑色漁夫帽（帽帶、小花）、米白上衣、灰藍裙子、白襪
    people.push(human({k:'ling',name:'綾',bg:'#FDEEEA',ang:.75,skin:SK,top:'#F6E7D8',legs:'#F1D2C0',shin:'#F1D2C0',socks:'#FFFFFF',shoe:'#816B60',skirt:'#6E7C9A',cuff:'#FFF9EF',brow:'#6B4A3A',hair:HAIRS.ling.default,hat:function(h){
      h.add(mesh(cyl(.25,.3,.16,16),'#3E3A39',0,.24,-.01));h.add(mesh(cyl(.38,.38,.035,28),'#3E3A39',0,.16,0));h.add(mesh(cyl(.255,.255,.035,22),'#B98D76',0,.195,-.01));
      for(var pf=0;pf<5;pf++){var a=pf*1.2566;h.add(mesh(ball(.024,1),'#F8C8D4',.24+Math.cos(a)*.03,.215+Math.sin(a)*.03,.07));}h.add(mesh(ball(.018,1),'#F6D27A',.24,.215,.08));}}));
  }
  function pos(o){return {x:Math.cos(o.ang)*o.r,z:Math.sin(o.ang)*o.r};}
  var _v=null;
  // 樹屋：爬上去 → 走到長椅 → 坐著（兩個人都在就一起坐、靠在一起冒愛心）→ 走回梯子 → 爬下來
  var TREE_STATES={climb:1,toSeat:1,sit:1,fromSeat:1,descend:1};
  function goTree(p,i){if(p.goAct||p.A)endAct(p);treeHome.occ[i]=p;p.seat=i;p.with=null;p.toTree=true;p.via=[];p.goPic=null;var e=treeHome.entry;p.ta=Math.atan2(e.z,e.x);p.tr=Math.hypot(e.x,e.z);p.state='walk';}
  function movePeople(dt){
    if(!_v)_v=new T.Vector3();
    var both=people.length===2&&people.every(function(o){return o.state==='sit';});
    people.forEach(function(p){
      var q=pos(p),st;
      if(p.tp&&p.state!=='tplay'&&p.state!=='walk')p.tp=null;
      if(p.stay>0)p.stay-=dt;
      if(p.state==='idle'){p.timer-=dt;if(p.timer<=0)choose(p);}
      else if(p.state==='walk'){
        if(p.hand&&!p.lead){var hl0=p.hand;if(hl0.state!=='walk'||hl0.hand!==p){strollEnd(p);p.state='idle';p.timer=1;}else{var sd=sideOf(hl0);p.ta=Math.atan2(sd.z,sd.x);p.tr=Math.hypot(sd.x,sd.z);p.via=[];}}
        if(p.with){var w=p.with;var wa=w.ang!=null?w.ang:0,side=angDiff(p.ang,wa)>0?1:-1;p.ta=wa+side*(.85/Math.max(1,w.r));p.tr=w.r+(w.spr?.05:0);}
        needVia(p);
        var lg=legTarget(p),da=angDiff(lg.a,p.ang),dr=lg.r-p.r,step=(p.goBike?1.4:p.toTree||p.goAct||p.goWater?1:p.hand&&!p.lead?1.05:p.hand?.6:.75)*dt,dist=Math.hypot(da*p.r,dr);
        if(dist<.08&&p.via&&p.via.length)p.via.shift();
        else if(dist<.08&&p.hand&&!p.lead){p.face=p.hand.face;}
        else if(dist<.08&&p.goBike){p.state='mount';p.face=p.goBike.park.face;}
        else if(dist<.08){if(p.hand&&p.lead){var o9=p.hand;strollEnd(p);hearts((pos(p).x+pos(o9).x)/2,1.7,(pos(p).z+pos(o9).z)/2,3);if(o9){o9.state='idle';o9.timer=2;o9.face=p.face;}p.state='idle';p.timer=2;}else if(p.goWater){p.state='water';p.timer=2.6;var gw=p.goWater,q2=pos(p);p.face=Math.atan2(gw.x-q2.x,gw.z-q2.z);}else if(p.toTree){p.toTree=false;p.state='climb';p.t=0;}else if(p.goAct)startAct(p);else if(p.goPic){p.state='pic';p.picT=14+Math.random()*6;var po=partner(p);if(po&&po.state==='pic'){var tt=Math.max(p.picT,po.picT);p.picT=po.picT=tt;}var ts=p.goPic.tid&&trees[p.goPic.tid];if(ts&&Math.random()<.6)tpSay(p,treeLines(ts.sp,'sit'));}else if(p.tp){p.state='tplay';p.tp.t=0;p.tp.on=1;p.face=p.tp.f;}else if(p.with)play(p);else{p.state='idle';p.timer=1.5+Math.random()*3;}}
        else{var k=Math.min(1,step/dist);p.ang+=da*k;p.r+=dr*k;p.walkT+=dt;var nq=pos(p);p.face=Math.atan2(nq.x-q.x,nq.z-q.z);}
      }else if(p.state==='water'){p.timer-=dt;if(p.timer<=0){var pq2=partner(p);if(pq2&&pq2.state==='water'&&p.k==='syue')hearts((pos(p).x+pos(pq2).x)/2,1.6,(pos(p).z+pos(pq2).z)/2,3);p.state='idle';p.timer=1+Math.random();p.goWater=null;}
      }else if(p.state==='act'){actStep(p,dt);
      }else if(p.state==='tplay'){tpStep(p,dt);
      }else if(p.state==='pic'){p.picT-=dt;var pp2=partner(p);if(pp2&&pp2.state==='pic'&&pp2.goPic&&p.goPic&&pp2.goPic.pid===p.goPic.pid&&p.k==='syue'){p.hT=(p.hT||0)-dt;if(p.hT<=0){p.hT=3.6;hearts((p.g.position.x+pp2.g.position.x)/2,1.2,(p.g.position.z+pp2.g.position.z)/2,3);}}if(p.picT<=0){p.state='idle';p.timer=1+Math.random();p.goPic=null;}
      }else if(TREE_STATES[p.state]){
        var D=p.state==='climb'||p.state==='descend'?2.8:1.1;p.t=Math.min(1,p.t+dt/D);if(p.state!=='sit')p.walkT+=dt;
        if(p.state==='sit'){p.timer-=dt;if(both&&p.k==='syue'){p.hT=(p.hT||0)-dt;if(p.hT<=0){p.hT=3.2;var s0=treeHome.seats[0],s1=treeHome.seats[1];hearts((s0.x+s1.x)/2,s0.y+1.7,(s0.z+s1.z)/2,3);}}if(p.timer<=0){p.state='fromSeat';p.t=0;}}
        else if(p.t>=1){
          if(p.state==='climb'){p.state='toSeat';p.t=0;}
          else if(p.state==='toSeat'){p.state='sit';var o2=people.filter(function(o){return o!==p;})[0];p.timer=8+Math.random()*6;if(o2&&o2.state==='sit'){var tt=Math.max(p.timer,o2.timer,10+Math.random()*5);p.timer=o2.timer=tt;}}
          else if(p.state==='fromSeat'){p.state='descend';p.t=0;}
          else{var e=treeHome.entry;p.state='idle';p.timer=1.5;p.ang=Math.atan2(e.z,e.x);p.r=Math.hypot(e.x,e.z);treeHome.occ[p.seat]=null;p.seat=-1;}
        }
      }else if(p.state==='play'){
        p.timer-=dt;var o=p.with;if(o){var op=o.spr?{x:o.x,z:o.z}:pos(o);p.face=Math.atan2(op.x-q.x,op.z-q.z);}
        if(p.act>0&&p.timer<p.act){p.act=0;hearts(q.x,1.5,q.z,2);if(o&&o.spr)o.hop=.5;}
        if(p.timer<=0){p.state='idle';p.timer=1+Math.random()*2;p.with=null;}
      }
      // 動作：走路擺手擺腳、爬梯子、坐著、摸寵物蹲下、揮手
      st=p.state;var climbing=st==='climb'||st==='descend',onDeck=st==='toSeat'||st==='fromSeat',sit=st==='sit',walking=st==='walk'||climbing||onDeck,sw=walking?Math.sin(p.walkT*9)*(p.actor ? .32 : .6):0,pl=st==='play',pet=pl&&p.with&&p.with.spr;
      if(p.waveT>0)p.waveT-=dt;
      p.legs[0].rotation.x=sit?-1.38:climbing?Math.sin(p.walkT*6)*.5-.3:sw;p.legs[1].rotation.x=sit?-1.38:climbing?-Math.sin(p.walkT*6)*.5-.3:-sw;
      p.arms[0].rotation.x=climbing?-2.4+Math.sin(p.walkT*6)*.35:sit?-.35:-sw*.8;
      p.arms[1].rotation.x=pl||p.waveT>0?-2.4+Math.sin(now*10)*.35:climbing?-2.4-Math.sin(p.walkT*6)*.35:sit?-.35:sw*.8;
      p.b.position.y=walking&&!climbing?Math.abs(Math.sin(p.walkT*9))*(p.actor ? .01 : .05):sit?-.23:pet?-.12:0;
      p.b.rotation.x=pet?.28:0;
      // 呼吸、眨眼、東張西望；兩個人一起坐的時候頭靠向對方
      p.b.scale.y=(p.actor?1:1.23)*(1+Math.sin(now*2.2+p.ph)*.012);
      p.blink-=dt;var bl=p.blink<0&&p.blink>-.13;p.eyes.forEach(function(e){e.scale.y=(bl?.12:1)*p.eyeS;e.scale.x=p.eyeS;});
      p.exprT-=dt;if(p.exprT<=0){p.exprT=.4;setExpr(p,p.exprSel==='auto'?autoExpr(p):p.exprSel);}if(p.blink<=-.13)p.blink=2.5+Math.random()*3;
      p.hd.rotation.y=st==='idle'?Math.sin(now*.7+p.ph)*.35:0;p.hd.rotation.x=0;
      p.hd.rotation.z=sit&&both?(p.seat===0?-.2:.2):0;
      if(st==='pic'&&p.goPic){var gp=p.goPic;p.legs[0].rotation.x=p.legs[1].rotation.x=-1.38;p.arms[0].rotation.x=-.35;p.arms[1].rotation.x=-.35;p.b.position.y=-.23;var sy=gp.y==null?-.27:gp.y,sx=0;if(gp.k==='hammock'){var sa=Math.sin(now*1.2)*.12;sy+=-.0;sx=Math.sin(sa)*.6;}else if(gp.k==='swingchair'){var sa2=Math.sin(now*1.2)*.12;sx=-Math.sin(sa2)*1.2;sy+=1.2*(1-Math.cos(sa2));}p.g.position.set(gp.x+Math.sin(gp.face)*sx,sy,gp.z+Math.cos(gp.face)*sx);p.face=gp.face;if(hol&&hol.k==='moon')p.arms[1].rotation.x=-.35-Math.pow(Math.max(0,Math.sin(now*1.1+p.ph)),6)*1.5;var pq=partner(p);p.hd.rotation.z=pq&&pq.state==='pic'&&pq.goPic&&pq.goPic.pid===gp.pid?(gp.i===0?-.18:.18):0;
        // 坐在樹下：靠著樹幹、抬頭看，偶爾伸手接花瓣
        if(gp.k==='tree'){p.b.rotation.x=-.105;p.hd.rotation.z*=.6;p.hd.rotation.x=-.22+Math.sin(now*.5+p.ph)*.08;p.arms[1].rotation.x=-.35-Math.pow(Math.max(0,Math.sin(now*.8+p.ph*2)),10)*2.1;}}
      else if(st==='act'&&p.A)actPose(p);
      else if(st==='ride')ridePose(p);
      else if(st==='push')pushPose(p);
      else if(climbing){var u=st==='climb'?p.t:1-p.t;_v.lerpVectors(treeHome.entry,treeHome.top,u);p.g.position.copy(_v);p.face=TH_ROT-Math.PI/2;}
      else if(onDeck){var u2=st==='toSeat'?p.t:1-p.t,sp=treeHome.seats[p.seat];_v.lerpVectors(treeHome.top,sp,u2);var dx=sp.x-treeHome.top.x,dz=sp.z-treeHome.top.z;p.face=st==='toSeat'?Math.atan2(dx,dz):Math.atan2(-dx,-dz);p.g.position.copy(_v);}
      else if(sit){p.g.position.copy(treeHome.seats[p.seat]);p.face=TH_ROT;}
      else{q=pos(p);var dk=Math.exp(-dt*5);p.ox=(p.ox||0)*dk;p.oz=(p.oz||0)*dk;p.g.position.set(q.x+p.ox,bridgeY(q.x,q.z),q.z+p.oz);}
      // 樹下坐姿的原點在地面下，將腳邊的影子移回草地並延伸到鞋底。
      var underTree=st==='pic'&&p.goPic&&p.goPic.k==='tree';
      p.sh.visible=underTree||!(climbing||onDeck||sit||st==='act'||st==='pic');
      p.sh.position.set(0,underTree ? .02-p.g.position.y : .02,underTree ? .26 : 0);
      p.sh.scale.y=underTree?1.68:1;
      var hand=p.hand&&st==='walk'&&p.hand.state==='walk',share=hand&&wx.w==='rain';
      if(st!=='ride')p.b.rotation.z=0;
      var uv=wx.w==='rain'&&!(climbing||onDeck||sit||st==='act'||st==='pic'||st==='ride')&&!(share&&!p.lead);p.umb.visible=uv;p.umb.scale.setScalar(share?1.45:1);p.umb.position.x=share?.12:0;p.tag.position.y=share?2.85:uv?2.2:1.94;if(uv&&!pl)p.arms[1].rotation.x=-1.05;
      var spread=p.actor ? .032 : .12;p.arms[0].rotation.z=-spread;p.arms[1].rotation.z=spread;
      if(hand){if(p.lead){if(!share){p.arms[1].rotation.x=-.25;p.arms[1].rotation.z=p.actor ? .34 : .6;}}else{p.arms[0].rotation.x=share?-2.1:-.25;p.arms[0].rotation.z=share ? .5 : p.actor ? -.34 : -.6;}}
      p.can.visible=st==='water';if(st==='water'){var tip=Math.sin(now*3)*.15;p.arms[1].rotation.x=-1.25+tip;p.b.rotation.x=.08;}
      if(st==='tplay'&&p.tp)tpPose(p);
      if(p.actor)p.actor.pose();
      if(p.can.visible&&Math.random()<dt*6){
        var cq=p.can.localToWorld(new T.Vector3(0,.075,.215));
        burst(cq.x,cq.y,cq.z,1,'#A8D3E6');
      }
      var cur=p.g.rotation.y,df=angDiff(p.face,cur);p.g.rotation.y=st==='ride'||st==='push'?p.face:cur+df*Math.min(1,dt*8);
    });
  }
  /* ── 裝飾品：每一種一個小模型（不動的零件合起來）；信箱的小旗子、風車的葉片會動 ── */
  var decors={},DECOR_R={mailbox:.45,lantern:.4,arch:.95,windmill:.6,scarecrow:.5,birdhouse:.45,picnic:1.05,fence:.55,flowerbed:.6,bench:.65,path:.45,fountain:.8,hammock:.95,bell:.5,well:.6,pot:.35,mushroom:.4,sign:.65,cart:.6,balloons:.4,pumpkin:.45,lights:1.0,chime:.45,telescope:.5,hotair:.75,snowman:.5,swingchair:.95,pond:.95,beehive:.45,tent:.85,doghouse:.55,birdbath:.45,stonelantern:.4,sundial:.5,picnictable:.95,piano:.6,photoframe:.6,skylantern:.4,rainbow:1.15,isl_umbrella:.92,isl_bottle:.45,isl_chime:.48,isl_lighthouse:.58},lampMat=null,glows=[],mailUp=false,picnics=[];
  // 晚上會亮的材質：白天是 day 的顏色，傍晚亮一半，晚上變成 nite 的顏色
  function glowMat(day,nite){var m=new T.MeshBasicMaterial({color:day});m.userData={d:new T.Color(day),n:new T.Color(nite)};glows.push(m);return m;}
  function decorModel(k){
    var g=new T.Group(),parts={},EM=envMats(),dHalos=[];
    function box(w,h,d,c,x,y,z){var m=mesh(new T.BoxGeometry(w,h,d),c,x,y,z);g.add(m);return m;}
    function dHalo(par,x,y,z,s0,col){var sp=makeHalo(s0,col||'#FFE49E');sp.position.set(x,y,z);par.add(sp);dHalos.push(sp);return sp;}
    function flMini(par,x,y,z,col,sc,yaw){
      var f=mesh(blossom5G(),col,x,y,z);f.scale.setScalar(sc||.55);f.rotation.y=yaw||0;par.add(f);
      par.add(mesh(ball(.018*(sc||.55)/.55,0),'#FFE07A',x,y+.012,z));
    }
    if(k==='mailbox'){
      // 歐風手繪木柱＋石底座＋紅漆圓拱信箱＋黃銅邊飾＋小花叢＋會舉起的小旗子
      g.add(mesh(cyl(.11,.14,.14,8),EM.stone,0,.07,0));
      g.add(mesh(cyl(.052,.062,1.02,8),EM.woodDark,0,.56,0));
      var br=mesh(new T.BoxGeometry(.055,.26,.055),EM.woodDark,0,.92,.1);br.rotation.x=-.62;g.add(br);
      box(.44,.045,.58,EM.woodMid,0,.97,0);
      box(.42,.28,.56,'#DF6456',0,1.13,0);
      var top=mesh(new T.CylinderGeometry(.21,.21,.56,16,1,false,0,Math.PI),'#DF6456',0,1.27,0);top.rotation.x=Math.PI/2;top.rotation.z=Math.PI/2;g.add(top);
      var trim=mesh(new T.TorusGeometry(.215,.014,6,16,Math.PI),EM.brass,0,1.27,.278);g.add(trim);
      box(.44,.024,.024,EM.brass,0,1.0,.282);
      var dr=mesh(cyl(.135,.135,.024,14),'#FAF0DC',0,1.16,.285);dr.rotation.x=Math.PI/2;g.add(dr);
      g.add(mesh(ball(.036,1),EM.brass,0,1.18,.31));
      var hsM=new T.Mesh(new T.ExtrudeGeometry(heartShape(.055),{depth:.016,bevelEnabled:false}),M('#F2A497'));hsM.position.set(0,1.15,.295);g.add(hsM);
      // 柱腳小草叢與五瓣花
      var mbLf=mesh(bgCrownGeo(),EM.thLeaf2,.13,.08,.12);mbLf.scale.set(.12,.09,.12);g.add(mbLf);
      flMini(g,.15,.15,.15,'#F8C8D4',.46,.4);flMini(g,-.13,.13,.12,'#F6D27A',.42,1.6);
      var fl=new T.Group();fl.position.set(.23,1.12,-.12);fl.add(mesh(cyl(.013,.013,.38,6),EM.iron,0,.19,0));fl.add(mesh(new T.BoxGeometry(.032,.12,.17),EM.brass,0,.32,.08));fl.userData.dyn=true;g.add(fl);parts.flag=fl;
    }else if(k==='lantern'){
      // 歐風雕花鍛鐵路燈：多層鑄鐵底座＋捲草支架＋六角玻璃燈籠＋黃銅頂飾＋夜間柔光暈
      if(!lampMat)lampMat=new T.MeshBasicMaterial({color:'#EDE3C8'});
      g.add(mesh(cyl(.16,.21,.12,8),EM.iron,0,.06,0));
      g.add(mesh(cyl(.1,.15,.16,8),EM.iron,0,.19,0));
      g.add(mesh(cyl(.036,.05,1.38,8),EM.iron,0,.92,0));
      g.add(mesh(cyl(.075,.065,.04,8),EM.brass,0,1.46,0));
      g.add(mesh(cyl(.11,.06,.07,6),EM.iron,0,1.56,0));
      var bl=new T.Mesh(cyl(.125,.095,.24,6),lampMat);bl.position.set(0,1.72,0);g.add(bl);
      for(var lc=0;lc<6;lc++){var la=lc/6*6.283;var rib=mesh(cyl(.009,.009,.26,4),EM.iron,Math.cos(la)*.118,1.72,Math.sin(la)*.118);rib.rotation.z=-Math.cos(la)*.12;rib.rotation.x=Math.sin(la)*.12;g.add(rib);}
      g.add(mesh(cone(.21,.16,6),EM.iron,0,1.91,0));
      g.add(mesh(ball(.038,1),EM.brass,0,2.01,0));
      dHalo(g,0,1.74,0,1.5,'#FFE294');
    }else if(k==='arch'){
      // 手繪木作花架拱門＋格柵側柱＋多層水彩花葉＋立體五瓣玫瑰花＋柔和串燈
      [-.8,.8].forEach(function(x){
        g.add(mesh(cyl(.055,.068,1.34,8),EM.woodDark,x,.67,0));
        g.add(mesh(cyl(.09,.1,.1,8),EM.stone,x,.05,0));
        for(var sl=0;sl<3;sl++)box(.03,.04,.24,EM.woodMid,x,.35+sl*.35,0);
        [-.11,.11].forEach(function(z){g.add(mesh(cyl(.022,.024,1.28,6),EM.woodMid,x,.65,z));});
      });
      var ar=mesh(new T.TorusGeometry(.8,.058,8,22,Math.PI),EM.woodDark,0,1.32,0);g.add(ar);
      var ar2=mesh(new T.TorusGeometry(.72,.026,6,20,Math.PI),EM.woodMid,0,1.32,0);g.add(ar2);
      var bGlowA=glowMat('#FAF0DC','#FFD978');
      for(var i=0;i<15;i++){
        var a=i/14*Math.PI,lx=Math.cos(a)*.8,ly=1.32+Math.sin(a)*.8;
        var lfA=mesh(bgCrownGeo(),i%2?EM.thLeaf2:EM.thLeaf3,lx,ly,(i%3-1)*.06);lfA.scale.set(.14,.11,.13);g.add(lfA);
        if(i%2===0){
          var fcA=['#F8C8D4','#FFFFFF','#F2A497','#F6D27A'][(i/2)%4];
          flMini(g,lx+Math.cos(a)*.06,ly+Math.sin(a)*.06,.12,fcA,.68,a);
          flMini(g,lx-Math.cos(a)*.04,ly+Math.sin(a)*.04,-.11,fcA,.56,-a);
        }
        if(i%3===1){
          var fbA=new T.Mesh(ball(.024,1),bGlowA);fbA.position.set(Math.cos(a)*.7,1.32+Math.sin(a)*.7,0);g.add(fbA);
          dHalo(g,Math.cos(a)*.7,1.32+Math.sin(a)*.7,0,.48,'#FFE4A0');
        }
      }
      [-.8,.8].forEach(function(x,si){
        for(var j=0;j<4;j++){
          var lfS=mesh(bgCrownGeo(),j%2?EM.thLeaf2:EM.thLeaf1,x+(j%2?.07:-.07),.26+j*.28,.08);lfS.scale.set(.12,.09,.11);g.add(lfS);
          if(j%2)flMini(g,x+(si?.08:-.08),.32+j*.28,.14,j===1?'#F8C8D4':'#F2A497',.58,j);
        }
      });
    }else if(k==='windmill'){
      // 迷你荷蘭童話風車：手繪石磚基座＋奶油抹灰塔身＋紅瓦尖帽＋暖光小窗＋木格四葉片
      g.add(mesh(cyl(.38,.44,.3,8),EM.stone,0,.15,0));
      g.add(mesh(cyl(.22,.37,.88,8),EM.plaster,0,.72,0));
      box(.18,.28,.05,EM.woodDark,0,.19,.37);
      var wmW=new T.Mesh(new T.BoxGeometry(.14,.16,.04),glowMat('#A2C8D8','#FFD87A'));wmW.position.set(0,.66,.29);g.add(wmW);
      box(.17,.19,.03,EM.woodMid,0,.66,.275);
      dHalo(g,0,.66,.35,.65,'#FFE092');
      g.add(mesh(cone(.28,.3,8),EM.shingle,0,1.28,0));
      g.add(mesh(ball(.04,1),EM.brass,0,1.45,0));
      var bl2=new T.Group();bl2.position.set(0,1.04,.27);
      for(var b=0;b<4;b++){
        var bd=new T.Group();bd.rotation.z=b*Math.PI/2+.25;
        bd.add(mesh(new T.BoxGeometry(.045,.66,.024),EM.woodDark,0,.35,0));
        bd.add(mesh(new T.BoxGeometry(.15,.42,.015),'#FAF3E2',.075,.44,.012));
        for(var wr=0;wr<3;wr++)bd.add(mesh(new T.BoxGeometry(.16,.016,.02),EM.woodMid,.075,.3+wr*.13,.015));
        bl2.add(bd);
      }
      bl2.add(mesh(ball(.055,1),EM.brass,0,0,.024));bl2.userData.dyn=true;g.add(bl2);parts.blades=bl2;
    }else if(k==='scarecrow'){
      // 手繪繪本稻草人：木十字架＋丹寧補丁吊帶褲＋袖口稻草束＋微笑麻布頭＋編織草帽＋紅帽帶
      g.add(mesh(cyl(.038,.045,1.52,7),EM.woodDark,0,.76,0));
      var cb=mesh(cyl(.032,.032,1.08,7),EM.woodDark,0,1.12,0);cb.rotation.z=Math.PI/2;g.add(cb);
      box(.42,.48,.24,'#6E98BF',0,.98,0);
      box(.44,.07,.25,'#E2675A',0,.77,0);
      box(.13,.13,.025,'#F2A497',.1,.92,.13);box(.11,.1,.025,'#F6D27A',-.1,.86,.13);
      [-.09,.09].forEach(function(bx){g.add(mesh(ball(.022,1),EM.brass,bx,1.1,.13));});
      [-.36,.36].forEach(function(x){
        var sl=mesh(cyl(.072,.085,.32,8),'#6E98BF',x,1.12,0);sl.rotation.z=Math.PI/2;g.add(sl);
        for(var st0=0;st0<3;st0++){var stw=mesh(cone(.026,.14,5),'#E6C174',x*1.46,1.12+(st0-1)*.032,(st0-1)*.02);stw.rotation.z=x>0?-Math.PI/2+(st0-1)*.25:Math.PI/2-(st0-1)*.25;g.add(stw);}
      });
      g.add(mesh(ball(.175,2),'#F4E2BE',0,1.42,0));
      [-.06,.06].forEach(function(x){g.add(mesh(ball(.022,1),'#3E3A39',x,1.45,.155));g.add(mesh(ball(.032,1),'#F2A497',x*1.55,1.4,.13));});
      var sm=mesh(new T.TorusGeometry(.042,.011,5,10,Math.PI),'#8B4F47',0,1.38,.162);sm.rotation.z=Math.PI;g.add(sm);
      g.add(mesh(cyl(.34,.32,.032,16),EM.wicker,0,1.55,0));
      g.add(mesh(cone(.17,.24,14),EM.wicker,0,1.68,0));
      g.add(mesh(cyl(.176,.176,.048,14),'#DF5E50',0,1.59,0));
      flMini(g,.16,1.6,.12,'#F6D27A',.48,.4);
    }else if(k==='birdhouse'){
      // 手繪雪松木柱＋奶油黃小木屋鳥舍＋紅瓦人字屋頂＋銅圈洞口＋小窗花台
      g.add(mesh(cyl(.09,.12,.1,8),EM.stone,0,.05,0));
      g.add(mesh(cyl(.042,.052,1.2,8),EM.woodDark,0,.62,0));
      box(.42,.04,.4,EM.woodMid,0,1.2,0);
      box(.34,.34,.34,'#F7DC88',0,1.39,0);
      var rfB=mesh(gableGeo(.48,.24,.46),EM.shingle,0,1.55,0);g.add(rfB);
      var hole=mesh(cyl(.062,.062,.024,12),'#4A3528',0,1.42,.17);hole.rotation.x=Math.PI/2;g.add(hole);
      var rimB=mesh(new T.TorusGeometry(.066,.014,6,14),EM.brass,0,1.42,.175);g.add(rimB);
      var perch=mesh(cyl(.014,.014,.14,6),EM.woodDark,0,1.31,.22);perch.rotation.x=Math.PI/2;g.add(perch);
      box(.18,.045,.06,EM.woodMid,0,1.24,.19);
      flMini(g,-.05,1.28,.21,'#F8C8D4',.36,.2);flMini(g,.05,1.28,.21,'#FFFFFF',.34,1.2);
    }else if(k==='fence'){
      // 手繪木紋斜頂圍籬柱＋雙層橫木板＋柱腳小花葉
      [-.65,0,.65].forEach(function(x,fi){
        box(.088,.62,.088,EM.woodMid,x,.31,0);
        var cp=mesh(cone(.075,.11,4),EM.woodDark,x,.67,0);cp.rotation.y=Math.PI/4;g.add(cp);
        if(fi!==1){var blF=mesh(bgCrownGeo(),EM.thLeaf2,x,.08,.09);blF.scale.set(.11,.08,.1);g.add(blF);flMini(g,x+(fi?.05:-.05),.14,.13,fi?'#F6D27A':'#F8C8D4',.44,fi);}
      });
      box(1.46,.075,.052,EM.woodLight,0,.46,.024);box(1.46,.075,.052,EM.woodLight,0,.22,.024);
    }else if(k==='flowerbed'){
      // 手繪倒角雪松木框花壇＋鬆軟花圃土＋立體五瓣花叢與弧形葉片
      box(1.16,.16,.07,EM.woodMid,0,.08,.38);box(1.16,.16,.07,EM.woodMid,0,.08,-.38);
      box(.07,.16,.82,EM.woodMid,.55,.08,0);box(.07,.16,.82,EM.woodMid,-.55,.08,0);
      [[-.55,.38],[.55,.38],[-.55,-.38],[.55,-.38]].forEach(function(c){box(.095,.2,.095,EM.woodDark,c[0],.1,c[1]);});
      box(1.04,.11,.7,EM.soil,0,.07,0);
      var fc=['#F2A497','#F6D27A','#B9A6DE','#F8C8D4','#FFFFFF','#E2675A','#A8C8F0'];
      for(var f=0;f<15;f++){
        var fx=-.42+(f%5)*.21+(f%2?.04:-.02),fz=-.24+Math.floor(f/5)*.24,h=.16+rnd(f+3)*.12;
        g.add(mesh(cyl(.011,.013,h,5),'#6FA660',fx,.11+h/2,fz));
        flMini(g,fx,.12+h,fz,fc[f%fc.length],.64,f*1.1);
        var lf=mesh(petalG('wide'),'#86BC75',fx+.03,.17,fz);lf.scale.set(.07,.09,.06);lf.rotation.set(.9,f*1.3,0);g.add(lf);
      }
    }else if(k==='bench'){
      // 歐風公園長椅：手繪木板條椅面與靠背＋典雅鍛鐵捲曲扶手與腳座（椅面高度維持 .42）
      for(var bs=0;bs<3;bs++){box(1.12,.042,.1,bs%2?EM.woodLight:EM.woodMid,0,.42,(bs-1)*.115);}
      for(var bb0=0;bb0<2;bb0++){box(1.12,.1,.04,bb0?EM.woodLight:EM.woodMid,0,.58+bb0*.13,-.16);}
      box(1.16,.048,.068,EM.woodDark,0,.78,-.16);
      [-.5,.5].forEach(function(x){
        box(.052,.42,.052,EM.iron,x,.21,.14);box(.052,.78,.052,EM.iron,x,.39,-.15);
        box(.048,.045,.34,EM.iron,x,.57,0);box(.04,.04,.32,EM.iron,x,.16,0);
        g.add(mesh(ball(.032,1),EM.brass,x,.59,.16));
      });
    }else if(k==='path'){
      // 手繪苔石踏腳石板＋石縫小草葉與迷你小花
      [[0,-.42,.25,.3],[.06,0,.22,1.1],[-.04,.42,.24,2.2]].forEach(function(q,qi){
        var st=mesh(cyl(q[2],q[2]*1.07,.058,9),EM.stone,q[0],.03,q[1]);st.rotation.y=q[3];st.scale.z=.82;g.add(st);
        var msP=mesh(bgCrownGeo(),EM.thLeaf1,q[0]+(qi%2?.18:-.18),.04,q[1]+.1);msP.scale.set(.08,.05,.08);g.add(msP);
      });
      flMini(g,.2,.06,-.2,'#FFFFFF',.38,.6);flMini(g,-.18,.06,.22,'#F6D27A',.36,1.8);
    }else if(k==='fountain'){
      // 歐風雕花石噴泉：雙層手繪石砌水池＋閃亮流動水紋＋黃銅噴嘴＋動態噴泉水花
      g.add(mesh(cyl(.74,.82,.32,20),EM.stone,0,.16,0));
      var fRim=mesh(new T.TorusGeometry(.74,.055,8,24),EM.stone,0,.32,0);fRim.rotation.x=Math.PI/2;g.add(fRim);
      g.add(mesh(cyl(.68,.68,.02,18),'#6B8C9C',0,.31,0));
      var wt=new T.Mesh(cyl(.67,.67,.02,18),waterMat);wt.position.y=.335;g.add(wt);
      g.add(mesh(cyl(.1,.15,.6,12),EM.stone,0,.6,0));
      g.add(mesh(cyl(.34,.18,.14,16),EM.stone,0,.92,0));
      var wt2=new T.Mesh(cyl(.28,.28,.02,14),waterMat);wt2.position.y=1.0;g.add(wt2);
      g.add(mesh(cyl(.04,.06,.14,8),EM.brass,0,1.06,0));
      g.add(mesh(ball(.045,1),EM.brass,0,1.14,0));
      var jet=new T.Group();jet.userData.dyn=true;
      for(var j=0;j<12;j++){var d=new T.Mesh(ball(.034,0),new T.MeshBasicMaterial({color:'#D4F2FF'}));d.userData.ph=j/12;jet.add(d);}
      g.add(jet);parts.jet=jet;
    }else if(k==='hammock'){
      // 手繪實木吊床架＋斜撐＋手織格紋帆布吊床＋蓬鬆奶油小抱枕（維持 SEAT 高度）
      [-.86,.86].forEach(function(x){
        g.add(mesh(cyl(.055,.068,1.22,8),EM.woodDark,x,.61,0));
        box(.34,.08,.11,EM.woodMid,x,1.19,0);
        g.add(mesh(ball(.045,1),EM.brass,x,1.25,0));
        var legH=mesh(cyl(.035,.04,.46,6),EM.woodDark,x*.86,.2,0);legH.rotation.z=x>0?.65:-.65;g.add(legH);
      });
      var sw=new T.Group();sw.position.y=1.0;sw.userData.dyn=true;
      var net=mesh(new T.CylinderGeometry(.32,.32,1.38,16,1,true,Math.PI,Math.PI),EM.ginghamSide,0,-.32,0);net.rotation.z=Math.PI/2;sw.add(net);
      [-.68,.68].forEach(function(x){var spB=mesh(cyl(.02,.02,.56,6),EM.woodMid,x,-.28,0);spB.rotation.x=Math.PI/2;sw.add(spB);});
      [-1,1].forEach(function(sd){[-.14,.14].forEach(function(z){var r1=mesh(cyl(.009,.009,.48,4),'#EFE2CC',sd*.76,-.1,z*.5);r1.rotation.z=sd*.78;sw.add(r1);});});
      var pil=mesh(ball(.12,2),'#FFF9EE',-.38,-.24,0);pil.scale.set(.9,.55,1.35);sw.add(pil);
      g.add(sw);parts.sway=sw;
    }else if(k==='bell'){
      // 幸福鐘樓：手繪石座木柱＋魚鱗紅瓦人字屋頂＋閃亮古銅大鐘＋紅愛心＋底座小花
      [-.46,.46].forEach(function(x){
        g.add(mesh(cyl(.09,.11,.12,8),EM.stone,x,.06,0));
        box(.095,1.52,.095,EM.woodDark,x,.8,0);
      });
      box(1.16,.11,.15,EM.woodMid,0,1.54,0);
      var rfBl=mesh(gableGeo(1.24,.36,.52),EM.shingle,0,1.58,0);g.add(rfBl);
      var bl=new T.Group();bl.position.y=1.48;bl.userData.dyn=true;
      bl.add(mesh(cyl(.014,.014,.14,5),EM.iron,0,-.07,0));
      bl.add(mesh(cone(.18,.28,16),EM.brass,0,-.23,0));
      bl.add(mesh(cyl(.2,.19,.048,16),EM.brass,0,-.36,0));
      bl.add(mesh(ball(.045,1),EM.woodDark,0,-.4,0));
      bl.add(mesh(cyl(.008,.008,.36,4),'#EFE2CC',0,-.58,0));
      g.add(bl);parts.bell=bl;
      var hb3=new T.Mesh(new T.ExtrudeGeometry(heartShape(.07),{depth:.025,bevelEnabled:false}),M('#F2A497'));hb3.position.set(0,1.49,.08);g.add(hb3);
      flMini(g,-.44,.15,.14,'#F8C8D4',.48,.3);flMini(g,.44,.15,.14,'#F6D27A',.46,1.4);
    }else if(k==='well'){
      // 童話許願古井：手繪石砌圓井＋波光水面＋木柱紅瓦人字棚＋木捲軸搖柄＋吊水桶＋金幣
      g.add(mesh(cyl(.46,.5,.52,16),EM.stone,0,.26,0));
      var wRim=mesh(new T.TorusGeometry(.46,.058,8,20),EM.stone,0,.52,0);wRim.rotation.x=Math.PI/2;g.add(wRim);
      g.add(mesh(cyl(.41,.41,.015,16),'#3E5C6B',0,.5,0));
      var wt3=new T.Mesh(cyl(.39,.39,.015,16),waterMat);wt3.position.y=.518;g.add(wt3);
      [-.44,.44].forEach(function(x){box(.078,1.02,.078,EM.woodDark,x,.92,0);});
      var rfW=mesh(gableGeo(1.16,.44,.92),EM.shingle,0,1.38,0);g.add(rfW);
      var ax=mesh(cyl(.035,.035,.94,8),EM.woodMid,0,1.16,0);ax.rotation.z=Math.PI/2;g.add(ax);
      box(.04,.16,.04,EM.iron,.52,1.1,0);box(.12,.035,.035,EM.woodLight,.56,1.04,0);
      g.add(mesh(cyl(.008,.008,.42,4),'#E6D6B8',.08,.95,0));
      g.add(mesh(cyl(.085,.07,.13,10),EM.woodMid,.08,.71,0));
      var bHoop=mesh(new T.TorusGeometry(.082,.009,5,12),EM.iron,.08,.75,0);bHoop.rotation.x=Math.PI/2;g.add(bHoop);
      for(var c2=0;c2<5;c2++)g.add(mesh(cyl(.026,.026,.008,8),EM.brass,(rnd(c2)-.5)*.38,.53,(rnd(c2+9)-.5)*.38));
    }else if(k==='picnic'){
      // 手織格紋野餐墊＋藤編雙蓋野餐籃＋粉嫩茶壺茶杯＋草莓點心盤（保持右下坐人空間）
      box(1.66,.022,1.26,'#FAF4E6',0,.011,0);
      box(1.56,.026,1.16,EM.gingham,0,.016,0);
      box(.38,.22,.28,EM.wicker,-.38,.13,-.3);
      box(.4,.045,.3,EM.woodMid,-.38,.25,-.3);
      box(.045,.045,.04,EM.brass,-.38,.22,-.15);
      var hd=mesh(new T.TorusGeometry(.14,.016,6,14,Math.PI),EM.woodDark,-.38,.26,-.3);g.add(hd);
      // 茶壺與點心盤（偏左側，不擋住坐下的學與綾）
      g.add(mesh(cyl(.15,.14,.02,14),'#FFFCF6',-.14,.038,.12));
      g.add(mesh(ball(.052,1),'#E25B4E',-.18,.078,.1));g.add(mesh(ball(.048,1),'#F6D27A',-.09,.075,.15));g.add(mesh(ball(.044,1),'#F8C8D4',-.14,.072,.05));
      g.add(mesh(ball(.078,2),'#FAF0DC',-.46,.095,.18));g.add(mesh(ball(.024,1),'#F2A497',-.46,.175,.18));
      g.add(mesh(cyl(.038,.032,.06,10),'#A8D3E6',-.32,.055,.3));g.add(mesh(cyl(.038,.032,.06,10),'#F8C8D4',-.52,.055,.34));
    }else if(k==='pot'){
      // 手繪斑點陶土花盆＋雙層盆沿＋底盤＋多層水彩花葉與立體五瓣花
      g.add(mesh(cyl(.19,.18,.032,12),EM.terracotta,0,.018,0));
      g.add(mesh(cyl(.22,.155,.32,14),EM.terracotta,0,.18,0));
      g.add(mesh(cyl(.245,.235,.068,14),EM.terracotta,0,.33,0));
      g.add(mesh(cyl(.2,.2,.025,12),EM.soil,0,.355,0));
      [[0,.52,0,.22],[.13,.48,.09,.15],[-.13,.47,-.07,.15],[0,.46,.13,.13]].forEach(function(q,qi){
        var fp=mesh(bgCrownGeo(),qi%2?EM.thLeaf2:EM.thLeaf3,q[0],q[1],q[2]);fp.scale.setScalar(q[3]);g.add(fp);
      });
      [[.11,.66,.13,'#F8C8D4'],[-.13,.61,.14,'#F6D27A'],[.02,.74,-.04,'#FFFFFF'],[.18,.56,-.06,'#F2A497'],[-.06,.68,-.12,'#B9A6DE']].forEach(function(q,qi){
        flMini(g,q[0],q[1],q[2],q[3],.62,qi*1.1);
      });
    }else if(k==='mushroom'){
      // 3 朵夢幻發光精靈蘑菇叢＋弧形紅傘＋發光菌褶與圓點＋苔草＋夜間暖光暈
      var uGlow=glowMat('#F6E7C8','#FFD873'),dGlow=glowMat('#FFFFFF','#FFF4C2');
      [[0,0,1],[.26,.12,.64],[-.22,.16,.52]].forEach(function(o,i){
        var sc=o[2];
        g.add(mesh(cyl(.065*sc,.1*sc,.38*sc,10),'#FAF0DC',o[0],.19*sc,o[1]));
        var cap=mesh(new T.SphereGeometry(.26*sc,14,10,0,Math.PI*2,0,Math.PI*.58),i===2?'#EE9E5A':'#DF5448',o[0],.34*sc,o[1]);cap.scale.set(1.08,.78,1.08);g.add(cap);
        var und=new T.Mesh(cyl(.23*sc,.23*sc,.022,14),uGlow);und.position.set(o[0],.35*sc,o[1]);g.add(und);
        for(var d=0;d<6;d++){var a=d*1.05+i,dot=new T.Mesh(ball(.04*sc,1),dGlow);dot.position.set(o[0]+Math.cos(a)*.17*sc,.46*sc,o[1]+Math.sin(a)*.17*sc);g.add(dot);}
      });
      var msM=mesh(bgCrownGeo(),EM.thLeaf1,-.1,.05,-.14);msM.scale.set(.14,.07,.14);g.add(msM);
      dHalo(g,.04,.44,.04,1.25,'#FFE08A');
    }else if(k==='sign'){
      // 兩人專屬紀念木牌：手繪木柱＋迷你紅瓦小帽＋溫潤木紋手寫字板＋腳邊五瓣花叢
      [-.46,.46].forEach(function(x){box(.078,.96,.078,EM.woodDark,x,.48,0);});
      box(1.16,.46,.078,EM.woodMid,0,.8,0);
      var capS=mesh(gableGeo(1.26,.22,.28),EM.shingle,0,1.03,0);g.add(capS);
      var cv=document.createElement('canvas');cv.width=256;cv.height=96;var cx=cv.getContext('2d');
      var grS=cx.createLinearGradient(0,0,0,96);grS.addColorStop(0,'#D9AD7E');grS.addColorStop(1,'#C49363');cx.fillStyle=grS;cx.fillRect(0,0,256,96);
      cx.strokeStyle='rgba(90,62,43,.45)';cx.lineWidth=4;rr(cx,6,6,244,84,10);cx.stroke();
      cx.font='bold 54px sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle='#5A3E2B';cx.fillText('學',58,50);cx.fillText('綾',198,50);
      cx.fillStyle='#E2675A';cx.beginPath();cx.moveTo(128,70);cx.bezierCurveTo(98,48,108,24,122,28);cx.bezierCurveTo(126,29,128,33,128,36);cx.bezierCurveTo(128,33,130,29,134,28);cx.bezierCurveTo(148,24,158,48,128,70);cx.fill();
      var tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;var pl=new T.Mesh(new T.PlaneGeometry(1.06,.4),new T.MeshBasicMaterial({map:tx}));pl.position.set(0,.8,.042);pl.userData.dyn=true;g.add(pl);var pb=pl.clone();pb.position.z=-.042;pb.rotation.y=Math.PI;pb.userData.dyn=true;g.add(pb);
      [[-.34,'#F8C8D4'],[.34,'#F6D27A'],[0,'#FFFFFF']].forEach(function(q,qi){
        var lfS2=mesh(bgCrownGeo(),EM.thLeaf2,q[0],.07,.12);lfS2.scale.set(.12,.08,.11);g.add(lfS2);
        flMini(g,q[0]+.02,.15,.16,q[1],.58,qi);
      });
    }else if(k==='cart'){
      // 復古花朵手推車：手繪木箱＋鍛鐵輻條輪＋滿載水彩花葉與立體五瓣花
      var tr=new T.Group();tr.position.set(0,.42,0);tr.rotation.x=-.12;
      tr.add(mesh(new T.BoxGeometry(.64,.06,.52),EM.woodDark,0,0,0));
      [[0,.12,.26,.64,.24,.05],[0,.12,-.26,.64,.24,.05],[.31,.12,0,.05,.24,.52],[-.31,.12,0,.05,.24,.52]].forEach(function(q){tr.add(mesh(new T.BoxGeometry(q[3],q[4],q[5]),EM.woodMid,q[0],q[1],q[2]));});
      tr.add(mesh(new T.BoxGeometry(.58,.1,.46),EM.soil,0,.1,0));
      for(var f2=0;f2<9;f2++){
        var fx2=-.2+(f2%3)*.2,fz2=-.15+Math.floor(f2/3)*.15;
        var lc2=mesh(bgCrownGeo(),f2%2?EM.thLeaf2:EM.thLeaf3,fx2,.22,fz2);lc2.scale.set(.11,.08,.11);tr.add(lc2);
        flMini(tr,fx2+.02,.3,fz2+.02,['#F2A497','#F6D27A','#B9A6DE','#F8C8D4','#FFFFFF'][f2%5],.58,f2);
      }
      g.add(tr);
      var wh=mesh(new T.TorusGeometry(.145,.032,8,18),EM.iron,0,.165,.36);wh.rotation.y=Math.PI/2;g.add(wh);
      for(var spk=0;spk<4;spk++){var spm=mesh(cyl(.012,.012,.28,4),EM.woodMid,0,.165,.36);spm.rotation.x=spk*Math.PI/4;g.add(spm);}
      g.add(mesh(cyl(.035,.035,.1,8),EM.brass,0,.165,.36));
      [-.22,.22].forEach(function(x){var hd=mesh(cyl(.026,.028,.64,6),EM.woodDark,x,.45,-.45);hd.rotation.x=1.25;g.add(hd);box(.046,.32,.046,EM.woodDark,x,.16,-.2);});
    }else if(k==='balloons'){
      // 禮物緞帶底座＋3 顆立體圓潤愛心氣球（平滑倒角 ExtrudeGeometry）
      box(.18,.12,.18,EM.woodLight,0,.06,0);box(.19,.125,.035,'#E2675A',0,.06,0);box(.035,.125,.19,'#E2675A',0,.06,0);
      var bb=new T.Group();bb.userData.dyn=true;bb.position.y=.12;
      var hGeoB=new T.ExtrudeGeometry(heartShape(.19),{depth:.08,bevelEnabled:true,bevelThickness:.045,bevelSize:.035,bevelSegments:3});hGeoB.translate(0,0,-.04);
      [[0,1.76,0,'#E2675A'],[-.24,1.56,.09,'#F8C8D4'],[.24,1.62,-.07,'#F2A497']].forEach(function(q,qi){
        var st=mesh(cyl(.006,.006,q[1]-.16,4),'#FFFCF6',q[0]/2,(q[1]-.16)/2,q[2]/2);st.rotation.z=-q[0]*.24;bb.add(st);
        var hm=new T.Mesh(hGeoB,new T.MeshStandardMaterial({color:q[3],roughness:.28,metalness:.06}));
        hm.position.set(q[0],q[1],q[2]);hm.rotation.y=(qi-1)*.32;hm.castShadow=true;bb.add(hm);
      });
      g.add(bb);parts.bob=bb;
    }else if(k==='pumpkin'){
      // 八瓣立體南瓜燈＋捲曲綠藤葉＋發光笑臉＋夜間暖橘光暈
      for(var r2=0;r2<8;r2++){var rb=mesh(ball(.195,2),r2%2?'#E8822A':'#F09338',Math.cos(r2/8*6.283)*.13,.24,Math.sin(r2/8*6.283)*.13);rb.scale.set(1,1.06,1);g.add(rb);}
      g.add(mesh(ball(.24,2),'#F29A3E',0,.25,0));
      var stm=mesh(cyl(.026,.048,.16,7),'#5A8246',0,.52,0);stm.rotation.z=.22;g.add(stm);
      var lf2=mesh(petalG('wide'),'#7FB36E',.07,.5,.04);lf2.scale.set(.12,.14,.1);lf2.rotation.set(1.1,.4,0);g.add(lf2);
      var fm=glowMat('#4E3114','#FFC14D');
      [-1,1].forEach(function(sd){var e=new T.Mesh(cone(.058,.08,3),fm);e.position.set(sd*.1,.33,.305);e.rotation.x=Math.PI/2;g.add(e);});
      var mo=new T.Mesh(new T.BoxGeometry(.22,.052,.04),fm);mo.position.set(0,.18,.305);g.add(mo);
      [-.065,.065].forEach(function(x){var t2=new T.Mesh(new T.BoxGeometry(.042,.042,.04),fm);t2.position.set(x,.215,.305);g.add(t2);});
      dHalo(g,0,.28,.34,1.15,'#FFB858');
    }else if(k==='lights'){
      // 派對暖光串燈：手繪木柱＋黃銅柱頭＋花叢底座＋雙弧垂線與 9 顆發光彩燈＋夜間光暈
      [-.9,.9].forEach(function(x,si){
        box(.085,1.62,.085,EM.woodDark,x,.81,0);
        g.add(mesh(cyl(.1,.12,.1,8),EM.stone,x,.05,0));
        g.add(mesh(ball(.055,1),EM.brass,x,1.65,0));
        var lfL=mesh(bgCrownGeo(),EM.thLeaf2,x,.1,.1);lfL.scale.set(.13,.09,.12);g.add(lfL);
        flMini(g,x+(si?-.06:.06),.18,.15,si?'#F6D27A':'#F2A497',.52,si);
      });
      var wr=mesh(new T.TorusGeometry(.9,.009,5,24,Math.PI),EM.iron,0,1.56,0);wr.rotation.z=Math.PI;wr.scale.y=.26;g.add(wr);
      var colsL=['#FFE7A2','#F8C8D4','#CDE6BF','#A8D3E6','#F6D27A'];
      for(var li=0;li<9;li++){
        var lx=-.8+li*.2,sag=Math.sin((li+.5)/9*Math.PI)*.23,ly=1.51-sag;
        g.add(mesh(cyl(.016,.016,.03,6),EM.iron,lx,ly+.038,0));
        var bl3=new T.Mesh(ball(.046,1),glowMat('#FAF0DC',colsL[li%5]));bl3.position.set(lx,ly,0);g.add(bl3);
        if(li%2===0)dHalo(g,lx,ly,0,.62,colsL[li%5]);
      }
    }else if(k==='chime'){
      // 手繪彎臂木風鈴架＋石底座＋黃銅環＋五音銀銅風鈴管＋粉紅短冊
      g.add(mesh(cyl(.1,.13,.1,8),EM.stone,0,.05,0));
      g.add(mesh(cyl(.042,.054,1.5,8),EM.woodDark,0,.78,0));
      box(.54,.055,.055,EM.woodMid,.22,1.5,0);
      var brC=mesh(new T.BoxGeometry(.045,.26,.045),EM.woodDark,.11,1.4,0);brC.rotation.z=-.75;g.add(brC);
      var ch=new T.Group();ch.position.set(.42,1.46,0);ch.userData.dyn=true;
      ch.add(mesh(cyl(.007,.007,.12,4),EM.iron,0,-.06,0));
      ch.add(mesh(cyl(.125,.125,.032,14),EM.brass,0,-.13,0));
      for(var c3=0;c3<5;c3++){
        var a3=c3/5*6.283,ln=.22+c3*.052;
        ch.add(mesh(cyl(.016,.016,ln,8),c3%2?EM.brass:'#DCE2E8',Math.cos(a3)*.085,-.15-ln/2,Math.sin(a3)*.085));
      }
      ch.add(mesh(ball(.032,1),EM.woodMid,0,-.32,0));
      ch.add(mesh(new T.BoxGeometry(.076,.18,.012),'#F8C8D4',0,-.52,0));
      g.add(ch);parts.chime=ch;
    }else if(k==='telescope'){
      // 胡桃木三腳架＋黃銅雲台與鏡箍＋午夜藍鏡筒＋尋星鏡＋微光星空鏡頭
      [0,2.094,4.189].forEach(function(a){
        var lg=mesh(cyl(.022,.028,.94,7),EM.woodDark,Math.sin(a)*.19,.44,Math.cos(a)*.19);lg.rotation.set(-Math.cos(a)*.38,0,Math.sin(a)*.38);g.add(lg);
        g.add(mesh(cyl(.025,.02,.07,6),EM.brass,Math.sin(a)*.35,.035,Math.cos(a)*.35));
      });
      g.add(mesh(cyl(.065,.07,.07,10),EM.brass,0,.86,0));
      var tg=new T.Group();tg.position.set(0,.92,0);tg.rotation.x=-.58;
      var tb2=mesh(cyl(.072,.095,.84,14),'#385684',0,0,0);tb2.rotation.x=Math.PI/2;tg.add(tb2);
      [.39,.05,-.24].forEach(function(z){var rgn=mesh(cyl(.102,.102,.042,14),EM.brass,0,0,z);rgn.rotation.x=Math.PI/2;tg.add(rgn);});
      var fnd=mesh(cyl(.022,.024,.28,8),EM.brass,.08,.09,-.04);fnd.rotation.x=Math.PI/2;tg.add(fnd);
      var ep=mesh(cyl(.032,.032,.15,8),EM.iron,0,0,-.48);ep.rotation.x=Math.PI/2;tg.add(ep);
      var gl=new T.Mesh(cyl(.076,.076,.014,14),glowMat('#A8D3E6','#DDF3FF'));gl.position.z=.425;gl.rotation.x=Math.PI/2;tg.add(gl);
      g.add(tg);
    }else if(k==='hotair'){
      // 迷你繪本熱氣球：木樁＋麻繩＋藤編吊籃＋燃燒器柔光＋12 瓣珊瑚粉白條紋球體
      g.add(mesh(cyl(.055,.075,.14,8),EM.woodDark,0,.07,0));
      var fl2=new T.Group();fl2.userData.dyn=true;g.add(fl2);parts.float=fl2;
      fl2.add(mesh(cyl(.008,.008,1.06,4),'#E9DCCB',0,.62,0));
      fl2.add(mesh(new T.BoxGeometry(.38,.28,.38),EM.wicker,0,1.24,0));
      fl2.add(mesh(new T.BoxGeometry(.41,.045,.41),EM.woodDark,0,1.39,0));
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(c){fl2.add(mesh(cyl(.007,.007,.5,4),EM.iron,c[0]*.16,1.62,c[1]*.16));});
      var burn=new T.Mesh(ball(.065,1),glowMat('#F8C268','#FFE07A'));burn.position.set(0,1.68,0);fl2.add(burn);
      dHalo(fl2,0,1.72,0,.95,'#FFD978');
      var env=new T.Group();env.position.y=2.26;var EC=['#F29A8C','#FFFBF2','#F6D27A','#FFFBF2'];
      for(var sg=0;sg<12;sg++){env.add(mesh(new T.SphereGeometry(.62,5,12,sg/12*6.283,6.283/12),EC[sg%4],0,0,0));}
      env.scale.set(1,1.16,1);
      fl2.add(env);fl2.add(mesh(cyl(.21,.29,.24,14),'#F29A8C',0,1.78,0));
      fl2.add(mesh(ball(.06,1),EM.brass,0,2.98,0));
    }else if(k==='swingchair'){
      // 雙人木涼棚鞦韆椅：手繪木 A 字架＋紅瓦小遮雨棚＋暖光串燈＋雙色軟墊木條椅（維持 SEAT 高度）
      [-1,1].forEach(function(sd){
        [-1,1].forEach(function(f){var lg=mesh(cyl(.048,.058,1.82,8),EM.woodDark,sd*.88,.86,f*.32);lg.rotation.x=f*-.33;g.add(lg);});
        box(.085,.065,.7,EM.woodMid,sd*.88,.36,0);
      });
      var bm=mesh(cyl(.055,.055,1.96,8),EM.woodDark,0,1.7,0);bm.rotation.z=Math.PI/2;g.add(bm);
      var rfSw=mesh(gableGeo(2.08,.28,.76),EM.shingle,0,1.72,0);g.add(rfSw);
      var swGlow=glowMat('#FAF0DC','#FFD872');
      for(var si2=-2;si2<=2;si2++){var sb=new T.Mesh(ball(.026,1),swGlow);sb.position.set(si2*.36,1.65,.3);g.add(sb);if(si2%2===0)dHalo(g,si2*.36,1.65,.3,.55,'#FFE294');}
      var sw=new T.Group();sw.position.y=1.68;sw.userData.dyn=true;
      [-.56,.56].forEach(function(x){sw.add(mesh(cyl(.013,.013,1.22,5),'#EFE2CC',x,-.61,.12));sw.add(mesh(cyl(.013,.013,1.22,5),'#EFE2CC',x,-.61,-.16));});
      sw.add(mesh(new T.BoxGeometry(1.24,.07,.44),EM.woodMid,0,-1.22,0));
      sw.add(mesh(new T.BoxGeometry(1.24,.42,.06),EM.woodLight,0,-1.0,-.2));
      sw.add(mesh(new T.BoxGeometry(.52,.075,.38),'#CDE6BF',-.29,-1.15,.02));
      sw.add(mesh(new T.BoxGeometry(.52,.075,.38),'#F8C8D4',.29,-1.15,.02));
      var hx=new T.ExtrudeGeometry(heartShape(.09),{depth:.03,bevelEnabled:false});var hm=new T.Mesh(hx,M('#F2A497'));hm.position.set(0,-.92,-.16);sw.add(hm);
      g.add(sw);parts.sway=sw;
    }else if(k==='pond'){
      // 荷花小池塘：圓潤手繪河石圈＋波光水面＋多層粉嫩荷花＋迷你香蒲＋更圓潤的可愛小鴨
      for(var pr=0;pr<16;pr++){
        var pa=pr/16*6.283,st3=mesh(new T.DodecahedronGeometry(.12+rnd(pr)*.055),EM.stone,Math.cos(pa)*.86,.055,Math.sin(pa)*.86);
        st3.scale.set(1.15,.58,1);st3.rotation.y=pr;g.add(st3);
      }
      g.add(mesh(cyl(.82,.82,.03,22),'#6B5B4A',0,.015,0));
      var pw=new T.Mesh(cyl(.8,.8,.02,22),waterMat);pw.position.y=.052;g.add(pw);
      [[.3,.2,.17],[-.35,-.15,.14],[.06,-.42,.13]].forEach(function(q,i){
        var pad=mesh(new T.CylinderGeometry(q[2],q[2],.014,14,1,false,.4,5.6),i%2?'#76AC66':'#89C278',q[0],.072,q[1]);g.add(pad);
      });
      var lt=new T.Group();lt.position.set(.3,.09,.2);
      for(var lp=0;lp<8;lp++){var pe=mesh(petalG('cup'),lp%2?'#F8C8D4':'#F4A9BC');pe.scale.set(.07,.1,.07);pe.position.set(Math.cos(lp*.785)*.035,.03,Math.sin(lp*.785)*.035);pe.rotation.set(Math.sin(lp*.785)*.65,0,-Math.cos(lp*.785)*.65);lt.add(pe);}
      lt.add(mesh(ball(.028,1),'#F6D27A',0,.065,0));g.add(lt);
      // 2 根迷你香蒲點綴
      [[-.65,.52],[-.72,.42]].forEach(function(c4,ci){
        g.add(mesh(cyl(.009,.011,.42+ci*.08,5),'#689958',c4[0],.22,c4[1]));
        g.add(mesh(cyl(.022,.022,.11,6),'#7B4F37',c4[0],.38+ci*.05,c4[1]));
      });
      var dk=new T.Group();dk.userData.dyn=true;
      var db=mesh(ball(.1,2),'#FFFCF6',0,.11,0);db.scale.set(1.32,.84,1.02);dk.add(db);
      [-1,1].forEach(function(sd){var dw=mesh(ball(.065,1),'#F5EFE2',-.01,.12,sd*.085);dw.scale.set(1.25,.65,.42);dk.add(dw);});
      dk.add(mesh(ball(.068,2),'#FFFCF6',.11,.2,0));
      var bk=mesh(cone(.032,.07,8),'#F29A3E',.19,.19,0);bk.rotation.z=-Math.PI/2;dk.add(bk);
      dk.add(mesh(ball(.013,1),'#3E3A39',.14,.23,.042));dk.add(mesh(ball(.013,1),'#3E3A39',.14,.23,-.042));
      g.add(dk);parts.duck=dk;
    }else if(k==='beehive'){
      // 蜂蜜蜂箱：手繪木腳架＋雙層編織金黃蜂箱＋紅瓦斜頂＋小花＋繞飛蜜蜂
      [[-.21,-.21],[.21,-.21],[-.21,.21],[.21,.21]].forEach(function(q){box(.055,.36,.055,EM.woodDark,q[0],.18,q[1]);});
      box(.58,.04,.54,EM.woodMid,0,.36,0);
      box(.54,.24,.48,EM.wicker,0,.49,0);box(.58,.035,.52,EM.woodMid,0,.62,0);
      box(.54,.24,.48,EM.wicker,0,.75,0);
      var rfBh=mesh(gableGeo(.68,.24,.62),EM.shingle,0,.88,0);g.add(rfBh);
      box(.2,.038,.025,'#4A3222',0,.4,.25);box(.24,.022,.07,EM.woodLight,0,.37,.28);
      flMini(g,-.26,.08,.28,'#F6D27A',.48,.4);flMini(g,.28,.08,.24,'#FFFFFF',.44,1.5);
      var bz=new T.Group();bz.userData.dyn=true;
      for(var bi=0;bi<4;bi++){
        var be=new T.Group();be.add(mesh(ball(.036,1),'#F6C343'));be.add(mesh(new T.BoxGeometry(.014,.074,.074),'#3E3A39'));
        [-1,1].forEach(function(sd){var wg=mesh(ball(.028,0),'#FFFFFF',0,.035,sd*.022);wg.scale.set(.55,.28,1.15);be.add(wg);});
        be.userData.ph=bi*1.57;bz.add(be);
      }
      g.add(bz);parts.bees=bz;
    }else if(k==='tent'){
      // 森林露營帳篷：奶油帆布＋暖橘格紋滾邊＋捲起門簾＋夜晚溫馨燈火光暈＋三角旗木桿＋營釘
      var tsh=function(w,h){var t0=new T.Shape();t0.moveTo(-w,0);t0.lineTo(0,h);t0.lineTo(w,0);t0.closePath();return t0;};
      var tb=new T.ExtrudeGeometry(tsh(.72,.98),{depth:1.42,bevelEnabled:false});tb.translate(0,0,-.71);
      var tMesh=new T.Mesh(tb,EM.plaster);tMesh.castShadow=tMesh.receiveShadow=true;g.add(tMesh);
      [-.42,.42].forEach(function(z){var sg2=new T.ExtrudeGeometry(tsh(.74,.995),{depth:.1,bevelEnabled:false});sg2.translate(0,0,z-.05);var sm2=new T.Mesh(sg2,M('#EC8F43'));sm2.castShadow=true;g.add(sm2);});
      var dsh=new T.Shape();dsh.moveTo(-.32,0);dsh.lineTo(0,.66);dsh.lineTo(.32,0);dsh.closePath();
      var dg2=new T.Mesh(new T.ShapeGeometry(dsh),glowMat('#7B5D47','#FFD078'));dg2.position.set(0,.01,.715);dg2.userData.dyn=true;g.add(dg2);
      // 門邊捲起的帆布門簾
      [-1,1].forEach(function(sd){var flp=mesh(cyl(.045,.055,.68,7),'#EC8F43',sd*.22,.32,.72);flp.rotation.z=sd*.42;g.add(flp);});
      dHalo(g,0,.35,.82,1.2,'#FFD67E');
      g.add(mesh(cyl(.018,.018,.52,6),EM.woodDark,0,1.18,.62));
      g.add(mesh(new T.BoxGeometry(.014,.13,.22),'#E2554A',0,1.36,.73));
      [[-.68,.76],[.68,.76],[-.68,-.76],[.68,-.76]].forEach(function(q){g.add(mesh(cyl(.016,.022,.14,5),EM.woodDark,q[0],.07,q[1]));});
    }else if(k==='doghouse'){
      // 手繪溫馨狗狗小屋：木紋條板牆＋魚鱗紅瓦人字屋頂＋拱門＋愛心名牌＋天藍狗碗與小骨頭
      box(.74,.05,.78,EM.woodDark,0,.025,0);
      box(.7,.5,.7,EM.woodLight,0,.28,0);
      for(var dl=0;dl<3;dl++)box(.72,.024,.72,EM.woodMid,0,.13+dl*.15,0);
      var rfDh=mesh(gableGeo(.92,.36,.88),EM.shingle,0,.53,0);g.add(rfDh);
      var dor=mesh(new T.CylinderGeometry(.16,.16,.026,14,1,false,-Math.PI/2,Math.PI),'#4A3426',0,.23,.355);dor.rotation.x=Math.PI/2;g.add(dor);
      box(.32,.21,.026,'#4A3426',0,.125,.355);
      var hs2=new T.Mesh(new T.ExtrudeGeometry(heartShape(.065),{depth:.022,bevelEnabled:false}),M('#F2A497'));hs2.position.set(0,.46,.36);g.add(hs2);
      g.add(mesh(cyl(.115,.095,.065,14),'#7FA8CB',.34,.032,.56));
      g.add(mesh(cyl(.092,.092,.015,12),'#C98A4B',.34,.065,.56));
      // 門口白色小骨頭
      box(.11,.024,.024,'#FFFCF6',-.24,.02,.52);[-.295,-.185].forEach(function(bx){g.add(mesh(ball(.02,0),'#FFFCF6',bx,.02,.508));g.add(mesh(ball(.02,0),'#FFFCF6',bx,.02,.532));});
    }else if(k==='birdbath'){
      // 雕花石鳥浴盆：手繪石座與淺水盆＋波光水面＋停棲跳動的小藍鳥（保留 parts.bird）
      g.add(mesh(cyl(.22,.26,.09,12),EM.stone,0,.045,0));
      g.add(mesh(cyl(.075,.11,.62,10),EM.stone,0,.39,0));
      g.add(mesh(cyl(.4,.21,.13,16),EM.stone,0,.74,0));
      var bbRim=mesh(new T.TorusGeometry(.39,.032,7,20),EM.stone,0,.8,0);bbRim.rotation.x=Math.PI/2;g.add(bbRim);
      var bw=new T.Mesh(cyl(.35,.35,.02,16),waterMat);bw.position.y=.805;g.add(bw);
      var bd2=new T.Group();bd2.position.set(.35,.82,0);bd2.userData.dyn=true;
      var bbd=mesh(ball(.072,2),'#73A2CB');bbd.scale.set(1.32,1,1);bd2.add(bbd);
      bd2.add(mesh(ball(.052,2),'#73A2CB',.055,.075,0));
      bd2.add(mesh(ball(.044,1),'#F4B2A2',.042,-.004,0));
      var bw2=mesh(ball(.048,1),'#5B88B2',-.01,.015,.055);bw2.scale.set(1.3,.7,.45);bd2.add(bw2);
      var bk2=mesh(cone(.019,.052,6),'#F6C343',.115,.072,0);bk2.rotation.z=-Math.PI/2;bd2.add(bk2);
      bd2.add(mesh(ball(.011,0),'#3E3A39',.082,.094,.032));
      var tl=mesh(new T.BoxGeometry(.085,.016,.052),'#5479A2',-.105,.032,0);tl.rotation.z=.42;bd2.add(tl);
      bd2.rotation.y=Math.PI/2;g.add(bd2);parts.bird=bd2;
    }else if(k==='stonelantern'){
      // 日式手繪苔石燈籠：六角石座＋苔綠點綴＋透光四柱火袋＋弧頂寶珠＋夜間柔光暈
      g.add(mesh(cyl(.22,.26,.11,6),EM.stone,0,.055,0));
      g.add(mesh(cyl(.08,.1,.45,6),EM.stone,0,.33,0));
      g.add(mesh(cyl(.22,.18,.07,6),EM.stone,0,.58,0));
      var lw=glowMat('#F2E6CC','#FFD472');
      var coreS=new T.Mesh(cyl(.105,.105,.21,6),lw);coreS.position.set(0,.72,0);g.add(coreS);
      for(var sp4=0;sp4<4;sp4++){var sa4=sp4*Math.PI/2+.785;box(.042,.23,.042,EM.stone,Math.cos(sa4)*.115,.72,Math.sin(sa4)*.115);}
      g.add(mesh(cone(.32,.2,6),EM.stone,0,.93,0));
      g.add(mesh(ball(.052,1),EM.stone,0,1.06,0));
      var msS=mesh(bgCrownGeo(),EM.thLeaf1,.14,.1,.12);msS.scale.set(.1,.06,.1);g.add(msS);
      dHalo(g,0,.72,0,1.15,'#FFE294');
    }else if(k==='sundial'){
      // 雕花石柱＋古銅十二時辰日晷盤與雕花指針
      g.add(mesh(cyl(.34,.38,.12,12),EM.stone,0,.06,0));
      g.add(mesh(cyl(.13,.17,.52,10),EM.stone,0,.38,0));
      g.add(mesh(cyl(.24,.15,.08,12),EM.stone,0,.64,0));
      var dp=new T.Group();dp.position.y=.7;dp.rotation.x=-.25;
      dp.add(mesh(cyl(.31,.31,.042,20),EM.brass));
      var sdRim=mesh(new T.TorusGeometry(.3,.016,6,20),EM.iron,0,.02,0);sdRim.rotation.x=Math.PI/2;dp.add(sdRim);
      for(var hh=0;hh<12;hh++){var ha=hh/12*6.283;var mk=mesh(new T.BoxGeometry(.018,.014,.068),EM.iron,Math.cos(ha)*.24,.025,Math.sin(ha)*.24);mk.rotation.y=-ha+Math.PI/2;dp.add(mk);}
      var gn=new T.Shape();gn.moveTo(0,0);gn.lineTo(0,.24);gn.lineTo(.26,0);gn.closePath();
      var gm=new T.Mesh(new T.ExtrudeGeometry(gn,{depth:.02,bevelEnabled:false}),EM.brass);gm.rotation.y=Math.PI/2;gm.position.set(-.01,.02,.13);dp.add(gm);
      g.add(dp);
    }else if(k==='picnictable'){
      // 陽傘野餐桌：手繪木板桌與長凳（維持 SEAT 高度）＋紅白雙面條紋遮陽傘＋飲品與小蛋糕
      for(var pt=0;pt<3;pt++)box(1.24,.055,.22,pt%2?EM.woodLight:EM.woodMid,0,.72,(pt-1)*.23);
      [[-.5,-.25],[.5,-.25],[-.5,.25],[.5,.25]].forEach(function(q){box(.065,.7,.065,EM.woodDark,q[0],.35,q[1]);});
      box(1.24,.052,.29,EM.woodMid,0,.42,-.62);[-.5,.5].forEach(function(x){box(.06,.4,.06,EM.woodDark,x,.2,-.62);});
      g.add(mesh(cyl(.026,.028,1.76,8),EM.woodLight,0,.88,0));
      var UC=['#E2675A','#FFFBF2'];
      for(var us=0;us<8;us++){
        var um=mesh(new T.ConeGeometry(.98,.42,8,1,true,us/8*6.283,6.283/8),UC[us%2],0,1.84,0);
        um.material=new T.MeshStandardMaterial({color:UC[us%2],roughness:.82,metalness:0,side:T.DoubleSide});
        g.add(um);
      }
      g.add(mesh(ball(.045,1),EM.brass,0,2.08,0));
      [[.28,.06,'#F2A497'],[-.28,.0,'#7FA8CB']].forEach(function(q){
        g.add(mesh(cyl(.048,.04,.1,10),q[2],q[0],.8,q[1]));
        var str=mesh(cyl(.007,.007,.08,4),'#FFFCF6',q[0]+.018,.87,q[1]);str.rotation.z=-.24;g.add(str);
      });
      g.add(mesh(cyl(.15,.14,.02,14),'#FFFCF6',0,.765,.12));
      g.add(mesh(ball(.048,1),'#E2554A',-.045,.81,.12));g.add(mesh(ball(.048,1),'#F6D27A',.055,.81,.1));
    }else if(k==='piano'){
      // 森林直立式胡桃木鋼琴：手繪深木紋琴身＋黃銅踏板與譜架燭台＋完整黑白鍵＋軟墊琴椅
      box(1.02,.96,.42,EM.woodDark,0,.55,-.05);
      box(1.06,.055,.46,EM.woodMid,0,1.05,-.05);
      box(1.02,.085,.32,EM.woodDark,0,.68,.22);
      box(.94,.036,.19,'#FFFDF7',0,.736,.26);
      for(var kk=0;kk<7;kk++){if(kk===2||kk===6)continue;box(.052,.032,.105,'#2E2B2A',-.34+kk*.112,.768,.22);}
      [-.43,.43].forEach(function(x){box(.06,.62,.06,EM.woodDark,x,.31,.32);});
      [-.08,0,.08].forEach(function(px){box(.024,.018,.08,EM.brass,px,.04,.18);});
      box(.62,.06,.32,EM.woodMid,0,.46,.7);box(.54,.04,.26,'#F2A497',0,.5,.7);
      [-.26,.26].forEach(function(x){box(.05,.44,.05,EM.woodDark,x,.22,.6);box(.05,.44,.05,EM.woodDark,x,.22,.8);});
      box(.32,.22,.02,'#FFFCF6',0,.9,.17);g.add(mesh(ball(.028,0),'#3E3A39',-.05,.92,.185));g.add(mesh(ball(.028,0),'#3E3A39',.06,.88,.185));
      // 琴頂溫暖小檯燈
      g.add(mesh(cyl(.045,.055,.04,8),EM.brass,.34,1.09,-.04));
      var pBulb=new T.Mesh(ball(.055,1),glowMat('#FAF0DC','#FFD978'));pBulb.position.set(.34,1.16,-.04);g.add(pBulb);
      dHalo(g,.34,1.16,-.04,.62,'#FFE294');
    }else if(k==='photoframe'){
      // 浪漫愛心拍照框：圓潤倒角粉紅心框＋白漆立柱＋豐富五瓣花壇＋環繞暖光燈泡
      var outer=heartShape(.64),inner=heartShape(.47);outer.holes.push(inner);
      var fg=new T.ExtrudeGeometry(outer,{depth:.085,bevelEnabled:true,bevelThickness:.024,bevelSize:.024,bevelSegments:2});fg.translate(0,0,-.042);
      var fr=new T.Mesh(fg,new T.MeshStandardMaterial({color:'#F2A094',roughness:.55,metalness:.04}));fr.position.y=1.28;fr.castShadow=true;g.add(fr);
      [-.4,.4].forEach(function(x){
        g.add(mesh(cyl(.042,.054,1.26,8),EM.plaster,x,.63,0));
        g.add(mesh(cyl(.085,.1,.09,8),EM.stone,x,.045,0));
      });
      for(var ff2=0;ff2<9;ff2++){
        var fx3=-.52+ff2*.13;
        var lfP=mesh(bgCrownGeo(),ff2%2?EM.thLeaf2:EM.thLeaf3,fx3,.07,.1);lfP.scale.set(.1,.07,.1);g.add(lfP);
        flMini(g,fx3+.01,.14,.15,['#F8C8D4','#FFFFFF','#F6D27A'][ff2%3],.54,ff2);
      }
      var pfGlow=glowMat('#FFF4D6','#FFDC7A');
      for(var lb=0;lb<8;lb++){
        var la=lb/8*6.283,bxP=Math.cos(la)*.55,byP=1.28+Math.sin(la)*.46;
        var bP=new T.Mesh(ball(.032,1),pfGlow);bP.position.set(bxP,byP,.072);g.add(bP);
        if(lb%2===0)dHalo(g,bxP,byP,.08,.45,'#FFE4A0');
      }
    }else if(k==='skylantern'){
      // 許願天燈：木樁＋麻繩＋發光紙燈籠＋紅邊竹框＋愛心印記＋內焰與飄浮柔光暈
      g.add(mesh(cyl(.042,.062,.13,8),EM.woodDark,0,.065,0));
      var sl=new T.Group();sl.userData.dyn=true;g.add(sl);parts.float=sl;
      sl.add(mesh(cyl(.006,.006,1.62,4),'#E9DCCB',0,.85,0));
      var pm=glowMat('#FBE4B4','#FFC668');
      var lb2=new T.Mesh(cyl(.31,.21,.56,10),pm);lb2.position.y=1.96;sl.add(lb2);
      var lbTop=new T.Mesh(new T.SphereGeometry(.31,12,8,0,Math.PI*2,0,Math.PI*.42),pm);lbTop.position.y=2.22;lbTop.scale.y=.42;sl.add(lbTop);
      var slT1=mesh(new T.TorusGeometry(.305,.018,6,14),'#DF5E50',0,2.23,0);slT1.rotation.x=Math.PI/2;sl.add(slT1);
      var slT2=mesh(new T.TorusGeometry(.215,.018,6,14),'#DF5E50',0,1.68,0);slT2.rotation.x=Math.PI/2;sl.add(slT2);
      var hz3=new T.Mesh(new T.ExtrudeGeometry(heartShape(.085),{depth:.014,bevelEnabled:false}),M('#DF5E50'));hz3.position.set(0,1.98,.275);sl.add(hz3);
      dHalo(sl,0,1.95,0,1.45,'#FFD270');
    }else if(k==='rainbow'){
      // 夢幻彩虹拱門：柔和六彩絲滑半圓＋水彩蓬鬆大白雲腳座
      ['#E67063','#F29D48','#F7D47A','#96CB82','#7EB2D8','#BBA6E2'].forEach(function(c,i){
        var rb2=mesh(new T.TorusGeometry(1.12-i*.072,.042,8,28,Math.PI),c,0,.15,0);g.add(rb2);
      });
      [-1,1].forEach(function(sd){
        [[0,.02,.22],[.2,.05,.17],[-.2,.04,.17],[0,.17,.16],[.1,.12,.14]].forEach(function(q){
          var clR=mesh(new T.SphereGeometry(q[2],12,10),EM.cloud,sd*.94+q[0],.12+q[1],0);clR.scale.set(1.18,.78,1);g.add(clR);
        });
      });
    }else if(k==='snowman'){
      // 冬日繪本雪人：圓滾三段雪球＋粉嫩腮紅＋紅蘿蔔鼻＋針織紅圍巾＋樹枝雙手＋冬青高帽
      g.add(mesh(ball(.35,2),'#FAFBF6',0,.31,0));g.add(mesh(ball(.255,2),'#FAFBF6',0,.79,0));g.add(mesh(ball(.185,2),'#FAFBF6',0,1.13,0));
      [-.06,.06].forEach(function(x){
        g.add(mesh(ball(.022,1),'#3E3A39',x,1.17,.165));
        g.add(mesh(ball(.032,1),'#F4A9A0',x*1.65,1.12,.145));
      });
      var ns=mesh(cone(.036,.17,8),'#F08B32',0,1.12,.225);ns.rotation.x=Math.PI/2;g.add(ns);
      [.89,.75,.61].forEach(function(y){g.add(mesh(ball(.026,1),'#3E3A39',0,y,.248));});
      var sc2=mesh(new T.TorusGeometry(.175,.046,8,16),'#DF5448',0,.99,0);sc2.rotation.x=Math.PI/2;g.add(sc2);
      box(.085,.26,.032,'#DF5448',.1,.85,.165);box(.088,.032,.036,'#F6D27A',.1,.74,.165);
      [-1,1].forEach(function(sd){
        var am=mesh(cyl(.016,.012,.44,6),EM.bark,sd*.36,.88,0);am.rotation.z=sd*1.0;g.add(am);
        var fg2=mesh(cyl(.01,.008,.14,5),EM.bark,sd*.5,.98,0);fg2.rotation.z=sd*.4;g.add(fg2);
      });
      g.add(mesh(cyl(.135,.135,.19,14),'#3A3736',0,1.37,0));
      g.add(mesh(cyl(.215,.215,.028,14),'#3A3736',0,1.28,0));
      g.add(mesh(cyl(.14,.14,.044,14),'#DF5448',0,1.31,0));
      g.add(mesh(ball(.024,1),'#DF5448',.11,1.32,.1));
    }else if(k==='isl_umbrella'){
      // 海島限定：珊瑚條紋荷葉邊遮陽傘＋雙人海灘躺椅＋椰子特調小圓桌
      var upole=mesh(cyl(.04,.048,1.72,8),'#EBD8B7',0,.86,-.2);upole.rotation.z=.05;g.add(upole);
      var umbG=new T.Group();umbG.position.set(-.05,1.65,-.2);umbG.rotation.z=.05;
      for(var u=0;u<10;u++){
        var ua=u/10*Math.PI*2;
        umbG.add(mesh(new T.ConeGeometry(1.06,.4,10,1,false,ua,Math.PI/5),u%2?'#F48A9E':'#FFF9F0',0,0,0));
        var fr=mesh(ball(.12,1),u%2?'#F48A9E':'#FFF9F0',Math.cos(ua+.3)*.98,-.2,Math.sin(ua+.3)*.98);fr.scale.set(1.2,.52,.65);umbG.add(fr);
      }
      umbG.add(mesh(ball(.07,1),'#F6D27A',0,.23,0));g.add(umbG);
      [-.58,.58].forEach(function(lx,li){
        var cg=new T.Group();cg.position.set(lx,0,.16);
        cg.add(mesh(new T.BoxGeometry(.58,.09,1.02),'#D4AA79',0,.18,0));
        var bk=mesh(new T.BoxGeometry(.58,.08,.55),'#D4AA79',0,.38,-.44);bk.rotation.x=.68;cg.add(bk);
        cg.add(mesh(new T.BoxGeometry(.5,.05,.92),li?'#F8B9C6':'#9ADCF0',0,.24,.02));
        var pl=mesh(cyl(.065,.065,.38,10),'#FFFDF7',0,.45,-.36);pl.rotation.z=Math.PI/2;cg.add(pl);
        g.add(cg);
      });
      g.add(mesh(cyl(.2,.18,.05,12),'#E5C69A',0,.32,.2));
      g.add(mesh(cyl(.035,.045,.32,8),'#A67C54',0,.16,.2));
      g.add(mesh(ball(.08,1),'#7D5436',0,.4,.2));
      var stw=mesh(cyl(.01,.01,.18,5),'#FFF8EC',.03,.5,.2);stw.rotation.z=-.24;g.add(stw);
    }else if(k==='isl_bottle'){
      // 海島限定：漂流木立架＋夜晚發光的星光藍眼淚許願瓶燈
      for(var ti=0;ti<3;ti++){
        var ta=ti/3*Math.PI*2,leg=mesh(cyl(.026,.036,.78,6),'#B99774',Math.cos(ta)*.18,.36,Math.sin(ta)*.18);
        leg.rotation.z=Math.cos(ta)*.24;leg.rotation.x=-Math.sin(ta)*.24;g.add(leg);
      }
      g.add(mesh(cyl(.28,.32,.07,14),'#D9C09E',0,.68,0));
      var jarM=new T.MeshToonMaterial({color:'#9DF5F0',gradientMap:GM,transparent:true,opacity:.68});
      var jar=new T.Mesh(cyl(.2,.22,.46,14),jarM);jar.position.y=.94;jar.castShadow=true;g.add(jar);
      var neck=new T.Mesh(cyl(.095,.11,.14,12),jarM);neck.position.y=1.23;g.add(neck);
      g.add(mesh(cyl(.085,.08,.09,10),'#A97852',0,1.33,0));
      var btM=glowMat('#80FAFF','#35E8FF');
      [[0,.92,0,.075],[-.07,1.02,.05,.045],[.08,.86,-.04,.05],[.02,1.08,-.05,.038]].forEach(function(q){
        var orb=new T.Mesh(ball(q[3],1),btM);orb.position.set(q[0],q[1],q[2]);g.add(orb);
      });
      dHalo(g,0,.98,0,1.4,'#55F6FF');
    }else if(k==='isl_chime'){
      // 海島限定：漂流木圓弧支架＋粉彩貝殼海風風鈴（隨風晃動，點擊叮叮響）
      g.add(mesh(cyl(.045,.06,1.62,8),'#C5A482',-.26,.81,0));
      g.add(mesh(cyl(.04,.045,.66,8),'#C5A482',.02,1.56,0));g.children[g.children.length-1].rotation.z=Math.PI/2;
      g.add(mesh(cyl(.26,.32,.08,12),'#D9C09E',-.26,.04,0));
      var ch=new T.Group();ch.position.set(.18,1.52,0);ch.userData.dyn=true;g.add(ch);parts.chime=ch;
      var ringC=mesh(new T.TorusGeometry(.16,.018,6,14),'#E5C69A',0,-.12,0);ringC.rotation.x=Math.PI/2;ch.add(ringC);
      var shCols=['#F8B9C6','#E4D0FA','#FFF5E0','#9ADCF0'];
      for(var si=0;si<4;si++){
        var sa=si/4*Math.PI*2,sx=Math.cos(sa)*.15,sz=Math.sin(sa)*.15,len=.36+(si%2)*.14;
        ch.add(mesh(cyl(.006,.006,len,4),'#FFF6E8',sx,-.12-len/2,sz));
        var shb=mesh(ball(.065,1),shCols[si],sx,-.14-len,sz);shb.scale.set(1.15,.95,.42);shb.rotation.y=sa;ch.add(shb);
      }
      ch.add(mesh(cyl(.006,.006,.56,4),'#FFF6E8',0,-.4,0));
      var st0=mesh(new T.OctahedronGeometry(.075,0),'#FFE066',0,-.7,0);st0.scale.set(1,1,.38);ch.add(st0);
    }else if(k==='isl_lighthouse'){
      // 海島限定：迷你玻璃海紅白燈塔（夜晚亮起旋轉金黃燈塔光束！）
      g.add(mesh(new T.DodecahedronGeometry(.48,1),'#B4ADA4',0,.16,0));g.children[g.children.length-1].scale.set(1.1,.52,1.05);
      g.add(mesh(cyl(.26,.34,.42,14),'#FFFDF8',0,.52,0));
      g.add(mesh(cyl(.23,.26,.34,14),'#E45C54',0,.9,0));
      g.add(mesh(cyl(.2,.23,.34,14),'#FFFDF8',0,1.24,0));
      g.add(mesh(cyl(.27,.26,.06,14),'#4B433E',0,1.44,0));
      var rlh=mesh(new T.TorusGeometry(.255,.016,6,16),'#4B433E',0,1.54,0);rlh.rotation.x=Math.PI/2;g.add(rlh);
      var lMat=glowMat('#FFF4C8','#FFD058');
      var lRoom=new T.Mesh(cyl(.17,.17,.26,12),lMat);lRoom.position.y=1.6;g.add(lRoom);
      g.add(mesh(cone(.23,.26,12),'#E45C54',0,1.86,0));
      g.add(mesh(ball(.045,1),'#FFE074',0,2.01,0));
      var spinG=new T.Group();spinG.position.set(0,1.62,0);spinG.userData.dyn=true;
      var bMat=new T.MeshBasicMaterial({color:'#FFF2A6',transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
      var bm=new T.Mesh(new T.ConeGeometry(.42,1.65,10,1,true),bMat);bm.rotation.z=-Math.PI/2;bm.position.x=.82;spinG.add(bm);
      g.add(spinG);parts.spin=spinG;
      dHalo(g,0,1.62,0,1.5,'#FFE282');
    }
    if(dHalos.length)parts.halos=dHalos;
    bake(g);g.userData.parts=parts;return g;
  }
  function decorHit(r,id){var m=new T.Mesh(cyl(r,r,1.8,10),hitMat);m.position.y=.9;m.rotation.y=.13;m.visible=false;m.userData={decor:id};return m;}
  function spinTo(o,to){var from=o.rotation.y,d=Math.atan2(Math.sin(to-from),Math.cos(to-from));if(Math.abs(d)<.01){o.rotation.y=to;return;}addFx({dur:.35,up:function(f){var k=1-Math.pow(1-f.t/f.dur,3);o.rotation.y=from+d*k;},end:function(){o.rotation.y=from+d;}});}
  var ROT=Math.PI/4;
  function setDecor(list){
    var keep={};picnics=[];
    list.forEach(function(d){
      keep[d.id]=1;var o=decors[d.id],ry=Math.atan2(-d.x,-d.z)+(d.rot||0)*ROT;
      if(SEAT[d.k])picnics.push({id:d.id,k:d.k,x:+d.x,z:+d.z,ry:ry});
      if(o){if(Math.hypot(o.x-d.x,o.z-d.z)>.05){var g0=o.g,x0=o.x,z0=o.z;o.x=+d.x;o.z=+d.z;o.rot=d.rot||0;burst(x0,.3,z0,8,'#9C7258');addFx({dur:.3,up:function(f){g0.scale.setScalar(Math.max(.01,1-f.t/f.dur));},end:function(){g0.position.set(o.x,0,o.z);g0.rotation.y=Math.atan2(-o.x,-o.z)+o.rot*ROT;growIn(g0,o.x,o.z);SND.sfx('plant');}});}
        else if((o.rot||0)!==(d.rot||0)){o.rot=d.rot||0;spinTo(o.g,ry);}return;}
      var g=decorModel(d.k);g.position.set(+d.x,0,+d.z);g.rotation.y=ry;g.add(decorHit(DECOR_R[d.k]||.5,d.id));scene.add(g);
      decors[d.id]={g:g,k:d.k,x:+d.x,z:+d.z,rot:d.rot||0,parts:g.userData.parts};if(setDecor.done)growIn(g,+d.x,+d.z);
    });
    setDecor.done=true;
    Object.keys(decors).forEach(function(id){if(!keep[id]){scene.remove(decors[id].g);delete decors[id];}});
  }
  function hasDecor(k){for(var id in decors)if(decors[id].k===k)return true;return false;}
  var envS=null,envT=0;
  function envSprite(){
    var s0=label(160,120,.62,.47),c=s0.userData.c,x=c.getContext('2d');x.clearRect(0,0,160,120);x.lineJoin='round';x.lineWidth=7;x.strokeStyle='#3E3A39';
    x.fillStyle='#FFF4EE';rr(x,10,14,140,94,12);x.fill();x.stroke();
    x.beginPath();x.moveTo(13,18);x.lineTo(80,68);x.lineTo(147,18);x.closePath();x.fillStyle='#F8C8D4';x.fill();x.stroke();
    x.beginPath();x.moveTo(80,86);x.bezierCurveTo(58,70,62,52,74,54);x.bezierCurveTo(78,54,80,58,80,60);x.bezierCurveTo(80,58,82,54,86,54);x.bezierCurveTo(98,52,102,70,80,86);x.closePath();x.fillStyle='#F2A497';x.fill();x.lineWidth=5;x.stroke();
    s0.center.set(.5,.5);s0.material.depthTest=true;s0.renderOrder=0;s0.userData.t.needsUpdate=true;s0.visible=false;scene.add(s0);return s0;}
  function tickEnv(dt){
    var mb=null,mid='';for(var id in decors)if(decors[id].k==='mailbox'){mb=decors[id];mid=id;break;}
    if(!mailUp||!mb||mv){if(envS)envS.visible=false;return;}
    if(!envS)envS=envSprite();
    envS.visible=true;envS.userData.id=mid;var b=Math.sin(now*2.4);envS.position.set(mb.x,1.78+b*.09,mb.z);envS.material.rotation=Math.sin(now*1.7)*.12;var sc=1+.06*Math.sin(now*4.8);envS.scale.set(.62*sc,.47*sc,1);
    envT-=dt;if(envT<=0){envT=2.6;hearts(mb.x,2.05,mb.z,1);}
  }
  var SEAT={tree:{lx:.47,lz:0,y:-.27},picnic:{lx:.36,lz:.12,y:-.27},bench:{lx:.28,lz:.06,y:.19},hammock:{lx:.24,lz:0,y:.42},swingchair:{lx:.28,lz:.02,y:.25},picnictable:{lx:.3,lz:-.62,y:.19},isl_umbrella:{lx:.58,lz:.18,y:.22}};
  // 點了會動的裝飾：風鈴晃起來、望遠鏡（晚上）看到流星、熱氣球冒愛心
  function shootStar(){
    var g=new T.Group(),hm=new T.MeshBasicMaterial({color:'#FFFDF2',transparent:true,fog:false}),tm=new T.MeshBasicMaterial({color:'#FFE49A',transparent:true,opacity:.85,fog:false});
    var hd=new T.Mesh(ball(.11,1),hm),tl=new T.Mesh(cone(.068,2.8,6),tm);
    tl.rotation.x=-Math.PI/2;tl.position.z=-1.4;g.add(hd);g.add(tl);
    var a=Math.random()*6.283,rad0=22+Math.random()*8,x0=Math.cos(a)*rad0,z0=Math.sin(a)*rad0,y0=15+Math.random()*5,dx=-Math.cos(a+.68)*15,dz=-Math.sin(a+.68)*15;
    g.position.set(x0,y0,z0);g.lookAt(x0+dx,y0-5.2,z0+dz);scene.add(g);
    addFx({dur:1.25,up:function(f){var k=f.t/f.dur,op=Math.sin(k*Math.PI);g.position.set(x0+dx*k,y0-5.2*k,z0+dz*k);hm.opacity=op;tm.opacity=op*.85;},end:function(){scene.remove(g);hm.dispose();tm.dispose();}});
  }
  function ringBell(id){var d=decors[id];if(!d)return;
    if(d.parts.chime){d.ringT=1.6;burst(d.x,1.3,d.z,5,'#D6DADF');return;}
    if(d.k==='telescope'){if(night>.5){shootStar();setTimeout(shootStar,650);}else burst(d.x,1.3,d.z,6,'#A8D3E6');hearts(d.x,1.6,d.z,2);return;}
    if(d.k==='piano'){for(var ni=0;ni<7;ni++)(function(ni){setTimeout(function(){burst(d.x+(Math.random()-.5)*.4,1.25,d.z+(Math.random()-.5)*.4,3,['#F2A497','#7FA8CB','#F6D27A'][ni%3]);},ni*280);})(ni);hearts(d.x,1.6,d.z,2);return;}
    if(d.k==='well'||d.k==='fountain'){burst(d.x,1.15,d.z,8,'#9AD6F0');hearts(d.x,1.65,d.z,2);return;}
    if(d.k==='beehive'||d.k==='birdbath'){d.ringT=1.6;if(d.k==='birdbath')burst(d.x,.9,d.z,6,'#BFE6F7');return;}
    if(d.k==='pond'){burst(d.x,.2,d.z,8,'#BFE6F7');return;}
    if(/^(hotair|balloons|sign|snowman|photoframe|skylantern|rainbow|swingchair|doghouse|tent|isl_umbrella|isl_bottle|isl_lighthouse)$/.test(d.k)){burst(d.x,1.3,d.z,6,d.k==='isl_bottle'?'#68FAFF':'#FFE074');hearts(d.x,d.k==='hotair'||d.k==='skylantern'||d.k==='isl_lighthouse'?2.3:1.7,d.z,3);return;}
    if(!d.parts.bell)return;d.ringT=1.6;hearts(d.x,2.1,d.z,2);for(var i=0;i<6;i++)setTimeout(function(){burst(d.x,1.4,d.z,5,'#F6D27A');},i*120);}
  function tickDecor(dt){
    var hk=night>.5?1:phase==='eve'?.38:0;
    for(var di in decors){var dd=decors[di],P0=dd.parts;
      if(P0.halos)P0.halos.forEach(function(h){h.visible=hk>0;if(hk>0){h.material.opacity=hk*(.75+.16*Math.sin(now*2.1+h.userData.ph));h.scale.setScalar(h.userData.s*(1+.05*Math.sin(now*1.7+h.userData.ph)));}});
      if(P0.jet)P0.jet.children.forEach(function(m,i){var t=(now*.7+m.userData.ph)%1,a=i*2.4;m.position.set(Math.cos(a)*.22*t,1.0+Math.sin(t*Math.PI)*.5,Math.sin(a)*.22*t);m.scale.setScalar(1-t*.5);});
      if(P0.sway)P0.sway.rotation.x=Math.sin(now*1.2)*.12;
      if(P0.bob){P0.bob.rotation.z=Math.sin(now*1.1+dd.x)*.05;P0.bob.rotation.x=Math.sin(now*.8+dd.z)*.04;P0.bob.position.y=.1+Math.sin(now*1.6+dd.x)*.04;}
      if(P0.float){P0.float.position.y=Math.sin(now*.7+dd.x)*.12;P0.float.rotation.y+=dt*.15;}
      if(P0.spin){P0.spin.rotation.y+=dt*1.05;P0.spin.visible=hk>0;}
      if(P0.duck){var da=now*.35+dd.x,dr=.42;P0.duck.position.set(Math.cos(da)*dr,.02+Math.sin(now*2.2)*.01,Math.sin(da)*dr);P0.duck.rotation.y=-da-Math.PI;}
      if(P0.bees){var bs=dd.ringT>0?1.8:1;if(dd.ringT>0)dd.ringT-=dt;P0.bees.children.forEach(function(b,i){var ba=now*(1.3+i*.2)*bs+b.userData.ph,br=(.38+.06*Math.sin(now*1.7+i))*bs;b.position.set(Math.cos(ba)*br,.7+.25*Math.sin(now*2.3+i*1.3),Math.sin(ba)*br);b.rotation.y=-ba;});}
      if(P0.bird){var hp=dd.ringT>0?dd.ringT:(Math.sin(now*.9+dd.z)>.93?.4:0);if(dd.ringT>0)dd.ringT-=dt;P0.bird.position.y=.82+Math.abs(Math.sin(now*12))*.06*(hp>0?1:0);}
      if(P0.chime){var amp=(wx.w==='rain'?.12:.05)+(dd.ringT>0?.4*dd.ringT/1.6:0);if(dd.ringT>0)dd.ringT-=dt;P0.chime.rotation.z=Math.sin(now*(dd.ringT>0?9:1.7))*amp;P0.chime.rotation.x=Math.sin(now*1.3+1)*amp*.6;}
      if(P0.bell){if(dd.ringT>0){dd.ringT-=dt;P0.bell.rotation.z=Math.sin(now*14)*.5*dd.ringT/1.6;}else P0.bell.rotation.z=Math.sin(now*.9)*.04;}}
    tickEnv(dt);
    for(var id in decors){var d=decors[id],P=d.parts;
      if(P.blades)P.blades.rotation.z-=dt*(wx.w==='rain'||wx.w==='snow'?3.2:1.4);
      if(P.flag){var want=mailUp?0:-Math.PI/2;P.flag.rotation.z+=(want-P.flag.rotation.z)*Math.min(1,dt*4);}
    }
    if(lampMat)lampMat.color.set(night>.5?'#FFE08A':phase==='eve'?'#FFEBB8':'#EDE3C8');
    var gk=night>.5?1:phase==='eve'?.5:0;glows.forEach(function(m){m.color.copy(m.userData.d).lerp(m.userData.n,gk);});
  }

  /* ── 紀念日布置：garden.html 傳 st.party＝{title, bday:[誰生日]}；沒有就收起來 ── */
  var party=null,partyKey='',fwT=0;
  function balloons(x,z,n,seed){var g=new T.Group();g.position.set(x,0,z);for(var i=0;i<n;i++){var a=i/n*6.28+seed,r=.18,bx=Math.cos(a)*r,bz=Math.sin(a)*r,h=1.7+rnd(seed*10+i)*.6;var b=mesh(ball(.2,2),['#F2A497','#F6D27A','#A8D3E6','#B9A6DE','#9CCB85','#F8C8D4'][(i+seed)%6],bx,h,bz);b.scale.y=1.15;b.castShadow=false;g.add(b);g.add(mesh(cyl(.006,.006,h-.15,3),'#FFFFFF',bx/2,(h-.15)/2,bz/2));}g.add(mesh(cyl(.05,.06,.1,6),'#8C6A55',0,.05,0));bake(g);g.userData.dyn=true;return g;}
  function bannerSprite(text){var s0=label(640,150,6.4,1.5),c=s0.userData.c,x=c.getContext('2d');x.clearRect(0,0,640,150);x.font='54px Huninn, "PingFang TC", sans-serif';var line=GardenIcons.line(x,text,54),tw=Math.min(620,line.width+80),l=(640-tw)/2;
    x.fillStyle='#FFFCF6';rr(x,l,20,tw,96,48);x.fill();x.lineWidth=7;x.strokeStyle='#594C43';x.stroke();x.fillStyle='#3E3A39';x.textAlign='center';x.textBaseline='middle';line.draw(x,320,70,tw-30);
    for(var i=0;i<9;i++){x.fillStyle=['#F2A497','#F6D27A','#A8D3E6','#9CCB85'][i%4];x.beginPath();var fx=l+20+i*(tw-40)/8;x.moveTo(fx-12,122);x.lineTo(fx+12,122);x.lineTo(fx,146);x.closePath();x.fill();}
    s0.material.depthTest=true;s0.userData.t.needsUpdate=true;return s0;}
  function cake(){var g=new T.Group();g.add(mesh(cyl(.34,.38,.5,10),'#C99A6F',0,.25,0));g.add(mesh(cyl(.3,.3,.03,16),'#FFFCF6',0,.52,0));
    g.add(mesh(cyl(.26,.27,.2,16),'#FFFCF6',0,.63,0));g.add(mesh(cyl(.27,.27,.04,16),'#F8C8D4',0,.66,0));g.add(mesh(cyl(.19,.2,.16,16),'#FFFCF6',0,.81,0));
    for(var i=0;i<6;i++){var a=i/6*6.28;g.add(mesh(ball(.035,1),'#E2675A',Math.cos(a)*.2,.74,Math.sin(a)*.2));}
    var fl=[];for(var j=0;j<3;j++){var cx=(j-1)*.08;g.add(mesh(cyl(.012,.012,.12,4),['#A8D3E6','#F6D27A','#F2A497'][j],cx,.95,0));var f=new T.Mesh(cone(.022,.06,6),new T.MeshBasicMaterial({color:'#FFB347'}));f.position.set(cx,1.04,0);f.userData.dyn=true;g.add(f);fl.push(f);}
    bake(g);g.userData.flames=fl;return g;}
  function setParty(pt){
    var key=pt?pt.title+'|'+(pt.bday||[]).join(',')+'|'+(pt.hol||'')+'|'+(pt.plain===false?0:1):'';if(key===partyKey)return;partyKey=key;
    if(party){party.objs.forEach(function(o){scene.remove(o);});(party.confetti&&party.confetti.geometry.dispose());party=null;}
    people.forEach(function(p){if(p.hat)p.hat.visible=!!pt&&(pt.bday||[]).indexOf(p.k)>=0;});
    setHoliday(pt&&pt.hol||'');
    if(!pt)return;
    var plain=pt.plain!==false,fest=plain||pt.hol==='nye',objs=[],th=treeHome.c,tq=AWp(-3.0,.6),cq=AWp(0,-.5);
    if(fest)[[th.x+1.6,th.z-.8,4,1],[tq.x,tq.z,5,2],[polar(8.1,.95).x,polar(8.1,.95).z,4,3],[polar(8.1,-.35).x,polar(8.1,-.35).z,3,4]].forEach(function(b){var g=balloons(b[0],b[1],b[2],b[3]);scene.add(g);objs.push(g);});
    var bn=bannerSprite(pt.title);bn.position.set(0,4.4,-5.4);scene.add(bn);objs.push(bn);
    var ck=null;if((pt.bday||[]).length){ck=cake();var tb=new T.Group();tb.add(mesh(cyl(.42,.42,.05,14),'#FFFCF6',0,.62,0));tb.add(mesh(cyl(.05,.07,.6,6),'#B98B6B',0,.3,0));bake(tb);var cg=new T.Group();cg.add(tb);ck.position.y=.64;ck.scale.setScalar(.6);cg.add(ck);cg.position.set(cq.x,0,cq.z);scene.add(cg);objs.push(cg);}
    // 彩帶紙片：在花園上空慢慢飄
    var N=90,geo=new T.BufferGeometry(),cl=new Float32Array(N*3),c=new T.Color(),D=[];for(var i=0;i<N;i++){D.push({x:(Math.random()-.5)*18,y:Math.random()*6,z:(Math.random()-.5)*18,s:.3+Math.random()*.3,ph:Math.random()*6.28});c.set(['#F2A497','#F6D27A','#A8D3E6','#B9A6DE','#9CCB85','#F8C8D4'][i%6]);cl.set([c.r,c.g,c.b],i*3);}
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));geo.setAttribute('color',new T.BufferAttribute(cl,3));if(!petalT)petalT=texDot(true);
    var cf=new T.Points(geo,new T.PointsMaterial({size:.22,map:petalT,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.1}));cf.frustumCulled=false;cf.userData.dyn=true;if(fest){scene.add(cf);objs.push(cf);}else{geo.dispose();cf=null;}
    party={objs:objs,banner:bn,cake:ck,confetti:cf,D:D,N:N,plain:plain};
  }
  // 煙火：晚上每隔幾秒在花園上空開一朵（一朵＝一團點，一次畫完）
  function firework(){var N=70,geo=new T.BufferGeometry(),pos=new Float32Array(N*3),V=[],cx=(Math.random()-.5)*14,cy=9+Math.random()*4,cz=-4+(Math.random()-.5)*8,col=new T.Color(['#F2A497','#F6D27A','#A8D3E6','#B9A6DE','#FFFFFF'][Math.floor(Math.random()*5)]);
    for(var i=0;i<N;i++){var u=Math.random()*6.28,w=Math.acos(2*Math.random()-1),sp=3+Math.random()*1.5;V.push([Math.sin(w)*Math.cos(u)*sp,Math.cos(w)*sp,Math.sin(w)*Math.sin(u)*sp]);pos[i*3]=cx;pos[i*3+1]=cy;pos[i*3+2]=cz;}
    geo.setAttribute('position',new T.BufferAttribute(pos,3));if(!dotT)dotT=texDot(false);
    var pts=new T.Points(geo,new T.PointsMaterial({color:col,size:.35,map:dotT,transparent:true,depthWrite:false,fog:false}));pts.frustumCulled=false;scene.add(pts);
    addFx({dur:1.8,up:function(f,dt){var a=geo.attributes.position.array;for(var i=0;i<N;i++){V[i][1]-=2.2*dt;a[i*3]+=V[i][0]*dt;a[i*3+1]+=V[i][1]*dt;a[i*3+2]+=V[i][2]*dt;V[i][0]*=.985;V[i][2]*=.985;}geo.attributes.position.needsUpdate=true;pts.material.opacity=1-Math.pow(f.t/f.dur,2);},end:function(){scene.remove(pts);geo.dispose();pts.material.dispose();}});
    SND.sfx('pop');}
  function tickParty(dt){
    if(!party)return;
    party.objs.forEach(function(o,i){if(o.isGroup&&o!==party.cake)o.position.y=Math.sin(now*1.3+i)*.06;});
    if(party.banner)party.banner.position.y=4.4+Math.sin(now*.9)*.12;
    if(party.cake)party.cake.userData.flames.forEach(function(f,j){f.scale.y=.8+.35*Math.sin(now*14+j*2);});
    if(party.confetti){var a=party.confetti.geometry.attributes.position.array;for(var k=0;k<party.N;k++){var e=party.D[k];e.y-=e.s*dt;e.x+=Math.sin(now*1.1+e.ph)*.5*dt;if(e.y<0){e.y+=6;e.x=(Math.random()-.5)*18;e.z=(Math.random()-.5)*18;}a[k*3]=e.x;a[k*3+1]=e.y+.2;a[k*3+2]=e.z;}party.confetti.geometry.attributes.position.needsUpdate=true;}
    var hk=hol&&hol.k,nye=hk==='nye';
    if(night>.5&&(party.plain||nye||hk==='cny')){fwT-=dt;if(fwT<=0){fwT=nye?.45+Math.random()*.8:1.8+Math.random()*2.2;firework();}}
  }

  /* ── 節日布置：garden.html 在 st.party.hol 傳今天是哪個節日（每個節日一套自己的布置，過了就收起來）
     xmas 聖誕：聖誕樹（彩燈、星星、樹下禮物，點了拿一份禮物）、雪人、樹屋掛彩燈、學和綾戴聖誕帽、寵物也戴
     nye 跨年：晚上滿天煙火、最後十秒倒數，學和綾喜歡坐到樹屋上一起看
     cny 過年：樹屋下掛紅燈籠、門口貼春聯和福、花園裡燈籠柱、鞭炮劈哩啪啦、晚上放煙火
     val 情人節：愛心氣球、愛心往上飄、玫瑰花瓣往下飄
     qixi 七夕：晚上銀河、喜鵲在花園上空搭鵲橋，兩端是牛郎星和織女星；白天飄愛心
     moon 中秋：大月亮、兔子燈籠、月餅野餐墊（傍晚、晚上學和綾坐在那裡吃月餅賞月）、戴柚子帽
     hween 萬聖節：南瓜燈（晚上臉會亮）、蝙蝠繞著樹屋飛、寵物戴巫師帽 ── */
  var hol=null,holKey='',holPic=null,FRONT=1.12;
  function holAdd(o){scene.add(o);hol.objs.push(o);return o;}
  function bmat(c){var m=new T.MeshBasicMaterial({color:c});hol.mats.push(m);return m;}
  function ringC(rs,as){var o=[];rs.forEach(function(r){as.forEach(function(a){o.push([r,a]);});});return o;}
  function aroundFront(rs){var o=[];for(var i=0;i<26;i++){var a=FRONT+(i%2?1:-1)*Math.ceil(i/2)*.24;rs.forEach(function(r){o.push([r,a]);});}return o;}
  // 找一塊空地（不壓到土、樹、裝飾、溪、遊樂區、樹屋，也不跟別的節日布置擠在一起）
  function holSpot(r,cands){
    for(var i=0;i<cands.length;i++){var q=polar(cands[i][0],cands[i][1]),ok=canPlace(q.x,q.z,null,r)==='';
      for(var j=0;ok&&j<hol.taken.length;j++)if(Math.hypot(hol.taken[j].x-q.x,hol.taken[j].z-q.z)<r+hol.taken[j].r+.35)ok=false;
      if(ok){hol.taken.push({x:q.x,z:q.z,r:r});return q;}}
    return null;}
  function canvasSprite(w,h,draw,sx,sy,depth){var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.lineJoin='round';x.lineCap='round';draw(x,w,h);var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;hol.texs.push(t);var s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,depthTest:depth!==false}));hol.mats.push(s.material);s.scale.set(sx,sy,1);return s;}
  function canvasPlane(w,h,pw,ph,draw){var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');draw(x,w,h);var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;hol.texs.push(t);var m=new T.MeshBasicMaterial({map:t,transparent:true});hol.mats.push(m);var g=new T.PlaneGeometry(pw,ph);hol.geos.push(g);return new T.Mesh(g,m);}
  function heartShape(s){var h=new T.Shape();h.moveTo(0,-.9*s);h.bezierCurveTo(-1.1*s,-.2*s,-1.0*s,.75*s,-.5*s,.8*s);h.bezierCurveTo(-.2*s,.82*s,0,.6*s,0,.45*s);h.bezierCurveTo(0,.6*s,.2*s,.82*s,.5*s,.8*s);h.bezierCurveTo(1.0*s,.75*s,1.1*s,-.2*s,0,-.9*s);return h;}
  // 飄的東西（愛心往上、花瓣往下）：一團點，每格移一下
  function floaters(N,tex,size,cols,up,R,H){
    var geo=new T.BufferGeometry(),pos=new Float32Array(N*3),cl=new Float32Array(N*3),c=new T.Color(),D=[];
    for(var i=0;i<N;i++){D.push({x:(Math.random()-.5)*R*2,y:Math.random()*H,z:(Math.random()-.5)*R*2,s:.25+Math.random()*.35,ph:Math.random()*6.28});c.set(cols[i%cols.length]);cl.set([c.r,c.g,c.b],i*3);}
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('color',new T.BufferAttribute(cl,3));hol.geos.push(geo);
    var m=new T.PointsMaterial({size:size,map:tex,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.1});hol.mats.push(m);
    var pts=new T.Points(geo,m);pts.frustumCulled=false;holAdd(pts);
    hol.tick.push(function(dt){var a=geo.attributes.position.array;for(var k=0;k<N;k++){var e=D[k];e.y+=(up?1:-1)*e.s*dt;e.x+=Math.sin(now*1.1+e.ph)*.35*dt;if(up&&e.y>H){e.y=0;e.x=(Math.random()-.5)*R*2;e.z=(Math.random()-.5)*R*2;}if(!up&&e.y<0){e.y+=H;e.x=(Math.random()-.5)*R*2;e.z=(Math.random()-.5)*R*2;}a[k*3]=e.x;a[k*3+1]=e.y+.1;a[k*3+2]=e.z;}geo.attributes.position.needsUpdate=true;});
  }
  // 寵物的立體節日小帽子（直接戴在 3D 寵物的頭頂 hatMount，跟著歪頭跳躍！）
  function petHats(draw){
    var isWitch=draw===witchDraw;
    pets.forEach(function(p){
      if(!p.m||!p.m.hatMount)return;
      var hg=new T.Group();
      if(isWitch){
        hg.add(mesh(cyl(.19,.2,.025,14),'#5A3E86',0,.01,0));
        var c1=mesh(cone(.115,.22,10),'#6E4E9E',0,.12,0);c1.rotation.z=-.12;hg.add(c1);
        hg.add(mesh(cyl(.112,.12,.038,12),'#F6D27A',0,.042,0));
      }else{
        hg.add(mesh(new T.TorusGeometry(.115,.036,7,14),'#FFFFFF',0,.015,0)).rotation.x=Math.PI/2;
        var c2=mesh(cone(.115,.2,10),'#E2554A',0,.11,0);c2.rotation.z=-.22;hg.add(c2);
        hg.add(mesh(ball(.042,1),'#FFFFFF',.045,.205,0));
      }
      hg.rotation.z=.08;
      bake(hg);
      p.m.hatMount.add(hg);
      hol.objs.push(hg);
    });
  }
  function santaDraw(x){x.lineWidth=4;x.strokeStyle='#3E3A39';x.fillStyle='#E2554A';x.beginPath();x.moveTo(10,50);x.quadraticCurveTo(18,10,48,12);x.quadraticCurveTo(44,32,54,50);x.closePath();x.fill();x.stroke();x.fillStyle='#FFFFFF';rr(x,5,44,54,14,7);x.fill();x.stroke();x.beginPath();x.arc(50,13,7,0,6.29);x.fill();x.stroke();}
  function witchDraw(x){x.lineWidth=4;x.strokeStyle='#3E3A39';x.fillStyle='#6E4E9E';x.beginPath();x.moveTo(18,48);x.lineTo(36,4);x.quadraticCurveTo(40,20,46,48);x.closePath();x.fill();x.stroke();x.fillStyle='#5A3E86';x.beginPath();x.ellipse(32,50,28,7,0,0,6.29);x.fill();x.stroke();x.fillStyle='#F6D27A';x.fillRect(21,39,24,6);x.strokeRect(21,39,24,6);}
  function lantern(mats){var g=new T.Group();var b=new T.Mesh(ball(.2,2),mats[0]);b.scale.set(1,.85,1);g.add(b);[.15,-.15].forEach(function(y){g.add(mesh(cyl(.09,.09,.05,10),'#F6C343',0,y,0));});g.add(mesh(cyl(.012,.012,.22,4),'#F6C343',0,-.29,0));[-.1,0,.1].forEach(function(x){var r=new T.Mesh(cyl(.006,.006,.3,3),mats[1]);r.position.set(x*.9,0,.17);g.add(r);});return g;}
  function setHoliday(k){
    if(k===holKey)return;holKey=k;
    if(hol){hol.objs.forEach(function(o){(o.parent||scene).remove(o);});hol.texs.forEach(function(t){t.dispose();});hol.mats.forEach(function(m){m.dispose();});hol.geos.forEach(function(g){g.dispose();});hol=null;}
    holPic=null;if(moonDisc){moonDisc.scale.set(16,16,1);moonDisc.material.color.set('#FFFFFF');moonDisc.visible=phase==='night'&&wx.w!=='rain'&&wx.w!=='snow';}
    people.forEach(function(p){if(p.santa)p.santa.visible=k==='xmas';if(p.pomelo)p.pomelo.visible=k==='moon';});
    if(!k||!treeHome)return;
    hol={k:k,objs:[],texs:[],mats:[],geos:[],tick:[],hits:[],taken:[]};
    var B=HOL_BUILD[k];if(B)B();
  }
  var HOL_BUILD={
    xmas:function(){
      var cols=['#FF6B6B','#FFD166','#6EC6FF','#B9F3A1'],mats=cols.map(bmat);
      var q=holSpot(1.15,aroundFront([5.8,6.4,5.2,7.0,4.8]))||holSpot(.8,aroundFront([5.8,6.4,5.2,7.0,4.8]));
      if(q){
        var g=new T.Group();g.position.set(q.x,0,q.z);g.rotation.y=.45;
        g.add(mesh(cyl(.13,.17,.4,8),'#8E6A55',0,.2,0));
        var L=[[1.0,1.2,.35],[.8,1.05,.98],[.58,.9,1.55],[.36,.72,2.1]];
        L.forEach(function(c,i){g.add(mesh(cone(c[0],c[1],12),['#3E7D59','#468863','#4F936A','#5AA073'][i],0,c[2]+c[1]/2,0));var sn=mesh(cyl(c[0]*.98,c[0],.05,12),'#F4F7F8',0,c[2]+.03,0);g.add(sn);});
        for(var i=0;i<34;i++){var c=L[i%4],t=.12+Math.random()*.62,y=c[2]+c[1]*t,r0=c[0]*(1-t)+.035,a=Math.random()*6.28,b=new T.Mesh(ball(.055,1),mats[i%4]);b.position.set(Math.cos(a)*r0,y,Math.sin(a)*r0);g.add(b);}
        var st=new T.Shape();for(var j=0;j<10;j++){var rr0=j%2?.11:.26,aa=j/10*Math.PI*2+Math.PI/2,sx=Math.cos(aa)*rr0,sy=Math.sin(aa)*rr0;if(j)st.lineTo(sx,sy);else st.moveTo(sx,sy);}st.closePath();
        var sg=new T.ExtrudeGeometry(st,{depth:.07,bevelEnabled:false});sg.translate(0,0,-.035);hol.geos.push(sg);var star=new T.Mesh(sg,bmat('#FFD54A'));star.position.y=2.98;star.userData.dyn=true;g.add(star);
        [[.78,.25,'#F2A497','#F6D27A'],[-.72,.42,'#A8D3E6','#FFFFFF'],[.2,.85,'#9CCB85','#E2675A'],[-.5,-.62,'#F6D27A','#E2675A'],[.62,-.5,'#B9A6DE','#F6D27A'],[-.15,.95,'#F8C8D4','#FFFFFF']].forEach(function(p,i){var s=.26+(i%2)*.09,gg=new T.Group();gg.position.set(p[0],0,p[1]);gg.rotation.y=i*.7;gg.add(mesh(new T.BoxGeometry(s,s*.8,s),p[2],0,s*.4,0));gg.add(mesh(new T.BoxGeometry(s+.012,s*.8+.012,.05),p[3],0,s*.4,0));gg.add(mesh(new T.BoxGeometry(.05,s*.8+.012,s+.012),p[3],0,s*.4,0));g.add(gg);});
        var hb=hit(1.05,{xtree:1});hb.position.y=1.4;hb.scale.set(1,1.65,1);g.add(hb);hol.hits.push(hb);
        bake(g);holAdd(g);hol.tree={x:q.x,z:q.z,g:g,star:star};
      }
      // 雪人
      var q2=holSpot(.55,ringC([5.6,6.3,5.0],[FRONT+.75,FRONT+.95,FRONT-.85,FRONT-1.05,FRONT+1.15]));
      if(q2){var s=new T.Group();s.position.set(q2.x,0,q2.z);s.rotation.y=.45;
        [[.36,.34],[.26,.86],[.19,1.25]].forEach(function(b){s.add(mesh(ball(b[0],2),'#FAFBFC',0,b[1],0));});
        [-.065,.065].forEach(function(x){s.add(mesh(ball(.026,1),'#2E2A2A',x,1.3,.17));});
        var nose=mesh(cone(.035,.17,6),'#F08A2C',0,1.25,.27);nose.rotation.x=Math.PI/2;s.add(nose);
        var sc=mesh(new T.TorusGeometry(.2,.05,6,14),'#E2554A',0,1.07,0);sc.rotation.x=Math.PI/2;s.add(sc);s.add(mesh(new T.BoxGeometry(.09,.3,.04),'#E2554A',.12,.93,.17));
        [.75,.88,1.0].forEach(function(y,i){s.add(mesh(ball(.025,1),'#2E2A2A',0,y-.02*i,.25-.02*i));});
        [-1,1].forEach(function(sd){var arm=mesh(cyl(.018,.022,.5,4),'#8E6A55',sd*.42,1.0,0);arm.rotation.z=sd*-1.05;s.add(arm);});
        s.add(mesh(cyl(.22,.22,.03,12),'#2E2A2A',0,1.4,0));s.add(mesh(cyl(.14,.15,.2,12),'#2E2A2A',0,1.52,0));s.add(mesh(cyl(.15,.15,.04,12),'#E2554A',0,1.45,0));
        bake(s);holAdd(s);}
      // 樹屋掛彩燈：屋簷、左右欄杆
      var Y=2.38,bl=new T.Group(),n=0;function bulb(x,y,z){var w=THw(x,y,z),b=new T.Mesh(ball(.05,1),mats[(n++)%4]);b.position.copy(w);bl.add(b);}
      for(var bx=-1.3;bx<=1.31;bx+=.26)bulb(bx,Y+1.3,-.08);
      for(var bz=-1.25;bz<=1.36;bz+=.32)bulb(-1.89,Y+.66,bz);
      for(var bz2=-1.25;bz2<=.11;bz2+=.34)bulb(1.89,Y+.66,bz2);
      bake(bl);holAdd(bl);
      petHats(santaDraw);
      hol.tick.push(function(dt){mats.forEach(function(m,i){m.color.set(cols[i]);if(Math.sin(now*2.4+i*1.57)<-.25)m.color.multiplyScalar(.3);});if(hol.tree){var sr=hol.tree.star;sr.rotation.y+=dt*.9;sr.scale.setScalar(1+.08*Math.sin(now*4));}});
    },
    nye:function(){
      // 倒數：12/31 晚上 11:59:50 開始，天上出現大大的數字；0 點一到放一整排煙火
      var num=canvasSprite(256,256,function(){},5,5,false);num.visible=false;num.renderOrder=11;num.position.set(0,8.5,-2);holAdd(num);var shown='',boom=false;
      hol.tick.push(function(){var d=new Date(),txt='';
        if(d.getMonth()===11&&d.getDate()===31&&d.getHours()===23&&d.getMinutes()===59&&d.getSeconds()>=50)txt=String(60-d.getSeconds());
        else if(d.getMonth()===0&&d.getDate()===1&&d.getHours()===0&&d.getMinutes()===0&&d.getSeconds()<12){txt=String(d.getFullYear());if(!boom){boom=true;for(var i=0;i<10;i++)setTimeout(firework,i*220);}}
        num.visible=!!txt;if(txt&&txt!==shown){shown=txt;var c=num.material.map.image,x=c.getContext('2d');x.clearRect(0,0,256,256);x.font=(txt.length>2?'86':'150')+'px Huninn, "PingFang TC", sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=12;x.strokeStyle='#594C43';x.strokeText(txt,128,134);x.fillStyle='#FFE08A';x.fillText(txt,128,134);num.material.map.needsUpdate=true;}
        if(num.visible)num.scale.setScalar(5+.6*Math.sin(now*9));});
    },
    cny:function(){
      var red=bmat('#E5483C'),gold=bmat('#F6C343'),Y=2.38;
      // 樹屋陽台下掛一排紅燈籠
      [-1.45,-.5,.5,1.45].forEach(function(x,i){var top=THw(x,Y-.18,1.36),l=lantern([red,gold]);l.position.set(top.x,top.y-.55-(i%2)*.12,top.z);l.add(mesh(cyl(.006,.006,.36+(i%2)*.12,3),'#594C43',0,.33+(i%2)*.06,0));holAdd(l);});
      // 門口春聯、門上的福
      var tf=function(txt){return function(x,w,h){x.fillStyle='#D8392F';x.fillRect(0,0,w,h);x.strokeStyle='#F6C343';x.lineWidth=6;x.strokeRect(5,5,w-10,h-10);x.fillStyle='#2E2A2A';x.font='44px Huninn, "PingFang TC", sans-serif';x.textAlign='center';x.textBaseline='middle';for(var i=0;i<txt.length;i++)x.fillText(txt[i],w/2,(i+.5)*h/txt.length);};};
      [[.22,'花開富貴'],[1.02,'竹報平安']].forEach(function(c){var p=canvasPlane(64,300,.13,.66,tf(c[1])),w=THw(c[0],Y+.5,-.2);p.position.copy(w);p.rotation.y=TH_ROT;holAdd(p);});
      var fu=canvasPlane(128,128,.3,.3,function(x){x.translate(64,64);x.rotate(Math.PI/4);x.fillStyle='#D8392F';x.fillRect(-42,-42,84,84);x.strokeStyle='#F6C343';x.lineWidth=5;x.strokeRect(-38,-38,76,76);x.rotate(-Math.PI/4);x.fillStyle='#2E2A2A';x.font='58px Huninn, "PingFang TC", sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('福',0,3);});
      var fw=THw(.62,Y+.55,-.19);fu.position.copy(fw);fu.rotation.y=TH_ROT;holAdd(fu);
      // 花園裡三根燈籠柱
      for(var k=0;k<3;k++){var q=holSpot(.35,ringC([5.7,6.4,5.1],[FRONT-.15,FRONT+.45,FRONT-.7,FRONT+.95,FRONT-1.1]));if(!q)continue;var g=new T.Group();g.position.set(q.x,0,q.z);g.add(mesh(cyl(.04,.05,1.9,6),'#8E6A55',0,.95,0));g.add(mesh(new T.BoxGeometry(.5,.05,.05),'#8E6A55',.2,1.86,0));var l2=lantern([red,gold]);l2.position.set(.4,1.5,0);g.add(l2);g.add(mesh(cyl(.006,.006,.18,3),'#594C43',.4,1.77,0));g.rotation.y=k*1.3;bake(g);holAdd(g);}
      // 鞭炮：白天偶爾、晚上常常劈哩啪啦
      var crT=2;hol.tick.push(function(dt){crT-=dt;if(crT>0)return;crT=night>.5||phase==='eve'?1+Math.random()*1.6:4+Math.random()*5;
        var e=treeHome.entry,q=polar(5.4+Math.random()*1.4,FRONT+(Math.random()-.5)*1.6),x=Math.random()<.4?e.x+.6:q.x,z=Math.random()<.4?e.z+.6:q.z;
        for(var i=0;i<4;i++)setTimeout(function(){burst(x+(Math.random()-.5)*.5,.2,z+(Math.random()-.5)*.5,7,Math.random()<.5?'#E5483C':'#F6C343');},i*110);SND.sfx('pop');});
      hol.tick.push(function(){var g=.75+.25*Math.sin(now*3);red.color.set('#E5483C').multiplyScalar(night>.4?1.05:g*.25+.8);});
    },
    val:function(){
      [['#E8506A',FRONT-.2],['#F8A5C2',FRONT+.35]].forEach(function(c,i){var q=holSpot(.45,ringC([5.6,6.2,5.0],[c[1],c[1]+.3,c[1]-.3,c[1]+.6,c[1]-.6]));if(!q)return;
        var g=new T.Group();g.position.set(q.x,0,q.z);var hg=new T.ExtrudeGeometry(heartShape(.42),{depth:.16,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:2});hg.translate(0,0,-.08);hol.geos.push(hg);
        var h=mesh(hg,c[0],0,2.0+i*.25,0);g.add(h);g.add(mesh(cyl(.006,.006,1.6+i*.25,3),'#FFFFFF',0,(1.6+i*.25)/2,0));g.add(mesh(cyl(.06,.07,.1,6),'#8C6A55',0,.05,0));g.rotation.y=.45;holAdd(g);
        hol.tick.push(function(){h.position.y=2.0+i*.25+Math.sin(now*1.4+i)*.08;h.rotation.y=Math.sin(now*.8+i)*.35;h.rotation.z=Math.sin(now*1.1+i)*.06;});});
      floaters(34,heartTex,.38,['#FFFFFF'],true,8,6);
      if(!petalT)petalT=texDot(true);floaters(80,petalT,.2,['#E8506A','#F2A497','#F8C8D4','#C93B55'],false,9,6);
    },
    qixi:function(){
      floaters(20,heartTex,.32,['#FFFFFF'],true,8,6);
      // 銀河：天上一條淡淡的光帶，滿滿的小星星（晚上才看得到）
      var mw=canvasSprite(512,128,function(x,w,h){var g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(170,160,255,0)');g.addColorStop(.5,'rgba(215,205,255,.55)');g.addColorStop(1,'rgba(170,160,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);for(var i=0;i<420;i++){var y=h/2+(Math.random()+Math.random()+Math.random()-1.5)*h*.42;x.fillStyle='rgba(255,255,255,'+(.35+Math.random()*.65)+')';x.fillRect(Math.random()*w,y,Math.random()<.1?3:1.6,Math.random()<.1?3:1.6);}},230,46);
      mw.material.fog=false;var mp=polar(140,FRONT+Math.PI);mw.position.set(mp.x,34,mp.z);mw.material.rotation=.3;holAdd(mw);
      // 鵲橋：喜鵲在花園上空排成一座拱橋，兩端是牛郎星、織女星
      var tx=-Math.sin(FRONT),tz=Math.cos(FRONT),cx=-Math.cos(FRONT)*1.6,cz=-Math.sin(FRONT)*1.6,birds=[];
      for(var i=0;i<17;i++){var s=(i/16-.5)*9.5,b=canvasSprite(128,64,function(x){x.fillStyle='#2E2A2A';x.strokeStyle='#2E2A2A';x.lineWidth=3;x.beginPath();x.ellipse(64,36,20,10,0,0,6.29);x.fill();x.beginPath();x.moveTo(44,34);x.lineTo(8,30);x.lineTo(12,40);x.closePath();x.fill();x.beginPath();x.arc(88,30,9,0,6.29);x.fill();x.fillStyle='#F6C343';x.beginPath();x.moveTo(96,30);x.lineTo(106,32);x.lineTo(96,34);x.fill();x.fillStyle='#FFFFFF';x.beginPath();x.ellipse(64,40,12,5,0,0,6.29);x.fill();x.fillStyle='#3E4C78';x.beginPath();x.moveTo(52,30);x.quadraticCurveTo(60,2,78,6);x.quadraticCurveTo(72,22,74,30);x.closePath();x.fill();x.fillStyle='#FFFFFF';x.fillRect(60,16,8,6);},.75,.38);
        b.position.set(cx+tx*s,4.4+2.3*(1-Math.pow(s/4.75,2)),cz+tz*s);b.userData.ph=i*.7;holAdd(b);birds.push(b);}
      var stars2=[-1,1].map(function(sd,i){var s=canvasSprite(64,64,function(x){var g=x.createRadialGradient(32,32,0,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,i?'rgba(255,214,150,.9)':'rgba(180,215,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);},1,1);s.material.fog=false;var e=5.6;s.position.set(cx+tx*sd*e,4.3,cz+tz*sd*e);holAdd(s);return s;});
      hol.tick.push(function(){var v=Math.max(night,phase==='eve'?.35:0),show=v>.2;mw.visible=show;mw.material.opacity=v*(wx.w==='rain'||wx.w==='snow'?.25:1);
        birds.forEach(function(b){b.visible=show;b.scale.set(.75,.38*(.55+.45*Math.abs(Math.sin(now*6+b.userData.ph))),1);});
        stars2.forEach(function(s,i){s.visible=show;s.scale.setScalar(.9+.35*Math.abs(Math.sin(now*2.2+i*1.3)));});});
    },
    moon:function(){
      // 月餅野餐墊：傍晚、晚上學和綾會來坐著吃月餅賞月
      var q2=holSpot(1.05,aroundFront([5.3,5.9,6.5,4.9,7.0]))||holSpot(.85,aroundFront([5.3,5.9,6.5,4.9,7.0]));
      if(q2){var ry=Math.atan2(-q2.x,-q2.z),m=new T.Group();m.position.set(q2.x,0,q2.z);m.rotation.y=ry;
        m.add(mesh(new T.BoxGeometry(1.6,.03,1.2),'#F2D58A',0,.016,0));for(var s2=-1;s2<=1;s2++){m.add(mesh(new T.BoxGeometry(1.61,.035,.12),'#C8553D',0,.018,s2*.38));}
        m.add(mesh(cyl(.24,.24,.02,16),'#FFFCF6',-.05,.04,-.22));[[-.13,-.28],[.03,-.3],[-.1,-.13],[.06,-.15]].forEach(function(c){m.add(mesh(cyl(.075,.075,.05,12),'#D49A55',c[0],.075,c[1]));m.add(mesh(cyl(.058,.058,.008,12),'#E8BC80',c[0],.104,c[1]));});
        [[.42,-.28],[.56,-.12]].forEach(function(c){m.add(mesh(ball(.11,2),'#D7E06B',c[0],.11,c[1]));});
        m.add(mesh(ball(.09,2),'#FFFCF6',-.45,.1,-.3));var sp=mesh(cone(.025,.12,5),'#FFFCF6',-.36,.13,-.3);sp.rotation.z=-1.1;m.add(sp);[-.6,-.52].forEach(function(x){m.add(mesh(cyl(.035,.03,.05,8),'#FFFCF6',x,.05,-.12));});
        bake(m);holAdd(m);holPic={id:'moon',x:q2.x,z:q2.z,ry:ry};}
      // 兔子燈籠
      var white=bmat('#FFF7EF'),pink=bmat('#FFD3DD'),reye=bmat('#E2554A');
      for(var k=0;k<5;k++){var q=holSpot(.35,ringC([5.4,6.1,6.8],[FRONT+.2,FRONT-.4,FRONT+.7,FRONT-.85,FRONT+1.15,FRONT-1.25,FRONT+1.5,FRONT-1.6]));if(!q)continue;
        var g=new T.Group();g.position.set(q.x,0,q.z);g.rotation.y=.45+(k%2?.6:-.6);
        var bd=new T.Mesh(ball(.2,2),white);bd.scale.set(1.5,1,1);bd.position.y=.42;g.add(bd);var hd=new T.Mesh(ball(.14,2),white);hd.position.set(.28,.56,0);g.add(hd);
        [-.05,.05].forEach(function(z){var ear=new T.Mesh(ball(.05,1),pink);ear.scale.set(.9,3,.7);ear.position.set(.22,.78,z);ear.rotation.z=.35;g.add(ear);var ey=new T.Mesh(ball(.022,1),reye);ey.position.set(.39,.59,z*1.1);g.add(ey);});
        [-.15,.15].forEach(function(x){[-.13,.13].forEach(function(z){var wh=mesh(new T.TorusGeometry(.065,.02,5,10),'#8C6A55',x,.08,z);g.add(wh);});});
        g.add(mesh(cyl(.015,.015,.7,4),'#8C6A55',-.42,.62,0));g.children[g.children.length-1].rotation.z=.6;
        bake(g);holAdd(g);}
      hol.tick.push(function(){if(!moonDisc)return;var wet=wx.w==='rain'||wx.w==='snow';moonDisc.visible=(phase==='night'||phase==='eve')&&!wet;moonDisc.scale.set(36,36,1);moonDisc.material.color.set('#FFE6A6');});
    },
    hween:function(){
      var face=bmat('#3B2A1A');
      for(var k=0;k<6;k++){var q=holSpot(.4,ringC([5.4,6.2,6.9],[FRONT,FRONT+.45,FRONT-.45,FRONT+.9,FRONT-.9,FRONT+1.3,FRONT-1.3]));if(!q)continue;
        var g=new T.Group();g.position.set(q.x,0,q.z);g.rotation.y=.45+(Math.random()-.5)*.5;var sc=.8+(k%3)*.18;g.scale.setScalar(sc);
        g.add(mesh(ball(.27,2),'#F08A2C',0,.24,0));g.children[0].scale.set(1.25,.85,1.15);
        for(var l=0;l<6;l++){var a=l/6*6.28,lb=mesh(ball(.17,2),l%2?'#E9792A':'#F39A3E',Math.cos(a)*.17,.24,Math.sin(a)*.15);lb.scale.set(.85,1.2,.85);g.add(lb);}
        g.add(mesh(cyl(.03,.045,.14,6),'#6B8E3A',0,.5,0));
        var tri=new T.CircleGeometry(.07,3);hol.geos.push(tri);[-.1,.1].forEach(function(x){var e=new T.Mesh(tri,face);e.position.set(x,.3,.335);e.rotation.z=Math.PI/2;g.add(e);});
        var mo=new T.Shape();mo.moveTo(-.15,0);for(var t2=0;t2<=6;t2++){mo.lineTo(-.15+t2*.05,t2%2?-.04:0);}mo.lineTo(.15,-.02);mo.quadraticCurveTo(0,-.13,-.15,-.02);mo.closePath();var mg=new T.ShapeGeometry(mo);hol.geos.push(mg);var mm=new T.Mesh(mg,face);mm.position.set(0,.2,.34);g.add(mm);
        bake(g);holAdd(g);}
      // 蝙蝠：繞著樹屋和遊樂區飛
      var bats=[];for(var i=0;i<9;i++){var c0=i<6?treeHome.c:AWp(0,0),b=canvasSprite(128,64,function(x){x.fillStyle='#2E2A2A';x.beginPath();x.moveTo(64,40);x.quadraticCurveTo(44,10,8,18);x.quadraticCurveTo(22,26,18,36);x.quadraticCurveTo(30,30,36,40);x.quadraticCurveTo(46,34,52,44);x.closePath();x.fill();x.beginPath();x.moveTo(64,40);x.quadraticCurveTo(84,10,120,18);x.quadraticCurveTo(106,26,110,36);x.quadraticCurveTo(98,30,92,40);x.quadraticCurveTo(82,34,76,44);x.closePath();x.fill();x.beginPath();x.ellipse(64,40,9,11,0,0,6.29);x.fill();x.beginPath();x.moveTo(58,32);x.lineTo(56,22);x.lineTo(62,30);x.moveTo(70,32);x.lineTo(72,22);x.lineTo(66,30);x.fill();x.fillStyle='#FFD54A';x.fillRect(59,36,3,3);x.fillRect(67,36,3,3);},.6,.3);
        b.userData={c:c0,r:1.6+Math.random()*2,h:4+Math.random()*2,sp:(Math.random()<.5?-1:1)*(.5+Math.random()*.5),ph:Math.random()*6.28};holAdd(b);bats.push(b);}
      petHats(witchDraw);
      hol.tick.push(function(){bats.forEach(function(b){var u=b.userData,a=now*u.sp+u.ph;b.position.set(u.c.x+Math.cos(a)*u.r,u.h+Math.sin(now*1.7+u.ph)*.35,u.c.z+Math.sin(a)*u.r);b.scale.set(.6*(.35+.65*Math.abs(Math.sin(now*11+u.ph))),.3,1);});
        face.color.set('#3B2A1A').lerp(new T.Color('#FFC24A'),Math.max(night,phase==='eve'?.6:0));});
    }
  };

  /* ── 機車：精雕繪本風「學的 CB350 RS 紅色經典街車」與「綾的 EZZY 500 牛仔女孩小電動車」，停在樹屋底下；點了可一起沿外圈小路兜風 ── */
  var bikes=[],RIDE=null;
  function bikeWheel(g,z,R,opts){
    opts=opts||{};
    var w=new T.Group();w.position.set(0,R,z);
    // 厚實輪胎＋可選越野塊狀胎紋（CB350 RS 特色）
    var tr=opts.tube||.068;
    var tire=mesh(new T.TorusGeometry(R-tr,tr,10,26),opts.tire||'#353231');tire.rotation.y=Math.PI/2;w.add(tire);
    if(opts.knobby){
      for(var k=0;k<12;k++){
        var ka=k/12*Math.PI*2;
        var kb=mesh(new T.BoxGeometry(tr*1.55,.034,.068),'#2B2827',0,Math.sin(ka)*(R-.006),Math.cos(ka)*(R-.006));
        kb.rotation.x=-ka;w.add(kb);
      }
    }
    // 雙層輪框外環（EZZY 500 會有經典奶油白外圈＋珊瑚紅內圈）
    var rimR=R-tr*1.75;
    var outerRim=mesh(new T.TorusGeometry(rimR,.024,7,22),opts.rimOuter||'#C8CED6');outerRim.rotation.y=Math.PI/2;w.add(outerRim);
    var innerDisc=mesh(cyl(rimR-.018,rimR-.018,.045,18),opts.rimInner||'#3B3837');innerDisc.rotation.z=Math.PI/2;w.add(innerDisc);
    // 煞車碟盤＋金色卡鉗（右側）
    if(opts.disc){
      var dc=mesh(cyl(rimR*.64,rimR*.64,.014,16),'#D4D8DE',.058,0,0);dc.rotation.z=Math.PI/2;w.add(dc);
      var dcIn=mesh(cyl(rimR*.34,rimR*.34,.018,12),'#585452',.059,0,0);dcIn.rotation.z=Math.PI/2;w.add(dcIn);
    }
    // 五爪立體輻條
    var spN=opts.spokes||5;
    for(var i=0;i<spN;i++){
      var sp=mesh(new T.BoxGeometry(.032,rimR-.03,.032),opts.spokeCol||'#CFD4DC',0,(rimR-.03)/2,0);
      var pv=new T.Group();pv.rotation.x=i*(Math.PI*2/spN);pv.add(sp);w.add(pv);
    }
    // 輪軸中心蓋
    var hub=mesh(cyl(.058,.058,.125,12),opts.hub||'#DCE0E6');hub.rotation.z=Math.PI/2;w.add(hub);
    if(opts.cap){var cp=mesh(cyl(.032,.032,.138,10),opts.cap);cp.rotation.z=Math.PI/2;w.add(cp);}
    w.userData.dyn=true;g.add(w);return w;
  }
  function bikeRod(g,a,b,r,c){
    var d=new T.Vector3().subVectors(b,a),m=mesh(cyl(r,r,d.length(),7),c);
    m.position.copy(a).addScaledVector(d,.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
    g.add(m);return m;
  }
  // 學的 CB350 RS 油箱手繪材質（經典紅底＋白條紋＋暖高光＋黑色防滑膝靠＋銀色翅膀徽章）
  function cbTankMat(){
    var c=document.createElement('canvas');c.width=256;c.height=128;var x=c.getContext('2d');
    var gr=x.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#E74D40');gr.addColorStop(.5,'#D6362C');gr.addColorStop(1,'#B42720');
    x.fillStyle=gr;x.fillRect(0,0,256,128);
    // 頂部經典象牙白拉線
    x.fillStyle='#FFFCF6';x.fillRect(0,14,256,11);
    x.fillStyle='#F2B4A8';x.fillRect(0,27,256,4);
    // 兩側復古黑色橡膠防滑膝靠（對稱在左右側面 UV）
    [64,192].forEach(function(cx){
      x.fillStyle='#343130';rr(x,cx-28,62,56,34,12);x.fill();
      x.strokeStyle='#57524F';x.lineWidth=3;
      for(var k=-16;k<=16;k+=8){x.beginPath();x.moveTo(cx+k,68);x.lineTo(cx+k,90);x.stroke();}
      // 銀色經典圓徽章
      x.fillStyle='#E4E8EE';x.beginPath();x.arc(cx,45,10,0,Math.PI*2);x.fill();
      x.strokeStyle='#8E949C';x.lineWidth=2.5;x.stroke();
      x.fillStyle='#D6362C';x.beginPath();x.moveTo(cx-6,46);x.lineTo(cx+6,42);x.lineTo(cx+4,48);x.closePath();x.fill();
    });
    var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
    return new T.MeshToonMaterial({map:t,gradientMap:GM});
  }
  // 綾的 EZZY 500 牛仔女孩車身手繪材質（奶白底＋有機黑乳牛斑＋車線牛仔藍側板＋陽光黃條紋）
  function ezBodyMat(isShield){
    var c=document.createElement('canvas');c.width=256;c.height=128;var x=c.getContext('2d');
    x.fillStyle='#FFFCF6';x.fillRect(0,0,256,128);
    // 可愛的圓潤黑色乳牛斑點
    var spots=isShield
      ?[[54,84,18,13,.25],[204,76,17,13,-.2],[160,96,15,11,.15],[92,98,13,10,-.25]]
      :[[34,40,22,15,.2],[88,32,19,13,-.25],[152,36,24,15,.15],[216,42,20,14,-.2],[44,96,17,12,.1],[194,94,18,12,-.15],[124,98,16,11,.2]];
    x.fillStyle='#3A3635';
    spots.forEach(function(s){x.save();x.translate(s[0],s[1]);x.rotate(s[4]);x.beginPath();x.ellipse(0,0,s[2],s[3],0,0,Math.PI*2);x.fill();x.restore();});
    if(!isShield){
      // 兩側丹寧牛仔藍口袋飾板＋金色虛線車縫線
      [64,192].forEach(function(cx){
        x.fillStyle='#5B7FB5';rr(x,cx-38,58,76,34,11);x.fill();
        x.strokeStyle='#3E5B8A';x.lineWidth=2.5;x.stroke();
        x.strokeStyle='#F6C343';x.lineWidth=3;x.setLineDash([7,6]);
        x.beginPath();x.moveTo(cx-31,66);x.lineTo(cx+31,66);x.moveTo(cx-30,84);x.lineTo(cx+30,84);x.stroke();
        x.setLineDash([]);
      });
      // 貫穿車側的陽光黃細腰線
      x.fillStyle='#F6C343';x.fillRect(0,51,256,6);
    }else{
      // 前斜板：上半部保留乾淨奶白給大燈與小愛心，乳牛斑集中在下半與兩側，左右收邊細紅線
      x.fillStyle='#FFFCF6';x.fillRect(0,0,256,128);
      x.fillStyle='#3A3635';
      [[34,88,16,12,.2],[218,82,15,11,-.2],[86,104,14,9,.15],[174,102,13,9,-.15],[196,42,10,8,.2]].forEach(function(s){
        x.save();x.translate(s[0],s[1]);x.rotate(s[4]);x.beginPath();x.ellipse(0,0,s[2],s[3],0,0,Math.PI*2);x.fill();x.restore();
      });
      x.fillStyle='#D94B3B';x.fillRect(0,0,7,128);x.fillRect(249,0,7,128);
    }
    var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
    return new T.MeshToonMaterial({map:t,gradientMap:GM});
  }
  function bikeCB(){
    var g=new T.Group(),W=[],V=function(x,y,z){return new T.Vector3(x,y,z);};
    function bx(w,h,d,c,x,y,z){var m=mesh(new T.BoxGeometry(w,h,d),c,x,y,z);g.add(m);return m;}
    // 1. 前後塊狀越野胎＋五爪銀框＋煞車碟盤
    W.push(bikeWheel(g,-.68,.33,{knobby:true,disc:true,rimOuter:'#B8BEC6',rimInner:'#3B3837',spokeCol:'#C8CED6',hub:'#DCE0E6'}));
    W.push(bikeWheel(g,.72,.33,{knobby:true,disc:true,rimOuter:'#B8BEC6',rimInner:'#3B3837',spokeCol:'#C8CED6',hub:'#DCE0E6'}));
    // 2. 鋼管雙搖籃車架＋後搖臂＋雙槍紅彈簧後避震
    [-1,1].forEach(function(sd){
      bikeRod(g,V(sd*.11,.33,-.68),V(sd*.12,.45,-.12),.028,'#353231');
      bikeRod(g,V(sd*.1,.84,-.58),V(sd*.1,.86,.48),.026,'#353231');
      bikeRod(g,V(sd*.1,.86,.48),V(sd*.12,.38,.36),.024,'#353231');
      // 後避震器（黑筒身＋經典紅避震彈簧圈）
      var shA=V(sd*.14,.36,-.6),shB=V(sd*.13,.84,-.42);
      bikeRod(g,shA,shB,.024,'#353231');
      for(var sp0=0;sp0<5;sp0++){
        var u=(sp0+.8)/6.2,px=shA.x+(shB.x-shA.x)*u,py=shA.y+(shB.y-shA.y)*u,pz=shA.z+(shB.z-shA.z)*u;
        var coil=mesh(new T.TorusGeometry(.034,.009,5,10),'#E2554A',px,py,pz);coil.rotation.x=Math.PI/2-.32;g.add(coil);
      }
      // 腳踏與側腳架（左側）
      bx(.14,.028,.045,'#4B4745',sd*.22,.36,-.08);
    });
    bikeRod(g,V(-.12,.34,-.18),V(-.24,.04,-.24),.016,'#353231');
    // 3. 空冷單缸黑引擎＋6 層銀色散熱鰭片＋拋光圓離合器外蓋
    bx(.3,.34,.38,'#3E3B39',0,.54,.12);
    for(var f=0;f<6;f++)bx(.36,.018,.42,'#CDD2D8',0,.42+f*.052,.12);
    var clC=mesh(cyl(.115,.115,.08,14),'#D6DADF',.16,.44,.04);clC.rotation.z=Math.PI/2;g.add(clC);
    var clC2=mesh(cyl(.085,.085,.09,12),'#B5BBC4',.165,.44,.04);clC2.rotation.z=Math.PI/2;g.add(clC2);
    // 兩側霧黑側蓋＋銀色飾釘
    bx(.28,.24,.34,'#363332',0,.73,-.24);
    [-1,1].forEach(function(sd){g.add(mesh(ball(.024,1),'#D6DADF',sd*.145,.75,-.24));});
    // 4. 經典水滴形紅色油箱（手繪白拉線、防滑膝靠、銀徽章）＋銀色復古油箱蓋（使用球面貼圖讓左右對稱超清晰！）
    var tk=new T.Mesh(new T.SphereGeometry(.32,24,16),cbTankMat());tk.position.set(0,.99,.22);tk.rotation.y=Math.PI/2;tk.scale.set(1.22,.54,.66);tk.castShadow=true;tk.receiveShadow=true;g.add(tk);
    g.add(mesh(cyl(.055,.06,.035,12),'#DCE0E6',0,1.16,.3));
    // 5. 毛毛蟲橫紋復古棕色皮革坐墊＋後扶手架
    var seatBase=mesh(ball(.24,2),'#5B4636',0,.92,-.34);seatBase.scale.set(.74,.32,1.58);g.add(seatBase);
    for(var rb=0;rb<5;rb++){
      var rib=mesh(cyl(.042,.042,.29,8),'#6E5542',0,.965,-.12-rb*.11);rib.rotation.z=Math.PI/2;g.add(rib);
    }
    var grab=mesh(new T.TorusGeometry(.16,.018,6,14,Math.PI),'#353231',0,.9,-.68);grab.rotation.x=Math.PI/2;grab.rotation.z=Math.PI;g.add(grab);
    // 6. 曲線彎管鍍鉻上揚排氣管（TubeGeometry 從引擎前彎下再上揚至尾部消音筒！）
    var exCurve=new T.CatmullRomCurve3([V(.12,.56,.32),V(.2,.32,.36),V(.2,.28,.02),V(.21,.34,-.42),V(.22,.5,-.76)]);
    g.add(mesh(new T.TubeGeometry(exCurve,22,.038,8,false),'#D8DCE2'));
    var mf=mesh(cyl(.068,.052,.44,12),'#D8DCE2',.225,.48,-.68);mf.rotation.x=Math.PI/2-.42;g.add(mf);
    var mfTip=mesh(cyl(.048,.048,.04,10),'#2C2928',.225,.57,-.87);mfTip.rotation.x=Math.PI/2-.42;g.add(mfTip);
    var heatSh=mesh(new T.BoxGeometry(.025,.055,.32),'#383534',.265,.34,-.22);heatSh.rotation.x=-.15;g.add(heatSh);
    // 7. 雙管前叉＋經典黑色防塵套（Fork Gaiters）＋上下三角台
    [-1,1].forEach(function(sd){
      bikeRod(g,V(sd*.095,.33,.72),V(sd*.095,1.1,.49),.026,'#D4D8DE');
      // 橡膠波紋防塵套
      for(var gt=0;gt<5;gt++){
        var gu=.34+gt*.06,gy=.33+.77*gu,gz=.72-.23*gu;
        var gr0=mesh(new T.TorusGeometry(.034,.012,5,10),'#2E2B2A',sd*.095,gy,gz);gr0.rotation.x=Math.PI/2-.3;g.add(gr0);
      }
    });
    bx(.24,.045,.09,'#353231',0,1.08,.5);bx(.24,.04,.08,'#353231',0,.86,.57);
    // 8. 經典鍍鉻大圓頭燈（夜晚微發暖光！）＋左右復古小橘方向燈＋單圓鍍鉻儀表板
    var hlCup=mesh(ball(.14,2),'#353231',0,1.04,.74);hlCup.scale.set(1,1,.85);g.add(hlCup);
    var hlRim=mesh(new T.TorusGeometry(.132,.024,8,18),'#E2E6EC',0,1.04,.82);g.add(hlRim);
    var hlGlow=glowMat('#FFF4C2','#FFE88A');
    var hlLens=new T.Mesh(cyl(.118,.118,.025,16),hlGlow);hlLens.position.set(0,1.04,.83);hlLens.rotation.x=Math.PI/2;g.add(hlLens);
    var hlSpot=new T.Mesh(ball(.032,1),new T.MeshBasicMaterial({color:'#FFFFFF'}));hlSpot.position.set(.035,1.07,.85);g.add(hlSpot);
    // 圓形鍍鉻儀表板
    var gauge=mesh(cyl(.068,.062,.055,14),'#D8DCE2',.05,1.19,.63);gauge.rotation.x=.55;g.add(gauge);
    var gFace=mesh(cyl(.054,.054,.01,12),'#FFFCF6',.05,1.215,.615);gFace.rotation.x=.55;g.add(gFace);
    // 前後小圓橘方向燈
    [-1,1].forEach(function(sd){
      var ts0=mesh(cyl(.012,.012,.08,5),'#353231',sd*.17,1.02,.73);ts0.rotation.z=Math.PI/2;g.add(ts0);
      g.add(mesh(ball(.034,1),'#F4A938',sd*.22,1.02,.73));
      g.add(mesh(ball(.028,1),'#F4A938',sd*.14,.86,-.8));
    });
    // 9. 寬街車手把＋橡膠握把＋煞車拉桿＋左右圓形鍍鉻後照鏡
    var hb=mesh(cyl(.022,.022,.64,8),'#353231',0,1.18,.52);hb.rotation.z=Math.PI/2;g.add(hb);
    [-1,1].forEach(function(sd){
      var gp=mesh(cyl(.03,.03,.15,8),'#282524',sd*.28,1.18,.52);gp.rotation.z=Math.PI/2;g.add(gp);
      var lv=mesh(cyl(.01,.01,.11,5),'#D8DCE2',sd*.24,1.16,.57);lv.rotation.z=Math.PI/2;lv.rotation.y=sd*-.22;g.add(lv);
      bikeRod(g,V(sd*.2,1.19,.52),V(sd*.29,1.36,.51),.012,'#353231');
      var mr=mesh(cyl(.068,.068,.024,14),'#DCE0E6',sd*.3,1.39,.51);mr.rotation.x=Math.PI/2;g.add(mr);
      var mrG=mesh(cyl(.056,.056,.01,12),'#A8D3E6',sd*.3,1.39,.495);mrG.rotation.x=Math.PI/2;g.add(mrG);
    });
    // 10. 紅色前擋泥板＋霧黑短後擋泥板＋發光圓尾燈＋可愛小車牌
    var ff=mesh(new T.TorusGeometry(.375,.046,7,14,Math.PI*.68),'#D8392F',0,.33,.72);ff.rotation.y=Math.PI/2;ff.rotation.x=.22;g.add(ff);
    var rf=mesh(new T.TorusGeometry(.375,.042,7,14,Math.PI*.56),'#353231',0,.33,-.68);rf.rotation.y=Math.PI/2;rf.rotation.x=-.92;g.add(rf);
    var tlMat=glowMat('#E2554A','#FF5C4D');
    var tailL=new T.Mesh(new T.BoxGeometry(.15,.065,.06),tlMat);tailL.position.set(0,.88,-.82);g.add(tailL);
    var plate=mesh(new T.BoxGeometry(.16,.1,.016),'#FFFCF6',0,.76,-.88);plate.rotation.x=.3;g.add(plate);
    var hit0=new T.Mesh(new T.BoxGeometry(.75,1.45,1.95),hitMat);hit0.position.y=.72;hit0.visible=false;g.add(hit0);
    bake(g);return {g:g,W:W,hit:hit0,seat:new T.Vector3(0,.68,-.28),R:.33};
  }
  function bikeEZ(){
    var g=new T.Group(),W=[],V=function(x,y,z){return new T.Vector3(x,y,z);};
    function bx(w,h,d,c,x,y,z){var m=mesh(new T.BoxGeometry(w,h,d),c,x,y,z);g.add(m);return m;}
    // 1. 經典奶白外圈＋珊瑚紅輪轂＋五爪白輻條＋金黃中心蓋小輪胎
    W.push(bikeWheel(g,-.56,.25,{tube:.058,disc:true,rimOuter:'#FFFCF6',rimInner:'#E2554A',spokeCol:'#FFFCF6',hub:'#E2554A',cap:'#F6C343'}));
    W.push(bikeWheel(g,.62,.25,{tube:.058,disc:true,rimOuter:'#FFFCF6',rimInner:'#E2554A',spokeCol:'#FFFCF6',hub:'#E2554A',cap:'#F6C343'}));
    // 2. 圓滾滾手繪乳牛斑＋車縫牛仔藍側板＋陽光黃條紋車身（球面貼圖左右完全對稱！）
    var bd=new T.Mesh(new T.SphereGeometry(.42,24,16),ezBodyMat(false));bd.position.set(0,.58,-.28);bd.rotation.y=Math.PI/2;bd.scale.set(1.18,.56,.68);bd.castShadow=true;bd.receiveShadow=true;g.add(bd);
    // 兩側立體牛仔藍口袋微凸飾條＋銀色小鉚釘
    [-1,1].forEach(function(sd){
      var pk=mesh(new T.BoxGeometry(.032,.14,.42),'#5B7FB5',sd*.27,.53,-.28);pk.rotation.x=-.04;g.add(pk);
      g.add(mesh(ball(.016,0),'#F6C343',sd*.29,.57,-.12));g.add(mesh(ball(.016,0),'#F6C343',sd*.29,.57,-.44));
    });
    // 3. 澎澎珊瑚紅坐墊＋柔和蜜桃粉滾邊縫線
    var se=mesh(ball(.26,2),'#D94B3B',0,.83,-.31);se.scale.set(.92,.3,1.52);g.add(se);
    var sePipe=mesh(new T.TorusGeometry(.21,.015,6,18),'#F5ADA0',0,.815,-.31);sePipe.rotation.x=Math.PI/2;sePipe.scale.set(1.06,1.76,1);g.add(sePipe);
    // 4. 寬大止滑平踏板＋側腳架
    bx(.34,.055,.52,'#383534',0,.29,.22);
    for(var fp=0;fp<4;fp++)bx(.28,.014,.03,'#524E4C',0,.32,.04+fp*.12);
    bikeRod(g,V(-.15,.26,.04),V(-.24,.04,-.06),.015,'#383534');
    // 5. EZZY 500 俐落收腰前斜板（上寬下收弧面＋兩側細紅飾條＋胸前立體小紅愛心＋置物掛勾）
    var shG=new T.Group();shG.position.set(0,.71,.52);shG.rotation.x=-.22;g.add(shG);
    var shMat=ezBodyMat(true);
    var shBody=new T.Mesh(new T.CylinderGeometry(.21,.155,.5,22),shMat);shBody.scale.set(1.06,1,.46);shBody.castShadow=true;shBody.receiveShadow=true;shG.add(shBody);
    // 斜板頂端柔和圓潤收口（不突兀、無紅耳罩）
    var shTop=mesh(new T.SphereGeometry(.205,20,12),'#FFFCF6',0,.245,0);shTop.scale.set(1.04,.34,.45);shG.add(shTop);
    // 前斜板左右兩條俐落珊瑚紅細滾邊
    [-1,1].forEach(function(sd){
      var trim=mesh(cyl(.012,.01,.48,6),'#D94B3B',sd*.195,0,.028);trim.rotation.z=sd*-.1;shG.add(trim);
    });
    // Gogoro 經典嵌入式橫向膠囊 LED 頭燈（乾淨鑲在斜板上緣，亮暖白光環＋深色反光燈杯）
    var hlFrame=mesh(new T.BoxGeometry(.16,.09,.04),'#464240',0,.145,.082);shG.add(hlFrame);
    [-.08,.08].forEach(function(hx){var hc=mesh(cyl(.045,.045,.04,12),'#464240',hx,.145,.082);hc.rotation.x=Math.PI/2;shG.add(hc);});
    var ezGlow=glowMat('#FFF6C8','#FFE98A');
    var hlBar=new T.Mesh(new T.BoxGeometry(.14,.064,.024),ezGlow);hlBar.position.set(0,.145,.096);shG.add(hlBar);
    [-.07,.07].forEach(function(hx){var hlc=new T.Mesh(cyl(.032,.032,.024,12),ezGlow);hlc.position.set(hx,.145,.096);hlc.rotation.x=Math.PI/2;shG.add(hlc);});
    var hlCore=mesh(new T.BoxGeometry(.095,.034,.014),'#595552',0,.145,.106);shG.add(hlCore);
    // 胸前立體小紅愛心飾章（清晰貼在頭燈下方偏右側）
    var hG=new T.Group();hG.position.set(.075,.01,.095);hG.scale.setScalar(.95);
    hG.add(mesh(ball(.028,1),'#E2554A',-.02,.012,0));hG.add(mesh(ball(.028,1),'#E2554A',.02,.012,0));
    var hTip=mesh(cone(.04,.058,4),'#E2554A',0,-.02,0);hTip.rotation.x=Math.PI;hTip.scale.set(1.1,1,.6);hG.add(hTip);shG.add(hG);
    // 斜板背面（面向騎士）小置物掛勾
    shG.add(mesh(new T.TorusGeometry(.028,.009,5,10,Math.PI*1.3),'#D94B3B',0,.04,-.095));
    // 6. 雙管銀色前叉＋奶油白圓潤前擋泥板（含陽光黃細線）
    [-1,1].forEach(function(sd){bikeRod(g,V(sd*.06,.25,.62),V(sd*.06,.56,.55),.02,'#AEB5BE');});
    var ff=mesh(new T.TorusGeometry(.275,.04,7,14,Math.PI*.66),'#FFFCF6',0,.25,.62);ff.rotation.y=Math.PI/2;ff.rotation.x=.22;g.add(ff);
    var ffY=mesh(new T.TorusGeometry(.287,.012,5,14,Math.PI*.58),'#F6C343',0,.25,.62);ffY.rotation.y=Math.PI/2;ffY.rotation.x=.24;g.add(ffY);
    // 7. 獨立俐落的 EZZY 龍頭頸管＋膠囊流線龍頭罩＋嵌入式數位小儀表
    bikeRod(g,V(0,.93,.48),V(0,1.06,.45),.032,'#383534');
    var hdCowl=mesh(cyl(.058,.058,.24,14),'#FFFCF6',0,1.07,.46);hdCowl.rotation.z=Math.PI/2;hdCowl.scale.set(1,1,1.18);g.add(hdCowl);
    [-.12,.12].forEach(function(cx){var cap=mesh(ball(.058,2),'#FFFCF6',cx,1.07,.46);cap.scale.set(.85,1,1.18);g.add(cap);});
    // 龍頭前緣一抹細緻的珊瑚紅眉線＋上方小透明燻黑風鏡片
    var brow=mesh(new T.BoxGeometry(.2,.018,.02),'#D94B3B',0,1.075,.525);g.add(brow);
    var visor=new T.Mesh(new T.BoxGeometry(.22,.055,.016),new T.MeshToonMaterial({color:'#464240',gradientMap:GM,transparent:true,opacity:.78}));
    visor.position.set(0,1.135,.505);visor.rotation.x=-.35;g.add(visor);
    // 內嵌天藍數位儀表螢幕（面向騎士）
    var dash=mesh(new T.BoxGeometry(.13,.02,.075),'#353231',0,1.12,.44);dash.rotation.x=.38;g.add(dash);
    var dashS=new T.Mesh(new T.BoxGeometry(.1,.012,.052),glowMat('#8AD4EE','#7FE2FF'));dashS.position.set(0,1.13,.435);dashS.rotation.x=.38;g.add(dashS);
    // 8. 把手＋焦糖棕握把＋銀色煞車拉桿＋左右圓形鍍鉻後照鏡
    var hb=mesh(cyl(.02,.02,.52,8),'#383534',0,1.07,.45);hb.rotation.z=Math.PI/2;g.add(hb);
    [-1,1].forEach(function(sd){
      var gp=mesh(cyl(.028,.028,.13,8),'#8E5B3E',sd*.23,1.07,.45);gp.rotation.z=Math.PI/2;g.add(gp);
      var lv=mesh(cyl(.009,.009,.1,5),'#DCE0E6',sd*.2,1.055,.5);lv.rotation.z=Math.PI/2;lv.rotation.y=sd*-.2;g.add(lv);
      bikeRod(g,V(sd*.15,1.09,.45),V(sd*.23,1.25,.44),.011,'#383534');
      var mr=mesh(cyl(.06,.06,.02,14),'#DCE0E6',sd*.24,1.28,.44);mr.rotation.x=Math.PI/2;g.add(mr);
      var mrG=mesh(cyl(.048,.048,.01,12),'#A8D3E6',sd*.24,1.28,.428);mrG.rotation.x=Math.PI/2;g.add(mrG);
    });
    // 9. 銀色小後貨架＋雙圈編織牛仔套索繩圈＋發光珊瑚紅尾燈＋可愛迷你車牌
    [-1,1].forEach(function(sd){
      bikeRod(g,V(sd*.13,.81,-.62),V(sd*.13,.88,-.8),.016,'#B6BDC6');
      bikeRod(g,V(sd*.13,.88,-.8),V(sd*.13,.88,-.64),.016,'#B6BDC6');
    });
    bikeRod(g,V(-.13,.88,-.8),V(.13,.88,-.8),.018,'#B6BDC6');
    var rope1=mesh(new T.TorusGeometry(.105,.022,6,16),'#C9A47A',0,.915,-.73);rope1.rotation.x=Math.PI/2;g.add(rope1);
    var rope2=mesh(new T.TorusGeometry(.072,.018,6,14),'#DFC098',0,.94,-.73);rope2.rotation.x=Math.PI/2;g.add(rope2);
    var ezTail=new T.Mesh(new T.BoxGeometry(.16,.075,.055),glowMat('#E2554A','#FF5C4D'));ezTail.position.set(0,.73,-.77);g.add(ezTail);
    [-1,1].forEach(function(sd){g.add(mesh(ball(.024,1),'#F6C343',sd*.12,.73,-.76));});
    var ezPlate=mesh(new T.BoxGeometry(.15,.095,.016),'#FFFCF6',0,.58,-.81);ezPlate.rotation.x=.22;g.add(ezPlate);
    var hit0=new T.Mesh(new T.BoxGeometry(.72,1.35,1.68),hitMat);hit0.position.y=.68;hit0.visible=false;g.add(hit0);
    bake(g);return {g:g,W:W,hit:hit0,seat:new T.Vector3(0,.6,-.32),R:.25};
  }
  /* 車庫：兩台車並排停在樹屋平台底下，車頭朝前（陽台那邊）。座位上的人頭會碰到平台，所以先牽出來再騎、回來在門口下車再牽進去 */
  var GZ=.6,EZ=5.2,LM=4.2,LANE={syue:{x:-.75,sd:-1,fz:3.1},ling:{x:.75,sd:1,fz:3.6}};
  function L2W(x,z){var c=treeHome.c,cs=Math.cos(TH_ROT),sn=Math.sin(TH_ROT);return {x:c.x+x*cs+z*sn,z:c.z-x*sn+z*cs};}
  function W2L(x,z){var c=treeHome.c,cs=Math.cos(TH_ROT),sn=Math.sin(TH_ROT),dx=x-c.x,dz=z-c.z;return {x:dx*cs-dz*sn,z:dx*sn+dz*cs};}
  function addBikes(){
    if(!treeHome)return;
    // 地上就是草皮，平台底下吊一顆小燈
    var pad=new T.Group(),c0=L2W(0,.65);pad.position.set(c0.x,0,c0.z);pad.rotation.y=TH_ROT;scene.add(pad);
    pad.add(mesh(cyl(.01,.01,.3,4),'#594C43',0,2.14,.55));var bulb=new T.Mesh(ball(.07,1),new T.MeshBasicMaterial({color:'#FFE7A2'}));bulb.position.set(0,1.96,.55);pad.add(bulb);pad.add(mesh(cone(.12,.1,8),'#594C43',0,2.03,.55));
    bake(pad);
    [['syue',bikeCB()],['ling',bikeEZ()]].forEach(function(b){var L=LANE[b[0]],q=L2W(L.x,GZ),face=TH_ROT;
      b[1].g.position.set(q.x,0,q.z);b[1].g.rotation.y=face;b[1].g.userData.dyn=true;scene.add(b[1].g);b[1].hit.userData={bike:b[0]};
      bikes.push({k:b[0],o:b[1],g:b[1].g,L:L,park:{x:q.x,z:q.z,face:face},rider:null,s:0,path:null,ph:null});});
  }
  function bikeOf(k){return bikes.filter(function(b){return b.k===k;})[0];}
  function nearBike(x,z,r){for(var i=0;i<bikes.length;i++)if(Math.hypot(bikes[i].park.x-x,bikes[i].park.z-z)<r)return true;return false;}
  // 車道：車庫門口往前那一段，不能擺裝飾
  function nearDrive(x,z,r){if(!bikes.length)return false;for(var i=0;i<bikes.length;i++){var L=bikes[i].L;if(segDist(x,z,L2W(L.x,GZ),L2W(L.x,EZ+1.4))<r)return true;}return false;}
  // 站在車子旁邊（牽車、等出發）的位置
  function bikeSide(b,z){return L2W(b.L.x+b.L.sd*.55,z+.25);}
  // 外圈小路經過樹屋後面（盪鞦韆）和遊樂區後面那兩段，騎車往外繞一點：[方向, 平的那段半寬, 到哪裡收回來, 往外多少]
  var RIDE_BUMP=[[TH_A,.16,.5,.45],[AREA_A,.3,.56,.45]];
  function ringR(a){var h=0;RIDE_BUMP.forEach(function(B){var d=Math.abs(angDiff(a,B[0]));h=Math.max(h,d<=B[1]?B[3]:d<B[2]?B[3]*Math.pow(Math.cos(Math.PI/2*(d-B[1])/(B[2]-B[1])),2):0);});return RINGW+h;}
  // 外圈小路（往外讓過的）上面、樹屋座標 z 剛好等於 z 的那個方向
  function ringAtZb(z){var a=ringAtZ(z);for(var k=0;k<4;k++){var w=polar(ringR(a),a),l=W2L(w.x,w.z);a+=(l.z-z)/ringR(a);}return a;}
  function ringAtZ(z){var l=TH_R-Math.sqrt(RINGW*RINGW-z*z),w=L2W(l,z);return Math.atan2(w.z,w.x);}
  // 兜風路線：牽出來的地方順著車頭往前，慢慢併進外圈小路，順時針繞一圈，從樹屋後面繞回來，再慢慢彎回自己的車道停在門口
  function ridePath(b){var L=b.L,sm=function(u){return u*u*u*(u*(u*6-15)+10);},a0=ringAtZb(L.fz),a1=ringAtZb(EZ)-Math.PI*2,tot=a0-a1,N=Math.ceil(tot/.02),P=[];
    for(var i=0;i<=N;i++){var a=a0-tot*i/N,w=polar(ringR(a),a),l=W2L(w.x,w.z);
      if(a0-a<1.2&&l.x<TH_R&&l.z<L.fz+LM){var u=Math.max(0,Math.min(1,(l.z-L.fz)/LM));l.x=L.x+(l.x-L.x)*sm(u);}
      else if(a-a1<1.4&&l.x<TH_R&&l.z>1.7){var u2=Math.max(0,Math.min(1,(l.z-1.7)/(EZ-1.7)));l.x=l.x+(L.x-l.x)*sm(u2);}
      if(i===0)l={x:L.x,z:L.fz};if(i===N)l={x:L.x,z:EZ};var q=L2W(l.x,l.z);P.push(new T.Vector3(q.x,0,q.z));}
    var c=new T.CatmullRomCurve3(P,false,'centripetal');c.arcLengthDivisions=1200;return {c:c,len:c.getLength()};}
  var _tg=null,_pt=null;
  function pathAt(pa,s){if(!_tg){_tg=new T.Vector3();_pt=new T.Vector3();}var u=Math.max(0,Math.min(1,s/pa.len));pa.c.getPointAt(u,_pt);pa.c.getTangentAt(u,_tg);return {x:_pt.x,z:_pt.z,face:Math.atan2(_tg.x,_tg.z)};}
  function rideOK(){return bikes.length&&wx.w!=='rain'&&wx.w!=='snow';}
  // 開始兜風：有空的人走到車庫裡自己的車旁邊，到齊（或等太久）就出發
  // force：是按了「一起去兜風」，正在做別的事（拍照、澆水、玩遊樂設施）也先放下；自己想去的就只找有空的人
  function resetRides(){
    if(!bikes.length)return;
    bikes.forEach(function(b){
      laneAt(b,GZ);b.spd=0;b.lean=0;b.v=0;b.s=0;b.path=null;b.ph=null;b.hold=false;
      if(b.rider){var p=b.rider;b.rider=null;p.goBike=null;p.b.rotation.set(0,0,0);p.b.position.y=0;p.state='idle';p.timer=1.5;}
    });
    people.forEach(function(p){if(p.goBike||p.state==='ride'||p.state==='push'||p.state==='mount'){p.goBike=null;p.b.rotation.set(0,0,0);p.b.position.y=0;p.state='idle';p.timer=1.5;}});
    RIDE=null;
  }
  function departByBike(){
    if(!bikes.length||activeWorld!=='home')return false;
    resetRides();
    clearFollowUI();
    people.forEach(function(p){
      if(p.state==='act'||p.goAct)endAct(p);
      if(p.land)leaveLand(p);
      if(p.seat>=0&&treeHome&&treeHome.occ[p.seat]===p)treeHome.occ[p.seat]=null;
      p.seat=-1;p.toTree=false;strollEnd(p);p.goPic=null;p.goWater=null;p.tp=null;p.with=null;p.via=[];p.stay=0;
      var b=bikeOf(p.k);if(!b)return;
      b.rider=p;p.goBike=b;b.path=ridePath(b);b.ph='ride';b.s=p.k==='ling'?.7:0;b.v=1.8;b.spd=1.8;b.lean=0;b.hold=false;
      var q=pathAt(b.path,b.s);
      b.g.position.set(q.x,bridgeY(q.x,q.z),q.z);b.g.rotation.set(0,q.face,0);
      p.state='ride';ridePose(p);
      if(p.actor)p.actor.pose();
    });
    RIDE={t:0,go:true,departing:true};
    var b0=bikes[0];if(b0)hearts(b0.g.position.x,1.9,b0.g.position.z,3);
    follow='ling';rgoal=8.6;egoal=.34;agoal=null;idleAt=Date.now()+1e9;
    return true;
  }
  function departByBoat(){
    var im=worldMods.island;
    if(activeWorld!=='island'||!im||!im.departByBoat)return false;
    clearFollowUI();
    im.departByBoat(people,pets);
    follow='ling';rgoal=12.6;egoal=.36;agoal=null;idleAt=Date.now()+1e9;
    return true;
  }
  function startRide(force){
    if(!bikes.length||RIDE)return [];var who=[];
    people.forEach(function(p){if(p.land||p.toTree||TREE_STATES[p.state])return;
      if(force&&!freeP(p)){if(p.state==='act'||p.goAct)endAct(p);if(p.state==='play'){p.state='idle';p.timer=1;p.with=null;}strollEnd(p);p.goPic=null;p.goWater=null;p.tp=null;if(p.state==='pic'||p.state==='water'||p.state==='tplay'){p.state='idle';p.timer=1;}}
      if(!freeP(p)||!force&&p.state==='walk'&&p.via&&p.via.length>3)return;var b=bikeOf(p.k);if(!b)return;strollEnd(p);
      var q=bikeSide(b,GZ);p.with=null;p.goPic=null;p.via=[];p.ta=Math.atan2(q.z,q.x);p.tr=Math.hypot(q.x,q.z);p.goBike=b;p.state='walk';b.rider=p;who.push(p.k);});
    if(who.length)RIDE={t:0,go:false};return who;
  }
  // 牽車：沿自己的車道直直往前（出車庫）或往後（進車庫）
  function laneAt(b,z){var q=L2W(b.L.x,z);b.g.position.set(q.x,0,q.z);b.g.rotation.set(0,b.park.face,0);}
  function tickRides(dt){
    bikes.forEach(function(b){b.o.W.forEach(function(w){w.rotation.x+=(b.spd||0)*dt/b.o.R;});});
    if(!RIDE)return;RIDE.t+=dt;
    var rs=bikes.filter(function(b){return b.rider;});
    if(!RIDE.go){var ready=rs.filter(function(b){return b.rider.state==='mount';});
      if(ready.length&&(ready.length===rs.length||RIDE.t>25)){rs.forEach(function(b){if(b.rider.state!=='mount'){var p=b.rider;p.goBike=null;b.rider=null;if(p.state==='walk'){p.state='idle';p.timer=1;}return;}b.ph='out';b.s=0;b.v=0;b.lean=0;b.rider.state='push';});RIDE.go=true;SND.sfx('swish');}
      return;}
    // 前面那台（綾，靠裡面的車道）先走，學等她騎出去一段再跟上
    var lead=bikes.filter(function(b){return b.rider&&b.k==='ling';})[0],done=true;
    bikes.forEach(function(b){var p=b.rider;if(!p)return;
      if(b.ph==='out'){var D=b.L.fz-GZ,v=.85*Math.max(.3,Math.min(1,(b.s+.25)/.6,(D-b.s)/.7+.2));b.spd=v;b.s+=v*dt;done=false;
        if(b.s>=D){laneAt(b,b.L.fz);b.spd=0;b.ph='ride';b.path=ridePath(b);b.s=0;b.v=0;b.hold=b!==lead&&!!lead;p.state='ride';}else laneAt(b,GZ+b.s);}
      else if(b.ph==='ride'){done=false;if(b.hold){if(!lead.rider||lead.ph==='ride'&&lead.s>2.8||lead.ph==='in'||lead.ph==='done')b.hold=false;else{b.spd=0;ridePose(p);return;}}
        var left=b.path.len-b.s,ah=pathAt(b.path,b.s+1.2).face,tn=Math.abs(angDiff(ah,pathAt(b.path,b.s).face)),vt=2.8*Math.max(.3,Math.min(1,left/3.5,1.25-tn*1.1));b.v=b.v||0;b.v+=Math.max(-dt*1.6,Math.min(dt*1.3,vt-b.v));var v2=b.v;b.spd=v2;b.s+=v2*dt;
        if(b.s<b.path.len){var q=pathAt(b.path,b.s);if(left<1)q.face=b.park.face+angDiff(q.face,b.park.face)*Math.max(0,left);else if(b.s<1)q.face=b.park.face+angDiff(q.face,b.park.face)*b.s;var yaw=angDiff(q.face,b.g.rotation.y)/Math.max(dt,1e-3),tl=-Math.max(-.2,Math.min(.2,yaw*v2*.12));
          b.lean=(b.lean||0)+(tl-(b.lean||0))*Math.min(1,dt*3);b.g.position.set(q.x,bridgeY(q.x,q.z),q.z);b.g.rotation.set(0,q.face,b.lean);}
        else{laneAt(b,EZ);b.spd=0;b.lean=0;b.path=null;b.ph='in';b.s=0;p.state='push';}}
      else if(b.ph==='in'){var D2=EZ-GZ,v3=.8*Math.max(.3,Math.min(1,(b.s+.25)/.6,(D2-b.s)/.7+.2));b.spd=-v3;b.s+=v3*dt;
        if(b.s>=D2){laneAt(b,GZ);b.spd=0;b.ph='done';}else{laneAt(b,EZ-b.s);done=false;}}
      // 車子這一格動完馬上把人放好，人才不會落後車子一格
      if(p.state==='ride')ridePose(p);else if(p.state==='push')pushPose(p);});
    if(done){var mid={x:0,z:0},n=0;bikes.forEach(function(b){var p=b.rider;if(!p)return;b.rider=null;b.path=null;b.ph=null;p.goBike=null;var q=bikeSide(b,GZ);p.ang=Math.atan2(q.z,q.x);p.r=Math.hypot(q.x,q.z);p.state='idle';p.timer=2;p.face=b.park.face+b.L.sd*Math.PI/2;mid.x+=q.x;mid.z+=q.z;n++;});
      if(n)hearts(mid.x/n,1.7,mid.z/n,3);RIDE=null;if(hooks.rideEnd)hooks.rideEnd();}
  }
  function ridePose(p){var b=p.goBike;if(!b)return;b.g.updateMatrixWorld(true);var o=b.o,w=b.g.localToWorld(o.seat.clone());p.g.position.copy(w);p.face=b.g.rotation.y;p.g.rotation.y=p.face;
    p.legs[0].rotation.x=p.legs[1].rotation.x=-1.05;p.arms[0].rotation.x=p.arms[1].rotation.x=-1.25;p.b.position.y=-.2;p.b.rotation.x=.18;p.b.rotation.z=b.g.rotation.z*.6;}
  // 牽車：站在車子外側，一手扶著把手，跟著車子走（往後牽的時候腳步反過來）
  function pushPose(p){var b=p.goBike;if(!b)return;b.g.updateMatrixWorld(true);var w=b.g.localToWorld(new T.Vector3(b.L.sd*.55,0,.25));p.g.position.copy(w);p.face=b.g.rotation.y;p.g.rotation.y=p.face;
    var ph=b.s*7*(b.ph==='in'?-1:1);p.legs[0].rotation.x=Math.sin(ph)*.45;p.legs[1].rotation.x=-Math.sin(ph)*.45;var ai=b.L.sd<0?1:0;p.arms[ai].rotation.x=-1.05;p.arms[1-ai].rotation.x=Math.sin(ph)*.3;
    p.b.position.y=Math.abs(Math.sin(ph))*.03;p.b.rotation.x=.06;p.b.rotation.z=0;}

  /* ── 樹下的小動畫：開花的樹飄花瓣、楓樹和銀杏掉葉子（秋天比較多）、果樹偶爾掉一顆果子彈一下、柳樹飄柳絮、
     竹子掉竹葉、松樹掉松果、蒲公英的種子飛走；只做鏡頭附近的樹，同時最多幾片（畫質低的時候更少） ── */
  var TFX={cherry:['petal','#F8C8D4',1.0],peach:['petal','#F7B6C8',.85],plum:['petal','#F7C6D2',.85],jacaranda:['petal','#B7A0E6',.85],wisteria:['petal','#C8B4F0',.85],
    bougain:['petal','#E46AA8',.7],flame:['petal','#E85A3A',.7],trumpet:['petal','#F6D24A',.85],goldshower:['petal','#F6CE3A',.85],tung:['petal','#FFFFFF',1.3],
    kapok:['bloom','#E8553A',.12],osmanthus:['tiny','#F5B342',1.2],cactus:['petal','#F49AC1',.06],
    maple:['leaf','#E2603C',.3,'autumn'],ginkgo:['fan','#F6D27A',.3,'autumn'],
    apple:['fruit','#E2675A',.05],orange:['fruit','#F2A15B',.05],lemon:['fruit','#F6E06E',.05],persimmon:['fruit','#F07A2A',.05],mango:['fruit','#F2B134',.045],lychee:['fruit','#D9434E',.045],
    willow:['fluff','#FFFFFF',.3,'spring'],fringe:['petal','#FFFFFF',1.0],pomelo:['fruit','#D9DC6A',.05],chestnut:['nut','#8C5A3A',.03],baldcypress:['leaf','#C9703A',.3,'autumn'],
    kumquat:['fruit','#F2A12B',.05],wintersweet:['tiny','#F6C343',1.0],holly:['cone','#D9343E',.03],bamboo:['blade','#9CCB85',.25],pine:['cone','#8C6A55',.03],cypress:['cone','#7A5A45',.03],palm:['nut','#8C6A55',.02],dandelion:['seed','#FFFFFF',.35]};
  /* ── 花的小動畫：花跟著風輕輕搖（一陣一陣吹過花田，下雨搖得大一點）；薰衣草、風信子、茉莉飄出香氣的小光點，向日葵、雛菊飄花粉，
     玫瑰、波斯菊偶爾掉一片花瓣，山茶花整朵掉下來；早上鬱金香、草莓、多肉的露珠閃一下，晚上茉莉、百合、鈴蘭比較香 ── */
  var FFX={sunflower:[['pollen','#FFE07A',.35]],tulip:[['petal','#F2A497',.04],['dew','#EAF6FF',.15,'morning']],strawberry:[['dew','#EAF6FF',.15,'morning']],
    daisy:[['pollen','#FFE07A',.22]],lavender:[['scent','#CDBDF0',.45]],lilyvalley:[['scent','#FFFFFF',.2,'night']],rose:[['petal','#E2675A',.06],['scent','#F7B5B0',.15]],
    succulent:[['dew','#EAF6FF',.12,'morning']],bellflower:[['scent','#C4C0F6',.15]],hydrangea:[['dew','#DDEEFF',.15,'rain']],cosmos:[['petal','#F8B4D0',.06],['pollen','#FFE07A',.1]],
    lily:[['scent','#FFF3F6',.3,'night']],orchid:[['scent','#F7D3E6',.2]],carnation:[['petal','#F49AB0',.06]],gerbera:[['pollen','#FFD07A',.22]],hyacinth:[['scent','#F6B8D6',.4]],
    jasmine:[['scent','#FFFFFF',.35,'night']],camellia:[['bloom','#D9465A',.03]],forgetmenot:[['pollen','#CFE2FA',.22]],iris:[['scent','#BDB0F2',.2]],
    peony:[['petal','#F7A8C0',.06],['scent','#FBD5E0',.15]],pansy:[['petal','#9B7FD9',.04],['pollen','#FFE07A',.1]],calla:[['dew','#EAF6FF',.12,'morning'],['scent','#FFFFFF',.15,'night']],
    rapeseed:[['pollen','#FFE07A',.35]],azalea:[['petal','#F28AB0',.06]],morningglory:[['dew','#EAF6FF',.2,'morning']],lotus:[['scent','#F8D3E0',.2],['dew','#EAF6FF',.12,'morning']],
    zinnia:[['pollen','#FFD07A',.15]],hibiscus:[['petal','#E2455A',.04]],watermelon:[['dew','#EAF6FF',.12,'morning']],chrysanthemum:[['scent','#F6E3A0',.2]],
    silvergrass:[['seed','#FFFFFF',.3]],celosia:[['pollen','#F6B8B8',.12]],spiderlily:[['petal','#D9343E',.05]],daylily:[['petal','#F28C28',.04]],
    narcissus:[['scent','#FFFDE8',.3,'night']],poinsettia:[['dew','#EAF6FF',.12,'rain']],cyclamen:[['petal','#E85A8A',.04]],snowdrop:[['dew','#EAF6FF',.15,'morning']],calendula:[['pollen','#FFD07A',.2]]};
  var tfx=[],tfxG=null,tfxM={},tfxB={},fxL={},heartMat=null,hourNow=12,TFX_FALL={petal:1,leaf:1,fan:1,tiny:1,blade:1,bloom:1},TFX_DROP={fruit:1,cone:1,nut:1},
    TFX_GLOW={scent:1,pollen:1,dew:1,spark:1,flake:1,firefly:1},TFX_FLOAT={scent:1,pollen:1,dew:1,spark:1,flake:1,firefly:1,heart:1,swirl:1};
  function treeEffect(sp){
    var effect=TFX[sp];if(!effect)return null;
    var look=plantAppearance(sp,wx.s||seasonOf(today()));
    if(look.florets||look.dormant||(!look.dot&&['petal','tiny','bloom','fruit','leaf','fan'].includes(effect[0])))return null;
    if(effect[0]==='fluff'&&wx.s!=='spring')return null;
    return effect;
  }
  function fxList(sp){
    var key=sp+':'+wx.s;
    if(!fxL[key]){var tree=treeEffect(sp);fxL[key]=(FFX[sp]||[]).concat(tree?[tree]:[]);}
    return fxL[key];
  }
  function tfxGeo(k){
    if(!tfxG){tfxG={petal:new T.CircleGeometry(.065,6),leaf:new T.CircleGeometry(.085,5),fan:new T.CircleGeometry(.095,6,0,Math.PI*.8),tiny:new T.CircleGeometry(.03,5),
      blade:new T.PlaneGeometry(.025,.13),bloom:ball(.06,1),fruit:ball(.07,1),cone:ball(.045,0),nut:ball(.085,1),fluff:ball(.022,0),seed:ball(.028,0),
      scent:ball(.032,0),pollen:ball(.02,0),dew:ball(.026,0),spark:new T.OctahedronGeometry(.055),flake:ball(.03,0),firefly:ball(.05,0)};tfxG.petal.scale(1,.72,1);}
    return tfxG[k];
  }
  // 會發光的（香氣、花粉、露珠、光點、雪花、螢火蟲）不受光影響，晚上也亮亮的
  function tfxMat(c,glow){var C=glow?tfxB:tfxM;return C[c]||(C[c]=glow?new T.MeshBasicMaterial({color:new T.Color(c)}):new T.MeshToonMaterial({color:new T.Color(c),gradientMap:GM,side:T.DoubleSide}));}
  function tfxSpawn(F,x,z,top,cr){
    var k=F[0],a=Math.random()*6.283,rr=Math.random()*cr;
    if(k==='scent')return tfxAdd(k,F[1],x+Math.cos(a)*rr*.6,top*(.75+Math.random()*.25),z+Math.sin(a)*rr*.6,{life:3+Math.random()*1.2,vy:.16+Math.random()*.12,s:.8+Math.random()*.5});
    if(k==='pollen')return tfxAdd(k,F[1],x+Math.cos(a)*rr*.7,top*(.8+Math.random()*.2),z+Math.sin(a)*rr*.7,{life:2+Math.random(),vy:.06+Math.random()*.08,dx:(Math.random()-.5)*.25,dz:(Math.random()-.5)*.25,s:.8+Math.random()*.6});
    if(k==='dew')return tfxAdd(k,F[1],x+Math.cos(a)*rr*.8,top*(.55+Math.random()*.45),z+Math.sin(a)*rr*.8,{life:.8+Math.random()*.6,s:1});
    var m=new T.Mesh(tfxGeo(k),tfxMat(F[1]));
    var y=k==='seed'?top-.05:TFX_DROP[k]?top*.6:top*(.55+Math.random()*.35);
    m.position.set(x+Math.cos(a)*rr,y,z+Math.sin(a)*rr);m.rotation.set(Math.random()*3,Math.random()*3,0);if(k==='cone')m.scale.y=1.4;
    scene.add(m);
    var da=Math.random()*6.283,ds=TFX_FALL[k]?.08+Math.random()*.14:0;
    tfx.push({m:m,k:k,t:0,ph:Math.random()*6.283,dx:Math.cos(da)*ds,dz:Math.sin(da)*ds,vy:TFX_DROP[k]?0:k==='seed'||k==='fluff'?.04+Math.random()*.1:-(k==='bloom'?.55:k==='tiny'?.22:.28+Math.random()*.15),
      vx:0,vz:0,land:-1,bounce:0,life:k==='seed'||k==='fluff'?6+Math.random()*3:30,r:k==='fruit'?.07:k==='nut'?.085:k==='cone'?.06:.02});
  }
  // 飄著的小東西（香氣、花粉、露珠、光點、雪花、螢火蟲、愛心、繞圈圈的花瓣）：照 life 淡入淡出（用大小），時間到就收掉
  function tfxAdd(k,c,x,y,z,o){
    var m;if(k==='heart'){if(!heartMat)heartMat=new T.SpriteMaterial({map:heartTex,transparent:true,depthWrite:false});m=new T.Sprite(heartMat);}
    else{var gk=(o&&o.gk)||k;m=new T.Mesh(tfxGeo(gk),tfxMat(c,!!TFX_GLOW[gk]));}
    m.position.set(x,y,z);m.rotation.set(Math.random()*3,Math.random()*3,0);m.scale.setScalar(.01);scene.add(m);
    var q={m:m,k:k,t:0,ph:Math.random()*6.283,land:-1,x0:x,y0:y,z0:z,s:1,life:3};for(var key in o)q[key]=o[key];tfx.push(q);return q;
  }
  function fxMod(F,seas,wet){var m=F[3],r=1;
    if(m==='night')r=1+night*1.5;else if(m==='morning')r=hourNow>=5&&hourNow<9.5?3:.3;else if(m==='rain')r=wet?3:.4;else if(m&&m===seas)r=3;
    return F[0]==='dew'?r:r*(wet?.6:1);}
  function tickTreeFx(dt){
    if(!scene||!cam)return;
    var cap=[220,130,60][qTier]||60,wx0=.04*Math.sin(now*.07),wz0=.04*Math.cos(now*.05),seas=wx.s,wet=wx.w==='rain';
    var near=function(x,z){return Math.hypot(x-tgt.x,z-tgt.z)<rad*.9+5;};
    // 掉下來的（花瓣、葉子、果子）最多佔六成，留位置給香氣、花粉、組合的效果
    var nFall=0;for(var n0=0;n0<tfx.length;n0++)if(!TFX_FLOAT[tfx[n0].k])nFall++;
    var spawn=function(sp,x,z,obj){var L=fxList(sp);if(!L.length||tfx.length>=cap||!near(x,z))return;
      // 剛種下、正在長大彈一下的時候先不算高度，等長好再算
      if(!obj.fxTop){if((obj.g&&obj.g.scale.x<.98)||obj.pop<1||obj.grow<1)return;var bb=new T.Box3().setFromObject(obj.fxObj);obj.fxTop=bb.max.y;obj.fxR=Math.max(.15,(bb.max.x-bb.min.x)/2*.7);}
      for(var j=0;j<L.length;j++){var F=L[j],fl=!TFX_FLOAT[F[0]];if(fl&&nFall>=cap*.6)continue;if(Math.random()<F[2]*fxMod(F,seas,wet)*(obj.cb||1)*(obj.sitB||1)*dt){tfxSpawn(F,x,z,obj.fxTop,obj.fxR);if(fl)nFall++;}}};
    // 花（和竹子）跟著風搖：相位照位置排，看起來像一陣風吹過去
    var amp=wet?.075:.045,sway=function(x,z,pl,k){if(!pl||!near(x,z))return;var ph=now*1.7-(x*.45+z*.3);pl.rotation.x=Math.sin(ph)*amp*k;pl.rotation.z=Math.cos(ph*.83+1.3)*amp*.7*k;},swk=function(sp){var S=window.SP[sp];return !S?0:S.kind==='flower'?1:S.shape==='bamboo'?.5:0;};
    if(shadeMat)shadeMat.opacity=(sun.castShadow ? .18 : .28)*(1-night*.52);
    // 有人坐在樹下、在樹下接花瓣：那棵掉多一點
    for(var id0 in trees)trees[id0].sitB=0;
    people.forEach(function(p){var gp=p.goPic;if(p.state==='pic'&&gp&&gp.tid&&trees[gp.tid])trees[gp.tid].sitB=2.2;if(p.state==='tplay'&&p.tp&&p.tp.k==='catch'&&trees[p.tp.id])trees[p.tp.id].sitB=1.6;});
    for(var id in trees){var t=trees[id],k0=swk(t.sp);t.fxObj=t.canopy;if(k0)sway(t.x,t.z,t.fxObj,k0);
      // 被搖的樹晃一晃
      if(t.wob>0){t.wob=Math.max(0,t.wob-dt*.9);t.fxObj.rotation.z=Math.sin(now*24)*.045*t.wob;t.fxObj.rotation.x=Math.cos(now*19)*.03*t.wob;}
      spawn(t.sp,t.x,t.z,t);}
    plots.forEach(function(p){if(!p.on||!p.sp)return;var k1=p.stage>=1?swk(p.sp):0;if(k1)sway(p.x,p.z,p.holder.children[0],k1);if(p.stage===4){p.fxObj=p.holder;spawn(p.sp,p.x,p.z,p);}});
    tickCombos(dt,near,cap);
    // 走路（和寵物跑過去）會把地上的花瓣、葉子踢起來
    var feet=[];people.forEach(function(p){if(p.state==='walk'||p.state==='tplay')feet.push(p.g.position.x,p.g.position.z);});pets.forEach(function(q){if(!(q.wait>0)&&q.x!=null)feet.push(q.x,q.z);});
    for(var i=tfx.length-1;i>=0;i--){var q=tfx[i],m=q.m;q.t+=dt;
      if(q.land>.3&&q.land<5.5&&TFX_FALL[q.k]&&feet.length)for(var f0=0;f0<feet.length;f0+=2){var kx=m.position.x-feet[f0],kz=m.position.z-feet[f0+1],kd=Math.hypot(kx,kz);
        if(kd<.3){kd=kd||1;q.land=-1;q.kick=1;q.vy=.55+Math.random()*.45;q.dx=kx/kd*.55;q.dz=kz/kd*.55;m.position.y=.06;break;}}
      if(TFX_FLOAT[q.k]){var L=q.life,t1=q.t;if(t1>=L){scene.remove(m);tfx.splice(i,1);continue;}
        var s=q.s*Math.max(0,Math.min(1,t1/.35,(L-t1)/.6));
        if(q.k==='scent'){q.x0+=wx0*dt;q.z0+=wz0*dt;var r1=.06+t1*.05;m.position.set(q.x0+Math.sin(t1*1.5+q.ph)*r1,q.y0+t1*q.vy,q.z0+Math.cos(t1*1.5+q.ph)*r1);}
        else if(q.k==='pollen'){m.position.x+=(q.dx+Math.sin(t1*2+q.ph)*.08)*dt;m.position.z+=(q.dz+Math.cos(t1*1.7+q.ph)*.08)*dt;m.position.y+=q.vy*dt;s*=.6+.4*Math.sin(t1*10+q.ph);}
        else if(q.k==='dew')s*=.7+.3*Math.sin(t1*14);
        else if(q.k==='spark'){var u=t1/L;m.position.set(q.ax+(q.bx-q.ax)*u,q.ay+(q.by-q.ay)*u+Math.sin(u*Math.PI)*.45,q.az+(q.bz-q.az)*u);m.rotation.y+=dt*5;s=q.s*Math.sin(u*Math.PI);}
        else if(q.k==='flake'){m.position.set(q.x0+Math.sin(t1*1.2+q.ph)*.15,Math.max(.03,q.y0-t1*q.vy),q.z0+Math.cos(t1*.9+q.ph)*.12);}
        else if(q.k==='firefly'){m.position.set(q.x0+Math.sin(t1*.7+q.ph)*q.r1,q.y0+Math.sin(t1*1.3+q.ph)*.18,q.z0+Math.cos(t1*.9+q.ph*1.3)*q.r1);s*=.35+.65*Math.max(0,Math.sin(t1*2.6+q.ph));}
        else if(q.k==='heart'){m.position.set(q.x0+Math.sin(t1*2+q.ph)*.1,q.y0+t1*.42,q.z0);}
        else if(q.k==='swirl'){q.a+=q.w*dt;var r2=q.r0*(1+.18*Math.sin(t1*.8+q.ph));m.position.set(q.cx+Math.cos(q.a)*r2,Math.max(.04,q.y0-t1*q.vy+Math.sin(t1*2+q.ph)*.08),q.cz+Math.sin(q.a)*r2);if(!TFX_GLOW[q.gk]){m.rotation.x+=dt*2.2;m.rotation.y+=dt*1.6;}}
        m.scale.setScalar(Math.max(.01,s));continue;}
      if(q.land<0){
        if(TFX_DROP[q.k]){q.vy-=9.8*dt;m.position.y+=q.vy*dt;m.position.x+=q.vx*dt;m.position.z+=q.vz*dt;
          if(m.position.y<=q.r){m.position.y=q.r;if(q.bounce<1&&q.vy<-1){q.bounce++;q.vy=-q.vy*.35;var ra=Math.random()*6.283;q.vx=Math.cos(ra)*.4;q.vz=Math.sin(ra)*.4;}else{q.land=0;q.vy=0;}}}
        else if(q.k==='seed'||q.k==='fluff'){m.position.x+=(.12+wx0*3+Math.sin(q.t*1.3+q.ph)*.15)*dt;m.position.z+=(.06+wz0*3+Math.cos(q.t*1.1+q.ph)*.15)*dt;m.position.y+=(q.vy+Math.sin(q.t*2+q.ph)*.05)*dt;if(q.t>q.life)q.land=0;}
        else{if(q.kick){q.vy-=2.4*dt;if(q.vy<-.3){q.vy=-.3;q.kick=0;q.dx*=.3;q.dz*=.3;}}
          m.position.y+=q.vy*(wet&&!q.kick?1.5:1)*dt;m.position.x+=(q.dx+wx0+Math.sin(q.t*2.1+q.ph)*.3)*dt;m.position.z+=(q.dz+wz0+Math.cos(q.t*1.7+q.ph)*.22)*dt;m.rotation.x+=dt*2.4;m.rotation.y+=dt*1.7;
          if(m.position.y<=.025){m.position.y=.025;m.rotation.set(-Math.PI/2,0,Math.random()*3);q.land=0;}}
      }else{
        q.land+=dt;if(TFX_DROP[q.k]&&q.land<1.2){m.position.x+=q.vx*dt;m.position.z+=q.vz*dt;q.vx*=.96;q.vz*=.96;m.rotation.z-=q.vx*dt*8;}
        var stay=q.k==='seed'||q.k==='fluff'?0:TFX_DROP[q.k]?3:6;
        if(q.land>stay){var f=1-(q.land-stay)/.6;if(f<=0){scene.remove(m);tfx.splice(i,1);continue;}m.scale.setScalar(Math.max(.01,f));if(q.k==='cone')m.scale.y*=1.4;}
      }
    }
  }

  /* ── 種在一起：同一種 3 株以上靠在一起（花海、樹林），或特別的三種湊在一起（歲寒三友…，配方在 garden.html 的 COMBO）。
     地上會發光、花瓣香氣變多、植物之間有小光點跑來跑去；花的組合有蝴蝶飛來飛去，晚上換成螢火蟲；
     特別組合：愛心飄上去、雪花飄下來、花瓣／落葉繞著轉圈圈、香氣和花粉一圈一圈 ── */
  var GOLD=null,combos=[],comboSig='',cglow=[],ccarp=[],cbfly=[],glowTex=null,glowGeo=null,carpMat=null;
  function comboNodes(){var a=[];
    plots.forEach(function(p){if(p.on&&p.id&&p.stage===4&&p.sp&&window.SP[p.sp])a.push({id:p.id,sp:p.sp,x:p.x,z:p.z,o:p,plot:1});});
    for(var id in trees){var t=trees[id];if(window.SP[t.sp])a.push({id:id,sp:t.sp,x:t.x,z:t.z,o:t});}
    return a;}
  // 算「靠在一起」：相鄰的土（中心差 2.5 左右）、森林裡隔一兩棵以內
  function linked(a,b){var d=Math.hypot(a.x-b.x,a.z-b.z);return d<=(a.plot&&b.plot?2.6:a.plot||b.plot?2.3:isTreeSp(a.sp)||isTreeSp(b.sp)?2.3:1.75);}
  function comboMk(key,m){var cx=0,cz=0,r=0;m.forEach(function(n){cx+=n.x/m.length;cz+=n.z/m.length;});m.forEach(function(n){r=Math.max(r,Math.hypot(n.x-cx,n.z-cz));});
    var o={key:key,m:m,cx:cx,cz:cz,r:r+.5,fx:'',col:'#FFE07A',pal:null,gk:'petal'};
    if(key.indexOf('sp:')===0){var sp=key.slice(3),S=window.SP[sp]||{},F=TFX[sp];o.col=S.kind!=='tree'?S.c:!F?S.dot||S.c:F[0]==='fruit'?S.dot||F[1]:F[0]==='cone'||F[0]==='nut'?'#C9A36B':F[1];o.pal=[o.col];
      if(F&&(F[0]==='petal'||F[0]==='leaf'||F[0]==='fan'||F[0]==='tiny')){o.fx='swirl';o.gk=F[0]==='tiny'?'petal':F[0];}else if(S.kind==='flower')o.fx='bfly';else if(F&&F[0]==='fruit')o.fx='fruit';}
    else{var R=(window.COMBO||[]).filter(function(c){return c.k===key;})[0]||{};o.fx=R.fx||'';o.pal=R.c||['#FFE07A'];o.col=o.pal[0];o.gk=R.pk||'petal';}
    return o;}
  function findCombos(){
    var N=comboNodes(),out=[],by={};
    N.forEach(function(n){(by[n.sp]=by[n.sp]||[]).push(n);});
    // 同一種：一棵連一棵，連起來 3 株以上
    Object.keys(by).forEach(function(sp){var L=by[sp];if(L.length<3)return;var seen={};
      for(var i0=0;i0<L.length;i0++){if(seen[i0])continue;seen[i0]=1;var comp=[],st=[i0];
        while(st.length){var a=st.pop();comp.push(L[a]);for(var j=0;j<L.length;j++)if(!seen[j]&&linked(L[a],L[j])){seen[j]=1;st.push(j);}}
        if(comp.length>=3)out.push(comboMk('sp:'+sp,comp));}});
    // 特別組合：這個組合的植物（g：每一格可以是哪幾種；any：這幾種裡挑）連成一片，片裡每一格都有（any：有三種不一樣的）就算；
    // 組合可以變大：旁邊再種同一類的，連著的都會一起加入，整片都有效果
    (window.COMBO||[]).forEach(function(R){
      var G=R.g||null,S=G?[].concat.apply([],G):R.any,L=N.filter(function(n){return S.indexOf(n.sp)>=0;}),seen={};
      for(var i0=0;i0<L.length;i0++){if(seen[i0])continue;seen[i0]=1;var comp=[],st=[i0];
        while(st.length){var a=st.pop();comp.push(L[a]);for(var j=0;j<L.length;j++)if(!seen[j]&&linked(L[a],L[j])){seen[j]=1;st.push(j);}}
        if(comp.length<3)continue;var has={};comp.forEach(function(n){has[n.sp]=1;});
        var ok=G?G.every(function(g){return g.some(function(x){return has[x];});}):Object.keys(has).length>=3;
        if(ok)out.push(comboMk(R.k,comp));}
    });
    return out;
  }
  function comboTex(){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.55,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
  function setCombos(){
    var L=findCombos(),sig=L.map(function(c){return c.key+':'+c.m.map(function(n){return n.id+'@'+Math.round(n.x*10)+','+Math.round(n.z*10);}).join(',');}).join('|');
    if(sig===comboSig)return;comboSig=sig;combos=L;
    cglow.forEach(function(g){scene.remove(g);g.material.dispose();});cglow=[];ccarp.forEach(function(m){scene.remove(m);m.dispose();});ccarp=[];
    plots.forEach(function(p){p.cb=0;});for(var id in trees)trees[id].cb=0;
    if(!glowTex){glowTex=comboTex();glowGeo=new T.CircleGeometry(1,32);}
    combos.forEach(function(c,ci){var boost=c.fx==='fruit'?4:c.fx==='scent'||c.fx==='sunny'?3:2.5;
      c.m.forEach(function(n){n.o.cb=Math.max(n.o.cb||0,boost);
        var g=new T.Mesh(glowGeo,new T.MeshBasicMaterial({map:glowTex,color:new T.Color(c.col),transparent:true,opacity:.45,depthWrite:false}));g.rotation.x=-Math.PI/2;
        var r=n.plot?1.3:isTreeSp(n.sp)?1.55:1.0;g.scale.set(r,r,1);g.position.set(n.x,.03+(ci%5)*.002,n.z);g.renderOrder=2;g.userData.ph=Math.random()*6.28;g.userData.base=new T.Color(c.col);scene.add(g);cglow.push(g);});});
    // 地上鋪一圈小花瓣（組合的顏色；位置照編號算，兩支手機一樣）：土的外圈、樹和花的腳邊
    if(!carpMat)carpMat=new T.MeshToonMaterial({color:'#FFFFFF',gradientMap:GM,side:T.DoubleSide});
    var M4=new T.Matrix4(),qn=new T.Quaternion(),eu=new T.Euler(),vp=new T.Vector3(),vs=new T.Vector3(),cc=new T.Color(),WH=new T.Color('#FFFFFF');
    combos.forEach(function(c){var pal=c.pal||[c.col],per=function(n){return n.plot?28:isTreeSp(n.sp)?22:14;},K=0;c.m.forEach(function(n){K+=per(n);});
      var im=new T.InstancedMesh(tfxGeo('petal'),carpMat,K),i=0;
      c.m.forEach(function(n){var b=idNum(n.id+c.key),r0=n.plot?.8:.22,r1=n.plot?1.3:isTreeSp(n.sp)?1.3:.72;
        for(var j=0;j<per(n);j++){var a=rnd(b+j*13+5)*6.283,rr=r0+(r1-r0)*Math.sqrt(rnd(b+j*7+3)),sz=.8+rnd(b+j*3+11)*.7;
          vp.set(n.x+Math.cos(a)*rr,.018+(j%7)*.0006,n.z+Math.sin(a)*rr);eu.set(-Math.PI/2,0,rnd(b+j*5+1)*6.283);qn.setFromEuler(eu);vs.set(sz,sz,sz);M4.compose(vp,qn,vs);im.setMatrixAt(i,M4);
          cc.set(pal[j%pal.length]);if(j%3===2)cc.lerp(WH,.35);im.setColorAt(i,cc);i++;}});
      im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.receiveShadow=true;scene.add(im);ccarp.push(im);});
    // 蝴蝶：花海、愛心、陽光、香香的組合各兩隻，最多 8 隻
    var want=[];combos.forEach(function(c){if(c.fx==='bfly'||c.fx==='hearts'||c.fx==='sunny'||c.fx==='scent')want.push(c,c);});want=want.slice(0,8);
    while(cbfly.length>want.length)scene.remove(cbfly.pop().g);
    while(cbfly.length<want.length){var g=new T.Group(),w=[];bflyBody(g,w,['#F8C8D4','#B9A6DE','#F6D27A','#A8D3E6','#FFFFFF'][cbfly.length%5]);g.scale.setScalar(.8);g.visible=false;scene.add(g);cbfly.push({g:g,wings:w,ph:Math.random()*6.28,to:null,rest:0,fresh:true});}
    cbfly.forEach(function(b,i){if(b.c!==want[i]){b.c=want[i];b.to=null;b.rest=0;}});
    var out=combos.map(function(c){return {key:c.key,ids:c.m.map(function(n){return n.id;})};});
    if(hooks&&hooks.combo)setTimeout(function(){hooks.combo(out);},0);
  }
  // 組合紀念照：鏡頭飛過去（從花園中間那邊看），等一下讓花瓣、愛心飄起來，拍一張（不拍名字標籤），再飛回原本的地方
  function comboShot(key,cb){var c=combos.filter(function(x){return x.key===key;})[0];if(!c||!R){cb('');return;}
    var back={x:tgt.x,y:tgt.y,z:tgt.z,az:az,el:el,rad:rad},d=Math.hypot(c.cx,c.cz),top=c.top||1.2;
    tgoal.set(c.cx,top*.45,c.cz);agoal=d>1?Math.atan2(-c.cx,-c.cz):az;egoal=.42;rgoal=Math.max(5,3.2+c.r*2.2);idleAt=Date.now()+4000;
    setTimeout(function(){var l1=cam.layers.isEnabled(1),wasHL=hl.ring&&hl.ring.visible;if(hl.ring)hl.ring.visible=false;cam.layers.disable(1);R.render(scene,cam);var u='';try{u=R.domElement.toDataURL('image/jpeg',.9);}catch(e){}
      if(l1)cam.layers.enable(1);if(hl.ring&&wasHL)hl.ring.visible=true;
      setTimeout(function(){tgoal.set(back.x,back.y,back.z);agoal=back.az;egoal=back.el;rgoal=back.rad;idleAt=Date.now();},900);cb(u);},2200);}
  function topOf(n){return n.o.fxTop||(n.plot?n.o.top:1.2);}
  function tickCombos(dt,near,cap){
    // 地上的光：白天淡淡的金色，天黑慢慢變成組合的顏色、亮起來
    if(!GOLD)GOLD=new T.Color('#FFD45C');
    cglow.forEach(function(g){g.material.color.copy(GOLD).lerp(g.userData.base,night);g.material.opacity=(.38+.07*night)*(1+.2*Math.sin(now*1.6+g.userData.ph));});
    var pick=function(c){return c.m[Math.floor(Math.random()*c.m.length)];};
    combos.forEach(function(c){if(!near(c.cx,c.cz)||tfx.length>=cap)return;
      var top=0;c.m.forEach(function(n){top=Math.max(top,topOf(n));});c.top=top;var dd=dt*Math.min(2.5,Math.max(1,c.m.length/3));
      // 植物之間跑來跑去的小光點
      if(Math.random()<.7*dd){var a=pick(c),b=c.m[(c.m.indexOf(a)+1)%c.m.length];if(linked(a,b))tfxAdd('spark',c.col==='#FFFFFF'?'#FFF3B0':c.col,a.x,topOf(a)*.65,a.z,{life:1.4,ax:a.x,az:a.z,ay:topOf(a)*.65,bx:b.x,bz:b.z,by:topOf(b)*.65,s:1});}
      if(night>.5&&Math.random()<.9*dd){var an=Math.random()*6.28,rr=Math.random()*c.r;tfxAdd('firefly','#FFF3A0',c.cx+Math.cos(an)*rr,.4+Math.random()*top*.8,c.cz+Math.sin(an)*rr,{life:4+Math.random()*2,r1:.3+Math.random()*.4});}
      var pal=c.pal||[c.col],pc=function(){return pal[Math.floor(Math.random()*pal.length)];};
      if(c.fx==='swirl'&&Math.random()<2.4*dd)tfxAdd('swirl',pc(),c.cx,top*(.35+Math.random()*.6),c.cz,{gk:c.gk,life:6+Math.random()*2,cx:c.cx,cz:c.cz,a:Math.random()*6.28,w:(.55+Math.random()*.35)*(c.key.length%2?1:-1),r0:c.r+.15+Math.random()*.7,vy:.08+Math.random()*.08,s:1.35});
      else if(c.fx==='snow'&&Math.random()<2.2*dd){var a2=Math.random()*6.28,r3=Math.random()*c.r;tfxAdd('flake','#FFFFFF',c.cx+Math.cos(a2)*r3,top+.6+Math.random()*.6,c.cz+Math.sin(a2)*r3,{life:0,vy:.24+Math.random()*.08,s:.8+Math.random()*.5}).life=(top+1)/.26;}
      else if(c.fx==='hearts'&&Math.random()<.55*dd){var h=pick(c);tfxAdd('heart','',h.x+(Math.random()-.5)*.3,topOf(h)*.9,h.z+(Math.random()-.5)*.3,{life:2.2,s:.26});}
      else if(c.fx==='scent'&&Math.random()<1.6*dd)tfxAdd('swirl',pc(),c.cx,top*(.6+Math.random()*.5),c.cz,{gk:'scent',life:4.5+Math.random()*1.5,cx:c.cx,cz:c.cz,a:Math.random()*6.28,w:.9,r0:.3+Math.random()*c.r*.8,vy:-.18,s:1});
      else if(c.fx==='sunny'&&Math.random()<1.6*dd){var s0=pick(c),a3=Math.random()*6.28;tfxAdd('pollen','#FFE07A',s0.x+Math.cos(a3)*.3,topOf(s0)*.9,s0.z+Math.sin(a3)*.3,{life:2.6+Math.random(),vy:.12+Math.random()*.1,dx:(Math.random()-.5)*.3,dz:(Math.random()-.5)*.3,s:1.3});}
    });
    // 組合的蝴蝶：一朵一朵停過去，停一下再飛；晚上去睡覺
    cbfly.forEach(function(b){var c=b.c,on=!!c&&night<.5;b.g.visible=on;if(!on)return;
      if(b.fresh){b.fresh=false;b.g.position.set(c.cx,(c.top||1)+1,c.cz);}
      if(!b.to){var n=pick(c);b.to=new T.Vector3(n.x+(Math.random()-.5)*.3,topOf(n)+.06,n.z+(Math.random()-.5)*.3);}
      var v=b.to.clone().sub(b.g.position),d=v.length();
      if(b.rest>0){b.rest-=dt;if(b.rest<=0)b.to=null;}
      else if(d<.08)b.rest=1+Math.random()*1.5;
      else{v.normalize();b.g.position.addScaledVector(v,Math.min(d,.9*dt));b.g.position.y+=Math.sin(now*5+b.ph)*dt*.35;b.g.rotation.y=Math.atan2(v.x,v.z);}
      var fs=b.rest>0?4:15;b.wings.forEach(function(w,j){w.rotation.z=(j?-1:1)*(b.rest>0?.3+Math.sin(now*fs+b.ph)*.3:Math.sin(now*fs+b.ph)*.9);});
    });
  }
  function tickHol(dt){if(hol)hol.tick.forEach(function(f){f(dt);});}
  // 點聖誕樹：一份小禮物（每個人每天一份，garden.html 決定給不給）
  function giftPop(){
    if(!hol||!hol.tree)return;var T0=hol.tree,ok=hooks.gift?hooks.gift():false;
    if(!ok){var g=T0.g;addFx({dur:.5,up:function(f){g.rotation.z=Math.sin(f.t*40)*.03*(1-f.t/f.dur);},end:function(){g.rotation.z=0;}});SND.sfx('tap');return;}
    var bx=new T.Group();bx.add(mesh(new T.BoxGeometry(.3,.24,.3),'#E2554A',0,0,0));bx.add(mesh(new T.BoxGeometry(.31,.25,.06),'#F6D27A',0,0,0));bx.add(mesh(new T.BoxGeometry(.06,.25,.31),'#F6D27A',0,0,0));
    bx.position.set(T0.x,.3,T0.z);scene.add(bx);burst(T0.x,.6,T0.z,14,'#F6D27A');
    addFx({dur:1.3,up:function(f){var k=f.t/f.dur;bx.position.y=.3+k*2.2;bx.rotation.y+=.12;bx.scale.setScalar(1-k*.6);},end:function(){scene.remove(bx);hearts(T0.x,2.6,T0.z,3);}});
  }

  /* ── 季節、天氣：garden.html 用日期算好（兩支手機一樣）傳進來；地面、樹的顏色跟著換，雨、雪、花瓣、落葉從天上飄下來 ── */
  var wx={w:'',s:''},precip=null,drift=null,tintBase={},crI0=null,crBase=null,crTreeIdx=[],crN=0,dotT=null,petalT=null;
  var SEASON={spring:{g:'#ABD68E',gk:.45,c:'#A6D391',ck:.25,tr:['#FFD3E1','#FFE0EA','#FBC4D6'],trk:.94,every:3,drift:['#F8C8D4','#FBE0E8','#F4B6C8']},
    summer:{g:'#86BF72',gk:.35,c:'#76AF69',ck:.25},
    autumn:{g:'#BFBE78',gk:.55,c:'#D9A35A',ck:.42,tr:['#E59A52','#D9654F','#F2C14E','#C9873F'],trk:.75,drift:['#E59A52','#D9654F','#F2C14E','#C98A4B']},
    winter:{g:'#BCCBB7',gk:.5,c:'#A9B8A5',ck:.35,tr:'#AEBDA8',trk:.45}};
  function tintMat(c,to,k,snow,sk){var m=M(c);if(!tintBase[c])tintBase[c]=m.color.clone();m.color.copy(tintBase[c]);if(to)m.color.lerp(new T.Color(to),k);if(snow)m.color.lerp(new T.Color('#F2F6F7'),sk);}
  function texDot(petal){var c=document.createElement('canvas');c.width=c.height=32;var x=c.getContext('2d');x.fillStyle='#FFFFFF';x.beginPath();if(petal)x.ellipse(16,16,13,7,.6,0,Math.PI*2);else x.arc(16,16,13,0,Math.PI*2);x.fill();var t=new T.CanvasTexture(c);return t;}
  function tintObjMat(mat,baseHex,to,k,snow,sk){if(!mat)return;mat.color.set(baseHex);if(to)mat.color.lerp(new T.Color(to),k);if(snow)mat.color.lerp(new T.Color('#F2F6F7'),sk);}
  function setWeather(w,s){
    var fS=(/[?&]season=(spring|summer|autumn|winter)/.exec(location.search)||[])[1];if(fS)s=fS;
    var fW=(/[?&]weather=(clear|cloudy|rain|snow)/.exec(location.search)||[])[1];if(fW)w=fW;
    if(!T||(wx.w===w&&wx.s===s))return;wx.w=w;wx.s=s;var S=SEASON[s]||{},sn=w==='snow',col=new T.Color();
    tintMat('#97C383',S.g,S.gk,sn,.6);tintMat(GRASS,S.g,S.gk*.7,sn,.5);tintMat('#E3CFA0',null,0,sn,.35);tintMat('#E8D5A8',null,0,sn,.32);
    ['#93C07E','#A1CB8B','#8CB878','#8AB584','#95BE8D'].forEach(function(c){tintMat(c,S.g,S.gk,sn,.5);});
    ['#86B67C','#9AC58C','#77AA74'].forEach(function(c){tintMat(c,S.c,S.ck,sn,.3);});
    if(_envM){
      tintObjMat(_envM.ground,'#97C383',S.g,S.gk,sn,.6);
      tintObjMat(_envM.yard,GRASS,S.g,S.gk*.7,sn,.5);
      tintObjMat(_envM.landYard,GRASS,S.g,S.gk*.7,sn,.5);
      tintObjMat(_envM.hill,'#99C584',S.g,S.gk,sn,.55);
      tintObjMat(_envM.bank,'#93C27E',S.g,S.gk*.8,sn,.48);
      tintObjMat(_envM.grassBlade,'#8FC274',S.g,S.gk*.85,sn,.55);
      tintObjMat(_envM.mtNear,'#94BC8D',S.g,(S.gk||0)*.48,sn,.52);
      tintObjMat(_envM.mtFar,'#FFFFFF',null,0,sn,.28);
      tintObjMat(_envM.path,'#E6D3A6',null,0,sn,.35);
      tintObjMat(_envM.sand,'#ECDAB0',null,0,sn,.32);
      tintObjMat(_envM.thLeaf1,'#77AA74',S.c,S.ck,sn,.32);
      tintObjMat(_envM.thLeaf2,'#86B67C',S.c,S.ck,sn,.32);
      tintObjMat(_envM.thLeaf3,'#9AC58C',S.c,S.ck,sn,.32);
    }
    if(fuji){
      // 富士山四季配色與雪線：春（柔藍殘雪）、夏（青翠幾乎無雪）、秋（楓紅紫嵐初雪）、冬（深藍大白頭！）
      var FP={
        spring:{b:'#8EA8C4',m:'#5D80AD',s:'#FDFEFF',l:.60},
        summer:{b:'#628C75',m:'#4C706B',s:'#F6F8FA',l:.91},
        autumn:{b:'#A57262',m:'#676B92',s:'#FFFBF5',l:.71},
        winter:{b:'#6F89AE',m:'#446292',s:'#FFFFFF',l:.40}
      }[s]||{b:'#8EA8C4',m:'#5D80AD',s:'#FDFEFF',l:.60};
      var fu=fuji.material.uniforms;
      fu.uBaseCol.value.set(FP.b);fu.uMidCol.value.set(FP.m);fu.uSnowCol.value.set(FP.s);
      fu.uSnowLine.value=sn?Math.min(FP.l,.33):FP.l;
    }
    if(crI0){for(var i=0;i<crN;i++){var t=crTreeIdx[i]!=null?crTreeIdx[i]:Math.floor(i/3);col.copy(crBase[i]);if(S.tr&&(!S.every||t%S.every===0))col.lerp(new T.Color(Array.isArray(S.tr)?S.tr[t%S.tr.length]:S.tr),S.trk);if(sn)col.lerp(new T.Color('#F2F6F7'),.45);crI0.setColorAt(i,col);}crI0.instanceColor.needsUpdate=true;}
    makePrecip(w);makeDrift(w==='rain'||sn?null:S.drift);
    if(ACTS.fireCanopy)ACTS.fireCanopy.visible=w==='rain';
    if(ACTS.slideG){var wt=w==='rain'||sn;ACTS.slideG.visible=!wt;ACTS.gazebo.visible=wt;people.forEach(function(p){var k=(p.A&&p.A.k)||(p.goAct&&p.goAct.k);if((wt&&k==='slide')||(!wt&&k==='cafe'))endAct(p);});}
    flies.forEach(function(f,i){f.visible=qTier>=2?i<8:(i<14||s==='summer');});
    Object.keys(seasonDeco).forEach(function(sk){if(seasonDeco[sk])seasonDeco[sk].visible=(sk===s||(sk==='winter'&&sn));});
    if(treeHome&&treeHome.winter)treeHome.winter.visible=(s==='winter'||sn);
    sky();
  }
  // 雨（一條一條的線）、雪（白點）：在鏡頭看的地方附近一圈落下
  function makePrecip(w){
    if(precip){scene.remove(precip.o);precip.o.geometry.dispose();precip.o.material.dispose();precip=null;}
    if(w!=='rain'&&w!=='snow')return;
    var rain=w==='rain',N=rain?520:620,D=[],geo=new T.BufferGeometry();
    for(var i=0;i<N;i++)D.push({x:(Math.random()-.5)*32,y:Math.random()*16,z:(Math.random()-.5)*32,s:.8+Math.random()*.4,ph:Math.random()*6.28});
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*(rain?6:3)),3));
    if(!dotT)dotT=texDot(false);
    var o=rain?new T.LineSegments(geo,new T.LineBasicMaterial({color:'#C6D8E6',transparent:true,opacity:.6})):new T.Points(geo,new T.PointsMaterial({color:'#FFFFFF',size:.24,map:dotT,transparent:true,depthWrite:false,alphaTest:.1}));
    o.frustumCulled=false;o.userData.dyn=true;scene.add(o);precip={o:o,D:D,rain:rain,N:N};
  }
  // 春天的花瓣、秋天的落葉：在花園上空慢慢飄下來
  function makeDrift(cols){
    if(drift){scene.remove(drift.o);drift.o.geometry.dispose();drift.o.material.dispose();drift=null;}
    if(!cols)return;
    var N=110,D=[],geo=new T.BufferGeometry(),cl=new Float32Array(N*3),c=new T.Color();
    for(var i=0;i<N;i++){D.push({x:(Math.random()-.5)*24,y:Math.random()*7,z:(Math.random()-.5)*24,s:.25+Math.random()*.3,ph:Math.random()*6.28});c.set(cols[i%cols.length]);cl[i*3]=c.r;cl[i*3+1]=c.g;cl[i*3+2]=c.b;}
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));geo.setAttribute('color',new T.BufferAttribute(cl,3));
    if(!petalT)petalT=texDot(true);
    var o=new T.Points(geo,new T.PointsMaterial({size:.26,map:petalT,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.1}));o.frustumCulled=false;o.userData.dyn=true;scene.add(o);drift={o:o,D:D,N:N};
  }
  function tickWeather(dt){
    if(precip){var P=precip,a=P.o.geometry.attributes.position.array,cx=tgt.x,cz=tgt.z,canopyActive=P.rain&&phase==='night'&&ACTS.fireCanopy&&ACTS.fireCanopy.visible,canopyCenter=canopyActive?AWp(0,.45):null;
      for(var i=0;i<P.N;i++){var d=P.D[i];d.y-=(P.rain?13:1.1)*d.s*dt;if(!P.rain)d.x+=Math.sin(now*1.3+d.ph)*.3*dt;if(d.y<0){d.y+=16;d.x=(Math.random()-.5)*32;d.z=(Math.random()-.5)*32;}
        var x=cx+d.x,z=cz+d.z;
        // 雨落到天幕時從上方重新開始，不穿過遮住營火和座位的布面。
        if(canopyActive){if(Math.abs(x-canopyCenter.x)<2.4&&Math.abs(z-canopyCenter.z)<2.4){var al=toArea(x,z);if(Math.abs(al.x)<1.55&&al.z>-.95&&al.z<1.85){var roofY=2.95-Math.abs(al.z-.45)*(.53/1.4);if(d.y<roofY){d.y=16;d.x=(Math.random()-.5)*32;d.z=(Math.random()-.5)*32;x=cx+d.x;z=cz+d.z;}}}}
        if(P.rain){var j=i*6;a[j]=x;a[j+1]=d.y;a[j+2]=z;a[j+3]=x+.05;a[j+4]=d.y+.6;a[j+5]=z+.02;}else{var j2=i*3;a[j2]=x;a[j2+1]=d.y;a[j2+2]=z;}}
      P.o.geometry.attributes.position.needsUpdate=true;}
    if(drift){var Q=drift,b=Q.o.geometry.attributes.position.array;
      for(var k=0;k<Q.N;k++){var e=Q.D[k];e.y-=e.s*dt;e.x+=Math.sin(now*.9+e.ph)*.4*dt;e.z+=Math.cos(now*.7+e.ph)*.3*dt;if(e.y<0){e.y+=7;e.x=(Math.random()-.5)*24;e.z=(Math.random()-.5)*24;}b[k*3]=e.x;b[k*3+1]=e.y;b[k*3+2]=e.z;}
      Q.o.geometry.attributes.position.needsUpdate=true;}
  }
  /* ── 主島傍晚／晚上景觀（長椅看富士山夕陽、營火烤棉花糖）＋ 新遊樂區（原果樹坡：溜滑梯、雙人鞦韆、雨天涼亭＋五款輪流呈現寵物遊樂設施） ── */
  var actG=null,pgG=null,ACTS={hits:{}},PET_PG={set:0,autoT:95,swSpin:0},phase='',sunDisc=null,moonDisc=null,fireLight=null,sparkT=0,bothT=0;
  var FACE_OUT=AREA_ROT,FACE_IN=AREA_ROT+Math.PI,FACE_X=Math.atan2(Math.sin(AREA_A),-Math.cos(AREA_A));
  function AW(x,y,z){var q=AWp(x,z);return new T.Vector3(q.x,y,q.z);}
  function rod(g,a,b,r,col){var d=new T.Vector3().subVectors(b,a),m=mesh(cyl(r,r,d.length(),6),col);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());g.add(m);return m;}
  var SLIDE={deck:-2.04,start:-1.62,end:.10,ladderFoot:-2.92,ladderTop:-2.44,z:.2,
    approach:-3.10,landing:.20,walkZ:-1.10,climbTime:1.8,downTime:1.05,seatOffset:.27};
  function chuteAt(t){return new T.Vector3(SLIDE.start+(SLIDE.end-SLIDE.start)*t,
    SLIDE.seatOffset+(SLIDE_Y-SLIDE.seatOffset)*Math.pow(1-t,1.55),SLIDE.z);}
  function slideApproach(){return PGP(SLIDE.approach,PG_OZ+SLIDE.z);}
  function slideLanding(){return PGP(SLIDE.landing,PG_OZ+SLIDE.z);}
  function slidePath(x,y){return PGW(x,y,PG_OZ+SLIDE.z);}
  function phaseOf(h){return h>=5.5&&h<16.5?'day':h>=16.5&&h<19?'eve':'night';}
  function discTex(a,b){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,a);g.addColorStop(.42,a);g.addColorStop(.5,b);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
  function isVis(o){o=o&&o.parent;while(o){if(!o.visible)return false;o=o.parent;}return true;}
  function addActs(){
    actG=new T.Group();var c=AWp(0,0);actG.position.set(c.x,0,c.z);actG.rotation.y=AREA_ROT;scene.add(actG);
    // 新遊樂區主容器（放在樹屋旁大空地 west 圓心）
    pgG=new T.Group();pgG.rotation.y=PG_ROT;pgG.userData.dyn=true;
    if(LAND_GEO[PG_LAND]&&LAND_GEO[PG_LAND].g)LAND_GEO[PG_LAND].g.add(pgG);else{pgG.position.set(LAND_GEO[PG_LAND].c.x,0,LAND_GEO[PG_LAND].c.z);scene.add(pgG);}
    var EM=envMats(),V=function(x,y,z){return new T.Vector3(x,y,z);};
    function grp(){var g=new T.Group();g.visible=false;actG.add(g);return g;}
    function hitBox(g,kind,x,z,r,h,hr){var m=new T.Mesh(cyl(r,r,h,12),hitMat);m.position.set(x,h/2,z);m.rotation.y=.13;m.visible=false;m.userData={act:kind,hr:hr||Math.max(1.1,r+.15)};g.add(m);return m;}
    function box(g,w,h,d,col,x,y,z){var m=mesh(new T.BoxGeometry(w,h,d),col,x,y,z);g.add(m);return m;}

    // ── 新遊樂區地面鋪面與入口彩旗拱門 ──
    var pgDeco=new T.Group();pgG.add(pgDeco);
    var plaza=new T.Mesh(new T.CircleGeometry(3.26,48),new T.MeshToonMaterial({color:'#F4EBD4',gradientMap:GM}));
    plaza.rotation.x=-Math.PI/2;plaza.position.y=.006;plaza.receiveShadow=true;pgDeco.add(plaza);
    var plazaRim=new T.Mesh(new T.RingGeometry(3.22,3.38,48),new T.MeshToonMaterial({color:'#E5D1B0',gradientMap:GM}));
    plazaRim.rotation.x=-Math.PI/2;plazaRim.position.y=.008;plazaRim.receiveShadow=true;pgDeco.add(plazaRim);
    // 入口彩旗門柱＋繽紛三角旗
    [-1.32,1.32].forEach(function(px){
      pgDeco.add(mesh(cyl(.055,.068,1.86,8),EM.woodMid,px,.93,-3.38));
      pgDeco.add(mesh(cyl(.085,.098,.11,8),EM.woodDark,px,.055,-3.38));
      pgDeco.add(mesh(ball(.09,1),'#F6D27A',px,1.9,-3.38));
    });
    var flagCols=['#F2A497','#F6D27A','#A8D3E6','#B9DAA5','#F8C8D4','#D8C3EC','#F6D27A'];
    var archBulbM=glowMat('#FFF0C2','#FFD66E');
    for(var fi=0;fi<7;fi++){
      var t0=fi/7,t1=(fi+1)/7,tm=(t0+t1)/2;
      var x0=-1.32+2.64*t0,x1=-1.32+2.64*t1,xm=-1.32+2.64*tm;
      var y0=1.82-Math.sin(t0*Math.PI)*.24,y1=1.82-Math.sin(t1*Math.PI)*.24,ym=1.82-Math.sin(tm*Math.PI)*.24;
      rod(pgDeco,V(x0,y0,-3.38),V(x1,y1,-3.38),.012,'#8E6A55');
      var fl=mesh(cone(.095,.2,3),flagCols[fi],xm,ym-.1,-3.38);fl.rotation.x=Math.PI;fl.scale.set(1,1,.32);pgDeco.add(fl);
      var ab=new T.Mesh(ball(.032,1),archBulbM);ab.position.set(xm,ym+.02,-3.36);pgDeco.add(ab);
    }
    // 入口可愛踏腳石
    [[-.22,-3.65],[.24,-3.92],[-.18,-4.16]].forEach(function(st,si){
      var sm=mesh(cyl(.22,.24,.04,10),si%2?'#EFE4CC':'#E8DAC0',st[0],.018,st[1]);sm.scale.set(1.15,1,.82);sm.rotation.y=si*.7;pgDeco.add(sm);
    });
    bake(pgDeco);

    // ── 新遊樂區後半部（學和綾白天遊樂設施：溜滑梯、雙人鞦韆、雨天涼亭咖啡桌；全日保留，晚上亮串燈） ──
    var day=new T.Group();day.position.set(0,0,PG_OZ);day.userData.dyn=true;pgG.add(day);ACTS.day=day;
    var Y=SLIDE_Y,SX=SLIDE.deck,SZ=SLIDE.z;
    var sl=new T.Group();sl.name='playground-slide';sl.userData.dyn=true;day.add(sl);ACTS.slideG=sl;
    [SX-.34,SX+.34].forEach(function(x){[SZ-.35,SZ+.35].forEach(function(z){
      sl.add(mesh(cyl(.048,.054,Y+1.03,7),EM.woodLight,x,(Y+1.03)/2,z));
      sl.add(mesh(cyl(.08,.088,.1,7),EM.woodDark,x,.05,z));
    });});
    box(sl,.86,.10,.88,EM.woodMid,SX,Y-.07,SZ);
    box(sl,.84,.04,.84,EM.woodLight,SX,Y-.02,SZ);
    [SZ-.35,SZ+.35].forEach(function(z){
      box(sl,.76,.05,.045,EM.woodMid,SX,Y+.46,z);
      box(sl,.76,.035,.035,EM.woodLight,SX,Y+.24,z);
      [-.21,0,.21].forEach(function(x){sl.add(mesh(cyl(.02,.02,.45,5),EM.woodLight,SX+x,Y+.225,z));});
    });
    sl.add(mesh(gableGeo(1.08,.49,1.03),EM.shingle,SX,Y+1.02,SZ));
    box(sl,1.10,.04,.05,'#FFF1D8',SX,Y+1.49,SZ);
    sl.add(mesh(cyl(.015,.015,.28,5),'#8E6A55',SX,Y+1.64,SZ));
    var flg=mesh(cone(.083,.20,3),'#F6D27A',SX+.08,Y+1.71,SZ);flg.rotation.z=-Math.PI/2;sl.add(flg);
    [SZ-.29,SZ+.29].forEach(function(z){
      rod(sl,V(SLIDE.ladderFoot,0,z),V(SLIDE.ladderTop,Y,z),.039,'#A97B5B');
      rod(sl,V(SLIDE.ladderFoot,.43,z),V(SLIDE.ladderTop,Y+.43,z),.023,'#C99A6F');
    });
    for(var k=1;k<=7;k++){var f=k/8,rg=mesh(cyl(.027,.027,.61,6),'#E3C196',SLIDE.ladderFoot+(SLIDE.ladderTop-SLIDE.ladderFoot)*f,Y*f,SZ);rg.rotation.x=Math.PI/2;sl.add(rg);}
    for(var sg=0;sg<16;sg++){var a=chuteAt(sg/16),b=chuteAt((sg+1)/16),d=b.clone().sub(a),ang=Math.atan2(d.y,d.x),m=box(sl,d.length()+.025,.065,.69,'#F2A497',(a.x+b.x)/2,(a.y+b.y)/2,SZ);m.rotation.z=ang;
      [-.35,.35].forEach(function(dz){var rl=box(sl,d.length()+.025,.13,.05,'#F7D98B',(a.x+b.x)/2,(a.y+b.y)/2+.07,SZ+dz);rl.rotation.z=ang;});}
    sl.add(mesh(cyl(.11,.12,.22,7),EM.woodMid,SLIDE.end-.12,.11,SZ));
    sl.add(mesh(cyl(.09,.07,.12,8),'#C87A5B',SX+.14,.06,SZ+.57));
    sl.add(mesh(ball(.085,1),'#7FB36E',SX+.14,.15,SZ+.57));
    var spf=mesh(blossom5G(),'#FFF4D6',SX+.14,.22,SZ+.57);spf.scale.setScalar(.75);sl.add(spf);
    ACTS.slide={occ:null};
    // 下雨天：溜滑梯收起來，換成手繪紅瓦涼亭＋簷下暖光小串燈
    var gz=new T.Group();gz.userData.dyn=true;gz.visible=false;day.add(gz);ACTS.gazebo=gz;var GX=-1.4,GZ=.25;
    gz.add(mesh(cyl(1.1,1.15,.1,6),EM.woodMid,GX,.05,GZ));
    var postA=[];for(var pa=0;pa<6;pa++){var th=pa*Math.PI/3;postA.push([GX+Math.cos(th)*.95,GZ+Math.sin(th)*.95]);gz.add(mesh(cyl(.045,.05,1.85,6),'#FFFCF6',postA[pa][0],1.0,postA[pa][1]));}
    for(var ri=0;ri<6;ri++){if(ri===4)continue;var q0=postA[ri],q1=postA[(ri+1)%6];rod(gz,V(q0[0],.5,q0[1]),V(q1[0],.5,q1[1]),.025,'#FFFCF6');rod(gz,V(q0[0],.32,q0[1]),V(q1[0],.32,q1[1]),.02,'#FFFCF6');}
    gz.add(mesh(cyl(1.18,1.18,.08,6),'#FFFCF6',GX,1.94,GZ));gz.add(mesh(cone(1.44,.78,6),EM.shingle,GX,2.34,GZ));gz.add(mesh(ball(.08,1),'#F6D27A',GX,2.77,GZ));
    var gzBulbM=glowMat('#FFE8AE','#FFD56E');
    for(var gb0=0;gb0<6;gb0++){var ga0=(gb0+.5)*Math.PI/3;var gbm=new T.Mesh(ball(.042,1),gzBulbM);gbm.position.set(GX+Math.cos(ga0)*1.04,1.86,GZ+Math.sin(ga0)*1.04);gz.add(gbm);}
    gz.add(mesh(cyl(.32,.32,.04,14),'#FFFCF6',GX,.64,GZ));gz.add(mesh(cyl(.04,.06,.54,6),'#956C50',GX,.37,GZ));gz.add(mesh(cyl(.18,.2,.04,10),'#956C50',GX,.12,GZ));
    [-1,1].forEach(function(sd){var cx=GX+sd*.5;gz.add(mesh(cyl(.19,.19,.06,10),sd<0?'#CDE6BF':'#F8C8D4',cx,.43,GZ));[[.12,.12],[.12,-.12],[-.12,.12],[-.12,-.12]].forEach(function(l){gz.add(mesh(cyl(.02,.02,.4,4),'#956C50',cx+l[0],.2,GZ+l[1]));});box(gz,.06,.42,.36,'#956C50',cx+sd*.19,.66,GZ);});
    box(gz,.02,.02,.02,'#FFFFFF',GX,.1,GZ);
    gz.add(mesh(cyl(.13,.13,.015,14),'#FFFCF6',GX,.67,GZ+.08));var ck=mesh(new T.CylinderGeometry(.11,.11,.08,10,1,false,0,Math.PI/2.2),'#FFF1CF',GX-.02,.72,GZ+.06);gz.add(ck);gz.add(mesh(ball(.03,1),'#E2675A',GX+.03,.78,GZ+.1));gz.add(mesh(cyl(.06,.07,.02,8),'#F8C8D4',GX+.04,.765,GZ+.1));
    [['#F8C8D4',-.08],['#B9DAA5',0],['#F6D27A',.08]].forEach(function(mc){[.0,.035].forEach(function(dy){var m=mesh(ball(.035,1),mc[0],GX+mc[1],.68+dy,GZ-.12);m.scale.y=.55;gz.add(m);});});
    gz.add(mesh(cyl(.03,.035,.1,8),'#A8D3E6',GX+.1,.71,GZ+.2));gz.add(mesh(ball(.035,1),'#F2A497',GX+.1,.79,GZ+.2));
    var lamp=new T.Mesh(ball(.09,2),new T.MeshBasicMaterial({color:'#FFE3A0'}));lamp.position.set(GX,1.7,GZ);gz.add(lamp);gz.add(mesh(cyl(.008,.008,.2,3),'#594C43',GX,1.82,GZ));
    ACTS.cafe={occ:[null,null],x:[GX-.5,GX+.5],gx:GX,gz:GZ,cups:[],steamT:0};
    [-1,1].forEach(function(sd){var c=new T.Group();c.position.set(GX+sd*.17,.66,GZ-.02);c.add(mesh(cyl(.09,.09,.012,12),'#FFFCF6',0,0,0));c.add(mesh(cyl(.05,.04,.08,10),'#FFFCF6',0,.05,0));var cf=mesh(cyl(.045,.045,.005,10),'#6B4636',0,.09,0);c.add(cf);var hd=mesh(new T.TorusGeometry(.025,.008,4,8),'#FFFCF6',sd*.055,.05,0);hd.rotation.y=Math.PI/2;c.add(hd);c.userData.dyn=true;c.userData.rest=c.position.clone();gz.add(c);ACTS.cafe.cups.push(c);});
    // 雙人木紋盪鞦韆＋橫梁小串燈
    var SY=SWING_Y;
    [.45,2.35].forEach(function(x){
      rod(day,V(x,0,-.64),V(x,SY,0),.05,EM.woodMid);rod(day,V(x,0,.64),V(x,SY,0),.05,EM.woodMid);
      rod(day,V(x,.62,-.44),V(x,.62,.44),.03,EM.woodDark);
      day.add(mesh(ball(.072,1),'#F6D27A',x,SY+.06,0));
    });
    rod(day,V(.38,SY,0),V(2.42,SY,0),.056,EM.woodDark);
    var swBulbM=glowMat('#FFE9B0','#FFD56E');
    for(var sb0=0;sb0<5;sb0++){
      var sbx=.64+sb0*.38;
      var sbm=new T.Mesh(ball(.036,1),swBulbM);sbm.position.set(sbx,SY-.07,.06);day.add(sbm);
      var sbw=PGW(sbx,SY-.07,PG_OZ+.06);halo(sbw.x,sbw.y,sbw.z,.55,'#FFE6A0');
    }
    for(var vl=0;vl<6;vl++){var vx=.6+vl*.31,lv0=mesh(leafG('oval'),vl%2?'#7FB36E':'#95C57F',vx,SY+.02,(vl%2?.05:-.05));lv0.scale.setScalar(.18);lv0.rotation.set(.4,vl*1.2,.3);day.add(lv0);}
    ACTS.swing={occ:[null,null],x:[1.0,1.8],seat:[],phi:[0,0],vel:[0,0],amp:[0,0]};
    ACTS.swing.x.forEach(function(x,i){
      var g=new T.Group();g.position.set(x,SY,0);g.userData.dyn=true;day.add(g);
      [-.2,.2].forEach(function(dx){g.add(mesh(cyl(.014,.014,1.5,5),'#D2B086',dx,-.75,0));g.add(mesh(ball(.024,0),'#8E6A55',dx,-.03,0));});
      g.add(mesh(new T.BoxGeometry(.52,.055,.28),'#C99A6F',0,-1.505,0));
      g.add(mesh(new T.BoxGeometry(.44,.045,.23),['#B8DCA3','#F6C0C8'][i],0,-1.47,0));
      ACTS.swing.seat.push(g);
    });

    // ── 新遊樂區前半部：五款毛孩專屬繪本風 3D 遊樂設施（兩組輪流呈現）＋ 彩虹風車切換柱 ──
    var petG=new T.Group();petG.userData.dyn=true;pgG.add(petG);
    var setA=new T.Group();setA.userData.dyn=true;petG.add(setA);PET_PG.setA=setA;
    var setB=new T.Group();setB.userData.dyn=true;setB.visible=false;petG.add(setB);PET_PG.setB=setB;

    // 1) 繪本風原木貓屋跳台＆毛線球＋彈簧逗貓棒（Set A：面向入口 -z，多層立體＋雙動態玩具，Pillow 最愛！）
    var twX=-2.1,twZ=-1.05,twG=new T.Group();twG.position.set(twX,0,twZ);twG.userData.dyn=true;setA.add(twG);
    // 寬敞暖橡木底座＋奶油毛氈墊
    twG.add(mesh(cyl(.68,.73,.09,18),EM.woodLight,0,.045,0));
    twG.add(mesh(cyl(.61,.63,.03,18),'#FAF1DE',0,.095,0));
    // 下層圓形貓咪小屋（朝 -z 面向鏡頭：可愛貓耳造型拱門＋粉紅軟墊＋金色肉球小牌）
    var hX=-.18,hZ=.1;
    twG.add(mesh(cyl(.36,.38,.52,16),'#F6E8CC',hX,.35,hZ));
    twG.add(mesh(cyl(.39,.4,.07,16),EM.woodMid,hX,.63,hZ));
    twG.add(mesh(cyl(.33,.34,.04,16),'#CBE3BE',hX,.68,hZ));
    // 貓臉造型門洞（深暖棕門洞＋兩隻尖貓耳切口＋裡面粉紅軟墊）
    var door=mesh(cyl(.15,.15,.08,14),'#4E3E37',hX,.29,hZ-.33);door.rotation.x=Math.PI/2;twG.add(door);
    [-.1,.1].forEach(function(dx){var de=mesh(cone(.065,.11,4),'#4E3E37',hX+dx,.42,hZ-.33);de.scale.set(1,1,.5);twG.add(de);});
    var inPad=mesh(cyl(.13,.13,.04,12),'#F7C5CE',hX,.15,hZ-.31);inPad.scale.set(1,1,.6);twG.add(inPad);
    // 門頂金色肉球徽章
    twG.add(mesh(ball(.032,1),'#F6D27A',hX,.52,hZ-.37));
    [-.038,0,.038].forEach(function(px){twG.add(mesh(ball(.016,0),'#F6D27A',hX+px,.56,hZ-.37));});
    // 底座旁的小盆栽貓草＋斜坡貓抓板
    twG.add(mesh(cyl(.095,.075,.12,10),'#D4886A',-.54,.15,-.26));
    for(var cp=0;cp<4;cp++){var ca=cp*1.57+.4,cl=mesh(leafG('oval'),cp%2?'#7FB36E':'#9AC884',-.54+Math.cos(ca)*.05,.24,-.26+Math.sin(ca)*.05);cl.scale.setScalar(.24);cl.rotation.set(.5,ca,.2);twG.add(cl);}
    var ramp=mesh(new T.BoxGeometry(.22,.05,.46),'#DEC49E',.34,.22,-.32);ramp.rotation.x=.55;twG.add(ramp);
    // 兩根粗纏麻繩抓柱（高柱從貓屋頂直上 1.52m、中柱到 0.86m）
    twG.add(mesh(cyl(.085,.092,.86,10),'#DFC8A6',hX,1.08,hZ));
    for(var sr=0;sr<6;sr++){var tr0=mesh(new T.TorusGeometry(.092,.015,5,12),'#C5A67C',hX,.74+sr*.13,hZ);tr0.rotation.x=Math.PI/2;twG.add(tr0);}
    var mX=.34,mZ=-.08;
    twG.add(mesh(cyl(.076,.084,.76,10),'#DFC8A6',mX,.47,mZ));
    for(var sr2=0;sr2<5;sr2++){var tr1=mesh(new T.TorusGeometry(.084,.014,5,12),'#C5A67C',mX,.18+sr2*.13,mZ);tr1.rotation.x=Math.PI/2;twG.add(tr1);}
    // 兩柱之間垂掛的粉橘布吊床
    var ham=mesh(new T.CylinderGeometry(.22,.22,.32,12,1,true,Math.PI*.15,Math.PI*.7),'#F8D3C5',(hX+mX)/2,.78,(hZ+mZ)/2);
    ham.rotation.z=Math.PI/2;ham.rotation.y=-.35;twG.add(ham);
    // 中層奶油雲朵跳台（y=0.86，面向前右方）
    twG.add(mesh(cyl(.31,.33,.065,14),EM.woodMid,mX,.86,mZ));
    twG.add(mesh(cyl(.27,.28,.04,14),'#FFF3D4',mX,.9,mZ));
    // 中層邊緣：彈簧羽毛逗貓棒（隨時微晃，貓咪跳過或點擊就會ㄉㄨㄞ ㄉㄨㄞ大晃！）
    var spPiv=new T.Group();spPiv.position.set(mX+.18,.91,mZ-.16);spPiv.userData.dyn=true;twG.add(spPiv);
    for(var sw0=0;sw0<4;sw0++){var spR=mesh(new T.TorusGeometry(.026,.007,5,10),'#E5BD67',0,.04+sw0*.045,0);spR.rotation.x=Math.PI/2;spPiv.add(spR);}
    spPiv.add(mesh(cyl(.009,.009,.22,5),'#E5BD67',0,.27,0));
    var fHead=new T.Group();fHead.position.set(0,.4,0);spPiv.add(fHead);
    fHead.add(mesh(ball(.045,1),'#F6D27A',0,0,0));
    [['#F29A8E',-.28,.04],['#A8D3E6',0,.07],['#F8C8D4',.28,.04]].forEach(function(ft){
      var fm=mesh(cone(.038,.16,5),ft[0],Math.sin(ft[1])*.06,ft[2]+.06,0);fm.scale.set(1,1,.4);fm.rotation.z=-ft[1];fHead.add(fm);
    });
    // 頂層皇家貓耳觀景軟窩（y=1.52，貓耳背板放在 +z 後側，面向鏡頭像小王座！）
    twG.add(mesh(cyl(.44,.46,.075,16),EM.woodMid,hX,1.5,hZ));
    var nestRim=mesh(new T.TorusGeometry(.37,.09,8,18),'#F7C5CE',hX,1.58,hZ);nestRim.rotation.x=Math.PI/2;twG.add(nestRim);
    twG.add(mesh(cyl(.34,.35,.05,16),'#FFF8EE',hX,1.55,hZ));
    // 後側立體貓耳木背板＋小黃蝴蝶結
    var bkArc=mesh(cyl(.28,.32,.07,12),EM.woodMid,hX,1.66,hZ+.37);bkArc.rotation.x=Math.PI/2;bkArc.scale.set(1.15,.65,.55);twG.add(bkArc);
    [-.18,.18].forEach(function(ex){
      var ear=mesh(cone(.13,.24,4),EM.woodMid,hX+ex,1.82,hZ+.36);ear.scale.set(1,1,.42);ear.rotation.z=ex>0?-.15:.15;twG.add(ear);
      var ein=mesh(cone(.072,.14,4),'#F4A9B4',hX+ex,1.81,hZ+.32);ein.scale.set(1,1,.32);ein.rotation.z=ex>0?-.15:.15;twG.add(ein);
    });
    // 蝴蝶結在貓耳背板中央
    [-.06,.06].forEach(function(bx){var bw=mesh(cone(.045,.09,4),'#F6D27A',hX+bx,1.74,hZ+.32);bw.rotation.z=bx>0?Math.PI/2:-Math.PI/2;twG.add(bw);});
    twG.add(mesh(ball(.028,1),'#F2A497',hX,1.74,hZ+.32));
    // 前伸原木吊臂＋大大一顆珊瑚粉毛線球＋小金鈴鐺（垂在 -z 前方，鏡頭超清楚！）
    rod(twG,V(hX+.08,1.46,hZ-.06),V(.32,1.46,-.34),.03,EM.woodDark);
    twG.add(mesh(ball(.045,1),'#F6D27A',.32,1.46,-.34));
    var yarnPiv=new T.Group();yarnPiv.position.set(.32,1.45,-.34);yarnPiv.userData.dyn=true;twG.add(yarnPiv);
    yarnPiv.add(mesh(cyl(.01,.01,.62,5),'#DFC6A2',0,-.31,0));
    yarnPiv.add(mesh(ball(.034,1),'#F6D27A',0,-.56,0));
    var yBall=new T.Group();yBall.position.set(0,-.7,0);yarnPiv.add(yBall);
    yBall.add(mesh(ball(.14,2),'#F28D82',0,0,0));
    for(var yr=0;yr<4;yr++){var yt=mesh(new T.TorusGeometry(.134,.02,6,14),yr%2?'#F9B7AE':'#DE766B',0,0,0);yt.rotation.set(yr*.75,yr*1.05,yr*.45);yBall.add(yt);}
    // 底座旁可愛薄荷小魚布偶
    var miniFish=mesh(ball(.07,1),'#A8D3E6',-.34,.15,-.44);miniFish.scale.set(1.45,.78,.72);miniFish.rotation.y=.4;twG.add(miniFish);
    var miniTail=mesh(cone(.05,.09,3),'#7EBCD8',-.44,.15,-.48);miniTail.rotation.z=Math.PI/2;miniTail.rotation.y=.4;twG.add(miniTail);
    PET_PG.tower={g:twG,x:twX,z:twZ,yarn:yarnPiv,spring:spPiv,phi:0,vel:0,spPhi:0,spVel:0,occ:null};

    // 2) 企鵝戲水小池＆迷你冰滑道（Set A 中：雪球 最愛）
    var plX=0.0,plZ=-1.92,plG=new T.Group();plG.position.set(plX,0,plZ);plG.userData.dyn=true;setA.add(plG);
    var poolRim=mesh(new T.TorusGeometry(.82,.1,8,28),'#E2F1F8',0,.1,0);poolRim.rotation.x=Math.PI/2;plG.add(poolRim);
    plG.add(mesh(cyl(.8,.86,.12,24),'#C7E4F2',0,.06,0));
    var pWat=new T.Mesh(new T.CircleGeometry(.77,28),new T.MeshToonMaterial({color:'#7CD3F0',gradientMap:GM,transparent:true,opacity:.88}));
    pWat.rotation.x=-Math.PI/2;pWat.position.y=.135;plG.add(pWat);
    var poolRipples=[];
    for(var pr=0;pr<2;pr++){var rp=new T.Mesh(new T.RingGeometry(.18,.23,24),new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.55,depthWrite:false}));rp.rotation.x=-Math.PI/2;rp.position.set(0,.145,0);rp.userData={ph:pr*.5,dyn:true};plG.add(rp);poolRipples.push(rp);}
    // 迷你雪藍冰滑道（左側起跳，滑入水池中央）
    [[-.92,-.18],[-.92,.18],[-.56,-.18],[-.56,.18]].forEach(function(q){plG.add(mesh(cyl(.035,.04,.86,6),'#B7DFF0',q[0],.43,q[1]));});
    box(plG,.44,.07,.44,'#EDF8FC',-.74,.84,0);
    // 小階梯
    [-.14,.14].forEach(function(zz){rod(plG,V(-1.18,0,zz),V(-.92,.84,zz),.024,'#A8D3E6');});
    for(var pk=1;pk<=4;pk++){var pf=pk/5,prg=mesh(cyl(.018,.018,.32,5),'#FFFCF6',-1.18+.26*pf,.84*pf,0);prg.rotation.x=Math.PI/2;plG.add(prg);}
    // 彎曲冰滑道
    function iceAt(t){return new T.Vector3(-.56+.58*t,.16+.68*Math.pow(1-t,1.65),0);}
    for(var isg=0;isg<6;isg++){var ia=iceAt(isg/6),ib=iceAt((isg+1)/6),idv=ib.clone().sub(ia),iang=Math.atan2(idv.y,idv.x);
      var im=box(plG,idv.length()+.025,.045,.34,'#D6F1FA',(ia.x+ib.x)/2,(ia.y+ib.y)/2,0);im.rotation.z=iang;
      [-.19,.19].forEach(function(dz){var irl=box(plG,idv.length()+.025,.08,.032,'#9CD2EA',(ia.x+ib.x)/2,(ia.y+ib.y)/2+.05,dz);irl.rotation.z=iang;});}
    // 小冰柱裝飾與浮水小黃鴨
    [-.86,-.72,-.58].forEach(function(ix,ii){var ic=mesh(cone(.032,.14+(ii%2)*.05,5),'#E6F7FF',ix,.75,.21);ic.rotation.x=Math.PI;plG.add(ic);});
    var pDuck=new T.Group();pDuck.position.set(.34,.18,.18);pDuck.userData.dyn=true;plG.add(pDuck);
    var dkB=mesh(ball(.095,1),'#F7D45E',0,0,0);dkB.scale.set(1.2,.82,.95);pDuck.add(dkB);
    pDuck.add(mesh(ball(.065,1),'#F7D45E',.075,.075,0));
    var dkBk=mesh(cone(.026,.055,5),'#F29A4B',.14,.07,0);dkBk.rotation.z=-Math.PI/2;pDuck.add(dkBk);
    pDuck.add(mesh(ball(.012,0),'#3E3A39',.1,.095,.042));pDuck.add(mesh(ball(.012,0),'#3E3A39',.1,.095,-.042));
    PET_PG.pool={g:plG,x:plX,z:plZ,iceAt:iceAt,duck:pDuck,ripples:poolRipples,splash:0,occ:null};

    // 3) 木框小彈跳床（Set A 右：薩摩耶最愛，三隻也能輪流玩）
    var trX=2.1,trZ=-1.05,trG=new T.Group();trG.position.set(trX,0,trZ);trG.userData.dyn=true;setA.add(trG);
    for(var tl=0;tl<6;tl++){var ta=tl/6*Math.PI*2;rod(trG,V(Math.cos(ta)*.72,0,Math.sin(ta)*.72),V(Math.cos(ta)*.66,.29,Math.sin(ta)*.66),.036,EM.woodDark);}
    var trRim=mesh(new T.TorusGeometry(.68,.068,8,24),EM.woodMid,0,.29,0);trRim.rotation.x=Math.PI/2;trG.add(trRim);
    var padCols=['#F2A497','#F6D27A','#A8D3E6','#B9DAA5'];
    for(var pd=0;pd<8;pd++){var pa0=pd/8*Math.PI*2,pm=mesh(new T.BoxGeometry(.22,.055,.11),padCols[pd%4],Math.cos(pa0)*.62,.325,Math.sin(pa0)*.62);pm.rotation.y=-pa0+Math.PI/2;trG.add(pm);}
    var trMat=new T.Group();trMat.position.set(0,.295,0);trMat.userData.dyn=true;trG.add(trMat);
    trMat.add(mesh(cyl(.56,.56,.03,22),'#DFF0D4',0,0,0));
    var trStar=mesh(cyl(.18,.18,.034,6),'#F6D27A',0,.005,0);trMat.add(trStar);
    // 旁邊滾動的彩虹小沙灘球
    var bBall=new T.Group();bBall.position.set(.82,.15,.36);bBall.userData.dyn=true;trG.add(bBall);
    bBall.add(mesh(ball(.15,2),'#FFFCF6',0,0,0));
    ['#F2A497','#A8D3E6','#F6D27A'].forEach(function(bc,bi){var bs=mesh(new T.TorusGeometry(.145,.022,6,14),bc,0,0,0);bs.rotation.y=bi*Math.PI/3;bBall.add(bs);});
    PET_PG.tramp={g:trG,x:trX,z:trZ,mat:trMat,ball:bBall,dip:0,vel:0,occ:null};

    // 4) 繪本風寵物翹翹板（Set B 左：雙寵同樂！）
    var ssX=-1.52,ssZ=-1.35,ssG=new T.Group();ssG.position.set(ssX,0,ssZ);ssG.userData.dyn=true;setB.add(ssG);
    [-.16,.16].forEach(function(sz){
      rod(ssG,V(-.28,0,sz),V(0,.39,sz),.036,EM.woodDark);
      rod(ssG,V(.28,0,sz),V(0,.39,sz),.036,EM.woodDark);
      rod(ssG,V(-.22,.14,sz),V(.22,.14,sz),.024,EM.woodMid);
    });
    var ssAx=mesh(cyl(.042,.042,.44,10),'#E8B95B',0,.39,0);ssAx.rotation.x=Math.PI/2;ssG.add(ssAx);
    var ssBeam=new T.Group();ssBeam.position.set(0,.41,0);ssBeam.userData.dyn=true;ssG.add(ssBeam);
    box(ssBeam,2.14,.068,.34,'#F7E7C6',0,0,0);
    box(ssBeam,2.08,.025,.08,'#F2A497',0,.038,.13);box(ssBeam,2.08,.025,.08,'#A8D3E6',0,.038,-.13);
    [-.82,.82].forEach(function(sx,si){
      ssBeam.add(mesh(cyl(.17,.18,.045,12),si===0?'#B9DAA5':'#F8C8D4',sx,.052,0));
      var hx=sx+(si===0?.24:-.24);
      [-.1,.1].forEach(function(hz){ssBeam.add(mesh(cyl(.016,.016,.24,6),EM.woodDark,hx,.15,hz));});
      var hbar=mesh(cyl(.018,.018,.24,6),'#F6D27A',hx,.27,0);hbar.rotation.x=Math.PI/2;ssBeam.add(hbar);
    });
    PET_PG.seesaw={g:ssG,x:ssX,z:ssZ,beam:ssBeam,tilt:0,vel:0,t:0,occ:[null,null]};

    // 5) 迷你旋轉小木馬（Set B 右：三寵同樂＋夜晚暖光小燈泡！）
    var crX=1.52,crZ=-1.35,crG=new T.Group();crG.position.set(crX,0,crZ);crG.userData.dyn=true;setB.add(crG);
    crG.add(mesh(cyl(1.08,1.14,.12,24),'#F5E5C6',0,.06,0));
    var crTrim=mesh(new T.TorusGeometry(1.08,.038,6,28),'#F2A497',0,.11,0);crTrim.rotation.x=Math.PI/2;crG.add(crTrim);
    var crTurn=new T.Group();crTurn.position.set(0,.12,0);crTurn.userData.dyn=true;crG.add(crTurn);
    crTurn.add(mesh(cyl(.98,.98,.03,24),'#FFF7E8',0,.015,0));
    // 金色中柱與紅白條紋童話帳篷屋頂（稍微挑高讓大隻薩摩耶搭木馬也清晰可愛）
    crTurn.add(mesh(cyl(.11,.14,1.92,12),'#F3CE72',0,.98,0));
    crTurn.add(mesh(cyl(.19,.22,.1,12),'#F2A497',0,.08,0));
    var tentColors=['#F2A497','#FFFCF6'];
    for(var ts=0;ts<12;ts++){
      var a0=ts/12*Math.PI*2,a1=(ts+1)/12*Math.PI*2,R0=1.14,H0=1.98,H1=2.48;
      var tri=new T.BufferGeometry();
      tri.setAttribute('position',new T.Float32BufferAttribute([0,H1,0,Math.cos(a0)*R0,H0,Math.sin(a0)*R0,Math.cos(a1)*R0,H0,Math.sin(a1)*R0],3));
      tri.computeVertexNormals();
      crTurn.add(mesh(tri,new T.MeshToonMaterial({color:tentColors[ts%2],gradientMap:GM,side:T.DoubleSide})));
    }
    crTurn.add(mesh(cyl(1.15,1.15,.09,24),'#F6D27A',0,1.96,0));
    var topStar=mesh(new T.OctahedronGeometry(.14,0),'#F6D27A',0,2.6,0);crTurn.add(topStar);
    // 簷下 8 顆暖光小燈泡（夜晚超夢幻！）
    var crBulbM=glowMat('#FFF2C6','#FFD45E');
    for(var cb=0;cb<8;cb++){
      var ca=cb/8*Math.PI*2;
      var cbm=new T.Mesh(ball(.042,1),crBulbM);cbm.position.set(Math.cos(ca)*1.14,1.89,Math.sin(ca)*1.14);crTurn.add(cbm);
    }
    // 晚上圍繞旋轉木馬頂部的柔和暖光暈（靜止位置即可柔和照亮）
    var crW=PGW(crX,2.04,crZ);halo(crW.x,crW.y,crW.z,1.55,'#FFE39C');
    // 三匹粉嫩小木馬（薄荷綠、櫻花粉、奶油黃）
    var crPonies=[],ponyCols=[['#B9DAA5','#8BBF78'],['#F8C8D4','#E995A8'],['#F6D27A','#E2AE4B']];
    for(var pi0=0;pi0<3;pi0++){
      var pa2=pi0*Math.PI*2/3,pr2=.66,px2=Math.cos(pa2)*pr2,pz2=Math.sin(pa2)*pr2;
      crTurn.add(mesh(cyl(.02,.02,1.9,6),'#E8C46A',px2,.97,pz2));
      var poG=new T.Group();poG.position.set(px2,.42,pz2);poG.rotation.y=-pa2;poG.userData.dyn=true;crTurn.add(poG);
      // 木馬身體（朝切線 +z 方向）
      var pb=mesh(ball(.15,1),ponyCols[pi0][0],0,0,0);pb.scale.set(.78,.85,1.48);poG.add(pb);
      var pn=mesh(cyl(.055,.075,.22,7),ponyCols[pi0][0],0,.14,.14);pn.rotation.x=.38;poG.add(pn);
      var ph=mesh(ball(.08,1),ponyCols[pi0][0],0,.23,.22);ph.scale.set(.85,.82,1.3);poG.add(ph);
      [-.035,.035].forEach(function(ex){poG.add(mesh(cone(.022,.06,4),ponyCols[pi0][1],ex,.3,.19));});
      var pm2=mesh(new T.BoxGeometry(.032,.16,.07),ponyCols[pi0][1],0,.18,.1);pm2.rotation.x=.35;poG.add(pm2);
      var sad=mesh(new T.BoxGeometry(.16,.04,.16),'#FFFCF6',0,.11,0);poG.add(sad);
      var ptl=mesh(cone(.038,.16,5),ponyCols[pi0][1],0,.02,-.24);ptl.rotation.x=-.95;poG.add(ptl);
      [[-.06,.11],[.06,.11],[-.06,-.12],[.06,-.12]].forEach(function(lg){poG.add(mesh(cyl(.022,.02,.18,5),'#FFFCF6',lg[0],-.14,lg[1]));});
      crPonies.push({g:poG,ang:pa2,r:pr2,ph:pi0*2.1});
    }
    PET_PG.carousel={g:crG,x:crX,z:crZ,turn:crTurn,ponies:crPonies,ang:0,spd:.55,occ:[null,null,null]};

    // 6) 彩虹風車輪換切換柱（擺在入口彩旗柱外側並面向入口，點一下立刻切換 專屬玩耍組 ⇄ 毛孩同樂組！）
    var swX=2.16,swZ=-3.05,swG=new T.Group();swG.position.set(swX,0,swZ);swG.rotation.y=Math.PI;swG.userData.dyn=true;petG.add(swG);
    swG.add(mesh(cyl(.048,.06,1.16,7),EM.woodDark,0,.58,0));
    swG.add(mesh(cyl(.11,.13,.08,8),EM.woodMid,0,.04,0));
    // 小切換牌（寫上「換設施」圖案）
    var swC=document.createElement('canvas');swC.width=192;swC.height=88;var sx0=swC.getContext('2d');
    sx0.fillStyle='#FFFCF6';rr(sx0,4,4,184,80,18);sx0.fill();sx0.lineWidth=6;sx0.strokeStyle='#8E6A55';sx0.stroke();
    sx0.fillStyle='#5A3E2B';sx0.font='bold 34px Huninn, "PingFang TC", sans-serif';sx0.textAlign='center';sx0.textBaseline='middle';sx0.fillText('換設施',96,46);
    var swTx=new T.CanvasTexture(swC);swTx.colorSpace=T.SRGBColorSpace;
    var swPl=new T.Mesh(new T.BoxGeometry(.56,.26,.05),new T.MeshToonMaterial({map:swTx,gradientMap:GM}));
    swPl.position.set(0,.78,.03);swG.add(swPl);
    // 四葉彩虹風車
    var pwG=new T.Group();pwG.position.set(0,1.24,.06);pwG.userData.dyn=true;swG.add(pwG);
    ['#F2A497','#F6D27A','#A8D3E6','#B9DAA5'].forEach(function(pc,pi2){
      var bl=new T.Group();bl.rotation.z=pi2*Math.PI/2;
      var leaf=mesh(cone(.11,.24,3),pc,.09,.12,0);leaf.scale.set(1,1,.25);leaf.rotation.z=-.55;bl.add(leaf);pwG.add(bl);
    });
    pwG.add(mesh(ball(.045,1),'#FFFCF6',0,0,.02));
    PET_PG.sw={g:swG,wheel:pwG,x:swX,z:swZ};

    // 新遊樂區所有設施的點擊碰撞體（掛在 ACTS.hits.all，由 isVis 判斷目前顯示者才可點）
    ACTS.hits.all=(ACTS.hits.all||[]).concat([
      hitBox(sl,'slide',-1.53,SLIDE.z,1.60,3.60,1.72),
      hitBox(day,'swing',1.4,0,1.05,2.2,1.3),
      hitBox(gz,'cafe',GX,GZ,1.15,2.4,1.35),
      hitBox(setA,'pet_tower',twX,twZ,1.02,2.15,1.15),
      hitBox(setA,'pet_pool',plX,plZ,1.15,1.5,1.25),
      hitBox(setA,'pet_tramp',trX,trZ,.95,1.4,1.05),
      hitBox(setB,'pet_seesaw',ssX,ssZ,1.25,1.3,1.3),
      hitBox(setB,'pet_carousel',crX,crZ,1.25,2.4,1.35),
      hitBox(petG,'pet_switch',swX,swZ,.68,1.6,.75)
    ]);
    ACTS.hits.day=[];

    // ── 主島原位保留：傍晚夕陽長椅（正對富士山！）與 晚上暖心營火烤棉花糖 ──
    var eve=grp();ACTS.eve=eve;
    [.3,.42,.54].forEach(function(sz){box(eve,1.84,.045,.095,EM.woodMid,0,.43,sz);});
    [.62,.76,.9].forEach(function(sy){box(eve,1.84,.09,.042,EM.woodMid,0,sy,.19);});
    box(eve,1.9,.055,.07,EM.woodDark,0,.96,.19);
    [-.84,.84].forEach(function(x){
      box(eve,.065,.43,.065,'#594C43',x,.21,.58);box(eve,.065,.94,.065,'#594C43',x,.47,.2);
      box(eve,.06,.05,.46,'#594C43',x,.41,.39);
      box(eve,.075,.045,.46,'#956C50',x,.6,.4);
      box(eve,.055,.19,.055,'#594C43',x,.5,.58);
    });
    box(eve,.6,.05,.36,'#CDE6BF',-.42,.48,.42);box(eve,.6,.05,.36,'#F8C8D4',.42,.48,.42);
    // 兩端軟綿綿小抱枕
    [[-.72,'#F7E3A8',.25],[.72,'#FFF2EA',-.25]].forEach(function(pl){var pm=mesh(ball(.11,1),pl[1],pl[0],.58,.32);pm.scale.set(.85,.95,.62);pm.rotation.z=pl[2];eve.add(pm);});
    // 鍛鐵彎頸路燈＋暖黃六角燈罩＋柔光光暈
    eve.add(mesh(cyl(.14,.18,.14,8),'#594C43',-1.26,.07,-.1));
    eve.add(mesh(cyl(.04,.06,2.14,7),'#4E443E',-1.26,1.12,-.1));
    rod(eve,V(-1.26,2.16,-.1),V(-1.02,2.28,.06),.028,'#4E443E');
    rod(eve,V(-1.02,2.28,.06),V(-.95,2.14,.1),.02,'#4E443E');
    eve.add(mesh(cone(.2,.13,6),'#4E443E',-.95,2.14,.1));
    var eveGlow=glowMat('#FFE8A6','#FFD574');
    var bulb=new T.Mesh(cyl(.11,.085,.2,6),eveGlow);bulb.position.set(-.95,1.98,.1);bulb.userData.dyn=true;eve.add(bulb);
    eve.add(mesh(cone(.09,.07,6),'#4E443E',-.95,1.85,.1));
    if(!haloTex){var hc=document.createElement('canvas');hc.width=hc.height=64;var hg=hc.getContext('2d'),hgr=hg.createRadialGradient(32,32,0,32,32,32);hgr.addColorStop(0,'rgba(255,240,190,.9)');hgr.addColorStop(.4,'rgba(255,220,140,.35)');hgr.addColorStop(1,'rgba(255,210,120,0)');hg.fillStyle=hgr;hg.fillRect(0,0,64,64);haloTex=new T.CanvasTexture(hc);}
    var eveHalo=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:new T.Color('#FFE094'),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.68}));
    eveHalo.position.set(-.95,1.98,.1);eveHalo.scale.setScalar(1.15);eveHalo.userData.dyn=true;eve.add(eveHalo);
    // 長椅旁的立體五瓣野花
    for(var fl=0;fl<7;fl++){var fx0=(fl<4?-1:1)*(1.08+(fl%3)*.24),fz0=.35+(fl%3)*.26;var ef=mesh(blossom5G(),['#F8C8D4','#F6D27A','#FFFFFF','#D8C3EC'][fl%4],fx0,.055,fz0);ef.scale.setScalar(.72);ef.rotation.y=fl*1.1;eve.add(ef);var elv=mesh(leafG('arch'),'#7FB36E',fx0,.02,fz0);elv.scale.setScalar(.22);elv.rotation.set(.3,fl*1.5,0);eve.add(elv);}
    ACTS.bench={occ:[null,null],x:[-.42,.42]};
    ACTS.hits.eve=[hitBox(eve,'bench',0,.35,1.1,1.3)];
    // 晚上：暖心營火（苔石圈、交叉柴火＋發亮炭火、四層躍動火苗、雕刻大木頭坐凳＋棉花糖點心盤）
    var night=grp();ACTS.night=night;
    for(var st=0;st<12;st++){var sa=st/12*Math.PI*2,sr=.42+(st%2)*.04,sm=mesh(new T.DodecahedronGeometry(.095+(st%3)*.015),st%3?'#A69F98':'#8E8882',Math.cos(sa)*sr,.055,.3+Math.sin(sa)*sr);sm.scale.set(1.15,.68,1);sm.rotation.y=sa;night.add(sm);}
    // 炭火灰床與發紅木炭
    night.add(mesh(cyl(.35,.38,.05,12),'#4A423E',0,.025,.3));
    var emberMat=glowMat('#D95628','#FF6B2B');
    for(var em=0;em<7;em++){var ea=em*2.399,er=.06+(em%3)*.085,emb=new T.Mesh(new T.DodecahedronGeometry(.05),emberMat);emb.position.set(Math.cos(ea)*er,.06,.3+Math.sin(ea)*er);emb.scale.y=.55;emb.userData.dyn=true;night.add(emb);}
    [0,1.05,2.1,3.15,4.2,5.25].forEach(function(a,li){rod(night,V(Math.cos(a)*.34,.02,.3+Math.sin(a)*.34),V(Math.cos(a+2.2)*.07,li%2?.44:.52,.3+Math.sin(a+2.2)*.07),.046,li%2?'#7D5B47':'#916B53');});
    ACTS.flames=[];[['#FF7A2F',.25,.66,0,0],['#FFA83D',.18,.52,.06,.03],['#FFD86B',.12,.38,-.05,-.03],['#FFF5C0',.075,.24,.01,.02]].forEach(function(q){var m=new T.Mesh(cone(q[1],q[2],7),new T.MeshBasicMaterial({color:q[0],transparent:true,opacity:.92}));m.position.set(q[3],.1+q[2]/2,.3+q[4]);m.userData.dyn=true;night.add(m);ACTS.flames.push({m:m,h:q[2]});});
    // 雕刻原木長凳＋兩側墊木＋木紋年輪
    var lg=mesh(cyl(.17,.175,1.96,10),EM.bark,0,.17,1.15);lg.rotation.z=Math.PI/2;night.add(lg);
    [-.65,.65].forEach(function(cx){night.add(mesh(cyl(.09,.1,.14,7),EM.woodDark,cx,.07,1.15));});
    [-.98,.98].forEach(function(x){var ec=mesh(cyl(.14,.14,.02,10),'#E2C195',x,.17,1.15);ec.rotation.z=Math.PI/2;night.add(ec);var ec2=mesh(cyl(.085,.085,.025,10),'#C99A6F',x,.17,1.15);ec2.rotation.z=Math.PI/2;night.add(ec2);});
    // 可愛的木墩點心桌＋瓷盤與胖胖棉花糖
    night.add(mesh(cyl(.18,.21,.22,9),'#916B53',1.26,.11,1.02));
    night.add(mesh(cyl(.16,.16,.02,9),'#E2C195',1.26,.225,1.02));
    night.add(mesh(cyl(.13,.11,.02,12),'#FFFCF6',1.26,.245,1.02));
    for(var mm=0;mm<3;mm++)night.add(mesh(cyl(.038,.038,.055,8),'#FFFFFF',1.2+mm*.06,.275,1.02+(mm===1?-.04:.02)));
    // 雨夜營火天幕：四角木柱、雙坡帆布與暖色燈串；乾燥的晚上保持原來的營火。
    var tarp=new T.Group();tarp.userData.dyn=true;tarp.visible=wx.w==='rain';night.add(tarp);ACTS.fireCanopy=tarp;
    var edgeY=2.42,ridgeY=2.95,z0=-.95,zm=.45,z1=1.85;
    [-1.48,1.48].forEach(function(x){[z0,z1].forEach(function(z){tarp.add(mesh(cyl(.045,.055,edgeY,7),'#8E6A55',x,edgeY/2,z));});});
    rod(tarp,V(-1.6,ridgeY,zm),V(1.6,ridgeY,zm),.035,'#8E6A55');
    [z0,z1].forEach(function(z){rod(tarp,V(-1.6,edgeY,z),V(1.6,edgeY,z),.027,'#B98B6B');});
    var cloth=[new T.MeshToonMaterial({color:'#F5E9CB',gradientMap:GM,side:T.DoubleSide}),new T.MeshToonMaterial({color:'#D9E6C8',gradientMap:GM,side:T.DoubleSide})];
    function tarpPanel(x0,x1,za,ya,zb,yb,col){var geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x0,ya,za,x1,ya,za,x1,yb,zb,x0,ya,za,x1,yb,zb,x0,yb,zb],3));geo.computeVertexNormals();tarp.add(mesh(geo,col));}
    for(var tp=0;tp<6;tp++){var x0=-1.6+tp*3.2/6,x1=-1.6+(tp+1)*3.2/6;tarpPanel(x0,x1,z0,edgeY,zm,ridgeY,cloth[tp%2]);tarpPanel(x0,x1,zm,ridgeY,z1,edgeY,cloth[tp%2]);}
    // 前簷掛小燈，照亮下雨的夜晚；營火和人物的點擊範圍不受影響。
    rod(tarp,V(-1.4,2.34,z1-.08),V(1.4,2.34,z1-.08),.012,'#8E6A55');
    var tarpGlow=glowMat('#FFE5A9','#FFD470');
    for(var tl=0;tl<7;tl++){var lx=-1.26+tl*.42;rod(tarp,V(lx,2.34,z1-.08),V(lx,2.27,z1-.08),.009,'#8E6A55');var bulb2=new T.Mesh(ball(.048,1),tarpGlow);bulb2.position.set(lx,2.24,z1-.08);tarp.add(bulb2);}
    bake(tarp);
    ACTS.fire={occ:[null,null],x:[-.42,.42],c:AW(0,.5,.3)};
    ACTS.hits.night=[hitBox(night,'fire',0,.55,1.2,1.4)];
    bake(sl);bake(gz);bake(day);bake(eve);bake(night);ACTS.swing.seat.forEach(function(g){bake(g);});
    fireLight=new T.PointLight('#FFA552',0,9,1.4);fireLight.position.copy(AW(0,.9,.3));scene.add(fireLight);
    // 夕陽（傍晚在長椅前面慢慢落下）、月亮（晚上）
    sunDisc=new T.Sprite(new T.SpriteMaterial({map:discTex('#FFE2A0','rgba(255,160,110,.5)'),fog:false,depthWrite:false,transparent:true}));sunDisc.scale.set(34,34,1);sunDisc.visible=false;scene.add(sunDisc);
    moonDisc=new T.Sprite(new T.SpriteMaterial({map:discTex('#FFF8E2','rgba(255,248,226,.22)'),fog:false,depthWrite:false,transparent:true}));moonDisc.scale.set(16,16,1);moonDisc.visible=false;scene.add(moonDisc);
    var mp=polar(150,AREA_A+.22);moonDisc.position.set(mp.x,25,mp.z);
  }
  // 換時段：主島的傍晚夕陽長椅與晚上營火照時段切換；新遊樂區（原果樹坡）的溜滑梯、雙人鞦韆與寵物設施全日保留（晚上亮暖光串燈）
  function setPhase(ph,quiet){
    if(ph===phase)return;var old=phase;phase=ph;
    people.forEach(function(p){if(p.state==='act'||p.goAct)endAct(p);});
    if(ACTS.day)ACTS.day.visible=true;
    ['eve','night'].forEach(function(k){var g=ACTS[k];
      if(k===ph){g.visible=true;if(old&&!quiet){var cc=AWp(0,.2);growIn(g,cc.x,cc.z);}}
      else if(g.visible){if(old&&!quiet)addFx({dur:.4,up:function(f){g.scale.setScalar(Math.max(.01,1-f.t/f.dur));},end:function(){g.visible=false;g.scale.setScalar(1);}});else g.visible=false;}});
    var wet=wx.w==='rain'||wx.w==='snow';sunDisc.visible=ph==='eve'&&!wet;moonDisc.visible=ph==='night'&&!wet;if(skyBow)skyBow.visible=ph==='day'&&!wet&&wx.w!=='cloudy'&&(wx.s==='spring'||wx.s==='summer')&&qTier<2;if(ph!=='night')fireLight.intensity=0;
    if(old&&!quiet&&hooks.phase)hooks.phase(ph);
  }
  function sunAt(h){var k=Math.max(0,Math.min(1,(h-16.5)/2.5)),q=polar(150,AREA_A-.11);sunDisc.position.set(q.x,20-21*k,q.z);sunDisc.material.color.set('#FFFFFF').lerp(new T.Color('#FF9C70'),k);}
  function freeP(p){return p.state!=='act'&&p.state!=='pic'&&!p.goPic&&!p.goAct&&!p.toTree&&!TREE_STATES[p.state]&&(!p.land||p.land===LAND_GEO[PG_LAND])&&p.state!=='play'&&p.state!=='water'&&!p.goWater&&!(p.hand&&!p.lead)&&!p.goBike&&p.state!=='mount'&&p.state!=='ride'&&p.state!=='push'&&!p.tp;}
  function partner(p){return people.filter(function(o){return o!==p;})[0];}
  // 走去玩：白天的溜滑梯／雙人鞦韆／涼亭在新遊樂區（樹屋旁空地 west），傍晚長椅／晚上營火／樹屋鞦韆在主島
  function goAct(p,k,i,n){
    var S=ACTS[k],v=[],t,sd=i===0?-1:1,isPG=(k==='slide'||k==='swing'||k==='cafe');
    if(isPG){
      var L=LAND_GEO[PG_LAND];
      if(k==='slide'){S.occ=p;v=[PGP(SLIDE.approach,PG_OZ+SLIDE.walkZ)];t=slideApproach();}
      else{S.occ[i]=p;var x=S.x[i];
        if(k==='swing')t=PGP(x,PG_OZ-1.05);
        else t=PGP(S.gx+sd*.22,PG_OZ-1.15);}
      var prePG=[];
      if(p.land!==L&&p.r<ISL+.4){
        var isFar0=far(p.ang,p.r),X0=exitTo(isFar0?['orchard','hill']:['west','lake'],PG_A);
        if(!isFar0)prePG.push({a:p.ang,r:Math.min(p.r,INNER)},{a:X0.a,r:INNER});
        prePG.push({a:X0.a,r:EXIT_R},{a:X0.a,r:RINGW},{a:PG_A,r:RINGW},gate(L));
      }else if(p.land&&p.land!==L){
        prePG.push(gate(p.land),{a:p.land.a,r:RINGW},{a:PG_A,r:RINGW},gate(L));
      }
      p.land=L;p.landN=1;p.with=null;p.goPic=null;p.via=prePG.concat(v);p.ta=t.a;p.tr=t.r;p.goAct={k:k,i:i,n:n||1};p.state='walk';
      return;
    }
    if(k==='tswing'){
      // 樹屋鞦韆：從樹屋前面或後面繞過去，不穿過鞦韆盪的地方；坐的人站到座位前面，推的人站到後面
      S.occ[i]=p;var p0=far(p.ang,p.r)?bridgeVia(true):[],f0=p0.length?p0[1]:{a:p.ang,r:p.r},back=angDiff(f0.a,TH_A)>0;
      if(i===0){v=back?[THp(-.4,-2.9),THp(-2.95,-2.1),THp(-2.95,1.6)]:[THp(-.4,2.4)];t=THp(TSW.x,.9);}
      else{v=back?[THp(-.4,-2.9)]:[THp(-.4,2.4),THp(-2.95,1.6),THp(-2.95,-2.1)];t=THp(TSW.x,-2.15);}
    }
    else{S.occ[i]=p;
      if(k==='bench'){v=[AP(sd*1.75,-1.1)];t=AP(sd*1.45,.95);}
      else{v=[AP(sd*1.95,-1.1)];t=AP(sd*1.6,.95);}}
    var pre=[];
    if(p.land){
      var L0=p.land,Xm=exitTo(['west','lake'],L0.a);
      pre=[gate(L0),{a:L0.a,r:RINGW},{a:Xm.a,r:RINGW},{a:Xm.a,r:EXIT_R}];
      p.land=null;
    }else if(far(p.ang,p.r))pre=bridgeVia(true);
    var from=pre.length?pre[pre.length-1]:{a:p.ang,r:p.r},first=v[0]||t;
    if(hitsPond(from.a,from.r,first.a,first.r)||wetPath(from.a,from.r,first.a,first.r))pre=pre.concat([{a:from.a,r:Math.min(from.r,5.1)},{a:first.a,r:5.1}]);
    p.with=null;p.goPic=null;p.via=pre.concat(v);p.ta=t.a;p.tr=t.r;p.goAct={k:k,i:i,n:n||1};p.state='walk';
  }
  // 選一個空的位子：學喜歡綠色那邊、綾粉紅那邊
  function seatFor(p,k){var S=ACTS[k],pref=p.k==='syue'?0:1;if(!S.occ[pref])return pref;if(!S.occ[1-pref])return 1-pref;return -1;}
  function tryAct(p,force){
    var o=partner(p),ph=phase,r=Math.random(),TS=ACTS.tswing;
    if(TS&&!force){
      if(o&&TS.occ[0]===o&&!TS.occ[1]&&r<.75){goAct(p,'tswing',1);return true;}
      if(!TS.occ[0]&&!TS.occ[1]&&ph!=='night'&&wx.w!=='rain'&&wx.w!=='snow'&&Math.random()<.035){goAct(p,'tswing',0);return true;}
    }
    if(ph==='day'&&(wx.w==='rain'||wx.w==='snow')){
      var ci=seatFor(p,'cafe');
      if(o&&o.A&&o.A.k==='cafe'&&ci>=0&&(force||r<.85)){goAct(p,'cafe',ci);return true;}
      if(!force&&r>.35)return false;
      if(ci>=0&&Math.random()<.8){goAct(p,'cafe',ci);return true;}
      if(seatFor(p,'swing')>=0){goAct(p,'swing',seatFor(p,'swing'));return true;}
      return false;
    }
    if(ph==='day'){
      if(o&&o.A&&o.A.k==='swing'&&seatFor(p,'swing')>=0&&(force||r<.7)){goAct(p,'swing',seatFor(p,'swing'));return true;}
      if(!force&&r>.22)return false;
      if(!ACTS.slide.occ&&(Math.random()<.5||seatFor(p,'swing')<0)){goAct(p,'slide',0,2+Math.floor(Math.random()*2));return true;}
      if(seatFor(p,'swing')>=0){goAct(p,'swing',seatFor(p,'swing'));return true;}
      return false;
    }
    var kk=ph==='eve'?'bench':'fire',i=seatFor(p,kk);if(i<0)return false;
    if(o&&o.A&&o.A.k===kk&&(force||r<.8)){goAct(p,kk,i);return true;}
    if(force||r<(ph==='eve'?.3:.35)){goAct(p,kk,i);return true;}
    return false;
  }
  // 點遊樂區的東西：叫有空的人或毛孩過來（長椅、營火兩個人都叫；寵物遊樂設施叫毛孩來玩）
  function callAct(k){
    if(k&&k.indexOf('pet_')===0)return callPetAct(k);
    var who=[];
    if(k==='tswing'){
      // 樹屋鞦韆：有空的人過來；兩個都有空的話綾坐、學在後面推
      var TS=ACTS.tswing;if(!TS.occ[0])TS.vel+=.7;
      people.filter(freeP).sort(function(a,b){return (a.k==='ling'?0:1)-(b.k==='ling'?0:1);}).forEach(function(p){
        if(!TS.occ[0]){goAct(p,'tswing',0);who.push(p.k);}else if(!TS.occ[1]){goAct(p,'tswing',1);who.push(p.k);}});
      var rd=TS.occ[0];if(who.length===2||(who.length===1&&rd&&rd.k!==who[0])){k='tswingPush';who=[rd.k,TS.occ[1].k];}
      SND.sfx('tap');actHook(k,who);return who;
    }
    if(k==='fire')for(var b=0;b<14;b++)spark();
    if(k==='swing')ACTS.swing.vel=ACTS.swing.vel.map(function(v,i){return ACTS.swing.occ[i]?v:v+1.4;});
    var ref=(k==='slide'||k==='swing'||k==='cafe')?LAND_GEO[PG_LAND].c:actG.position;
    people.filter(freeP).sort(function(a,b){return Math.hypot(a.r*Math.cos(a.ang)-ref.x,a.r*Math.sin(a.ang)-ref.z)-Math.hypot(b.r*Math.cos(b.ang)-ref.x,b.r*Math.sin(b.ang)-ref.z);}).forEach(function(p){
      if(who.length&&k==='slide')return;
      if(k==='slide'){if(!ACTS.slide.occ){goAct(p,'slide',0,2);who.push(p.k);}return;}
      var i=seatFor(p,k);if(i>=0){goAct(p,k,i);who.push(p.k);}
    });
    SND.sfx(k==='fire'?'pop':'tap');
    actHook(k,who);
    return who;
  }
  function startAct(p){
    var g=p.goAct;p.goAct=null;p.via=[];p.state='act';p.A={k:g.k,i:g.i,n:g.n,step:g.k==='slide'?'climb':'on',t:0,left:0,roast:0,eat:0};
    var A=p.A;
    if(A.k==='swing')A.left=9+Math.random()*5;
    if(A.k==='tswing'){var rd=ACTS.tswing.occ[0];A.left=A.i===1&&rd&&rd.A&&rd.A.k==='tswing'?Math.max(6,rd.A.left):16+Math.random()*8;}
    if(A.k==='bench')A.left=14+Math.random()*6;
    if(A.k==='fire'){A.left=18+Math.random()*8;A.roastNeed=5+Math.random()*3;}
    if(A.k==='cafe'){A.left=18+Math.random()*8;A.next=1.2+Math.random();A.sip=0;A.bite=0;}
    if(A.k==='slide')SND.sfx('tap');
  }
  function next(A,s){A.step=s;A.t=0;}
  // 下來以後站在哪（之後自己走出遊樂區）
  function offSpot(p){var A=p.A,sd=A.i===0?-1:1;if(A.k==='tswing')return THp(TSW.x,A.i===0?.9:-2.15);if(A.k==='slide')return slideLanding();if(A.k==='swing')return PGP(ACTS.swing.x[A.i],PG_OZ-1.05);if(A.k==='cafe')return PGP(ACTS.cafe.gx+sd*.22,PG_OZ-1.15);if(A.k==='bench')return AP(sd*1.45,.95);return AP(sd*1.6,.95);}
  function endAct(p){
    var g=p.A||p.goAct;
    if(g){var S=ACTS[g.k];if(g.k==='slide'){if(S.occ===p)S.occ=null;}else if(S.occ[g.i]===p)S.occ[g.i]=null;}
    if(p.A&&p.state==='act'){var o=offSpot(p);p.ang=o.a;p.r=o.r;}
    if(p.stick){scene.remove(p.stick);scene.remove(p.marsh);p.stick=p.marsh=null;}
    if(p.bite){scene.remove(p.bite);p.bite=null;}
    if(g&&g.k==='cafe'&&ACTS.cafe){var cp=ACTS.cafe.cups[g.i];if(cp){cp.position.copy(cp.userData.rest);cp.rotation.set(0,0,0);}}
    p.A=null;p.goAct=null;p.via=[];p.state='idle';p.timer=.3+Math.random();p.b.rotation.x=0;p.hd.rotation.x=0;
  }
  function actStep(p,dt){
    var A=p.A;A.t+=dt;
    if(A.k==='slide'){
      if(A.step==='climb'&&A.t>SLIDE.climbTime)next(A,'top');
      else if(A.step==='top'&&A.t>.45){next(A,'down');SND.sfx('swish');}
      else if(A.step==='down'&&A.t>SLIDE.downTime)next(A,'land');
      else if(A.step==='land'&&A.t>.45){
        if(--A.n>0){var e=slideLanding();p.ang=e.a;p.r=e.r;p.A=null;p.state='walk';p.goAct={k:'slide',i:0,n:A.n};p.via=[PGP(SLIDE.landing,PG_OZ+SLIDE.walkZ),PGP(SLIDE.approach,PG_OZ+SLIDE.walkZ)];var t=slideApproach();p.ta=t.a;p.tr=t.r;}
        else endAct(p);
      }
      return;
    }
    if(A.step==='on'){if(A.t>.55)next(A,'use');return;}
    if(A.step==='use'){
      A.left-=dt;
      if(A.k==='tswing'&&A.i===1&&!ACTS.tswing.occ[0])A.left=0;
      if(A.k==='cafe'){
        if(A.sip>0)A.sip-=dt;
        else if(A.bite>0){A.bite-=dt;if(A.bite<=0){var hp2=p.feed?partner(p):p,hv2=new T.Vector3();hp2.hd.getWorldPosition(hv2);hearts(hv2.x,hv2.y+.3,hv2.z,p.feed?3:1);if(p.feed)SND.sfx('chime');p.feed=false;}}
        else{A.next-=dt;if(A.next<=0){A.next=2.2+Math.random()*2.6;if(Math.random()<.55)A.sip=1.4;else{var po2=partner(p);p.feed=!!(po2&&po2.A&&po2.A.k==='cafe'&&po2.A.step==='use'&&Math.random()<.35);A.bite=1.1;}}}
      }
      if(A.k==='fire'){
        if(A.eat>0){A.eat-=dt;if(A.eat<=0){A.roast=0;A.roastNeed=5+Math.random()*3;var hp=p.feed?partner(p):p;var hv=new T.Vector3();hp.hd.getWorldPosition(hv);hearts(hv.x,hv.y+.3,hv.z,p.feed?3:1);if(p.feed)SND.sfx('chime');p.feed=false;}}
        else{A.roast+=dt;if(A.roast>A.roastNeed){var o=partner(p);p.feed=!!(o&&o.A&&o.A.k==='fire'&&o.A.step==='use'&&Math.random()<.4);A.eat=1;}}
      }
      if(A.left<=0)next(A,'off');
      return;
    }
    if(A.step==='off'&&A.t>.55)endAct(p);
  }
  function sitPose(p,arms){p.legs[0].rotation.x=p.legs[1].rotation.x=-1.38;p.arms[0].rotation.x=p.arms[1].rotation.x=arms==null?-.35:arms;p.b.position.y=-.23;p.b.rotation.x=0;}
  function personHand(p,side,out){
    var v=out||new T.Vector3();
    if(p.actor&&p.actor.handWorld)return p.actor.handWorld(side,v);
    var arm=p.arms[side==='L'?0:1];arm.getWorldPosition(v);
    return v.add(new T.Vector3(Math.sin(p.face)*.3,-.12,Math.cos(p.face)*.3));
  }
  // 每一格：照現在在做什麼放好位置、擺好姿勢
  function actPose(p){
    var A=p.A,k=A.k,u,pos,face=FACE_OUT,o=partner(p),both=o&&o.A&&o.A.k===k&&o.A.step==='use'&&A.step==='use';
    p.hd.rotation.z=0;p.hd.rotation.x=0;
    if(k==='slide'){
      if(A.step==='climb'){u=Math.min(1,A.t/SLIDE.climbTime);var rung=Math.max(0,(u-.08)/.92);pos=slidePath(u<.08?SLIDE.approach+(SLIDE.ladderFoot-SLIDE.approach)*(u/.08):SLIDE.ladderFoot+(SLIDE.ladderTop-SLIDE.ladderFoot)*rung,SLIDE_Y*rung);face=FACE_PG_X;var cl=Math.sin(A.t*9);p.legs[0].rotation.x=cl*.5-.3;p.legs[1].rotation.x=-cl*.5-.3;p.arms[0].rotation.x=-2.4+cl*.35;p.arms[1].rotation.x=-2.4-cl*.35;p.b.position.y=0;}
      else if(A.step==='top'){u=Math.min(1,A.t/.45);pos=slidePath(SLIDE.ladderTop+(SLIDE.start-SLIDE.ladderTop)*u,SLIDE_Y-SLIDE.seatOffset*u);face=FACE_PG_X;sitPose(p);}
      else if(A.step==='down'){u=Math.min(1,A.t/SLIDE.downTime);u=u*u*(3-2*u);var c=chuteAt(u);pos=slidePath(c.x,c.y-SLIDE.seatOffset);face=FACE_PG_X;sitPose(p,-2.7);p.b.rotation.x=-.2;}
      else{u=Math.min(1,A.t/.45);pos=slidePath(SLIDE.end+(SLIDE.landing-SLIDE.end)*u,0);face=FACE_PG_X;p.legs[0].rotation.x=p.legs[1].rotation.x=0;p.arms[0].rotation.x=p.arms[1].rotation.x=-2.5+Math.sin(now*10)*.3;p.b.position.y=Math.abs(Math.sin(A.t*7))*.08;}
    }else{
      var sd=A.i===0?-1:1,x=ACTS[k].x[A.i],from,seat;
      if(k==='tswing'){var TS=ACTS.tswing,Lp=TSW.L+.285,tp=TS.phi;
        if(A.i===0){from=THw(TSW.x,0,.9);seat=THw(TSW.x,TSW.py-Lp*Math.cos(tp),TSW.z+Lp*Math.sin(tp));}
        else{var pk=TS.amp>.05?Math.pow(Math.max(0,-tp/TS.amp),4):0;A.push=A.step==='use'&&TS.occ[0]&&TS.occ[0].A&&TS.occ[0].A.step==='use'?pk:0;from=seat=THw(TSW.x,0,-2.15+A.push*.12);}
        face=TH_ROT;}
      else if(k==='swing'){var ph=ACTS.swing.phi[A.i],L=1.785;from=PGW(x,0,PG_OZ-1.05);seat=PGW(x,SWING_Y-L*Math.cos(ph),PG_OZ-L*Math.sin(ph));face=FACE_PG_IN;}
      else if(k==='bench'){from=AW(sd*1.45,0,.95);seat=AW(x,.195,.44);face=FACE_OUT;}
      else if(k==='cafe'){var C=ACTS.cafe;from=PGW(C.gx+sd*.22,0,PG_OZ-1.15);seat=PGW(x,.14,PG_OZ+C.gz);face=A.i===0?FACE_PG_X:FACE_PG_X+Math.PI;}
      else{from=AW(sd*1.6,0,.95);seat=AW(x,.01,1.15);face=FACE_IN;}
      u=A.step==='on'?Math.min(1,A.t/.55):A.step==='off'?1-Math.min(1,A.t/.55):1;
      pos=from.clone().lerp(seat,u);
      if(u<.5){p.legs[0].rotation.x=p.legs[1].rotation.x=0;p.arms[0].rotation.x=p.arms[1].rotation.x=0;p.b.position.y=0;p.b.rotation.x=0;}
      else if(k==='swing'){sitPose(p,-2.25);p.b.rotation.x=ACTS.swing.phi[A.i]*.5;}
      else if(k==='tswing'){
        if(A.i===0){sitPose(p,-2.3);var tp2=ACTS.tswing.phi;p.b.rotation.x=-tp2*.7;p.legs[0].rotation.x=p.legs[1].rotation.x=-1.38-tp2*.8;}
        else{var ps=A.push||0,rdy=ACTS.tswing.occ[0]&&ACTS.tswing.occ[0].A&&ACTS.tswing.occ[0].A.step==='use';p.legs[0].rotation.x=-.25*ps;p.legs[1].rotation.x=.3*ps;p.arms[0].rotation.x=p.arms[1].rotation.x=rdy?-1.15-ps*.4:-.15;p.b.position.y=0;p.b.rotation.x=.14*ps;}}
      else if(k==='bench'){
        sitPose(p,both?-.52:-.35);
        if(both){
          p.hd.rotation.z=A.i===0?-.18:.18;
          // 夕陽長椅並肩牽手：內側手自然往中間輕輕牽靠
          var inArm=p.arms[A.i===0?1:0];
          inArm.rotation.x=-.62;inArm.rotation.z=A.i===0?-.32:.32;
        }
      }
      else if(k==='cafe'){
        sitPose(p,-.72);var C2=ACTS.cafe,cup=C2.cups[A.i],gzg=ACTS.gazebo,hv3=new T.Vector3(),fw3=new T.Vector3(Math.sin(face),0,Math.cos(face));
        // 喝咖啡：右手真實舉起貼近杯子，平順送到嘴邊輕啜再放回桌上
        var ks=A.step==='use'&&A.sip>0?Math.sin((1-A.sip/1.4)*Math.PI):0;
        p.arms[1].rotation.x=-.72-ks*1.18;p.arms[1].rotation.z=ks*.24;
        if(ks>.55)p.hd.rotation.x=-.12*(ks-.55)/.45;
        if(p.actor)p.actor.pose();
        p.hd.getWorldPosition(hv3);
        var mouth=hv3.clone().addScaledVector(fw3,.22).add(new T.Vector3(0,-.11,0)),rest=gzg.localToWorld(cup.userData.rest.clone());
        var handW=personHand(p,'R',new T.Vector3());
        var cupW=ks<.08?rest.clone():(ks<.55?rest.clone().lerp(handW,(ks-.08)/.47):handW.clone().lerp(mouth,(ks-.55)/.45));
        cup.position.copy(gzg.worldToLocal(cupW));
        cup.rotation.set(ks*.28,0,ks*(A.i===0?-.22:.22));
        // 吃甜點：一小塊從盤子飛到嘴邊（餵的話飛到對方嘴邊）
        if(A.step==='use'&&A.bite>0){if(!p.bite){p.bite=mesh(ball(.035,1),['#F8C8D4','#FFF1CF','#B9DAA5'][Math.floor(Math.random()*3)]);scene.add(p.bite);}var kb=1-A.bite/1.1,who3=p.feed?o:p,hb3=new T.Vector3();who3.hd.getWorldPosition(hb3);var mo=hb3.add(new T.Vector3(Math.sin(who3.g.rotation.y),0,Math.cos(who3.g.rotation.y)).multiplyScalar(.2)).add(new T.Vector3(0,-.1,0)),pl3=PGW(C2.gx,.72,PG_OZ+C2.gz+.06);p.bite.position.copy(pl3.lerp(mo,Math.min(1,kb*1.4)));p.bite.visible=kb<.8;p.arms[1].rotation.x=-.75-Math.sin(Math.min(1,kb*1.3)*Math.PI)*1.1;}
        else if(p.bite){scene.remove(p.bite);p.bite=null;}
        if(both)p.hd.rotation.z=A.i===0?-.1:.1;
      }
      else{var eating=A.eat>0;sitPose(p);p.arms[1].rotation.x=eating?-1.85:-1.08;p.arms[1].rotation.z=eating?.22:.12;if(eating)p.hd.rotation.x=-.14;if(both)p.hd.rotation.z=A.i===0?-.12:.12;}
      // 烤棉花糖：樹枝精準握在真實右手掌心，棉花糖隨烘烤變金黃微焦；烤好送進嘴邊（偶爾甜蜜餵給另一半）
      if(k==='fire'&&A.step==='use'){
        if(p.actor)p.actor.pose();
        if(!p.stick){p.stick=mesh(cyl(.011,.011,1,5),'#B98B6B');p.marsh=new T.Mesh(cyl(.052,.052,.105,10),new T.MeshToonMaterial({color:'#FFFFFF',gradientMap:GM}));scene.add(p.stick);scene.add(p.marsh);}
        var hand=personHand(p,'R',new T.Vector3()),tip;
        if(A.eat>0){var who=p.feed?o:p,hv=new T.Vector3();who.hd.getWorldPosition(hv);var mouth=hv.add(new T.Vector3(Math.sin(who.g.rotation.y),0,Math.cos(who.g.rotation.y)).multiplyScalar(.22)).add(new T.Vector3(0,-.08,0));tip=hand.clone().lerp(mouth,Math.min(1,(1-A.eat)*2.5));}
        else tip=ACTS.fire.c.clone().add(new T.Vector3(sd*.14,.13+Math.sin(now*1.9+A.i)*.035,Math.cos(now*1.4+A.i)*.025));
        var dv=tip.clone().sub(hand),len=Math.max(.18,dv.length());p.stick.position.copy(hand).addScaledVector(dv,.5);p.stick.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dv.clone().normalize());p.stick.scale.set(1,len,1);
        p.marsh.position.copy(tip);p.marsh.quaternion.copy(p.stick.quaternion);p.marsh.visible=!(A.eat>0&&A.eat<.45);
        var rf=Math.min(1,A.roast/A.roastNeed);p.marsh.material.color.set('#FFFFFF').lerp(new T.Color(rf<.7?'#F6D58A':'#C98A4B'),rf<.7?rf/.7:1).lerp(new T.Color('#B9773F'),rf<.7?0:(rf-.7)/.3*.6);
      }else if(p.stick){scene.remove(p.stick);scene.remove(p.marsh);p.stick=p.marsh=null;}
    }
    p.g.position.copy(pos);p.face=face;
  }
  function spark(){var c=ACTS.fire.c,m=new T.Mesh(new T.OctahedronGeometry(.03),new T.MeshBasicMaterial({color:Math.random()<.5?'#FFB347':'#FFE08A',transparent:true}));m.position.set(c.x+(Math.random()-.5)*.25,c.y,c.z+(Math.random()-.5)*.25);scene.add(m);var vx=(Math.random()-.5)*.3,vz=(Math.random()-.5)*.3;
    addFx({dur:1.1+Math.random()*.6,up:function(f,dt){m.position.y+=dt*(1.1-f.t*.4);m.position.x+=vx*dt;m.position.z+=vz*dt;m.material.opacity=1-f.t/f.dur;},end:function(){scene.remove(m);m.geometry.dispose();m.material.dispose();}});}
  // 遊樂區每一格：鞦韆擺、火跳、兩個人一起的時候冒愛心
  function tickActs(dt){
    var TS=ACTS.tswing;
    if(TS){var rd=TS.occ[0],ps=TS.occ[1],riding=!!(rd&&rd.A&&rd.A.k==='tswing'&&rd.A.step==='use'),pushing=riding&&!!(ps&&ps.A&&ps.A.k==='tswing'&&ps.A.step==='use');
      if(riding){var goal=pushing?.4:.24;TS.amp+=Math.max(-dt*.05,Math.min(dt*(pushing?.08:.05),goal-TS.amp));TS.t+=dt*1.85;TS.phi=TS.amp*Math.sin(TS.t);TS.vel=0;}
      else{TS.amp=Math.max(0,TS.amp-dt*.4);TS.t=0;TS.vel+=(-3.3*TS.phi-.7*TS.vel)*dt;TS.phi+=TS.vel*dt;if(rd&&rd.A)TS.phi*=.9;}
      TS.g.rotation.x=-TS.phi;}
    var S=ACTS.swing;
    for(var i=0;i<2;i++){var o=S.occ[i];
      if(o&&o.A&&o.A.k==='swing'&&o.A.step==='use'){S.amp[i]=Math.min(.55,S.amp[i]+dt*.18);S.phi[i]=S.amp[i]*Math.sin(now*2.35+i*.9);S.vel[i]=0;}
      else{S.amp[i]=Math.max(0,S.amp[i]-dt*.5);S.vel[i]+=(-6*S.phi[i]-.8*S.vel[i])*dt;S.phi[i]+=S.vel[i]*dt;if(o&&o.A)S.phi[i]*=.9;}
      S.seat[i].rotation.x=S.phi[i];}
    if(phase==='night'){
      ACTS.flames.forEach(function(f,j){var sc=.85+.25*Math.sin(now*(9+j*3))+.1*Math.sin(now*23+j);f.m.scale.set(1,sc,1);f.m.position.y=.1+f.h*sc/2;f.m.rotation.y+=dt*(j+1);});
      fireLight.intensity=2.2+.5*Math.sin(now*11)+.3*Math.sin(now*29);
      sparkT-=dt;if(sparkT<=0){sparkT=.18+Math.random()*.3;spark();}
    }
    if(ACTS.gazebo&&ACTS.gazebo.visible){var C=ACTS.cafe;C.steamT-=dt;if(C.steamT<=0){C.steamT=.45+Math.random()*.3;C.cups.forEach(function(cup){var w=new T.Vector3();cup.getWorldPosition(w);var m=new T.Mesh(ball(.025,1),new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.6,depthWrite:false}));m.position.set(w.x+(Math.random()-.5)*.03,w.y+.12,w.z);scene.add(m);addFx({dur:1.4,up:function(f,dt2){m.position.y+=dt2*.22;m.position.x+=Math.sin(f.t*3)*.002;m.scale.setScalar(1+f.t*1.4);m.material.opacity=.6*(1-f.t/f.dur);},end:function(){scene.remove(m);m.material.dispose();}});});}}
    tickPetActs(dt);
    var a=people[0],b=people[1];
    if(a&&b&&a.A&&b.A&&a.A.k===b.A.k&&a.A.step==='use'&&b.A.step==='use'&&a.A.k!=='slide'){
      // 兩個人一起：一起多待一下、每隔幾秒冒愛心
      var m=Math.max(a.A.left,b.A.left);a.A.left=b.A.left=m;
      bothT-=dt;if(bothT<=0){bothT=3.4;var mid=a.g.position.clone().add(b.g.position).multiplyScalar(.5);hearts(mid.x,mid.y+1.6,mid.z,a.A.k==='swing'?2:3);}
    }
  }
  // 下一步做什麼：去樹屋（另一個人在上面的話很想去陪）、去摸寵物、去找另一個人、散步（不走進樹屋底下）
  /* ── 去新土地散步：先走到花園的路口（溪這邊是西邊花田、湖畔小園的方向，溪對面是果樹坡、山腳草地的方向），
     走上外圈沙土小路、沿著小路走到那塊地的路口（經過溪的地方走橋），進去逛幾個地方，再照原路走回花園 ── */
  var RINGW=8.95,EXIT_R=7.6,INNER=5.3;
  function openLands(){return LAND_IDS.map(function(id){return LAND_GEO[id];}).filter(function(L){return L.open;});}
  function landPoint(L){
    for(var n=0;n<12;n++){var a=Math.random()*6.28,d=Math.random()*(L.R-.8),x=L.c.x+Math.cos(a)*d,z=L.c.z+Math.sin(a)*d,ok=!blocked(x,z);
      for(var i=0;i<plots.length&&ok;i++)if(plots[i].on&&Math.hypot(plots[i].x-x,plots[i].z-z)<1.15)ok=false;
      if(ok)return {a:Math.atan2(z,x),r:Math.hypot(x,z)};}
    return {a:L.a,r:L.r-L.R+.9};
  }
  function exitTo(ids,a){var X=null,bd=9;ids.forEach(function(id){var d=Math.abs(angDiff(LAND_GEO[id].a,a));if(d<bd){bd=d;X=LAND_GEO[id];}});return X;}
  function gate(L){return {a:L.a,r:L.r-L.R+.4};}
  function goLand(p,L){
    var isFar=far(p.ang,p.r),X=exitTo(isFar?['orchard','hill']:['west','lake'],L.a),v=[];
    if(!isFar)v.push({a:p.ang,r:Math.min(p.r,INNER)},{a:X.a,r:INNER});
    v.push({a:X.a,r:EXIT_R},{a:X.a,r:RINGW},{a:L.a,r:RINGW},gate(L));
    var t=landPoint(L);p.goPic=null;p.via=v;p.ta=t.a;p.tr=t.r;p.land=L;p.landN=2+Math.floor(Math.random()*3);p.with=null;p.state='walk';
  }
  function leaveLand(p){
    var L=p.land,X=exitTo(['west','lake','orchard','hill'],L.a),t=null;
    for(var n=0;n<8&&!t;n++){var ta=X.a+(Math.random()-.5)*1.2,tr=RING[0]+Math.random()*(RING[1]-RING[0]);if(!blocked(Math.cos(ta)*tr,Math.sin(ta)*tr)&&pathOk(X.a,EXIT_R,ta,tr))t={a:ta,r:tr};}
    if(!t)t={a:X.a,r:EXIT_R};
    p.via=[gate(L),{a:L.a,r:RINGW},{a:X.a,r:RINGW},{a:X.a,r:EXIT_R}];p.ta=t.a;p.tr=t.r;p.land=null;p.with=null;p.state='walk';
  }
  // 在新土地上：在遊樂區時白天可以直接去玩設施，其他時候逛幾個地方再回花園
  function landChoose(p,other){
    if(p.land===LAND_GEO[PG_LAND]&&phase==='day'&&Math.random()<.6&&tryAct(p,true))return;
    if(p.landN-->0){
      if(other&&other.land===p.land&&other.state==='idle'&&!other.with&&Math.random()<.45){p.via=[];p.with=other;p.state='walk';other.timer=6;return;}
      var t=landPoint(p.land);p.via=[];p.ta=t.a;p.tr=t.r;p.state='walk';return;
    }
    leaveLand(p);
  }
  // 野餐：中間花園裡有野餐墊的話，偶爾走過去坐在上面（另一個人在的話很想去陪）
  function allPics(){return holPic?picnics.concat([holPic]):picnics;}
  // 樹下的位子：樹幹靠島中間那一邊，兩個人並排坐、背靠著樹（仙人掌不行、新土地上的樹走不過去）
  // 樹旁邊哪一邊可以站：先試靠島中間那邊，不行（溪、泉水池、遊樂區、溪的另一邊、島外面）再試外面、左右
  function treeDir(t,d){var A=Math.atan2(t.z,t.x),fs=far(A,Math.hypot(t.x,t.z)),D=[[-Math.cos(A),-Math.sin(A)],[-Math.sin(A),Math.cos(A)],[Math.sin(A),-Math.cos(A)],[Math.cos(A),Math.sin(A)]];
    for(var i=0;i<D.length;i++){var u=D[i],x=t.x+u[0]*d,z=t.z+u[1]*d,ok=far(Math.atan2(z,x),Math.hypot(x,z))===fs&&Math.hypot(x,z)<ISL-.25&&!inArea(x,z,.1)&&!(pondP&&Math.hypot(x-pondP.x,z-pondP.z)<1);
      for(var j=0;ok&&j<flow.length-1;j++)if(segDist(x,z,flow[j],flow[j+1])<.6)ok=false;
      for(var k in trees)if(ok&&trees[k]!==t&&Math.hypot(trees[k].x-x,trees[k].z-z)<.45)ok=false;
      if(ok)return u;}
    return null;}
  function treeSpot(id){var t=trees[id];if(!t||!isTreeSp(t.sp)||t.sp==='cactus'||Math.hypot(t.x,t.z)>ISL-.3)return null;var d=.43+.2*t.canopy.scale.x+treeGap(t.sp),u=treeDir(t,d+.35);if(!u)return null;
    return {x:t.x+u[0]*d,z:t.z+u[1]*d,ry:Math.atan2(u[0],u[1]),k:'tree',id:'t:'+id,tid:id};}
  function goPic(p,P0){
    var o=partner(p),C=allPics().filter(function(q){return Math.hypot(q.x,q.z)<ISL-1;}),P=P0||null;
    if(!P&&o&&o.goPic)P=C.filter(function(q){return q.id===o.goPic.pid;})[0]||(String(o.goPic.pid).indexOf('t:')===0?treeSpot(String(o.goPic.pid).slice(2)):null)||(holPic&&o.goPic.pid===holPic.id?holPic:null);
    if(!P&&holPic&&hol&&hol.k==='moon')P=holPic;
    if(!P)P=C[Math.floor(Math.random()*C.length)];if(!P)return false;
    var S=SEAT[P.k||'picnic']||SEAT.picnic,i=o&&o.goPic&&o.goPic.pid===P.id&&o.goPic.i===0?1:0,lx=i===0?-S.lx:S.lx,lz=S.lz,c=Math.cos(P.ry),sn=Math.sin(P.ry),x=P.x+lx*c+lz*sn,z=P.z-lx*sn+lz*c,a=Math.atan2(z,x),r=Math.hypot(x,z);
    if(!pathOk(p.ang,p.r,a,r))return false;
    p.with=null;p.via=[];p.ta=a;p.tr=r;p.goPic={i:i,x:x,z:z,face:P.ry,y:S.y,k:P.k||'picnic',pid:P.id,tid:P.tid||null};p.state='walk';return true;
  }

  /* ── 學和綾跟樹玩：去樹下坐（賞花，花瓣會掉多一點）、站在開花的樹下接花瓣、搖果樹接果子、跳進落葉堆、抱抱大樹、
     摸仙人掌被扎到；另一個人有時候會跑過來一起。點回憶卡片的「一起來樹下」也會叫他們過去坐 ── */
  var TP_DUR={catch:4.2,shake:4,leaf:3.6,hug:3.4,poke:2.6},FRUIT_E={apple:'🍎',orange:'🍊',lemon:'🍋',persimmon:'🧡',mango:'🥭',lychee:'🍒',palm:'🥥',pine:'🌰',cypress:'🌰'};
  function tpKind(sp){var F=treeEffect(sp);if(sp==='cactus')return 'poke';if(!F||sp==='bamboo'||F[0]==='fluff')return 'hug';if(F[0]==='fruit'||F[0]==='nut'||F[0]==='cone')return 'shake';if(F[0]==='leaf'||F[0]==='fan')return 'leaf';return 'catch';}
  function treeLines(sp,k){var F=treeEffect(sp)||[],n=((window.SP[sp]||{}).name||'').replace(/樹$/,''),L;
    if(k==='catch')L=sp==='cherry'?['接到櫻花了 🌸','櫻花雨！','送你一片櫻花 💗']:sp==='tung'?['五月雪 ❄️','接到油桐花了','白白的好漂亮']:sp==='osmanthus'?['桂花好香','接到小桂花了']:['接到花瓣了 🌸','下花瓣雨了！','送你一片花瓣 💗'];
    else if(k==='sit')L=night>.5?['螢火蟲好漂亮 ✨','樹下好安靜','星星從葉子中間跑出來了']:F[0]==='petal'||F[0]==='tiny'||F[0]==='bloom'?[n+'好美 🌸','花瓣掉下來了','在樹下好舒服']:F[0]==='leaf'||F[0]==='fan'?['葉子好漂亮 🍂','在樹下好舒服','好安靜喔']:F[0]==='fruit'?['好香的果子味','等它掉下來 😋','在樹下好涼快']:['在樹下好涼快','好舒服喔 🌳','靠著樹睡一下 😪'];
    else if(k==='shake'){var e=FRUIT_E[sp]||'🌰';L=[e+' 掉下來了！',e+' 好甜喔',e+' 一顆給你'];if(sp==='pine'||sp==='cypress')L=['🌰 撿到松果了','松果好可愛'];if(sp==='palm')L=['🥥 椰子掉下來了！','好重的椰子'];}
    else if(k==='leaf')L=['踩落葉 沙沙沙 🍂','葉子好漂亮','秋天的味道 🍁'];
    else if(k==='hug')L=sp==='bamboo'?['竹子好直 🎋','敲敲竹子 咚咚']:['抱抱大樹 🌳','長好高喔','謝謝你長這麼大'];
    else L=['好刺！🌵','哎呀 扎到了'];
    return L;}
  function tpSay(p,L){if(!follow3&&L&&L.length)bubble(p,L[Math.floor(Math.random()*L.length)]);}
  function nearTrees(p){return Object.keys(trees).filter(function(k){var t=trees[k];return isTreeSp(t.sp)&&Math.hypot(t.x,t.z)<ISL-.3&&Math.abs(angDiff(Math.atan2(t.z,t.x),p.ang))<1.3;});}
  function goTreeSit(p){var L=nearTrees(p).filter(function(k){return treeSpot(k);});if(!L.length)return false;return goPic(p,treeSpot(L[Math.floor(Math.random()*L.length)]));}
  // 走到樹旁邊（靠島中間那邊），mate＝已經在那棵樹的人：站另一邊、做一樣的事
  function goTreePlay(p,id,mate){
    if(!id){var L=nearTrees(p);if(!L.length)return false;id=L[Math.floor(Math.random()*L.length)];}
    var t=trees[id];if(!t||!isTreeSp(t.sp)||Math.hypot(t.x,t.z)>ISL-.3)return false;
    var k=mate&&mate.tp?mate.tp.k:tpKind(t.sp),d=(k==='hug'||k==='poke'?.52:k==='catch'?1.3:k==='leaf'?1.05:.85)+.35*(t.canopy.scale.x-1)+treeGap(t.sp),side=mate&&mate.tp?-mate.tp.sd:(Math.random()<.5?-1:1),lat=(mate?.42:.15)*side,u=treeDir(t,d+.4);if(!u)return false;
    var cx=u[0],cz=u[1],x=t.x+cx*d-cz*lat,z=t.z+cz*d+cx*lat,a=Math.atan2(z,x),r=Math.hypot(x,z);
    if(!pathOk(p.ang,p.r,a,r))return false;
    strollEnd(p);p.with=null;p.via=[];p.goPic=null;p.ta=a;p.tr=r;p.tp={id:id,k:k,x:x,z:z,f:Math.atan2(t.x-x,t.z-z),sd:side,t:0,on:0};p.state='walk';if(mate&&mate.tp)mate.tp.mate=p.k;return true;
  }
  function tpStep(p,dt){
    var T0=p.tp,t=T0&&trees[T0.id];if(!t){p.tp=null;p.state='idle';p.timer=1;return;}
    var t0=T0.t;T0.t+=dt;var tt=T0.t,k=T0.k,F=treeEffect(t.sp),top=t.fxTop||2.6,q=pos(p),o=partner(p),cross=function(v){return t0<v&&tt>=v;};
    p.face=T0.f;
    if(k==='catch'){
      if(tt<3.2&&F&&Math.random()<dt*3.4)tfxSpawn(F,q.x,q.z,top,.35);
      if(cross(3.2)){tpSay(p,treeLines(t.sp,k));if(!follow3){hearts(q.x,1.7,q.z,1);if(o&&o.state==='tplay'&&o.tp&&o.tp.id===T0.id&&p.k==='syue'){var oq=pos(o);hearts((q.x+oq.x)/2,1.9,(q.z+oq.z)/2,2);}}}
    }else if(k==='shake'){
      if(tt<1.6)t.wob=1;
      if(cross(.9)&&F){var n=1+Math.floor(Math.random()*2);for(var i=0;i<n;i++)tfxSpawn(F,t.x,t.z,top,t.fxR||.8);SND.sfx('pop');}
      if(cross(2.9))tpSay(p,treeLines(t.sp,k));
    }else if(k==='leaf'){
      if((cross(.45)||cross(1.25))&&F){for(var j=0;j<7;j++)tfxSpawn(F,q.x,q.z,1.0,.45);SND.sfx('swish');}
      if(cross(1.8))tpSay(p,treeLines(t.sp,k));
    }else if(k==='hug'){if(cross(1.2)){tpSay(p,treeLines(t.sp,k));if(!follow3)hearts(q.x,1.8,q.z,2);}}
    else if(k==='poke'){if(cross(.8)){tpSay(p,treeLines(t.sp,k));SND.sfx('bonk');}}
    if(tt>=(TP_DUR[k]||3)){p.tp=null;p.state='idle';p.timer=1+Math.random();}
  }
  // 動作：接花瓣舉高雙手看上面、搖樹（推樹幹）再蹲下撿、在落葉上跳、抱樹幹、伸手摸仙人掌被扎到跳開
  function tpPose(p){var T0=p.tp,k=T0.k,t=T0.t,up=function(v){p.arms[0].rotation.x=p.arms[1].rotation.x=v;};
    if(k==='catch'){var c=t<3.2?Math.min(1,t/.5):Math.max(0,1-(t-3.2)/.5);up(-2.75*c+Math.sin(now*3)*.12*c);p.arms[0].rotation.z=-.12-.3*c;p.arms[1].rotation.z=.12+.3*c;p.hd.rotation.x=-.45*c;}
    else if(k==='shake'){if(t<1.6){up(-1.45);p.b.rotation.x=.1+Math.sin(now*20)*.07;}else if(t<2.9){var d=Math.sin(Math.min(1,(t-1.6)/1.3)*Math.PI);p.b.position.y=-.16*d;p.b.rotation.x=.4*d;up(-1.1*d);}else if(t<3.7)p.arms[1].rotation.x=-1.7;}
    else if(k==='leaf'){if(t<1.6){var j=Math.abs(Math.sin(t*Math.PI/.8));p.b.position.y=j*.22;up(-2.2*j);p.legs[0].rotation.x=-.4*j;p.legs[1].rotation.x=.3*j;}}
    else if(k==='hug'){var h=Math.min(1,t/.6,(TP_DUR.hug-t)/.5);up(-1.35*h);p.arms[0].rotation.z=-.12+.5*h;p.arms[1].rotation.z=.12-.5*h;p.hd.rotation.z=.25*h;p.b.rotation.x=.08*h;}
    else if(k==='poke'){if(t<.8)p.arms[1].rotation.x=-1.4*Math.min(1,t/.5);else if(t<1.4){p.b.position.y=Math.sin((t-.8)/.6*Math.PI)*.18;up(-2.5);}}
  }
  function treeCall(id){var P=treeSpot(id),who=[];if(!P)return who;
    people.filter(freeP).forEach(function(p){if(goPic(p,P))who.push(p.k);});
    SND.sfx('tap');actHook('tree',who);return who;}

  /* ── 兩支手機一起看：同時在花園的時候，一支當主持（自己決定學、綾、寵物要做什麼），每 2 秒把大家的狀況送出去；
     另一支照著播：不自己決定，只照著主持的那支走、做一樣的事，所以兩邊看到的位置、在做什麼、騎車騎到哪都一樣。
     照著播的那支點了人、寵物、遊樂區、機車，也會送給主持的那支去做 ── */
  var follow3=false,liveEv=null,seenEv=null;
  // 叫大家去玩：主持的那支記下來，照著播的那支收到後跳一樣的提示
  function actHook(k,who){liveEv={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),k:k,who:who.slice()};if(hooks.act)hooks.act(k,who);}
  function byK(k){return k?people.filter(function(o){return o.k===k;})[0]||pets.filter(function(o){return o.k===k;})[0]||null:null;}
  function r3(v){return Math.round((+v||0)*1000)/1000;}
  function plain(o){return o?JSON.parse(JSON.stringify(o)):null;}
  function landId(L){if(!L)return null;for(var id in LAND_GEO)if(LAND_GEO[id]===L)return id;return null;}
  function liveCmd(c){if(follow3&&hooks.live)hooks.live(c);}
  function tapPerson(p,t,id){bubble(p,t,id);if(TREE_STATES[p.state]||p.toTree)p.waveT=1.6;else if(p.state!=='play'){p.state='play';p.with=null;p.timer=1.6;p.act=1.2;}}
  function runCmd(c){var p=byK(c.k);
    if(c.c==='tap'&&p&&p.g)tapPerson(p,String(c.t||sayLine(p)).slice(0,40),c.id);
    else if(c.c==='pet'&&p&&p.spr){tapPet(p,c.t?String(c.t).slice(0,32):'');}
    else if(c.c==='act'&&ACTS[c.k])callAct(c.k);
    else if(c.c==='ride'&&rideOK())startRide(true);
    else if(c.c==='tree'&&c.tid)treeCall(String(c.tid));
    else if(c.c==='pcmd'&&c.k&&c.cmd)personCmd(c.k,String(c.cmd));
  }
  function liveSnap(){
    var P=people.map(function(p){var bt=p.bub&&p.bubT>.4?p.bubTxt:null,v=[];(p.via||[]).forEach(function(q){v.push(r3(q.a),r3(q.r));});
      return {k:p.k,st:p.state,a:r3(p.ang),r:r3(p.r),ta:r3(p.ta),tr:r3(p.tr),v:v,tm:r3(p.timer),f:r3(p.face),wt:r3(p.walkT),t:r3(p.t),se:p.seat==null?-1:p.seat,tt:!!p.toTree,
        w:p.with?p.with.k:null,h:p.hand?p.hand.k:null,ld:!!p.lead,gp:plain(p.goPic),ga:plain(p.goAct),A:plain(p.A),gw:plain(p.goWater),pt:r3(p.picT),gb:p.goBike?p.goBike.k:null,
        ac:r3(p.act),wv:r3(p.waveT),tp:plain(p.tp),sy:r3(p.stay),ln:landId(p.land),lN:p.landN||0,fd:!!p.feed,bt:bt,bi:bt?p.bubId:null,bl:bt?r3(p.bubT):0};});
    var Q=pets.map(function(q){var v=[];(q.via||[]).forEach(function(x){v.push(r3(x.a),r3(x.r));});return {k:q.k,a:r3(q.ang),r:r3(q.r),ta:r3(q.ta),tr:r3(q.tr),v:v,w:r3(q.wait),wt:r3(q.walkT),hp:r3(q.hop)};});
    var R=RIDE?{t:r3(RIDE.t),go:!!RIDE.go,b:bikes.map(function(b){return {k:b.k,ph:b.ph||null,s:r3(b.s),v:r3(b.v),ln:r3(b.lean),hd:!!b.hold,rd:b.rider?b.rider.k:null};})}:null;
    var S=ACTS.swing,TS=ACTS.tswing,X={};
    if(S&&S.phi)X.sw={phi:S.phi.map(r3),vel:S.vel.map(r3),amp:S.amp.map(r3)};
    if(TS)X.ts={phi:r3(TS.phi),vel:r3(TS.vel),amp:r3(TS.amp),t:r3(TS.t)};
    return {P:P,Q:Q,R:R,X:X,E:liveEv?plain(liveEv):null};
  }
  // 主持的那支：誰換了要去的地方、開始做別的事，就馬上送一次（不用等 2 秒）
  function liveSig(){var r1=function(v){return Math.round((+v||0)*10);};
    return people.map(function(p){return [p.state,r1(p.ta),r1(p.tr),p.A?p.A.k+p.A.step:'',p.goAct?p.goAct.k:'',p.goPic?p.goPic.pid:'',p.hand?p.hand.k:'',p.goBike?1:0,p.toTree?1:0,p.with?p.with.k:'',p.bubId||''].join(',');}).join('|')+'#'+
      pets.map(function(q){return [r1(q.ta),r1(q.tr),q.wait>0?1:0].join(',');}).join('|')+'#'+(RIDE?bikes.map(function(b){return (b.ph||'')+(b.hold?1:0)+(b.rider?b.rider.k:'');}).join(','):'');}
  function nearMove(o,a,r){var x0=Math.cos(o.ang)*o.r,z0=Math.sin(o.ang)*o.r,x1=Math.cos(a)*r,z1=Math.sin(a)*r,d=Math.hypot(x1-x0,z1-z0);if(d<.9){o.ox=(o.ox||0)+x0-x1;o.oz=(o.oz||0)+z0-z1;}else o.ox=o.oz=0;}
  function liveApply(S){
    if(!S||!S.P)return;
    S.P.forEach(function(s){var p=people.filter(function(o){return o.k===s.k;})[0];if(!p)return;
      var walkish=function(st){return st==='walk'||st==='idle'||st==='play'||st==='mount'||st==='water';};
      if(walkish(p.state)&&walkish(s.st))nearMove(p,s.a,s.r);else p.ox=p.oz=0;
      var v=[];for(var i=0;i+1<(s.v||[]).length;i+=2)v.push({a:s.v[i],r:s.v[i+1]});
      p.state=s.st;p.ang=s.a;p.r=s.r;p.ta=s.ta;p.tr=s.tr;p.via=v;p.timer=s.tm;p.face=s.f;p.walkT=s.wt;p.t=s.t;p.seat=s.se;p.toTree=!!s.tt;
      p.with=byK(s.w);p.hand=byK(s.h);p.lead=!!s.ld;p.goPic=s.gp||null;p.goAct=s.ga||null;p.A=s.A||null;p.goWater=s.gw||null;p.picT=s.pt;p.goBike=s.gb?bikeOf(s.gb):null;
      p.act=s.ac;p.waveT=s.wv;p.tp=s.tp||null;p.stay=s.sy||0;p.land=s.ln?LAND_GEO[s.ln]:null;p.landN=s.lN;p.feed=!!s.fd;
      if(s.bt&&s.bi&&s.bi!==p.bubId){bubble(p,s.bt,s.bi);p.bubT=Math.max(.5,s.bl||2.8);}
      if(p.stick&&!(p.state==='act'&&p.A&&p.A.k==='fire')){scene.remove(p.stick);scene.remove(p.marsh);p.stick=p.marsh=null;}
      if(p.bite&&!(p.state==='act'&&p.A&&p.A.k==='cafe')){scene.remove(p.bite);p.bite=null;}
    });
    // 誰佔了哪個位子（遊樂區、樹屋）照新的狀況重排
    for(var k in ACTS){var A0=ACTS[k];if(!A0||A0.occ===undefined)continue;if(k==='slide')A0.occ=null;else if(A0.occ&&A0.occ.length)A0.occ=A0.occ.map(function(){return null;});}
    if(treeHome)treeHome.occ=[null,null];
    people.forEach(function(p){var g=p.A||p.goAct;if(g&&ACTS[g.k]){if(g.k==='slide')ACTS.slide.occ=p;else if(ACTS[g.k].occ)ACTS[g.k].occ[g.i]=p;}if(treeHome&&(TREE_STATES[p.state]||p.toTree)&&p.seat>=0)treeHome.occ[p.seat]=p;});
    if(ACTS.cafe&&ACTS.cafe.cups)ACTS.cafe.cups.forEach(function(cp,i){var o=ACTS.cafe.occ[i];if(!(o&&o.state==='act'&&o.A&&o.A.k==='cafe'))cp.position.copy(cp.userData.rest);});
    (S.Q||[]).forEach(function(s){var q=pets.filter(function(o){return o.k===s.k;})[0];if(!q)return;nearMove(q,s.a,s.r);var v=[];for(var i=0;i+1<(s.v||[]).length;i+=2)v.push({a:s.v[i],r:s.v[i+1]});
      q.ang=s.a;q.r=s.r;q.ta=s.ta;q.tr=s.tr;q.via=v;q.wait=s.w;q.walkT=s.wt;if(s.hp>q.hop)q.hop=s.hp;});
    var R=S.R;
    if(!R){if(RIDE){bikes.forEach(function(b){b.rider=null;b.path=null;b.ph=null;b.spd=0;b.lean=0;b.g.position.set(b.park.x,0,b.park.z);b.g.rotation.set(0,b.park.face,0);});RIDE=null;}}
    else{RIDE=RIDE||{};RIDE.t=R.t;RIDE.go=R.go;(R.b||[]).forEach(function(x){var b=bikeOf(x.k);if(!b)return;b.ph=x.ph||null;b.s=x.s;b.v=x.v;b.lean=x.ln;b.hold=!!x.hd;b.rider=x.rd?byK(x.rd):null;if(b.ph==='ride'){if(!b.path)b.path=ridePath(b);}else b.path=null;});}
    var X=S.X||{},SW=ACTS.swing,TS=ACTS.tswing;
    if(X.sw&&SW&&SW.phi){SW.phi=X.sw.phi.slice();SW.vel=X.sw.vel.slice();SW.amp=X.sw.amp.slice();}
    if(X.ts&&TS){TS.phi=X.ts.phi;TS.vel=X.ts.vel;TS.amp=X.ts.amp;TS.t=X.ts.t;}
    var E=S.E;if(E&&E.id!==seenEv){if(seenEv!==null&&hooks.act)hooks.act(E.k,E.who||[]);seenEv=E.id;}else if(!E&&seenEv===null)seenEv='';
  }
  function choose(p){
    if(holdAI||follow3){p.timer=1;return;}
    p.goPic=null;
    var r=Math.random(),other=people.filter(function(o){return o!==p;})[0],free=treeHome?treeHome.occ.indexOf(null):-1,ls=openLands();
    if(p.land){landChoose(p,other);return;}
    var px=Math.cos(p.ang)*p.r,pz=Math.sin(p.ang)*p.r;
    if(inArea(px,pz,.05)){var la=toArea(px,pz),ex=AP(Math.max(-2.4,Math.min(2.4,la.x)),-1.1);p.via=[];p.with=null;p.ta=ex.a;p.tr=ex.r;p.state='walk';return;}
    var op0=partner(p);
    var pics=allPics().length;
    if(op0&&(op0.state==='pic'||op0.goPic)&&Math.random()<.75&&goPic(p))return;
    if(op0&&op0.tp&&!op0.tp.mate&&Math.random()<.6&&goTreePlay(p,op0.tp.id,op0))return;
    if(hol&&hol.k==='moon'&&holPic&&(phase==='eve'||phase==='night')&&Math.random()<.7&&goPic(p))return;
    if(hol&&hol.k==='nye'&&night>.3&&free>=0&&Math.random()<.8){goTree(p,free);return;}
    if(pics&&Math.random()<.09&&goPic(p))return;
    var op1=partner(p);if(!RIDE&&rideOK()&&(phase==='day'||phase==='eve')&&op1&&op1.state==='idle'&&!op1.land&&Math.random()<.025&&startRide().length)return;
    if(op1&&op1.state==='idle'&&!(op1.stay>0)&&!op1.with&&!op1.toTree&&!op1.land&&Math.random()<(wx.w==='rain'?.3:.12)&&strollStart(p,op1))return;
    var tr0=Math.random();if(tr0<.05&&goTreeSit(p))return;if(tr0>=.05&&tr0<.12&&wx.w!=='rain'&&wx.w!=='snow'&&goTreePlay(p))return;
    if(phase&&tryAct(p))return;
    if(ls.length&&other&&other.land&&Math.random()<.5){goLand(p,other.land);return;}
    if(ls.length&&Math.random()<.14){goLand(p,ls[Math.floor(Math.random()*ls.length)]);return;}
    if(free>=0&&other&&(other.state==='sit'||other.state==='toSeat'||other.state==='climb')&&Math.random()<.7)goTree(p,free);
    else if(free>=0&&r<.15)goTree(p,free);
    else if(r<.42&&pets.some(function(a){return !a.inPG&&!a.pAct&&!a.goPAct;})){p.via=[];var pt=pets.filter(function(a){return !a.inPG&&!a.pAct&&!a.goPAct;}).sort(function(a,b){return Math.abs(angDiff(a.ang,p.ang))-Math.abs(angDiff(b.ang,p.ang));})[0];p.with=pt;pt.wait=Math.max(pt.wait,8);p.state='walk';}
    else if(r<.54&&other&&other.state==='idle'&&!(other.stay>0)&&!other.with&&!other.toTree&&!other.land){p.via=[];p.with=other;p.state='walk';other.state='idle';other.timer=6;}
    else{p.with=null;p.via=[];var okT=false;for(var n=0;n<6&&!okT;n++){p.ta=p.ang+(Math.random()-.5)*2.2;p.tr=RING[0]+Math.random()*(RING[1]-RING[0]);okT=!blocked(Math.cos(p.ta)*p.tr,Math.sin(p.ta)*p.tr)&&pathOk(p.ang,p.r,p.ta,p.tr);}if(okT)p.state='walk';else{p.state='idle';p.timer=1;}}
  }
  // 點人：說一句話（看天氣、時間）
  var LINES={syue:['今天也一起澆水吧 💧','綾最可愛了','肚子有點餓…','這棵長好快！','要不要去盪鞦韆？','一起去散步好不好','嘿嘿 😊'],ling:['學～過來一下','今天天氣好好 ☀️','我想吃甜點 🍰','雪球又在偷懶','要一起散步嗎','好想去海邊','嘻嘻 💗']};
  function sayLine(p){var L=LINES[p.k].slice();if(wx.w==='rain')L.push('下雨了，一起撐傘吧 ☔');if(wx.w==='snow')L.push('好冷喔，牽手 🧤');if(phase==='night')L.push('今天星星好多 ✨','有點睏了 😪');if(phase==='eve')L.push('夕陽好漂亮 🌇');var o=partner(p);if(o&&o.hand===p||p.hand)L.push('牽著手好開心','不要放開喔');return L[Math.floor(Math.random()*L.length)];}
  function bubble(p,t,id){
    p.bubTxt=t;p.bubId=id||(Date.now().toString(36)+Math.random().toString(36).slice(2,6));
    if(p.bub){p.g.remove(p.bub);p.bub.material.map.dispose();p.bub.material.dispose();p.bub=null;}
    var c=document.createElement('canvas'),x=c.getContext('2d'),f='30px Huninn, "PingFang TC", sans-serif';x.font=f;var line=GardenIcons.line(x,t,30),w=Math.min(500,line.width+44);c.width=w+12;c.height=86;x=c.getContext('2d');x.font=f;
    rr(x,6,6,w,56,22);x.fillStyle='#FFFCF6';x.fill();x.lineWidth=5;x.strokeStyle='#594C43';x.stroke();x.beginPath();x.moveTo(c.width/2-10,60);x.lineTo(c.width/2,80);x.lineTo(c.width/2+10,60);x.fillStyle='#FFFCF6';x.fill();x.stroke();x.fillRect(c.width/2-8,55,16,7);
    x.fillStyle='#3E3A39';x.textAlign='center';x.textBaseline='middle';line.draw(x,6+w/2,35,w-20);
    var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;var s=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:false}));s.renderOrder=12;s.center.set(.5,0);var k=.0085;s.scale.set(c.width*k,c.height*k,1);s.position.y=2.25;s.layers.set(1);p.g.add(s);p.bub=s;p.bubT=2.8;
  }
  function tickBubbles(dt){
    people.forEach(function(p){if(p.bub){p.bubT-=dt;var o=Math.min(1,p.bubT/.4);p.bub.material.opacity=o;if(p.bubT<=0){p.g.remove(p.bub);p.bub.material.map.dispose();p.bub.material.dispose();p.bub=null;}}});
    pets.forEach(function(p){if(p.bub){p.bubT-=dt;var o=Math.min(1,p.bubT/.35);p.bub.material.opacity=o;if(p.bubT<=0){p.spr.remove(p.bub);p.bub.material.map.dispose();p.bub.material.dispose();p.bub=null;}}});
  }
  // 牽手散步：一個人帶頭走，另一個走在他右邊牽著手；下雨的時候兩個人撐同一把傘
  function strollStart(p,o){
    if(!o||!freeP(o)||o.state==='walk'||p.land||o.land)return false;
    var okT=false;for(var n=0;n<8&&!okT;n++){p.ta=p.ang+(Math.random()-.5)*2.4;p.tr=RING[0]+.3+Math.random()*(RING[1]-RING[0]-.6);okT=!blocked(Math.cos(p.ta)*p.tr,Math.sin(p.ta)*p.tr)&&pathOk(p.ang,p.r,p.ta,p.tr);}
    if(!okT)return false;
    p.with=null;p.via=[];p.state='walk';p.hand=o;p.lead=true;o.with=null;o.via=[];o.state='walk';o.hand=p;o.lead=false;o.goPic=null;return true;
  }
  function strollEnd(p){var o=p.hand;p.hand=null;p.lead=false;if(o&&o.hand===p){o.hand=null;o.lead=false;if(o.state==='walk'){o.state='idle';o.timer=1.5+Math.random()*2;}}}
  function sideOf(p){var q=pos(p),r=new T.Vector3(Math.cos(p.face),0,-Math.sin(p.face));var gap=p.actor ? .82 : .46;return {x:q.x+r.x*gap,z:q.z+r.z*gap};}
  // 一起澆花：澆水的人走到那塊土旁邊拿澆水壺澆；另一個人有空的話常常也會跑來一起澆
  function goWater(p,pl,side){
    if(!p||!freeP(p)||p.goWater||p.state==='water'||p.land)return false;strollEnd(p);
    var a=Math.atan2(pl.z,pl.x),rr2=Math.hypot(pl.x,pl.z),off=side*(.75/Math.max(1,rr2)),ta=a+off,tr=rr2+.15;
    if(!pathOk(p.ang,p.r,ta,tr))return false;
    p.with=null;p.via=[];p.goPic=null;p.ta=ta;p.tr=tr;p.goWater={x:pl.x,z:pl.z};p.state='walk';return true;
  }
  function play(p){
    p.state='play';p.timer=2.8;p.act=2.2;
    // 對方已經在去樹屋的路上或坐在樹屋：只在下面揮揮手
    var o=p.with;if(o&&!o.spr&&!TREE_STATES[o.state]&&!o.toTree){o.state='play';o.with=p;o.timer=2.8;o.act=1.6;}else if(o&&!o.spr){p.with=null;p.waveT=1.6;}
    if(o&&o.spr){o.nap=0;o.napT=0;o.wait=Math.max(o.wait,3);o.hop=.5;}
  }

  /* ── 來玩的：精緻立體蝴蝶、毛茸茸蜜蜂、超萌圓滾滾 Q 版小鳥（點小鳥會送一滴水） ── */
  function bflyBody(g,wings,col){
    var wm=new T.MeshBasicMaterial({color:col,side:T.DoubleSide});
    var trim=new T.MeshBasicMaterial({color:shade3(col,.76),side:T.DoubleSide});
    var dotM=new T.MeshBasicMaterial({color:'#FFFDF6',side:T.DoubleSide});
    var bd=mesh(cyl(.012,.018,.19,6),'#3E3A39');bd.rotation.x=Math.PI/2;g.add(bd);
    g.add(mesh(ball(.022,1),'#3E3A39',0,.008,-.105));
    [-1,1].forEach(function(s){
      var ant=mesh(cyl(.003,.004,.075,4),'#3E3A39',s*.02,.025,-.14);ant.rotation.set(-.55,0,-s*.35);g.add(ant);
      var pv=new T.Group();
      var w=new T.Mesh(new T.CircleGeometry(.135,12),wm);w.scale.set(1.08,1.34,1);w.position.set(s*.13,0,-.035);w.rotation.set(-Math.PI/2,0,s*.18);pv.add(w);
      var w2=new T.Mesh(new T.CircleGeometry(.092,12),trim);w2.scale.set(.95,1.18,1);w2.position.set(s*.09,-.002,.095);w2.rotation.set(-Math.PI/2,0,-s*.12);pv.add(w2);
      var sp=new T.Mesh(new T.CircleGeometry(.038,8),dotM);sp.position.set(s*.15,.003,-.05);sp.rotation.x=-Math.PI/2;pv.add(sp);
      var sp2=new T.Mesh(new T.CircleGeometry(.024,8),dotM);sp2.position.set(s*.095,.003,.1);sp2.rotation.x=-Math.PI/2;pv.add(sp2);
      g.add(pv);wings.push(pv);
    });
  }
  function makeVisitor(kind){
    var g=new T.Group(),wings=[],col;
    if(kind==='butterfly'){
      col=['#F8C8D4','#B9A6DE','#F6D27A','#A8D3E6','#FFE6B5'][Math.floor(Math.random()*5)];bflyBody(g,wings,col);
    }else if(kind==='bee'){
      var bb=mesh(ball(.078,2),'#F7CE56');bb.scale.set(1.02,.96,1.35);g.add(bb);
      [-.048,0,.048].forEach(function(z){var ring=mesh(cyl(.079,.079,.02,12),'#3E3A39',0,0,z);ring.rotation.x=Math.PI/2;g.add(ring);});
      g.add(mesh(ball(.052,1),'#3E3A39',0,.01,.095));
      [-1,1].forEach(function(s){
        g.add(mesh(ball(.012,0),'#FFFFFF',s*.026,.024,.138));
        var ant=mesh(cyl(.0035,.004,.055,4),'#3E3A39',s*.02,.06,.125);ant.rotation.set(.45,0,-s*.35);g.add(ant);
      });
      var stg=mesh(cone(.014,.04,5),'#3E3A39',0,-.005,-.115);stg.rotation.x=-Math.PI/2;g.add(stg);
      var bw=new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.78,side:T.DoubleSide});
      [-1,1].forEach(function(s){
        var pv=new T.Group();pv.position.set(0,.055,.01);
        var wf=new T.Mesh(new T.CircleGeometry(.062,10),bw);wf.scale.set(1.25,.8,1);wf.position.set(s*.068,0,.018);wf.rotation.x=-Math.PI/2;pv.add(wf);
        var wh=new T.Mesh(new T.CircleGeometry(.044,10),bw);wh.scale.set(1.15,.75,1);wh.position.set(s*.05,0,-.045);wh.rotation.x=-Math.PI/2;pv.add(wh);
        g.add(pv);wings.push(pv);
      });
    }else{
      // 圓滾滾超可愛 Q 版森林小鳥：奶油肚肚、頭頂呆毛、亮晶晶大眼與腮紅、三羽扇尾
      col=['#9CCCE4','#F4A498','#F7D47A','#CBB08E','#B9D9A4'][Math.floor(Math.random()*5)];
      var hiCol=mix3(col,'#FFFFFF',.34),dkCol=shade3(col,.82);
      var body=mesh(ball(.155,2),col,0,.02,0);body.scale.set(1.04,.92,1.22);g.add(body);
      var belly=mesh(ball(.115,2),'#FFFCF6',0,-.035,.085);belly.scale.set(.95,.88,.95);g.add(belly);
      var head=mesh(ball(.112,2),col,0,.155,.13);g.add(head);
      // 頭頂可愛兩根小呆毛
      var cr1=mesh(cone(.026,.075,5),hiCol,0,.275,.115);cr1.rotation.x=-.28;g.add(cr1);
      var cr2=mesh(cone(.02,.058,5),col,.018,.265,.095);cr2.rotation.set(-.45,0,-.22);g.add(cr2);
      // 橘黃小嘴巴
      var bk=mesh(cone(.034,.085,6),'#F39E4E',0,.145,.255);bk.rotation.x=Math.PI/2;g.add(bk);
      // 圓圓亮眼＋白色高光＋粉紅腮紅
      [-1,1].forEach(function(s){
        g.add(mesh(ball(.024,1),'#2F2A29',s*.064,.185,.208));
        g.add(mesh(ball(.009,0),'#FFFFFF',s*.07,.193,.226));
        var bl=mesh(ball(.02,0),'#F8B2B8',s*.075,.142,.198);bl.scale.set(1.2,.65,.5);g.add(bl);
        // 橘色小腳腳
        g.add(mesh(cyl(.012,.014,.065,5),'#F29A4B',s*.055,-.135,.02));
      });
      // 三片扇形小尾巴
      [-.22,0,.22].forEach(function(ry){var tf=mesh(ball(.065,1),ry?dkCol:col,Math.sin(ry)*.05,.045,-.21);tf.scale.set(.48,.22,1.45);tf.rotation.set(.18,ry,0);g.add(tf);});
      // 雙層圓潤小翅膀
      [-1,1].forEach(function(s){
        var pv=new T.Group();pv.position.set(s*.115,.055,.01);
        var w=mesh(ball(.105,1),dkCol,s*.078,0,-.015);w.scale.set(1.38,.26,.85);pv.add(w);
        var wt=mesh(ball(.068,1),hiCol,s*.115,.006,-.035);wt.scale.set(1.2,.24,.7);pv.add(wt);
        g.add(pv);wings.push(pv);
      });
    }
    var hb=hit(kind==='bird'?.5:.45,{visitor:1});g.add(hb);
    scene.add(g);
    var a=Math.random()*6.28,far=polar(16,a);g.position.set(far.x,kind==='bird'?7:3,far.z);
    var v={kind:kind,g:g,wings:wings,hb:hb,t:0,life:kind==='bird'?18:22+Math.random()*8,state:'in',target:null,rest:0,from:g.position.clone()};
    hb.userData.v=v;visitors.push(v);
    if(kind==='bird')perch(v);else pickSpot(v);
    return v;
  }
  // 蝴蝶、蜜蜂要飛去哪：有植物的土上面，或草地上隨便一個地方
  function pickSpot(v){
    var ps=plots.filter(function(p){return p.on&&p.id;}),p=ps.length&&Math.random()<.75?ps[Math.floor(Math.random()*ps.length)]:null;
    if(p)v.target=new T.Vector3(p.x+(Math.random()-.5)*.4,p.top+.15,p.z+(Math.random()-.5)*.4);
    else{var q=polar(2+Math.random()*4,Math.random()*6.28);v.target=new T.Vector3(q.x,.8+Math.random(),q.z);}
  }
  // 小鳥停哪：森林裡的樹上，沒有樹就停草地上
  function perch(v){
    var bhs=Object.keys(decors).filter(function(id){return decors[id].k==='birdhouse';});
    if(bhs.length&&Math.random()<.5){var bd=decors[bhs[Math.floor(Math.random()*bhs.length)]];v.target=new T.Vector3(bd.x,1.82,bd.z);v.from=v.g.position.clone();v.t=0;return;}
    var ids=Object.keys(trees),t=ids.length?trees[ids[Math.floor(Math.random()*ids.length)]]:null;
    if(t){var top=new T.Box3().setFromObject(t.g.children[0]).max.y;v.target=new T.Vector3(t.g.position.x,top+.05,t.g.position.z);}
    else{var q=polar(RING[0]+.2+Math.random()*.4,Math.random()*6.28);v.target=new T.Vector3(q.x,.02,q.z);}
    v.from=v.g.position.clone();v.t=0;
  }
  function leave(v){if(v.state==='out')return;v.state='out';var q=polar(18,Math.random()*6.28);v.from=v.g.position.clone();v.target=new T.Vector3(q.x,8,q.z);v.t=0;}
  function moveVisitors(dt){
    if(now>nextVisit){var bh=hasDecor('birdhouse');nextVisit=now+(18+Math.random()*22)*(bh?.6:1);if(visitors.length<3)makeVisitor((bh?['butterfly','bee','bird','bird']:['butterfly','butterfly','bee','bird'])[Math.floor(Math.random()*4)]);}
    for(var i=visitors.length-1;i>=0;i--){
      var v=visitors[i],g=v.g,pos0=g.position;v.life-=dt;
      if(v.kind==='bird'){
        // 小鳥：飛過來（弧線）→ 停著跳一跳、啄一啄、叫幾聲 → 飛走
        if(v.state==='in'||v.state==='out'){v.t=Math.min(1,v.t+dt/2.4);var k=v.t,np=v.from.clone().lerp(v.target,k);np.y+=Math.sin(k*Math.PI)*1.5;var d=np.clone().sub(pos0);if(d.lengthSq()>1e-6)g.rotation.y=Math.atan2(d.x,d.z);pos0.copy(np);
          v.wings.forEach(function(w,j){w.rotation.z=(j?-1:1)*Math.sin(now*22)*.9;});
          if(k>=1){if(v.state==='out'){scene.remove(g);visitors.splice(i,1);continue;}v.state='sit';v.rest=0;SND.sfx('chirp');}}
        else{v.rest+=dt;v.wings.forEach(function(w,j){w.rotation.z=(j?-1:1)*.15;});var hp=(v.rest%2.6)<.25?Math.sin((v.rest%2.6)/.25*Math.PI)*.12:0;pos0.y=v.target.y+hp;g.rotation.x=(v.rest%3.7)<.3?.5:0;if(Math.random()<dt*.15)SND.sfx('chirp');if(v.life<=0)leave(v);}
        continue;
      }
      // 蝴蝶、蜜蜂：飛向目標、停一下、再換地方；時間到就飛走
      var spd=v.kind==='bee'?1.8:1.1,to=v.target.clone().sub(pos0),dist=to.length();
      if(v.state==='out'){pos0.addScaledVector(to.normalize(),spd*1.6*dt);if(dist<1||pos0.length()>17){scene.remove(g);visitors.splice(i,1);continue;}}
      else if(v.rest>0){v.rest-=dt;if(v.rest<=0)pickSpot(v);}
      else if(dist<.12){v.rest=v.kind==='bee'?.8:2+Math.random()*2;}
      else{to.normalize();pos0.addScaledVector(to,spd*dt);pos0.y+=Math.sin(now*(v.kind==='bee'?14:5)+i)*dt*(v.kind==='bee'?.8:.5);g.rotation.y=Math.atan2(to.x,to.z);}
      if(v.state!=='out'&&v.life<=0)leave(v);
      var fs=v.kind==='bee'?40:(v.rest>0?5:15);v.wings.forEach(function(w,j){w.rotation.z=(j?-1:1)*Math.sin(now*fs)*(v.kind==='bee'?.5:.9);});
    }
  }

  /* ── 森林：長大的植物排在小島外圍；移植過的（pos）種在存下來的位置 ── */
  function forestSpot(i){var s=spots[i%spots.length],extra=Math.floor(i/spots.length);return {x:Math.cos(s.a+extra*.09)*(s.r-extra*.35),z:Math.sin(s.a+extra*.09)*(s.r-extra*.35)};}
  // 成樹保留個體差異，小棵的樹也要能遮住並坐的兩人。花圃不套用。
  function forestSize(sp,id){
    var S=window.SP[sp],size=sizeOf(id);
    if(S.kind==='flower')return .85*size;
    if(S.shape==='cactus')return size;
    var base=treeGap(sp)?1.1:S.shape==='bamboo'?1.15:
      S.shape==='pine'||S.shape==='palm'?1.22:S.shape==='drape'||S.shape==='willow'?1.29:1.36;
    return base*(1+(size-1)*.5);
  }

  // 共用一張帶透光斑的樹蔭，手機關閉即時陰影時樹下也有明暗層次。
  var shadePlane=null,shadeMat=null;
  function forestShade(){
    if(!shadeMat){
      var cv=document.createElement('canvas');cv.width=cv.height=192;
      var ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(96,96,10,96,96,95);
      grad.addColorStop(0,'#fff');grad.addColorStop(.62,'rgba(255,255,255,.78)');grad.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,192,192);
      ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.45)';
      for(var i=0;i<125;i++){
        var a=i*2.4,r=28+65*rnd(i+313);
        ctx.beginPath();ctx.ellipse(96+r*Math.cos(a),96+r*Math.sin(a),2+6*rnd(i+139),1+3*rnd(i+25),a,0,Math.PI*2);ctx.fill();
      }
      shadePlane=new T.PlaneGeometry(1,1);
      shadeMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),color:'#294332',transparent:true,opacity:.24,depthWrite:false});
    }
    var shade=new T.Mesh(shadePlane,shadeMat);
    shade.rotation.x=-Math.PI/2;shade.position.y=.012;return shade;
  }
  function sizeForestPlant(t,id){
    var s=forestSize(t.sp,id),S=window.SP[t.sp],fw=S.kind==='flower';
    t.canopy.scale.setScalar(s);
    var leafy=!fw&&S.shape!=='cactus',h=leafy?s:1;
    // 只拉高點選範圍，避免密植時擋住鄰樹。
    t.hit.scale.y=h;
    t.hit.position.y=(fw?1.4:1.8)*h;
    if(leafy&&!t.shade){t.shade=forestShade();t.g.add(t.shade);}
    if(t.shade){
      var radius=treeGap(t.sp)||S.shape==='bamboo'?1:plantAppearance(t.sp,wx.s||seasonOf(today())).shape==='branch'?1.1:1.6;
      t.shade.visible=leafy;t.shade.scale.set(2*radius*s,1.82*radius*s,1);
    }
  }
  // 照編號算，同一棵在兩支手機上也一樣大（0.84～1.16 倍）。
  function sizeOf(id){return id?.84+rnd(idNum(String(id))+31)*.32:1;}
  function idNum(id){var n=0;for(var i=0;i<id.length;i++)n=(n*31+id.charCodeAt(i))%9973;return n;}
  // 每棵樹在哪：有存位置的先放；其他的照順序排在外圈，碰到別的樹就往後找空位（兩支手機算出來一樣）
  function layoutForest(list){
    var out={},placed=[],Lpg=LAND_GEO[PG_LAND];
    list.forEach(function(f){if(f.pos&&isFinite(f.pos.x)&&isFinite(f.pos.z)){
      var px=+f.pos.x,pz=+f.pos.z;
      // 原本種在遊樂區中央的樹自動溫柔挪到遊樂區外圍草坡，既保留樹木又不擋遊樂設施
      if(Lpg&&inPlay(px,pz,.22)){
        var ang=Math.atan2(pz-Lpg.c.z,px-Lpg.c.x);
        if(Math.abs(angDiff(ang,Lpg.a+Math.PI))<.48)ang=Lpg.a+Math.PI+(angDiff(ang,Lpg.a+Math.PI)>=0?.55:-.55);
        px=+(Lpg.c.x+Math.cos(ang)*3.9).toFixed(2);pz=+(Lpg.c.z+Math.sin(ang)*3.9).toFixed(2);
      }
      out[f.id]={x:px,z:pz};placed.push(out[f.id]);
    }});
    list.forEach(function(f,i){if(out[f.id])return;var k=i,p;do{p=forestSpot(k++);}while(k<i+300&&placed.some(function(q){return Math.hypot(q.x-p.x,q.z-p.z)<.8;}));out[f.id]=p;placed.push(p);});
    return out;
  }
  function setForest(list){
    var keep={},at=layoutForest(list),first=!Object.keys(trees).length&&!setForest.done;setForest.done=true;
    list.forEach(function(f){
      var p=at[f.id],t=trees[f.id];keep[f.id]=1;
      if(t){if(t.season!==wx.s||t.sp!==f.sp){
          removePlant(t.canopy);t.canopy.add(plant(f.sp,4,window.SP[f.sp].kind==='tree'));
          t.season=wx.s;t.sp=f.sp;t.fxTop=0;sizeForestPlant(t,f.id);
        }
        if(Math.hypot(t.x-p.x,t.z-p.z)>.05)moveTree(t,p.x,p.z);if((t.rot||0)!==(f.rot||0)){t.rot=f.rot||0;spinTo(t.g,t.base+t.rot*ROT);}return;}
      var g=new T.Group(),fw=window.SP[f.sp].kind==='flower',pl=new T.Group();pl.add(plant(f.sp,4,!fw));
      g.add(pl);g.position.set(p.x,0,p.z);var base=rnd(idNum(f.id))*6.28;g.rotation.y=base+(f.rot||0)*ROT;
      var coll=new T.Mesh(cyl(fw?.7:.95,fw?.7:.95,fw?3:3.8,8),hitMat);coll.position.y=fw?1.4:1.8;coll.visible=false;coll.userData={tree:f.id};g.add(coll);
      scene.add(g);trees[f.id]={g:g,canopy:pl,hit:coll,season:wx.s,x:p.x,z:p.z,sp:f.sp,base:base,rot:f.rot||0};
      sizeForestPlant(trees[f.id],f.id);
      if(!first)growIn(g,p.x,p.z);
    });
    Object.keys(trees).forEach(function(id){if(!keep[id]){removePlant(trees[id].canopy);scene.remove(trees[id].g);delete trees[id];}});
  }
  // 種下去：從小長大彈一下；移植：在原地縮小、土噴起來，到新位置再長出來
  function growIn(g,x,z){g.scale.setScalar(.01);burst(x,.4,z,10);addFx({dur:.6,up:function(f){var k=f.t/f.dur;g.scale.setScalar(.01+.99*(1-Math.pow(1-k,3))*(1+.2*Math.sin(k*Math.PI)));},end:function(){g.scale.setScalar(1);}});}
  function moveTree(t,x,z){
    var g=t.g,x0=t.x,z0=t.z;t.x=x;t.z=z;burst(x0,.3,z0,8,'#9C7258');
    addFx({dur:.35,up:function(f){g.scale.setScalar(Math.max(.01,1-f.t/f.dur));},end:function(){g.position.set(x,0,z);growIn(g,x,z);SND.sfx('plant');}});
  }
  // 這裡能不能種森林的樹：要在開放的土地上、不能壓到土、小溪、泉水池、樹屋、別的樹；回傳原因（空字串＝可以）
  function segDist(x,z,a,b){var dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l)):0;return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);}
  function canPlace(x,z,self){
    var ok=Math.hypot(x,z)<ISL-.45;
    LAND_IDS.forEach(function(id){var L=LAND_GEO[id];if(L.open&&Math.hypot(x-L.c.x,z-L.c.z)<L.R-.45)ok=true;});
    if(!ok)return '要種在花園的草地上';
    // 新土地的土：有開才算（果樹坡沒有土，整塊都能移植）
    for(var i=0;i<plots.length;i++){var q=plots[i];if((q.on||q.res)&&Math.hypot(q.x-x,q.z-z)<1.2)return '這裡是種花的土';}
    for(var j=0;j<flow.length-1;j++)if(segDist(x,z,flow[j],flow[j+1])<.62)return '這裡是小溪';
    if(pondP&&Math.hypot(x-pondP.x,z-pondP.z)<1)return '這裡是泉水池';
    if(inArea(x,z,.3))return '這裡是景觀休息區';
    if(inPlay(x,z,.25))return '這裡是遊樂區設施';
    if(treeHome&&Math.hypot(x-treeHome.c.x,z-treeHome.c.z)<3)return '這裡是樹屋';
    if(centerSign&&Math.hypot(x-centerSign.x,z-centerSign.z)<(arguments[3]||.45)+.45)return '這裡是木牌';
    if(bikes.length&&nearBike(x,z,(arguments[3]||.45)+.7))return '這裡停了機車';
    if(nearDrive(x,z,(arguments[3]||.45)+.55))return '這裡是機車道';
    if(treeHome){var s0=THw(TSW.x,0,-2.4),s1=THw(TSW.x,0,1.1);if(segDist(x,z,s0,s1)<.95)return '這裡是樹屋的鞦韆';}
    var rr=arguments[3]||.45;
    if(!arguments[4])for(var id in trees)if(id!==self&&Math.hypot(trees[id].x-x,trees[id].z-z)<rr+.4)return '太靠近別的樹了';
    for(var di in decors)if(di!==self&&Math.hypot(decors[di].x-x,decors[di].z-z)<rr+(DECOR_R[decors[di].k]||.5)+.15)return '太靠近別的裝飾了';
    return '';
  }
  /* ── 森林的位置：新長大的放到「離別的植物最遠」的空地，先放花園外圈、再一塊一塊新土地；
     花和花至少隔 1，有樹的話隔 1.35。「整理森林」：自己移植過的不動，其他擠在一起的搬到比較空的地方 ── */
  var GAP_F=1.0,GAP_T=1.6,candC=null,candK='',planC=null,planK='';
  function isTreeSp(sp){var S=window.SP[sp];return !!S&&S.kind==='tree';}
  function gapOf(a,b){return isTreeSp(a)||isTreeSp(b)?GAP_T:GAP_F;}
  // 可以種的地方：花園外圈三圈、每塊開放的新土地四圈（避開土、溪、池、遊樂區、樹屋、車道、裝飾、去新土地的路口）
  function forestCands(){
    var k=LAND_IDS.map(function(id){return LAND_GEO[id].open?1:0;}).join('')+'|'+plots.map(function(p){return p.on||p.res?Math.round(p.x*10)+','+Math.round(p.z*10):'';}).join(';')+'|'+Object.keys(decors).map(function(id){var d=decors[id];return Math.round(d.x*10)+','+Math.round(d.z*10);}).join(';');
    if(candC&&candK===k)return candC;
    var ok=function(x,z){return canPlace(x,z,null,.45,true)==='';},G=[],main=[];
    [7.0,7.5,8.0].forEach(function(r,ri){var n=Math.round(Math.PI*2*r/1.05);for(var i=0;i<n;i++){var a=(i+(ri%2)*.5)/n*Math.PI*2;if(LAND_IDS.some(function(id){return Math.abs(angDiff(a,LAND_GEO[id].a))<.2;}))continue;var q=polar(r,a);if(ok(q.x,q.z))main.push({x:q.x,z:q.z});}});
    G.push(main);
    LANDS_ORDER.forEach(function(id){var L=LAND_GEO[id];if(!L.open)return;var c=[];
      [1.1,1.9,2.7,3.5].forEach(function(d,ri){var n=Math.max(6,Math.round(Math.PI*2*d/1.05));for(var i=0;i<n;i++){var a=(i+(ri%2)*.5)/n*Math.PI*2;if(Math.abs(angDiff(a,L.a+Math.PI))<.45)continue;var x=L.c.x+Math.cos(a)*d,z=L.c.z+Math.sin(a)*d;if(ok(x,z))c.push({x:x,z:z});}});
      G.push(c);});
    candC=G;candK=k;return G;
  }
  var LANDS_ORDER=['orchard','west','hill','lake'];
  // placed：已經在的（{x,z,sp}）；回傳最空的位置和它有多空（≥1 表示夠空）
  function forestPick(sp,placed){
    var G=forestCands(),best=null,bs=-1;
    for(var g=0;g<G.length;g++){var gb=null,gs=-1;
      G[g].forEach(function(c){var m=9;for(var i=0;i<placed.length;i++){var q=placed[i],d=Math.hypot(q.x-c.x,q.z-c.z)/gapOf(sp,q.sp);if(d<m){m=d;if(m<=gs)break;}}if(m>gs){gs=m;gb=c;}});
      if(gs>=1)return {x:gb.x,z:gb.z,s:gs};if(gb&&gs>bs){bs=gs;best={x:gb.x,z:gb.z,s:gs};}}
    return best;
  }
  function treeList(){return Object.keys(trees).map(function(id){var t=trees[id];return {id:id,x:t.x,z:t.z,sp:t.sp};});}
  function freeSpot(sp){
    var p=forestPick(sp||'',treeList());
    return p?{x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10}:null;
  }
  // 整理森林：order＝種進森林的順序（早的先留），fixed＝自己移植過的（不動）；回傳要搬的 [{id,x,z}]
  function tidyPlan(order,fixed){
    fixed=fixed||{};var all=treeList(),by={};all.forEach(function(t){by[t.id]=t;});
    var key=JSON.stringify([candK,all.map(function(t){return t.id+':'+Math.round(t.x*10)+','+Math.round(t.z*10);}),fixed]);
    forestCands();key=candK+key;if(planC&&planK===key)return planC;
    // 先決定誰留在原地（早種的先留），擠到的才搬；搬的時候要避開所有留下來的
    var placed=all.filter(function(t){return fixed[t.id];}),moves=[],todo=[],seen={};
    (order||[]).concat(all.map(function(t){return t.id;})).forEach(function(id){var t=by[id];if(!t||fixed[id]||seen[id])return;seen[id]=1;
      var m=9;placed.forEach(function(q){var d=Math.hypot(q.x-t.x,q.z-t.z)/gapOf(t.sp,q.sp);if(d<m)m=d;});
      if(m>=.88&&canPlace(t.x,t.z,id,.45,true)==='')placed.push(t);else todo.push(t);});
    todo.forEach(function(t){var c=forestPick(t.sp,placed);
      if(c){var nx=Math.round(c.x*10)/10,nz=Math.round(c.z*10)/10;moves.push({id:t.id,x:nx,z:nz});placed.push({id:t.id,x:nx,z:nz,sp:t.sp});}else placed.push(t);});
    planC=moves;planK=key;return moves;
  }
  function forestPos(){var o={};Object.keys(trees).forEach(function(id){o[id]={x:Math.round(trees[id].x*10)/10,z:Math.round(trees[id].z*10)/10};});return o;}

  /* ── 移植：選好要搬的樹（或植物），點空地（或別塊土）；半透明的樹＋綠圈＝可以，紅圈＝不行 ── */
  function ring(col,r){var m=new T.Mesh(new T.RingGeometry(r*.78,r,36),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.9,depthWrite:false}));m.rotation.x=-Math.PI/2;m.renderOrder=5;scene.add(m);return m;}
  function moveStart(kind,id){
    moveEnd();
    if(kind==='decor'||kind==='decorNew'){
      var dk=kind==='decor'?(decors[id]&&decors[id].k):id;if(!dk)return false;var dsrc=kind==='decor'?decors[id]:null;
      var drot=dsrc&&dsrc.rot!=null?dsrc.rot:0;
      mv={kind:kind,id:kind==='decor'?id:null,k:dk,r:DECOR_R[dk]||.5,rot:drot,customRot:!!(dsrc&&dsrc.rot!=null),sel:null,src:dsrc,view:{x:tgt.x,y:tgt.y,z:tgt.z,az:az,el:el,rad:rad},mark:ring('#F6D27A',(DECOR_R[dk]||.5)+.3)};
      if(dsrc)mv.mark.position.set(dsrc.x,.035,dsrc.z);else mv.mark.visible=false;
      var dg=decorModel(dk);mv.mats=[];dg.traverse(function(o){if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.75;o.material.depthWrite=false;o.castShadow=false;mv.mats.push(o.material);}});
      dg.visible=false;scene.add(dg);mv.ghost=dg;mv.ok=ring('#7BC67E',mv.r+.2);mv.bad=ring('#E2675A',mv.r+.2);mv.ok.visible=mv.bad.visible=false;
      if(lastSt)update(lastSt);if(el<.95)egoal=.95;return true;
    }
    // 翻土：半透明的一塊土跟著點的地方；填土：點一塊空的土
    if(kind==='soil'||kind==='fill'){
      mv={kind:kind,id:null,r:.8,sel:null,src:null,mark:ring('#F6D27A',1.05)};mv.mark.visible=false;mv.ok=ring('#7BC67E',1.0);mv.bad=ring('#E2675A',1.0);mv.ok.visible=mv.bad.visible=false;mv.mats=[];
      if(kind==='soil'){var sg=new T.Group();sg.add(mesh(cyl(.62,.76,.18,16),SOIL,0,.07,0));sg.traverse(function(o){if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.6;o.material.depthWrite=false;o.castShadow=false;mv.mats.push(o.material);}});sg.visible=false;scene.add(sg);mv.ghost=sg;}
      if(el<.95)egoal=.95;if(lastSt)update(lastSt);return true;
    }
    var src=kind==='tree'?trees[id]:plots.filter(function(p){return p.on&&p.id===id;})[0];if(!src)return false;
    mv={kind:kind,id:id,rot:src.rot||0,customRot:false,sel:null,src:src,mark:ring('#F6D27A',.85)};
    mv.mark.position.set(src.x,.035,src.z);
    if(kind==='tree'){
      var fw=window.SP[src.sp].kind==='flower',gh=plant(src.sp,4,!fw);gh.scale.setScalar(forestSize(src.sp,id));gh.rotation.y=(src.rot||0)*ROT;mv.mats=[];
      gh.traverse(function(o){if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.5;o.material.depthWrite=false;o.castShadow=false;mv.mats.push(o.material);}});
      gh.visible=false;scene.add(gh);mv.ghost=gh;mv.ok=ring('#7BC67E',.75);mv.bad=ring('#E2675A',.75);mv.ok.visible=mv.bad.visible=false;
      if(el<.95)egoal=.95;
    }
    if(lastSt)update(lastSt);
    return true;
  }
  function moveEnd(){
    if(!mv)return;
    [mv.mark,mv.ok,mv.bad,mv.ghost,mv.ghost2].forEach(function(o){if(o)scene.remove(o);});(mv.mats||[]).concat(mv.mats2||[]).forEach(function(m){m.dispose();});
    var view=mv.view;mv=null;if(lastSt)update(lastSt);if(view){tgoal.set(view.x,view.y,view.z);rgoal=view.rad;agoal=view.az;egoal=view.el;}
  }
  function movePick(ray){
    var pt=new T.Vector3(),gnd=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),pt);
    if(mv.kind==='fill'){
      var fp=null,fd=1;if(gnd)plots.forEach(function(q){var d=Math.hypot(q.x-pt.x,q.z-pt.z);if(q.on&&d<fd){fd=d;fp=q;}});
      if(!fp){var fh=ray.intersectObjects(plots.filter(function(q){return q.on;}).map(function(q){return q.coll;}))[0];if(fh)fp=plots.filter(function(q){return q.coll===fh.object;})[0];}
      if(!fp)return;var fw=fp.id?'上面種了植物，先移植或拔掉':'';mv.sel={slot:fp.i,ok:!fw,why:fw,x:fp.x,z:fp.z};
      mv.ok.visible=!fw;mv.bad.visible=!!fw;(fw?mv.bad:mv.ok).position.set(fp.x,.2,fp.z);hooks.moveSel(mv.sel);return;
    }
    if(mv.kind==='plot'){
      // 先看點到地上的哪一塊土（前面那塊的植物比較高，不要擋到後面的土），沒有再看點到哪棵植物
      var p=null,bd=1;if(gnd)plots.forEach(function(q){var d=Math.hypot(q.x-pt.x,q.z-pt.z);if(q.on&&d<bd){bd=d;p=q;}});
      if(!p){var h=ray.intersectObjects(plots.filter(function(q){return q.on;}).map(function(q){return q.coll;}))[0];if(h)p=plots.filter(function(q){return q.coll===h.object;})[0];}
      if(!p||p.id===mv.id)return;
      hooks.moveSel({slot:p.i,swap:p.id||null});return;
    }
    // 森林的樹：點到別棵（或點在別棵旁邊）就兩棵交換位置
    if(mv.kind==='tree'){
      var cs=[];for(var k in trees)if(k!==mv.id)trees[k].g.children.forEach(function(c){if(c.userData&&c.userData.tree)cs.push(c);});
      var h=ray.intersectObjects(cs,false)[0],sw=h?h.object.userData.tree:null;
      if(!sw&&gnd){var bd=.7;for(var k2 in trees){if(k2===mv.id)continue;var d=Math.hypot(trees[k2].x-pt.x,trees[k2].z-pt.z);if(d<bd){bd=d;sw=k2;}}}
      if(sw){selectSwap(sw);return;}
      swapGhost(null);
    }
    if(!gnd)return;
    selectMoveSpot(Math.round(pt.x*2)/2,Math.round(pt.z*2)/2);
  }
  // 交換：要搬的那棵（半透明）放到點的那棵的位置，點的那棵（半透明）放到原來的位置
  function selectSwap(sw){var T0=trees[sw],src=mv.src;mv.sel={x:T0.x,z:T0.z,ok:true,swap:sw};
    mv.ghost.visible=true;mv.ghost.position.set(T0.x,0,T0.z);mv.ok.visible=true;mv.bad.visible=false;mv.ok.position.set(T0.x,.04,T0.z);
    swapGhost(sw);if(mv.ghost2){mv.ghost2.position.set(src.x,0,src.z);}hooks.moveSel(mv.sel);}
  function swapGhost(sw){
    if(mv.ghost2&&mv.ghost2.userData.id===sw)return;
    if(mv.ghost2){scene.remove(mv.ghost2);(mv.mats2||[]).forEach(function(m){m.dispose();});mv.ghost2=null;mv.mats2=[];}
    if(!sw||!trees[sw])return;var fw=window.SP[trees[sw].sp].kind==='flower',g=plant(trees[sw].sp,4,!fw);g.scale.setScalar(forestSize(trees[sw].sp,sw));mv.mats2=[];
    g.traverse(function(o){if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.5;o.material.depthWrite=false;o.castShadow=false;mv.mats2.push(o.material);}});
    g.userData.id=sw;scene.add(g);mv.ghost2=g;
  }
  // 翻土可以翻在哪：開放的草地上、離別塊土、樹、裝飾、溪水、樹屋、遊樂區、車道都要有距離
  function soilWhy(x,z){var why=canPlace(x,z,null,.8);if(why)return why;
    var ok=Math.hypot(x,z)<ISL-.95;LAND_IDS.forEach(function(id){var L=LAND_GEO[id];if(L.open&&Math.hypot(x-L.c.x,z-L.c.z)<L.R-.95)ok=true;});if(!ok)return '太靠近花園邊邊了';
    for(var i=0;i<plots.length;i++){var q=plots[i];if((q.on||q.res)&&Math.hypot(q.x-x,q.z-z)<1.7)return '太靠近別塊土了';}
    for(var j=0;j<flow.length-1;j++)if(segDist(x,z,flow[j],flow[j+1])<.95)return '太靠近小溪了';
    return '';}
  function moveWhy(x,z){if(mv.kind==='soil')return soilWhy(x,z);var why=canPlace(x,z,mv.id,mv.r);if(!why&&SEAT[mv.k]&&Math.hypot(x,z)>ISL-1.1)why=(mv.k==='picnic'?'野餐墊':mv.k==='bench'?'長椅':'吊床')+'要放在中間的花園裡';return why;}
  function selectMoveSpot(x,z){var why=moveWhy(x,z);mv.sel={x:x,z:z,ok:!why,why:why,rot:mv.rot||0,customRot:!!mv.customRot};if(mv.kind==='tree')swapGhost(null);
    mv.ghost.visible=!why;mv.ghost.position.set(x,0,z);
    if(mv.k){
      if(mv.customRot)mv.ghost.rotation.y=(mv.rot||0)*ROT;
      else{var a0=Math.atan2(-x,-z);mv.ghost.rotation.y=a0;mv.rot=((Math.round(a0/ROT)%8)+8)%8;mv.sel.rot=mv.rot;}
    }else if(mv.kind==='tree'){mv.ghost.rotation.y=(mv.rot||0)*ROT;}
    mv.ok.visible=!why;mv.bad.visible=!!why;(why?mv.bad:mv.ok).position.set(x,.04,z);hooks.moveSel(mv.sel);
  }
  function moveTurn(dir){
    if(!mv||!mv.ghost)return null;
    mv.rot=((mv.rot||0)+dir+8)%8;mv.customRot=true;
    spinTo(mv.ghost,mv.rot*ROT);
    if(mv.sel){mv.sel.rot=mv.rot;mv.sel.customRot=true;}
    idleAt=Date.now();return mv.rot;
  }
  // 先顯示可調整的建議位置，再放大鏡頭；只有按下「放在這裡」才會寫入資料。
  function previewDecor(){if(!mv||(mv.kind!=='decor'&&mv.kind!=='decorNew'))return false;
    var cx=Math.round((mv.src?mv.src.x:tgt.x)*2)/2,cz=Math.round((mv.src?mv.src.z:tgt.z)*2)/2,spot=null;
    for(var r=0;r<=24&&!spot;r++){for(var dx=-r;dx<=r&&!spot;dx++){for(var dz=-r;dz<=r;dz++){if(r&&Math.abs(dx)!==r&&Math.abs(dz)!==r)continue;var x=cx+dx*.5,z=cz+dz*.5,nearPlot=plots.some(function(p){return p.on&&Math.hypot(p.x-x,p.z-z)<1.3+mv.r;});if(!nearPlot&&!moveWhy(x,z)){spot={x:x,z:z};break;}}}}
    if(!spot)return false;selectMoveSpot(spot.x,spot.z);tgt.set(spot.x,.7,spot.z);tgoal.copy(tgt);rad=10;rgoal=0;el=1.08;egoal=null;agoal=null;idleAt=Date.now();place();return true;
  }
  // 鏡頭飛到某塊土地（或回花園中間）
  // 跟著看：鏡頭一直對著某個人或寵物（拖曳繞著他轉、兩指拉近拉遠）
  var follow=null,followTree=null,drawerMode=false,drawerOff=0,drawerOffT=0;
  function applyDrawerOffset(){
    if(!cam||!box)return;
    var w=box.clientWidth||300,h=box.clientHeight||300;
    if(drawerOff<.002){cam.clearViewOffset();return;}
    var land=w/h>=1.15&&h<=520;
    if(land)cam.setViewOffset(w,h,Math.round(w*.21*drawerOff),0,w,h);
    else cam.setViewOffset(w,h,0,Math.round(h*.21*drawerOff),w,h);
  }
  function setDrawer(on,k){
    drawerMode=!!on;drawerOffT=drawerMode?1:0;
    if(drawerMode){
      var who=k||follow||'syue';
      if(setFollow(who)){
        var p=byK(who),isPet=pets.some(function(o){return o.k===who;});
        rgoal=who==='dg'?4.2:isPet?3.55:5.35;
        egoal=isPet?.24:.26;
        if(p&&!isPet){agoal=p.g.rotation.y;p.stay=Math.max(p.stay||0,4);if(p.state==='walk')p.state='idle';}
        else if(p&&isPet){agoal=p.face;p.wait=Math.max(p.wait||0,4);}
      }
      idleAt=Date.now()+1e9;
    }else{
      idleAt=Date.now();
    }
    return drawerMode;
  }
  // 入座時才取景，避開擋在兩人前方的花圃和鄰樹。之後可自由拖曳和縮放。
  function frameTree(gp,target){
    rgoal=2.82/Math.tan(cam.fov*Math.PI/360);
    egoal=.16;
    var best=Infinity;
    [0,.22,-.22,.43,-.43,.64,-.64].forEach(function(offset){
      var a=gp.face+offset,sn=Math.sin(a),cs=Math.cos(a),cost=Math.abs(offset);
      function check(o,top,width){
        var x=o.x-target.x,z=o.z-target.z,d=x*sn+z*cs;
        if(d<=0||d>=rgoal||top<.75+d*.29)return;
        var gap=Math.abs(x*cs-z*sn);
        cost+=Math.max(0,width+.85*(1-d/rgoal)-gap)*5;
      }
      plots.forEach(function(o){if(o.id)check(o,o.top,.48);});
      for(var id in trees)if(id!==gp.tid)check(trees[id],5,.6);
      if(cost<best){best=cost;agoal=a;}
    });
  }
  function followTarget(){
    var p=byK(follow),gp=p&&p.state==='pic'&&p.goPic;
    if(gp&&gp.k==='tree'&&trees[gp.tid]){
      var t=trees[gp.tid],target=new T.Vector3(t.x+.48*Math.sin(gp.face),1.88,t.z+.48*Math.cos(gp.face));
      if(followTree!==gp.tid){frameTree(gp,target);followTree=gp.tid;}
      return target;
    }
    if(followTree){followTree=null;rgoal=8.2;egoal=.4;agoal=null;}
    return followPos(p);
  }
  function clearFollowUI(){if(follow){followTree=null;follow=null;rgoal=0;idleAt=Date.now();if(hooks.focusWho)hooks.focusWho(null);}}
  function followPos(p){
    if(!p)return null;
    if(p.g&&people.indexOf(p)!==-1)return p.g.position.clone().setY(p.g.position.y+1.25);
    return p.spr.position.clone().setY(p.spr.position.y+(p.k==='dg' ? .78 : .6));
  }
  function setFollow(k){if(followTree)agoal=egoal=null;followTree=null;follow=k||null;if(follow){if(!byK(follow)){follow=null;return false;}var isPet=pets.some(function(o){return o.k===follow;});rgoal=follow==='dg'?5.6:isPet?4.8:8.2;egoal=isPet?.34:.4;agoal=null;idleAt=Date.now()+1e9;}else{rgoal=0;idleAt=Date.now();}return true;}
  // 轉方向的時候：鏡頭對準那一個、圈圈一直亮著，點別的東西不會打開卡片
  var rotK=null;
  function focusObj(kind,id){var x,z,t=null;
    if(kind==='decor'&&decors[id]){x=decors[id].x;z=decors[id].z;t={kind:'decor',id:id};}
    else if(kind==='tree'&&trees[id]){x=trees[id].x;z=trees[id].z;t={kind:'tree',id:id};}
    else{var p=plots.filter(function(q){return q.on&&q.id===id;})[0];if(p){x=p.x;z=p.z;t={kind:'plot',p:p};}}
    if(!t)return false;clearFollowUI();rotK=t;setHL(t,true);hl.hold=1e9;focus(x,z,11,null,.5);idleAt=Date.now()+1e9;return true;}
  function focusPlant(id){
    var p=plots.filter(function(q){return q.on&&q.id===id;})[0];if(!p)return false;
    clearFollowUI();rotK=null;setHL({kind:'plot',p:p},true);hl.hold=2.6;focus(p.x,p.z,11.5,null,.54);idleAt=Date.now();return true;
  }
  function unfocus(){rotK=null;hl.hold=null;setHL(null);idleAt=Date.now();}
  function focus(x,z,r,a,e){tgoal.set(x,.7,z);rgoal=r||0;agoal=a==null?null:a;egoal=e==null?null:e;}
  // 看某塊新土地：鏡頭站在花園這邊往外看，後面是草原和遠山
  function focusLand(id){var L=LAND_GEO[id];if(!L||!L.open){focus(0,0,fitR,.45,.62);return;}var f=L.a+Math.PI+(L.vo||0);focus(L.c.x,L.c.z,id===PG_LAND?13.8:16,Math.atan2(Math.cos(f),Math.sin(f)),id===PG_LAND?.66:.78);}
  // 景點快切視角：主花園、遊樂區、樹屋機車、富士山夕陽長椅、鴨鴨湖、或各旅行場景景點
  function focusSpot(id){
    clearFollowUI();
    var w0=curW();
    if(w0){
      var v=w0.spotView(id);
      focus(v.x,v.z,v.r,v.a,v.e);idleAt=Date.now();return true;
    }
    if(!id||id==='center'){focus(0,0,fitR,.45,.62);idleAt=Date.now();return true;}
    if(id==='bikes'&&bikes.length){var bx=0,bz=0;bikes.forEach(function(b){bx+=b.g.position.x;bz+=b.g.position.z;});bx/=bikes.length;bz/=bikes.length;focus(bx,bz,8.6,TH_ROT+.38,.36);idleAt=Date.now();return true;}
    if(id==='treehouse'&&treeHome){var tc=treeHome.c;focus(tc.x,tc.z,10.8,TH_ROT+.48,.44);idleAt=Date.now();return true;}
    if(id==='fuji'){var bp=AWp(0,.15),bAz=Math.atan2(-Math.cos(AREA_A),-Math.sin(AREA_A))-.04;focus(bp.x,bp.z,4.2,bAz,.11);idleAt=Date.now();return true;}
    if(id==='ducklake'&&lake){var la=Math.atan2(-lake.x,-lake.z);focus(lake.x,lake.z,11.5,la+.35,.46);idleAt=Date.now();return true;}
    if(LAND_GEO[id]){focusLand(id);idleAt=Date.now();return true;}
    return false;
  }
  var lastIslState=null;
  function setIslandState(s){
    lastIslState=s;
    Object.keys(worldMods).forEach(function(k){if(worldMods[k]&&worldMods[k].setActivityState)worldMods[k].setActivityState(s);});
  }
  function goWorld(dest){
    dest=dest||'home';
    if(dest===activeWorld)return Promise.resolve(dest);
    clearFollowUI();setHL(null);hl.hold=null;vaz=vel=0;
    var prevW=curW();
    if(dest==='home'){
      if(prevW)prevW.leave(scene,people,pets);
      activeWorld='home';curScene=scene;
      if(hl.ring)curScene.add(hl.ring);
      tgt.set(0,.7,0);tgoal.copy(tgt);rad=fitR;rgoal=0;az=.45;el=.62;agoal=egoal=null;
      idleAt=Date.now();place();
      return Promise.resolve('home');
    }
    var def=WORLD_DEF[dest];
    if(def){
      if(activeWorld==='home'){
        resetRides();
        homeCam={x:tgt.x,y:tgt.y,z:tgt.z,rad:rad,az:az,el:el};
      }
      var p0=worldMods[dest]?Promise.resolve(worldMods[dest]):(worldLoads[dest]||(worldLoads[dest]=import(def.url).then(function(m){
        worldMods[dest]=m[def.fn](T,{GM:GM,M:M,burst:burst,hearts:hearts,tickPetWear:tickPetWear,makeBikes:function(){return {syue:bikeCB(),ling:bikeEZ()};},onIslandPick:function(idx,isNight){if(hooks.islandAct)hooks.islandAct('find:'+idx,{act:'find',idx:idx,night:!!isNight,sfx:'chime'});}});
        return worldMods[dest];
      })));
      return p0.then(function(mod){
        var leaving=curW();
        if(leaving&&leaving!==mod)leaving.leave(scene,people,pets);
        activeWorld=dest;curScene=mod.scene;
        if(hl.ring)curScene.add(hl.ring);
        mod.enter(people,pets,phase,wx);
        if(lastIslState&&mod.setActivityState)mod.setActivityState(lastIslState);
        var dv=mod.defaultView();
        tgt.set(dv.x,.7,dv.z);tgoal.copy(tgt);rad=dv.r;rgoal=0;az=dv.a;el=dv.e;agoal=egoal=null;
        idleAt=Date.now();place();
        return dest;
      });
    }
    return Promise.resolve(activeWorld);
  }

  /* ── 特效：澆水的小雨雲、水滴、漣漪；長大彈一下＋星星 ── */
  function addFx(o){o.t=0;fx.push(o);}
  function rain(p){
    var g=new T.Group();[[0,0,0,.32],[.32,-.05,.05,.24],[-.32,-.04,0,.26],[.1,.12,-.12,.22]].forEach(function(c){var m=new T.Mesh(ball(c[3],1),cloudMat);m.position.set(c[0],c[1],c[2]);g.add(m);});
    var y=p.top+1.1;g.position.set(p.x,y,p.z);g.scale.setScalar(.01);scene.add(g);
    addFx({dur:1.5,up:function(f){var k=f.t/f.dur;g.scale.setScalar(k<.15?k/.15:k>.85?(1-k)/.15:1);if(k>.1&&k<.75&&Math.random()<.55)drop(p.x+(Math.random()-.5)*.6,y-.18,p.z+(Math.random()-.5)*.4);},end:function(){scene.remove(g);}});
  }
  function drop(x,y,z){
    var m=new T.Mesh(ball(.045,0),dropMat);m.scale.set(1,1.7,1);m.position.set(x,y,z);scene.add(m);var v=0;
    addFx({dur:2,up:function(f,dt){v+=10*dt;m.position.y-=v*dt;if(m.position.y<.22){f.t=f.dur;if(Math.random()<.45)ripple(x,z);}},end:function(){scene.remove(m);}});
  }
  function ripple(x,z){
    var m=new T.Mesh(new T.RingGeometry(.06,.1,18),new T.MeshBasicMaterial({color:'#A8D3E6',transparent:true,opacity:.9,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.2,z);scene.add(m);
    addFx({dur:.55,up:function(f){var k=f.t/f.dur;m.scale.setScalar(1+k*4);m.material.opacity=.9*(1-k);},end:function(){scene.remove(m);m.geometry.dispose();m.material.dispose();}});
  }
  function burst(x,y,z,n,col){
    var sc0=curScene||scene;
    for(var i=0;i<n;i++)(function(i){var m=new T.Mesh(new T.OctahedronGeometry(.07),new T.MeshBasicMaterial({color:col||'#F6D27A',transparent:true}));m.position.set(x,y,z);sc0.add(m);var a=i/n*Math.PI*2,vx=Math.cos(a)*1.4,vz=Math.sin(a)*1.4,vy=1.6+Math.random();
      addFx({dur:.8,up:function(f,dt){vy-=4*dt;m.position.x+=vx*dt;m.position.z+=vz*dt;m.position.y+=vy*dt;m.rotation.y+=dt*6;m.material.opacity=1-f.t/f.dur;},end:function(){sc0.remove(m);m.geometry.dispose();m.material.dispose();}});})(i);
  }
  function pop(p){p.pop=0;burst(p.x,p.top*.8+.2,p.z,8);}

  /* ── 鏡頭：單指旋轉（帶柔順慣性）、雙指縮放＋平移（電腦右鍵/Shift 可平移）、雙擊草地回全景 ── */
  var vaz=0,vel=0,panMid=null,panMoved=0,lastEmptyTap={t:0,x:0,y:0};
  function minRad(){return drawerMode?2.1:follow?2.0:4.5;}
  function panBy(dx,dy){
    if(drawerMode)return;
    var sc=rad*.00145,ca=Math.cos(az),sa=Math.sin(az);
    var rx=ca,rz=-sa,fx=-sa,fz=-ca;
    tgoal.x+=(-dx*rx+dy*fx)*sc;
    tgoal.z+=(-dx*rz+dy*fz)*sc;
    var d=Math.hypot(tgoal.x,tgoal.z);
    if(d>28){tgoal.x*=28/d;tgoal.z*=28/d;}
    tgt.x=tgoal.x;tgt.z=tgoal.z;
    if(follow&&panMoved>18)clearFollowUI();
  }
  function midpoint(){var p=Object.keys(ptrs).map(function(k){return ptrs[k];});return p.length<2?null:{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};}
  function notifyHold(on,x,y,ms){if(hooks.holdState)hooks.holdState({on:!!on,x:x||0,y:y||0,ms:ms||420});}
  function place(){var x=Math.cos(el)*Math.sin(az),y=Math.sin(el),z=Math.cos(el)*Math.cos(az);cam.position.set(tgt.x+x*rad,tgt.y+y*rad,tgt.z+z*rad);cam.lookAt(tgt);}
  function bind(cv){
    cv.addEventListener('contextmenu',function(e){e.preventDefault();});
    cv.addEventListener('pointerdown',function(e){
      ptrs[e.pointerId]={x:e.clientX,y:e.clientY};try{cv.setPointerCapture(e.pointerId);}catch(_){}
      idleAt=Date.now();vaz=0;vel=0;
      var ids=Object.keys(ptrs);
      if(ids.length===1){
        var isPan=e.button===2||(e.pointerType==='mouse'&&e.shiftKey);
        down={x:e.clientX,y:e.clientY,t:Date.now(),moved:0,pan:isPan,lastT:performance.now()};
        panMoved=0;
        if(!mv&&!rotK&&!isPan&&!drawerMode){down.tg=targetAt(e.clientX,e.clientY);hl.hold=null;setHL(down.tg,true);armHold(down);}
      }else{
        if(down&&down.ht)clearTimeout(down.ht);
        notifyHold(false);down=null;pinch0=dist();rad0=rad;panMid=midpoint();panMoved=0;setHL(null);
      }
    });
    var hoverT=0;
    cv.addEventListener('pointermove',function(e){var p=ptrs[e.pointerId];
      if(!p){if(e.pointerType==='mouse'&&!mv&&!rotK&&!drawerMode&&Date.now()-hoverT>60){hoverT=Date.now();var ht=targetAt(e.clientX,e.clientY);if(hl.hold==null)setHL(ht,false);}return;}
      var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;idleAt=Date.now();
      var ids=Object.keys(ptrs);
      if(ids.length>=2){
        var d=dist(),m=midpoint();
        if(pinch0){var mxR=(WORLD_DEF[activeWorld]&&WORLD_DEF[activeWorld].maxR)||40;rad=Math.max(minRad(),Math.min(mxR,rad0*pinch0/d));rgoal=0;}
        if(m&&panMid){var mdx=m.x-panMid.x,mdy=m.y-panMid.y;panMoved+=Math.abs(mdx)+Math.abs(mdy);panBy(mdx,mdy);}
        panMid=m;return;
      }
      if(down&&down.pan){panMoved+=Math.abs(dx)+Math.abs(dy);down.moved+=Math.abs(dx)+Math.abs(dy);panBy(dx,dy);return;}
      agoal=egoal=null;
      var daz=-dx*.0062,del=dy*.0036;
      az+=daz;el=Math.max(.08,Math.min(1.16,el+del));
      if(down){
        var nowMs=performance.now(),dtM=Math.max(.008,(nowMs-(down.lastT||nowMs))/1000);down.lastT=nowMs;
        vaz=vaz*.45+(daz/dtM)*.55;vel=vel*.45+(del/dtM)*.55;
        down.moved+=Math.abs(dx)+Math.abs(dy);
        if(down.moved>=10){if(down.ht){clearTimeout(down.ht);down.ht=null;notifyHold(false);}if(down.tg){down.tg=null;setHL(null);}}
      }
    });
    cv.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&hl.hold==null)setHL(null);});
    function up(e){
      var d=down;delete ptrs[e.pointerId];
      if(d&&d.ht)clearTimeout(d.ht);
      notifyHold(false);
      if(Object.keys(ptrs).length<2){pinch0=0;panMid=null;}
      if(d&&d.long){down=null;vaz=vel=0;return;}
      if(d&&!d.pan&&d.moved<10&&Date.now()-d.t<1500){vaz=vel=0;if(!drawerMode)pick(e,d.tg);}
      else{
        if(d&&(performance.now()-(d.lastT||0))>80){vaz=vel=0;}
        else{vaz=Math.max(-4.5,Math.min(4.5,vaz));vel=Math.max(-2.2,Math.min(2.2,vel));}
        if(d&&e.pointerType!=='mouse')setHL(null);
      }
      down=null;
    }
    cv.addEventListener('pointerup',up);
    cv.addEventListener('pointercancel',function(e){delete ptrs[e.pointerId];if(down&&down.ht)clearTimeout(down.ht);notifyHold(false);down=null;pinch0=0;panMid=null;vaz=vel=0;setHL(null);});
    cv.addEventListener('wheel',function(e){e.preventDefault();var mxR=(WORLD_DEF[activeWorld]&&WORLD_DEF[activeWorld].maxR)||40;rad=Math.max(minRad(),Math.min(mxR,rad*(1+e.deltaY*.001)));rgoal=0;idleAt=Date.now();},{passive:false});
  }
  // 長按（0.42 秒不動）：附柔光充能環回饋；人 → 360° 換裝／狀態、寵物 → 360° 寵物衣櫃、植物 → 快捷選單
  function holdInfo(t){if(!t)return null;if(t.kind==='person')return {kind:'person',k:t.p.k};if(t.kind==='pet')return {kind:'pet',k:t.p.k};if(t.kind==='plot'&&t.p.id)return {kind:'plant',id:t.p.id};if(t.kind==='tree')return {kind:'tree',id:t.id};return null;}
  function armHold(d){var h=holdInfo(d.tg);if(!h||!hooks.hold)return;notifyHold(true,d.x,d.y,420);d.ht=setTimeout(function(){if(down!==d||d.moved>=10)return;d.long=true;notifyHold(false);try{if(navigator.vibrate)navigator.vibrate(18);}catch(_){}hl.hold=.9;if((h.kind==='person'||h.kind==='pet')&&setFollow(h.k)&&hooks.focusWho)hooks.focusWho(h.k);hooks.hold(h,{x:d.x,y:d.y});},420);}
  function dist(){var p=Object.keys(ptrs).map(function(k){return ptrs[k];});return p.length<2?1:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}
  // 點到什麼：小鳥 → 送水、蝴蝶蜜蜂 → 飛走、害蟲 → 抓走、寵物 → 跳一下、人 → 揮手、土 → 種、植物 → 澆水卡片、森林的樹 → 回憶
  /* ── 點到什麼：先找出手指（滑鼠）下面是哪一個東西，再決定要做什麼 ──
     植物和森林的樹最容易點錯：先看名字標籤（畫在最上面，點名字最準）→ 再看植物本身的形狀 → 點到地上就找最近的那塊土或樹幹 */
  function rayAt(cx,cy){var r=R.domElement.getBoundingClientRect(),v=new T.Vector2((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1),ray=new T.Raycaster();ray.setFromCamera(v,cam);return ray;}
  var _p1=null,_p2=null;
  function toScreen(v,r){var q=v.clone().project(cam);return {x:r.left+(q.x+1)/2*r.width,y:r.top+(1-q.y)/2*r.height,z:q.z};}
  // 名字標籤（含下面的進度條）：用螢幕上的位置比，手指離哪個標籤中間最近就是哪個
  function labelAt(cx,cy){
    var r=R.domElement.getBoundingClientRect(),best=null,bd=1e9,right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
    plots.forEach(function(p){
      if(!p.on||!p.lab.visible)return;
      var sx=p.lab.scale.x,sy=p.lab.scale.y,c=p.lab.position.clone().addScaledVector(up,sy*.6),c0=toScreen(c,r);if(c0.z>1)return;
      var ex=toScreen(c.clone().addScaledVector(right,sx*(p.id?.24:.12)),r),ey=toScreen(c.clone().addScaledVector(up,sy*.36),r),hw=Math.abs(ex.x-c0.x),hh=Math.abs(ey.y-c0.y),dx=Math.abs(cx-c0.x)/hw,dy=Math.abs(cy-c0.y)/hh;
      if(dx<=1&&dy<=1){var d=dx*dx+dy*dy+c0.z*.01;if(d<bd){bd=d;best=p;}}
    });
    return best;
  }
  // 植物、森林的樹：射線打到真的形狀；沒打到就看地上最近的土（.9 以內）或樹幹（.7 以內）
  function plantAt(ray){
    var hits=[],hp=null,ht=null,dp=1e9,dt=1e9;
    plots.forEach(function(p){if(p.on&&p.id){var h=ray.intersectObject(p.holder,true)[0];if(h&&h.distance<dp){dp=h.distance;hp=p;}}});
    Object.keys(trees).forEach(function(id){var h=ray.intersectObject(trees[id].g.children[0],true)[0];if(h&&h.distance<dt){dt=h.distance;ht=id;}});
    if(hp||ht)return dp<=dt?{kind:'plot',p:hp}:{kind:'tree',id:ht};
    var pt=new T.Vector3();if(!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),pt))return null;
    var bp=null,bd=.9;plots.forEach(function(p){var d=Math.hypot(p.x-pt.x,p.z-pt.z);if(p.on&&d<bd){bd=d;bp=p;}});if(bp)return {kind:'plot',p:bp};
    var bt=null,bt2=.7;Object.keys(trees).forEach(function(id){var d=Math.hypot(trees[id].x-pt.x,trees[id].z-pt.z);if(d<bt2){bt2=d;bt=id;}});if(bt)return {kind:'tree',id:bt};
    return null;
  }
  function targetAt(cx,cy){
    var ray=rayAt(cx,cy),w0=curW();
    if(w0)return w0.targetAt(ray,people,pets);
    // 信箱上飄的信封最優先（有人、寵物走到前面也點得到）
    if(envS&&envS.visible&&ray.intersectObject(envS)[0])return {kind:'decor',id:envS.userData.id};
    if(travelHit&&ray.intersectObject(travelHit)[0])return {kind:'travel',to:travelHit.userData.travel};
    var lh=ray.intersectObjects(LAND_IDS.map(function(id){return LAND_GEO[id].sign.hb;}).concat(centerSign?[centerSign.hb]:[]))[0];if(lh)return {kind:'sign',id:lh.object.userData.land};
    var vh=ray.intersectObjects(visitors.map(function(q){return q.hb;}))[0];if(vh)return {kind:'visitor',v:vh.object.userData.v};
    // 小鳥、蝴蝶與小害蟲手機螢幕容錯點擊（34px 內自動吸附）
    var rect=R.domElement.getBoundingClientRect();
    for(var vi=0;vi<visitors.length;vi++){var vs=toScreen(visitors[vi].g.position,rect);if(vs.z<=1&&Math.hypot(cx-vs.x,cy-vs.y)<=34)return {kind:'visitor',v:visitors[vi]};}
    var lb=labelAt(cx,cy);if(lb)return {kind:'plot',p:lb};
    var pt=ray.intersectObjects(plots.filter(function(p){return p.pest;}).map(function(p){return p.pest.hb;}))[0];if(pt)return {kind:'pest',id:pt.object.userData.pest};
    for(var pi=0;pi<plots.length;pi++){var qp=plots[pi];if(qp.on&&qp.pest){var ps=toScreen(qp.pest.g.position.clone().setY(qp.pest.y0+.12),rect);if(ps.z<=1&&Math.hypot(cx-ps.x,cy-ps.y)<=32)return {kind:'pest',id:qp.id};}}
    var ph=ray.intersectObjects(pets.map(function(p){return p.hb||p.spr;}))[0];if(ph){var pp=pets.filter(function(p){return (p.hb||p.spr)===ph.object;})[0];if(pp)return {kind:'pet',p:pp};}
    var hu=ray.intersectObjects(people.map(function(p){return p.g.children[3];}))[0];if(hu){var who=people.filter(function(p){return p.k===hu.object.userData.person;})[0];if(who)return {kind:'person',p:who};}
    if(hol&&hol.hits.length&&ray.intersectObjects(hol.hits)[0])return {kind:'xtree'};
    var bh=bikes.length?ray.intersectObjects(bikes.map(function(b){return b.o.hit;}))[0]:null;if(bh)return {kind:'bike',k:bh.object.userData.bike};
    var ah=ray.intersectObjects((ACTS.hits[phase]||[]).concat(ACTS.hits.all||[]).filter(isVis))[0];if(ah)return {kind:'act',k:ah.object.userData.act,o:ah.object};
    var dh=ray.intersectObjects(Object.keys(decors).map(function(id){return decors[id].g.children[decors[id].g.children.length-1];}))[0];if(dh)return {kind:'decor',id:dh.object.userData.decor};
    return plantAt(ray);
  }
  // 亮起來的地方：地上一個圈（滑鼠移過去、手指按下去就亮），植物的名字標籤也放大一點
  var hl={ring:null,lab:null,key:'',t:0,strong:false},flashes=[];
  function hlSpot(t){
    if(!t)return null;
    if(t.kind==='plot')return {x:t.p.x,z:t.p.z,r:.95,lab:t.p.lab};
    if(t.kind==='tree'&&trees[t.id])return {x:trees[t.id].x,z:trees[t.id].z,r:.8};
    if(t.kind==='decor'&&decors[t.id])return {x:decors[t.id].x,z:decors[t.id].z,r:(DECOR_R[decors[t.id].k]||.5)+.25};
    if(t.kind==='pet')return {x:t.p.x,z:t.p.z,r:.5};
    if(t.kind==='person'){var g=t.p.g.position;return {x:g.x,z:g.z,r:.5};}
    if(t.kind==='act'){var w=new T.Vector3();t.o.getWorldPosition(w);return {x:w.x,z:w.z,r:t.o.userData.hr||1.3};}
    if(t.kind==='xtree'&&hol&&hol.tree)return {x:hol.tree.x,z:hol.tree.z,r:1.3};
    if(t.kind==='bike'){var bb=bikeOf(t.k);if(bb)return {x:bb.g.position.x,z:bb.g.position.z,r:.9};}
    if(t.kind==='travel'&&travelBoat)return {x:travelBoat.position.x,z:travelBoat.position.z,r:.95};
    if(t.kind==='isl_act'&&t.x!=null)return {x:t.x,z:t.z,r:1.25};
    return null;
  }
  function setHL(t,strong){
    var sp=hlSpot(t),key=sp?t.kind+':'+(t.id||(t.p&&(t.p.k||t.p.i))||t.k):'';
    if(hl.lab&&hl.lab!==(sp&&sp.lab)){hl.lab.scale.set(hl.lab.userData.sx,hl.lab.userData.sy,1);hl.lab=null;}
    if(!sp){if(hl.ring)hl.ring.visible=false;hl.key='';R.domElement.style.cursor=t?'pointer':'';return;}
    if(!hl.ring){hl.ring=new T.Mesh(new T.RingGeometry(.8,1,40),new T.MeshBasicMaterial({color:'#FFE27A',transparent:true,opacity:.95,depthWrite:false}));hl.ring.rotation.x=-Math.PI/2;hl.ring.renderOrder=6;(curScene||scene).add(hl.ring);}
    else if(hl.ring.parent!==(curScene||scene))(curScene||scene).add(hl.ring);
    hl.ring.visible=true;hl.ring.position.set(sp.x,.045,sp.z);hl.r=sp.r;hl.strong=!!strong;hl.key=key;hl.t=0;hl.ring.material.color.set(strong?'#FFC93C':'#FFE68A');
    if(sp.lab&&hl.lab!==sp.lab){hl.lab=sp.lab;if(!sp.lab.userData.sx){sp.lab.userData.sx=sp.lab.scale.x;sp.lab.userData.sy=sp.lab.scale.y;}sp.lab.scale.set(sp.lab.userData.sx*1.14,sp.lab.userData.sy*1.14,1);}
    R.domElement.style.cursor='pointer';
  }
  // 點到誰／什麼就把視角平順移過去：人物與寵物持續跟著看，花草樹與設施滑過去對準
  function focusTap(t){
    if(!t)return;
    if(t.kind==='person'||t.kind==='pet'){
      var k=t.p&&t.p.k;
      if(k&&setFollow(k)&&hooks.focusWho)hooks.focusWho(k);
      return;
    }
    clearFollowUI();
    if(t.kind==='sign')return;
    var sp=null,dist=11.5,pitch=.52;
    if(t.kind==='plot'&&t.p){sp={x:t.p.x,z:t.p.z};dist=11;pitch=.54;}
    else if(t.kind==='tree'&&trees[t.id]){sp={x:trees[t.id].x,z:trees[t.id].z};dist=12.5;pitch=.52;}
    else if(t.kind==='decor'&&decors[t.id]){sp={x:decors[t.id].x,z:decors[t.id].z};dist=10.5;pitch=.5;}
    else if(t.kind==='pest'){var qp=plots.filter(function(q){return q.id===t.id;})[0];if(qp){sp={x:qp.x,z:qp.z};dist=10.5;pitch=.5;}}
    else if(t.kind==='visitor'&&t.v){var vg=t.v.g.position;sp={x:vg.x,z:vg.z};dist=10.5;pitch=.46;}
    else if(t.kind==='act'&&t.k==='bench'){sp=hlSpot(t);if(sp){var bAz=Math.atan2(-Math.cos(AREA_A),-Math.sin(AREA_A))-.04;focus(sp.x,sp.z,3.9,bAz,.10);idleAt=Date.now();}return;}
    else if(t.kind==='act'&&t.k==='pet_switch'){focusLand(PG_LAND);idleAt=Date.now();return;}
    else if(t.kind==='act'&&t.k&&t.k.indexOf('pet_')===0){sp=hlSpot(t);dist=9.2;pitch=.48;}
    else{sp=hlSpot(t);dist=t.kind==='bike'?10.5:12;pitch=.5;}
    if(sp){var tr=Math.max(dist-1.5,Math.min(rad,dist));focus(sp.x,sp.z,tr,null,pitch);idleAt=Date.now();}
  }
  function act(t){
    if(!t)return;
    focusTap(t);
    if(t.kind==='travel'){if(hooks.travel)hooks.travel(t.to);return;}
    if(t.kind==='isl_act'){
      if(t.k==='home'){if(hooks.travel)hooks.travel('home');return;}
      var w0=curW();
      if(w0){
        var res=w0.triggerAct(t.k,people,pets);
        if(res&&res.act==='pick_walk')focusSpot('find'+res.idx);
        else if(['lounger','fish','sparkler','bikes','kiosk','blanket','bench','engawa','bunny','booth','fireplace','vinyl','cake'].indexOf(t.k)>=0)focusSpot(t.k);
        else if(t.k==='soak')focusSpot('fuji');
        if(res&&hooks.islandAct)hooks.islandAct(t.k,res);
      }
      return;
    }
    if(t.kind==='sign'){if(t.id==='center'){focusLand('');if(hooks.land)hooks.land('center',true);return;}var L=LAND_GEO[t.id];if(L.open)focusLand(t.id);if(hooks.land)hooks.land(t.id,L.open);return;}
    if(t.kind==='visitor'){var vv=t.v;hearts(vv.g.position.x,vv.g.position.y+.2,vv.g.position.z,vv.kind==='bird'?3:1);if(vv.kind==='bird'){if(vv.state!=='out')hooks.bird();}else SND.sfx('pop');leave(vv);return;}
    if(t.kind==='pest'){hooks.pest(t.id);return;}
    if(t.kind==='pet'){var pp=t.p,pln=petLine(pp);tapPet(pp,pln);SND.sfx('pop');if(activeWorld==='home')liveCmd({c:'pet',k:pp.k,t:pln});return;}
    if(t.kind==='person'){
      var wLines={
        island:{syue:'玻璃海好透亮喔！🌊',ling:'海風吹起來好舒服 🏝️'},
        beach:{syue:'這片落日海景好浪漫！🌅',ling:'一起點仙女棒看夕陽吧 ✨'},
        onsen:{syue:'邊泡溫泉邊看富士山太幸福了 ♨️',ling:'毛孩頭頂小毛巾超可愛 ❄️'},
        cafe:{syue:'聽著雨聲喝熱拿鐵好療癒 ☕',ling:'毛孩在壁爐邊睡得好香 🔥'}
      }[activeWorld];
      var ln=wLines?(wLines[t.p.k]||wLines.syue):sayLine(t.p),bid=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      var wp=curW();
      if(wp){bubble(t.p,ln,bid);hearts(t.p.g.position.x,t.p.g.position.y+1.9,t.p.g.position.z,2);if(wp.wavePerson)wp.wavePerson(t.p.k);SND.sfx('tap');return;}
      tapPerson(t.p,ln,bid);t.p.face=az;SND.sfx('tap');liveCmd({c:'tap',k:t.p.k,t:ln,id:bid});return;
    }
    if(t.kind==='act'){if(follow3){SND.sfx('tap');liveCmd({c:'act',k:t.k});}else callAct(t.k);return;}
    if(t.kind==='xtree'){giftPop();return;}
    if(t.kind==='bike'){SND.sfx('tap');if(hooks.bike)hooks.bike(t.k);else startRide(true);return;}
    if(t.kind==='decor'){if(hooks.decor){SND.sfx('tap');hooks.decor(t.id);}return;}
    if(t.kind==='tree'){hooks.tree(t.id);return;}
    if(t.kind==='plot'){var p=t.p;if(p.id)hooks.plant(p.id);else hooks.plot(p.i);}
  }
  function pick(e,pre){
    if(mv){movePick(rayAt(e.clientX,e.clientY));return;}
    if(rotK)return;
    var t=pre!==undefined?pre:targetAt(e.clientX,e.clientY);
    if(!t){
      var nowT=Date.now();
      if(nowT-lastEmptyTap.t<340&&Math.hypot(e.clientX-lastEmptyTap.x,e.clientY-lastEmptyTap.y)<38){
        lastEmptyTap.t=0;clearFollowUI();
        var w0=curW();
        if(w0){var dv=w0.defaultView();focus(dv.x,dv.z,dv.r,dv.a,dv.e);}
        else focus(0,0,fitR,.45,.62);
        idleAt=Date.now();
        if(hooks.resetTap)hooks.resetTap();
      }else{lastEmptyTap={t:nowT,x:e.clientX,y:e.clientY};}
      return;
    }
    setHL(t,true);hl.hold=.7;act(t);
  }
  // 森林分類：讓某幾棵樹在 3D 裡閃幾秒（地上一圈一圈亮）
  function flashTrees(ids){
    flashes.forEach(function(f){scene.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();});flashes=[];
    (ids||[]).forEach(function(id){var t=trees[id]||plots.filter(function(p){return p.on&&p.id===id;})[0];if(!t)return;var m=new T.Mesh(new T.RingGeometry(.62,.8,32),new T.MeshBasicMaterial({color:'#FFD45E',transparent:true,opacity:.95,depthWrite:false}));m.rotation.x=-Math.PI/2;m.renderOrder=6;m.position.set(t.x,.05,t.z);scene.add(m);flashes.push({m:m,t:0});});
  }
  function tickHL(dt){
    if(hl.ring&&hl.ring.visible){hl.t+=dt;var k=1+Math.sin(hl.t*6)*.06;hl.ring.scale.set(hl.r*k,hl.r*k,1);if(hl.hold!=null){hl.hold-=dt;if(hl.hold<=0){hl.hold=null;setHL(null);}}}
    for(var i=flashes.length-1;i>=0;i--){var f=flashes[i];f.t+=dt;var s=1+Math.sin(f.t*5)*.15;f.m.scale.set(s,s,1);f.m.material.opacity=f.t<5?.95:Math.max(0,.95-(f.t-5)*1.5);if(f.t>5.7){scene.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();flashes.splice(i,1);}}
  }

  /* ── 每一格 ── */
  function tick(dt){
    now+=dt;
    if(follow){var fp=followTarget();if(fp)tgoal.copy(fp);else clearFollowUI();}
    if(drawerMode&&follow){
      var dp=byK(follow);
      if(dp&&dp.g&&people.indexOf(dp)!==-1){if(dp.state==='walk'||dp.state==='idle'||dp.state==='stay'){dp.stay=Math.max(dp.stay||0,2);if(dp.state==='walk')dp.state='idle';}}
      else if(dp&&dp.spr){dp.wait=Math.max(dp.wait||0,2);}
    }
    if(Math.abs(drawerOff-drawerOffT)>.002){drawerOff+=(drawerOffT-drawerOff)*Math.min(1,dt*10);if(Math.abs(drawerOff-drawerOffT)<=.002)drawerOff=drawerOffT;applyDrawerOffset();}
    if(!Object.keys(ptrs).length&&(Math.abs(vaz)>.002||Math.abs(vel)>.002)){
      var damp=Math.exp(-dt*8.2);
      az+=vaz*dt;el=Math.max(.08,Math.min(1.16,el+vel*dt));
      vaz*=damp;vel*=damp;if(Math.abs(vaz)<.002)vaz=0;if(Math.abs(vel)<.002)vel=0;
      idleAt=Date.now();
    }
    var kk=1-Math.exp(-dt*3.8);tgt.lerp(tgoal,kk);if(rgoal){rad+=(rgoal-rad)*kk;if(Math.abs(rgoal-rad)<.03){rad=rgoal;rgoal=0;}}
    if(agoal!=null){var dA=angDiff(agoal,az);az+=dA*kk;if(Math.abs(dA)<.002)agoal=null;}if(egoal!=null){el+=(egoal-el)*kk;if(Math.abs(egoal-el)<.002)egoal=null;}
    place();
    if(Date.now()-skyAt>20000){skyAt=Date.now();sky();}
    var w0=curW();
    if(w0){
      w0.tick(dt,people,pets,phase,wx,drawerMode,follow);
      tickBubbles(dt);tickHL(dt);
      for(var fi=fx.length-1;fi>=0;fi--){var ff=fx[fi];ff.t+=dt;ff.up(ff,dt);if(ff.t>=ff.dur){if(ff.end)ff.end();fx.splice(fi,1);}}
      return;
    }
    if(mv){var pu=1+Math.sin(now*5)*.08;mv.mark.scale.set(pu,pu,pu);if(mv.kind==='plot'){var sp0=mv.src;mv.mark.position.set(sp0.x,.2,sp0.z);}}
    if(travelBoat){travelBoat.position.y=.04+Math.sin(now*2.3)*.035;travelBoat.rotation.z=Math.sin(now*1.8)*.045;}
    clouds.rotation.y+=dt*.012;
    if(fujiClouds)fujiClouds.children.forEach(function(fc){var u=fc.userData;fc.position.x=u.bx+Math.sin(now*.09+u.ph)*2.4;fc.position.y=u.by+Math.cos(now*.13+u.ph)*.35;});
    grassWind.value=now;
    if(_envM&&_envM.waterTex){_envM.waterTex.offset.y=(_envM.waterTex.offset.y-dt*.18)%1;_envM.waterTex.offset.x=Math.sin(now*.45)*.04;}
    bgSpinners.forEach(function(s){s.rotation.z-=dt*(wx.w==='rain'||wx.w==='snow'?1.7:.72);});
    thSmoke.forEach(function(sp){var u=sp.userData,f=(now*.24+u.ph)%1;sp.position.set(u.bx+Math.sin(f*4.5+u.ph*6)*.08+f*.18,u.by+f*.92,u.bz-f*.12);sp.scale.setScalar(.24+f*.36);sp.material.opacity=Math.sin(f*Math.PI)*.48;});
    if(pondRipple){var pf=(now*.85)%1;pondRipple.scale.setScalar(1+pf*2.8);pondRipple.material.opacity=(1-pf)*.62;}
    movePets(dt);movePeople(dt);moveVisitors(dt);tickActs(dt);tickWeather(dt);tickDecor(dt);tickParty(dt);tickHol(dt);tickBubbles(dt);tickRides(dt);tickTreeFx(dt);tickHalos(dt);tickHL(dt);
    // 溪水往下流、湖上的小鴨子＋黃色小鴨寶寶＋水中錦鯉悠游與尾波漣漪
    flecks.forEach(function(f){f.userData.t=(f.userData.t+dt*.045)%1;var p=along(f.userData.t),p2=along(Math.min(.999,f.userData.t+.01));f.position.set(p.x,.05,p.z);f.rotation.y=-Math.atan2(p2.z-p.z,p2.x-p.x);});
    ducks.forEach(function(d){var u=d.userData;u.a+=dt*u.s;d.position.set(lake.x+Math.cos(u.a)*u.r,(u.baby?.04:.05)+Math.sin(now*(u.baby?3.4:2.4)+u.r)*.018,lake.z+Math.sin(u.a)*u.r);d.rotation.y=-u.a+(u.s>0?-Math.PI/2:Math.PI/2);});
    koiFish.forEach(function(kf){var u=kf.userData;u.a+=dt*u.s;kf.position.set(lake.x+Math.cos(u.a)*u.r,.008,lake.z+Math.sin(u.a)*u.r);kf.rotation.y=-u.a+(u.s>0?-Math.PI/2:Math.PI/2);if(u.tail)u.tail.rotation.y=Math.sin(now*8.5+u.r)*.35;});
    if(qTier<2)duckRipples.forEach(function(rp){var u=rp.userData,du=u.duck.userData,t=(now*.55+u.ph)%1,ra=du.a-du.s*t*1.15;rp.position.set(lake.x+Math.cos(ra)*du.r,.028,lake.z+Math.sin(ra)*du.r);rp.scale.setScalar(.68+t*1.65);rp.material.opacity=(1-t)*.42;});
    var moteVis=(1-night)*(wx.w==='rain'||wx.w==='snow'?0:.55);
    sunMotes.forEach(function(sm){sm.visible=moteVis>.02&&qTier<2;if(!sm.visible)return;var u=sm.userData;u.a+=dt*u.s;sm.position.set(Math.cos(u.a)*u.r,u.y+Math.sin(now*.9+u.ph)*.28,Math.sin(u.a)*u.r);sm.material.opacity=moteVis*(.45+.55*Math.sin(now*1.8+u.ph));});
    // 吉卜力陽光樹影光斑微風搖曳＋春天蒲公英絨毛＋夏天荷葉小青蛙輕跳
    var patchVis=(1-night)*(wx.w==='rain'||wx.w==='snow'||wx.w==='cloudy'?0:(phase==='eve'?.26:.22));
    sunPatches.forEach(function(sp){sp.visible=patchVis>.02&&qTier<2;if(!sp.visible)return;var u=sp.userData;sp.position.x=u.bx+Math.sin(now*.65+u.ph)*.14;sp.position.z=u.bz+Math.cos(now*.52+u.ph)*.12;sp.material.opacity=patchVis*(.72+.28*Math.sin(now*1.1+u.ph));});
    if(seasonDeco.spring&&seasonDeco.spring.visible){dandSeeds.forEach(function(ds){var u=ds.userData;u.a+=dt*u.s;u.y+=dt*.14;if(u.y>3.8)u.y=.45;ds.position.set(Math.cos(u.a)*u.r,u.y+Math.sin(now*1.4+u.ph)*.16,Math.sin(u.a)*u.r);});}
    if(frogObj&&seasonDeco.summer&&seasonDeco.summer.visible){var fh=Math.max(0,Math.sin(now*1.15)-.82)/.18;frogObj.position.y=frogObj.userData.by+Math.sin(fh*Math.PI)*.14;frogObj.scale.setScalar(1+Math.sin(now*3.2)*.03);}
    // 晴朗夜空偶爾劃過一顆柔和流星
    if(night>.7&&wx.w!=='rain'&&wx.w!=='snow'&&qTier<2){meteorT-=dt;if(meteorT<=0){meteorT=22+Math.random()*16;shootStar();}}
    if(!WETC){DRYC=new T.Color(SOIL);WETC=new T.Color('#634634');}
    plots.forEach(function(p){
      if(p.soil&&Math.abs(p.wet-p.wetT)>.003){p.wet+=(p.wetT-p.wet)*Math.min(1,dt*2.2);if(Math.abs(p.wet-p.wetT)<=.003)p.wet=p.wetT;p.soil.color.copy(DRYC).lerp(WETC,p.wet);}
      if(p.pop<1){p.pop=Math.min(1,p.pop+dt/.5);}
      if(p.grow<1){p.grow=Math.min(1,p.grow+dt/.6);p.base.scale.setScalar(.01+.99*(1-Math.pow(1-p.grow,3)));}
      var b=p.pop<1?1+.28*Math.sin(p.pop*Math.PI)*(1-p.pop*.4):1;p.holder.scale.setScalar(p.sc*b);
      p.spk.forEach(function(s,i){var a=now*1.4+i*Math.PI/2;s.position.set(p.x+Math.cos(a)*.55,p.top*.85+.1+Math.sin(a*1.7)*.12,p.z+Math.sin(a)*.55);s.rotation.y+=dt*3;});
      if(p.pest){var pg=p.pest.g;pg.position.y=p.pest.y0+Math.abs(Math.sin(now*6))*.03;pg.children.forEach(function(c){if(c.userData.seg!=null)c.position.y=.07+Math.sin(now*8+c.userData.seg)*.025;});pg.rotation.z=Math.sin(now*3)*.08;}
    });
    flies.forEach(function(f){if(!f.visible)return;var u=f.userData;u.a+=dt*u.s;f.position.set(Math.cos(u.a)*u.r,u.y+Math.sin(u.a*2.3)*.25,Math.sin(u.a)*u.r);f.material.opacity=night*(.55+.45*Math.sin(u.a*5));});
    for(var i=fx.length-1;i>=0;i--){var f=fx[i];f.t+=dt;f.up(f,dt);if(f.t>=f.dur){if(f.end)f.end();fx.splice(i,1);}}
  }
  var lastDraw=0,drawn=0,qTier=0,qLock=-1,qEval={t0:0,n:0,sum:0,last:0};
  function busy(){for(var k in ptrs)return true;return drawerMode||Math.abs(vaz)>.002||Math.abs(vel)>.002||Math.abs(drawerOff-drawerOffT)>.002||!!follow||Date.now()-idleAt<1500||agoal!=null||egoal!=null||(!!rgoal&&Math.abs(rgoal-rad)>.05)||tgt.distanceToSquared(tgoal)>1e-4||!!mv||performance.now()-qEval.t0<qEval.win;}
  function setQuality(t){
    qTier=t;sun.castShadow=t<1;R.setPixelRatio(t>=2?1:Math.min(2,window.devicePixelRatio||1));
    duckRipples.forEach(function(r){r.visible=t<2;});
    if(grassInst)grassInst.visible=t<2;
    if(skyBow)skyBow.visible=phase==='day'&&wx.w!=='rain'&&wx.w!=='snow'&&wx.w!=='cloudy'&&(wx.s==='spring'||wx.s==='summer')&&t<2;
    flies.forEach(function(f,i){f.visible=t>=2?i<8:(i<14||wx.s==='summer');});
    size();
  }
  // 開始後先每一格都畫，量 4 秒：平均一格超過 40ms（不到 25 格）就降一級，最多降兩級
  function quality(t){if(qLock>=0||qTier>=2||qEval.done)return;qEval.n++;if(qEval.last)qEval.sum+=t-qEval.last;qEval.last=t;if(t-qEval.t0<qEval.win)return;var avg=qEval.n>1?qEval.sum/(qEval.n-1):0;if(avg>40){setQuality(qTier+1);qEval={t0:t,n:0,sum:0,last:0,win:4000};}else{qEval.done=true;qEval.win=0;}}
  /* ── 省電：看不到（切到背景、捲走）就不畫；有在操作的時候每一格都畫；放著不動越久畫得越慢（一分鐘後每秒 20 格、三分鐘後 12 格）；
     卡片蓋住花園的時候每秒 8 格；手機快沒電（不到 20%、沒在充電）就關掉影子、每秒 20 格 ── */
  var lowBat=false,covered=false,covT=0,frameGap=31;
  try{if(navigator.getBattery)navigator.getBattery().then(function(b){var f=function(){var was=lowBat;lowBat=!b.charging&&b.level<.2;if(lowBat&&!was&&qTier<1&&R)setQuality(1);};f();b.addEventListener('levelchange',f);b.addEventListener('chargingchange',f);}).catch(function(){});}catch(e){}
  function loop(){
    if(!running)return;requestAnimationFrame(loop);if(!vis||document.hidden){clock.getDelta();return;}
    var t=performance.now();if(!qEval.t0){qEval.t0=t;qEval.win=4000;}
    if(t-covT>500){covT=t;covered=!!document.querySelector('.g-ov:not(.drawer-ov)');}
    var idle=Date.now()-idleAt;frameGap=busy()?0:covered?120:idle>180000?80:idle>60000||lowBat?50:31;
    if(frameGap&&t-lastDraw<frameGap)return;
    lastDraw=t;drawn++;quality(t);
    var dt=Math.min(frameGap>40?.13:.05,clock.getDelta())*tScale;tick(dt);R.render(curScene||scene,cam);
  }
  // 畫面變大小：直的畫面比較窄，鏡頭退遠一點讓整座島放得下
  function fit(){var a=cam.aspect,t=Math.tan(cam.fov*Math.PI/360)*Math.min(1,a);return Math.max(21,Math.min(31,7.6/t));}
  function size(){var w=box.clientWidth||300,h=box.clientHeight||300,f0=rad===fitR;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h<.8?44:36;cam.updateProjectionMatrix();applyDrawerOffset();fitR=fit();if(f0||!rad)rad=fitR;}

  /* ── 給 garden.html 用的 ── */
  function init(el0,hk){
    box=el0;hooks=hk;
    // 載入進度回報給 garden.html 的讀取畫面：lib（three.js 下載好）→ scene（場景蓋好、畫出第一格）→ 回傳的 promise 完成＝寵物也到了
    // 蓋場景之前先讓瀏覽器畫一次，讀取畫面上的字才會先換成「種下樹木和花…」
    var actors=import('./garden-actors.js?v=hand1').then(function(m){return m.loadActors();})
      .catch(function(e){console.warn('花園人物使用輕量版',e);return null;});
    return import(SRC).then(function(m){
      T=m;if(hooks.progress)hooks.progress('lib');
      return new Promise(function(ok){requestAnimationFrame(function(){setTimeout(ok,0);});});
    }).then(function(){
      var cv=document.createElement('canvas');box.insertBefore(cv,box.firstChild);
      R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'low-power'});
      if(!R.getContext())throw new Error('no webgl');
      R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
      R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.08;
      build();curScene=scene;addTreehouse();addActs();sky();bakeScene();addPeople();addBikes();bind(cv);size();
      actors.then(function(attach){
        if(attach)attach(people,sculptedExpressions,HAT_DOME);
      }).catch(function(e){console.warn('人物模型套用失敗',e);});
      if(window.ResizeObserver)new ResizeObserver(size).observe(box);else addEventListener('resize',size);
      if(window.IntersectionObserver)new IntersectionObserver(function(es){vis=es[0].isIntersecting;}).observe(box);
      try{var lq=localStorage.getItem('gardenQ');if(lq!=null&&lq!==''){qLock=+lq;setQuality(qLock);}}catch(e){}
      clock=new T.Clock();running=true;rad=fitR;nextVisit=6;place();loop();
      if(hooks.progress)hooks.progress('scene');
      return addPets();
    });
  }
  // st.slots[i]：第 i 塊土 null 或 {id, sp, stage, frac, r, name, ready, thirsty, pest, pkey}；st.open[i]：開了沒
  // st.lands：[{id, name, lv, open}]；st.forest：[{id, sp, pos}]（舊的在前）
  function update(st){
    if(!T)return;
    lastSt=st;if(st.weather)setWeather(st.weather,st.season||'');setDecor(st.decor||[]);mailUp=!!st.mail;if(treeHome)setParty(st.party||null);
    (st.lands||[]).forEach(function(l){
      var L=LAND_GEO[l.id];if(!L)return;
      if(l.open!==L.open){L.open=l.open;L.g.visible=l.open;L.lock.visible=!l.open;if(l.open&&L.seen){growIn(L.g,L.c.x,L.c.z);for(var b=0;b<3;b++)burst(L.c.x+(b-1)*1.6,.5,L.c.z,10);}}
      L.seen=true;drawLabel(L.sign.lb,l.open?{text:(l.id===PG_LAND?'🎠 ':'🏡 ')+l.name}:{text:'🔒 Lv.'+l.lv+' 新土地',empty:true});
    });
    plots.forEach(function(p,i){
      var open=st.open?!!st.open[i]:i<st.slots.length,s=open?st.slots[i]||null:null;
      // 翻土、填土：自己翻的位置（pos[i]＝{x,z}），'off'＝填掉了，沒有＝原本的位置；中間原本的土（還沒開的也算）要留位置
      var ps=st.pos&&st.pos[i],cu=ps&&ps!=='off',px=cu?ps.x:PLOT[i][0],pz=cu?ps.z:PLOT[i][1];p.res=i<12&&!ps;
      if(Math.hypot(p.x-px,p.z-pz)>.01){p.x=px;p.z=pz;p.base.position.set(px,0,pz);p.lab.position.x=px;p.lab.position.z=pz;}
      if(open!==p.on){p.on=open;p.base.visible=p.lab.visible=open;if(open&&p.key===''&&p.stage===-1&&p.seen){p.grow=0;burst(p.x,.4,p.z,10);}p.seen=true;}
      if(!open){setPest(p,null);return;}
      var key=s?[s.id,s.sp,s.stage,wx.s].join(':'):'';
      if(key!==p.key){
        var grew=s&&(p.id===s.id?s.stage>p.stage:p.key==='');
        p.key=key;p.id=s?s.id:null;p.stage=s?s.stage:-1;p.sp=s?s.sp:null;p.fxTop=0;
        removePlant(p.holder);
        p.sz=s&&s.stage>0?sizeOf(s.id):1;
        if(s){p.holder.add(plant(s.sp,s.stage));p.holder.scale.setScalar(1);p.top=height(p.holder)*p.sz;if(grew)pop(p);}else p.top=.3;
        p.rot=s?s.rot||0:0;p.holder.rotation.y=p.rot*ROT;
        p.coll.userData=s?{plant:s.id}:{slot:i};
      }
      p.sc=s&&s.stage>0?(.9+.1*(s.frac||0))*(p.sz||1):1;
      // 今天有人澆過水（或正在下雨／今天稍早下過雨）：土是濕的，顏色深一點
      p.wetT=p.on&&(wx.w==='rain'||wx.w==='snow'||!!st.wetToday||!!(s&&(s.ws||s.wl||s.watered)))?1:0;
      if(s&&(s.rot||0)!==(p.rot||0)){p.rot=s.rot||0;spinTo(p.holder,p.rot*ROT);}
      p.holder.rotation.z=s&&s.thirsty?.17:0;p.thirsty=!!(s&&s.thirsty);
      setPest(p,s&&s.pest,s&&s.pkey);
      // 長大了：旁邊繞著四顆小星星
      var want=s&&s.ready?4:0;
      while(p.spk.length<want){var m=new T.Mesh(new T.OctahedronGeometry(.08),new T.MeshBasicMaterial({color:'#F6D27A'}));scene.add(m);p.spk.push(m);}
      while(p.spk.length>want){scene.remove(p.spk.pop());}
      var PN={bug:'🐛',snail:'🐌',beetle:'🪲'};
      var mp=mv&&mv.kind==='plot';
      p.lab.visible=open&&!(mv&&(mv.kind==='decor'||mv.kind==='decorNew'))&&(!s||showPlantNames||!!mp);
      drawLabel(p.lab,s?{text:(mp&&s.id===mv.id?'🪴 ':s.pest?PN[s.pest]+' ':s.ready?'✨ ':'')+s.name,frac:s.r,ready:s.ready||(mp&&s.id===mv.id),pest:!!s.pest,thirsty:s.thirsty,wd:!mp&&!s.ready&&!s.pest?(s.duo?[{c:'學',on:!!s.ws},{c:'綾',on:!!s.wl}]:[{c:'',on:!!s.watered}]):null,sub:mp&&s.id!==mv.id?'點這裡交換':s.pest?'先抓走害蟲':s.ready?'可以種進森林':s.thirsty?'口渴了':''}:{text:mp?'移到這裡':'＋',empty:true});
      p.lab.position.y=(s?p.top+.3:.45);
    });
    if(centerSign)drawLabel(centerSign.lb,{text:'🌳 '+(st.centerName||'中間的花園')});
    people.forEach(function(p){dress(p,(st.outfit||{})[p.k]||'daily');var lk=(st.look||{})[p.k]||{};setHair(p,lk.hair||'default');p.exprSel=EXPR[lk.face]?lk.face:'auto';p.exprT=0;p.hatSel=lk.hat==='none'||HATS[lk.hat]?lk.hat:'auto';applyHat(p);});
    applyPetLooks(st.petLook||{});
    setForest(st.forest||[]);setCombos();
  }
  function water(id,who){var p=plots.filter(function(q){return q.id===id;})[0];if(!p)return;rain(p);hop();
    var w=people.filter(function(o){return o.k===who;})[0];if(w&&(w.state==='water'||w.goWater)&&w.goWater&&Math.hypot(w.goWater.x-p.x,w.goWater.z-p.z)<.1){if(w.state==='water')w.timer=Math.max(w.timer,1.6);return;}
    if(w&&goWater(w,p,1)){var o=partner(w);if(o&&Math.random()<.6)goWater(o,p,-1);}}
  // 測試用：某個東西在畫面上的位置、特效和訪客數量、叫一隻訪客來
  function screen(o){
    var v=null;
    if(typeof o==='number')v=new T.Vector3(plots[o].x,.5,plots[o].z);
    else if(typeof o==='string'&&trees[o])v=trees[o].g.position.clone().setY(.8);
    else if(o&&o.pest){var p=plots.filter(function(q){return q.id===o.pest&&q.pest;})[0];if(p)v=p.pest.g.position.clone().setY(.3);}
    else if(o&&o.visitor!=null&&visitors[o.visitor])v=visitors[o.visitor].g.position.clone();
    else if(o&&o.sign&&LAND_GEO[o.sign])v=LAND_GEO[o.sign].sign.hb.getWorldPosition(new T.Vector3());
    else if(o&&o.at)v=new T.Vector3(o.at[0],0,o.at[1]);
    else if(o&&o.decor&&decors[o.decor])v=decors[o.decor].g.position.clone().setY(.8);
    else if(o&&o.act){var hh=(ACTS.hits[phase]||[]).concat(ACTS.hits.all||[]).filter(function(m){return isVis(m)&&m.userData.act===o.act;})[0];if(hh){v=new T.Vector3();hh.getWorldPosition(v);}}
    else if(o&&o.env&&envS&&envS.visible)v=envS.position.clone();
    else if(o&&o.xtree&&hol&&hol.tree)v=new T.Vector3(hol.tree.x,1.3,hol.tree.z);
    else if(o&&o.person){var h=people.filter(function(q){return q.k===o.person;})[0];if(h)v=h.g.position.clone().setY(.9);}
    if(!v)return null;v.project(cam);var r=R.domElement.getBoundingClientRect();return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};
  }
  return {plantLabels:function(on){showPlantNames=!!on;plots.forEach(function(p){p.lab.visible=p.on&&(!p.id||showPlantNames||!!(mv&&mv.kind==='plot'));});},
    labels:function(on){if(on)cam.layers.enable(1);else cam.layers.disable(1);if(hl.ring)hl.ring.visible=on&&hl.ring.visible;},
    shot:function(){var wasHL=hl.ring&&hl.ring.visible;if(hl.ring)hl.ring.visible=false;var l1=cam.layers.isEnabled(1);cam.layers.disable(1);R.render(curScene||scene,cam);var u='';try{u=R.domElement.toDataURL('image/jpeg',.92);}catch(e){}if(l1)cam.layers.enable(1);if(hl.ring&&wasHL)hl.ring.visible=true;return u;},
    live:{snap:liveSnap,sig:liveSig,apply:liveApply,cmd:runCmd,follow:function(on){if(on&&!follow3)seenEv=null;follow3=!!on;},following:function(){return follow3;},
      pos:function(){return people.map(function(p){return {k:p.k,st:p.state,x:p.g.position.x,y:p.g.position.y,z:p.g.position.z,A:p.A?p.A.k+':'+p.A.step:''};}).concat(pets.map(function(q){return {k:q.k,st:q.wait>0?'wait':'walk',x:q.spr.position.x,y:q.spr.position.y,z:q.spr.position.z};}));}},
    ring:function(id){ringBell(id);},say:function(k,t){var p=people.filter(function(o){return o.k===k;})[0];if(p)bubble(p,t||sayLine(p));},petSay:function(k,t){var p=pets.filter(function(o){return o.k===k;})[0];if(p)tapPet(p,t);},petWardrobe:function(){return {sets:PET_SETS,hats:PET_HATS,necks:PET_NECKS,backs:PET_BACKS};},petLookOf:function(k){var p=pets.filter(function(o){return o.k===k;})[0];return (p&&p.look)||lastPetLook[k]||{hat:'none',neck:'none',back:'none'};},petInfo:petInfo,petCmd:petCmd,shootStar:shootStar,stroll:function(){var a=people[0],b=people[1];if(!a||!b)return false;[a,b].forEach(function(o){if(o.state==='act'||o.goAct)endAct(o);o.state='idle';o.with=null;o.goPic=null;o.tp=null;});return strollStart(a,b);},
    poses:function(){return people.map(function(p){return {k:p.k,st:p.state,model:p.actor?'clay':'basic',hand:p.hand?p.hand.k:null,lead:!!p.lead,umb:p.umb.visible,can:p.can.visible,bub:!!p.bub,pic:p.goPic?p.goPic.k:null};});},
    ride:function(){if(!rideOK())return {ok:false,why:wx.w==='snow'?'snow':'rain'};if(follow3){liveCmd({c:'ride'});return {ok:true,pending:true,who:[]};}var w=startRide(true);return {ok:w.length>0,who:w,busy:!!RIDE&&!w.length};},riding:function(){return RIDE?{go:RIDE.go,bikes:bikes.map(function(b){return {k:b.k,s:+b.s.toFixed(1),len:b.path?+b.path.len.toFixed(1):0,x:+b.g.position.x.toFixed(2),z:+b.g.position.z.toFixed(2),rider:b.rider?b.rider.k+':'+b.rider.state:null};})}:null;},
    rideTurns:function(){return bikes.map(function(b){var pa=ridePath(b),mx=0,at=0,prev=pathAt(pa,0).face;for(var s0=.1;s0<=pa.len;s0+=.1){var f=pathAt(pa,s0).face,d=Math.abs(angDiff(f,prev));if(d>mx){mx=d;at=s0;}prev=f;}var l=W2L(pathAt(pa,at).x,pathAt(pa,at).z);return b.k+' max '+(mx*10).toFixed(2)+' rad/unit at s='+at.toFixed(1)+' L('+l.x.toFixed(2)+','+l.z.toFixed(2)+') len '+pa.len.toFixed(1)+' start '+angDiff(pathAt(pa,0).face,b.park.face).toFixed(3);});},
    rideCheck:function(){var out=[];bikes.forEach(function(b){var pa=ridePath(b);for(var s0=0;s0<=pa.len;s0+=.25){var q=pathAt(pa,s0),l=W2L(q.x,q.z),why=[];
        for(var j=0;j<flow.length-1;j++)if(segDist(q.x,q.z,flow[j],flow[j+1])<.55&&!bridges.some(function(B){return Math.abs((q.x-B.x)*B.uz-(q.z-B.z)*B.ux)<.5&&Math.abs((q.x-B.x)*B.ux+(q.z-B.z)*B.uz)<.8*B.s;})){why.push('water');break;}
        if(inArea(q.x,q.z,.1))why.push('play');for(var i=0;i<PLOT.length;i++){var lo=landOf(i);if((!lo||lo.open)&&Math.hypot(PLOT[i][0]-q.x,PLOT[i][1]-q.z)<.95)why.push('plot'+i);}
        if(pondP&&Math.hypot(q.x-pondP.x,q.z-pondP.z)<1.1)why.push('pond');for(var di in decors)if(Math.hypot(decors[di].x-q.x,decors[di].z-q.z)<(DECOR_R[decors[di].k]||.5)+.3)why.push('decor:'+decors[di].k);
        for(var id in trees)if(Math.hypot(trees[id].x-q.x,trees[id].z-q.z)<.8)why.push('tree');
        if(Math.abs(l.x)<2.15&&l.z>-1.65&&l.z<1.75)why.push('deck');if(l.x<-1.75&&l.x>-2.8&&l.z>-2.1&&l.z<1.3)why.push('swing');
        if(why.length)out.push(b.k+'@'+s0.toFixed(1)+' L('+l.x.toFixed(2)+','+l.z.toFixed(2)+') '+why.join(','));}});return out;},
    _put:function(k,a,r){var p=people.filter(function(o){return o.k===k;})[0];if(a==='farBridge'){var e=bridgeVia(false)[1];a=e.a+.05;r=e.r+.6;}p.ang=a;p.r=r;p.ta=a;p.tr=r;p.via=[];p.state='idle';p.timer=30;return {a:a,r:r,far:far(a,r)};},
    bikePos:function(){return bikes.map(function(b){var r=b.rider&&b.rider.state==='ride'?b.rider:null,sw=r?b.g.localToWorld(b.o.seat.clone()):null;return {k:b.k,x:b.g.position.x,z:b.g.position.z,face:b.g.rotation.y,lean:b.g.rotation.z,off:r?r.g.position.distanceTo(sw):null,rf:r?r.g.rotation.y:null};});},
    follow:function(k){return setFollow(k);},following:function(){return follow;},drawer:setDrawer,goWorld:goWorld,world:function(){return activeWorld;},worldSpots:function(){var w0=curW();return w0?w0.spots:null;},islandState:setIslandState,departByBike:departByBike,departByBoat:departByBoat,
    islandAct:function(k){var w0=curW();if(w0){var r=w0.triggerAct(k,people,pets);if(r&&r.act==='pick_walk')focusSpot('find'+r.idx);else if(['lounger','fish','sparkler','bikes','kiosk','blanket','bench','engawa','bunny','booth','fireplace','vinyl','cake'].indexOf(k)>=0)focusSpot(k);else if(k==='soak')focusSpot('fuji');if(r&&hooks.islandAct)hooks.islandAct(k,r);return r;}return null;},
    islandFishStart:function(){var im=worldMods.island;if(activeWorld==='island'&&im){im.startPierFish(people,pets);focusSpot('fish');drawerMode=true;drawerOffT=1;return true;}return false;},
    islandFishPull:function(kind){var im=worldMods.island;if(activeWorld==='island'&&im)im.pullPierFish(kind);},
    islandFishEnd:function(){var im=worldMods.island;drawerMode=false;drawerOffT=0;if(activeWorld==='island'&&im)im.endPierFish(people);},resetView:function(){follow=null;rgoal=0;agoal=egoal=null;vaz=vel=0;var w0=curW();if(w0){var dv=w0.defaultView();az=dv.a;el=dv.e;rad=dv.r;tgt.set(dv.x,.7,dv.z);}else{az=.45;el=.62;rad=fitR;tgt.set(0,.7,0);}tgoal.copy(tgt);idleAt=Date.now();place();},
    move:moveStart,moveTurn:moveTurn,previewDecor:previewDecor,moveEnd:moveEnd,moving:function(){return mv?{kind:mv.kind,id:mv.id,sel:mv.sel,rot:mv.rot||0,customRot:!!mv.customRot}:null;},freeSpot:freeSpot,tidyPlan:tidyPlan,fcands:function(){return forestCands().map(function(g){return g.length;});},forestPos:forestPos,canPlace:function(x,z,id){return canPlace(x,z,id);},
    focusLand:focusLand,focusSpot:focusSpot,focusObj:focusObj,focusPlant:focusPlant,unfocus:unfocus,
    // 測試用：每個人、每隻寵物在溪的哪一邊、離水多近、是不是在橋上；叫某個人／寵物走去某個地方
    // 營火有多近（看著遊樂區＝1、很遠＝0）：給環境音調營火聲大小
    fireNear:function(){if(!actG)return 0;var c=AWp(0,.3),d=Math.hypot(tgt.x-c.x,tgt.z-c.z)+Math.max(0,rad-14)*.5;return Math.max(0,Math.min(1,1-(d-3)/12));},
    speed:function(n){tScale=n||1;},treePos:function(id){var t=trees[id];return t?{x:t.x,z:t.z}:null;},rots:function(){var o={};for(var id in decors)o['d:'+id]=+decors[id].g.rotation.y.toFixed(2);for(var t in trees)o['t:'+t]=+trees[t].g.rotation.y.toFixed(2);plots.forEach(function(p){if(p.id)o['p:'+p.id]=+p.holder.rotation.y.toFixed(2);});return o;},hol:function(){return hol?{k:hol.k,objs:hol.objs.length,tree:hol.tree?{x:+hol.tree.x.toFixed(2),z:+hol.tree.z.toFixed(2)}:null,pic:holPic?{x:+holPic.x.toFixed(2),z:+holPic.z.toFixed(2)}:null,hats:people.map(function(p){return [p.santa.visible,p.pomelo.visible];}),moon:moonDisc?[moonDisc.visible,moonDisc.scale.x]:null}:null;},env:function(){return envS&&envS.visible?{on:true,id:envS.userData.id,y:+envS.position.y.toFixed(2)}:{on:false};},hold:function(v){holdAI=!!v;},flashTrees:flashTrees,treeOK:function(id){return !!treeSpot(id);},power:function(){return {gap:frameGap,covered:covered,lowBat:lowBat,idle:Date.now()-idleAt,drawn:drawn};},comboShot:comboShot,personInfo:personInfo,personCmd:function(k,cmd){if(follow3){liveCmd({c:'pcmd',k:k,cmd:cmd});return 'sent';}return personCmd(k,cmd);},hairs:function(k){return Object.keys(HAIRS[k]||{});},hats:function(){return Object.keys(HATS);},peekHair:function(k){people.forEach(function(p){var v=p.k===k;if(p.peek!==v){p.peek=v;applyHat(p);}});},hatOf:function(k){var p=people.filter(function(o){return o.k===k;})[0];if(!p)return null;var O=p.outfitO||{};return {sel:p.hatSel,outfitHat:!O.noHat&&(p.k==='ling'||!!(O.acc&&(O.acc.beanie||O.acc.cap)))};},exprs:function(){return Object.keys(EXPR);},lookOf:function(k){var p=people.filter(function(o){return o.k===k;})[0];return p?{hair:p.hair,expr:p.expr,sel:p.exprSel}:null;},outfits:function(k){return (OUTFIT[k]||[]).map(function(o){var cs=[];Object.keys(o.c).forEach(function(f){var v=o.c[f];if(v!=='#F6D8C4'&&cs.indexOf(v)<0&&cs.length<3)cs.push(v);});return {id:o.id,s:o.s,name:o.name,cols:cs};});},personScreen:function(k){var p=people.filter(function(o){return o.k===k;})[0];if(!p)return null;return toScreen(p.g.position.clone().setY(1.2),R.domElement.getBoundingClientRect());},signAt:function(id){var S=id==='center'?centerSign:LAND_GEO[id]&&LAND_GEO[id].sign;if(!S)return null;var v=S.hb.getWorldPosition(new T.Vector3());return {x:v.x,z:v.z,ry:S.g.rotation.y};},slotNear:function(i){var a=plots[i];if(!a)return [];var o=[];plots.forEach(function(b,j){if(j!==i&&Math.hypot(a.x-b.x,a.z-b.z)<=2.6)o.push(j);});return o;},treeCall:function(id){if(follow3){liveCmd({c:'tree',tid:id});return null;}return treeCall(id);},tplay:function(k,id){var p=byK(k);if(!p)return false;if(p.state==='act'||p.goAct)endAct(p);strollEnd(p);p.goPic=null;return goTreePlay(p,id);},treeSit:function(k,id){var p=byK(k);if(!p)return false;strollEnd(p);p.tp=null;var P=treeSpot(id);return P?goPic(p,P):false;},combos:function(){return combos.map(function(c){return {key:c.key,ids:c.m.map(function(n){return n.id;}),fx:c.fx,cx:+c.cx.toFixed(2),cz:+c.cz.toFixed(2)};});},
    // 卡片上換到別棵的時候，3D 裡也標出現在是哪一棵
    mark:function(kind,id){var t=null;if(kind==='plant'){var p=plots.filter(function(q){return q.on&&q.id===id;})[0];if(p)t={kind:'plot',p:p};}else if(trees[id])t={kind:'tree',id:id};if(t){setHL(t,true);hl.hold=1.6;}},
    // 測試用：螢幕上這一點會點到什麼
    soil:function(){return plots.filter(function(p){return p.on;}).map(function(p){return {i:p.i,wet:+p.wet.toFixed(2),c:'#'+p.soil.color.getHexString()};});},
    treeFx:function(){var o={};tfx.forEach(function(q){o[q.k]=(o[q.k]||0)+1;});return o;},
    treeFxList:function(){return tfx.map(function(q){return {k:q.k,c:'#'+q.m.material.color.getHexString(),x:+q.m.position.x.toFixed(2),y:+q.m.position.y.toFixed(2),z:+q.m.position.z.toFixed(2),s:+q.m.scale.x.toFixed(2),land:+q.land.toFixed(1)};});},
    labelPng:function(i){var p=plots[i];return p&&p.lab.userData.c.toDataURL();},
    labelScreen:function(i){var p=plots[i];if(!p)return null;var up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);return toScreen(p.lab.position.clone().addScaledVector(up,p.lab.scale.y*.68),R.domElement.getBoundingClientRect());},
    treeScreen:function(id){var t=trees[id];if(!t)return null;return toScreen(new T.Vector3(t.x,1.4,t.z),R.domElement.getBoundingClientRect());},plantScreen:function(i){var p=plots[i];if(!p||!p.id)return null;return toScreen(new T.Vector3(p.x,Math.max(.25,p.top*.55),p.z),R.domElement.getBoundingClientRect());},
    targetAt:function(x,y){var t=targetAt(x,y);return t?{kind:t.kind,id:t.id||(t.p&&(t.p.id||t.p.k))||t.k||null,slot:t.p&&t.p.i!=null?t.p.i:null}:null;},hl:function(){return {on:!!(hl.ring&&hl.ring.visible),key:hl.key};},party:function(){return party?{n:party.objs.length,cake:!!party.cake,hats:people.map(function(p){return p.hat.visible;})}:null;},firework:function(){firework();},decors:function(){return Object.keys(decors).map(function(id){var d=decors[id];return {id:id,k:d.k,x:d.x,z:d.z,flag:d.parts.flag?+d.parts.flag.rotation.z.toFixed(2):null};});},weather:function(){return {w:wx.w,s:wx.s,precip:precip?precip.N:0,drift:drift?drift.N:0,umb:people.map(function(p){return p.umb.visible;})};},setWeather:function(w,s){wx.w='';setWeather(w,s);},frames:function(){return drawn;},quality:function(t){if(t==null)return {tier:qTier,lock:qLock};qLock=t;setQuality(t);return qTier;},
    stats:function(){var n=0,m=0;scene.traverse(function(o){if(o.isMesh||o.isSprite||o.isPoints){n++;if(o.visible)m++;}});return {calls:R.info.render.calls,tris:R.info.render.triangles,objects:n,programs:R.info.programs?R.info.programs.length:0,geos:R.info.memory.geometries};},
    walkers:function(){return people.map(function(p){return {k:p.k,land:p.land?p.land.id:'',st:p.state,a:p.ang,r:p.r,far:far(p.ang,p.r),via:(p.via||[]).length,y:p.g.position.y};}).concat(pets.map(function(p){return {k:p.k,st:p.wait>0?'wait':'walk',a:p.ang,r:p.r,far:far(p.ang,p.r),via:(p.via||[]).length,y:p.spr.position.y-(p.hop>0?Math.sin((1-p.hop/.5)*Math.PI)*.5:0)};}));},
    wet:function(x,z){var d=1e9;for(var j=0;j<flow.length-1;j++)d=Math.min(d,segDist(x,z,flow[j],flow[j+1]));var onB=bridges.some(function(B){return Math.abs((x-B.x)*B.uz-(z-B.z)*B.ux)<.5&&Math.abs((x-B.x)*B.ux+(z-B.z)*B.uz)<.8*B.s;});return {d:d,bridge:onB};},
    bridge:function(){return bridges.map(function(b){return {x:b.x,z:b.z};});},
    goTo:function(k,a,r){var p=people.filter(function(o){return o.k===k;})[0]||pets.filter(function(o){return o.k===k;})[0];if(!p)return false;p.via=[];p.ta=a;p.tr=r;if(p.spr){p.wait=0;}else{p.with=null;p.toTree=false;p.state='walk';}return far(p.ang,p.r)!==far(a,r);},
    lands:function(){return LAND_IDS.map(function(id){var L=LAND_GEO[id];return {id:id,open:L.open,c:L.c,R:L.R,spots:L.spots.length,plots:PLOT.slice(L.p0,L.p0+3)};});},init:init,update:update,water:water,shoo:shoo,hop:hop,active:function(){return !!T&&running;},screen:screen,
    fxCount:function(){return fx.length;},visitors:function(){return visitors.map(function(v){return v.kind+':'+v.state;});},
    spawn:function(k){var v=makeVisitor(k);return visitors.indexOf(v);},goPic:function(k){var p=people.filter(function(o){return o.k===k;})[0];if(!p||p.land||TREE_STATES[p.state]||p.toTree)return false;if(p.state==='act'||p.goAct)endAct(p);return goPic(p);},people:function(){return people.map(function(p){return p.k+':'+p.state+(p.with?'>'+(p.with.k||'?'):'')+(p.land?'@'+p.land.id:'')+(p.A?'#'+p.A.k+'.'+p.A.step:p.goAct?'~'+p.goAct.k:'')+(p.goPic?'~pic':'');});},
    phase:function(){return phase;},setPhase:function(ph){setPhase(ph);},act:function(k){if(follow3){liveCmd({c:'act',k:k});return null;}return callAct(k);},
    cyclePetSet:function(n){return switchPetSet(n,true);},petSet:function(){return PET_PG.set;},
    petActs:function(){return {set:PET_PG.set,autoT:+PET_PG.autoT.toFixed(1),tower:PET_PG.tower&&PET_PG.tower.occ&&PET_PG.tower.occ.k,pool:PET_PG.pool&&PET_PG.pool.occ&&PET_PG.pool.occ.k,tramp:PET_PG.tramp&&PET_PG.tramp.occ&&PET_PG.tramp.occ.k,seesaw:PET_PG.seesaw&&PET_PG.seesaw.occ.map(function(o){return o&&o.k;}),carousel:PET_PG.carousel&&PET_PG.carousel.occ.map(function(o){return o&&o.k;}),pets:pets.map(function(p){return {k:p.k,inPG:!!p.inPG,act:p.pAct?p.pAct.k+'.'+p.pAct.step:(p.goPAct?'~'+p.goPAct.k:'')};})};},
    acts:function(){var TS=ACTS.tswing;return {tswing:TS.occ.map(function(o){return o&&o.k;}),tphi:+TS.phi.toFixed(2),tamp:+TS.amp.toFixed(2),tpush:people.map(function(p){return p.A&&p.A.k==='tswing'&&p.A.i===1?+(p.A.push||0).toFixed(2):null;}),cafe:ACTS.cafe.occ.map(function(o){return o&&o.k;}),cafeSt:people.map(function(p){var A=p.A;return A&&A.k==='cafe'&&A.step==='use'?(A.sip>0?'sip':A.bite>0?(p.feed?'feed':'bite'):'sit'):'';}),gazebo:ACTS.gazebo.visible,fireCanopy:!!(phase==='night'&&ACTS.fireCanopy&&ACTS.fireCanopy.visible),slideShown:ACTS.slideG.visible,slide:ACTS.slide.occ&&ACTS.slide.occ.k,swing:ACTS.swing.occ.map(function(o){return o&&o.k;}),phi:ACTS.swing.phi.map(function(v){return +v.toFixed(2);}),bench:ACTS.bench.occ.map(function(o){return o&&o.k;}),fire:ACTS.fire.occ.map(function(o){return o&&o.k;}),light:+fireLight.intensity.toFixed(2),marsh:people.map(function(p){return p.marsh?'#'+p.marsh.material.color.getHexString():'';})};},
    area:function(){return {c:AWp(0,.2),rot:AREA_ROT};},
    goLand:function(k,id){var p=people.filter(function(o){return o.k===k;})[0],L=LAND_GEO[id];if(!p||!L||!L.open||TREE_STATES[p.state]||p.toTree)return false;if(p.land)leaveLand(p);else goLand(p,L);return true;},
    look:function(a,e2,r2,tx,ty,tz){az=a;el=e2;agoal=egoal=null;if(r2){rad=r2;rgoal=0;}if(tx!=null){tgt.set(tx,ty,tz);tgoal.copy(tgt);}idleAt=Date.now()+1e9;},
    toTree:function(k){var p=people.filter(function(o){return o.k===k;})[0],i=treeHome.occ.indexOf(null);if(p&&i>=0&&!TREE_STATES[p.state]&&!p.toTree&&!p.land){p.timer=0;goTree(p,i);}},tree:function(){return {c:treeHome.c,rot:TH_ROT,entry:treeHome.entry,occ:treeHome.occ.map(function(o){return o&&o.k;}),pp:people.map(function(p){return [p.k,p.state,+p.ang.toFixed(2),+p.r.toFixed(2),+p.ta.toFixed(2),+p.tr.toFixed(2),!!p.toTree];})};}};
})();

