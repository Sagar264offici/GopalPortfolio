import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { mkdirSync, readFileSync } from 'node:fs'
const browser=await chromium.launch({
  executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-unsafe-swiftshader']
})
const address=pathToFileURL(process.argv[2] || 'dist/index.html').href
const errors=[]
const webRequests=[]
const delay=(p,ms=250)=>p.waitForTimeout(ms)
mkdirSync('screens',{recursive:true})
async function open(width, height, {mobile=false,reduced=false,fallback=false}={}){
  const p=await browser.newPage({
    viewport:{width,height}, reducedMotion:reduced?'reduce':'no-preference',
    isMobile:mobile,hasTouch:mobile,offline:true
  })
  if(fallback)await p.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,options){
      return type==='webgl2'?null:orig.call(this,type,options)
    }
  })
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text().slice(0,250))})
  p.on('request',req=>{if(/^https?:/.test(req.url()))webRequests.push(req.url())})
  await p.goto(address)
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('fallback')),fallback)
  assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('paused')),reduced)
  assert.ok(await p.locator('.sky').evaluate(e=>getComputedStyle(e).backgroundImage.includes('data:image/webp')))
  return p
}
async function verifyWidth(p) {
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
  assert.equal(size[0],size[1],'viewport overflow at '+size[1])
}
async function screenshot(p,name){
  await p.screenshot({path:'screens/'+name+'.png'})
}
async function checkDesktop(){
  const p=await open(1440,900)
  await delay(p,1300)
  await verifyWidth(p)
  await screenshot(p,'desktop')
  const sample=()=>p.screenshot({clip:{x:730,y:140,width:680,height:590}})
  const motionA=await sample()
  await delay(p,500)
  assert(!motionA.equals(await sample()),'3D hero should move')
  await p.click('.motion')
  assert.equal(await p.locator('.motion').getAttribute('title'),'Play animations')
  // Allow the last WebGL frame to reach the compositor before sampling.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await delay(p)
  await delay(p,1250)
  const motionB=await sample()
  await delay(p,400)
  assert(motionB.equals(await sample()),'pause should stop motion')
  const hrefs=await p.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))
  const anchors=hrefs.filter(h=>h.startsWith('#'))
  for(const anchor of anchors)assert.equal(await p.locator(anchor).count(),1)
  for(const [href,count] of [['https://wa.me/917060507585',3],['mailto:gtgopalthakur0001@gmail.com',2],['https://www.linkedin.com/in/gopal-thakur-88a873434/',2]]){
    assert.equal(hrefs.filter(h=>h===href).length,count,href)
  }
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('[download]')])
  assert.equal(file.suggestedFilename(),'Gopal_Thakur_Resume.pdf')
  assert(readFileSync(await file.path()).equals(readFileSync('resume.pdf')),'downloaded PDF differs')
  console.log('Desktop hero, movement, pause, contacts, internal anchors and exact source PDF verified')
  await p.click('.intro .primary')
  await p.waitForSelector('nav a[aria-current][href="#projects"]')
  await delay(p,700)
  await screenshot(p,'projects')
  const sampleModel=()=>p.locator('#inspect').evaluate(c=>c.toDataURL())
  for(const n of [0,1]){
    await p.click('[data-project="'+n+'"]')
    await p.waitForSelector('dialog[open]')
    await p.waitForFunction(()=>document.querySelector('#inspect').width>300)
    await delay(p,350)
    assert.equal(await p.textContent('#detailTitle'),n===0?'Bluetooth Audio Adapter':'PahaadSaathi')
    await screenshot(p,'open-'+n)
    const before=await sampleModel()
    assert(before.length>18000,'project render is blank')
    await p.locator('#inspect').press('ArrowRight')
    await delay(p)
    const after=await sampleModel()
    assert(before!==after,'keyboard rotation')
    const box=await p.locator('#inspect').boundingBox()
    await p.mouse.move(box.x+110,box.y+110)
    await p.mouse.down()
    await p.mouse.move(box.x+180,box.y+173,{steps:4})
    await p.mouse.up()
    await delay(p)
    assert(after!==await sampleModel(),'drag rotation')
    if(n)await p.click('.close')
    else await p.keyboard.press('Escape')
    await p.waitForSelector('dialog',{state:'hidden'})
  }
  console.log('Both 3D project dialogs, keyboard rotation, pointer drag and dismissal verified')
  for(const id of ['skills','journey','contact','home']){
    await p.click('nav a[href="#'+id+'"]')
    await p.waitForSelector('nav a[aria-current][href="#'+id+'"]')
    if(id==='skills') {
      for(const row of await p.locator('details').all()){
        const wasOpen=await row.evaluate(e=>e.open)
        await row.locator('summary').click()
        assert.equal(await row.evaluate(e=>e.open),!wasOpen)
      }
    }
    if(id==='contact')await p.click('footer a')
  }
  await p.click('.motion')
  await delay(p,400)
  assert.equal(await p.locator('.motion').getAttribute('title'),'Pause animations')
  await p.evaluate(()=>document.querySelector('#grid').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await p.waitForSelector('html.fallback')
  await delay(p)
  await p.click('.intro .primary')
  await p.waitForSelector('nav a[aria-current][href="#projects"]')
  await delay(p,600)
  await screenshot(p,'lost-context')
  await p.close()
  console.log('Skills panels, navigation states, return to top, play and WebGL context loss verified')
}
async function mobileCheck(){
  const p=await open(390,844,{mobile:true,reduced:true})
  await delay(p,650)
  await screenshot(p,'mobile')
  assert.equal((await p.innerText('.grades')).replace(/\s/g,''),'8.39CGPA')
  let previousOpacity=1
  for(const fraction of [0,.25,.5,.8,.96,1,0]){
    await p.evaluate(f=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),fraction)
    await delay(p,160)
    const opacity=await p.locator('.backdrop').evaluate(e=>Number(getComputedStyle(e).opacity))
    console.log('Scroll fraction and opacity',fraction,opacity)
    assert(fraction===1?opacity===0:fraction===0?opacity===1:opacity>0&&opacity<=previousOpacity)
    previousOpacity=opacity
    if(fraction===.5)await screenshot(p,'middle')
  }
  await p.tap('.menu-toggle')
  await p.waitForSelector('nav a[href="#contact"]')
  await screenshot(p,'menu')
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.menu-toggle').getAttribute('aria-expanded'),'false')
  await p.locator('.menu-toggle').press('Enter')
  assert(await p.locator('nav a[href="#home"]').evaluate(el=>el===document.activeElement))
  await p.keyboard.press('Escape')
  await p.tap('.menu-toggle')
  await p.tap('nav a[href="#projects"]')
  await p.waitForSelector('nav',{state:'hidden'})
  await p.tap('[data-project="1"]')
  await p.waitForSelector('dialog[open]')
  await delay(p,450)
  await screenshot(p,'mobile-dialog')
  await p.tap('.close')
  await p.tap('.menu-toggle')
  await p.tap('nav a[href="#contact"]')
  await delay(p)
  await screenshot(p,'mobile-contact')
  await p.tap('footer a')
  for(const [width,height] of [[320,568],[360,780],[412,915],[620,922],[740,940],[741,900],[820,1100],[1024,768],[1280,720],[1920,1080]]){
    await p.setViewportSize({width,height})
    await delay(p,100)
    await verifyWidth(p)
  }
  await p.close()
  console.log('Mobile nav, touch, dialog, reduced motion, widths 320–1920 verified')
}
async function fallbackCheck(){
  const p=await open(1280,800,{fallback:true,reduced:true})
  await delay(p)
  await screenshot(p,'fallback')
  for(const id of ['grid','adapter','sensor'])assert(await p.locator('#'+id).evaluate(c=>getComputedStyle(c).backgroundImage.includes('data:image/webp')))
  await p.click('.intro .primary')
  await p.click('[data-project="1"]')
  assert.equal(await p.locator('#viewer').isVisible(),false)
  assert(await p.locator('dialog').isVisible())
  await p.click('.close')
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>window.scrollTo(0,0))
  await delay(p)
  await screenshot(p,'mobile-fallback')
  await p.close()
  console.log('WebGL disabled fallback and project copy verified')
}
try{
  await checkDesktop()
  await mobileCheck()
  await fallbackCheck()
  assert.deepEqual(webRequests,[])
  assert.deepEqual(errors,[])
  console.log('Offline playback passed without external requests or browser errors')
} finally {
  if(errors.length) console.error(errors)
  await browser.close()
}
