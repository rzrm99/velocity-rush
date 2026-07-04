(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const canvas = $('#game'), ctx = canvas.getContext('2d');
  const preview = $('#carPreview'), pctx = preview.getContext('2d');
  const screens = $$('.screen');
  const cars = [
    {name:'PHANTOM GT',desc:'Balanced / precision',color:'#d7ff3f',accent:'#111722',speed:7.2,accel:.145,grip:.91},
    {name:'CRIMSON R',desc:'Fast / demanding',color:'#ff3158',accent:'#250910',speed:8.1,accel:.13,grip:.875},
    {name:'VOLT RS',desc:'Agile / electric',color:'#2ee9ff',accent:'#071c25',speed:6.8,accel:.175,grip:.94}
  ];
  const levels = [
    {name:'NEON DOCKS',sub:'Midnight / Easy',laps:2,road:1650,curve:.00046,bg:['#081321','#102439'],roadColor:'#252b36',edge:'#2ee9ff',traffic:3},
    {name:'EMBER CANYON',sub:'Sunset / Medium',laps:3,road:1950,curve:.0007,bg:['#241314','#713624'],roadColor:'#372d2b',edge:'#ff7448',traffic:4},
    {name:'FROSTLINE PASS',sub:'Blizzard / Hard',laps:3,road:2250,curve:.00088,bg:['#111b29','#526b82'],roadColor:'#303b49',edge:'#cbeaff',traffic:5}
  ];
  let selectedCar=0, selectedLevel=0, unlocked=0, state='menu', paused=false, last=0, elapsed=0, bestLap=Infinity, lapStart=0, countdown=0;
  let keys={}, player={}, rivals=[], particles=[], scenery=[], audio=null;

  function resize(){canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)}
  addEventListener('resize',resize); resize();
  function show(id){screens.forEach(s=>s.classList.remove('active')); if(id) $('#'+id).classList.add('active')}
  function renderCards(){
    $('#levelCards').innerHTML=levels.map((l,i)=>`<article class="level-card ${i===selectedLevel?'selected':''} ${i>unlocked?'locked':''}" data-level="${i}"><div class="art"><div class="road-art"></div></div>${i>unlocked?'<span class="lock">LOCKED</span>':''}<div class="level-info"><span>0${i+1} / ${i===0?'SPRINT':i===1?'TECHNICAL':'ELITE'}</span><h3>${l.name}</h3><small>${l.sub} · ${l.laps} LAPS</small></div></article>`).join('');
    $('#carCards').innerHTML=cars.map((c,i)=>`<article class="car-card ${i===selectedCar?'selected':''}" data-car="${i}"><h3>${c.name}</h3><p>${c.desc}</p><div class="mini-stats">${[0,1,2,3,4].map(n=>`<i class="${n<Math.round(c.speed/2)?'on':''}"></i>`).join('')}</div></article>`).join('');
    $('#selectedCarName').textContent=cars[selectedCar].name;
    $$('[data-level]').forEach(el=>el.onclick=()=>{const i=+el.dataset.level;if(i<=unlocked){selectedLevel=i;renderCards()}});
    $$('[data-car]').forEach(el=>el.onclick=()=>{selectedCar=+el.dataset.car;renderCards();drawPreview()});
  }
  function drawCar(g,x,y,angle,c,scale=1,playerCar=false){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
    g.shadowBlur=playerCar?20:8;g.shadowColor=c.color;
    g.fillStyle='#05070a';g.fillRect(-17,-34,6,13);g.fillRect(11,-34,6,13);g.fillRect(-17,21,6,13);g.fillRect(11,21,6,13);
    g.fillStyle=c.color;g.beginPath();g.roundRect(-15,-32,30,64,9);g.fill();
    g.fillStyle=c.accent;g.beginPath();g.roundRect(-11,-17,22,34,6);g.fill();
    g.fillStyle='#9deaff';g.globalAlpha=.8;g.fillRect(-9,-15,18,9);g.globalAlpha=1;
    g.fillStyle='#fff';g.fillRect(-10,-30,7,3);g.fillRect(3,-30,7,3);g.fillStyle='#ff183f';g.fillRect(-10,28,7,3);g.fillRect(3,28,7,3);
    g.fillStyle=c.color;g.fillRect(-20,23,40,5);g.restore();
  }
  function drawPreview(){
    const w=preview.width,h=preview.height;pctx.clearRect(0,0,w,h);
    const grad=pctx.createRadialGradient(w/2,h*.65,10,w/2,h*.65,260);grad.addColorStop(0,'rgba(215,255,63,.18)');grad.addColorStop(1,'transparent');pctx.fillStyle=grad;pctx.fillRect(0,0,w,h);
    pctx.save();pctx.translate(w/2,h/2+10);pctx.scale(2.2,1.2);pctx.rotate(-Math.PI/2);drawCar(pctx,0,0,0,cars[selectedCar],1.6,true);pctx.restore();
  }
  function resetRace(){
    const L=levels[selectedLevel]; player={x:0,y:0,speed:0,angle:0,distance:0,lap:1,nitro:100,finished:false,place:1};elapsed=0;lapStart=0;bestLap=Infinity;countdown=3.8;particles=[];
    rivals=Array.from({length:3},(_,i)=>({x:(i-1)*45,y:90+i*65,speed:4.8+Math.random()*.8,distance:-90-i*65,color:['#ff3158','#f7b731','#9b74ff'][i],lane:(i-1)*.28}));
    scenery=Array.from({length:50},(_,i)=>({z:i*110+Math.random()*70,side:Math.random()<.5?-1:1,type:Math.random()}));
    $('#trackName').textContent=L.name;$('#lap').textContent=`LAP 1 / ${L.laps}`;$('#hud').classList.remove('hidden');$('#mobileControls').classList.add('show');show(null);state='race';paused=false;
  }
  function startRace(){ensureAudio();resetRace()}
  function ensureAudio(){if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)()}
  function blip(freq=440,dur=.08){if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type='square';o.frequency.value=freq;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+dur);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+dur)}
  function roadCenter(z){const L=levels[selectedLevel];return Math.sin((player.distance+z)*L.curve)*110+Math.sin((player.distance+z)*L.curve*.37)*55}
  function update(dt){
    if(state!=='race'||paused)return;const L=levels[selectedLevel],C=cars[selectedCar];
    if(countdown>0){countdown-=dt;$('#countdown').textContent=countdown>1?Math.ceil(countdown):countdown>0?'GO!':'';return}else $('#countdown').textContent='';
    elapsed+=dt; const gas=keys.up||keys.w, brake=keys.down||keys.s, left=keys.left||keys.a, right=keys.right||keys.d, drift=keys[' '];
    if(gas)player.speed+=C.accel*dt*60;else player.speed-=.055*dt*60;if(brake)player.speed-=.18*dt*60;player.speed=Math.max(-1.5,Math.min(C.speed,player.speed));
    const steer=(right?1:0)-(left?1:0);player.x+=steer*(2.1+Math.abs(player.speed)*.35)*dt*60*(drift?1.35:1);player.angle+=(steer*.045-player.angle*.12)*dt*60;
    const center=roadCenter(0), off=Math.abs(player.x-center);if(off>innerWidth*.34){player.speed*=Math.pow(.94,dt*60);if(Math.random()<.3)particles.push({x:player.x-center,y:0,life:1})}
    player.distance+=player.speed*dt*22;
    rivals.forEach((r,i)=>{r.distance+=r.speed*dt*22*(1+Math.sin(elapsed+i)*.035);r.x=roadCenter(r.distance-player.distance)+r.lane*innerWidth*.22;const dy=(r.distance-player.distance);if(Math.abs(dy)<45&&Math.abs(r.x-player.x)<35){player.speed*=.94;r.speed*=.98}});
    player.place=1+rivals.filter(r=>r.distance>player.distance).length;
    const lap=Math.floor(Math.max(0,player.distance)/L.road)+1;if(lap>player.lap){bestLap=Math.min(bestLap,elapsed-lapStart);lapStart=elapsed;player.lap=lap;blip(900,.15);flash(`LAP ${Math.min(lap,L.laps)} / ${L.laps}`)}
    if(player.distance>=L.road*L.laps&&!player.finished){player.finished=true;finishRace()}
    particles.forEach(p=>p.life-=dt);particles=particles.filter(p=>p.life>0);
    $('#speed').textContent=String(Math.max(0,Math.round(player.speed*34))).padStart(3,'0');$('#position').textContent=player.place;$('#lap').textContent=`LAP ${Math.min(player.lap,L.laps)} / ${L.laps}`;$('#boostFill').style.width=player.nitro+'%';
  }
  function flash(t){$('#message').textContent=t;setTimeout(()=>$('#message').textContent='',1100)}
  function finishRace(){state='result';$('#hud').classList.add('hidden');$('#mobileControls').classList.remove('show');unlocked=Math.max(unlocked,Math.min(levels.length-1,selectedLevel+1));const pos=player.place;$('#resultTitle').textContent=pos===1?'PODIUM FINISH':pos===2?'PHOTO FINISH':'RACE COMPLETE';$('#trophy').textContent=pos;$('#resultTime').textContent=formatTime(elapsed);$('#bestLap').textContent=formatTime(bestLap===Infinity?elapsed:bestLap);$('#nextBtn').style.display=selectedLevel<levels.length-1?'block':'none';show('results');renderCards();blip(1100,.3)}
  function formatTime(t){const m=Math.floor(t/60),s=Math.floor(t%60),cs=Math.floor(t%1*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(cs).padStart(2,'0')}`}
  function project(z){const horizon=innerHeight*.32,depth=Math.max(0,1-z/(innerHeight*1.25));return {y:horizon+(1-depth)*innerHeight*.77,scale:.22+(1-depth)*1.05}}
  function draw(){
    const w=innerWidth,h=innerHeight,L=levels[selectedLevel];ctx.clearRect(0,0,w,h);
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,L.bg[0]);sky.addColorStop(.6,L.bg[1]);sky.addColorStop(1,'#080b10');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    // skyline / mountains
    ctx.fillStyle='rgba(4,7,12,.6)';ctx.beginPath();ctx.moveTo(0,h*.35);for(let x=0;x<=w;x+=60)ctx.lineTo(x,h*.23+Math.sin(x*.017+selectedLevel)*60+Math.random()*3);ctx.lineTo(w,h*.5);ctx.lineTo(0,h*.5);ctx.fill();
    const horizon=h*.3,segments=38,segH=(h-horizon)/segments;
    for(let i=segments-1;i>=0;i--){const z=i*34,p=project(z),p2=project(z+34),c1=roadCenter(z)-roadCenter(0),c2=roadCenter(z+34)-roadCenter(0),rw1=w*.39*p.scale,rw2=w*.39*p2.scale;
      ctx.fillStyle=i%2?'rgba(10,15,18,.9)':'rgba(15,22,24,.9)';ctx.beginPath();ctx.moveTo(0,p.y);ctx.lineTo(w,p.y);ctx.lineTo(w,p2.y);ctx.lineTo(0,p2.y);ctx.fill();
      ctx.fillStyle=L.edge;ctx.beginPath();ctx.moveTo(w/2+c1-rw1-10*p.scale,p.y);ctx.lineTo(w/2+c1+rw1+10*p.scale,p.y);ctx.lineTo(w/2+c2+rw2+10*p2.scale,p2.y);ctx.lineTo(w/2+c2-rw2-10*p2.scale,p2.y);ctx.fill();
      ctx.fillStyle=L.roadColor;ctx.beginPath();ctx.moveTo(w/2+c1-rw1,p.y);ctx.lineTo(w/2+c1+rw1,p.y);ctx.lineTo(w/2+c2+rw2,p2.y);ctx.lineTo(w/2+c2-rw2,p2.y);ctx.fill();
      if(i%4<2){ctx.fillStyle='rgba(255,255,255,.5)';const lw=3*p.scale;ctx.beginPath();ctx.moveTo(w/2+c1-lw,p.y);ctx.lineTo(w/2+c1+lw,p.y);ctx.lineTo(w/2+c2+lw,p2.y);ctx.lineTo(w/2+c2-lw,p2.y);ctx.fill()}
    }
    // rivals
    rivals.slice().sort((a,b)=>b.distance-a.distance).forEach(r=>{const rel=r.distance-player.distance;if(rel>-30&&rel<800){const p=project(rel),car={color:r.color,accent:'#14151b'};drawCar(ctx,w/2+r.x-player.x*p.scale,p.y,0,car,p.scale)}});
    particles.forEach(p=>{ctx.fillStyle=`rgba(190,170,130,${p.life*.4})`;ctx.beginPath();ctx.arc(w/2+p.x,h*.82,30*(1-p.life),0,7);ctx.fill()});
    drawCar(ctx,w/2,h*.82,player.angle,cars[selectedCar],1.12,true);
    // speed lines
    if(player.speed>5)for(let i=0;i<12;i++){const x=(i*191+elapsed*200)%w;ctx.strokeStyle='rgba(255,255,255,.12)';ctx.beginPath();ctx.moveTo(x,h*.65);ctx.lineTo(x+(x-w/2)*.08,h);ctx.stroke()}
  }
  function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
  addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key==='Escape'&&state==='race')togglePause();if(e.key.toLowerCase()==='r'&&state==='race')resetRace()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  $$('[data-key]').forEach(b=>{const k=b.dataset.key;['pointerdown','touchstart'].forEach(ev=>b.addEventListener(ev,e=>{e.preventDefault();keys[k]=true}));['pointerup','pointercancel','touchend'].forEach(ev=>b.addEventListener(ev,e=>{e.preventDefault();keys[k]=false}))});
  function togglePause(force){paused=force??!paused;if(paused)show('pause');else show(null)}
  $('#playBtn').onclick=()=>{renderCards();show('select')};$('#garageBtn').onclick=()=>{renderCards();drawPreview();show('garage')};$$('[data-back]').forEach(b=>b.onclick=()=>show('menu'));$('#garageDone').onclick=()=>show('menu');$('#raceBtn').onclick=startRace;$('#pauseBtn').onclick=()=>togglePause(true);$('#resumeBtn').onclick=()=>togglePause(false);$('#restartBtn').onclick=resetRace;$('#quitBtn').onclick=()=>{$('#hud').classList.add('hidden');$('#mobileControls').classList.remove('show');state='menu';show('menu')};$('#resultMenuBtn').onclick=()=>{state='menu';show('menu')};$('#nextBtn').onclick=()=>{selectedLevel=Math.min(levels.length-1,selectedLevel+1);startRace()};
  renderCards();drawPreview();draw();
})();
