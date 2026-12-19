// Координаты всех эффектов — CSS-пиксели относительно окна.
(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = matchMedia('(pointer:coarse), (max-width:760px)');
  let lastHit=-Infinity,lastPaint=-Infinity;
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const unit = n => Math.max(0, Math.min(1, n));
  const sparks = [], cinders = [], clouds = [];
  let canvas, ctx, width, height, density, frame = 0;
  let torch, mist, glow, ice, wipe, finger;

  function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }

  function size() {
    width = innerWidth;
    height = innerHeight;
    density = Math.min(devicePixelRatio || 1, lite.matches?1.15:2, Math.sqrt((lite.matches?640000:3200000) / (width * height)));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    wipe = finger = null;
  }

  function start() {
    if (motion.matches || document.hidden) return false;
    if (!canvas) {
      canvas = surface(1, 1);
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;pointer-events:none;z-index:10002';
      ctx = canvas.getContext('2d');
      if (!ctx) { canvas = null; return false; }
      document.body.appendChild(canvas);
      size();
    }
    if (!frame) frame = requestAnimationFrame(draw);
    return true;
  }

  // Общая таблица шума для неоднородной плотности дыма и кристаллов.
  const grain = Float32Array.from({ length: 128 * 128 }, () => Math.random());
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const a = i & 127, b = (i + 1) & 127;
    const p = (j & 127) * 128, q = ((j + 1) & 127) * 128;
    return (grain[p+a] * (1-u) + grain[p+b] * u) * (1-v)
         + (grain[q+a] * (1-u) + grain[q+b] * u) * v;
  }

  function cloudTexture(steam) {
    const tile = surface(112, 112);
    const g = tile.getContext('2d');
    const pixels = g.createImageData(112, 112);
    const rgba = pixels.data;
    for (let y = 0, i = 0; y < 112; y++) {
      for (let x = 0; x < 112; x++, i += 4) {
        const weight = unit(1 - ((x-56)**2 + (y-56)**2) / 3100);
        const n = .56 * noise(x/27,y/27) + .29 * noise(x/11,y/11) + .15 * noise(x/4,y/4);
        const tone = steam ? 224 : 112 + n*101;
        rgba[i] = tone; rgba[i+1] = tone+12; rgba[i+2] = tone+21;
        rgba[i+3] = 255 * weight ** 2 * unit((n-.28)*2.5);
      }
    }
    g.putImageData(pixels, 0, 0);
    return tile;
  }

  function puff(x, y, born, breath) {
    if (clouds.length >= (lite.matches?16:50)) return;
    if (!mist) mist = [cloudTexture(false), cloudTexture(true)];
    clouds.push({
      x, y, born, breath, span: random(.95, 1.65), drift: random(-12, 12),
      lift: random(38, 77), radius: random(36, 71), turn: random(-3, 3)
    });
  }

  function steam(x, y) {
    if (!start()) return;
    const now = performance.now();
    for (let i = 0; i < (lite.matches?5:10); i++) puff(x, y, now + i*46, true);
  }

  function drawCloud(p, t) {
    const f = t/p.span;
    const travel = p.breath ? -85 * (1 - Math.exp(-2.2*t)) : 8*t;
    const r = 9 + p.radius * f;
    ctx.save();
    ctx.translate(p.x + travel + p.drift*t + f*6*Math.sin(p.turn+6*t),
                  p.y - p.lift*t*(p.breath ? .25+.57*f : 1));
    ctx.rotate(p.turn*(1+.24*t));
    ctx.globalAlpha = Math.min(1, t*9) * (1-f)**1.5 * (p.breath ? .38 : .24);
    ctx.drawImage(mist[+p.breath], -r, -r, r*2, r*2);
    ctx.restore();
  }

  function ember() {
    const tile = surface(64, 64);
    const g = tile.getContext('2d');
    const fire = g.createRadialGradient(32,32,0,32,32,32);
    fire.addColorStop(0, '#fffce9');
    fire.addColorStop(.08, '#ffe194');
    fire.addColorStop(.22, 'rgba(255,154,40,.8)');
    fire.addColorStop(.54, 'rgba(255,84,7,.22)');
    fire.addColorStop(1, 'rgba(245,68,0,0)');
    g.fillStyle = fire;
    g.fillRect(0,0,64,64);
    return tile;
  }

  // Для коротких откликов достаточно небольшого холста под точкой касания.
  const effects={top:'heat',process:'weld',prototypes:'weld',
    objects:'frost',temperature:'frost',equipment:'frost',anatomy:'frost'};
  let touch=null,spot,paint,spotFrame=0,previousSpot=-Infinity;
  const blocked=e=>motion.matches||document.hidden||document.body.classList.contains('crew-off')||
    e.target.closest('input,textarea,select,option,label,[contenteditable],dialog,#lightbox,button,a,summary,[role="button"],[data-zoom],.float');
  function clearSpot(){
    cancelAnimationFrame(spotFrame);spotFrame=0;
    if(spot?.isConnected)spot.remove();
  }
  function localHit(e,kind){
    const now=performance.now(),small=lite.matches||e.pointerType!=='mouse';
    if(now-previousSpot<(small?420:140))return;
    previousSpot=now;
    clearSpot();
    const edge=small?160:268,half=edge/2;
    if(!spot){
      spot=surface(edge,edge);paint=spot.getContext('2d');
      spot.setAttribute('aria-hidden','true');
      spot.style.cssText='position:fixed;pointer-events:none;z-index:10004;max-width:none;contain:strict';
    }
    if(!paint)return;
    if(spot.width!==edge)spot.width=spot.height=edge;
    Object.assign(spot.style,{width:edge+'px',height:edge+'px',left:e.clientX-half+'px',top:e.clientY-half+'px'});
    document.body.appendChild(spot);
    const g=paint,duration={weld:440,heat:950,frost:980}[kind];
    const streaks=[];
    let crystal;
    if(kind==='weld'){
      const count=small?9:22;
      for(let i=0;i<count;i++){
        const a=(i+Math.random())*Math.PI*2/count,v=random(40,108);
        streaks.push([Math.cos(a)*v,Math.sin(a)*v-16,random(.48,1)]);
      }
      window.ShiftSound?.sfx('weld');
    }
    if(kind==='frost'){
      crystal=surface(edge,edge);
      const c=crystal.getContext('2d');c.translate(half,half);c.scale(half/130,half/130);
      const phase=random(0,1);
      for(let i=0;i<6;i++)fern(c,0,0,phase+i*Math.PI/3,random(78,116),small?1:2);
      c.globalCompositeOperation='source-atop';c.fillStyle='rgba(56,162,232,.5)';c.fillRect(-130,-130,260,260);
    }
    function disk(r,style){
      g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fillStyle=style;g.fill();
    }
    function halo(r,center,middle){
      const color=g.createRadialGradient(0,0,0,0,0,r);
      color.addColorStop(0,center);color.addColorStop(.38,middle);color.addColorStop(1,'transparent');
      disk(r,color);
    }
    let last=-Infinity;
    function render(time){
      const f=unit((time-now)/duration);
      if(f>=1||document.hidden||motion.matches||document.body.classList.contains('crew-off')){clearSpot();return}
      spotFrame=requestAnimationFrame(render);
      if(time-last<(small?40:16))return;
      last=time;g.clearRect(0,0,edge,edge);g.save();g.translate(half,half);g.scale(half/130,half/130);
      g.lineCap='round';
      if(kind==='weld'){
        const power=Math.max(0,1-f*4);
        if(power){g.globalAlpha=power;halo(54,'#ffffff','#66cfff');disk(7,'white')}
        for(const [x,y,life] of streaks){
          const t=f/life;if(t>=1)continue;
          const u=Math.max(0,t-.16*(1-t));
          g.globalAlpha=1-t*t;g.beginPath();g.moveTo(x*u,y*u+29*u*u);g.lineTo(x*t,y*t+29*t*t);
          g.strokeStyle='#288ad8';g.lineWidth=3.6;g.stroke();
          g.strokeStyle=t<.52?'#fff':'#ffe0a6';g.lineWidth=1.65;g.stroke();
        }
      }else if(kind==='heat'){
        g.globalAlpha=1-f**3;
        disk(10,'#392420');g.globalAlpha=Math.max(0,1-f*1.35);
        halo(48-22*f,'#fffada','#ff6500');
        disk(9*(1-f),f<.22?'#fff6b8':f<.44?'#ff9b31':'#b73511');
      }else{
        g.globalAlpha=Math.min(1,(1-f)*2.5);
        g.beginPath();g.arc(0,0,8+115*(1-(1-Math.min(1,f*1.9))**2),0,Math.PI*2);g.clip();
        halo(112,'#c6f5ff','rgba(57,167,240,.29)');g.drawImage(crystal,-130,-130,260,260);
      }
      g.restore();
    }
    render(now);
  }
  function respond(e){
    if(blocked(e))return;
    const kind=effects[e.target.closest('section')?.id];
    if(kind)localHit(e,kind);
    else if(e.pointerType==='mouse')strike(e);
  }
  function cancelTouch(){touch=null}
  addEventListener('pointerdown',e=>{
    touch=null;
    if(!e.isPrimary||e.button!==0||blocked(e))return;
    if(e.pointerType==='mouse'){respond(e);return}
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
  },{capture:true,passive:true});
  const moved=e=>Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>9;
  addEventListener('pointermove',e=>{if(touch&&moved(e))cancelTouch()},{capture:true,passive:true});
  addEventListener('pointerup',e=>{
    if(!touch)return;
    const tap=e.pointerId===touch.id&&!moved(e)&&performance.now()-touch.time<320;
    cancelTouch();if(tap)respond(e);
  },{capture:true,passive:true});
  addEventListener('pointercancel',cancelTouch,true);
  addEventListener('scroll',()=>{cancelTouch();if(spotFrame)clearSpot()},{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{cancelTouch();if(document.hidden)clearSpot()});
  // На остальных секциях сохраняем прежний разлёт искр от мыши.
  function strike(e) {
    if(e.pointerType!=='mouse'||e.button!==0||e.isPrimary===false||motion.matches||document.hidden)return;
    if(document.body.classList.contains('crew-off')||
       e.target.closest('input,textarea,select,option,label,[contenteditable],dialog,#lightbox,#crew-motion,.hear'))return;
    const now=performance.now(),small=lite.matches;
    if(now-lastHit<(small?160:85)||sparks.length>=(small?65:205)||!start())return;
    lastHit=now;
    if(!glow)glow=ember();
    const count=small?14:32;
    const phase=random(0,Math.PI*2);
    for(let i=0;i<count;i++){
      const a=phase+(i+Math.random()*.75)*Math.PI*2/count;
      const speed=random(185,655)*(small?.68:1);
      sparks.push({x:e.clientX,y:e.clientY,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-62,
        born:now,span:random(.16,.42),gravity:random(290,560),gauge:random(.65,1.42),
        exposure:random(.015,.035),hit:i<(small?3:7),strike:true});
    }
  }
  function cut(x, y) {
    if (!start()) return;
    if (!glow) glow = ember();
    const now = performance.now();
    const prev = torch && now - torch.born < 90 ? torch : null;
    // Поток металла в секунду не зависит от частоты обновления дисплея.
    const dt = prev ? Math.min(50, now - prev.born) : 20;
    const count = Math.floor(dt * (lite.matches?random(.13,.21):random(.30,.49)) + Math.random());
    const scale = Math.min(1.45, Math.max(.64, width/1100));
    const sweep = .33 + .19 * Math.sin(now*.009);
    for (let i = 0; i < count && sparks.length < (lite.matches?80:240); i++) {
      const u = Math.random();
      const direction = Math.random() < .58 ? 1 : -1;
      const angle = sweep + (Math.random() < .7 ? random(-.28,.28) : random(-1.35,1.04));
      const speed = scale * random(340, 1880);
      sparks.push({
        x: x + (prev ? (prev.x-x)*u : 0), y: y + (prev ? (prev.y-y)*u : 0),
        vx: direction*Math.cos(angle)*speed, vy: Math.sin(angle)*speed,
        born: now - dt*u, span: random(.13,.64), gravity: random(440, 860),
        gauge: random(.55, 1.55), exposure: random(.009, .032), hit: Math.random() < .16
      });
    }
    if (!prev || Math.random() < dt*.023) puff(x, y, now, false);
    torch = { x, y, born: now };
  }

  function drawSpark(p, t) {
    const f = t / p.span;
    const d = 1 + t*.94;
    const x = p.x + p.vx*t/d;
    const y = p.y + p.vy*t/d + p.gravity*t*t;
    if (x < -40 || x > width+40 || y > height+40) return false;
    if (f >= 1) {
      if (p.hit && f < 1.3 && cinders.length < (lite.matches?12:32)) {
        cinders.push({x, y, born: p.born + 1000*p.span, span: random(.46,.93),
                      r: random(1.6,3.8), angle: random(0, Math.PI)});
        if (!p.strike && Math.random() < .12) puff(x, y, p.born + 1000*p.span, false);
      }
      return false;
    }
    const shutter = Math.min(t, p.exposure) * (1 - .6*f);
    const dx = p.vx/(d*d) * shutter;
    const dy = (p.vy/(d*d) + 2*p.gravity*t) * shutter;
    const heat = 1 - f;
    const r = 3 + heat * 4*p.gauge;
    ctx.globalAlpha = .68 * heat;
    ctx.drawImage(glow,x-r,y-r,2*r,2*r);
    ctx.beginPath();
    ctx.moveTo(x-dx, y-dy);
    ctx.lineTo(x, y);
    ctx.lineWidth = p.gauge * (1.1 + heat);
    ctx.strokeStyle = '#ff720d';
    ctx.globalAlpha = .22 + .55*heat;
    ctx.stroke();
    ctx.lineWidth = p.gauge * (.45 + heat*.48);
    ctx.strokeStyle = f < .23 ? '#fffde2' : f < .57 ? '#ffdc7f' : '#ff9133';
    ctx.globalAlpha = Math.min(1, heat*2.7 + (p.hit ? .4 : 0));
    ctx.stroke();
    return true;
  }

  function drawCinder(p, t) {
    const f = t / p.span;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(p.r, p.r*.72);
    ctx.globalAlpha = .84 * (1-f*f);
    ctx.fillStyle = '#2c1a14';
    ctx.beginPath();
    ctx.moveTo(-1.2,-.25); ctx.lineTo(-.45,-1); ctx.lineTo(.65,-.74);
    ctx.lineTo(1,.31); ctx.lineTo(.13,.87); ctx.lineTo(-.83,.58);
    ctx.fill();
    ctx.fillRect(1.24, -.66, .35, .37);
    ctx.fillRect(-1.48, .63, .28, .3);
    ctx.globalAlpha = unit(1 - f*2.35);
    ctx.drawImage(glow,-2,-2,4,4);
    ctx.restore();
  }

  // Ледяные ветви растут парами вдоль главной оси с углом около 60°.
  function fern(g, x, y, angle, length, level) {
    const dx = Math.cos(angle)*length, dy = Math.sin(angle)*length;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x+dx,y+dy);
    g.lineWidth = Math.max(.42, length*.014);
    g.strokeStyle = level ? 'rgba(244,253,255,.82)' : 'rgba(224,246,255,.64)';
    g.stroke();
    if (!level || length < 6) return;
    const pairs = level === 2 ? 10 : 4;
    const tilt = random(.76, 1.06);
    for (let i = 1; i <= pairs; ++i) {
      const u = i/(pairs + .7);
      for (const sign of [-1, 1]) {
        const branch = length * random(.23,.48) * (1-u*.77);
        fern(g,x+u*dx,y+u*dy,angle+sign*tilt,branch,level-1);
      }
    }
  }

  // Кромка хранится в локальных координатах. Текстура строится один раз,
  // чтобы при изменении температуры не менялся рисунок отдельных кристаллов.
  function rim(length, depth, transform, outer, base) {
    const scale = Math.min(1.5, density || devicePixelRatio || 1);
    const tile = surface(length*scale, depth*scale);
    const g = tile.getContext('2d');
    const pixels = g.createImageData(tile.width, tile.height);
    const rgba = pixels.data;
    const seed = random(0,90);
    for (let x = 0; x < tile.width; x++) {
      const u = x / scale;
      const edge = Math.abs(2*u/length-1);
      const reach = (.28 + noise(seed,u/54)*.35 + edge**5*.42) * (outer ? .35+.65*edge**3 : 1);
      for (let y = 0; y < tile.height; y++) {
        const v = y / scale, i = 4*(y*tile.width + x);
        const n = noise(seed+u/23,v/16)*.48 + noise(u/7,v/5)*.32 + Math.random()*.2;
        const cover = unit(reach + n*.72 - .29 - v/depth);
        const light = 73*n + (base ? 10 : 0);
        rgba[i] = 173+light; rgba[i+1] = 202+light*.7; rgba[i+2] = 228+light*.4;
        rgba[i+3] = 255*unit(cover*(.18+n*1.14) + unit(cover-.45)*.7);
      }
    }
    g.scale(scale, scale);
    g.putImageData(pixels,0,0);
    if (base) {
      for (let x = -6; x < length; x += random(3,14)) {
        const peak = depth * random(.08,.38) * (.5+noise(seed,x/47));
        g.beginPath();
        g.moveTo(x-15,0);
        g.lineTo(x,peak);
        g.lineTo(x+random(1,19),0);
        g.fillStyle = 'rgba(246,253,255,.21)';
        g.fill();
        g.lineWidth = .75;
        g.strokeStyle = 'rgba(231,251,255,.5)';
        g.stroke();
      }
    }
    for (let x = 0; x < length; x += random(11,39)) {
      const edge = Math.abs(2*x/length-1);
      const span = depth * random(.19,.89) * (outer ? .2+.8*edge**3 : 1);
      fern(g,x,0,random(.74,2.38),span,span > 20 ? 2 : 1);
    }
    return { tile, length, depth, transform, outer };
  }

  function border({ left:x, top:y, width:w, height:h }, outer) {
    const d = outer ? Math.min(106,w*.16,h*.15) : Math.min(133,w*.19,h*.21);
    return [
      rim(w,d,[1,0,0,1,x,y],outer,false),
      rim(h,d,[0,1,1,0,x,y],outer,false),
      rim(h,d,[0,1,-1,0,x+w,y],outer,false),
      rim(w,outer ? d : d*1.7,[1,0,0,-1,x,y+h],outer,!outer)
    ];
  }

  function cold(rect, intensity) {
    if (!rect || rect.width <= 0 || rect.height <= 0 || !start()) return;
    // В галерее лёд лежит поверх фото, но под кнопками управления.
    const gallery=document.querySelector('#lightbox.is-open');
    if(gallery && canvas.parentNode!==gallery){
      gallery.appendChild(canvas);
      canvas.style.zIndex='3';
    }
    const target = unit(intensity);
    const now = performance.now();
    const changed = !ice || ['width','height','left','top'].some(k => Math.abs(ice.rect[k]-rect[k]) >= 1);
    if (changed) {
      const sides = border(rect,false).concat(border({left:0,top:0,width,height},true));
      ice = {rect,sides,level:ice ? ice.level : 0};
      wipe = finger = null;
    }
    if (ice.target === target) return;
    ice.from = ice.level;
    ice.target = target;
    ice.born = now;
    ice.duration = ice.from ? 740 : 2550;
  }

  function drawIce(now) {
    const t = unit((now-ice.born)/ice.duration);
    ice.level = ice.from + (ice.target-ice.from)*t*(2-t);
    for (const side of ice.sides) {
      const level = ice.level ** (side.outer ? 1.28 : .84);
      if (!level) continue;
      ctx.save();
      ctx.transform(...side.transform);
      ctx.globalAlpha = (side.outer ? .73 : 1) * Math.sqrt(level);
      ctx.drawImage(side.tile,0,0,side.length,side.depth*(.13+.87*level));
      ctx.restore();
    }
    if (wipe) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(wipe,0,0);
      ctx.restore();
    }
    return t < 1;
  }

  function rub(e) {
    if (!ice || !ice.level || !e.isPrimary) return;
    const x = e.clientX, y = e.clientY;
    if (e.type === 'pointerdown') {
      if (e.button !== 0 || e.target.closest('button,a,input,select,textarea')) return;
      finger = { x, y, id:e.pointerId };
    }
    if (!finger || finger.id !== e.pointerId) return;
    if (!wipe) wipe = surface(width,height);
    const g = wipe.getContext('2d');
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(finger.x,finger.y);
    g.lineTo(x,y);
    const diameter = Math.min(84,Math.max(47,ice.rect.width*.104));
    for (let i = 0; i < 5; i++) {
      g.lineWidth = diameter * (1.14-i*.13);
      g.globalAlpha = [.09,.2,.35,.64,1][i];
      g.stroke();
    }
    finger.x = x;
    finger.y = y;
    start();
  }

  function draw(now) {
    frame = 0;
    if(now-lastPaint<(lite.matches?32:15)){start();return}
    lastPaint=now;
    ctx.clearRect(0,0,width,height);
    const growing = ice && drawIce(now);
    for (let i = cinders.length-1; i >= 0; i--) {
      const p = cinders[i], t = (now-p.born)/1000;
      if (t >= p.span) cinders.splice(i,1);
      else drawCinder(p,t);
    }
    for (let i = clouds.length-1; i >= 0; i--) {
      const p = clouds[i], t = (now-p.born)/1000;
      if (t >= p.span) clouds.splice(i,1);
      else if (t > 0) drawCloud(p,t);
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length-1; i >= 0; i--) {
      const p = sparks[i];
      if (!drawSpark(p, Math.max(0,now-p.born)/1000)) sparks.splice(i,1);
    }
    if (torch) {
      const heat = unit(1 - (now-torch.born)/98);
      if (!heat) torch = null;
      else {
        ctx.globalAlpha = heat;
        ctx.drawImage(glow,torch.x-36,torch.y-36,72,72);
        ctx.drawImage(glow,torch.x-17,torch.y-17,34,34);
      }
    }
    ctx.restore();
    if (growing || sparks.length || clouds.length || cinders.length || torch) start();
    else if (!ice) stop();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = sparks.length = clouds.length = cinders.length = 0;
    if (canvas) canvas.remove();
    ctx = canvas = torch = ice = wipe = finger = null;
  }

  addEventListener('pointerdown',rub,{ capture:true,passive:true });
  addEventListener('pointermove',rub,{ capture:true,passive:true });
  addEventListener('pointerup',() => { finger = null; },true);
  addEventListener('pointercancel',() => { finger = null; },true);
  addEventListener('resize',() => {
    if (!canvas) return;
    size();
    if (ice) {
      ice.sides = border(ice.rect,false).concat(border({left:0,top:0,width,height},true));
    }
    start();
  });
  motion.addEventListener('change',() => { if (motion.matches) stop(); });
  // Иней на карточке остаётся внутри фотографии при прокрутке.
  function panel(host,level){
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height)return;
    let layer=host.querySelector('.panel-ice');
    if(!layer&&!level)return;
    if(!layer){
      layer=surface(width,height);layer.className='panel-ice';
      layer.setAttribute('aria-hidden','true');host.append(layer);
    }
    if(layer.dataset.size!==width+'x'+height){
      layer.width=width;layer.height=height;
      layer.dataset.size=width+'x'+height;
      const g=layer.getContext('2d');
      for(const side of border({left:0,top:0,width,height},false)){
        g.setTransform(...side.transform);
        g.drawImage(side.tile,0,0,side.length,side.depth);
      }
    }
    layer.style.opacity=String(level);
  }
  window.WorkWeather = { cut, cold, stop, steam, panel };
})();
