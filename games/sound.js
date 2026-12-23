/* 小遊戲的配樂和音效：全部用 Web Audio 即時合成，不用音樂檔。
   iPhone 要點過畫面才能出聲，所以第一次點的時候才開；右上角 🔊／🔇 可以關，會記在這支手機。
   聲音類型設成 ambient：手機開靜音時不會出聲，也不會把正在聽的音樂停掉。 */
var SND=(function(){
  var KEY='gameSound',MUSIC=.3,ctx=null,out=null,want=null,cur=null,timer=0;
  function on(){try{return localStorage.getItem(KEY)!=='off';}catch(e){return true;}}
  function setOn(v){try{localStorage.setItem(KEY,v?'on':'off');}catch(e){}}
  // 音名→頻率（A4＝440）
  var SEMI={C:-9,D:-7,E:-5,F:-4,G:-2,A:0,B:2};
  function hz(n){var m=/^([A-G])(#|b)?(-?\d)$/.exec(n);if(!m)return 0;return 440*Math.pow(2,(SEMI[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+(+m[3]-4)*12)/12);}

  // 每個聲音環境（手機上的、預覽用的離線）各自一套：壓縮→總音量→配樂（含暖室殘響）／音效
  function chain(c){
    var comp=c.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=4;comp.connect(c.destination);
    var master=c.createGain();master.gain.value=.85;master.connect(comp);
    var music=c.createGain();music.gain.value=MUSIC;music.connect(master);
    var bus=c.createGain();bus.gain.value=1;bus.connect(music);
    // 暖室殘響：兩組柔化低通延遲，讓木吉他、鋼琴與長笛有溫暖的繪本空間感
    var rvIn=c.createGain();rvIn.gain.value=.22;
    var rvLp=c.createBiquadFilter();rvLp.type='lowpass';rvLp.frequency.value=1850;
    var d1=c.createDelay(1),d2=c.createDelay(1),f1=c.createGain(),f2=c.createGain();
    d1.delayTime.value=.23;d2.delayTime.value=.37;f1.gain.value=.28;f2.gain.value=.22;
    bus.connect(rvIn);rvIn.connect(rvLp);
    rvLp.connect(d1);d1.connect(music);d1.connect(f1);f1.connect(d2);
    rvLp.connect(d2);d2.connect(music);d2.connect(f2);f2.connect(d1);
    var fx=c.createGain();fx.gain.value=.75;fx.connect(master);
    var nb=c.createBuffer(1,c.sampleRate,c.sampleRate),nd=nb.getChannelData(0);for(var i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
    return {c:c,music:music,bus:bus,fx:fx,noise:nb,pl:{},plW:{}};
  }
  // 基本零件：一個音（可以滑音）、一段濾過的雜音
  function tone(o,d,t,f,type,a,v,dec,f2){
    var c=o.c,os=c.createOscillator(),g=c.createGain();os.type=type;os.frequency.setValueAtTime(f,t);
    if(f2)os.frequency.exponentialRampToValueAtTime(f2,t+a+dec);
    os.connect(g);g.connect(d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec);
    os.start(t);os.stop(t+a+dec+.05);
  }
  function noise(o,d,t,type,fq,q,a,v,dec,fq2){
    var c=o.c,s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=o.noise;s.loop=true;
    fl.type=type;fl.frequency.setValueAtTime(fq,t);if(fq2)fl.frequency.exponentialRampToValueAtTime(fq2,t+a+dec);fl.Q.value=q||1;
    s.connect(fl);fl.connect(g);g.connect(d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec);
    s.start(t,Math.random()*.5);s.stop(t+a+dec+.05);
  }
  // 撥弦（Karplus-Strong）：一般撥弦與溫柔尼龍木吉他（較柔的初始撥動）
  function ks(o,f,warm){
    var map=warm?o.plW:o.pl,k=Math.round(f*10);if(map[k])return map[k];
    var sr=o.c.sampleRate,n=Math.round(sr*(warm?1.7:1.4)),b=o.c.createBuffer(1,n,sr),d=b.getChannelData(0),p=Math.max(2,Math.round(sr/f)),w=new Float32Array(p),i,j=0,pk=0;
    for(i=0;i<p;i++)w[i]=Math.random()*2-1;
    var smooth=warm?3:1;
    for(var s=0;s<smooth;s++)for(i=1;i<p;i++)w[i]=(w[i]+w[i-1])*.5;
    var dec=(warm?.9972:.9965)-Math.min(.0035,f/260000);
    for(i=0;i<n;i++){var a=w[j],nx=w[(j+1)%p];w[j]=(a+nx)*.5*dec;d[i]=a;if(Math.abs(a)>pk)pk=Math.abs(a);j=(j+1)%p;}
    for(i=0;i<n;i++)d[i]/=pk||1;
    return map[k]=b;
  }
  // 樂器：(環境, 接到哪, 時間, 頻率, 長度秒, 音量)
  var INST={
    xylo:function(o,d,t,f,len,v){tone(o,d,t,f,'sine',.002,v,.28*Math.min(1.5,500/f+.5));tone(o,d,t,f*4,'sine',.001,v*.16,.06);},
    box:function(o,d,t,f,len,v){tone(o,d,t,f,'sine',.004,v,1.25);tone(o,d,t,f*2,'sine',.003,v*.2,.45);tone(o,d,t,f*3.01,'sine',.002,v*.06,.2);},
    bell:function(o,d,t,f,len,v){tone(o,d,t,f,'sine',.002,v,1.6);tone(o,d,t,f*2.76,'sine',.001,v*.25,.5);tone(o,d,t,f*5.4,'sine',.001,v*.1,.2);},
    pluck:function(o,d,t,f,len,v){
      var c=o.c,s=c.createBufferSource(),g=c.createGain(),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=Math.min(5000,f*6+800);
      s.buffer=ks(o,f,false);g.gain.value=v;s.connect(lp);lp.connect(g);g.connect(d);s.start(t);s.stop(t+1.4);
    },
    // 溫柔尼龍木吉他：柔化撥弦＋箱體溫暖共鳴
    guitar:function(o,d,t,f,len,v){
      var c=o.c,s=c.createBufferSource(),g=c.createGain(),lp=c.createBiquadFilter(),body=c.createBiquadFilter();
      lp.type='lowpass';lp.frequency.value=Math.min(3400,f*4.6+620);
      body.type='peaking';body.frequency.value=230;body.Q.value=1.2;body.gain.value=3.5;
      s.buffer=ks(o,f,true);
      var dur=Math.min(1.65,Math.max(.45,len*1.35));
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(v*.45,t+dur*.55);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      s.connect(lp);lp.connect(body);body.connect(g);g.connect(d);s.start(t);s.stop(t+dur+.06);
    },
    // 毛氈原聲鋼琴：溫暖基音＋柔和泛音＋柔焦低通
    piano:function(o,d,t,f,len,v){
      var c=o.c,g=c.createGain(),lp=c.createBiquadFilter();
      lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(3600,f*4.5+850),t);lp.frequency.exponentialRampToValueAtTime(Math.min(1600,f*2+350),t+Math.max(.35,len*1.2));
      lp.connect(g);g.connect(d);
      var o1=c.createOscillator(),o2=c.createOscillator(),o3=c.createOscillator(),g2=c.createGain(),g3=c.createGain();
      o1.type='triangle';o1.frequency.value=f;
      o2.type='sine';o2.frequency.value=f*2;g2.gain.value=.24;
      o3.type='sine';o3.frequency.value=f*3;g3.gain.value=.07;
      o1.connect(lp);o2.connect(g2);g2.connect(lp);o3.connect(g3);g3.connect(lp);
      var rel=Math.min(1.9,Math.max(.55,len*1.35));
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(v*.42,t+Math.max(.18,len*.7));g.gain.exponentialRampToValueAtTime(.0001,t+rel);
      o1.start(t);o2.start(t);o3.start(t);o1.stop(t+rel+.06);o2.stop(t+rel+.06);o3.stop(t+rel+.06);
    },
    // 暖電鋼琴（Rhodes 質感）：適合雨天與星空夜晚
    epiano:function(o,d,t,f,len,v){
      var c=o.c,g=c.createGain(),o1=c.createOscillator(),o2=c.createOscillator(),g2=c.createGain();
      o1.type='sine';o1.frequency.value=f;
      o2.type='sine';o2.frequency.value=f*3;
      g2.gain.setValueAtTime(v*.14,t);g2.gain.exponentialRampToValueAtTime(.0001,t+.22);
      o1.connect(g);o2.connect(g2);g2.connect(d);g.connect(d);
      var dur=Math.max(.55,len*1.3);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.016);g.gain.exponentialRampToValueAtTime(v*.5,t+dur*.5);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      o1.start(t);o2.start(t);o1.stop(t+dur+.06);o2.stop(t+.28);
    },
    // 童話豎琴：晶瑩微亮的撥弦泛音
    harp:function(o,d,t,f,len,v){
      var c=o.c,s=c.createBufferSource(),g=c.createGain(),lp=c.createBiquadFilter();
      lp.type='lowpass';lp.frequency.value=Math.min(4800,f*6+900);
      s.buffer=ks(o,f,true);
      var dur=1.55;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.75,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      s.connect(lp);lp.connect(g);g.connect(d);s.start(t);s.stop(t+dur+.05);
      tone(o,d,t,f*2,'sine',.005,v*.18,.65);
    },
    bass:function(o,d,t,f,len,v){
      var c=o.c,os=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();os.type='triangle';os.frequency.value=f;lp.type='lowpass';lp.frequency.value=620;
      os.connect(lp);lp.connect(g);g.connect(d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.016);g.gain.setTargetAtTime(v*.55,t+.06,.16);
      var e=t+Math.max(.1,len-.02);g.gain.setTargetAtTime(0,e,.07);os.start(t);os.stop(e+.35);
    },
    pad:function(o,d,t,f,len,v){
      var c=o.c,g=c.createGain(),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1200;lp.connect(g);g.connect(d);
      [-5,5].forEach(function(ct){var os=c.createOscillator();os.type='triangle';os.frequency.value=f;os.detune.value=ct;os.connect(lp);os.start(t);os.stop(t+len+1.1);});
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.45);g.gain.setTargetAtTime(0,t+len,.32);
    },
    // 田園長笛：帶一點柔氣聲與漸進抖音，像真人吹奏
    flute:function(o,d,t,f,len,v){
      var c=o.c,os=c.createOscillator(),os2=c.createOscillator(),g2=c.createGain(),lfo=c.createOscillator(),lg=c.createGain(),g=c.createGain();
      os.type='sine';os.frequency.value=f;
      os2.type='sine';os2.frequency.value=f*2;g2.gain.value=.14;
      lfo.frequency.value=5.2;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(f*.0055,t+Math.min(.25,len*.5));
      lfo.connect(lg);lg.connect(os.frequency);
      os.connect(g);os2.connect(g2);g2.connect(g);g.connect(d);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.08);g.gain.setTargetAtTime(v*.82,t+.14,.22);g.gain.setTargetAtTime(0,t+Math.max(.12,len-.04),.09);
      os.start(t);os2.start(t);lfo.start(t);os.stop(t+len+.55);os2.stop(t+len+.55);lfo.stop(t+len+.55);
      noise(o,d,t,'bandpass',Math.min(3600,f*1.8),3,.04,v*.09,Math.min(.28,len*.7));
    },
    lead:function(o,d,t,f,len,v){
      var c=o.c,os=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();os.type='square';os.frequency.value=f;lp.type='lowpass';lp.frequency.value=1800;
      os.connect(lp);lp.connect(g);g.connect(d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.setTargetAtTime(v*.5,t+.03,.08);
      var e=t+Math.max(.06,len-.02);g.gain.setTargetAtTime(0,e,.03);os.start(t);os.stop(e+.25);
    }
  };
  // 打擊：k 大鼓、s 小鼓、h 腳踏鈸、x 沙鈴、w 木魚、j 鈴鐺、b 柔刷、r 溫潤木擊
  var DR={
    k:function(o,d,t,v){tone(o,d,t,140,'sine',.002,v,.2,42);},
    s:function(o,d,t,v){noise(o,d,t,'bandpass',1900,.8,.001,v*.5,.13);tone(o,d,t,190,'triangle',.001,v*.35,.07,120);},
    h:function(o,d,t,v){noise(o,d,t,'highpass',7500,.7,.001,v*.28,.035);},
    x:function(o,d,t,v){noise(o,d,t,'bandpass',6200,1.2,.012,v*.24,.06);},
    w:function(o,d,t,v){tone(o,d,t,1150,'sine',.001,v*.45,.05,820);noise(o,d,t,'bandpass',2600,4,.001,v*.25,.025);},
    j:function(o,d,t,v){[2637,3136,3520].forEach(function(f,i){tone(o,d,t+i*.012,f,'sine',.001,v*.12,.25);});noise(o,d,t,'highpass',8000,.7,.005,v*.15,.12);},
    b:function(o,d,t,v){noise(o,d,t,'bandpass',4600,.9,.014,v*.18,.09);},
    r:function(o,d,t,v){tone(o,d,t,680,'triangle',.001,v*.28,.045,420);}
  };

  // 樂譜：一格一個八分音符；「.」休息、「-」延長前一個音、「C4+E4+G4」和弦、「|」只是方便看的小節線
  function rep(s,n){return Array(n+1).join(s+' | ');}
  var TR={
    // 冒險大廳《暖風小徑》：吉卜力／動森田園風，木吉他＋鋼琴＋長笛（G 大調，16 小節）
    lobby:{bpm:106,sw:.1,parts:[
      // 主旋律（A 段暖鋼琴、B 段接長笛與鋼琴合唱）
      {i:'piano',v:.34,n:
        'D5 . G5 A5 B5 - A5 G5 | A5 - F#5 . D5 - . . | G5 . A5 B5 D6 - B5 A5 | G5 - E5 . D5 - . . | '+
        'E5 . G5 A5 B5 - G5 . | D5 . G5 A5 B5 - A5 G5 | A5 - B5 . C6 - B5 A5 | A5 - - - . . . . | '+
        'E5 . G5 B5 C6 - B5 A5 | B5 - A5 G5 D5 - . . | G5 . B5 D6 E6 - D6 B5 | A5 - G5 E5 D5 - . . | '+
        'C5 . E5 G5 B5 - A5 G5 | D5 . G5 B5 D6 - B5 . | A5 . B5 C6 B5 - A5 F#5 | G5 - - - . . . .'},
      {i:'flute',v:.22,n:
        '. . . . . . . . | . . . . A5 - G5 F#5 | . . . . . . . . | . . . . B5 - A5 G5 | '+
        '. . . . . . . . | . . . . . . . . | C6 - B5 A5 G5 - E5 . | F#5 - A5 - D6 - . . | '+
        'E6 - - D6 C6 - B5 A5 | D6 - - B5 A5 - G5 . | B5 - D6 - E6 - D6 B5 | A5 - B5 - G5 - E5 . | '+
        'E6 - D6 C6 B5 - A5 G5 | B5 - D6 - G6 - D6 . | C6 - B5 A5 A5 - F#5 . | G5 - - - . . . .'},
      {i:'guitar',v:.24,strum:.02,n:
        'G3 D4 B4 G4 D4 B4 G4 D4 | F#3 D4 A4 F#4 D4 A4 F#4 D4 | E3 B3 G4 E4 B3 G4 E4 B3 | B2 F#3 D4 B3 F#3 D4 B3 F#3 | '+
        'C3 G3 E4 C4 G3 E4 C4 G3 | B2 G3 D4 B3 G3 D4 B3 G3 | A2 E3 C4 A3 E3 C4 A3 E3 | D3 A3 D4 F#4 A4 F#4 D4 A3 | '+
        'C3 G3 E4 B4 G4 E4 C4 G3 | D3 A3 F#4 A4 F#4 D4 A3 D3 | B2 F#3 D4 A4 F#4 D4 B3 F#3 | E3 B3 G4 B4 G4 E4 B3 E3 | '+
        'A2 E3 C4 G4 E4 C4 A3 E3 | B2 G3 D4 G4 D4 B3 G3 D3 | C3 G3 E4 G4 D3 A3 F#4 A4 | G3 D4 B4 D5 B4 G4 D4 .'},
      {i:'bass',v:.34,n:
        'G2 - - - D2 - - - | F#2 - - - D2 - - - | E2 - - - B2 - - - | B2 - - - F#2 - - - | '+
        'C2 - - - G2 - - - | B2 - - - G2 - - - | A2 - - - E2 - - - | D2 - - - A2 - D2 - | '+
        'C2 - - - G2 - - - | D2 - - - A2 - - - | B2 - - - F#2 - - - | E2 - - - B2 - - - | '+
        'A2 - - - E2 - - - | B2 - - - G2 - - - | C2 - - - D2 - - - | G2 - - - D2 - G2 -'},
      {d:1,v:.32,n:rep('. . b . r . b x',16)}
    ]},
    // 打地鼠：蹦蹦跳跳的木琴（F 大調）
    whack:{bpm:138,parts:[
      {i:'xylo',v:.42,n:'C5 F5 A5 F5 C6 . A5 . | G5 . E5 . C5 E5 G5 . | D5 F5 A5 F5 D6 . A5 . | Bb5 . A5 . G5 . E5 . | F5 A5 C6 A5 F6 . C6 . | E6 . D6 C6 G5 . E5 . | D6 . C6 Bb5 A5 . G5 . | F5 . A5 . F5 . . .'},
      {i:'bass',v:.5,n:'F2 . C3 . F2 . C3 . | C3 . G2 . C3 . G2 . | D3 . A2 . D3 . A2 . | Bb2 . F2 . C3 . G2 . | F2 . C3 . F2 . C3 . | C3 . G2 . C3 . G2 . | Bb2 . F2 . C3 . G2 . | F2 . C3 . F2 . . .'},
      {i:'pluck',v:.16,n:'. . A3+C4+F4 . . . A3+C4+F4 . | . . G3+C4+E4 . . . G3+C4+E4 . | . . A3+D4+F4 . . . A3+D4+F4 . | . . Bb3+D4+F4 . . . G3+C4+E4 . | . . A3+C4+F4 . . . A3+C4+F4 . | . . G3+C4+E4 . . . G3+C4+E4 . | . . Bb3+D4+F4 . . . G3+C4+E4 . | . . A3+C4+F4 . . . A3+C4+F4 .'},
      {d:1,v:.5,n:rep('k h w h k w w h',8)}
    ]},
    // 釣魚：慢慢的撥弦＋長笛（G 大調，有一點搖擺）
    fish:{bpm:88,sw:.16,parts:[
      {i:'pluck',v:.3,n:'G3 D4 G4 B4 D5 B4 G4 D4 | E3 B3 E4 G4 B4 G4 E4 B3 | C3 G3 C4 E4 G4 E4 C4 G3 | D3 A3 D4 F#4 A4 F#4 D4 A3 | G3 D4 G4 B4 D5 B4 G4 D4 | E3 B3 E4 G4 B4 G4 E4 B3 | C3 G3 C4 E4 D3 A3 D4 F#4 | G3 D4 G4 B4 D5 B4 G4 D4'},
      {i:'flute',v:.2,n:'B4 - - - D5 - - - | E5 - - - D5 - B4 - | C5 - - - E5 - G5 - | F#5 - - - A5 - - - | G5 - - - B5 - A5 G5 | E5 - - - G5 - - - | E5 - - - F#5 - D5 - | G5 - - - - - . .'},
      {i:'bass',v:.3,n:'G2 - - - - - - - | E2 - - - - - - - | C2 - - - - - - - | D2 - - - - - - - | G2 - - - - - - - | E2 - - - - - - - | C2 - - - D2 - - - | G2 - - - - - - -'},
      {d:1,v:.32,n:rep('. . x . . . x .',8)}
    ]},
    // 爬樓梯：一直往上跳的木琴（D 大調）
    climb:{bpm:128,parts:[
      {i:'xylo',v:.4,n:'D5 F#5 A5 D6 . A5 F#5 A5 | C#5 E5 A5 C#6 . A5 E5 A5 | B4 D5 F#5 B5 . F#5 D5 F#5 | G4 B4 D5 G5 . D5 B4 D5 | D5 F#5 A5 D6 . E6 F#6 . | E6 . C#6 . A5 . E5 . | G5 B5 D6 B5 A5 C#6 E6 C#6 | D6 . A5 . F#5 . D5 .'},
      {i:'bass',v:.45,n:'D3 . D3 . A2 . A2 . | A2 . A2 . E3 . E3 . | B2 . B2 . F#2 . F#2 . | G2 . G2 . D3 . D3 . | D3 . D3 . A2 . A2 . | A2 . A2 . E3 . E3 . | G2 . G2 . A2 . A2 . | D3 . A2 . D3 . . .'},
      {i:'box',v:.12,n:'. . D4+F#4+A4 . . . D4+F#4+A4 . | . . C#4+E4+A4 . . . C#4+E4+A4 . | . . B3+D4+F#4 . . . B3+D4+F#4 . | . . B3+D4+G4 . . . B3+D4+G4 . | . . D4+F#4+A4 . . . D4+F#4+A4 . | . . C#4+E4+A4 . . . C#4+E4+A4 . | . . B3+D4+G4 . . . C#4+E4+A4 . | . . D4+F#4+A4 . . . D4+F#4+A4 .'},
      {d:1,v:.42,n:rep('k . h . s . h h',8)}
    ]},
    // 疊疊樂：穩穩蓋上去的木琴（F 大調）
    tower:{bpm:116,parts:[
      {i:'xylo',v:.38,n:'F5 . A5 . C6 . A5 . | G5 . Bb5 . D6 . Bb5 . | A5 . C6 . F6 . C6 . | E6 . D6 . C6 . . . | F5 . A5 . C6 . D6 . | Bb5 . G5 . E5 . G5 . | A5 C6 F6 C6 G5 Bb5 E6 Bb5 | F6 . . . C6 . A5 .'},
      {i:'bass',v:.42,n:'F2 . . . C3 . . . | G2 . . . D3 . . . | F2 . . . C3 . . . | C3 . . . G2 . . . | F2 . . . C3 . . . | Bb2 . . . F2 . . . | F2 . . . C3 . . . | F2 . C3 . F2 . . .'},
      {i:'box',v:.11,n:'. . A4+C5+F5 . . . A4+C5+F5 . | . . Bb4+D5+G5 . . . Bb4+D5+G5 . | . . A4+C5+F5 . . . A4+C5+F5 . | . . G4+C5+E5 . . . G4+C5+E5 . | . . A4+C5+F5 . . . A4+C5+F5 . | . . Bb4+D5+F5 . . . Bb4+D5+F5 . | . . A4+C5+F5 . . . G4+C5+E5 . | . . A4+C5+F5 . . . A4+C5+F5 .'},
      {d:1,v:.4,n:rep('k . h . s . h .',8)}
    ]},
    // 小森林・白天《陽光田園》：溫柔木吉他＋毛氈鋼琴＋牧歌長笛（F 大調，16 小節）
    garden:{bpm:92,sw:.1,parts:[
      {i:'piano',v:.33,n:
        'A4 . C5 . F5 - E5 D5 | E5 - C5 . G4 - . . | A4 . C5 D5 F5 - G5 A5 | G5 - E5 . C5 - . . | '+
        'D5 . F5 . Bb5 - A5 G5 | A5 - F5 . C5 - . . | D5 . C5 Bb4 A4 - G4 F4 | G4 - - - . . . . | '+
        'D5 . F5 A5 Bb5 - A5 G5 | C6 - A5 . G5 - . . | A5 . G5 F5 E5 - D5 C5 | D5 - F5 . A5 - . . | '+
        'Bb5 - A5 G5 A5 - F5 D5 | C5 . F5 A5 G5 - E5 . | F5 . G5 A5 G5 - E5 C5 | F5 - - - . . . .'},
      {i:'flute',v:.21,n:
        '. . . . . . . . | . . . . G5 - A5 G5 | F5 - - - . . . . | . . . . E5 - D5 C5 | '+
        '. . . . . . . . | . . . . F5 - A5 . | G5 - F5 D5 C5 - D5 . | E5 - G5 - C6 - . . | '+
        'Bb5 - - A5 G5 - F5 D5 | E5 - G5 - C6 - A5 . | A5 - C6 - E6 - D6 C6 | D6 - A5 - F5 - . . | '+
        'D6 - C6 Bb5 A5 - F5 . | A5 - C6 - G5 - . . | F5 - A5 - G5 - E5 . | F5 - - - . . . .'},
      {i:'guitar',v:.24,strum:.022,n:
        'F3 C4 A4 F4 C4 A4 F4 C4 | E3 C4 G4 E4 C4 G4 E4 C4 | D3 A3 F4 D4 A3 F4 D4 A3 | A2 E3 C4 A3 E3 C4 A3 E3 | '+
        'Bb2 F3 D4 Bb3 F3 D4 Bb3 F3 | A2 F3 C4 A3 F3 C4 A3 F3 | G2 D3 Bb3 G3 D3 Bb3 G3 D3 | C3 G3 C4 E4 G4 E4 C4 G3 | '+
        'Bb2 F3 D4 A4 F4 D4 Bb3 F3 | C3 G3 E4 A4 G4 E4 C4 G3 | A2 E3 C4 G4 E4 C4 A3 E3 | D3 A3 F4 A4 F4 D4 A3 D3 | '+
        'G2 D3 Bb3 F4 D4 Bb3 G3 D3 | C3 G3 E4 Bb4 G4 E4 C4 G3 | F3 C4 A4 C5 C3 G3 E4 G4 | F3 C4 A4 C5 A4 F4 C4 .'},
      {i:'bass',v:.3,n:
        'F2 - - - C2 - - - | E2 - - - C2 - - - | D2 - - - A2 - - - | A2 - - - E2 - - - | '+
        'Bb2 - - - F2 - - - | A2 - - - F2 - - - | G2 - - - D2 - - - | C2 - - - G2 - C2 - | '+
        'Bb2 - - - F2 - - - | C2 - - - G2 - - - | A2 - - - E2 - - - | D2 - - - A2 - - - | '+
        'G2 - - - D2 - - - | C2 - - - G2 - - - | F2 - - - C2 - - - | F2 - - - C2 - F2 -'},
      {d:1,v:.22,n:rep('. . x . . . b .',16)}
    ]},
    // 小森林・傍晚《夕陽吉他》：金橘夕陽感尼龍吉他＋柔情長笛＋暖弦（D 大調，16 小節）
    garden_eve:{bpm:78,sw:.08,parts:[
      {i:'flute',v:.24,n:
        'F#5 - A5 - B5 - A5 F#5 | E5 - - - . . D5 E5 | F#5 - A5 - D6 - B5 A5 | F#5 - - - . . . . | '+
        'G5 - B5 - A5 - F#5 D5 | E5 - F#5 - D5 - . . | E5 - G5 - F#5 - E5 D5 | E5 - - - . . . . | '+
        'B5 - - A5 G5 - F#5 E5 | A5 - - F#5 D5 - . . | B5 - D6 - C#6 - A5 F#5 | B5 - - - . . . . | '+
        'G5 - A5 B5 A5 - F#5 D5 | E5 - G5 - F#5 - D5 . | E5 - F#5 G5 F#5 - E5 C#5 | D5 - - - . . . .'},
      {i:'piano',v:.24,n:
        'D4+F#4+A4 - - - . . A5 . | C#4+E4+A4 - - - . . . . | B3+D4+F#4 - - - . . F#5 . | A3+C#4+F#4 - - - . . . . | '+
        'G3+B3+D4 - - - . . B5 . | F#3+A3+D4 - - - . . . . | E3+G3+B3 - - - . . G5 . | A3+D4+E4 - - - A3+C#4+E4 - - - | '+
        'G3+B3+D4 - - - . . D6 . | A3+C#4+E4 - - - . . . . | F#3+A3+C#4 - - - . . A5 . | B3+D4+F#4 - - - . . . . | '+
        'E3+G3+B3 - - - . . B5 . | F#3+A3+D4 - - - . . . . | G3+B3+D4 - - - A3+C#4+E4 - - - | D4+F#4+A4 - - - . . . .'},
      {i:'guitar',v:.28,strum:.026,n:
        'D3 A3 F#4 A4 F#4 D4 A3 D3 | C#3 A3 E4 A4 E4 C#4 A3 C#3 | B2 F#3 D4 A4 F#4 D4 F#3 B2 | F#2 C#3 A3 E4 C#4 A3 C#3 F#2 | '+
        'G2 D3 B3 F#4 D4 B3 D3 G2 | F#2 D3 A3 D4 A3 F#3 D3 F#2 | E2 B2 G3 D4 B3 G3 B2 E2 | A2 E3 A3 D4 A2 E3 C#4 E4 | '+
        'G2 D3 B3 F#4 D4 B3 D3 G2 | A2 E3 C#4 F#4 E4 C#4 E3 A2 | F#2 C#3 A3 E4 C#4 A3 C#3 F#2 | B2 F#3 D4 A4 F#4 D4 F#3 B2 | '+
        'E2 B2 G3 D4 B3 G3 B2 E2 | F#2 D3 A3 D4 A3 F#3 D3 F#2 | G2 D3 B3 D4 A2 E3 C#4 E4 | D3 A3 F#4 A4 F#4 D4 A3 .'},
      {i:'pad',v:.11,n:
        'D4+F#4+A4 - - - - - - - | C#4+E4+A4 - - - - - - - | B3+D4+F#4 - - - - - - - | A3+C#4+F#4 - - - - - - - | '+
        'G3+B3+D4 - - - - - - - | F#3+A3+D4 - - - - - - - | E3+G3+B3 - - - - - - - | A3+D4+E4 - - - A3+C#4+E4 - - - | '+
        'G3+B3+D4 - - - - - - - | A3+C#4+E4 - - - - - - - | F#3+A3+C#4 - - - - - - - | B3+D4+F#4 - - - - - - - | '+
        'E3+G3+B3 - - - - - - - | F#3+A3+D4 - - - - - - - | G3+B3+D4 - - - A3+C#4+E4 - - - | D4+F#4+A4 - - - - - - -'},
      {i:'bass',v:.28,n:
        'D2 - - - - - - - | C#2 - - - - - - - | B2 - - - - - - - | F#2 - - - - - - - | '+
        'G2 - - - - - - - | F#2 - - - - - - - | E2 - - - - - - - | A2 - - - E2 - - - | '+
        'G2 - - - - - - - | A2 - - - - - - - | F#2 - - - - - - - | B2 - - - - - - - | '+
        'E2 - - - - - - - | F#2 - - - - - - - | G2 - - - A2 - - - | D2 - - - - - - -'}
    ]},
    // 小森林・夜晚《星空搖籃曲》：三拍子毛氈鋼琴＋八音盒＋豎琴（Eb 大調，3/4 拍 16 小節＝96 格）
    garden_night:{bpm:70,sw:0,parts:[
      {i:'piano',v:.3,n:
        'G4 . Bb4 . Eb5 - | D5 . Bb4 . F4 - | G4 . Bb4 . C5 - | Bb4 - - . . . | '+
        'Ab4 . C5 . Eb5 - | G4 . Bb4 . Eb5 - | F4 . Ab4 . C5 - | Bb4 - - . . . | '+
        'C5 . Eb5 . G5 - | F5 . D5 . Bb4 - | Bb4 . D5 . F5 - | Eb5 - - . . . | '+
        'Ab4 . C5 . Eb5 - | G4 . Bb4 . D5 - | F4 . G4 . Ab4 F4 | Eb4 - - . . .'},
      {i:'box',v:.22,n:
        '. . . . G5 . | F5 - . . . . | . . . . Eb5 . | D5 - . G5 - . | '+
        '. . . . Ab5 . | G5 - . . . . | . . . . F5 . | F5 - . Bb5 - . | '+
        'Eb6 - . C6 - . | D6 - . Bb5 - . | D6 - . B5 . . | G5 - . Eb5 - . | '+
        'C6 - . Ab5 - . | Bb5 - . G5 - . | Ab5 - . F5 - . | G5 - - . . .'},
      {i:'harp',v:.2,strum:.024,n:
        'Eb3 Bb3 G4 Eb4 Bb3 G3 | D3 Bb3 F4 D4 Bb3 F3 | C3 G3 Eb4 C4 G3 Eb3 | G2 D3 Bb3 G3 D3 Bb2 | '+
        'Ab2 Eb3 C4 Ab3 Eb3 C3 | G2 Eb3 Bb3 G3 Eb3 Bb2 | F2 C3 Ab3 F3 C3 Ab2 | Bb2 F3 D4 Bb3 F3 D3 | '+
        'Ab2 Eb3 C4 G4 Eb4 C4 | Bb2 F3 D4 G4 F4 D4 | G2 D3 Bb3 F4 D4 Bb3 | C3 G3 Eb4 G4 Eb4 C4 | '+
        'F2 C3 Ab3 Eb4 C4 Ab3 | Bb2 F3 D4 Ab4 F4 D4 | F2 C3 Ab3 Bb2 F3 D4 | Eb3 Bb3 G4 Bb4 G4 .'},
      {i:'pad',v:.12,n:
        'Eb4+G4+Bb4 - - - - - | D4+F4+Bb4 - - - - - | C4+Eb4+G4 - - - - - | D4+G4+Bb4 - - - - - | '+
        'C4+Eb4+Ab4 - - - - - | Eb4+G4+Bb4 - - - - - | C4+F4+Ab4 - - - - - | D4+F4+Bb4 - - - - - | '+
        'C4+Eb4+Ab4 - - - - - | D4+F4+Bb4 - - - - - | D4+G4+Bb4 - - - - - | C4+Eb4+G4 - - - - - | '+
        'C4+F4+Ab4 - - - - - | D4+F4+Bb4 - - - - - | C4+F4+Ab4 - - D4+F4+Bb4 - - | Eb4+G4+Bb4 - - - - -'},
      {i:'bass',v:.24,n:
        'Eb2 - - - - - | D2 - - - - - | C2 - - - - - | G2 - - - - - | '+
        'Ab2 - - - - - | G2 - - - - - | F2 - - - - - | Bb2 - - - - - | '+
        'Ab2 - - - - - | Bb2 - - - - - | G2 - - - - - | C2 - - - - - | '+
        'F2 - - - - - | Bb2 - - - - - | F2 - - Bb2 - - | Eb2 - - - - -'}
    ]},
    // 小森林・雨雪天《雨滴鋼琴》：毛氈鋼琴＋暖電鋼琴＋晶瑩雨滴八音盒（C 大調，16 小節）
    garden_rain:{bpm:74,sw:.06,parts:[
      {i:'piano',v:.32,n:
        'E5 . G5 . B5 - A5 G5 | G5 - E5 . D5 - . . | C5 . E5 G5 A5 - G5 E5 | D5 - - - . . . . | '+
        'C5 . E5 . A5 - G5 E5 | G5 - E5 . B4 - . . | A4 . C5 E5 G5 - E5 D5 | D5 - - - . . . . | '+
        'A5 . G5 E5 F5 - E5 C5 | G5 - E5 . D5 - . . | G5 . F5 E5 E5 - D5 C5 | A5 - - - . . . . | '+
        'F5 . A5 . G5 - E5 C5 | D5 . F5 A5 G5 - D5 . | E5 . D5 C5 D5 - B4 . | C5 - - - . . . .'},
      {i:'epiano',v:.18,strum:.028,n:
        'C4+E4+G4+B4 - - - . . . . | B3+E4+G4 - - - . . . . | A3+C4+E4+F4 - - - . . . . | B3+D4+G4 - - - . . . . | '+
        'A3+C4+E4+G4 - - - . . . . | B3+E4+G4 - - - . . . . | A3+C4+E4+F4 - - - . . . . | B3+D4+G4 - - - . . . . | '+
        'A3+C4+E4+F4 - - - . . . . | B3+D4+G4 - - - . . . . | B3+E4+G4 - - - . . . . | A3+C4+E4+G4 - - - . . . . | '+
        'A3+C4+D4+F4 - - - . . . . | B3+D4+F4+G4 - - - . . . . | A3+C4+E4+F4 - - - B3+D4+G4 - - - | C4+D4+E4+G4 - - - . . . .'},
      {i:'box',v:.17,n:
        '. G5 . C6 . E6 . . | . B5 . G5 . E5 . . | . A5 . C6 . E6 . . | . G5 . B5 . D6 . . | '+
        '. E6 . C6 . A5 . . | . B5 . G5 . E5 . . | . A5 . C6 . F6 . . | . G5 . D6 . B5 . . | '+
        '. C6 . F6 . E6 . . | . B5 . G5 . D6 . . | . B5 . E6 . G5 . . | . C6 . E6 . A5 . . | '+
        '. A5 . D6 . C6 . . | . G5 . B5 . D6 . . | . C6 . A5 . B5 . . | . G5 . C6 . E6 . .'},
      {i:'pad',v:.1,n:
        'C4+E4+G4 - - - - - - - | B3+E4+G4 - - - - - - - | C4+F4+A4 - - - - - - - | B3+D4+G4 - - - - - - - | '+
        'A3+C4+E4 - - - - - - - | B3+E4+G4 - - - - - - - | C4+F4+A4 - - - - - - - | B3+D4+G4 - - - - - - - | '+
        'C4+F4+A4 - - - - - - - | B3+D4+G4 - - - - - - - | B3+E4+G4 - - - - - - - | A3+C4+E4 - - - - - - - | '+
        'D4+F4+A4 - - - - - - - | B3+D4+G4 - - - - - - - | C4+F4+A4 - - - B3+D4+G4 - - - | C4+E4+G4 - - - - - - -'},
      {i:'bass',v:.26,n:
        'C2 - - - G2 - - - | E2 - - - B2 - - - | F2 - - - C2 - - - | G2 - - - D2 - - - | '+
        'A2 - - - E2 - - - | E2 - - - B2 - - - | F2 - - - C2 - - - | G2 - - - D2 - - - | '+
        'F2 - - - C2 - - - | G2 - - - D2 - - - | E2 - - - B2 - - - | A2 - - - E2 - - - | '+
        'D2 - - - A2 - - - | G2 - - - D2 - - - | F2 - - - G2 - - - | C2 - - - G2 - C2 -'}
    ]}
  };
  function parse(tr){
    if(tr.len)return;
    tr.len=0;
    tr.parts.forEach(function(p){
      var tk=p.n.split(/\s+/).filter(function(x){return x&&x!=='|';}),seq=[];
      tk.forEach(function(x,i){
        if(x==='.'||x==='-'){seq.push(null);if(x==='-')for(var j=i-1;j>=0;j--)if(seq[j]){seq[j].len++;break;}else if(tk[j]!=='-')break;return;}
        seq.push({n:p.d?x.split('+'):x.split('+').map(hz),len:1});
      });
      p.seq=seq;tr.len=Math.max(tr.len,seq.length);
    });
  }
  function playStep(o,tr,step,t,sd){
    var dest=o.bus||o.music,feel=(step%2)?0.88:1;
    tr.parts.forEach(function(p){var e=p.seq[step%p.seq.length];if(!e)return;
      if(p.d)e.n.forEach(function(k){DR[k]&&DR[k](o,o.music,t,p.v);});
      else{
        var st=p.strum||0,vol=p.v*(p.i==='guitar'||p.i==='harp'?feel:1);
        e.n.forEach(function(f,idx){if(f>0)INST[p.i](o,dest,t+idx*st,f,e.len*sd,vol);});
      }
    });
  }
  function pump(){
    if(!cur||!ctx)return;
    var tr=cur.tr,sd=60/tr.bpm/2,until=ctx.currentTime+.16;
    while(cur.next<until){playStep(out,tr,cur.step,cur.next+(cur.step%2?sd*(tr.sw||0):0),sd);cur.next+=sd;cur.step=(cur.step+1)%tr.len;}
  }
  var fadeT=0;
  function startTrack(name){
    clearTimeout(fadeT);fadeT=0;
    stopTrack(true);var tr=TR[name];if(!tr||!ctx)return;parse(tr);
    var t=ctx.currentTime;cur={name:name,tr:tr,step:0,next:t+.08};
    out.music.gain.cancelScheduledValues(t);out.music.gain.setValueAtTime(0,t);out.music.gain.linearRampToValueAtTime(MUSIC,t+.75);
    clearInterval(timer);timer=setInterval(pump,25);pump();
  }
  function stopTrack(now){
    clearTimeout(fadeT);fadeT=0;
    clearInterval(timer);timer=0;cur=null;
    if(ctx&&!now){var t=ctx.currentTime;out.music.gain.cancelScheduledValues(t);out.music.gain.setValueAtTime(out.music.gain.value,t);out.music.gain.linearRampToValueAtTime(0,t+.45);}
  }

  // 音效
  function arp(o,d,t,notes,gap,inst,v){notes.forEach(function(n,i){INST[inst](o,d,t+i*gap,hz(n),.2,v);});}
  var SFX={
    tap:function(o,d,t){tone(o,d,t,700,'sine',.001,.18,.05,900);},
    tick:function(o,d,t){INST.xylo(o,d,t,hz('A5'),.1,.5);},
    go:function(o,d,t){arp(o,d,t,['A5','E6'],.07,'xylo',.5);INST.box(o,d,t+.14,hz('A6'),.3,.3);},
    star:function(o,d,t,i){INST.box(o,d,t,hz(['E6','G6','C7'][i||0]),.3,.45);},
    // 花園的小鋼琴：一小段小星星
    piano:function(o,d,t){arp(o,d,t,['C5','C5','G5','G5','A5','A5','G5'],.28,'box',.42);},
    fanfare:function(o,d,t,s){
      if(!s)return arp(o,d,t,['E5','C5','G4'],.16,'xylo',.45);
      arp(o,d,t,s>=2?['C5','E5','G5','C6']:['C5','E5','G5'],.09,'xylo',.45);
      if(s>=3){arp(o,d,t+.4,['E6','G6','C7'],.06,'box',.25);['C5','E5','G5'].forEach(function(n){INST.box(o,d,t+.4,hz(n),.5,.2);});}
    },
    // 打地鼠
    pop:function(o,d,t){tone(o,d,t,420,'sine',.005,.1,.07,820);},
    bonk:function(o,d,t){tone(o,d,t,240,'triangle',.001,.55,.12,90);noise(o,d,t,'bandpass',900,1,.001,.35,.05);tone(o,d,t+.04,1300,'sine',.005,.16,.09,1900);},
    gold:function(o,d,t){SFX.bonk(o,d,t);arp(o,d,t+.05,['C6','E6','G6','C7'],.05,'xylo',.35);},
    ouch:function(o,d,t){tone(o,d,t,330,'square',.002,.12,.3,95);tone(o,d,t,165,'triangle',.002,.3,.3,60);},
    swish:function(o,d,t){noise(o,d,t,'bandpass',900,1.2,.02,.12,.1,3000);},
    // 釣魚
    plop:function(o,d,t){tone(o,d,t,720,'sine',.002,.4,.13,170);noise(o,d,t,'lowpass',900,1,.001,.18,.09);},
    bite:function(o,d,t){noise(o,d,t,'bandpass',1500,.7,.002,.45,.25);tone(o,d,t,1250,'triangle',.001,.25,.1);tone(o,d,t+.1,1650,'triangle',.001,.25,.12);},
    click:function(o,d,t){noise(o,d,t,'highpass',3200,1,.001,.14,.012);},
    catch:function(o,d,t){noise(o,d,t,'bandpass',1400,.7,.002,.3,.2);arp(o,d,t+.05,['G5','B5','D6','G6'],.07,'xylo',.42);},
    boot:function(o,d,t){tone(o,d,t,320,'triangle',.002,.4,.25,150);tone(o,d,t+.28,260,'triangle',.002,.35,.3,110);},
    escape:function(o,d,t){tone(o,d,t,620,'sine',.01,.25,.45,190);},
    treasure:function(o,d,t){arp(o,d,t,['E6','G6','B6','E7'],.06,'box',.3);},
    // 爬樓梯、釣魚共用
    coin:function(o,d,t){tone(o,d,t,988,'triangle',.001,.3,.05);tone(o,d,t+.055,1319,'triangle',.001,.3,.18);},
    fishup:function(o,d,t){arp(o,d,t,['C6','E6','G6','C7'],.045,'xylo',.38);},
    bump:function(o,d,t){noise(o,d,t,'lowpass',1300,1,.001,.5,.25,200);tone(o,d,t,140,'sine',.001,.5,.25,45);},
    crash:function(o,d,t){SFX.bump(o,d,t);noise(o,d,t+.12,'bandpass',2500,1,.002,.25,.4,900);tone(o,d,t+.2,520,'triangle',.01,.18,.6,130);},
    // 爬樓梯：踩台階彈一下、彈簧、雪階塌掉、掉下去
    hop:function(o,d,t){tone(o,d,t,380,'sine',.003,.18,.12,720);},
    boing:function(o,d,t){tone(o,d,t,220,'triangle',.004,.35,.38,1200);tone(o,d,t+.02,440,'sine',.004,.12,.3,1700);},
    crack:function(o,d,t){noise(o,d,t,'bandpass',1400,.7,.002,.4,.18,500);tone(o,d,t,160,'triangle',.001,.2,.1,90);},
    fall:function(o,d,t){tone(o,d,t,900,'sine',.01,.22,.9,150);},
    // 疊疊樂：放開、落地、完美、掉下去、進到新的地方
    drop:function(o,d,t){noise(o,d,t,'bandpass',600,1,.02,.16,.18,1600);},
    thud:function(o,d,t){tone(o,d,t,120,'sine',.001,.45,.16,55);noise(o,d,t,'lowpass',500,1,.001,.25,.08);},
    perfect:function(o,d,t,n){SFX.thud(o,d,t);arp(o,d,t+.03,n>=3?['E6','G6','C7','E7']:['E6','G6','C7'],.05,'box',.3);},
    topple:function(o,d,t){tone(o,d,t,500,'triangle',.01,.25,.6,120);noise(o,d,t+.4,'lowpass',900,1,.001,.4,.3,200);},
    zone:function(o,d,t){arp(o,d,t,['C5','E5','G5','C6','E6'],.08,'xylo',.4);['C5','E5','G5'].forEach(function(n){INST.box(o,d,t+.45,hz(n),.6,.2);});},
    // 小森林：澆水（水聲＋水滴）、種下去、長大、另一半做了什麼
    water:function(o,d,t){noise(o,d,t,'bandpass',2200,1.4,.03,.13,.32,900);[0,.1,.21].forEach(function(dt,i){tone(o,d,t+.06+dt,1250+i*240,'sine',.002,.11,.08,650);});},
    plant:function(o,d,t){SFX.plop(o,d,t);arp(o,d,t+.08,['G5','C6'],.07,'box',.3);},
    grow:function(o,d,t){arp(o,d,t,['C5','E5','G5','C6','E6'],.06,'box',.32);},
    chime:function(o,d,t){INST.bell(o,d,t,hz('E6'),.3,.2);INST.bell(o,d,t+.12,hz('A6'),.3,.16);},
    // 小鳥：三聲啾啾
    chirp:function(o,d,t){tone(o,d,t,3000,'sine',.004,.12,.07,4300);tone(o,d,t+.11,3500,'sine',.004,.1,.06,2700);tone(o,d,t+.21,3300,'sine',.004,.09,.06,4100);}
  };

  /* ── 環境音（小森林）：鳥叫、蟬、蟋蟀、營火劈啪、雨聲；amb({birds:0~1,…}) 設定每一種多大聲，0 就不出聲 ──
     一閃一閃的（鳥、蟋蟀、劈啪）每 0.25 秒隨機排幾個；一直響的（雨、蟬、火的低鳴）用一段雜音慢慢調大小聲 */
  var AMB={birds:0,cicada:0,crickets:0,fire:0,rain:0,ocean:0,gull:0},ambIv=0,ambBus=null,loops={};
  function ambAny(){for(var k in AMB)if(AMB[k]>0)return true;return false;}
  function ambStart(){if(ambIv||!ctx||!out)return;ambBus=ctx.createGain();ambBus.gain.value=.9;ambBus.connect(out.fx);ambIv=setInterval(ambTick,250);}
  function loopNoise(key,type,fq,q,lvl){
    var L=loops[key];
    if(!L){if(lvl<=0)return;var sr=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();sr.buffer=out.noise;sr.loop=true;f.type=type;f.frequency.value=fq;f.Q.value=q;g.gain.value=0;sr.connect(f);f.connect(g);g.connect(ambBus);sr.start();L=loops[key]={s:sr,f:f,g:g};}
    L.g.gain.setTargetAtTime(Math.max(0,lvl),ctx.currentTime,.6);
  }
  function ambTick(){
    if(!ctx||ctx.state!=='running')return;
    var live=on()&&!document.hidden,t=ctx.currentTime+.02,o=out,d=ambBus,A=live?AMB:{birds:0,cicada:0,crickets:0,fire:0,rain:0,ocean:0,gull:0};
    if(A.birds>0&&Math.random()<.11*A.birds){var f=2600+Math.random()*1600,v=.05*A.birds;tone(o,d,t,f,'sine',.004,v,.06,f*1.35);if(Math.random()<.6)tone(o,d,t+.1,f*1.1,'sine',.004,v*.8,.05,f*.8);if(Math.random()<.4)tone(o,d,t+.19,f*1.2,'sine',.004,v*.7,.05,f*1.4);}
    if(A.gull>0&&Math.random()<.045*A.gull){var gf=1350+Math.random()*380,gv=.04*A.gull;tone(o,d,t,gf,'sine',.03,gv,.22,gf*.76);if(Math.random()<.55)tone(o,d,t+.24,gf*1.08,'sine',.03,gv*.75,.2,gf*.8);}
    if(A.crickets>0&&Math.random()<.65){var cf=4300+Math.random()*500,cv=.016*A.crickets,n=3+Math.floor(Math.random()*3),t0=t+Math.random()*.1;for(var i=0;i<n;i++)tone(o,d,t0+i*.045,cf,'sine',.003,cv,.025);}
    if(A.fire>0){var kk=Math.floor(Math.random()*4*A.fire+.3);for(var j=0;j<kk;j++)noise(o,d,t+Math.random()*.24,'highpass',1800+Math.random()*2500,1,.002,.05*A.fire,.02+Math.random()*.03);}
    if(A.rain>0&&Math.random()<.5*A.rain)tone(o,d,t+Math.random()*.2,1800+Math.random()*1200,'sine',.001,.012*A.rain,.03,900);
    loopNoise('fire','lowpass',380,.7,.035*A.fire);
    loopNoise('rain','bandpass',1400,.4,.11*A.rain);
    loopNoise('cicada','bandpass',5200,6,.028*A.cicada);if(loops.cicada)loops.cicada.f.frequency.setTargetAtTime(5000+Math.sin(t*2.7)*450,t,.1);
    var wave=.55+.45*Math.sin(t*.85);
    loopNoise('ocean','lowpass',460,.6,.075*A.ocean*wave);if(loops.ocean)loops.ocean.f.frequency.setTargetAtTime(340+wave*380,t,.35);
  }

  // 第一次點畫面才開聲音（iPhone 規定）
  function ensure(){
    if(!on())return;
    if(!ctx){
      try{if(navigator.audioSession)navigator.audioSession.type='ambient';}catch(e){}
      var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      try{ctx=new AC();}catch(e){return;}out=chain(ctx);
      // resume 是非同步的：真的開始跑了才放配樂
      ctx.onstatechange=function(){if(ctx.state==='running'&&want&&!cur&&on())startTrack(want);};
    }
    if(ctx.state!=='running')ctx.resume();
    if(want&&!cur)startTrack(want);
    if(ambAny())ambStart();
  }
  ['pointerdown','pointerup','touchend','click','keydown'].forEach(function(ev){addEventListener(ev,ensure,true);});
  document.addEventListener('visibilitychange',function(){if(!ctx)return;if(document.hidden)ctx.suspend();else if(on())ctx.resume();});

  // 工具列上的 🔊／🔇
  function paint(){var b=document.querySelector('.g-snd');if(b){var v=on();b.textContent=v?'🔊':'🔇';b.classList.toggle('off',!v);b.setAttribute('aria-label',v?'關掉聲音':'打開聲音');}}
  function button(){
    var bar=document.querySelector('.g-bar');if(!bar||bar.querySelector('.g-snd'))return;
    var b=document.createElement('button');b.className='g-snd';b.type='button';
    var t=bar.querySelector('.g-title');if(t&&t.nextSibling)bar.insertBefore(b,t.nextSibling);else bar.appendChild(b);
    b.addEventListener('click',function(){var v=!on();setOn(v);paint();if(v){ensure();if(ctx&&ctx.state==='running'){if(want&&!cur)startTrack(want);SFX.tap(out,out.fx,ctx.currentTime);}}else stopTrack();});
    paint();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',button);else button();

  // 預覽用：在離線環境把一段配樂（或一串音效）算成聲音
  function render(name,sec,fxList){
    var sr=32000,oc=new OfflineAudioContext(1,Math.round(sr*sec),sr),o=chain(oc);
    if(name){var tr=TR[name];parse(tr);var sd=60/tr.bpm/2,t=.1,s=0;while(t<sec-.5){playStep(o,tr,s,t+(s%2?sd*(tr.sw||0):0),sd);t+=sd;s=(s+1)%tr.len;}o.music.gain.setValueAtTime(MUSIC,sec-1.2);o.music.gain.linearRampToValueAtTime(0,sec-.2);}
    (fxList||[]).forEach(function(x){SFX[x[1]](o,o.fx,x[0],x[2]);});
    return oc.startRendering();
  }

  return {
    music:function(name){
      var same=want===name;want=name||null;
      if(!name)return stopTrack();
      if(!ctx||!on())return;
      if(cur&&cur.name===name&&same)return;
      if(ctx.state!=='running')return ctx.resume();
      if(cur&&cur.name!==name){stopTrack();fadeT=setTimeout(function(){if(want===name&&on())startTrack(name);},480);}
      else startTrack(name);
    },
    stop:function(){want=null;stopTrack();},
    amb:function(o){for(var k in AMB)AMB[k]=o&&o[k]>0?Math.min(1,o[k]):0;if(ctx&&ambAny())ambStart();},ambLevels:function(){var o={};for(var k in AMB)o[k]=AMB[k];return o;},
    sfx:function(name,arg){if(!ctx||!on()||ctx.state!=='running'||!SFX[name])return;SFX[name](out,out.fx,ctx.currentTime+.005,arg);},
    on:on,render:render,tracks:TR
  };
})();
