(()=>{
const gate=document.querySelector('#gate'),form=gate.querySelector('form'),input=form.querySelector('input'),btn=form.querySelector('button'),status=form.querySelector('p')
const canvas=gate.querySelector('canvas'),ctx=canvas.getContext('2d')
const snow=Array.from({length:200},()=>[Math.random(),Math.random(),Math.random()])
function paint(t){
 if(!gate.isConnected)return
 const w=innerWidth,h=innerHeight
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 ctx.clearRect(0,0,w,h)
 for(let i=0;i<3;i++){
 ctx.fillStyle=['#132947','#0b1b32','#061124'][i]
 ctx.beginPath();ctx.moveTo(0,h)
 for(let x=0;x<=w+4;x+=4)ctx.lineTo(x,h*(.83+.052*i+.048*Math.sin(x/128+i*2)+.014*Math.sin(x/36+i)+.004*Math.sin(x*137)))
 ctx.lineTo(w,h);ctx.fill()
 }
 for(const [x,y,r] of snow){
 ctx.fillStyle='rgba(230,245,255,'+(.21+r*.58)+')'
 ctx.beginPath();ctx.arc(x*w+15*Math.sin(t*.00052+y*19),(y*h+t*(.004+r*.021))%h,r*r*1.6+.35,0,7);ctx.fill()
 }
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)requestAnimationFrame(paint)
}
paint(0)
const enc=new TextEncoder(),text=new TextDecoder(),urls={},pending={}
async function read(id){
 const r=await fetch(id)
 if(!r.ok)throw Error('network '+r.status)
 return new Uint8Array(await r.arrayBuffer())
}
function decrypt(key,b,id){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:enc.encode(id)},key,b.subarray(12))
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(btn.disabled)return
 btn.disabled=true;status.textContent='正在解锁…'
 let phase=0
 try{
 if(!crypto.subtle||!window.DecompressionStream)throw Error('browser')
 const raw=await read('vault.bin?v=touch2')
 const base=await crypto.subtle.importKey('raw',enc.encode(input.value.toLowerCase().replace(/[-\s]/g,'')),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:raw.subarray(0,16),iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt'])
 phase=1
 const files=JSON.parse(text.decode(await decrypt(key,raw.subarray(16),'catalog')))
 phase=2
 const load=f=> pending[f]??=(async()=>{
 const {id,type,gzip}=files[f]
 let b=new Blob([await decrypt(key,await read(id),id)],{type})
 if(gzip)b=new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type})
 urls[f]=URL.createObjectURL(b)
 return b
 })().catch(e=>{delete pending[f];throw e})
 const entry=location.pathname.endsWith('/press.html')?'press.html':'index.html'
 const list=Object.keys(files).filter(f=>
   (!f.startsWith('media/') || files[f].type==='video/mp4') &&
   (!f.endsWith('.html') || f===entry) && !f.endsWith('LICENSE') && !f.endsWith('.txt'))
 const total=list.reduce((sum,f)=>sum+files[f].size,0)
 list.sort((a,b)=>files[b].size-files[a].size)
 let done=0
 const tasks=Array.from({length:6},async()=>{
 while(list.length){
 const f=list.shift()
 await load(f)
 done+=files[f].size
 status.textContent='正在准备雪景  '+Math.floor(done/total*100)+'%'
 }
 })
 const results=await Promise.allSettled(tasks)
 if(results.some(r=>r.status==='rejected'))throw Error('network')
 window.localFile=f=>urls[f.split('?')[0]]
 window.loadGift=async(el,f)=>{
 if(urls[f]){el.src=urls[f];return}
 await Promise.resolve()
 const note=document.createElement('button')
 note.textContent='加载中…';note.disabled=true
 el.after(note)
 try{
 await load(f)
 if(el.isConnected){el.src=urls[f];if(el.tagName==='VIDEO')el.play().catch(()=>{})}
 note.remove()
 }catch{note.disabled=false;note.textContent='重新加载';note.onclick=()=>{note.remove();window.loadGift(el,f)}}
 }
 const css=(await (await load('style.css')).text()).replace(/url\(([^)]+)\)/g,(_,f)=>'url('+urls[f]+')')
 const html=(await (await load(entry)).text()).replace(/(?:src|href)="[^"]*"/g,'')
 const doc=new DOMParser().parseFromString(html,'text/html')
 doc.querySelectorAll('script').forEach(s=>s.remove())
 doc.querySelector('audio').src=urls['music.mp3']
 input.value=''
 document.title=doc.title
 document.querySelector('style').textContent=css
 document.body.replaceWith(doc.body)
 document.body.style.visibility="hidden"
 for(const f of ['memories.js','beat.js','art.js','diandian.js','snow.js','app.js']){
 await new Promise((ok,fail)=>{const s=document.createElement('script');s.onload=ok;s.onerror=fail;s.src=urls[f];document.body.append(s)})
 }
 document.body.style.visibility=""
 }catch(err){
 status.textContent=phase===1?'口令不对，请再试一次':err.message==='browser'?'请用新版 Safari 或 Chrome 打开':'加载中断，请检查网络后重试'
 btn.disabled=false
 }
}
})()
