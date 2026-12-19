/* ПХСК — смена Палыча. Сцены используют один отложенно создаваемый холст. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const sound=window.ShiftSound, reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const lite=matchMedia('(pointer:coarse), (max-width:760px)');

  const slots=new Map($$('[data-crew]').map(el=>[el.dataset.crew,el]));
  const lb=$('#lightbox'),photo=$('#lbImage'),toggle=$('#crew-motion'),hero=slots.get('wave');
  lb.insertAdjacentHTML('beforeend','<div id="work-tools" class="crew-controls" hidden><button type="button" class="hear"></button><button type="button" class="ice-button" aria-pressed="true">Иней</button></div>');
  document.body.insertAdjacentHTML('beforeend','<div id="crew-float" class="crew-slot" hidden></div><div id="work-receipt" role="status" hidden><span></span><button type="button" aria-label="Скрыть расчёт">×</button></div>');
  const drawer=$('#work-tools'),receipt=$('#work-receipt'),floating=$('#crew-float'),iceButton=$('.ice-button');
  const buildButton=$('#build-next'),note=$('#drop-note'),seen=new Set();
  let context='',chapter='',version=0,frame=0,startTime=0,step=0,stepped=0,freeze=false,lastPaint=-100;
  let scene,camera,renderer,person,rack,fill,stage,loaded,no3d=false,size,mode,started,period;
  let target=0,yaw=0,drag=null,eyes=[0,0],steamAt=0,picked=false,scattered=false,iced=true;
  let current=null,scrollFrame=0,active=!reduce.matches,busyUntil=0,selectedUntil=0;
  try{active=active&&localStorage.getItem('phsk-crew')!=='off'}catch{}
  const motion=()=>active&&!no3d;
  const timers=new Set();
  let idleSince=0,measureAt=-Infinity,extension=0,teaCue=0;
  const later=(ms,fn)=>{const id=setTimeout(()=>{timers.delete(id);fn()},ms);timers.add(id)};
  const price=()=>$('#res-price').textContent.trim();
  const labels=()=>['#out-l','#out-w','#out-h'].map(k=>$(k).textContent.replace(/\s*м$/,'')).join(' × ')+' м';
  const icon=on=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(on?'M16 8q4 4 0 8m3-11q7 7 0 14':'m16 9 6 6m0-6-6 6')+'"/></svg>';
  function showSound(){
    $$('.hear').forEach(b=>{b.innerHTML=icon(sound.on)+(sound.on?'Звук включён':'Включить звук');b.setAttribute('aria-pressed',String(sound.on))});
  }

  $$('.hear').forEach(b=>b.onclick=()=>{
    if(sound.enable(!sound.on)){
      if(chapter==='cut')start('cut','page',true);
      else if(chapter==='wave')sound.say('hello');
      else if(chapter==='estimate')sound.say('price');
      else if(chapter==='cold')sound.say('temp');
      else sound.sfx('clink');
    }
    showSound();
  });showSound();
  const load=src=>new Promise((resolve,reject)=>{
    const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=reject;document.head.append(el);
  });
  async function ensure(){
    if(!loaded)loaded=Promise.all(['vendor/three.min.js','master.js','rack.js','hardware.js'].map(load));
    await loaded;
    if(renderer||no3d)return;
    const T=window.THREE;
    stage=document.createElement('canvas');stage.id='work-stage';stage.hidden=true;stage.setAttribute('aria-hidden','true');
    const config={alpha:true,antialias:true,powerPreference:'low-power'};
    const gl=stage.getContext('webgl2',config)||stage.getContext('webgl',config);
    if(!gl){no3d=true;return}
    renderer=new T.WebGLRenderer({...config,canvas:stage,context:gl});
    renderer.outputEncoding=T.sRGBEncoding;renderer.setClearColor(0,0);
    scene=new T.Scene();camera=new T.PerspectiveCamera(26,1,.05,60);
    scene.add(new T.HemisphereLight(0xfffaf0,0x8792b0,.93));
    for(const [col,brightness,x,y,z] of [[0xffeed9,1.15,-3,5,4],[0xbddeff,.74,3,3,-3]]){
      const lamp=new T.DirectionalLight(col,brightness);lamp.position.set(x,y,z);scene.add(lamp);
    }
    fill=new T.PointLight(0xff7926,0,3);scene.add(fill);
    person=window.makeMaster(T);scene.add(person.root);
    
    stage.addEventListener('webglcontextlost',e=>{e.preventDefault();no3d=true;stage.hidden=true;cancelAnimationFrame(frame);fallback()});
    stage.addEventListener('webglcontextrestored',()=>{no3d=false;active=true;syncMotion()});
  }

  function geometry(){
    if(!renderer||!current||!camera)return;
    const {width,height}=current.getBoundingClientRect();
    if(!width||!height)return;
    const building=chapter==='rack';
    size={width,height};
    renderer.setPixelRatio(Math.min(lite.matches?1.25:1.7,devicePixelRatio||1,Math.sqrt((lite.matches?440000:1500000)/(height*width))));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    const span=building?Math.max(4.68,6.52/camera.aspect):Math.max(3.91,2.88/camera.aspect);
    const dist=span/(2*Math.tan(13*Math.PI/180)),elev=building?.194:.038;
    camera.position.set(0,1.52+dist*Math.sin(elev),dist*Math.cos(elev));camera.lookAt(0,1.52,0);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();

    if(context==='photo')ice();
    else if(chapter==='cold')chill();
  }
  function frostLevel(){
    const matches=$('#cardRange').textContent.match(/[−-]\d+/g)||[];
    return Math.min(1,Math.max(0,...matches.map(n=>Number(n.slice(1))))/37);
  }
  function chill(){
    if(chapter==='cold'&&context==='page'&&window.WorkWeather)
      WorkWeather.panel($('.temp-card__photo'),frostLevel());
  }
  new MutationObserver(chill).observe($('#cardRange'),{childList:true,subtree:true,characterData:true});
  function ice(){
    if(context!=='photo'||!iced||!motion()||!window.WorkWeather)return;
    WorkWeather.cold(photo.getBoundingClientRect(),.83);
  }
  iceButton.onclick=()=>{iced=!iced;iceButton.setAttribute('aria-pressed',String(iced));iceButton.textContent=iced?'Иней':'Без инея';
    if(iced)ice();else window.WorkWeather?.stop();photo.classList.toggle('ice-photo',iced)};
  function act(name,seconds=0){
    mode=name;started=performance.now();period=seconds;
    if(!frame&&renderer&&context&&!document.hidden)frame=requestAnimationFrame(draw);
  }

  function project(obj){
    const v=obj.getWorldPosition(new THREE.Vector3()).project(camera);
    const r=current.getBoundingClientRect();
    return [r.left+(v.x+1)*r.width/2,r.top+(1-v.y)*r.height/2];
  }
  function retrieve(user){
    if(picked||!context||chapter!=='drop')return;
    picked=true;target=0;
    note.style.visibility='hidden';
    geometry();act(user?'wave':'reach',user?2.16:1.6);
    if(user)Bolts.take();else later(890,()=>Bolts.take());
    seen.add("drop");
  }
  function draw(now){
    frame=0;if(!context||no3d||document.hidden||!size)return;
    // У спокойного персонажа и у активного инструмента разная частота обновления.
    const active=drag||Math.abs(target-yaw)>.003||period||(mode==='rack'&&step===4&&now-stepped<4050)||sound.talking;
    const interval=lite.matches?(active?32:65):(active?15:40);
    if(motion()&&now-lastPaint<interval){frame=requestAnimationFrame(draw);return}
    lastPaint=now;
    const t=Math.max(0,(now-started)/1000),time=(now-startTime)/1000;
    const p=period?Math.min(1,t/period):0;
    const move=motion();
    const building=chapter==='rack';
    person.root.visible=!building||size.width/size.height>1.17;
    if(rack)rack.root.visible=building;
    if(building){
      rack.update(step,move?(now-stepped)/1000:6);
      rack.root.position.x=person.root.visible?-.61:0;
      rack.root.rotation.y=yaw*.21;
      person.root.scale.setScalar(.58);person.root.position.set(1.95,.02,.72);
    }else{
      const entry=move&&(mode==='drop'||mode==='wave'&&chapter==='wave')?Math.max(0,1-t/.88)**2:0;
      person.root.position.set(entry*1.52,0,-entry*.55);person.root.scale.setScalar(1);
    }
    yaw+=(target-yaw)*.124;
    person.root.rotation.y=yaw+(move&&mode==='wave'?-.68*Math.max(0,1-t*1.52):0);
    const poseTime=mode==='measure'?Math.min(t,.52)+Math.max(0,(now-measureAt)/1000-.52):t;
    person.update(mode,move?poseTime:1,move?p:1,...eyes,sound.talking,extension);
    if(mode==='tea'&&t>=[1.43,3.37,5.34][teaCue]){
      sound.sfx(teaCue===1?'sip':'bite');teaCue++;
    }
    fill.intensity=0;
    if(move&&mode==='cut'&&t>=1&&t<3.41){
      fill.position.copy(person.tip.getWorldPosition(new THREE.Vector3()));fill.position.z+=.14;
      fill.intensity=1.84+.4*Math.sin(t*90);
      WorkWeather.cut(...project(person.tip));
    }
    if(move&&chapter==='cold'&&iced&&now>steamAt&&(context==='photo'||frostLevel()>0)){
      WorkWeather.steam(...project(person.mouthPoint));steamAt=now+1950;
    }
    if(move&&mode==='drop'&&!scattered&&t>=.79){
      scattered=true;
      Bolts.start(...project(person.crate),()=>retrieve(true),sound.sfx);
      later(5700,()=>retrieve(false));
    }
    if(mode==='reach'&&move){
      const [x,y]=project(person.hand);
      const k=Math.pow(Math.sin(Math.PI*Math.min(1,p/.99)),2);
      const dx=(innerWidth-95-x)*k,dy=(innerHeight-126-y)*k;
      stage.style.transform='translate('+dx+'px,'+dy+'px)';
    }else stage.style.transform='';
    renderer.render(scene,camera);
    if(!move)return;
    if(period&&p===1){
      if(mode==='cut'){seen.add('cut');sound.say('mount')}
      if(mode==='reach'||mode==='drop')stage.style.transform='';
      mode=chapter==='cold'?'cold':chapter==='estimate'?'estimate':'idle';started=now;period=0;
    }
    if(mode==='idle'&&chapter==='wave'&&now-idleSince>11000&&!freeze&&!drag&&!sound.talking&&!$('#master-questions').open)teaBreak();
    if(building&&!person.root.visible&&!drag&&Math.abs(target-yaw)<.003&&now-stepped>4150)return;
    if(!frame)frame=requestAnimationFrame(draw);
  }

  // Перед переносом WebGL сохраняем статичную позу в предыдущем разделе.
  function park(){
    if(!current||current===floating||!renderer||stage.parentElement!==current||!size||no3d)return;
    const still=document.createElement('canvas');
    const scale=lite.matches?Math.min(1,420/Math.max(stage.width,stage.height)):1;
    still.width=Math.round(stage.width*scale);still.height=Math.round(stage.height*scale);
    const g=still.getContext('2d');if(!g)return;
    if(chapter==='rack')rack.update(step,6);
    else{
      person.root.position.set(0,0,0);person.root.rotation.y=0;
      person.update(chapter==='estimate'||chapter==='cold'?chapter:'idle',0,0,0,0);
    }
    fill.intensity=0;renderer.render(scene,camera);g.drawImage(stage,0,0,still.width,still.height);
    current.replaceChildren(still);
  }
  function stop(){
    ++version;timers.forEach(clearTimeout);timers.clear();
    cancelAnimationFrame(frame);frame=0;lastPaint=-100;
    window.WorkWeather?.stop();window.Bolts?.stop();sound.stop();
    park();
    if(stage){stage.hidden=true;stage.style.transform='';stage.remove()}
    drawer.hidden=receipt.hidden=floating.hidden=true;photo.classList.remove('ice-photo');
    current=size=drag=null;context=chapter='';busyUntil=selectedUntil=0;
    buildButton.disabled=false;
  }
  function fallback(){
    no3d=true;active=false;stop();document.body.classList.add('crew-off');toggle.hidden=true;
  }
  function updateBuild(){
    $('#build-progress').textContent='СБОРКА · '+step+' / 4';
    buildButton.textContent=['Поставить стойки','Закрепить балки','Уложить настил','Подвезти груз','Собрать заново'][step];
    $('#build-note').textContent=[
      'Поставьте стойки, закрепите балки и проверьте, как погрузчик ставит паллету.',
      'Стойки установлены. Теперь соедините их балками.',
      'Рама собрана. Уложите настил на балки.',
      'Секция готова. Вызовите погрузчик с паллетой.',
      'Паллета на месте. Подберём стеллажи под ваши грузы и размеры склада.'
    ][step];
  }
  function build(){
    if(!rack||chapter!=='rack'||busyUntil>performance.now())return;
    step=(step+1)%5;stepped=performance.now();updateBuild();
    if(step===0){act('idle');return}
    const duration=step===4?4100:1100;
    busyUntil=stepped+duration;buildButton.disabled=true;
    act('rack',1.12);sound.sfx(step===4?'drive':'snap');
    if(step<4)later(455,()=>sound.sfx('clink'));
    later(duration,()=>{buildButton.disabled=false;if(step===4)sound.sfx('snap')});
  }
  async function start(key,where='page',replay=false){
    if(!motion()||document.hidden)return false;
    if(chapter===key&&context===where&&!replay&&stage?.parentElement===current&&current)return true;
    stop();const token=version;chapter=key;context=where;
    current=where==='page'?slots.get(key):floating;
    freeze=picked=scattered=false;steamAt=target=yaw=0;eyes=[0,0];iced=true;
    if(where!=='page'){
      floating.hidden=false;floating.classList.toggle('bill',where==='receipt');
    }
    if(where==='photo'){
      drawer.hidden=false;iceButton.textContent='Иней';iceButton.setAttribute('aria-pressed','true');
      photo.classList.add('ice-photo');
    }
    if(where==='receipt'){
      receipt.hidden=false;receipt.querySelector('span').textContent='Расчёт приложен к заявке\n'+labels()+' · '+price();
      later(4700,resume);
    }
    try{
      await ensure();
      if(token!==version)return false;
      if(no3d){fallback();return false}
      if(key==='rack'&&!rack){rack=makeRack(THREE);scene.add(rack.root)}
      if(key==='estimate')person.setEstimate(labels(),price());
      current.replaceChildren(stage);stage.hidden=false;geometry();
      if(!size){stop();return false}
      startTime=idleSince=performance.now();stepped=startTime-5500;
      const run=replay||!seen.has(key);
      const action=run||['cold','estimate','rack'].includes(key)?key:'idle';
      sound.enter(action);
      if(key==='wave'&&run)sound.say('hello');
      if(key==='drop'&&run)note.style.visibility='visible';
      if(key==='rack')updateBuild();
      act(action,({wave:2.26,cut:5,drop:1.86})[action]||0);
      if(key==='wave')seen.add(key);
      if(replay)selectedUntil=startTime+3500;
      return true;
    }catch(error){if(token===version){console.warn('3D ПХСК',error);fallback()}return false}
  }
  function choose(){
    scrollFrame=0;
    if(!motion()||document.hidden||context==='photo'||context==='receipt'||lb.classList.contains('is-open'))return;
    let best='',score=0;
    for(const [key,slot] of slots){
      const r=slot.getBoundingClientRect();
      if(!r.height||!r.width)continue;
      const visible=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(64,r.top))/Math.min(r.height,innerHeight-64);
      if(key===chapter&&visible>.26&&performance.now()<Math.max(busyUntil,selectedUntil))return;
      if(visible<(key===chapter?.19:key==='wave'?.15:.52))continue;
      const value=visible+.35*(1-Math.abs(r.top+r.height/2-innerHeight*.52)/innerHeight)+(key===chapter?.12:0);
      if(value>score){best=key;score=value}
    }
    if(!best){if(context)stop();return}
    if(best!==chapter)start(best);
  }
  function schedule(){if(!scrollFrame)scrollFrame=requestAnimationFrame(choose)}
  function resume(){stop();schedule()}
  function gallery(){
    if(!lb.classList.contains('is-open')){if(context==='photo')resume();else schedule();return}
    if(!/\/(obj-[1-6]|cat-[123]|cat-holodilniki|temp-[a-z]+)\.jpg/i.test(photo.src)){stop();return}
    if(context!=='photo')start('cold','photo');else ice();
  }
  function syncMotion(){
    stop();document.body.classList.toggle('crew-off',!motion());
    toggle.textContent=motion()?'Выключить игру':'Включить игру';
    toggle.setAttribute('aria-pressed',String(motion()));
    if(!motion()){sound.enable(false);showSound()}else gallery();
  }
  toggle.onclick=()=>{
    active=!active;
    try{localStorage.setItem('phsk-crew',active?'on':'off')}catch{}
    syncMotion();
  };
  buildButton.onclick=async()=>{if(await start('rack'))build()};
  function teaBreak(){
    freeze=true;teaCue=0;target=Math.round(yaw/(Math.PI*2))*Math.PI*2;
    act('tea',6.9);
  }
  function activity(){if(chapter==='wave')idleSince=performance.now()}
  for(const name of ['keydown','pointerdown','scroll'])addEventListener(name,activity,{passive:true});
  hero.addEventListener('pointerdown',e=>{
    if(chapter!=='wave'||!size)return;
    drag={x:e.clientX,y:e.clientY,a:target};hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointermove',e=>{if(drag)target=drag.a+(e.clientX-drag.x)*.016});
  hero.addEventListener('pointercancel',()=>drag=null);
  function tap(){if(chapter==='wave'&&size){sound.sfx('tap');act('tap',.83)}}
  hero.addEventListener('pointerup',e=>{
    const pressed=drag;drag=null;
    if(!pressed||Math.hypot(e.clientX-pressed.x,e.clientY-pressed.y)>=9)return;
    const r=hero.getBoundingClientRect();
    if(e.clientY-r.top<r.height*.36)tap();else teaBreak();
  });
  hero.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Enter')teaBreak();
    else if(e.key===' ')tap();
    else target+=e.key==='ArrowRight'?Math.PI/2:-Math.PI/2;
  });
  for(const key of ['cut','drop']){
    const slot=slots.get(key);
    slot.addEventListener('click',()=>start(key,'page',true));
    slot.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)slot.click()}
    });
  }
  addEventListener('pointermove',e=>{
    activity();
    if(!current||!size||e.pointerType==='touch')return;
    const r=current.getBoundingClientRect();
    eyes=[Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/r.height*2)),Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-.55))];
  },{passive:true});
  new MutationObserver(gallery).observe(lb,{attributes:true,attributeFilter:['class']});
  photo.draggable=false;photo.addEventListener('load',gallery);
  document.addEventListener('phsk:estimate',()=>start('estimate','receipt',true));
  $('[data-request="Выезд инженера на замер"]').addEventListener('click',()=>{if(sound.on)sound.say('measure')});
  $('#work-receipt button').onclick=resume;
  document.addEventListener('focusin',e=>{if(context==='receipt'&&e.target.matches('input,textarea,select'))resume()});
  let changed=0,lastTick=-Infinity;
  for(const input of $$('#calc3d input[type=range]')){
    input.addEventListener('input',()=>{
      if(!motion())return;
      const now=performance.now();
      extension=(+input.value-Number(input.min))/(Number(input.max)-Number(input.min));
      measureAt=now;
      if(now-lastTick>115){lastTick=now;sound.sfx('tape')}
      if(chapter==='estimate'&&context==='page'&&person){
        if(mode!=='measure'||now-started>period*1000-520)act('measure',1.65);
        else period=(now-started)/1000+1.65;
      }
    });
  }
  new MutationObserver(()=>{
    cancelAnimationFrame(changed);changed=requestAnimationFrame(()=>{
      if(chapter==='estimate'&&context==='page'&&person){person.setEstimate(labels(),price());if(mode!=='measure')act('estimate')}
      else slots.get('estimate').replaceChildren();
      schedule();
    });
  }).observe($('#res-price'),{childList:true,subtree:true,characterData:true});
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',()=>{if(context&&renderer){geometry();if(!frame)frame=requestAnimationFrame(draw)}schedule()});
  if('ResizeObserver' in window){
    const resize=new ResizeObserver(()=>{if(current&&renderer&&size)geometry();schedule()});
    for(const slot of slots.values())resize.observe(slot);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else gallery()});
  reduce.addEventListener('change',()=>{active=!reduce.matches;syncMotion()});
  addEventListener('pagehide',stop);addEventListener('pageshow',gallery);
  syncMotion();
})();
