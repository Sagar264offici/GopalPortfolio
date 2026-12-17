import * as T from 'three'
import {makePylon} from './pylon.js'

// Coordinates are in tower units. The nearest tower has a height of 10.
const V = (x,y,z) => new T.Vector3(x,y,z)
const spans = [
  [-11,-2,-115], [-3,-1,-69], [0,-.5,-32], [0,0,0], [0,0,34]
].map(a=>V(...a))

// Triangle strips are widened in screen space so a wire remains visible in the distance.
// The same catenary serves both the conductor and the pulses travelling along it.
function lines(scene, nodes, time, resolution) {
  const points = [], offsets = [], info = [], indices = []
  nodes.forEach((p,n) => {
    for(let k=1;k<spans.length;k++) {
      const start=spans[k-1].clone().add(p), end=spans[k].clone().add(p)
      const len=end.z-start.z, sag=(n<6 ? .047 : .039)*len
      const a = len**2/(8*sag)
      function point(t){
        const v=start.clone().lerp(end,t)
        v.y+=a*(Math.cosh((t-.5)*len/a)-Math.cosh(.5*len/a))
        return v
      }
      const count = 80
      for (let i=0;i<=count;i++) {
        const t = i/count, v = point(t), d = point(t+.001).sub(point(t-.001)).normalize()
        const first = points.length/3
        for(const side of [-1,1]){
          points.push(...v.toArray())
          offsets.push(...d.toArray())
          info.push(side,n,v.z)
        }
        if(i!==count) indices.push(first,first+1,first+2, first+2,first+1,first+3)
      }
    }
  })
  const geo=new T.BufferGeometry()
  for(const [name,array] of Object.entries({position:points,tangent3:offsets,cable:info}))
    geo.setAttribute(name,new T.Float32BufferAttribute(array,3))
  geo.setIndex(indices)
  const mat=new T.ShaderMaterial({
    uniforms:{time,resolution}, transparent:true, side:T.DoubleSide, forceSinglePass:true,depthWrite:false,
    vertexShader:`
      attribute vec3 cable, tangent3;
      uniform vec2 resolution;
      varying vec4 details;
      void main(){
        mat4 mvp=projectionMatrix*modelViewMatrix;
        vec4 p=mvp*vec4(position,1.);
        vec4 q=mvp*vec4(position+tangent3,1.);
        vec2 dir=normalize((q.xy/q.w-p.xy/p.w)*resolution);
        float size=clamp(17./p.w,.18,1.8);
        float band=(cable.y>5.5 ? 2. : 19.)*size+1.;
        p.xy+=vec2(-dir.y,dir.x)*cable.x*band*2./resolution*p.w;
        details=vec4(cable.x*band,cable.y,cable.z,size);
        gl_Position=p;
      }`,
    fragmentShader:`
      varying vec4 details;
      uniform float time;
      void main(){
        float r=abs(details.x), i=details.y, z=details.z, scale=details.w;
        if(i>5.5){
          gl_FragColor=vec4(.28,.53,.69,.48*(1.-smoothstep(-.2,4.,z))*(1.-smoothstep(.1*scale,.9*scale+.45,r)));
          return;
        }
        float speed=6.+mod(i*2.7,4.);
        float lead=mod(z-time*speed+i*19.1,31.)-15.5;
        float pulse=exp(-abs(lead)*(lead>0.?4.7:.55));
        float phase=.5+.5*sin(i*4.+time*1.8+z*.6);
        float energy=.47+.15*phase+.95*pulse;
        float radius=max(.13,scale);
        float core=(1.-smoothstep(.38*radius,1.*radius+.55,r));
        float bloom=exp(-r/(radius*4.3))*(1.-smoothstep(4.,19.,r/radius));
        vec3 wire=mix(vec3(.01,.17,.35),vec3(.19,.84,1.),energy);
        wire=mix(wire,vec3(1.),pulse);
        vec3 halo=vec3(.005,.54,1.);
        float intensity=bloom*(.28+1.1*pulse+.14*phase);
        float gleam=exp(-abs(lead)*22.-r*.43/radius);
        vec3 color=mix(halo,wire,core)+gleam*vec3(1.,.42,.07);
        gl_FragColor=vec4(color,min(1.,intensity+core*.96+gleam)*(1.-smoothstep(35.,130.,-z)));
      }`
  })
  const cables=new T.Mesh(geo,mat)
  cables.renderOrder=1
  scene.add(cables)
}

// A wooded ridge carries each tower footing. The small jagged silhouette
// and the soil below it share one strip of triangles.
function ridge(scene, pos, near) {
  const xyz=[],colors=[],indices=[]
  let seed=251
  const rnd=()=>((seed=seed*16807%2147483647)-1)/2147483646
  const n=near?760:380
  const top=new T.Color(near?0x071626:0x0a2443)
  const ground=new T.Color(0x030a13)
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*(near?18:24)
    const outside=Math.max(0,Math.abs(x)-1.37)
    const fall=(x<0?.42:.22)*outside**1.42
    const y=.16+.028*Math.sin(4*x)+.067*rnd()+Math.min(1,outside)*(.14*Math.sin(x*3)+.07*Math.cos(7*x)+.16*rnd())-fall
    const c=top.clone().multiplyScalar(.45+.76*rnd())
    const opacity=near?1:Math.max(0,.83-.2*outside)
    xyz.push(x,y,1.67,x,y-.11-.05*rnd(),1.67,x,-17,1.67)
    colors.push(...c.toArray(),opacity,...ground.toArray(),opacity,...ground.toArray(),near?1:0)
    if(i>0) for(const a of [i*3,i*3+1])indices.push(a-3,a-2,a, a,a-2,a+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.setIndex(indices)
  const m=new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:near?1:.67})
  const mesh=new T.Mesh(g,m)
  mesh.rotation.y=-.5
  mesh.position.copy(pos)
  scene.add(mesh)
}

// Suspended flecks of light provide depth as the camera drifts.
function motes(scene, time, pixelRatio) {
  const xyz=[], phases=[]
  let seed=61
  const random=()=>((seed=seed*16807%2147483647)-1)/2147483646
  for(let i=0;i<335;i++){
    xyz.push((random()-.6)*27,random()*17-1,random()*19-13)
    phases.push(random()*23, random()**3, random()*.6+.35)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geom.setAttribute('phase',new T.Float32BufferAttribute(phases,3))
  const material=new T.ShaderMaterial({
    uniforms:{time,pixelRatio}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
    uniform float time,pixelRatio;
    attribute vec3 phase;
    varying float brightness;
    void main(){
      vec3 v=position;
      v.y=mod(v.y+time*.15*phase.z,17.)-.8;
      v.x+=.32*sin(phase.x+time*.36);
      vec4 p=projectionMatrix*modelViewMatrix*vec4(v,1.);
      gl_Position=p;
      gl_PointSize=clamp(18./p.w,.5,2.)*(2.+phase.y*8.)*pixelRatio;
      brightness=(.21+.61*phase.y)*(.62+.38*sin(time*1.4+phase.x));
    }`,
    fragmentShader:`
    varying float brightness;
    void main(){
      float d=length(gl_PointCoord-.5);
      float a=1.-smoothstep(.04,.49,d);
      gl_FragColor=vec4(.33,.82,1.,a*a*brightness);
    }`
  })
  const points=new T.Points(geom,material)
  points.renderOrder=3
  scene.add(points)
}

export function powerGrid(canvas, context) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.1,160)
  const time={value:0},resolution={value:new T.Vector2()},pixelRatio={value:1}
  scene.add(new T.HemisphereLight(0x96cfff,0x081d3e,1))
  function sun(color, intensity, x,y,z){
    const l=new T.DirectionalLight(color,intensity)
    l.position.set(x,y,z)
    scene.add(l)
  }
  sun(0xc2efff,1.4,-5,7,3)
  sun(0x2abfff,3.8,5,1,-4)
  sun(0x488cff,.55,0,-2,4)
  scene.fog=new T.FogExp2(0x155387,.018)
  const {group,tips,peaks,beacon} = makePylon(T)
  scene.add(group)
  ridge(scene,group.position,true)
  ridge(scene,spans[2],false)
  const beacons=[beacon]
  for (const pos of spans.slice(0,3)){
    const far=group.clone()
    far.position.copy(pos)
    scene.add(far)
    const lamp=far.getObjectByName(beacon.name)
    lamp.material=beacon.material.clone()
    beacons.push(lamp)
  }
  lines(scene,[...tips,...peaks],time,resolution)
  motes(scene,time,pixelRatio)

  // Point glints mark the receiving end of each glass insulator.
  const lamps=tips.map(p=>{
    const light=new T.Sprite(new T.SpriteMaterial({
      map:beacon.material.map, color:0x13dfff, depthWrite:false, blending:T.AdditiveBlending
    }))
    light.position.copy(p)
    light.renderOrder=2
    scene.add(light)
    return light
  })
  let w,h,ratio,xCenter,yCenter,coverage, scroll=0
  const pointer={x:0,y:0},offset={x:0,y:0}
  window.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return
    pointer.x=event.clientX/innerWidth*2-1
    pointer.y=event.clientY/innerHeight*2-1
  },{passive:true})
  function resize(){
    w=canvas.clientWidth; h=canvas.clientHeight
    const aspect=w/h, narrow=w<=740
    ratio=Math.min(devicePixelRatio,2,Math.sqrt(3700000/(w*h)))
    pixelRatio.value=ratio
    renderer.setPixelRatio(ratio)
    renderer.setSize(w,h,false)
    resolution.value.set(w,h)
    xCenter=narrow ? .65 : .744
    coverage=narrow ? Math.min(.755,aspect*1.05) : Math.min(.749,aspect*.568)
    yCenter=narrow ? .453 : .484+(.749-coverage)*.31
    camera.aspect=aspect
    camera.fov=2*Math.atan(5/17/coverage)*180/Math.PI
    camera.setViewOffset(w,h,w*(.5-xCenter),h*(.5-yCenter),w,h)
  }
  resize()
  function draw(t,still){
    time.value=t
    const dx=still?0:pointer.x,dy=still?0:pointer.y
    offset.x=still?0:T.MathUtils.lerp(offset.x,dx,.058)
    offset.y=still?0:T.MathUtils.lerp(offset.y,dy,.058)
    scroll=still?0:T.MathUtils.clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight),0,1)
    const angle=-.494+Math.sin(t*.214)*.022+offset.x*.077+scroll*.145
    const distance=17+.13*Math.cos(t*.28)-scroll*1.3
    camera.position.set(Math.sin(angle)*distance,1.83+offset.y*.42+Math.sin(t*.385)*.1+scroll*1.6,Math.cos(angle)*distance)
    camera.lookAt(-offset.x*.19,5.28+offset.y*.115+scroll*.56,0)
    lamps.forEach((l,i)=>{
      const f=.5+.5*Math.cos(t*2.44+i*5.51)
      l.scale.setScalar(.65+.38*f)
      l.material.opacity=.63+f*.32
    })
    beacons.forEach((b,i)=>{ b.material.opacity=.26+.74*Math.pow(.5+.5*Math.sin(t*2.83+i*1.14),4) })
    renderer.render(scene,camera)
  }
  return {resize,draw}
}
