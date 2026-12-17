import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildAdapter, buildSensor } from './models.js'

// One offscreen context lights all three project views, including the dialog.
export function makeStudio(onLoss) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  renderer.domElement.addEventListener('webglcontextlost',onLoss)
  const scene=new T.Scene()
  const room=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(room,.025).texture
  scene.environmentIntensity=.64
  room.dispose()
  pmrem.dispose()
  const key=new T.DirectionalLight(0xeef7ff,2.6)
  key.position.set(3,6,4)
  const edge=new T.DirectionalLight(0x27dcff,3.7)
  edge.position.set(-2,4,-4)
  const fill=new T.HemisphereLight(0xd7e7ff,0x5982ae,.64)
  scene.add(key,edge,fill)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,50)
  camera.position.set(4,6,9)
  camera.lookAt(0,0,0)
  const models=[buildAdapter(T),buildSensor(T)].map(group=>{
    scene.add(group)
    return {group,angle:group.rotation.y,led:group.getObjectByName('status-led'),glow:group.getObjectByName('status-glow')}
  })
  let previousW=0,previousH=0
  return function render(view,t,rotation=0,tilt=0,detail=false){
    const {canvas,id}=view
    const factor=Math.min(devicePixelRatio,1.75)
    const w=Math.round(canvas.clientWidth*factor)
    const h=Math.round(canvas.clientHeight*factor)
    if(!w||!h) return
    if(w!==previousW||h!==previousH) {
      renderer.setSize(w,h,false)
      previousW=w;previousH=h
    }
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const aspect=w/h
    const size=Math.max(detail?7.15:5.85,(detail?10.7:9.8)/aspect)/2
    camera.left=-size*aspect;camera.right=size*aspect
    camera.top=size;camera.bottom=-size
    camera.updateProjectionMatrix()
    models.forEach((m,i)=>{m.group.visible=i===id})
    const {group,angle,glow,led}=models[id]
    const phase=t*.71+id*3
    group.rotation.y=angle+rotation+(detail?0:.115*Math.sin(phase))
    group.rotation.x=tilt
    group.position.y=detail?0:.08*Math.sin(phase*1.3)
    const amount=.5+.5*Math.sin(t*3.1+id)
    led.material.emissiveIntensity=.58+1.6*amount
    glow.material.opacity=.4+amount*.58
    renderer.render(scene,camera)
    const ctx=canvas.getContext('2d')
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(renderer.domElement,0,0,w,h)
  }
}
