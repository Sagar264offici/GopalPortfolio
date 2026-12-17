import { chromium } from "playwright-core"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { fileURLToPath } from "node:url"

const fps = 24
const shots = [["home",126],["projects",136],["skills",128],["journey",150],["contact",132]]
const fade = 15
const preview = process.argv.includes("--test")
const start = Date.now()
const frames = []
const css = `
html,body{height:720px;overflow:hidden}
*{transition:none!important}
header,.motion,.hero-foot,.intro .actions,article h3 .icon,summary:after,summary:before{display:none}
main>section{position:absolute!important;top:900px;left:0;right:0;height:720px;border:0!important;padding:0!important}
main>section.on{top:0}
.js [data-reveal]{opacity:1;transform:none}
.intro>*{animation:none}
.intro p{font-size:21px;line-height:1.65;max-width:495px}
.eyebrow,small{font-size:15px}
h1{font-size:128px;margin-block:24px}
.intro .location{border:none;padding:0;font-size:20px;margin-top:36px}
.location .icon{height:22px;width:22px}
#projects{display:flex;justify-content:center;flex-direction:column}
#projects h2{font-size:60px;margin-top:12px}
.projects{margin-top:30px}
article small{margin-top:17px;font-size:14px}
article p{font-size:18px;line-height:1.5}
article h3{font-size:30px;margin-block:9px}
article h3 button{text-align:left}
.two-col{align-items:center}
.two-col .section-title{position:static!important}
.section-title p{font-size:19px;max-width:410px}
.scope{max-width:380px}
details p,.journey-list p{font-size:19px;line-height:1.48;padding:0}
details{padding:22px 0}
summary{padding:0 0 9px;font-size:29px}
.journey-list small{font-size:14px}
.journey-list h3{font-size:28px;margin:6px 0}
.journey-list>div:not(:last-child){padding-bottom:29px}
.journey-list>div{padding-left:34px}
.journey-list>div:after{animation:none!important;background:color-mix(in srgb,var(--cyan) var(--pulse,0%),var(--ink))!important;box-shadow:0 0 0 5px var(--ink),0 0 0 10px color-mix(in srgb,var(--cyan) var(--halo,0%),transparent)!important}
.grades{font-size:30px;margin-top:9px}
.end .intro h2{font-size:84px;margin:20px 0 22px -3px}
.end .contacts{display:grid;gap:15px;margin-top:38px;font-size:26px;color:var(--white)}
.end .contacts a{display:flex;gap:18px;align-items:center}
.end .contacts .icon{color:var(--cyan)}
.end .contacts a:first-child{font-size:33px;font-weight:700}
`
const browser = await chromium.launch({
  executablePath:process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless:true,args:["--enable-unsafe-swiftshader","--disable-background-timer-throttling"]
})
try{
  const page = await browser.newPage({viewport:{width:1280,height:720},reducedMotion:"no-preference"})
  page.on("pageerror",e=>console.error(e))
  await page.addInitScript(()=>{
    // Let Three.js advance by exactly one display interval per capture.
    let callbacks=[],id=0,t=0
    window.requestAnimationFrame=fn=>{callbacks.push(fn);return ++id}
    window.tick=()=>{
      const work = callbacks
      callbacks=[]
      t+=1000/24
      for(const fn of work)fn(t)
    }
  })
  await page.goto(new URL("./dist/index.html",import.meta.url).href)
  await page.addStyleTag({content:css})
  await page.evaluate(async()=>{
    await document.fonts.ready
    if(document.documentElement.classList.contains("fallback")) throw Error("WebGL unavailable")
    const $=s=>document.querySelector(s)
    $(".intro").append($(".location"))
    const skills=[
      "Measurements, safety, power distribution and substations",
      "Identifying components, tracing connections and troubleshooting simple circuits",
      "Getting started with Arduino, ESP32, sensor interfaces and LoRa radio",
      "Researching and presenting ideas in a team • Hindi and English"
    ]
    document.querySelectorAll("details").forEach((el,i)=>{
      el.open=true
      el.querySelector("p").textContent=skills[i]
    })
    const experience=document.querySelectorAll(".journey-list>div")
    experience[2].querySelector("p").textContent="IIIT Delhi"
    experience[3].querySelector("p").remove()
    experience[4].querySelector("p").remove()
    experience[4].querySelector("small").textContent="Teaching"
    window.prepare = (id)=>{
      document.querySelector(".on")?.classList.remove("on")
      $("#"+(id==="contact"?"home":id)).classList.add("on")
      if(id==="contact"){
        document.body.classList.add("end")
        const phone=$(".contacts a:last-child"),email=$(".contacts a:first-child")
        phone.prepend($(".whatsapp svg"))
        email.prepend($(".socials a:nth-child(2) svg"))
        $(".contacts").prepend(phone)
        $(".intro .eyebrow").lastChild.textContent="Electrical Engineering"
        $("#name").outerHTML="<h2>Gopal <span>Thakur</span></h2>"
        $(".intro p").textContent="I’m looking for hands-on opportunities in electrical engineering."
        $(".intro .location").replaceWith($(".contacts"))
      }
      const groups = {
        home:".intro > *",projects:"#projects .section-title,article",
        skills:"#skills .section-title,details",journey:"#journey .section-title,.journey-list>div",
        contact:".intro > *"
      }
      const animate=[...document.querySelectorAll(groups[id])]
      const effects=document.getAnimations()
      for (const animation of effects) animation.pause()
      window.step=(s)=>{
        const strength={home:1,projects:.33,skills:.27,journey:.22,contact:.2*Math.max(0,1-s/5.45)}
        $(".backdrop").style.setProperty("opacity",strength[id],"important")
        for(const animation of effects)animation.currentTime=s*1000
        animate.forEach((el,i)=>{
          const progress=Math.min(1,Math.max(0,(s+(id==="home"?.62:.13)-i*.115)/.83))
          const ease=1-(1-progress)**3
          el.style.opacity=String(ease)
          el.style.transform="translateY("+((1-ease)*25)+"px)"
          if(id==="journey"&&i>0){
            const pulse=Math.exp(-Math.pow((s-[0,1.05,2.73,3.85,4.71,5.56][i])/.52,2))
            el.style.setProperty("--pulse",pulse*100+"%")
            el.style.setProperty("--halo",pulse*14+"%")
          }
        })
        if(id==="home"||id==="contact"){
          dispatchEvent(new PointerEvent("pointermove",{
            clientX:640+600*Math.sin(s*.87),clientY:360+260*Math.sin(s*.98),pointerType:"mouse"
          }))
        }
        window.tick()
      }
    }
  })
  const cdp=await page.context().newCDPSession(page)
  for(const [id,n] of shots){
    const track=[]
    await page.evaluate(id=>window.prepare(id),id)
    await page.waitForTimeout(160)
    await page.evaluate(()=>{window.tick();window.tick()})
    for(let f=0;f<(preview?1:n);f++){
      await page.evaluate(s=>window.step(s),preview?2:f/fps)
      const {data}=await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:preview?74:99,optimizeForSpeed:true})
      if(preview)console.log(data)
      else track.push(Buffer.from(data,"base64"))
    }
    frames.push(track)
    if(!preview) console.log(id,n,Math.round((Date.now()-start)/100)/10)
  }
} finally {
  await browser.close()
}
if(!preview){
  const args=["-hide_banner","-loglevel","error","-n"]
  const filters=[]
  let elapsed=0
  for(const [i,[id,n]] of shots.entries()){
    args.push("-framerate",String(fps),"-f","image2pipe","-vcodec","mjpeg","-i","pipe:"+(3+i))
    filters.push(`[${i}:v]scale=iw:ih:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setpts=PTS-STARTPTS[t${i}]`)
    if(i){
      elapsed-=fade
      const from=i===1?"t0":"x"+(i-1)
      filters.push(`[${from}][t${i}]xfade=transition=fade:duration=${fade/fps}:offset=${elapsed/fps}[x${i}]`)
    }
    elapsed+=n
  }
  args.push("-filter_complex",filters.join(";"),"-map","[x4]","-an","-codec:v","libx264","-preset","fast","-crf","15","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-pix_fmt","yuv420p","-movflags","+faststart",fileURLToPath(new URL(process.argv[2] || "./preview.mp4",import.meta.url)))
  const child=spawn("ffmpeg",args,{stdio:["ignore","inherit","inherit",...frames.map(()=>"pipe")]})
  const done=once(child,"exit")
  frames.forEach((track,i)=>child.stdio[3+i].end(Buffer.concat(track)))
  const [code]=await done
  if(code!==0)throw Error("ffmpeg exited "+code)
  console.log(elapsed/fps,"seconds rendered in",(Date.now()-start)/1000)
}
