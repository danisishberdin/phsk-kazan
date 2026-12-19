/* Loose fasteners. Coordinates passed to start() are viewport CSS pixels. */
(() => {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, pitch = .58;
  const lite=window.matchMedia('(pointer:coarse), (max-width:760px)');
  const C = Math.cos(pitch), S = Math.sin(pitch);
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, x) => a + (b - a) * x;
  const arc = x => 4 * clamp(x) * (1 - clamp(x));
  const washer = [
    [.48,.094,.57], [.499,.127,.88], [.54,.14], [.925,.14], [.968,.128],
    [1,.084], [1,-.078,.83], [.961,-.129,.94], [.924,-.14],
    [.54,-.14], [.499,-.127,.82], [.48,-.094,.53], [.48,.094,.57]
  ];

  // Radius, height, ambient occlusion, hexagonal section, thread lead.
  function section(type) {
    if (type === 'washer') return washer;
    if (type === 'nut') {
      const path = [[.478,.525,.47],[.552,.621],[.826,.621],[1,.475,1,1],
        [1,-.475,.92,1],[.826,-.621],[.552,-.621],[.478,-.525,.46]];
      for (let k = 0; k < 7; k++) {
        path.push([.533,-.479 + k * .15,.24,0,.15],[.478,-.425 + k * .15,.77,0,.15]);
      }
      path.push(path[0]);
      return path;
    }
    const path = [[0,2.38,.83],[.58,2.38,.84],[.63,2.417],[.824,2.417],
      [1,2.25,1,1],[1,1.58,.86,1],[.86,1.47],[.545,1.47,.56],
      [.534,1.35,.7],[.534,.82],[.467,.74,.5]];
    for (let k = 0; k < 11; k++) {
      const h = .60 - k * .265;
      path.push([.582,h,.98,0,.265],[.582,h-.053,.85,0,.265],[.452,h-.165,.52,0,.265]);
    }
    path.push([.465,-2.4,.74],[.39,-2.48],[0,-2.48,.78]);
    return path;
  }

  // Separate normals on each bevel. The leads advance once per turn.
  function lathe(T, type, steps) {
    const path = section(type), positions = [], normals = [], occlusion = [], indices = [];
    function point([r, y, , hex, lead], i) {
      const a = i * TAU / steps;
      if (hex) r *= Math.cos(PI / 6) / Math.cos(a % (PI / 3) - PI / 6);
      return new T.Vector3(r * Math.cos(a), y + (lead || 0) * (i / steps - .5), r * Math.sin(a));
    }
    for (let j = 1; j < path.length; j++) {
      const a = path[j-1], b = path[j];
      const smooth = !a[3] && !b[3] && !a[4] && !b[4];
      for (let i = 0; i < steps; i++) {
        const v = [point(a,i), point(a,i+1), point(b,i), point(b,i+1)];
        const n = new T.Vector3().subVectors(v[1],v[0]).add(v[3]).sub(v[2])
          .cross(new T.Vector3().subVectors(v[2],v[0]).add(v[3]).sub(v[1])).normalize();
        const base = positions.length / 3;
        for (let k = 0; k < 4; k++) {
          positions.push(v[k].x,v[k].y,v[k].z);
          if (smooth) {
            const angle = TAU * (i + k % 2) / steps;
            n.set((a[1]-b[1])*Math.cos(angle), b[0]-a[0], (a[1]-b[1])*Math.sin(angle)).normalize();
          }
          normals.push(n.x,n.y,n.z);
          occlusion.push((k < 2 ? a : b)[2] || 1);
        }
        indices.push(base,base+1,base+2,base+1,base+3,base+2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('occlusion',new T.Float32BufferAttribute(occlusion,1));
    return geo;
  }

  // Reflected strip lights, circular brushing and a warm bounce from the floor.
  const vertexShader = `
    attribute float occlusion;
    varying vec3 N, P, tangentView;
    varying float ambient;
    void main() {
      P = position;
      N = normalMatrix * normal;
      tangentView = normalMatrix * vec3(-position.z,0.,position.x);
      ambient = occlusion;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`;
  const fragmentShader = `
    varying vec3 N, P, tangentView;
    varying float ambient;
    uniform vec3 alloy;
    uniform float polish;
    float strip(float x,float w) {return 1.-smoothstep(.2*w,w,abs(x));}
    void main() {
      vec3 n=normalize(N);
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      vec3 l=normalize(vec3(-.72,.91,.61));
      vec3 tr=normalize(tangentView+vec3(.0001));
      float rho=length(P.xz);
      float key=.5+.5*dot(n,l);
      float brushed=pow(max(0.,1.-abs(dot(tr,normalize(l+vec3(0.,0.,1.))))),3.);
      float fill=pow(max(0.,1.-abs(dot(tr,normalize(vec3(.86,.43,1.))))),2.);
      float face=polish*smoothstep(.04,.12,abs(P.y));
      float light=.18+.45*key+.25*r.y+.07*r.z;
      light+=.38*strip(r.y-.23*r.x-.46,.28)+.57*strip(r.x+.19*r.y+.67,.21);
      light+=.46*strip(r.x-.2*r.y-.75,.22)+.39*strip(r.y+.65,.22);
      light=mix(light, .27+.33*key+.48*brushed+.22*fill+.08*tr.x*tr.y, face*.87);
      float grooves=.021*sin(197.*rho)+.015*sin(343.*rho+sin(62.*rho))+.012*sin(47.*rho);
      float scuff=.022*sin(112.*P.x+8.*P.y)*sin(64.*P.z+18.*P.x);
      light+=face*(grooves+scuff+.045*P.z);
      light+=.26*pow(max(0.,1.-n.z),4.);
      vec3 steel=alloy*light*ambient;
      steel+=vec3(.065,.023,-.026)*max(-r.y,0.);
      gl_FragColor=vec4(steel,1.);
    }`;

  function makeWebGL(canvas, gl, items) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
    renderer.setClearColor(0,0);
    const scene = new T.Scene(), camera = new T.OrthographicCamera(0,1,0,-1,1,3000);
    camera.position.z = 1500;
    const geometries = {washer:lathe(T,'washer',84), nut:lathe(T,'nut',36),
      bolt:lathe(T,'bolt',30), floor:new T.PlaneGeometry(2,2)};
    const materials = [];
    const X = new T.Vector3(1,0,0), Y = new T.Vector3(0,1,0), Z = new T.Vector3(0,0,1);
    const q = new T.Quaternion(), view = new T.Quaternion().setFromAxisAngle(X,pitch);
    for (const piece of items) {
      const dark = piece.dark;
      const uniforms = {
        alloy:{value:dark ? new T.Vector3(.56,.60,.63) : new T.Vector3(.95,.995,1.025)},
        polish:{value:piece.type === 'washer' ? 1 : 0}
      };
      const metal = new T.ShaderMaterial({vertexShader,fragmentShader,uniforms});
      const contact = new T.ShaderMaterial({
        transparent:true, depthWrite:false, uniforms:{alpha:{value:0}, hole:{value:0}},
        vertexShader:`varying vec2 p;
          void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 p;uniform float alpha,hole;
          void main(){float d=length(p);
            gl_FragColor=vec4(.04,.03,.02,alpha*(1.-smoothstep(.54,1.,d))*smoothstep(hole-.12,hole,d));}`
      });
      materials.push(metal,contact);
      piece.mesh = new T.Mesh(geometries[piece.type],metal);
      piece.shade = new T.Mesh(geometries.floor,contact);
      scene.add(piece.mesh,piece.shade);
    }
    return {
      size(w,h) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite.matches?1.15:2, Math.sqrt((lite.matches?640000:3200000)/(w*h))));
        renderer.setSize(w,h,false);
        camera.right = w; camera.bottom = -h; camera.updateProjectionMatrix();
      },
      render() {
        for (const p of items) {
          const {mesh,shade,r,tilt,az,spin,x,y,floor,air} = p;
          shade.visible = mesh.visible = p.visible;
          if (!p.visible) continue;
          mesh.position.set(x,-y,p.hero ? 500 : 300 - (innerHeight-floor));
          mesh.scale.setScalar(r);
          mesh.quaternion.copy(view).multiply(q.setFromAxisAngle(Y,-az))
            .multiply(q.setFromAxisAngle(Z,-tilt)).multiply(q.setFromAxisAngle(Y,spin+az));
          const flat = Math.abs(Math.cos(tilt));
          shade.position.set(x+2, -floor-1.5,-100);
          shade.scale.set(r*(p.type === 'bolt' ? 2.85 : .77+.55*flat), r*(.24+.52*flat),1);
          shade.rotation.z = p.type === 'bolt' ? -az*S : 0;
          shade.material.uniforms.alpha.value = .4 / (1 + air / 18);
          shade.material.uniforms.hole.value = p.type === 'washer' ? .37*flat : 0;
        }
        renderer.render(scene,camera);
      },
      dispose() {
        Object.values(geometries).forEach(g => g.dispose());
        materials.forEach(m => m.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
  }

  // Devices without WebGL use the same positions and projected cylinder axes.
  function makeCanvas(canvas, items) {
    const ctx = canvas.getContext('2d');
    function draw(p) {
      if (!p.visible) return;
      const {x,y,r,tilt,az,spin,type} = p;
      const dx = Math.sin(tilt)*Math.cos(az);
      const dz = Math.sin(tilt)*Math.sin(az);
      const dy = dz*S - Math.cos(tilt)*C;
      const z = Math.abs(dz*C + Math.cos(tilt)*S);
      const thickness = (type === 'nut' ? .62 : .14) * Math.hypot(dx,dy);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(-dx,dy));
      ctx.scale(r,r);
      const metal = ctx.createLinearGradient(-1,0,1,.25);
      const stops = p.dark ? ['#121a20','#53616a','#32424e','#71818c','#232e35'] :
        ['#63737d','#f9f8f2','#8a959d','#e7edf3','#586066'];
      stops.forEach((v,i)=>metal.addColorStop(i/4,v));
      ctx.lineWidth=.035;
      ctx.strokeStyle='#4b5155';
      if (type === 'bolt') {
        ctx.fillStyle=metal;
        ctx.fillRect(-.53,-1.7,1.06,4.1);
        ctx.fillRect(-1,-2.4,2,.81);
        for(let i=0;i<11;i++) {
          ctx.beginPath(); ctx.moveTo(-.53,.1+i*.21);ctx.lineTo(.53,-.01+i*.21);ctx.stroke();
        }
      } else {
        function disc(h) {
          ctx.beginPath();
          if (type === 'washer') ctx.ellipse(0,h,1,Math.max(.02,z),0,0,TAU);
          else {
            for(let i=0;i<6;i++) ctx.lineTo(Math.cos(spin+i*PI/3),h+z*Math.sin(spin+i*PI/3));
            ctx.closePath();
          }
          ctx.moveTo(.48,h);
          ctx.ellipse(0,h,.48,z*.48,0,0,TAU);
          ctx.fill('evenodd');
        }
        ctx.fillStyle='#414c54';
        for(let i=4;i>0;i--) disc(thickness*(i/2-1));
        ctx.fillStyle=metal;
        disc(-thickness);
        ctx.stroke();
      }
      ctx.restore();
    }
    return {
      size(w,h) {
        const scale = Math.min(window.devicePixelRatio || 1,lite.matches?1.15:2);
        canvas.width=w*scale; canvas.height=h*scale;
        ctx.setTransform(scale,0,0,scale,0,0);
      },
      render(){ctx.clearRect(0,0,canvas.width,canvas.height);items.forEach(draw);},
      dispose(){}
    };
  }

  function scatter(p, t, x, y, w, h) {
    const dt = t-p.delay;
    p.visible = dt >= 0;
    if (!p.visible) return;
    const bolt = p.type === 'bolt', nut = p.type === 'nut';
    const r = p.r = p.radius * Math.min(1,.72+w/3500);
    const distance = Math.min(w-58, 985);
    const left = Math.max(29,Math.min(w-distance-29,x-distance*.53));
    const end = left + p.slot * distance;
    const floor = p.floor = h-p.inset;
    const g = 1980, v = p.speed, top = Math.max(0, floor-r-y);
    const impact = Math.sqrt(v*v+2*g*top), hit = (v+impact)/g;
    const after = Math.max(0,dt-hit);
    const travel = (Math.min(dt,hit)+(1-Math.exp(-4.4*after))/4.4)/(hit+1/4.4);
    p.x = mix(x + p.offset,end,travel);

    // Piecewise ballistic flight. Each impact removes most of the kinetic energy.
    let up = top + dt*(v-.5*g*dt);
    if (dt >= hit) {
      let remain = after, bounce = impact*p.restitution;
      while (bounce>9 && remain>2*bounce/g) {
        remain-=2*bounce/g;
        bounce*=p.restitution;
      }
      up = Math.max(0,remain*(bounce-.5*g*remain));
    }
    p.air = up;
    const free = 1-travel;
    p.tilt = (bolt ? 1.47 : nut && p.side ? PI/2 : 0) + free*p.flip;
    p.az = p.heading + free * 3.2;
    p.spin = p.turn * free + (bolt ? PI/6 : p.heading);
    const s = Math.abs(Math.sin(p.tilt)), c = Math.cos(p.tilt);
    const support = bolt ? Math.max(s+2.42*c,.58*s-2.48*c) : s+(nut?.62:.14)*Math.abs(c);
    p.y = floor - up - r*support*C;
  }

  function roll(p,t,x,y,w,h) {
    p.visible = t >= .14;
    if (!p.visible) return;
    const endR = Math.min(67,Math.max(46,w*.055),Math.max(35,h*.115));
    const endX = w-95, endY = h-126, startR = 16;
    const impactX = Math.max(30,Math.min(x+55,endX-Math.min(w*.33,320)));
    const impactY = Math.max(h*.48,h-221), endFloor = endY+.14*endR*C;
    const flight = clamp((t-.14)/.48), u = clamp((t-.62)/1.84);
    const progress = 1-Math.pow(1-u,1.7);
    const dx = endX-impactX, dz = (endFloor-impactY)/S;
    const tip = clamp((t-2.04)/.55);
    const settle = clamp((t-2.59)/.4);
    const tumble = (1-flight)*2.65;
    const wobble = .215 * Math.sin(settle*PI*4) * Math.pow(1-settle,2);
    p.r = mix(startR,endR,progress);
    p.x = mix(x,impactX,flight)+dx*progress;
    p.floor = mix(impactY,endFloor,progress);
    p.tilt = (1.51 + .085*Math.sin(13*t))*(1-tip*tip)+tumble+wobble;
    p.az = -Math.atan2(dx,dz) + .09*Math.sin(9*t)+1.15*tip*tip+4*settle;
    // No slip: integrate distance / apparent radius as the wheel approaches.
    p.spin = Math.hypot(dx,dz)*Math.log(p.r/startR)/(endR-startR) - tumble*1.6;
    const support = p.r*(Math.abs(Math.sin(p.tilt))+.14*Math.abs(Math.cos(p.tilt)));
    const air = 26*arc((t-.62)/.265) + 6*arc((t-.885)/.137);
    const centre = p.floor-support*C;
    p.y = mix(y,centre,flight*flight)-31*arc(flight)-air;
    p.air = Math.max(0,centre-p.y);
  }

  let live;
  function stop() {
    if (!live) return;
    live.close();
    live = null;
  }
  function take() { if (live) live.take(); }

  function start(x,y,onCatch,onSound) {
    stop();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = Math.min(lite.matches?8:17,Math.max(7,Math.floor(innerWidth/68)));
    const items = [];
    for (let i=0; i<count; i++) {
      const type = ['bolt','nut','washer','bolt','nut'][i%5];
      const rnd = Math.random;
      items.push({
        type, dark:i%4===0, side:i%2===0, slot:(i+.32+.36*rnd())/count,
        radius:(type==='bolt'?9:type==='nut'?13.5:15)*(1+.3*rnd()),
        offset:(rnd()-.5)*43, speed:85+175*rnd(), delay:rnd()*.29,
        restitution:.24+.15*rnd(), inset:24+(i%2)*37+rnd()*17,
        heading:(rnd()-.5)*1.25, turn:(rnd()-.5)*22, flip:(rnd()-.5)*12
      });
    }
    const hero = {type:'washer',hero:true};
    items.push(hero);
    const layer = document.createElement('div'), canvas = document.createElement('canvas');
    layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:10003;overflow:hidden';
    canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    canvas.setAttribute('aria-hidden','true');
    const hit = document.createElement('button');
    hit.type='button';
    hit.setAttribute('aria-label','Поднять шайбу');
    hit.style.cssText='all:initial;position:absolute;pointer-events:auto;cursor:pointer;touch-action:manipulation;clip-path:ellipse(50% 50%);display:none';
    hit.onfocus = () => { hit.style.outline = '2px solid #B08968'; hit.style.outlineOffset='-12px'; };
    hit.onblur = () => { hit.style.outline='none'; };
    layer.append(canvas,hit);
    document.body.append(layer);
    const gl = window.THREE && (canvas.getContext('webgl2',{alpha:true,antialias:true}) ||
      canvas.getContext('webgl',{alpha:true,antialias:true}));
    const painter = gl ? makeWebGL(canvas,gl,items) : makeCanvas(canvas,items);
    const sounds = [[.39,'clink'],[.56,'clink'],[.69,'clink'],[.87,'clink'],[1.02,'roll'],[2.59,'ring']];
    let frame, caught=false, leaving=false, leaveAt, startAt, sound=0;
    const session = {
      close() {
        cancelAnimationFrame(frame);
        window.removeEventListener('resize',resize);
        hit.onclick=hit.onfocus=hit.onblur=null;
        painter.dispose();
        layer.remove();
      },
      take() {
        if (leaving) return;
        if (reduced) { stop(); return; }
        leaving=true;
        leaveAt=performance.now();
        cancelAnimationFrame(frame);
        draw(leaveAt);
      }
    };
    live=session;
    hit.onclick = event => {
      event.stopPropagation();
      if (leaving || caught) return;
      caught=true;
      hit.style.pointerEvents='none';
      if (typeof onCatch === 'function') onCatch();
    };
    let lastPaint=-Infinity;
    function draw(now) {
      if (live !== session) return;
      if(lite.matches&&now-lastPaint<32){frame=requestAnimationFrame(draw);return}
      lastPaint=now;
      const gone = leaving ? clamp((now-leaveAt)/600) : 0;
      if (gone===1) { stop(); return; }
      const t = reduced ? 3 : clamp(((leaving ? leaveAt : now)-startAt)/3000)*3;
      const w = innerWidth, h = innerHeight;
      for (const p of items) {
        if (p.hero) roll(p,t,x,y,w,h);
        else scatter(p,t,x,y,w,h);
        if (leaving && p.visible) {
          if (p.hero) p.y -= gone*61;
          else {
            const u=gone*gone*(3-2*gone);
            p.x=mix(p.x,w-95,u);
            p.y=mix(p.y,h-126,u)-Math.sin(u*Math.PI)*42;
            p.r*=1-u*.58;
          }
          p.air += 45*gone;
          if (p.hero) p.r *= 1-.68*gone;
        }
      }
      const clickable = t>=2.59 && !leaving;
      hit.style.display = clickable ? 'block' : 'none';
      if (clickable) {
        const hh = Math.max(24,hero.r*(S+.14*C));
        hit.style.cssText = hit.style.cssText;
        hit.style.left=(hero.x-hero.r)+'px'; hit.style.top=(hero.y-hh)+'px';
        hit.style.width=2*hero.r+'px'; hit.style.height=2*hh+'px';
      }
      canvas.style.opacity = String(1-gone*gone);
      painter.render();
      if (leaving || t<3) frame=requestAnimationFrame(draw);
      if (!reduced && !leaving && typeof onSound === 'function') {
        while (live===session && sound<sounds.length && t>=sounds[sound][0]) {
          const [at,kind]=sounds[sound++];
          if (t-at < .2 || kind!=='clink') onSound(kind);
        }
      }
    }
    function resize() {
      cancelAnimationFrame(frame);
      painter.size(innerWidth,innerHeight);
      draw(performance.now());
    }
    window.addEventListener('resize',resize);
    startAt=performance.now();
    resize();
  }
  window.Bolts={start,stop,take};
})();
