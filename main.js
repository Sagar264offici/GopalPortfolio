import {powerGrid} from './grid.js'
import {makeStudio} from './projects.js'

const $=selector=>document.querySelector(selector)
const root=document.documentElement
const gridCanvas=$('#grid')
const motion=$('.motion')
const header=$('header')
const menu=$('.menu-toggle')
const dialog=$('dialog')
const inspect=$('#inspect')
const views=['adapter','sensor'].map((name,id)=>({canvas:$('#'+name),id,name,visible:false}))
const links=Array.from(document.querySelectorAll('nav a'))
const sections=links.map(a=>$(a.hash))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduced.matches
let grid=null,studio=null,towerVisible=true,angle=0,tilt=0,active=0,drag=null
let elapsed=.8,previous=0,pending=0

function menuState(open){
  header.classList.toggle('expanded',open)
  menu.setAttribute('aria-expanded',String(open))
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')
}
menu.addEventListener('click',event=>{
  const open=!header.classList.contains('expanded')
  menuState(open)
  if(open && !event.detail)links[0].focus()
})
header.addEventListener('click',e=>{if(e.target.closest('a'))menuState(false)})
for (const ev of ['pointerdown','focusin']) document.addEventListener(ev,e=>{if(!header.contains(e.target))menuState(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&header.classList.contains('expanded')){menuState(false);menu.focus()}
})
const backdrop=$('.backdrop')
function updateScroll(){
  const range=Math.max(1,root.scrollHeight-innerHeight)
  const y=Math.max(0,scrollY)
  const progress=Math.min(1,y/range)
  // Lower contrast as content enters, then taper to zero at the footer.
  // On short phones let the tower clear the introduction before pinning it.
  const offset=innerWidth<=740?Math.max(0,sections[0].offsetHeight-innerHeight):0
  backdrop.style.transform=y<offset?`translateY(${offset-y}px)`:''
  const intro=Math.max(0,1-Math.max(0,y-offset)/(innerHeight*.9))
  const fade=Math.min(1,(1-progress)/.17)
  const opacity=range-y<1?0:(.36-.18*progress+.64*intro*intro)*fade
  backdrop.style.opacity=opacity
  if(!towerVisible && opacity>0)requestFrame()
  towerVisible=opacity>0
  header.classList.toggle('compact',scrollY>35)
  const position=innerHeight*.39
  let index=0
  sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<position)index=i})
  if(scrollY+innerHeight>=root.scrollHeight-3)index=sections.length-1
  links.forEach((link,i)=>{
    if(i===index)link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  })
}
window.addEventListener('scroll',updateScroll,{passive:true})
updateScroll()
const reveal=new IntersectionObserver(list=>{
  for(const entry of list)if(entry.isIntersecting){
    entry.target.classList.add('shown')
    reveal.unobserve(entry.target)
  }
},{rootMargin:'0px 0px -4% 0px'})
document.querySelectorAll('[data-reveal]').forEach(el=>reveal.observe(el))
root.classList.add('js')

function fallback(){
  root.classList.add('fallback')
  grid=null
  studio=null
  for(const view of views)view.canvas.width=0
}
gridCanvas.addEventListener('webglcontextlost',fallback)
try {
  const context=gridCanvas.getContext('webgl2',{alpha:true,antialias:true})
  if(context)grid=powerGrid(gridCanvas,context)
  else fallback()
} catch(error) { console.warn('3D view unavailable',error);fallback() }
function requestFrame(){
  if(!pending && !document.hidden && grid)pending=requestAnimationFrame(frame)
}
function frame(now){
  pending=0
  const showing=dialog.open || towerVisible || views.some(v=>v.visible)
  if(!showing || !grid){previous=0;return}
  if(!paused && previous && now-previous<1000/45){
    requestFrame()
    return
  }
  if(!paused && previous)elapsed+=Math.min(.08,(now-previous)/1000)
  previous=paused?0:now
  if(towerVisible&&!dialog.open)grid.draw(elapsed,paused)
  if(dialog.open||views.some(v=>v.visible)){
    if(!studio){
      try {studio=makeStudio(fallback)}
      catch(error){console.warn('3D models unavailable',error);fallback();return}
    }
    if(dialog.open)studio({canvas:inspect,id:active},elapsed,angle,tilt,true)
    else views.forEach(view=>{if(view.visible)studio(view,elapsed)})
  }
  if(!paused)requestFrame()
}
const visibility=new IntersectionObserver(items=>{
  for(const entry of items) {
    views.find(v=>v.canvas===entry.target).visible=entry.isIntersecting
  }
  requestFrame()
})

views.forEach(v=>visibility.observe(v.canvas))
document.addEventListener('visibilitychange',()=>{previous=0;requestFrame()})
const resize=new ResizeObserver(()=>{grid?.resize();requestFrame();updateScroll()})
resize.observe(document.body)
resize.observe(gridCanvas)
views.forEach(v=>resize.observe(v.canvas))
resize.observe(inspect)
window.addEventListener('resize',()=>{
  if(innerWidth>740)menuState(false)
  updateScroll()
})
function setMotion(stop){
  paused=stop
  if(paused)root.classList.add('entered')
  root.classList.toggle('paused',paused)
  motion.title=paused?'Play animations':'Pause animations'
  motion.setAttribute('aria-label',motion.title)
  motion.querySelector('use').setAttribute('href',paused?'#play':'#pause')
  requestFrame()
}
motion.addEventListener('click',()=>setMotion(!paused))
reduced.addEventListener('change',()=>setMotion(reduced.matches))
setMotion(paused)

document.querySelectorAll('[data-project]').forEach(button=>{
  button.addEventListener('click',()=>{
    active=Number(button.dataset.project)
    const name=views[active].name
    $('#detailTitle').textContent=button.textContent.trim()
    $('#detailType').textContent=button.closest('article').querySelector('small').textContent
    $('#detailText').replaceChildren($('#'+name+'-info').content.cloneNode(true))
    angle=tilt=0
    dialog.showModal()
    dialog.scrollTop=0
    requestFrame()
  })
})
$('.close').addEventListener('click',()=>dialog.close())
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
dialog.addEventListener('close',()=>{drag=null;requestFrame()})
inspect.addEventListener('pointerdown',e=>{
  inspect.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,angle,tilt}
})
inspect.addEventListener('pointermove',e=>{
  if(!drag)return
  angle=drag.angle+(e.clientX-drag.x)*.012
  tilt=Math.max(-.42,Math.min(.72,drag.tilt+(e.clientY-drag.y)*.008))
  requestFrame()
})
inspect.addEventListener('lostpointercapture',()=>{drag=null})
inspect.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    angle+=e.key==='ArrowLeft'?-.2:.2
    e.preventDefault()
    requestFrame()
  }
})
