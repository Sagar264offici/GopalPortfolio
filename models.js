import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// One unit spans roughly 8 mm. Boards lie in XZ, with their component side at y = 0.
function bench(T) {
  const root = new T.Group();
  root.rotation.y = Math.atan2(4, 9);
  const finish = (color, metalness = 0, roughness = .48) =>
    new T.MeshStandardMaterial({color, metalness, roughness});
  const gold = finish(0xffb535, .76, .25), tin = finish(0xb3c0ca, .79, .32);
  const resin = finish(0x121a25, .12), rubber = finish(0x0e141c, .03, .65);
  const ceramic = finish(0xcca470, .25), enamel = finish(0x007770, .31, .32);
  const black = finish(0x020406), cyan = finish(0x00ceed, .32, .25);
  const led = finish(0x8effff, .12, .27);
  led.emissive.set(0x00efff);
  led.emissiveIntensity = 1.6;
  const v = ([x,y,z]) => new T.Vector3(x,y,z);
  function part(parent, object, x, y, z) {
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }
  function group(parent, x, y, z, yaw=0) {
    const child = part(parent, new T.Group(), x,y,z);
    child.rotation.y = yaw;
    return child;
  }
  function mount(parent, geometry, material, x,y,z) {
    return part(parent, new T.Mesh(geometry,material), x,y,z);
  }
  function box(parent,m,x,y,z,w,h,d,r=0) {
    return mount(parent,r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),m,x,y,z);
  }
  function cylinder(parent,m,x,y,z,r,h,n=20) {
    return mount(parent,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
  }
  // Revolve [x,radius] pairs for stepped contacts and cable housings.
  function turned(parent,m,profile,n=40) {
    const outline = profile.map(([x,r])=>new T.Vector2(r,x));
    return mount(parent,new T.LatheGeometry(outline,n),m,0,0,0).rotateZ(-Math.PI/2);
  }
  function wire(parent,m,r,points) {
    const curve = new T.CatmullRomCurve3(points.map(v));
    mount(parent,new T.TubeGeometry(curve,points.length*5,r,12),m,0,0,0);
  }
  function print(parent,x,y,z,w,d,draw) {
    const surface=document.createElement('canvas');
    surface.width=512;
    surface.height=Math.ceil(512*d/w);
    const c=surface.getContext('2d');
    c.scale(surface.width/w,surface.height/d);
    c.translate(w/2,d/2);
    c.lineJoin='round'; c.lineCap='round';
    function line(color,weight,points) {
      c.strokeStyle=color; c.lineWidth=weight;
      c.beginPath(); points.forEach(([a,b])=>c.lineTo(a,b)); c.stroke();
    }
    function label(text,a,b,size,color='#dbf4f0') {
      c.font='bold '+(size*100)+'px monospace';
      c.fillStyle=color;
      c.textAlign='center'; c.textBaseline='middle';
      c.save(); c.scale(.01,.01); c.fillText(text,a*100,b*100); c.restore();
    }
    draw(c,line,label);
    const map=new T.CanvasTexture(surface);
    map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
    const ink=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    mount(parent,new T.PlaneGeometry(w,d),ink,x,y,z).rotateX(-Math.PI/2);
  }
  // Solder mask, exposed laminate edge, through pads and etched fan-out traces.
  function board(parent,w,d,m=enamel) {
    box(parent,m,0,-.09,0,w,.18,d,.064);
    box(parent,finish(0x728878,.4),0,-.139,0,w-.004,.021,d-.004,.01);
  }
  function traces(line, x, z, count, step, direction=1) {
    for(let i=0;i<count;i++) {
      const a=x+.1*i, b=z+step*i;
      line('#48d1b766',.019,[[x-.5,b],[a,b],[a+.34,b-.34*direction],[a+1.1,b-.34*direction]]);
    }
  }
  function pad(parent,x,z,r=.12) {
    cylinder(parent,gold,x,.009,z,r,.019,16);
    cylinder(parent,black,x,.02,z,r*.56,.006,16);
  }
  function smt(parent,x,z,w=.29,m=ceramic,angle=0) {
    const body=group(parent,x,0,z,angle);
    box(body,tin,0,w*.18,0,w,w*.32,w*.48);
    box(body,m,0,w*.22,0,w*.67,w*.36,w*.49);
  }
  function chip(parent,x,z,w,n) {
    const ic=group(parent,x,0,z);
    box(ic,black,0,.028,0,w+.07,.06,w+.07);
    box(ic,resin,0,.107,0,w,.18,w,.035);
    cylinder(ic,black,.39*w,.198,-.39*w,.05,.006);
    for (let i=0;i<n;i++) {
      const pitch=w/(n+1),p=(i-(n-1)/2)*pitch;
      box(ic,tin,p,.062,0,pitch*.52,.087,w+.19);
      box(ic,tin,0,.062,p,w+.19,.087,pitch*.52);
    }
    return ic;
  }
  function status(parent,x,z) {
    box(parent,tin,x,.039,z,.3,.078,.18);
    box(parent,led,x,.09,z,.2,.087,.16,.02);
    const tex=document.createElement('canvas');
    tex.width=tex.height=64;
    const c=tex.getContext('2d'), g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#73ffff'); g.addColorStop(.22,'#00d5ff99'); g.addColorStop(1,'#0088ff00');
    c.fillStyle=g; c.fillRect(0,0,64,64);
    const glow = new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(tex),
      blending:T.AdditiveBlending,depthWrite:false,opacity:.83}));
    glow.scale.set(1.1,1.1,1); glow.name='status-glow';
    part(parent,glow,x,.145,z);
  }
  // Bake rigid components together, retaining separate materials and the status light.
  function assemble(name) {
    root.updateMatrixWorld();
    const output=new T.Group(), batches=new Map();
    output.name=name;
    root.traverse(o=>{
      if (o.isSprite) {
        const glow=o.clone();
        o.getWorldPosition(glow.position);
        output.add(glow);
      }
      if(!o.isMesh) return;
      if(!batches.has(o.material)) batches.set(o.material,[]);
      const geo=o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      batches.get(o.material).push(geo.applyMatrix4(o.matrixWorld));
    });
    for(const [material,list] of batches) {
      const mesh=new T.Mesh(mergeGeometries(list),material);
      if(material===led) mesh.name='status-led';
      output.add(mesh);
    }
    return output;
  }
  return {root,assemble,finish,resin,black,gold,tin,cyan,enamel,ceramic,rubber,
    group,box,cylinder,turned,wire,print,board,traces,pad,smt,chip,status};
}

export function buildAdapter(THREE) {
  const {root,assemble,finish,resin,black,gold,tin,cyan,ceramic,rubber,
    group,box,cylinder,turned,wire,print,board,traces,pad,smt,chip,status} = bench(THREE);
  const receiver=group(root,-1.3,.14,-1.64,.34);
  board(receiver,4.1,2.75);
  print(receiver,0,.004,0,4,2.66,(_,line,label)=>{
    traces(line,-.85,-.54,8,.116);
    traces(line,.21,.28,5,.12,-1);
    line('#d6fffca8',.022,[[-1.02,-1],[-1.02,.81],[.82,.81],[.82,-1],[-1.02,-1]]);
    label('L   R   G',-1.43,.75,.145);
    label('TWS',.62,1.12,.19);
    label('3V7',1.46,.88,.14);
    label('ANT',1.59,-1.06,.125);
  });
  const soc=chip(receiver,-.12,-.10,1.47,11);
  print(soc,0,.204,0,1.4,1.39,(_,line)=>{
    const logo=[[-.31,-.25],[.27,.21],[0,.46],[0,-.46],[.27,-.21],[-.31,.25]];
    line('#01aacc68',.146,logo); line('#79eeff',.081,logo);
  });
  for(let i=0;i<6;i++) {
    box(receiver,gold,1.56,.018,-.75+.245*i,.68,.026,.08);
    box(receiver,gold,i%2?1.86:1.26,.018,-.63+.245*i,.08,.026,.25);
    smt(receiver,.99,-.75+.268*i,.21,i%2 ? ceramic : resin);
  }
  box(receiver,gold,1.41,.018,.72,.38,.026,.08);
  for(let i=0;i<4;i++) {
    smt(receiver,-1.32,-.38+.256*i,.365,i===2?resin:ceramic);
    smt(receiver,-1.82,-.38+.256*i,.285,i===1?ceramic:resin);
    smt(receiver,-.82+i*.269,1.114,.23,ceramic,1.57);
  }
  box(receiver,black,-1.52,.06,-.935,.77,.12,.56,.053);
  box(receiver,tin,-1.52,.177,-.935,.67,.15,.455,.073);
  for(let i=0;i<3;i++) pad(receiver,.98+i*.382,1.11,.136);
  status(receiver,.18,1.11);

  // Short stranded leads join the receiver to a panel-mount 3.5 mm output.
  const socket=group(root,-1.04,-.16,1.64,-.58);
  box(socket,resin,-.14,0,0,1.71,.87,1.01,.079);
  for(const side of [-1,1]) {
    box(socket,black,-.125,0,side*.5,.85,.55,.036,.015);
    box(socket,tin,-.29,0,side*.51,.113,.63,.045,.016);
    box(socket,gold,-.59,0,side*.51,.113,.47,.045,.016);
  }
  for(let i=0;i<3;i++) {
    const p=i-1;
    cylinder(receiver,tin,-1.43+.324*p,.06,1.08,.126,.112);
    box(socket,tin,-1.13,.19,-.291*p,.37,.096,.162,.034);
    const sx=-2.29+.306*p, sy=.238, sz=-.144-.108*p;
    const ex=-2.046+.159*p, ey=.039, ez=.982-.243*p;
    wire(root,[finish(0xdb4129),rubber,cyan][i],.058,[
      [sx,sy,sz],[sx-.14,sy+.106,sz+.28],[-3.18+.28*p,.166,.38-.102*p],
      [-3.32+.308*p,-.048,.88-.21*p],[-2.845+.281*p,-.097,1.046-.234*p],
      [ex-.359,.032,ez-.099],[ex,ey,ez]
    ]);
  }
  turned(socket,black,[[1.117,.281],[.786,.279],[.786,0]]);
  turned(socket,tin,[[.61,.3],[.61,.405],[.66,.45],[.815,.45],[.85,.417],[.85,.39],
    [1.104,.39],[1.143,.365],[1.143,.295],[1.108,.277]]);
  turned(socket,gold,[[.899,.382],[.899,.401],[.981,.401],[.981,.38]]);
  turned(socket,resin,[[1.026,.384],[1.026,.40],[1.067,.40],[1.067,.384]]);

  // Detached TRS plug with two insulating rings and a ribbed strain relief.
  const plug=group(root,.54,-.19,2.55,.69);
  turned(plug,gold,[[0,0],[.001,.086],[.138,.23],[.207,.23],[.307,.166],[.446,.218],
    [.56,.218],[.573,.175],[.627,.175],[.636,.218],[.945,.218],[.953,.175],
    [1.009,.175],[1.019,.218],[1.766,.218],[1.766,.29],[1.902,.29],[1.902,0]]);
  for(const a of [.556,.94]) turned(plug,black,[[a,.17],[a,.219],[a+.079,.219],[a+.079,.17]]);
  turned(plug,resin,[[1.849,.237],[1.849,.393],[1.905,.445],[3.328,.445],[3.396,.399],
    [3.448,.261],[4.104,.194],[4.104,0]]);
  for (let i=0;i<17;i++) {
    const a=2.148+i*.058;
    turned(plug,rubber,[[a,.44],[a+.014,.456],[a+.035,.456],[a+.049,.44]],28);
  }
  for(const a of [1.968,3.16]) turned(plug,tin,[[a,.443],[a,.452],[a+.068,.452],[a+.068,.44]]);
  turned(plug,cyan,[[3.24,.443],[3.24,.452],[3.3,.452],[3.3,.44]]);
  for(let i=0;i<5;i++) {
    const a=3.444+i*.13,r=.288-.013*i;
    turned(plug,rubber,[[a,r-.05],[a+.015,r],[a+.081,r],[a+.093,r-.05]],26);
  }
  wire(root,rubber,.167,[[3.62,-.19,.01],[3.954,-.17,-.414],[3.965,-.111,-1.34],
    [3.181,.044,-2.499],[1.885,.301,-3.13],[.85,.11,-4.448],[.864,-.1,-8]]);
  return assemble('Bluetooth audio receiver');
}

export function buildSensor(THREE) {
  const {root,assemble,finish,resin,black,gold,tin,cyan,rubber,
    group,box,cylinder,turned,wire,print,board,traces,pad,smt,chip,status}=bench(THREE);
  const node=group(root,-1.05,.197,-.56,.42);
  board(node,5.29,3.02,finish(0x044958,.32));
  print(node,0,.008,0,5.2,2.953,(_,line,label)=>{
    traces(line,-1.68,-.5,9,.117);
    traces(line,-.47,-.25,6,.12,-1);
    label('EN',-2.33,-.57,.126); label('BOOT',-2.33,.57,.121);
    line('#d9fffa99',.021,[[-2.58,-1.112],[2.57,-1.112],[2.57,1.112],[-2.58,1.112],[-2.58,-1.112]]);
    const pins=['3V3','EN','4','5','6','7','15','16','17','18','8','3','46','9','10','11','12','13','14','GND'];
    const row=['5V','GND','TX','RX','1','2','42','41','40','39','38','37','36','35','0','45','48','47','21','GND'];
    for(let i=0;i<20;i++) {
      label(pins[i],(i-9.5)*.258,1.035,.101);
      label(row[i],(i-9.5)*.258,-1.035,.101);
    }
  });
  for(const side of [-1,1]) {
    box(node,resin,0,-.322,1.293*side,5.145,.284,.245,.036);
    for(let i=0;i<20;i++) {
      const x=(i-9.5)*.258,z=1.293*side;
      pad(node,x,z,.107);
      box(node,gold,x,-.37,z,.068,1.006,.068);
      cylinder(node,tin,x,.052,z,.08,.082,8);
    }
    box(node,tin,-2.27,.116,.831*side,.477,.216,.407,.044);
    box(node,rubber,-2.27,.26,.831*side,.35,.159,.28,.051);
    smt(node,-1.704,.833*side,.34);
    smt(node,-1.706,.591*side,.34,resin);
  }
  const usb=group(node,-2.32,.206,0);
  box(usb,tin,0,0,0,.944,.407,.949,.138);
  box(usb,black,-.468,0,0,.035,.266,.817,.015);
  box(usb,resin,-.499,0,0,.05,.09,.658,.016);
  for(let i=0;i<8;i++) box(usb,gold,-.509,0,(i-3.5)*.07,.042,.094,.029);
  chip(node,-1.242,0,.799,7);
  for(let i=0;i<5;i++) smt(node,-.496,-.56+.266*i,.357,i===2?resin:undefined);
  box(node,resin,-.94,.13,-.806,.64,.257,.292,.026);
  box(node,tin,-.966,.25,-.806,.344,.08,.267,.021);
  status(node,-1.097,.805);
  const modem=group(node,.916,.056,0);
  box(modem,black,0,0,0,2.11,.145,1.79,.043);
  for(let i=0;i<13;i++) {
    box(modem,gold,0,.066,(i-6)*.132,2.22,.061,.072);
    box(modem,gold,(i-6)*.158,.066,0,.084,.061,1.866);
  }
  box(modem,tin,0,.209,0,1.991,.31,1.626,.071);
  print(modem,0,.372,0,1.875,1.529,(_,line,label)=>{
    label('ESP32-S3',0,-.112,.305,'#1c2c35');
    label('WROOM-1U',0,.157,.147,'#33424a');
    line('#324653',.021,[[-.71,.333],[.719,.333]]);
    label('2.4 GHz',0,.525,.113,'#324653');
  });
  // SMA bulkhead, hex nut and hinged external antenna.
  const radio=group(node,2.18,.177,0);
  box(radio,gold,.22,0,0,.46,.418,.513,.034);
  turned(radio,gold,[[.319,.154],[.398,.268],[1.048,.268],[1.048,.119]]);
  turned(radio,gold,[[.464,.26],[.48,.376],[.68,.376],[.701,.26]],6);
  for(let i=0;i<4;i++) {
    const a=.712+i*.071;
    turned(radio,gold,[[a,.267],[a+.03,.298],[a+.061,.267]],28);
  }
  turned(radio,black,[[.978,.202],[1.001,.398],[1.585,.398],[1.663,.289],[1.663,0]]);
  for(let i=0;i<5;i++) {
    const a=1.012+i*.106;
    turned(radio,resin,[[a,.392],[a+.017,.413],[a+.074,.413],[a+.091,.392]]);
  }
  const aerial=group(radio,1.544,0,0,.12);
  aerial.rotation.z=.025;
  turned(aerial,resin,[[0,0],[0,.211],[.36,.283],[.497,.275],[.624,.217],
    [1.776,.178],[1.828,.173],[1.862,.129],[1.882,0]]);
  turned(aerial,cyan,[[.35,.278],[.35,.288],[.41,.288],[.41,.274]]);

  // Tapered soil probe. The two interlocking electrodes are under a protective coating.
  const probe=group(root,1.37,-.587,1.801,.24);
  const outline=new THREE.Shape();
  outline.moveTo(-2.31,-.603); outline.lineTo(1.53,-.603); outline.lineTo(2.314,-.077);
  outline.lineTo(2.314,.077); outline.lineTo(1.53,.603); outline.lineTo(-2.31,.603);
  outline.closePath();
  const blade=new THREE.ExtrudeGeometry(outline,{depth:.113,bevelThickness:.016,bevelSize:.023,bevelSegments:1});
  const shaft=new THREE.Mesh(blade,resin);
  shaft.rotateX(-Math.PI/2); shaft.position.y=-.128;
  probe.add(shaft);
  print(probe,0,.008,0,4.59,1.173,(_,line,label)=>{
    line('#f2b444',.046,[[-.732,.44],[1.495,.44],[2.105,0],[1.495,-.44],[-.732,-.44]]);
    for(let i=0;i<19;i++) {
      const x=-.683+i*.115,s=i%2?1:-1;
      line('#dc8f24',.044,[[x,s*.432],[x,-s*.26]]);
    }
    line('#e9e5cc',.032,[[-.874,-.556],[-.874,.556]]);
    label('AOUT',-1.418,.438,.126);
  });
  box(probe,tin,-2.106,.151,0,.526,.328,.821,.043);
  box(probe,rubber,-2.338,.129,0,.116,.253,.697,.028);
  chip(probe,-1.421,0,.414,3);
  smt(probe,-1.412,-.438,.313);
  for(let i=0;i<3;i++) {
    const p=i-1;
    box(node,rubber,(i-9.5)*.258,-.765,1.293,.239,.507,.239,.03);
    wire(root,[finish(0xef5124),gold,cyan][i],.055,[
      [-2.759+.236*i,-.79,1.62-.105*i],[-2.529+.20*p,-1.013,1.975],
      [-2.073+.08*p,-.793,2.57+.199*p],[-1.477,-.623,2.52+.224*p],[-.84+.046*p,-.449,2.341+.203*p]
    ]);
  }
  return assemble('PahaadSaathi sensing node');
}
