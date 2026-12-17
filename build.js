import {build} from 'esbuild'
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const data=(p,type='image/webp')=>'data:'+type+';base64,'+readFileSync(p).toString('base64')
const fonts=['@fontsource-variable/space-grotesk','@fontsource-variable/manrope','@fontsource/ibm-plex-mono']
const phone='+91 70605 07585'
const assets={
  SPACE:data('node_modules/'+fonts[0]+'/files/space-grotesk-latin-wght-normal.woff2','font/woff2'),
  MANROPE:data('node_modules/'+fonts[1]+'/files/manrope-latin-wght-normal.woff2','font/woff2'),
  MONO:data('node_modules/'+fonts[2]+'/files/ibm-plex-mono-latin-500-normal.woff2','font/woff2'),
  VALLEY:data('valley.webp'),PDF:data('resume.pdf','application/pdf'),
  PHONE:phone,WHATSAPP:'https://wa.me/'+phone.replace(/\D/g,''),EMAIL:'gtgopalthakur0001@gmail.com',
  LINKEDIN:'https://www.linkedin.com/in/gopal-thakur-88a873434/'
}
const js=await build({entryPoints:['main.js'],write:false,bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'inline'})
const licenses=['three',...fonts].map(f=>read('node_modules/'+f+'/LICENSE')).join('\n')
const fallbacks=['grid','grid-mobile','adapter','sensor'].map(name=>{
  const path=name+'.webp'
  if(!existsSync(path))return ''
  const mobile=name==='grid-mobile'
  const rule='.fallback #'+(mobile?'grid':name)+'{background:center/100% 100% no-repeat url("'+data(path)+'")}'
  return mobile?'@media(max-width:740px){'+rule+'}':rule
}).join('\n')
const html=read('template.html').replace('/* STYLES */',()=>read('style.css')+'\n'+fallbacks)
  .replace(/\{\{(\w+)\}\}/g,(_,k)=>assets[k]??'')
  .replace('/* SCRIPT */',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('</body>',()=>'<template id="licenses">'+licenses.replaceAll('<','&lt;')+'</template></body>')
const dest=process.argv[2] || 'dist'
mkdirSync(dest,{recursive:true})
writeFileSync(dest+'/index.html',html)
console.log('Bundled '+dest+'/index.html ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)')
