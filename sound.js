/* Workshop sound design. Only dialogue uses recorded assets. */
(() => {
  let ctx,bus,buffer,voice,enabled=false,bed,scene='',last=0,answer=null;
  const live=new Set();
  const now=()=>ctx.currentTime;
  function connect(node,volume,pan=0){
    const gain=ctx.createGain();gain.gain.value=volume;node.connect(gain);
    if(ctx.createStereoPanner){
      const lr=ctx.createStereoPanner();lr.pan.value=pan;gain.connect(lr).connect(bus);
    }else gain.connect(bus);
    return gain;
  }
  function boot(){
    if(!ctx){
      const C=window.AudioContext||window.webkitAudioContext;
      if(!C)return false;
      ctx=new C();bus=ctx.createGain();bus.gain.value=.5;
      const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-16;limiter.ratio.value=6;
      bus.connect(limiter).connect(ctx.destination);
      buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
      const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      voice=new Audio();voice.volume=.64;
    }
    ctx.resume().catch(()=>{});return true;
  }
  function layer(kind,freq,end,len,vol,pan=0,attack=.012,fall=.12,delay=0){
    if(!enabled||answer||document.hidden)return;
    const start=now()+delay,noise=kind==='noise',src=noise?ctx.createBufferSource():ctx.createOscillator();
    let pitch=src;
    if(noise){
      src.buffer=buffer;src.loop=true;pitch=ctx.createBiquadFilter();pitch.type='bandpass';pitch.Q.value=1.2;src.connect(pitch);
    }else src.type=kind;
    pitch.frequency.setValueAtTime(freq,start);pitch.frequency.exponentialRampToValueAtTime(end,start+len);
    const gain=connect(pitch,0,pan),g=gain.gain;
    g.setValueAtTime(.00001,start);g.linearRampToValueAtTime(vol,start+attack);
    g.setValueAtTime(vol,start+Math.max(attack,len-fall));g.exponentialRampToValueAtTime(.00001,start+len);
    const item={src,gain};live.add(item);
    src.onended=()=>{live.delete(item);gain.disconnect();src.disconnect();if(noise)pitch.disconnect()};
    src.start(start);src.stop(start+len+.02);return item;
  }
  function sfx(k){
    if(!enabled||document.hidden)return;
    if(['ring','clink','snap'].includes(k)){
      const f=k==='ring'?834:k==='snap'?416:1100+Math.random()*580;
      const pan=k==='ring'?.7:Math.random()*.9-.45;
      if(k==='clink'&&now()-last<.04)return;last=now();
      [1,1.49,2.77,3.98].forEach((v,i)=>layer('sine',v*f,v*f*.997,.72-i*.11,(k==='clink'?.043:.085)/(1+i),pan,.002,1));
      layer('noise',4600,1200,.08,.105,pan,.001,.079);
      if(k==='snap')layer('triangle',175,65,.21,.21,pan,.003,.2);
    }else if(k==='roll'){
      layer('noise',400,1100,1.42,.09,.46,.18,.38);
      for(let i=0;i<9;i++)layer('triangle',510,275,.078,.032,.5,.005,.07,i*.084+i*i*.008);
    }else if(k==='drive'){
      layer('triangle',105,219,2.1,.09,.37,.45,.28);
      layer('noise',420,120,3.75,.11,.5,.2,.9);
      layer('sine',219,76,1.65,.085,.38,.04,.62,2.08);
      [2.4,3.15].forEach(t=>layer('sine',902,902,.24,.055,.52,.025,.04,t));
    }else if(k==='motor'){
      [1,2.02,4.11].forEach((r,i)=>{
        const v=.055/(i+1);
        layer('triangle',75*r,313*r,.83,v,.18,.6,.035);
        layer('triangle',313*r,302*r,2.64,v,.18,.03,.065,.79);
        layer('triangle',302*r,40*r,1.13,v,.18,.02,1.03,3.38);
      });
      layer('noise',650,3200,1.03,.095,.16,.74,.1);
      layer('noise',2550,1670,2.45,.144,.1,.036,.12,1);
      for(let i=0;i<24;i++)layer('noise',2200+Math.random()*3700,1800,.13,.06+Math.random()*.1,.1,.01,.095,1+i*.096);
    }else if(k==='weld'){
      layer('noise',4200,1600,.14,.08,0,.005,.11);
      layer('noise',2600,5300,.066,.044,0,.003,.06,.09);
    }else if(k==='tape'){
      layer('noise',3700,1800,.065,.066,.15,.003,.055);
      layer('triangle',920,540,.054,.034,.15,.002,.048);
    }else if(k==='bite'){
      for(let i=0;i<5;i++)layer('noise',2700+i*330,840,.085,.064,-.19,.004,.077,.034*i);
    }else if(k==='sip'){
      layer('noise',870,1530,.43,.042,.14,.12,.19);
    }else if(k==='tap'){
      [0,.16].forEach(t=>layer('triangle',520,189,.135,.14,0,.002,.131,t));
    }else if(k==='paper')layer('noise',3300,620,.5,.13,-.1,.075,.36);
  }
  function clear(){
    clearTimeout(bed);
    if(voice){voice.pause();voice.currentTime=0}
    for(const {src,gain} of live){
      const at=now();gain.gain.cancelScheduledValues(at);gain.gain.setTargetAtTime(0,at,.019);
      try{src.stop(at+.1)}catch{}
    }
    live.clear();
  }
  function room(){
    if(!enabled||answer||!scene||document.hidden)return;
    const cold=scene==='cold';
    layer('noise',cold?395:250,cold?320:410,8.35,.067,-.33,.43,.45);
    layer('sine',cold?98:56,cold?99:55,8.35,.054,.12,.48,.5);
    layer('triangle',cold?49:109,cold?49.6:106,8.35,.037,.27,.54,.49);
    if(cold)layer('sine',196,193,7,.012,.16,1.2,1.4);
    else if(scene==='rack'||scene==='wave')for(let i=0;i<10;i++)layer('noise',650,230,.16,.038,-.5,.03,.12,i*.66+.47);
    bed=setTimeout(room,7900);
  }
  function enter(name){
    clear();scene=name;room();
    if(!enabled)return;
    if(name==='cut')sfx('motor');
    if(name==='estimate')sfx('paper');
    if(name==='cold')layer('triangle',39,98,.64,.105,-.2,.09,.31);
  }
  function say(id){
    if(!enabled||answer||document.hidden)return;
    voice.pause();voice.src='voice/'+id+'.mp3';voice.play().catch(()=>{});
  }
  window.ShiftSound={enter,sfx,say,stop(){enter('')},get on(){return enabled},
    enable(value){enabled=!!value&&boot();if(enabled){clear();room()}else clear();return enabled},
    questionPlayer(player){clear();answer=player;if(!answer)room()},
    get talking(){return answer?!answer.paused:!!(voice&&!voice.paused)}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else room()});
})();
