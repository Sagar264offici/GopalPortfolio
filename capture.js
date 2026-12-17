import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1520,height:950},deviceScaleFactor:1.21,reducedMotion:'reduce'})
page.on('pageerror',console.error)
await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,opts){
    if(type==='webgl2'&&this.id==='grid')return get.call(this,type,{...opts,preserveDrawingBuffer:true})
    return get.call(this,type,opts)
  }
})
await page.goto(pathToFileURL('dist/index.html').href)
async function grab(id,name=id) {
  await page.waitForTimeout(750)
  const url=await page.locator('#'+id).evaluate(el=>el.toDataURL('image/webp',.96))
  const bytes=Buffer.from(url.split(',')[1],'base64')
  if(bytes.length<5000)throw Error('Blank '+id)
  writeFileSync(name+'.webp',bytes)
  console.log(name,bytes.length)
}
await grab('grid')
await page.locator('#projects').scrollIntoViewIfNeeded()
await grab('adapter')
await grab('sensor')
await page.setViewportSize({width:445,height:925})
await page.evaluate(()=>window.scrollTo(0,0))
await grab('grid','grid-mobile')
await browser.close()
