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
 const value=Math.floor(n)
 if(meter.value===value)return
 meter.value=value;number.textContent=value+'%'
}
const enc=new TextEncoder(),text=new TextDecoder(),urls={},pending={}
async function read(id){
 for(let attempt=0;attempt<3;attempt++){
   try{
     const r=await fetch(id)
     if(!r.ok)throw Error('network '+r.status)
     return new Uint8Array(await r.arrayBuffer())
   }catch(error){
     if(attempt===2)throw error
     await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)))
   }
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
 const raw=await read('vault.bin?v=final8')
 const base=await crypto.subtle.importKey('raw',enc.encode(input.value.trim()),'PBKDF2',false,['deriveKey'])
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
   (!f.endsWith('.html') || f===entry) && !f.endsWith('LICENSE') && !f.endsWith('.txt'))
 const total=list.reduce((sum,f)=>sum+files[f].size,0)
 list.sort((a,b)=>files[b].size-files[a].size)
 let done=0
 input.blur();form.hidden=true;loading.hidden=false;progress(0)
 const tasks=Array.from({length:6},async()=>{
 while(list.length){
 const f=list.shift()
 await load(f)
 done+=files[f].size
 progress(99*done/total)
 }
 })
 const results=await Promise.allSettled(tasks)
 if(results.some(r=>r.status==='rejected'))throw Error('network')
 window.localFile=f=>urls[f.split('?')[0]]
 window.loadGift=(el,f)=>{el.src=window.localFile(f)}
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
