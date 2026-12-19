// Палыч. Единица сцены равна трети роста. +Y вверх, +Z к зрителю.
(function () {
  'use strict';
  window.makeMaster = function makeMaster(T) {
    const V = T.Vector3, PI = Math.PI, { sin, cos, sqrt, abs, max, min, pow } = Math;
    const clamp = x => max(0, min(1, x));
    const smooth = (a,b,x) => { const k=clamp((x-a)/(b-a)); return k*k*(3-2*k); };
    const group = (parent,x=0,y=0,z=0) => {
      const g = new T.Group(); g.position.set(x,y,z);
      if(parent) parent.add(g);
      return g;
    };
    const root=group(), trunk=group(root), head=group(trunk,0,.958,.015);
    root.name='Палыч';
    const ink=0x172432, rubber=0x222531, blue=0x285286, navy=0x17315a, denim=0x356399,
      thread=0x73a3c2, steel=0xaec9d9, light=0xfff9e9, gold=0xffb019, honey=0xd56b12,
      skin=0xffb07b, cheek=0xf8996b, rose=0xd47354, hair=0x522f2b, coffee=0x34212a,
      leather=0x703d30, hide=0x994928, glove=0xfaa03a, palm=0x3c4049;

    // Собираем неподвижные детали каждого звена в один буфер на материал.
    // Цвет и локальное затемнение впекаются в вершины, включая складки и швы.
    const paint=[
      new T.MeshStandardMaterial({vertexColors:true, roughness:.74}),
      new T.MeshStandardMaterial({vertexColors:true, roughness:.33, metalness:.1}),
      new T.MeshStandardMaterial({vertexColors:true, roughness:.39, metalness:.37}),
      new T.MeshBasicMaterial({vertexColors:true})
    ];
    const bins = new Map(), shades = new Map();
    function dye(hex) {
      if(!shades.has(hex)) shades.set(hex,new T.Color(hex).convertSRGBToLinear());
      return shades.get(hex);
    }
    function add(parent,geo,hex,mat=0) {
      if(!bins.has(parent)) bins.set(parent,[]);
      const bags=bins.get(parent);
      if(!bags[mat]) bags[mat]={v:[],n:[],c:[],i:[]};
      const bag=bags[mat], offset=bag.v.length/3, a=geo.attributes, count=a.position.count;
      const p=a.position.array, n=a.normal.array, color=a.color && a.color.array;
      const c=dye(hex);
      for(let i=0;i<3*count;i+=3) {
        bag.v.push(p[i],p[i+1],p[i+2]); bag.n.push(n[i],n[i+1],n[i+2]);
        if(color) bag.c.push(color[i]*c.r,color[i+1]*c.g,color[i+2]*c.b);
        else bag.c.push(c.r,c.g,c.b);
      }
      if(geo.index) for(const j of geo.index.array) bag.i.push(offset+j);
      else for(let j=0;j<count;j++) bag.i.push(offset+j);
      geo.dispose();
    }
    function assemble() {
      for(const [parent,bags] of bins) bags.forEach(({v,n,c,i},mat)=>{
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
        geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
        geo.setIndex(i);
        const m=new T.Mesh(geo,paint[mat]);
        m.castShadow=mat!==3; m.receiveShadow=true; parent.add(m);
      });
      bins.clear();
    }
    function place(geo,x,y,z,rz,ry,rx) {
      if(rx) geo.rotateX(rx);
      if(ry) geo.rotateY(ry);
      if(rz) geo.rotateZ(rz);
      return geo.translate(x,y,z);
    }
    function ball(parent,col,x,y,z,rx,ry,rz,turn=0,mat=0,size=14) {
      add(parent,place(new T.SphereGeometry(1,size,Math.ceil(size*.68)).scale(rx,ry,rz),x,y,z,turn),col,mat);
    }
    function block(parent,col,x,y,z,w,h,d,r=.015,turn=0,mat=0,yaw=0,pitch=0) {
      r=min(r,w*.49,h*.49,d*.49);
      const seg=r>0?4:1, geo=new T.BoxGeometry(w,h,d,seg,seg,seg), p=geo.attributes.position;
      if(r>0) {
        const n=geo.attributes.normal, v=new V(), base=new V();
        for(let i=0;i<p.count;i++) {
          v.fromBufferAttribute(p,i);
          base.set(...[w,h,d].map((k,j)=>{
            const a=v.getComponent(j), b=k*.5-r;
            return Math.sign(a)*min(b,abs(a));
          }));
          v.sub(base).normalize();
          n.setXYZ(i,v.x,v.y,v.z);
          base.addScaledVector(v,r);
          p.setXYZ(i,base.x,base.y,base.z);
        }
      }
      add(parent,place(geo,x,y,z,turn,yaw,pitch),col,mat);
    }
    function rod(parent,col,a,b,r,r2=r,mat=0,N=12) {
      const x=new V(...a), y=new V(...b), u=y.clone().sub(x);
      const geo=new T.CylinderGeometry(r2,r,u.length(),N);
      geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),u.normalize())));
      x.lerp(y,.5); add(parent,geo.translate(x.x,x.y,x.z),col,mat);
    }
    function line(parent,col,pts,r,mat=0,sides=7) {
      const curve=new T.CatmullRomCurve3(pts.map(a=>new V(...a))), count=pts.length*3;
      const geo=new T.TubeGeometry(curve,count,1,sides,false), p=geo.attributes.position;
      for(let i=0;i<=count;i++) {
        const k=i/count, u=k*(pts.length-1), j=min(pts.length-2,Math.floor(u));
        const radius=Array.isArray(r)?r[j]+(r[j+1]-r[j])*(u-j):r;
        const center=curve.getPointAt(k);
        for(let b=0;b<=sides;b++) {
          const h=i*(sides+1)+b;
          p.setXYZ(h,center.x+radius*(p.getX(h)-center.x),center.y+radius*(p.getY(h)-center.y),center.z+radius*(p.getZ(h)-center.z));
        }
      }
      geo.computeVertexNormals();add(parent,geo,col,mat);
    }
    // Профиль снизу вверх. В строке — высота, полуоси, сдвиг по Z и светлота.
    function loft(parent,col,rows,mat=0,N=24,exponent=1,sculpt) {
      const verts=[],colors=[],idx=[], geo=new T.BufferGeometry();
      const sp=x=>Math.sign(x)*pow(abs(x),exponent);
      rows.forEach(([y,w,d,z=0,shade=1],j)=>{
        for(let i=0;i<N;i++) {
          const a=i*2*PI/N, x=w*sp(sin(a)), front=sp(cos(a));
          const v=[x,y,z+d*front,shade,shade,shade];
          if(sculpt) sculpt(v,front,a);
          verts.push(v[0],v[1],v[2]); colors.push(v[3],v[4],v[5]);
          const l=j*N+i, b=j*N+(i+1)%N;
          if(j) idx.push(l-N,b-N,l,b-N,b,l);
        }
      });
      const u=(rows.length-1)*N;
      for(let j=1;j<N-1;j++) idx.push(0,j+1,j,u,u+j,u+j+1);
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setIndex(idx);geo.computeVertexNormals();add(parent,geo,col,mat);
    }
    // Набор наклонных штрихов на криволинейной поверхности каски.
    function mark(parent,col,x,y,z,w,h,bend=0,tilt=0) {
      const letters=[
        [[0,0,0,1],[0,1,1,1],[1,1,1,0]],
        [[0,1,1,0],[1,1,0,0]],
        [[1,.84,.72,.99],[.72,.99,.27,.99],[.27,.99,.03,.77],[.03,.77,.03,.23],[.03,.23,.27,.01],[.27,.01,.72,.01],[.72,.01,1,.16]],
        [[0,0,0,1],[0,.46,.39,.46],[.36,.46,.95,1],[.36,.46,1,0]]
      ];
      const g=group(parent,x,y,z); g.rotation.x=tilt;
      letters.forEach((ls,i)=>ls.forEach(([x1,y1,x2,y2])=>{
        const a=(i+x1*.66-1.83)*w/3.66, b=(i+x2*.66-1.83)*w/3.66;
        const pt=(x,y)=>[x,(y-.5)*h,-x*x*bend];
        const p=pt(a,y1),q=pt(b,y2);
        rod(g,col,p,q,h*.109,h*.109,3,7);
        ball(g,col,...p,h*.109,h*.109,h*.08,0,3,7);
        ball(g,col,...q,h*.109,h*.109,h*.08,0,3,7);
      }));
    }

    // Лицо. Щёки, подбородок и виски образуют единую поверхность.
    loft(head,skin,[
      [.004,.08,.105,.118,.63],[.018,.184,.198,.106,.8],[.052,.267,.278,.077,.91],
      [.107,.337,.349,.052],[.171,.392,.386,.033],[.229,.432,.404,.013],
      [.293,.458,.412,.006],[.35,.463,.41],[.414,.45,.396],[.49,.445,.397],
      [.557,.451,.402,0,.9],[.629,.45,.405,0,.78],[.71,.442,.396,0,.56],
      [.8,.391,.36,0,.74],[.88,.27,.26],[.92,.025,.025]
    ],0,56,.93,(v,front)=>{
      if(front<=0) return;
      const x=abs(v[0]),y=v[1], bell=(x,y)=>Math.exp(-x*x-y*y);
      const blush=bell((x-.29)/.123,(y-.291)/.092);
      const chin=bell(x/.192,(y-.086)/.067);
      const eye=bell((x-.174)/.13,(y-.44)/.108);
      const beard=clamp((.194-y+x*.19)*11)*.27;
      v[2]+=(.053*blush+.051*chin-.026*eye)*front;
      v[3]*=1-.12*eye-beard;v[4]*=1-.39*blush-.28*eye-.75*beard;v[5]*=1-.32*blush-.15*eye-.5*beard;
    });
    ball(head,hair,0,.49,-.208,.466,.423,.271,0,0,26);
    const eyes=[],brows=[],whiskers=[], pupils=[];
    const mouth=group(head,0,.145,.432);
    // Уголки улыбки следуют округлости лица.
    line(mouth,0x672c2d,[[-.161,.043,-.043],[-.103,.007,-.014],[0,-.013,.002],[.11,.011,-.014],[.174,.058,-.046]],[.003,.029,.045,.029,.003],0,12);
    line(mouth,light,[[-.12,.025,-.002],[-.066,.01,.028],[.008,.006,.034],[.093,.015,.017],[.15,.048,-.022]],[.001,.016,.018,.014,.001],0,10);
    line(mouth,0xe67b67,[[-.08,-.027,.007],[.008,-.038,.031],[.082,-.022,.01]],[.001,.009,.001]);
    for(const s of [-1,1]) {
      // Подстриженные виски и пряди за ушами.
      for(let i=0;i<6;i++) {
        const a=.1+i*.265;
        ball(head,i%3?hair:0x603834,s*.405*cos(a),.377+i*.004,-.384*sin(a)-.047,.082,.148,.086,-s*.13);
      }
      ball(head,cheek,s*.457,.343,-.006,.108,.13,.087,-s*.21,0,20);
      ball(head,rose,s*.494,.347,.059,.049,.075,.033,-s*.21);
      ball(head,skin,s*.477,.32,.073,.035,.038,.03);
      line(head,hair,[[s*.34,.68,.197],[s*.404,.595,.164],[s*.418,.479,.14],[s*.426,.384,.118]],[.117,.089,.056,.004],0,12);
      line(head,0xaf8471,[[s*.43,.563,.198],[s*.447,.476,.176],[s*.437,.414,.141]],[.002,.01,.001]);
      const x=s*.175;
      const eye=group(head,x,.441,.358);
      eye.rotation.y=s*.27; eyes.push(eye);
      ball(eye,0xbb684e,0,.006,-.013,.129,.135,.074,-s*.084,0,24);
      ball(eye,light,0,0,0,.123,.123,.081,-s*.084,0,24);
      const pupil=group(eye,-s*.014,-.002,.073);pupils.push(pupil);
      ball(pupil,0x172032,0,0,0,.072,.078,.024,0,0,22);
      ball(pupil,0x30868a,0,-.005,.004,.064,.069,.025,0,1,20);
      ball(pupil,0x181325,0,.003,.014,.05,.058,.02,0,0,20);
      ball(pupil,0xfffffb,-.019,.032,.033,.019,.019,.007,0,3,10);
      ball(pupil,0xfffcf6,.028,-.024,.032,.008,.008,.005,0,3,9);
      line(eye,hair,[[-.122,.013,.008],[-.088,.088,.027],[0,.121,.023],[.088,.088,.027],[.122,.013,.008]],[.001,.008,.012,.008,.001]);
      const brow=group(head,x,.598,.391);
      brow.rotation.y=s*.45;brows.push(brow);
      line(brow,hair,[[-s*.119,-.011,0],[-s*.079,.009,.02],[s*.006,.028,.022],[s*.085,.024,.002],[s*.164,-.016,-.038]],[.008,.036,.039,.028,.001],0,12);
      line(brow,0x86513b,[[-s*.084,.028,.043],[s*.012,.049,.052],[s*.095,.034,.022]],[.001,.005,.001]);
      // Пышные усы с завитыми вверх концами и отдельными светлыми волосками.
      const w=group(head,0,.247,.451); whiskers.push(w);
      const path=[[s*.002,.002,.013],[s*.061,.012,.042],[s*.133,-.004,.027],[s*.216,-.024,-.016],[s*.276,-.007,-.056],[s*.318,.041,-.093]];
      line(w,hair,path,[.022,.067,.071,.056,.031,.001],0,14);
      for(let j=0;j<3;j++) {
        const p=path.map(([x,y,z],i)=>[x,y+(j-1)*[.001,.029,.035,.026,.015,.001][i]+.003,z+[0,.067,.071,.055,.03,0][i]-(j===1?0:.007)]);
        line(w,[coffee,0x714638,0x9f7158][j],p,[.001,.006,.006,.005,.002,.001]);
      }
    }
    ball(head,skin,0,.393,.385,.087,.131,.098,0,0,22);
    ball(head,cheek,0,.33,.475,.13,.095,.135,0,0,30);
    for(const s of [-1,1]) {
      ball(head,rose,.061*s,.274,.556,.019,.009,.014,s*.16);
    }

    // Каска с формованным козырьком, рёбрами жёсткости и затылочным фиксатором.
    const lid=group(head), winter=group(head), goggles=group(head);
    loft(lid,honey,[[.673,.496,.468],[.679,.519,.487],[.71,.521,.491],[.72,.502,.476]],0,44);
    loft(lid,gold,[[.691,.498,.473,0,.8],[.71,.521,.485],[.75,.516,.48],[.818,.5,.463],[.882,.481,.442],[.949,.437,.406],[1.016,.371,.342],[1.065,.284,.26],[1.095,.176,.175],[1.108,.066,.071]],1,48);
    loft(lid,gold,[[.662,.516,.53,.04,.65],[.675,.557,.577,.05,.92],[.697,.556,.574,.052],[.718,.505,.487]],1,52,.9,(v,f)=>v[1]-=.028*max(f,0)**3);
    for(let i=-1;i<=1;i++) {
      const x=i*.202,d=abs(i)*.041;
      line(lid,gold,[[x,.902-d,.409],[x,1.02-d,.296],[x,1.093-d,.121],[x,1.099-d,-.061],[x,1.047-d,-.238],[x,.958-d,-.355],[x,.78-d,-.42]],[.012,.03,.035,.035,.032,.025,.006],1,10);
    }
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) block(lid,honey,s*(.493-i*.004),.804,.043-i*.065,.028,.073,.023,.009,.25*s,0,0,-.28);
      block(lid,light,s*.486,.762,.127,.027,.059,.181,.009,.1*s,1,-s*.28);
    }
    block(lid,ink,0,.649,-.467,.239,.093,.069,.027);
    mark(lid,0x0d2751,0,.832,.476,.421,.123,1.18,-.34);
    // Ушанка крепится к той же голове.
    loft(winter,navy,[[.573,.485,.44],[.685,.536,.493],[.933,.511,.465],[1.014,.436,.389],[1.047,.253,.255]],0,32,.74);
    block(winter,0x8c7265,0,.811,.372,.874,.318,.247,.109);
    for(const s of [-1,1]) {
      block(winter,0x645653,s*.506,.513,-.023,.21,.65,.378,.103,s*.105);
      ball(winter,0x947b68,s*.515,.514,.116,.129,.333,.089,s*.107);
      for(let i=0;i<12;i++)
        ball(winter,i%2?0x947b68:0x8d7465,s*(.04+i*.034),.753+.024*sin(i*7),.463,.065,.09,.049,s*.12,0,10);
      line(winter,coffee,[[s*.566,.262,.015],[s*.556,.126,.041],[s*.602,-.025,.105]],.012);
    }
    block(winter,navy,0,.84,.504,.414,.151,.032,.014);
    mark(winter,light,0,.84,.53,.337,.084);
    // Защитная оправа в режиме резки.
    for(const s of [-1,1]) {
      line(goggles,ink,[[s*.032,.477,.497],[s*.087,.554,.508],[s*.218,.561,.489],[s*.348,.53,.425],[s*.351,.402,.414],[s*.259,.335,.47],[s*.145,.342,.506],[s*.073,.411,.528],[s*.032,.477,.497]],.021,1);
      line(goggles,ink,[[s*.351,.482,.43],[s*.449,.467,.274],[s*.483,.435,.048]],.023);
    }
    rod(goggles,ink,[-.04,.477,.5],[.04,.477,.5],.024);

    // Рабочая куртка и нагрудник. Низ куртки уходит под пояс.
    loft(trunk,blue,[[-.085,.318,.232,0,.68],[-.056,.396,.275,0,.85],[.043,.455,.316,.012],
      [.115,.463,.325,.013],[.176,.464,.334,.02],[.224,.461,.324,.028,.79],
      [.28,.467,.34,.031],[.405,.474,.354,.028],[.503,.461,.347,.021],[.63,.439,.323,.012],[.727,.433,.284],
      [.795,.433,.247],[.865,.382,.207],[.923,.248,.18],[.936,.178,.147]],0,32,.87);
    loft(trunk,skin,[[.825,.204,.186,0,.68],[.96,.183,.189,0,.76],[1.135,.19,.173]],0);
    loft(trunk,navy,[[.807,.276,.253],[.839,.281,.244],[.947,.235,.215],[.967,.21,.206]],0);
    for(const s of [-1,1]) {
      // Накладные карманы, отстрочка, лямки и пряжки.
      block(trunk,navy,s*.159,.831,.227,.259,.141,.064,.03,-s*.59,0,s*.33,.415);
      line(trunk,gold,[[s*.069,.697,.307],[s*.17,.749,.273],[s*.284,.847,.175]],[.004,.012,.007]);
      line(trunk,navy,[[s*.226,.561,.318],[s*.239,.667,.283],[s*.282,.821,.203],[s*.289,.895,.064],[s*.285,.865,-.121],[s*.222,.682,-.264],[s*.043,.398,-.286]],.068,0,10);
      block(trunk,steel,s*.236,.611,.319,.136,.112,.042,.016,-s*.114,2,s*.32,.23);
      block(trunk,ink,s*.235,.623,.34,.102,.049,.015,.006,-s*.114,0,s*.32,.23);
      block(trunk,navy,s*.228,.563,.343,.086,.102,.025,.009,-s*.114,0,s*.32,.23);
      ball(trunk,gold,s*.229,.542,.362,.024,.024,.014,0,1,10);
      line(trunk,thread,[[s*.337,.282,.289],[s*.304,.417,.312],[s*.301,.543,.279]],[.001,.005,.002]);
      line(trunk,navy,[[s*.266,.141,-.26],[s*.152,.288,-.304],[s*.025,.407,-.289]],.048);
    }
    block(trunk,navy,0,.413,.363,.389,.205,.048,.021);
    block(trunk,denim,0,.409,.38,.361,.18,.033,.016);
    block(trunk,navy,0,.506,.382,.377,.039,.037,.011);
    line(trunk,thread,[[-.158,.47,.399],[-.151,.36,.399],[0,.336,.399],[.151,.36,.399],[.158,.47,.399]],.004);
    for(let i=0;i<2;i++) {
      const x=.067+i*.05;
      rod(trunk,i?0xe15027:gold,[x,.495,.361],[x+.013,.569+i*.034,.345],.015,.015,1);
      rod(trunk,steel,[x+.013,.56+i*.035,.35],[x+.014,.58+i*.034,.343],.015,.015,2);
    }
    // Снежинка на кармане.
    for(let i=0;i<3;i++) {
      const x=cos(PI*i/3)*.058,y=sin(PI*i/3)*.058;
      rod(trunk,light,[-.065-x,.417-y,.402],[-.065+x,.417+y,.402],.006);
      for(const s of [-1,1]) for(const q of [-1,1])
        rod(trunk,light,[-.065+s*.62*x,.417+s*.62*y,.402],[-.065+s*.84*x+y*q*.25,.417+s*.84*y-x*q*.25,.402],.005);
    }
    loft(trunk,leather,[[.089,.451,.325,.015,.65],[.102,.473,.353,.015],[.208,.475,.361,.023],[.228,.467,.35,.024]],0,32,.8);
    block(trunk,ink,0,.159,.371,.244,.155,.05,.024);
    block(trunk,steel,0,.16,.395,.218,.14,.044,.02,0,2);
    block(trunk,leather,0,.16,.415,.148,.085,.014,.006);
    block(trunk,steel,.052,.16,.426,.106,.022,.021,.006,0,2);
    for(const s of [-1,1]) {
      block(trunk,navy,s*.197,.159,.357,.065,.183,.042,.019,0,0,s*.284);
    }
    const pocket=group(trunk,-.384,.104,.229);
    pocket.rotation.y=-.83;
    block(pocket,coffee,0,-.015,0,.313,.32,.115,.039,-.062);
    block(pocket,hide,0,-.055,.052,.305,.247,.097,.038,-.062);
    block(pocket,leather,0,.039,.075,.33,.06,.091,.022,-.062);
    for(const s of [-1,1]) ball(pocket,steel,s*.115,.033,.12,.014,.014,.008,0,2,8);
    line(pocket,0xca8048,[[-.133,.008,.09],[-.109,-.143,.104],[.091,-.154,.104],[.13,.004,.094]],.005);
    // Рукоятки отвёрток и ключ, выступающие из подсумка.
    for(let i=0;i<2;i++) {
      const x=-.098+i*.054;
      rod(pocket,ink,[x,.045,.045],[x-.025,.198+i*.046,.046],.025,.028,0,9);
      rod(pocket,i?gold:0xe45838,[x-.02,.15,.046],[x-.025,.198+i*.046,.046],.029,.025,1,9);
    }
    rod(pocket,steel,[.065,.024,.042],[.102,.235,.042],.027,.023,2);
    line(pocket,steel,[[.045,.289,.042],[.05,.23,.042],[.106,.201,.042],[.154,.242,.042],[.145,.305,.042]],[.007,.022,.026,.022,.007],2);
    const tape=group(trunk,.383,.119,.257);
    tape.rotation.y=.72;
    block(tape,ink,0,0,0,.218,.207,.127,.05,.086);
    block(tape,gold,0,0,.028,.216,.2,.121,.049,.086,1);
    rod(tape,ink,[.003,.009,.088],[.003,.009,.1],.072,.072,0,20);
    rod(tape,steel,[.003,.009,.099],[.003,.009,.107],.045,.045,2,20);

    // Все звенья направлены вниз по локальной оси Y. Кисти и ботинки
    // ориентированы отдельно, чтобы стопа в опорной фазе оставалась на земле.
    const limbs=[];
    for(const s of [-1,1]) {
      const thigh=group(root), calf=group(root), boot=group(root);
      loft(thigh,navy,[[-.492,.108,.122,0,.72],[-.444,.161,.175,.006],[-.388,.171,.172,.003,.87],
        [-.331,.184,.193,.015],[-.296,.167,.178,.002,.82],[-.218,.191,.209],[0,.211,.244],[.048,.195,.214]],0,20,.78);
      loft(calf,blue,[[-.339,.13,.148,0,.6],[-.278,.16,.159],[.026,.167,.168],[.092,.129,.117]],0,18,.84);
      loft(calf,navy,[[-.268,.159,.159],[-.236,.177,.176],[-.182,.173,.176],[-.155,.157,.161]],0,20,.85);
      loft(calf,steel,[[-.245,.18,.181],[-.206,.181,.18]],0,20,.85);
      block(calf,ink,0,-.024,.142,.258,.225,.107,.05);
      block(calf,0x354256,0,-.018,.168,.233,.206,.091,.041);
      for(let i=0;i<3;i++) block(calf,ink,0,.026-i*.049,.211,.147,.014,.011,.005);
      loft(boot,rubber,[[-.168,.171,.265,.085],[-.144,.195,.297,.089],[-.077,.196,.299,.088],[-.049,.177,.273,.072]],0,24,.6);
      loft(boot,leather,[[-.085,.191,.295,.088],[-.038,.193,.289,.086],[.043,.184,.277,.076],[.097,.174,.198,.027],[.188,.161,.166,-.002],[.215,.147,.146]],0,24,.69);
      loft(boot,ink,[[.139,.165,.161],[.156,.177,.177],[.197,.176,.175],[.214,.157,.163]],0,20,.73);
      loft(boot,0x39303a,[[-.074,.183,.135,.247],[-.027,.188,.139,.25],[.011,.175,.139,.244],[.045,.151,.113,.232],[.069,.101,.077,.226]],0,22,.75);
      for(let j=0;j<3;j++)
        line(boot,0xd18c52,[[-.1,.132-j*.032,.134+j*.031],[0,.138-j*.032,.178+j*.038],[.1,.13-j*.032,.134+j*.031]],.009);
      for(let j=-2;j<=2;j++) {
        block(boot,ink,0,-.16,.077+j*.106,.345-abs(j)*.013,.018,.077,0);
      }

      const sleeve=group(root), lower=group(root), hand=group(root), fingers=[];
      loft(sleeve,blue,[[-.478,.094,.091],[-.446,.134,.138],[-.398,.153,.143],[-.365,.143,.152,0,.86],
        [-.301,.165,.158],[-.232,.147,.153],[-.095,.177,.18],[.012,.17,.172],[.09,.135,.141],[.128,.074,.071],[.135,.019,.016]],0,20,.92);
      loft(sleeve,navy,[[-.251,.146,.16],[-.207,.167,.17],[-.092,.183,.183],[-.079,.176,.181]],0,20);
      loft(sleeve,steel,[[-.2,.17,.173],[-.126,.18,.18]],0,20);
      loft(sleeve,gold,[[-.214,.17,.173],[-.197,.172,.175]],0,20);
      loft(lower,denim,[[-.337,.103,.112],[-.287,.127,.125],[-.208,.134,.133],[-.167,.151,.147],[-.121,.14,.143,0,.82],[-.066,.15,.152],[.023,.135,.137],[.065,.114,.117]],0,18);
      loft(lower,ink,[[-.352,.109,.106],[-.333,.128,.126],[-.233,.14,.14],[-.211,.138,.136]],0,18);
      loft(lower,glove,[[-.287,.134,.133],[-.246,.143,.141]],0,18);
      // В исходном положении пальцы смотрят вниз, ладонь вперёд.
      ball(hand,glove,0,.003,0,.147,.141,.1,0,0,16);
      ball(hand,palm,0,-.015,.024,.139,.118,.089,0,0,14);
      for(let j=0;j<4;j++) {
        const x=s*(j-1.5)*.064, len=[.118,.133,.125,.095][j];
        const f=group(hand,x,-.081+.012*abs(j-1),.012);
        f.rotation.order='ZXY';
        ball(f,glove,0,-len*.44,0,.038,len*.67,.061,0,0,10);
        ball(f,palm,0,-len*.77,.021,.037,len*.53,.056,0,0,10);
        fingers.push(f);
      }
      ball(hand,glove,-s*.123,-.019,.066,.059,.11,.061,-s*.515,0,12);
      ball(hand,palm,-s*.155,-.069,.087,.052,.071,.056,-s*.485,0,10);
      limbs.push({s,thigh,calf,boot,sleeve,lower,hand,fingers});
    }

    // Реквизит привязан к рукам и рабочей поверхности.
    const tool=group(root), disk=group(tool,-.47,-.083,0), tip=group(disk,0,-.249,0);
    const rail=group(root,0,.98,.69), folder=group(root), crate=group(root), mug=group(root);
    const mouthPoint=group(head,0,.16,.51);
    block(rail,steel,0,-.056,0,2.38,.115,.22,.006,0,2);
    block(rail,ink,-1.191,-.056,0,.007,.084,.185,.002);
    for(const s of [-1,1]){
      block(rail,navy,s*.86,-.52,0,.083,.948,.124,.006);
      block(rail,ink,s*.86,-.929,0,.155,.083,.59,.009);
    }
    rod(tool,ink,[-.42,0,0],[.5,0,0],.083,.076,1);
    rod(tool,0xc54625,[-.28,0,0],[.24,0,0],.118,.103,1);
    rod(tool,steel,[-.56,0,0],[-.275,0,0],.097,.107,2);
    rod(tool,ink,[-.31,.026,0],[-.31,.24,.18],.046,.058,1);
    for(let i=0;i<6;i++)block(tool,ink,.12-i*.032,0,.112,.016,.079,.011,.003);
    rod(disk,0x354151,[0,0,-.02],[0,0,.02],.25,.25,2,48);
    rod(disk,ink,[0,0,.021],[0,0,.024],.207,.207,0,48);
    rod(disk,gold,[0,0,.025],[0,0,.028],.134,.134,1,36);
    rod(disk,steel,[0,0,.029],[0,0,.053],.063,.063,2,20);
    const rotor=group(disk);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      rod(rotor,light,[cos(a)*.143,sin(a)*.143,.026],[cos(a)*.188,sin(a)*.188,.026],.005,.003);
    }
    add(tool,place(new T.TorusGeometry(.26,.025,8,28,PI),-.47,-.083,.016,0),ink);
    block(folder,leather,0,0,0,.81,.76,.048,.035);
    block(folder,light,0,0,.033,.739,.68,.018,.006);
    block(folder,steel,0,.327,.055,.25,.102,.034,.01,0,2);
    mark(folder,blue,-.17,.197,.052,.25,.057);
    for(let j=0;j<5;j++)block(folder,thread,0,.07-j*.052,.05,.59,.012,.007,.001);
    line(folder,0x208359,[[.104,-.219,.053],[.17,-.272,.053],[.31,-.166,.053]],.017);
    block(crate,0xb6441d,0,0,0,.93,.35,.53,.025);
    block(crate,ink,0,.177,0,.87,.02,.46,.008);
    block(crate,gold,0,.146,0,.975,.061,.55,.009);
    block(crate,navy,0,.005,.268,.42,.13,.021,.005);
    mark(crate,light,0,.005,.284,.347,.08);
    for(let j=0;j<15;j++){
      const x=(j%5-2)*.16,z=(Math.floor(j/5)-1)*.134;
      rod(crate,steel,[x,.16,z],[x+.037,.23+.064*cos(j),z+.025],.068,.068,2,6);
    }
    rod(mug,0xedc16f,[0,-.137,0],[0,.135,0],.107,.127,1,24);
    rod(mug,coffee,[0,.134,0],[0,.138,0],.112,.112,0,24);
    add(mug,place(new T.TorusGeometry(.076,.02,8,18),.131,.013,0,0),ink);
    add(mug,place(new T.TorusGeometry(.127,.009,6,26),0,.136,0,0,0,PI/2),light);
    const vapour=group(mug,0,.14,0);
    for(const s of [-1,1])line(vapour,0xdfebf5,[[s*.047,0,0],[s*.029,.077,0],[s*.069,.17,.01],[s*.033,.26,0]],[.003,.009,.006,.001]);
    // У бутерброда две съедобные части. На каждом укусе остаётся меньше хлеба.
    const lunch=group(root), pieces=[];
    for(let i=0;i<3;i++){
      const piece=group(lunch,(i-1)*.151,0,0);pieces.push(piece);
      for(const s of [-1,1]){
        block(piece,0xae551e,0,s*.081,0,.158,.073,.301,.02);
        block(piece,0xffda8c,0,s*.093,0,.154,.059,.287,.015);
      }
      block(piece,0xfab71e,0,.034,.003,.16,.03,.325,.01);
      block(piece,0xc04831,0,-.003,0,.156,.041,.302,.013);
      for(let j=0;j<3;j++)ball(piece,0x679835,(j-1)*.05,-.034,.118,.053,.027,.063,.17*(j-1),0,8);
      for(let j=0;j<3;j++)ball(piece,light,.032*sin(i+j),.125,(j-1)*.071,.016,.005,.008,0,0,8);
    }
    const reel=group(root),strip=group(root);
    block(reel,ink,0,0,0,.31,.3,.18,.05);
    block(reel,gold,0,0,.035,.275,.26,.159,.05);
    rod(reel,ink,[0,0,.11],[0,0,.129],.076,.076,1,16);
    block(strip,gold,.5,0,0,1,.102,.016,.004);
    for(let j=0;j<24;j++)block(strip,ink,j/24,.03,.012,.008,j%4?.03:.054,.008,.001);
    block(strip,steel,0,0,0,.023,.163,.052,.004);
    // Сумма и габариты берутся из текущего калькулятора, без второго расчёта.
    let paper, print;
    function setEstimate(dimensions,amount){
      if(!paper){
        paper=document.createElement('canvas');paper.width=768;paper.height=384;
        const map=new T.CanvasTexture(paper);map.encoding=T.sRGBEncoding;
        print=new T.Mesh(new T.PlaneGeometry(.714,.357),new T.MeshBasicMaterial({map}));
        print.position.set(0,-.025,.06);folder.add(print);
      }
      const g=paper.getContext('2d');
      if(!g||!g.fillRect)return;
      g.fillStyle='#fffaef';g.fillRect(0,0,768,384);
      g.fillStyle='#1b3c58';g.font='600 55px sans-serif';g.fillText(dimensions,35,85,692);
      g.fillStyle='#b08968';g.fillRect(35,124,694,5);
      g.fillStyle='#112735';g.font='700 92px sans-serif';g.fillText(amount,35,260,692);
      g.fillStyle='#486676';g.font='500 33px sans-serif';g.fillText('ПРЕДВАРИТЕЛЬНАЯ СМЕТА',35,340);
      print.material.map.needsUpdate=true;
    }
    const collar=group(trunk);
    loft(collar,0xaa3919,[[.82,.34,.292],[.913,.354,.269],[.977,.27,.25]],0);
    block(collar,0xb34520,-.295,.695,.256,.14,.41,.068,.025,-.18);
    assemble();
    const down=new V(0,-1,0);
    function link(bone,a,b,len){
      const d=b.clone().sub(a);
      bone.position.copy(a);bone.scale.y=d.length()/len;
      bone.quaternion.setFromUnitVectors(down,d.normalize());
    }
    function update(mode,t,p=0,lx=0,ly=0,speaking=false,extension=1){
      const cut=mode==='cut',cold=mode==='cold',fall=mode==='drop',est=mode==='estimate',
        wave=mode==='wave',reach=mode==='reach',rack=mode==='rack',tea=mode==='tea',tap=mode==='tap';
      const bell=(a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
      const bend=cut?bell(.15,1,3.4,4.52):reach?bell(0,.84,1,1.56):fall?bell(.54,.96,1.04,1.76)*.52:0;
      const wobble=cold?sin(29*t)*.012:0,walk=mode==='walk'||(fall||wave)&&t<.88?sin(t*9)*(1-smooth(.53,.88,t)):0;
      const measure=mode==='measure',span=measure?bell(.04,.48,1.12,1.65):0;
      const bite=tea?bell(.48,1.24,1.55,2.12)+bell(4.5,5.15,5.5,6.12):0;
      const chew=tea?bell(1.38,1.58,2.46,2.79)+bell(5.36,5.58,6.24,6.54):0;
      const lift=wave?bell(0,.39,1.7,2.14):tea?bell(2.42,3.15,3.94,4.52):0;
      if(tea){lx=-.25*bite+.16*lift;ly=.5*bite-.35*lift}
      const hip=.989-bend*(reach?.36:.105)+abs(walk)*.059+.012*sin(t*3);
      trunk.position.set(wobble,hip,0);
      trunk.rotation.set(bend*(reach?.77:.29),cut?-.19*bend:0,fall?-.29*bend:0);
      head.rotation.set((cut||reach?.242*bend:0)+ly*.14+(tap?.16*sin(17*t)*(1-p):.03*cos(t*2.7)),lx*.36+sin(t*1.5)*.069-(cut?.34*bend:0),wobble+lift*.092);
      lid.visible=!cold;winter.visible=collar.visible=cold;goggles.visible=cut;
      eyes.forEach((eye,i)=>{
        eye.scale.y=max(.064,1-pow(max(0,cos(t*1.91+1.31)),244));
        pupils[i].position.x=(i?-.014:.014)+lx*.032;
        pupils[i].position.y=-ly*.023-(bend*.026);
        brows[i].position.y=.598+.033*lift+.034*(tap||fall?1:0)+.009*sin(t*3+i);
        whiskers[i].position.y=.247+(speaking?.016*abs(sin(t*16)):.003*sin(t*3));
      });
      mouth.scale.y=speaking?1+1.46*abs(sin(t*14)):1+.82*bite+.56*chew*sin(t*16);
      head.position.y=.958+.014*chew*sin(t*16);
      lunch.visible=tea;
      const eaten=Number(t>1.43)+Number(t>5.34);
      pieces.forEach((v,i)=>v.visible=i<3-eaten);
      lunch.position.set(-.49+(.365+.134*Number(t>3))*bite,1.37+.71*bite,.59+.075*bite);
      lunch.rotation.z=.12-.24*bite;
      lunch.rotation.x=.16+.18*bite;
      vapour.scale.y=.74+.24*sin(t*4);
      vapour.rotation.z=.17*sin(t*3);
      reel.visible=strip.visible=measure;tape.visible=!measure;
      const half=.19+(.17+.34*clamp(extension))*span;
      reel.position.set(half,1.42,.605);
      strip.position.set(-half,1.42,.59);strip.scale.x=half*2;
      tool.visible=rail.visible=cut;folder.visible=est;crate.visible=fall;mug.visible=tea;
      tool.position.set(.26-.24*bend+.016*sin(t*12)*bend,1.72-.41*bend,.69);
      rotor.rotation.z=-t*33;
      crate.position.set(.056*sin(8*t),1.324-.991*smooth(.66,1.15,t),.628+.22*bend);
      crate.rotation.z=-1.52*smooth(.71,1.13,t);
      folder.position.set(0,1.36+.13*smooth(.04,.64,t),.625);folder.rotation.x=-.21;
      mug.position.set(.45-.45*lift,1.28+.741*lift,.659);mug.rotation.x=-.55*lift;
      const serving=tea?bell(0,.32,6.42,6.89):0;
      lunch.scale.setScalar(serving);mug.scale.setScalar(serving);
      trunk.updateMatrix();tool.updateMatrix();crate.updateMatrix();
      for(const {s,thigh,calf,boot,sleeve,lower,hand,fingers} of limbs){
        const foot=new V(s*.278,.17+max(0,s*walk)*.165,s*walk*.218);
        const knee=new V(s*(.261+bend*.085),.551+.087*max(0,s*walk)-.113*bend,.062+.145*s*walk+.26*bend);
        link(thigh,new V(s*.211,hip,0),knee,.438);link(calf,knee,foot,.365);
        boot.position.copy(foot);boot.rotation.y=s*.156;
        const shoulder=new V(s*.42,.747,.003).applyMatrix4(trunk.matrix);
        const wrist=new V(s*.618,hip-.025+.03*sin(t*2.5),.159-.218*walk*s);
        if(cut)wrist.set(s<0?-.31:.365,s<0?.215:0,s<0?.156:0).applyMatrix4(tool.matrix);
        if(cold)wrist.set(-s*.168,1.42+s*.117+wobble,.487);
        if(fall)wrist.set(s*.48,0,0).applyMatrix4(crate.matrix).lerp(new V(s*.66,1.09,.39),smooth(.64,.9,t));
        if(est)wrist.set(s*.412,1.361+.046*sin(t*3),.65);
        if(rack)wrist.set(s*.436,1.32+.54*sin(PI*p),.625);
        if(measure)wrist.set(s*(half+.066),1.38,.488);
        if(s>0&&tea)wrist.lerp(mug.position.clone().add(new V(.192,0,0)),serving);
        if(s<0&&tea)wrist.lerp(lunch.position.clone().add(new V(-.169,-.082,-.022)),serving);
        if(s>0&&wave)wrist.lerp(new V(.756+.133*sin(t*12),2.247,.309),lift);
        if(s>0&&reach)wrist.lerp(new V(.66,.62,1.22),bend);
        const elbow=shoulder.clone().lerp(wrist,.49);
        elbow.x+=s*(cold?.26:.132);elbow.y-=wave&&s>0?.116:.131;elbow.z-=.125;
        if(wave&&s>0)elbow.x+=lift*.192;
        link(sleeve,shoulder,elbow,.418);link(lower,elbow,wrist,.375);
        hand.position.copy(wrist);
        hand.rotation.set(cut?-.9:cold?-1.27:-.17,cut||est?-s*.73:0,wave&&s>0?lift*(PI+.32*sin(t*12)):s*.12);
        hand.scale.setScalar(1+(s>0&&reach?.59*bend:0));
        fingers.forEach((finger,i)=>finger.rotation.x=(cut||tea||est||fall||measure?1.13:reach?smooth(.78,1.08,t)*1.58:.17)+.042*i);
      }
    }
    update('idle',0);
    return {root,update,tip,hand:limbs[1].hand,mouthPoint,crate,setEstimate};
  };
})();
