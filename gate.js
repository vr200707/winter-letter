(()=>{
const gate=document.querySelector('#gate'),form=gate.querySelector('form'),input=form.querySelector('input'),btn=form.querySelector('button'),status=form.querySelector('p')
const canvas=gate.querySelector('canvas'),ctx=canvas.getContext('2d')
const loading=gate.querySelector('#loading'),meter=gate.querySelector('progress'),number=gate.querySelector('output')
const still=matchMedia('(prefers-reduced-motion:reduce)')
const flakes=Array.from({length:500},()=>[Math.random(),Math.random(),Math.random(),Math.random()])
const woods=document.createElement('canvas')
function forest(w,h,d){
 woods.width=canvas.width;woods.height=canvas.height
 const c=woods.getContext('2d')
 c.scale(d,d)
 let seed=31
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<3;i++){
  const color=['#294972','#152f50','#081a31'][i]
  c.fillStyle=color
  const horizon=x=>h*(.81+i*.075+.032*Math.cos(x/w*6.28+3+i*.8)+.012*Math.sin(x*.027+i))
  c.beginPath();c.moveTo(0,h)
  for(let x=0;x<=w+3;x+=3)c.lineTo(x,horizon(x))
  c.lineTo(w,h);c.fill()
  for(let x=-20;x<w+25;){
   const y=horizon(x)+3
   const height=Math.min(h,850)*(.035+.077*i)*(.18+rand()*.74)*(.65+Math.abs(x/w-.5))
   c.fillStyle=color;c.fillRect(x-.35,y-height,.7,height)
   for(let j=0;j<16;j++){
    const v=j/16,b=y-height*(1-v*.88),a=(.018+.16*v)*height
    for(const side of [-1,1]){
     const dx=side*a*(.72+rand()*.42)
     c.beginPath();c.moveTo(x,b);c.lineTo(x+dx,b+height*.115);c.lineTo(x+dx*.62,b+height*.104);c.lineTo(x+dx*.78,b+height*.13);c.lineTo(x,b+height*.15);c.fill()
    }
   }
   x+=Math.max(3,height*.14)
  }
 }
}
function flake(x,y,r,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r,r)
 ctx.lineWidth=1/r;ctx.strokeStyle='#e1f5ff';ctx.lineCap='round'
 ctx.beginPath()
 for(let j=0;j<6;j++){
  ctx.moveTo(0,0);ctx.lineTo(0,-1)
  for(const s of [-1,1]){
   ctx.moveTo(0,-.56);ctx.lineTo(s*.26,-.78)
   ctx.moveTo(0,-.32);ctx.lineTo(s*.14,-.43)
  }
  ctx.rotate(Math.PI/3)
 }
 ctx.stroke();ctx.restore()
}
function paint(t){
 if(!gate.isConnected)return
 const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);forest(w,h,d)
 }
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 ctx.drawImage(woods,0,0,w,h)
 const count=Math.min(500,115+w*h/2900)
 for(let i=0;i<count;i++){
  const [a,b,z,k]=flakes[i],r=z*z
  const x=(a*(w+130)+t*(.001+.006*r))%(w+130)-65+Math.sin(t*.00085+k*19)*(8+21*r)+6*Math.cos(t*.0014+9*a)
  const y=(b*(h+46)+t*(.012+.060*r))%(h+46)-23
  ctx.globalAlpha=(.24+.55*z)*(.87+.13*Math.sin(t*.002+k*30))
  if(i%13===0)flake(x,y,5+8*r,t*.00055*(k-.5)*3+10*a)
  else {
   ctx.fillStyle='#edf8ff';ctx.beginPath();ctx.arc(x,y,.43+1.55*r,0,7);ctx.fill()
  }
 }
 ctx.globalAlpha=1
 if(!still.matches)requestAnimationFrame(paint)
}
paint(0)
addEventListener('resize',()=>{if(still.matches)paint(0)})
function progress(n){
 const value=Math.floor(n*10)/10
 if(meter.value===value)return
 meter.value=value;number.textContent=value+'%'
}
const enc=new TextEncoder(),text=new TextDecoder(),urls={},pending={}
const detail=document.createElement('div'),resume=document.createElement('button')
detail.style.cssText='font:13px system-ui;color:#d3e4fb;font-variant-numeric:tabular-nums'
resume.type='button';resume.textContent='继续加载';resume.hidden=true
resume.style.cssText='width:148px;height:42px;font-size:15px'
loading.append(detail,resume)
const paused=new Set()
function retry(){
 const waiting=[...paused]
 paused.clear()
 resume.hidden=true
 for(const run of waiting)run()
}
resume.onclick=retry
window.addEventListener('online',retry)
async function read(id,size=0,onBytes=()=>{}){
 const data=size?new Uint8Array(size):null
 let offset=0,failed=0
 for(;;){
  const controller=new AbortController()
  let timer
  function arm(){
   clearTimeout(timer)
   timer=setTimeout(()=>controller.abort(),15000)
  }
  try{
   arm()
   const r=await fetch(id,{signal:controller.signal,headers:offset?{Range:'bytes='+offset+'-'}:{},cache:failed?'no-cache':'default'})
   if(!r.ok)throw Error('network '+r.status)
   if(!data)return new Uint8Array(await r.arrayBuffer())
   if(r.status===206){
    const range=r.headers.get('content-range')||''
    if(!range.startsWith('bytes '+offset+'-')||!range.endsWith('/'+size))throw Error('invalid range')
   }else offset=0
   const append=chunk=>{
    data.set(chunk,offset)
    offset+=chunk.byteLength
    onBytes(offset)
    arm()
   }
   if(r.body?.getReader){
    const reader=r.body.getReader()
    while(offset<size){
     const {value,done}=await reader.read()
     if(done)break
     append(value)
    }
   }else append(new Uint8Array(await r.arrayBuffer()))
   if(offset!==size)throw Error('incomplete download')
   return data
  }catch(error){
   controller.abort()
   clearTimeout(timer)
   if(++failed>=3){
    if(!data)throw error
    if(!gate.isConnected){
     await new Promise(resolve=>setTimeout(resolve,8000))
     failed=0
     continue
    }
    resume.hidden=false
    await new Promise(resolve=>paused.add(resolve))
    failed=0
   }else await new Promise(resolve=>setTimeout(resolve,600*failed))
  }finally{clearTimeout(timer)}
 }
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
 const raw=await read('vault-storm14.bin')
 const base=await crypto.subtle.importKey('raw',enc.encode(input.value.trim()),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:raw.subarray(0,16),iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt'])
 phase=1
 const files=JSON.parse(text.decode(await decrypt(key,raw.subarray(16),'catalog')))
 phase=2
 const load=f=> pending[f]??=(async()=>{
 const {id,type,gzip,size}=files[f]
 let b=new Blob([await decrypt(key,await read(id,size+28,n=>report(f,n)),id)],{type})
 if(gzip)b=new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type})
 urls[f]=URL.createObjectURL(b)
 return b
 })().catch(e=>{delete pending[f];throw e})
 const entry=location.pathname.endsWith('/press.html')?'press.html':'index.html'
 const all=Object.keys(files).filter(f=>
   (!f.endsWith('.html') || f===entry) && !f.endsWith('LICENSE') && !f.endsWith('.txt'))
 const direct=entry==='press.html'
 const piano=all.filter(f=>f.startsWith('tickets/') || f.startsWith('stills/') || /^story\/(recital\.mp4|1046\.png|10(6[1-9]|70)\.jpg)$/.test(f))
 const list=all.filter(f=>!f.startsWith('media/') && (!f.includes('/') || /\.(ttf|woff2)$/.test(f) || direct && piano.includes(f)))
 const startup=new Set(list)
 const total=list.reduce((sum,f)=>sum+files[f].size+28,0)
 list.sort((a,b)=>files[b].size-files[a].size)
 const received=new Map()
 let done=0,lastTick=Date.now(),lastPaint=0
 function updateMeter(){
  const idle=Math.floor((Date.now()-lastTick)/1000)
  const mb=(done/1e6).toFixed(1)+' / '+Math.ceil(total/1e6)+' MB'
  detail.textContent=mb+(paused.size?' · 部分素材中断，点下方继续':idle>=5?' · 网络较慢，正在等待或重连':'')
  progress(Math.min(99.9,100*done/total))
  lastPaint=Date.now()
 }
 function report(f,n){
  if(!startup.has(f))return
  done+=n-(received.get(f)||0)
  received.set(f,n)
  lastTick=Date.now()
  if(lastTick-lastPaint>=100)updateMeter()
 }
 updateMeter()
 const ticker=setInterval(updateMeter,500)
 input.blur();form.hidden=true;loading.hidden=false;progress(0)
 const tasks=Array.from({length:6},async()=>{
 while(list.length){
 const f=list.shift()
 await load(f)
 report(f,files[f].size+28)
 }
 })
 const results=await Promise.allSettled(tasks)
 clearInterval(ticker)
 updateMeter()
 if(results.some(r=>r.status==='rejected'))throw Error('network')
 window.localFile=f=>urls[f.split('?')[0]]
 const songFile='story/recital.mp4'
 let song,warm
 const prepared=()=>piano.every(f=>urls[f])
 window.bindSong=el=>{
  song=el
  if(urls[songFile])song.src=urls[songFile]
 }
 window.warmPiano=fn=>{
  if(prepared())fn()
  else warm=fn
 }
 window.pianoReady=button=>{
  if(prepared())return true
  button.textContent='片尾加载中…'
  window.warmPiano(()=>{button.textContent='Press me'})
  return false
 }
 window.loadGift=async(el,f)=>{
  if(urls[f]){el.src=urls[f];return}
  const note=document.createElement('span')
  note.style.cssText='position:absolute;inset:40% 0 auto;text-align:center;color:#999;font:14px system-ui'
  note.textContent='正在加载…'
  await Promise.resolve()
  if(el.isConnected)el.after(note)
  try{
   await load(f)
   note.remove()
   if(!el.isConnected)return
   el.src=urls[f]
   if(el.tagName==='VIDEO')el.play().catch(()=>{})
  }catch{note.textContent='加载失败，请重新打开礼物'}
 }
 async function preload(queue,count){
  for(let i=0;i<count;i++)void (async()=>{
   while(queue.length){
    const f=queue.shift()
    try{await load(f)}catch{
     await new Promise(resolve=>setTimeout(resolve,5000))
     queue.push(f)
     continue
    }
    if(f===songFile && song)song.src=urls[f]
    if(warm && prepared()){warm();warm=null}
   }
  })()
 }

 const css=(await (await load('style.css')).text()).replace(/url\(([^)]+)\)/g,(_,f)=>'url('+urls[f]+')')
 const html=(await (await load(entry)).text()).replace(/(?:src|href)="[^"]*"/g,'')
 const doc=new DOMParser().parseFromString(html,'text/html')
 doc.querySelectorAll('script').forEach(s=>s.remove())
 doc.querySelector('audio').src=urls['music.mp3']
 input.value=''
 document.title=doc.title
 phase=3
 const oldStyle=document.querySelector('style')
 const appStyle=document.createElement('style')
 appStyle.textContent=css
 document.head.prepend(appStyle)
 document.documentElement.append(gate)
 document.body.replaceWith(doc.body)
 document.body.style.visibility="hidden"
 for(const f of ['memories.js','beat.js','art.js','diandian.js','snow.js','app.js']){
 await new Promise((ok,fail)=>{const s=document.createElement('script');s.onload=ok;s.onerror=fail;s.src=urls[f];document.body.append(s)})
 }
 if(!direct){
  const gifts=all.filter(f=>f.startsWith('media/')).sort((a,b)=>files[a].size-files[b].size)
  preload(gifts.filter(f=>f.endsWith('.jpg')),3)
  preload(gifts.filter(f=>f.endsWith('.mp4')),2)
  preload([songFile,...piano.filter(f=>f!==songFile)],1)
 }
 detail.textContent="准备就绪"
 progress(100)
 document.body.style.visibility=""
 if(!still.matches)await gate.animate([{opacity:1},{opacity:0}],{duration:420}).finished
 gate.remove();oldStyle.remove()
 }catch(err){
 if(phase===3){loading.querySelector("p").textContent="启动失败，请刷新重试";return}
 loading.hidden=true;form.hidden=false
 status.textContent=phase===1?'口令不对，请再试一次':err.message==='browser'?'请用新版 Safari 或 Chrome 打开':'加载中断，请检查网络后重试'
 btn.disabled=false
 }
}
})()
