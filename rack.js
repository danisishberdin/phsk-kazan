// Assembly and loading of a single pallet rack. All motion is a function of step time.
window.makeRack = function makeRack(THREE) {
  'use strict';
  const T = THREE;
  const root = new T.Group();
  const rack = new T.Group();
  rack.rotation.y = 25 * Math.PI / 180;
  root.add(rack);

  const sides = [-1, 1];
  const levels = [.23, 1.39, 2.55];
  const postX = 1.79, postZ = .59;
  const steel = 0x3477b6, steelEdge = 0x649bcf, navy = 0x153851;
  const alloy = 0xb5c9d6, chrome = 0xdde8ee, zinc = 0x7994a6;
  const orange = 0xff701d, amber = 0xffaa44, enamel = 0xad4310;
  const tire = 0x17222b, charcoal = 0x33414d, white = 0xf6f2ec;
  const solid = new T.MeshPhongMaterial({vertexColors:true, shininess:32, specular:0x303b43});

  // Batch fixed details into one indexed mesh per independently moving component.
  const cube = new T.BoxGeometry(1,1,1);
  const round = new T.SphereGeometry(.5, 16, 10);
  const tubes = new Map(), colors = new Map();
  const up = new T.Vector3(0,1,0), a = new T.Vector3(), b = new T.Vector3();
  const q = new T.Quaternion(), e = new T.Euler();
  const point = new T.Vector3(), normal = new T.Vector3();
  class Batch {
    constructor() {
      this.positions = [];
      this.normals = [];
      this.colors = [];
      this.indices = [];
    }
    shape(geometry,x,y,z,w,h,d,color,rotation) {
      if (!colors.has(color)) colors.set(color,new T.Color(color).convertSRGBToLinear());
      const tint = colors.get(color);
      const {position, normal:src} = geometry.attributes;
      const offset = this.positions.length / 3;
      for (let i=0; i<position.count; i++) {
        point.set(position.getX(i)*w, position.getY(i)*h, position.getZ(i)*d);
        normal.set(src.getX(i)/w, src.getY(i)/h, src.getZ(i)/d).normalize();
        if (rotation) {
          point.applyQuaternion(rotation);
          normal.applyQuaternion(rotation);
        }
        this.positions.push(point.x+x,point.y+y,point.z+z);
        this.normals.push(normal.x,normal.y,normal.z);
        this.colors.push(tint.r,tint.g,tint.b);
      }
      for (const index of geometry.index.array) this.indices.push(offset+index);
    }
    box(x,y,z,w,h,d,color,rx=0,ry=0,rz=0) {
      this.shape(cube,x,y,z,w,h,d,color,(rx||ry||rz) && q.setFromEuler(e.set(rx,ry,rz)));
    }
    oval(x,y,z,w,h,d,color) {
      this.shape(round,x,y,z,w,h,d,color);
    }
    span(start,end,w,d,color,geometry=cube) {
      a.fromArray(start);
      b.fromArray(end).sub(a);
      const length = b.length();
      a.addScaledVector(b,.5);
      this.shape(geometry,a.x,a.y,a.z,w,length,d,color,q.setFromUnitVectors(up,b.normalize()));
    }
    rod(start,end,r,color,n=8) {
      if (!tubes.has(n)) tubes.set(n,new T.CylinderGeometry(1,1,1,n));
      this.span(start,end,r,r,color,tubes.get(n));
    }
    geometry() {
      const buffer = new T.BufferGeometry();
      buffer.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
      buffer.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));
      buffer.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
      buffer.setIndex(this.indices);
      return buffer;
    }
    attach(parent, material=solid) {
      const mesh = new T.Mesh(this.geometry(),material);
      parent.add(mesh);
      return mesh;
    }
  }

  const parts = [];
  function component(step, delay, duration, offset, build) {
    const body = new Batch(), sketch = new Batch();
    // Only the structural members have outlines in the drawing.
    const frame = {
      box(...args) { body.box(...args); sketch.box(...args); },
      span(...args) { body.span(...args); sketch.span(...args); }
    };
    build(frame,body);
    const mesh = body.attach(rack,solid.clone());
    const ghost = sketch.attach(rack,new T.MeshBasicMaterial({
      color:0x2877bd, transparent:true, depthWrite:false, opacity:.15
    }));
    const edges = new T.LineSegments(new T.EdgesGeometry(ghost.geometry),new T.LineBasicMaterial({
      color:0x8acbff, transparent:true, depthWrite:false
    }));
    ghost.add(edges);
    parts.push({step, delay, duration, offset, mesh, ghost, edges});
  }

  // Two pre-braced side frames, rolled posts, anchor plates and paired connector slots.
  sides.forEach((side,i) => {
    const x = side*postX;
    component(1,i*.22,.78,[side*.48,.62,0],(frame,detail) => {
      for (const face of sides) {
        const z = face*postZ;
        frame.box(x,1.52,z,.12,2.96,.122,steel);
        frame.box(x,.02,z,.22,.04,.22,zinc);
        for (const edge of sides) {
          detail.box(x+edge*.056,1.52,z,.012,2.96,.128,steelEdge);
          detail.box(x+edge*.055,1.52,z-face*.067,.022,2.96,.015,navy);
          for (const toe of sides) {
            const bx = x+edge*.08, bz = z+toe*.078;
            detail.rod([bx,.04,bz],[bx,.057,bz],.017,chrome,6);
          }
          for (let j=0; j<25; j++) {
            detail.box(x+edge*.025,.122+j*.116,z+face*.061,.018,.045,.003,navy);
          }
        }
        detail.box(x,2.996,z,.126,.008,.13,steelEdge);
        detail.box(x,3,z,.089,.001,.083,navy);
      }
      const tie = .535;
      for (const y of [.14,2.86]) frame.box(x,y,0,.07,.063,tie*2,steel);
      for (let j=0;j<4;j++) {
        const z = j%2 ? tie : -tie;
        const y = .14+.68*j;
        frame.span([x,y,z],[x,y+.68,-z],.046,.052,zinc);
      }
      for (let j=0;j<5;j++) {
        const z = j%2 ? .565 : -.565, y = .14+.68*j;
        detail.rod([x-.068,y,z],[x+.068,y,z],.021,chrome,6);
      }
    });
  });

  // Rear beams engage first. The end plates wrap the uprights.
  levels.forEach((y,i) => {
    sides.forEach((face,j) => {
      const z = face*postZ;
      component(2,i*.166+j*.083,.62,[0,.25,face*.8],(frame,detail) => {
        frame.box(0,y,z,3.46,.126,.115,orange);
        detail.box(0,y+.053,z+face*.058,3.45,.012,.007,amber);
        detail.box(0,y-.045,z+face*.058,3.45,.011,.006,enamel);
        for (const side of sides) {
          const x = side*postX;
          detail.box(x,y,z+face*.071,.133,.237,.019,orange);
          detail.box(x-side*.068,y,z,.022,.237,.152,enamel);
          for (const pin of sides) {
            const py = y+pin*.072;
            detail.rod([x,py,z+face*.08],[x,py,z+face*.09],.019,chrome,6);
          }
        }
        if (face===1) {
          detail.box(-1.41,y,z+.064,.32,.073,.006,white);
          for (let k=0;k<8;k++) {
            detail.box(-1.54+k*.015,y,z+.068,k%3?.006:.012,.05,.004,navy);
          }
          for (let k=0;k<=i;k++) detail.box(-1.3-.04*k,y,z+.068,.024,.044,.004,navy);
        }
      });
    });

    // Each shelf consists of two folded steel panels with ribs underneath.
    sides.forEach((side,j) => {
      const x = side*.856;
      component(3,i*.16+j*.08,.63,[0,.24,1.1],(frame,detail) => {
        frame.box(x,y+.088,0,1.7,.05,1.246,alloy);
        for (let k=0;k<10;k++) {
          const sx = x-.764+k*.17;
          detail.box(sx,y+.113,0,.154,.006,1.226,k%2 ? 0xbacdd7 : 0xc3d3de);
          for (const edge of sides) detail.box(sx+edge*.064,y+.116,0,.008,.002,1.18,chrome);
          if (k%3===0) detail.box(sx,y+.033,0,.052,.061,1.059,zinc);
        }
        for (const edge of sides) detail.box(x,y+.076,edge*.624,1.7,.023,.006,zinc);
      });
    });
  });

  // Extension lines and end ticks for the three overall dimensions.
  const ticks = [];
  function measure(from,to,shift,divisions) {
    const p = new T.Vector3().fromArray(from), v = new T.Vector3().fromArray(to).sub(p);
    const d = new T.Vector3().fromArray(shift);
    for (const t of [0,1]) {
      const end = p.clone().addScaledVector(v,t);
      ticks.push(end,end.clone().addScaledVector(d,1.33));
    }
    p.add(d);
    ticks.push(p,p.clone().add(v));
    for (let i=0;i<=divisions;i++) {
      const at = p.clone().addScaledVector(v,i/divisions);
      const size = i%5 === 0 ? .25 : .1;
      ticks.push(at.clone().addScaledVector(d,-size), at.clone().addScaledVector(d,size));
    }
  }
  measure([-1.9,3,.59],[1.9,3,.59],[0,.16,0],40);
  measure([-1.9,0,.59],[-1.9,3,.59],[-.17,0,0],30);
  measure([1.9,0,-.7],[1.9,0,.7],[.17,0,0],15);
  const dimensions = new T.LineSegments(new T.BufferGeometry().setFromPoints(ticks),
    new T.LineBasicMaterial({color:0xb0dfff,transparent:true,opacity:.75,depthWrite:false}));
  rack.add(dimensions);

  // The pallet is separate from the truck so it can stay on the deck.
  const crate = new Batch();
  for (const x of [-.56,0,.56]) {
    crate.box(x,.013,0,.121,.026,.964,0xb47c44);
    for (const z of [-.41,0,.41]) crate.box(x,.063,z,.12,.074,.13,0xcc9657);
  }
  for (let j=0;j<6;j++) crate.box(0,.115,-.41+j*.164,1.27,.03,.146,0xe3b878);
  crate.box(0,.456,0,1.19,.652,.904,0xd4a468);
  for (const side of sides) {
    for (let j=0;j<5;j++) {
      crate.box(0,.2+j*.128,side*.454,1.19,.118,.008,j%2 ? 0xd0a169 : 0xdfb57b);
    }
    for (const edge of sides) {
      crate.box(edge*.55,.456,side*.471,.082,.65,.03,0xf2cc91);
      crate.box(side*.597,.456,edge*.416,.02,.65,.072,0xe6b77b);
    }
    const x = side*.433;
    crate.box(x,.458,0,.032,.671,.926,0x354854);
    crate.box(x,.28,.466,.044,.051,.009,zinc);
    // Handling arrows on the end panel.
    for (const z of [-.11,.11]) {
      const sx = side*.597;
      crate.box(sx,.48,z,.008,.21,.023,navy);
      for (const k of sides) crate.box(sx,.559,z+k*.027,.008,.088,.024,navy,k*.77);
    }
    crate.box(side*.597,.336,0,.008,.022,.34,navy);
  }
  crate.box(0,.49,.463,.53,.27,.008,white);
  crate.box(0,.577,.47,.45,.036,.007,navy);
  for (let j=0;j<21;j++) {
    crate.box(-.21+j*.021,.448,.47,j%3===0?.016:.007,.113,.008,navy);
  }
  const load = crate.attach(rack);

  // Origin of the vehicle is its front axle. The forks point down local -Z.
  const truck = new T.Group();
  rack.add(truck);
  const machine = new Batch();
  machine.box(0,.26,.532,.7,.25,1.24,charcoal);
  machine.box(0,.42,.55,.845,.168,1.27,orange);
  machine.box(0,.553,.942,.83,.278,.44,orange);
  machine.oval(0,.506,1.127,.835,.364,.35,orange);
  machine.oval(0,.306,1.117,.85,.177,.405,charcoal);
  machine.box(0,.722,.94,.748,.073,.41,tire);
  for (const s of sides) {
    const x = s*.379;
    machine.box(x,.572,.2,.11,.14,.53,orange);
    machine.box(x,.7,.126,.061,.295,.221,charcoal);
    machine.span([x,.624,.154],[x,1.504,.264],.045,.055,charcoal);
    machine.span([x,.678,1.025],[x,1.504,.965],.052,.065,charcoal);
    machine.box(x,1.51,.607,.07,.075,.87,charcoal);
    machine.box(x,1.499,.178,.088,.065,.043,white);
    machine.box(x*.77,.61,1.252,.132,.066,.023,0xc52713);
    machine.box(x*.77,.613,1.268,.091,.032,.012,0xff653b);
    machine.box(x*.949,.454,.84,.149,.032,.65,amber);
    machine.box(x*.95,.207,.506,.16,.036,.301,tire);
    // Mast channels and piston rods.
    const mx = s*.315;
    machine.box(mx,1.047,-.185,.089,1.982,.121,charcoal);
    machine.box(mx,1.05,-.253,.049,1.93,.017,zinc);
    machine.rod([mx*.68,.188,-.133],[mx*.68,1.953,-.133],.023,chrome);
    machine.rod([mx*.68,.19,-.133],[mx*.68,.957,-.133],.04,navy);
  }
  machine.box(0,2.02,-.191,.716,.058,.13,charcoal);
  machine.box(0,.19,-.195,.715,.073,.111,charcoal);
  for (let j=0;j<6;j++) machine.box(0,1.523,.219+j*.153,.71,.049,.091,charcoal);
  machine.box(0,1.549,.815,.8,.042,.461,orange);
  machine.rod([.241,1.57,.941],[.241,1.594,.941],.066,tire,12);
  machine.rod([.241,1.594,.941],[.241,1.676,.941],.048,amber,12);
  for (let j=0;j<3;j++) machine.box(0,.451+j*.049,1.303,.348,.024,.024,charcoal);
  // Seat, controls, operator in a hard hat and a high-visibility vest.
  machine.box(0,.626,.735,.405,.216,.393,navy);
  machine.box(0,.89,.906,.447,.42,.1,tire,.12);
  machine.box(0,.755,.696,.435,.081,.43,tire);
  machine.rod([0,.573,.242],[0,.983,.39],.035,charcoal);
  machine.rod([0,.961,.379],[0,.998,.39],.14,tire,14);
  machine.oval(0,.985,.678,.346,.498,.297,amber);
  machine.oval(0,1.295,.628,.226,.255,.23,0xbc825d);
  machine.oval(0,1.366,.635,.278,.174,.276,0xffbb29);
  machine.rod([0,1.34,.608],[0,1.363,.608],.155,amber,18);
  for (const side of sides) {
    const sx = side*.154;
    machine.span([sx,1.108,.681],[sx*1.35,.97,.56],.114,.115,navy);
    machine.span([sx*1.35,.97,.56],[sx*.774,1.013,.39],.092,.1,navy);
    machine.oval(sx*.774,1.013,.39,.093,.094,.1,charcoal);
    machine.span([sx*.724,.843,.655],[sx*.751,.765,.398],.14,.136,navy);
    machine.span([sx*.751,.765,.398],[sx*.75,.503,.293],.12,.117,navy);
    machine.box(sx*.627,1.065,.784,.04,.199,.025,white,-.17);
  }
  machine.attach(truck);

  const wheels = [];
  for (const side of sides) {
    for (const rear of [false,true]) {
      const radius = rear ? .166 : .204;
      const rim = new Batch();
      rim.rod([-.086,0,0],[.086,0,0],radius,tire,24);
      rim.rod([0,0,0],[side*.093,0,0],radius*.661,charcoal,20);
      rim.rod([0,0,0],[side*.099,0,0],radius*.484,alloy,16);
      rim.rod([0,0,0],[side*.11,0,0],radius*.197,navy);
      for (let j=0;j<6;j++) {
        const y = radius*.33*Math.cos(j*Math.PI/3), z = radius*.33*Math.sin(j*Math.PI/3);
        rim.rod([side*.099,y,z],[side*.107,y,z],.011,tire,6);
      }
      const wheel = rim.attach(truck);
      wheel.position.set(side*(rear?.348:.386),radius,rear?.972:0);
      wheel.rotation.order = 'YXZ';
      wheels.push({wheel,radius,rear});
    }
  }

  const carriage = new Batch();
  for (const side of sides) {
    const x = side*.264;
    carriage.box(x,.082,-.887,.099,.036,1.174,charcoal);
    carriage.box(x,.265,-.328,.099,.394,.055,charcoal);
    carriage.box(side*.36,.345,-.311,.038,.61,.038,zinc);
  }
  for (const y of [.134,.415,.638]) carriage.box(0,y,-.294,.763,.048,.077,charcoal);
  const fork = carriage.attach(truck);

  function ease(t) {
    const u = Math.max(0,Math.min(1,t));
    return u*u*(3-2*u);
  }
  function deliver(t) {
    const lane = 1.4, radius = .98, center = -.32, axle = 1.05;
    const deck = levels[1]+.117;
    const lift = ease((t-.85)/.96);
    const setDown = ease((t-2.37)/.26);
    const release = ease((t-2.63)/.12);
    const lower = ease((t-3.36)/.47);
    // Stop in front of the rack to lift the cargo, then approach in a straight line.
    const approach = lane+5.9*Math.pow(1-Math.min(1,t/1.26),1.7);
    const back = 7.3*Math.pow(Math.max(0,(t-2.75)/1.25),2.27);
    const distance = approach-lane*ease((t-1.81)/.56)+back;
    const turn = Math.max(0,distance-lane);
    const angle = Math.min(Math.PI*.5,turn/radius);
    const dx = radius*(1-Math.cos(angle))+turn-radius*angle;
    const dz = Math.min(lane,distance)+radius*Math.sin(angle);
    truck.position.set(center+dx,0,axle+dz);
    truck.rotation.y = angle;
    const base = .126+(deck+.098-.126)*lift-.098*setDown;
    fork.position.y = base-.028*release-(deck-.028-.126)*lower;
    for (const {wheel,radius,rear} of wheels) {
      wheel.rotation.x = distance/radius;
      wheel.rotation.y = rear ? .76*Math.sin(2*angle) : 0;
    }
    if (t<2.63) {
      load.position.set(truck.position.x-axle*Math.sin(angle),base,truck.position.z-axle*Math.cos(angle));
      load.rotation.y = angle;
    } else {
      load.position.set(center,deck,0);
      load.rotation.y = 0;
    }
  }
  function update(step,t) {
    for (const part of parts) {
      const {mesh,ghost,edges,offset} = part;
      const p = step===part.step ? ease((t-part.delay)/part.duration) : step>part.step ? 1 : 0;
      ghost.visible = p<1;
      if (ghost.visible) {
        ghost.material.opacity = .145*(1-p);
        edges.material.opacity = .77*(1-p);
      }
      mesh.visible = p>0;
      if (mesh.visible) {
        mesh.position.fromArray(offset).multiplyScalar(1-p);
        mesh.material.opacity = Math.min(1,p*2.7);
        mesh.material.transparent = mesh.material.opacity<1;
      }
    }
    dimensions.visible = step===0;
    load.visible = step===4;
    truck.visible = load.visible && t<4;
    if (load.visible) deliver(Math.max(0,Math.min(4,t)));
  }
  update(0,0);
  return {root,update};
};
