/* The UI is deliberately separate from the render surface. Exports only contain
 * the model. Legacy #yh codes remain readable after adding perspective cameras. */
'use strict'
const el=id=>document.getElementById(id),viewer=ModelViewer,{themes,scenes}=viewer
let land=el('land'),ctx,g,gpu=null,ready=false,frames=0
const limit=(v,l,h)=>Math.min(h,Math.max(l,v))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let o={...scenes[0]},loc=0,mode=1,markers=true,overhead=false,compare=false
let dragPan=true,locked=!!o.d,pulse=0
let pending=0,settle=0,note=0,current=null,previous=null
let tour=false,paused=false,elapsed=0,begin=0,raf=0,lastTick=0
let street=null,foot=null,walker=null
const stop=(id)=>clearTimeout(id)
const msg=(s,time=1900)=>{
  stop(note);el('toast').textContent=s;el('toast').hidden=false
  note=setTimeout(()=>el('toast').hidden=true,time)
}
const icons=[
  '<path d="M2 18h20M4 21h16M6 15a6 6 0 0 1 12 0M3 11 1 10m5-4L5 4m16 7 2-1M18 6l1-2M12 4V1"/>',
  '<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5M18.5 5.5 20 4"/>',
  '<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M3 11 1 10m5-3L4 5m17 6 2-1M18 7l2-2M12 2v6m-2-2 2 2 2-2"/>',
  '<path d="M21 15a9 9 0 1 1-12-12 9 9 0 0 0 12 12Z"/>'
]
const icon=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>'
function button(id,label,act){
  const b=document.createElement('button')
  b.innerHTML=label;b.onclick=act;el(id).appendChild(b);return b
}
const times=themes.map((t,k)=>{
  const b=button('time',icon(icons[k])+t.name,()=>{mode=k;sync();draw()})
  b.title=t.name;b.setAttribute('aria-label',t.name);return b
})
const locs=scenes.map((s,k)=>{
  const b=button('locs',s.name,()=>go(k))
  b.title=s.name+' ('+k+')';return b
})
const pins=viewer.tags.map(([k])=>{
  const b=button('pins',scenes[k].name,()=>go(k))
  b.className='pin';b.hidden=true;return b
})
function check(b,v){
  b.classList.toggle('sel',v);b.setAttribute('aria-pressed',String(v))
}
function sync(){
  document.body.classList.toggle('walking',!!foot)
  el('foot').setAttribute('aria-expanded',String(!!foot))
  el('footHud').hidden=!foot
  document.body.classList.toggle('street',!!street)
  el('street').setAttribute('aria-expanded',String(!!street))
  el('walk').hidden=!street
  if(street)showWalkPosition()
  times.forEach((b,i)=>check(b,i===mode))
  locs.forEach((b,i)=>check(b,i===loc&&!overhead&&!street&&!foot))
  dragMode(dragPan)
  check(el('district'),g?.showDistrict!==false)
  document.body.classList.toggle('night',mode===3)
  document.body.classList.toggle('split',compare)
  document.body.classList.toggle('detail',loc!==0)
  document.body.classList.toggle('close',!loc&&o.w<90)
  el('caption').hidden=!loc||overhead
  el('caption').innerHTML='<strong>'+scenes[loc].name+'</strong>'+scenes[loc].caption
  el('tourText').textContent=tour?'暂停导览':paused?'继续导览':'校园导览'
  const b=el('tour')
  b.querySelector('svg')?.remove()
  b.insertAdjacentHTML('afterbegin',icon(tour?'<path d="M8 4v16M16 4v16" stroke-width="4"/>':'<path fill="currentColor" d="M5 3 20 12 5 21Z"/>'))
  el('progress').style.transform='scaleX('+(elapsed/60000)+')'
  el('marks').setAttribute('aria-pressed',String(markers))
  check(el('bird'),overhead);check(el('compare'),compare)
  el('compare').hidden=!overhead
  el('diagram').hidden=!compare
}
function layout(W,H){
  if(foot)return [0,0,W,H]
  const mobile=W<=900&&H>560,narrow=H<=560,pad=narrow?5:mobile?6:12
  const edge=Math.max(el('head').getBoundingClientRect().bottom,el('time').getBoundingClientRect().bottom)
  const top=edge+pad
  const bar=el('bottom').getBoundingClientRect()
  const floor=Math.min(bar.top,mobile&&!street?el('tools').getBoundingClientRect().top:H)-pad
  const flank=mobile||street?5:Math.min(80,W-el('tools').getBoundingClientRect().left+pad)
  let x=flank,y=top,w=Math.max(1,W-2*flank),h=Math.max(1,floor-top)
  if(compare){
    let box
    if(H>W&&mobile){
      const half=h*.485
      box=[x+4,y+h-half,Math.max(1,w-8),half];h=half
    }else{
      const half=w*.49
      const panel=Math.min(h*.88,half)
      box=[x+w*.75-panel/2,y,panel,h];w=half
    }
    const [left,t,width,height]=box
    Object.assign(el('diagram').style,{left:left+'px',top:t+'px',width:width+'px',height:height+'px'})
  }
  return [x,y,w,h]
}
function draw(quick=false){
  if(!g)return
  const W=innerWidth,H=innerHeight,small=W<901||H<=560
  const ratio=quick?Math.min(gpu?1.35:1,Math.sqrt((gpu?1230000:foot?202000:235000)/(W*H))):
    Math.min(small?2.1:2.4,Math.max(1.65,devicePixelRatio),Math.sqrt((small?1680000:3900000)/(W*H)))
  const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio))
  const bounds=layout(W,H)
  const rect=bounds.map((x,i)=>x*(i%2?h/H:w/W))
  if(land.width!==w||land.height!==h){land.width=w;land.height=h}
  let camera
  if(gpu)camera=gpu(o,w,h,mode,small,quick,rect)
  else{
    const {pixels,camV}=viewer.render(g,o,w,h,mode,small,quick,false,rect)
    ctx.putImageData(new ImageData(pixels,w,h),0,0)
    camera=camV
  }
  current={bounds}
  frames++
  const show=!quick&&markers&&loc===0&&!compare&&!street&&!foot
  for(const b of pins)b.hidden=!show
  if(!show)return
  // Read the actual button boxes together. Font metrics and the dot vary with the viewport.
  const sizes=pins.map(b=>[Math.ceil(b.offsetWidth/2)+2,b.offsetHeight+3])
  const occupied=[],flankWidth=W-el('tools').getBoundingClientRect().left
  pins.forEach((b,i)=>{
    const [, ...p]=viewer.tags[i],xy=viewer.pt(camera,p)
    const x=xy[0]*W/w,base=xy[1]*H/h
    const [half,bh]=sizes[i]
    const stem=small?8:16
    const fits=y=>x>=half&&x<=W-half-(small&&H>560?0:flankWidth)&&y>=bounds[1]+bh&&y<=bounds[1]+bounds[3]&&
      !occupied.some(([u,v,m,n])=>Math.abs(u-x)<m+half&&v-n<y&&v>y-bh)
    const shift=[0,Math.ceil(bh*.61),bh].find(d=>fits(base-stem-d))
    if(shift===undefined){b.hidden=true;return}
    const y=base-stem-shift
    b.style.left=x+'px';b.style.top=y+'px'
    b.style.setProperty('--pin-stem',stem+shift+'px')
    occupied.push([x,y,half,bh])
  })
}
function request(){
  if(pending||!g)return
  pending=requestAnimationFrame(()=>{
    pending=0;draw(true);stop(settle)
    settle=setTimeout(()=>{sync();draw()},170)
  })
}
function clearMotion(){
  cancelAnimationFrame(pending);pending=0;cancelAnimationFrame(raf);stop(settle)
}
function cancel(){
  clearMotion()
  if(tour||paused){tour=paused=false;elapsed=0;sync()}
}
function go(n){
  if(!scenes[n])return
  if(foot)leaveFoot()
  if(street)leaveStreet()
  cancel();overhead=compare=false;previous=null;loc=n;o={...scenes[n]};resetDrag()
  sync();draw()
}
function dragMode(pan){
  dragPan=pan
  check(el('pan'),pan);check(el('rotate'),!pan)
  document.body.classList.toggle('rotating',!pan)
  el('hint').textContent=street?'拖动滑杆沿街移动 · 拖动画面环看 · Esc 返回':
    (pan?'拖动平移':'拖动旋转')+' · 双击聚焦 · 滚轮缩放 · '+(pan?'R 旋转':'P 平移')+' · J 沿街看 · F 自由步行'
}
// An aerial camera orbits a point on the model. A ground-level
// perspective preset still turns around the eye until a point is chosen.
function aerial(){return loc===0&&locked&&o.d>=100}
function resetDrag(){
  locked=loc===0&&!!o.d
  dragMode(loc===0||!o.d)
}
el('pan').onclick=()=>{cancel();dragMode(true);draw()}
el('rotate').onclick=()=>{cancel();dragMode(false);draw()}
function cameraCSS(){
  return viewer.cam(o,innerWidth,innerHeight,innerWidth<901||innerHeight<=560,false,current?.bounds)
}
// Test a single pointer ray against the visible GLB triangles. In particular,
// a roof and the road beneath it must not lead to the same orbit centre.
function pick(c,x,y){
  const [u,v,n]=c.b,dx=(x-c.cx)/c.k,dy=(y-c.cy)/c.k
  const shift=u.map((q,i)=>q*dx+v[i]*dy)
  const [ox,oy,oz]=c.d?c.eye:c.t.map((t,i)=>t+shift[i]+n[i]*g.diameter)
  const [rx,ry,rz]=n.map((q,i)=>-q+(c.d?shift[i]/c.d:0))
  let depth=Infinity
  const p=g.p
  const end=g.visibleSize*3
  for(let i=0;i<end;i+=9){
    const ax=p[i],ay=p[i+1],az=p[i+2]
    const bx=p[i+3]-ax,by=p[i+4]-ay,bz=p[i+5]-az
    const cx=p[i+6]-ax,cy=p[i+7]-ay,cz=p[i+8]-az
    const hx=ry*cz-rz*cy,hy=rz*cx-rx*cz,hz=rx*cy-ry*cx
    const det=bx*hx+by*hy+bz*hz
    if(Math.abs(det)<1e-10)continue
    const sx=ox-ax,sy=oy-ay,sz=oz-az
    const a=(sx*hx+sy*hy+sz*hz)/det
    if(a<0||a>1)continue
    const qx=sy*bz-sz*by,qy=sz*bx-sx*bz,qz=sx*by-sy*bx
    const b=(rx*qx+ry*qy+rz*qz)/det
    if(b<0||a+b>1)continue
    const d=(cx*qx+cy*qy+cz*qz)/det
    if(d>.05&&d<depth)depth=d
  }
  return Number.isFinite(depth)?{x:ox+rx*depth,y:oy+ry*depth,z:oz+rz*depth,depth}:null
}
function focusAt(x,y){
  const c=cameraCSS(),p=pick(c,x,y)
  if(!p)return
  if(c.d&&!aerial()){
    const dx=c.eye[0]-p.x,dy=c.eye[1]-p.y,dz=c.eye[2]-p.z
    const d=Math.hypot(dx,dy,dz)
    if(d<.25)return
    o.a=Math.atan2(dx,dz);o.e=Math.asin(limit(dy/d,-1,1))
    o.w*=d/c.d;o.h*=d/c.d;o.d=d;locked=true
  }
  o.x=p.x;o.y=p.y;o.z=p.z
  scaleView(.63)
  const pin=el('pivot')
  pin.style.left=c.cx+'px';pin.style.top=c.cy+'px';pin.classList.add('active')
  stop(pulse);pulse=setTimeout(()=>pin.classList.remove('active'),650)
  request()
}
function scaleView(f){
  const low=o.d&&!aerial()?Math.max(1,o.d*.25):4
  const high=o.d&&!aerial()?Math.max(low,o.d*2.6):300
  const wide=limit(o.w*f,low,high)
  o.h*=wide/o.w;o.w=wide
}
function zoom(f){scaleView(f);request()}
// Map the previous pointer (or pinch midpoint) to its new screen position.
// For an aerial view this translates along the ground. Fade to screen-space
// near the horizon where the ground-plane intersection would be unbounded.
function slide(x,y,X,Y,f=1,depth=o.d){
  const c=cameraCSS(),[u,v,n]=c.b,oldWidth=o.w
  if(f!==1)scaleView(f)
  const ratio=o.w/oldWidth,gain=(c.d?depth/c.d:1)/c.k
  const dx=((x-c.cx)-(X-c.cx)*ratio)*gain,dy=((y-c.cy)-(Y-c.cy)*ratio)*gain
  const high=aerial(),eyePan=c.d&&!high
  // Shift parallel to the NEW pixel ray as well as in screen space.
  // This keeps the grabbed point under a moving pointer at fixed altitude.
  // A ray near the horizon falls back to screen space, without division by zero.
  const sx=high?(X-c.cx)*ratio/(c.k*c.d):0,sy=high?(Y-c.cy)*ratio/(c.k*c.d):0
  const down=n[1]-sy*v[1]
  const along=eyePan||down<=.15?0:-dy*v[1]/down*limit((down-.15)/.3,0,1)
  const [mx,mz,rx,rz]=g.island
  let depthChange=0
  for(let i=0;i<3;i++){
    const key='xyz'[i],shift=u[i]*dx+v[i]*dy+(n[i]-u[i]*sx-v[i]*sy)*along
    const offset=eyePan?c.d*n[i]:0
    const lo=i===1?(eyePan?1.92:high?1.6:-8):i===0?mx-rx:mz-rz
    const hi=i===1?(eyePan?40:45):i===0?mx+rx:mz+rz
    // An existing close-up may have its eye just outside the board.
    const origin=o[key]+offset
    o[key]=limit(origin+shift,Math.min(lo,origin),Math.max(hi,origin))-offset
    depthChange+=(o[key]+offset-origin)*n[i]
  }
  request()
  return high?depth+depthChange:depth
}
function pan(dx,dy){slide(0,0,dx,dy)}
function orbit(dx,dy){
  const old=viewer.basis(o.a,o.e)[2],previousA=o.a
  if(overhead){overhead=compare=false;previous=null;sync()}
  o.a-=dx*.0075
  if(o.d&&locked){
    const min=Math.asin(limit((1.92-o.y)/o.d,-1,1))
    o.e=limit(o.e+dy*.0054,Math.min(o.e,min),Math.PI/2)
  }else if(o.d&&loc!==4){
    // Turn around the optical centre. A look up from the courtyard must not
    // arc through an upper gallery when the visitor drags down on screen.
    o.e=limit(o.e+dy*.0054,-1.53,.89)
    const after=viewer.basis(o.a,o.e)[2]
    for(let i=0;i<3;i++)o['xyz'[i]]+=o.d*(old[i]-after[i])
  }else if(o.d){
    o.a=limit(o.a,-1.49,1.49)
    // Glide inside the line of C and D while orbiting the book. Applying
    // differences makes the move reversible, also after sharing a side view.
    const side=a=>{
      const t=limit((Math.abs(a)-.29)/.63,0,1)
      return t*t*(3-2*t)
    }
    const from=side(previousA),to=side(o.a)
    const radius=5.65+(o.d-5.65)/(1-.825*from)
    // Preserve a closer camera taken over during the guided approach.
    const gain=limit((radius-5.65)/(scenes[4].d-5.65),0,1)
    o.d=5.65+(radius-5.65)*(1-.825*to)
    o.y+=2.56*gain*(from-to)
    const zoom=(1-.483*to*gain)/(1-.483*from*gain)
    o.w*=zoom;o.h*=zoom
    o.e=limit(o.e+dy*.0054,Math.asin(limit((1.93-o.y)/o.d,-.98,.97)),1.10)
  }else o.e=limit(o.e+dy*.0054,0,Math.PI/2)
  request()
}
const fingers=new Map()
function pair(){
  const [a,b]=[...fingers.values()]
  return [(a.x+b.x)*.5,(a.y+b.y)*.5,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))]
}
function bindCanvas(){
  let tap=null,first=null,depth
  fingers.clear()
  const selectedDepth=(x,y)=>o.d&&!street?pick(cameraCSS(),x,y)?.depth||o.d:0
  // A label is a shortcut on tap, but it must not swallow a drag, wheel
  // or a finger needed for a pinch. Capture both surfaces on the canvas.
  const labels=el('pins')
  labels.oncontextmenu=land.oncontextmenu=e=>e.preventDefault()
  labels.onpointerdown=land.onpointerdown=e=>{
    if(foot){first=tap=null;walker.pointer(e);return}
    cancel();land.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    fingers.set(e.pointerId,{x,y})
    if(fingers.size===1){
      first=e.button===0?{x,y,time:e.timeStamp,label:e.target.closest('.pin')}:null
      if(dragPan||e.shiftKey||e.button===2)depth=selectedDepth(x,y)
      else depth=o.d
    }else{
      first=tap=null
      if(fingers.size===2)depth=selectedDepth(...pair())
    }
  }
  land.onpointermove=e=>{
    if(foot){walker.pointer(e);return}
    const last=fingers.get(e.pointerId)
    if(!last)return
    const x=e.clientX,y=e.clientY
    if(first){
      const distance=Math.hypot(x-first.x,y-first.y)
      if(distance>6)first=tap=null
      else if(first.label||e.pointerType==='touch'&&distance<3)return
    }
    const before=fingers.size===2?pair():null
    fingers.set(e.pointerId,{x,y})
    if(before){
      const after=pair()
      if(street)zoom(before[2]/after[2])
      else depth=slide(before[0],before[1],after[0],after[1],before[2]/after[2],depth)
    }else if(fingers.size===1){
      if(!street&&(dragPan||e.shiftKey||e.buttons===2))depth=slide(last.x,last.y,x,y,1,depth)
      else orbit(x-last.x,y-last.y)
    }
  }
  land.onpointerup=land.onpointercancel=land.onlostpointercapture=e=>{
    if(foot){walker.pointer(e);return}
    if(!fingers.delete(e.pointerId))return
    if(first?.label&&e.type==='pointerup'){
      const b=first.label
      first=tap=null;b.click();return
    }
    if(!street&&first&&e.type==='pointerup'&&e.timeStamp-first.time<350){
      if(tap&&e.timeStamp-tap.time<380&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<20){
        focusAt(e.clientX,e.clientY);tap=null
      }else tap={x:e.clientX,y:e.clientY,time:e.timeStamp}
    }else tap=null
    first=null
    if(!fingers.size&&!pending){stop(settle);settle=setTimeout(()=>{sync();draw()},100)}
  }
  labels.onwheel=land.onwheel=e=>{
    e.preventDefault()
    if(foot)return
    if(tour||paused)cancel()
    const x=e.clientX,y=e.clientY,delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
    const factor=Math.exp(limit(delta,-170,170)*.00165)
    if(street){cancel();zoom(factor)}
    else slide(x,y,x,y,factor,selectedDepth(x,y))
  }
}
el('plus').onclick=()=>{cancel();zoom(.79)}
el('minus').onclick=()=>{cancel();zoom(1.2658)}
function bird(){
  if(foot)leaveFoot()
  if(street)leaveStreet()
  cancel()
  if(overhead){
    overhead=compare=false
    if(previous){({loc,o,locked,dragPan}=previous);previous=null}
    else{loc=0;o={...scenes[0]};resetDrag()}
  }else{
    previous={loc,o:{...o},locked,dragPan}
    overhead=true;loc=0
    // Independent camera: no perspective distance may leak into the plan.
    o={name:'俯视',projection:'orthographic',x:2,y:5,z:-12.5,a:0,e:Math.PI/2,w:122,h:174}
    resetDrag()
  }
  sync();draw()
}
el('bird').onclick=bird
el('district').onclick=()=>{
  g.showDistrict=!g.showDistrict
  check(el('district'),g.showDistrict)
  draw()
  msg(g.showDistrict?'已显示周边街区':'已隐藏周边街区',1000)
}
el('compare').onclick=()=>{compare=!compare;sync();draw()}
el('home').onclick=()=>go(0)
el('marks').onclick=()=>{
  markers=!markers
  if(markers&&loc)go(0)
  else{sync();draw()}
}
// Preserve the exact pre-walk framing, including a comparison or a paused rail.
function enterFoot(raw=null){
  walker??=createWalker(g,viewer,draw)
  const share=raw&&walker.restore(raw)
  if(raw&&!share)return false
  // Walking suspends the tour. Keep the timestamp of the last displayed
  // frame, so time spent exploring never advances or restarts a shot.
  const back=raw?null:{o,loc,overhead,compare,previous,dragPan,locked,
    district:g.showDistrict,street,paused:paused||tour,elapsed}
  cancel();fingers.clear()
  foot={back}
  street=null;previous=null;loc=0
  overhead=compare=dragPan=locked=false;g.showDistrict=true
  if(share)mode=share.t
  o=walker.start(share?.p,share?.a,share?.e)
  return true
}
function leaveFoot(){
  clearMotion();walker.stop();fingers.clear()
  const back=foot.back
  foot=null
  stop(note);el('toast').hidden=true
  if(back){
    ;({o,loc,overhead,compare,previous,dragPan,locked,street,paused,elapsed}=back)
    g.showDistrict=back.district
  }else{loc=0;o={...scenes[0]};resetDrag()}
}
function toggleFoot(){
  if(foot)leaveFoot()
  else enterFoot()
  sync();draw()
  ;(foot?land:el('foot')).focus({preventScroll:true})
  if(foot&&el('stick').offsetWidth)msg('左手推摇杆移动，右手拖动环视',2450)
}
el('foot').onclick=el('footExit').onclick=toggleFoot
el('footReset').onclick=()=>{
  if(!foot)return
  o=walker.start();draw()
  land.focus({preventScroll:true})
}
addEventListener('keyup',e=>{if(foot)walker.key(e,false)})
addEventListener('blur',()=>{if(foot)pause()})
// Elevated viewing rail, in model coordinates. Tick, eye XYZ, yaw, pitch,
// vertical span. Intermediate knots ease around the two street corners.
const streetRail=[
  [0,  50,13.9,63,  .43,-.066,31.5],
  [200, 0, 7.5,59,    0, .01,23],
  [325,-17,10.5,56,  .52, .02,24],
  [400,-21,11.5,51,  .70, .012,28],
  [490,-28.6,11.8,25,.51, .22,25],
  [600,-28.6,11,3,  -.43, .36,26],
  [700,-28.6,10,-24,-.14, .14,24],
  [800,-28.6,11.7,-49,.55,.25,25],
  [915,-28.6,12,-68,-.22, .22,25],
  [970,-28,12.5,-81,-1.3, .19,25],
  [1000,-25.4,13,-83,-1.98,.20,25]
]
const walkStops=['东街坊','正门','春江大厦','侧门','西街坊','后街'].map((name,i)=>
  button('walkStops',name,()=>seekStreet(200*i)))
const walkRange=el('walkRange')
function streetView(tick,look){
  const j=streetRail.findIndex((p,i)=>i>0&&tick<=p[0])
  const l=streetRail[j-1],r=streetRail[j],span=r[0]-l[0],u=(tick-l[0])/span
  // Monotone Hermite tangents keep the eye over the roads, even at a
  // right-angle turn. Never interpolate a free chord between two named stops.
  function tangent(i,k){
    const p=streetRail[i],left=streetRail[i-1],right=streetRail[i+1]
    if(!left||!right)return (r[k]-l[k])/span
    const a=(p[k]-left[k])/(p[0]-left[0]),b=(right[k]-p[k])/(right[0]-p[0])
    return a*b<=0?0:2*a*b/(a+b)
  }
  const sample=k=>l[k]+(r[k]-l[k])*u*u*(3-2*u)+
    span*u*(1-u)*((1-u)*tangent(j-1,k)-u*tangent(j,k))
  const [a,e,w]=look||[sample(4),sample(5),25]
  const n=viewer.basis(a,e)[2],d=30
  return {name:'沿街看',projection:'perspective',a,e,d,w,h:sample(6)*w/25,
    x:sample(1)-d*n[0],y:sample(2)-d*n[1],z:sample(3)-d*n[2]}
}
function showWalkPosition(){
  const t=street.pos,nearest=Math.round(t/200)
  walkRange.value=t
  walkRange.style.setProperty('--way',t/10+'%')
  walkRange.setAttribute('aria-valuetext',walkStops[nearest].textContent+'附近，'+Math.round(t/10)+'%')
  walkStops.forEach((b,i)=>b.setAttribute('aria-current',String(i===nearest)))
}
function seekStreet(to,animate=true){
  if(animate)clearMotion()
  else cancelAnimationFrame(raf)
  const from=street.pos,start=performance.now()
  const ms=animate&&!reduced&&gpu?Math.min(1550,Math.abs(to-from)*2.5):0
  function step(now){
    const u=ms?limit((now-start)/ms,0,1):1
    street.pos=Math.round(from+(to-from)*u*u*(3-2*u))
    o=streetView(street.pos)
    showWalkPosition()
    if(!animate){request();return}
    draw(u<1)
    if(u<1)raf=requestAnimationFrame(step)
  }
  step(start)
}
function enterStreet(pos=0,look=null,shared=false){
  cancel()
  street={pos,back:shared?null:{o,loc,overhead,compare,previous,dragPan,locked,district:g.showDistrict}}
  if(g)g.showDistrict=true
  loc=0;overhead=compare=dragPan=locked=false;previous=null
  o=streetView(pos,look)
}
function leaveStreet(){
  clearMotion()
  const back=street.back
  street=null
  if(back){
    ;({o,loc,overhead,compare,previous,dragPan,locked}=back)
    g.showDistrict=back.district
  }else{loc=0;o={...scenes[0]};resetDrag()}
}
function toggleStreet(){
  if(street)leaveStreet()
  else enterStreet()
  sync();draw()
  ;(street?walkRange:el('street')).focus({preventScroll:true})
}
el('street').onclick=el('walkExit').onclick=toggleStreet
walkRange.oninput=()=>seekStreet(+walkRange.value,false)
// The bounded shots use independent short tracks. No diagonal flight through
// buildings is inferred between photographs with unknown connecting positions.
const route=scenes[9]?[7,2,4,8,3,9,5,6,0]:[7,2,4,8,3,5,6,0]
const duration=60000/route.length
function frame(ms){
  const index=Math.min(route.length-1,Math.floor(ms/duration)),next=route[index],v=scenes[next]
  let p=limit((ms-index*duration)/duration,0,1)
  p=reduced?.5:p*p*(3-2*p)
  const s=p*2-1
  o={...v}
  let scale=1
  switch(next){
    case 7:
      o.d*=1.045-.09*p
      o.e=Math.asin(v.d*Math.sin(v.e)/o.d)
      scale=1.065-.135*p
      break
    case 2:o.a+=.17*s;o.e-=.08*s;scale=1.05-.085*s;break
    case 4:{
      // Move up the centre of the open forecourt, then look down at the
      // globe. Even at the end the lens remains several units from the pots.
      const approach=limit((p-.06)/.94,0,1)
      const blend=(start,end)=>start+(end-start)*approach
      o.a=blend(v.a-.085,.224)
      o.y=blend(v.y,3.67)
      o.e=blend(v.e,.125)
      o.d=blend(v.d,5.65)
      scale=blend(1.018,8.35/v.w)
      break
    }
    case 8:{
      const eye=viewer.basis(v.a,v.e)[2]
      o.e-=.18*s;o.a+=.22*s
      const now=viewer.basis(o.a,o.e)[2]
      for(let j=0;j<3;j++)o['xyz'[j]]+=o.d*(eye[j]-now[j])
      break
    }
    case 3:o.a+=.19*s;o.e+=.15*s;scale=.94+.12*p;break
    case 9:scale=1.09-.13*p;break
    case 5:o.a-=.15*s;o.e-=.1*s;scale=1.04-.07*s;break
    case 6:o.a+=.18*s;o.e+=.13*s;scale=1+.06*s;break
    case 0:o.a+=.14*(1-p);o.e-=.135*(1-p);scale=.82+.18*p;break
  }
  o.w*=scale;o.h*=scale
  if(loc!==next){loc=next;resetDrag();sync()}
  el('progress').style.transform='scaleX('+(ms/60000)+')'
}
function tick(now){
  if(!tour)return
  elapsed=limit(now-begin,0,60000)
  if(elapsed>=60000){go(0);return}
  const interval=reduced?380:gpu?24:52
  if(now-lastTick>=interval){
    frame(elapsed);draw(!reduced);lastTick=now
  }
  raf=requestAnimationFrame(tick)
}
function pause(){
  if(foot){walker.halt();draw();return}
  if(street){clearMotion();draw();return}
  if(!tour)return
  clearMotion();tour=false;paused=true;sync();draw()
}
el('tour').onclick=()=>{
  if(tour){pause();return}
  clearMotion()
  if(!paused){overhead=compare=false;previous=null;elapsed=0;locked=false;dragPan=!scenes[route[0]].d}
  tour=true;paused=false;lastTick=begin=performance.now()-elapsed
  frame(elapsed);sync();draw(!reduced);raf=requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
function showInfo(){
  pause()
  if(el('info').open)return
  el('info').showModal()
  el('info').scrollTop=0
}
el('stamp').onclick=showInfo
el('infoClose').onclick=()=>el('info').close()
el('info').onclose=()=>{
  if(location.hash==='#license')history.replaceState(null,'',location.href.split('#')[0])
}
addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key.toLowerCase()==='f'||foot&&e.key==='Escape'){
    if(!e.repeat)toggleFoot()
    return
  }
  if(foot){
    if(e.key==='Home'){e.preventDefault();if(!e.repeat)el('footReset').click()}
    else if(e.key==='0')go(0)
    else walker.key(e,true)
    return
  }
  if(e.key.toLowerCase()==='j'||street&&e.key==='Escape'){
    if(!e.repeat)toggleStreet()
    return
  }
  if(street){
    if(e.key.startsWith('Arrow')){
      e.preventDefault()
      const dir=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1
      seekStreet(limit(street.pos+dir*(e.shiftKey?50:5),0,1000),false)
      return
    }
    if(e.key==='Home'||e.key==='End'){
      e.preventDefault();seekStreet(e.key==='Home'?0:1000);return
    }
    if(e.code==='Space'||/^[prbl]$/i.test(e.key))return
  }
  if(/^[0-9]$/.test(e.key))go(+e.key)
  else if(e.key.toLowerCase()==='m')bird()
  else if(e.key.toLowerCase()==='p')el('pan').click()
  else if(e.key.toLowerCase()==='r')el('rotate').click()
  else if(e.key.toLowerCase()==='b')el('district').click()
  else if(e.key.toLowerCase()==='l')el('marks').click()
  else if(e.key==='Home'||e.key==='Escape')go(0)
  else if(e.code==='Space'&&(tour||paused||e.target===land||e.target===document.body)){e.preventDefault();el('tour').click()}
  else if(e.key.startsWith('Arrow')){
    e.preventDefault();cancel()
    if(e.shiftKey)pan(({ArrowLeft:32,ArrowRight:-32})[e.key]||0,({ArrowUp:32,ArrowDown:-32})[e.key]||0)
    else orbit(({ArrowLeft:13,ArrowRight:-13})[e.key]||0,({ArrowUp:15,ArrowDown:-15})[e.key]||0)
  }else if(e.key==='+'||e.key==='=')el('plus').click()
  else if(e.key==='-')el('minus').click()
})
let resize
addEventListener('resize',()=>{stop(resize);resize=setTimeout(()=>draw(),90)})
function shareCode(){
  if(foot)return walker.code(mode)
  const a=Math.atan2(Math.sin(o.a),Math.cos(o.a))
  if(street)return '#yh/j,'+[street.pos,mode,a,o.e,o.w].map(f=>+f.toFixed(5)).join(',')
  const vals=[loc,mode,...[o.x,o.y,o.z,a,o.e,o.w,o.h,o.d||0].map(f=>+f.toFixed(5)),+overhead,+compare,+markers]
  // Append interaction state only when it differs from the classic camera.
  const flags=(dragPan===!!o.d?1:0)|(locked?2:0)
  if(flags)vals.push(flags)
  return '#yh/'+vals.join(',')
}
function readView(){
  if(!location.hash.startsWith('#yh/'))return false
  const raw=location.hash.slice(4).split(',')
  if(raw[0]==='f')return enterFoot(raw)
  if(raw[0]==='j'){
    if(raw.length!==6||!raw.slice(1).every(s=>s.trim()&&Number.isFinite(+s)))return false
    const [pos,t,a,e,w]=raw.slice(1).map(Number)
    if(!Number.isInteger(pos)||pos<0||pos>1000||!Number.isInteger(t)||!themes[t]||
      Math.abs(a)>3.142||e< -1.53||e>.89||w<7.5||w>78)return false
    mode=t;enterStreet(pos,[a,e,w],true)
    return true
  }
  if(![9,13,14].includes(raw.length)||!raw.every(s=>s.trim()&&Number.isFinite(+s)))return false
  const [i,t,x,y,z,a,e,w,h,d=0,top=0,m=0,marks=1,flags=0]=raw.map(Number)
  if(!Number.isInteger(i)||!Number.isInteger(t)||!scenes[i]||!themes[t]||
    Math.abs(x)>340||Math.abs(z)>340||Math.abs(y)>280||Math.abs(a)>200||Math.abs(e)>1.571||
    w<.1||w>650||h<.01||h>1000||d<0||d>245||(d>0&&d<.25)||
    ![0,1,2,3].includes(flags)||(flags>=2&&!d)||
    ![top,m,marks].every(v=>v===0||v===1)||m>top||(top&&(i||d||Math.abs(e-Math.PI/2)>.001||Math.abs(a)>.001)))return false
  o={x,y,z,a,e,w,h,projection:d?'perspective':'orthographic'}
  if(d)o.d=d
  loc=i;mode=t;markers=!!marks;overhead=!!top;compare=!!m
  locked=!!(flags&2);dragPan=(flags&1)?!!d:!d
  return true
}
addEventListener('hashchange',()=>{
  if(location.hash==='#license'){showInfo();return}
  if(el('info').open)el('info').close()
  if(foot)leaveFoot()
  if(street)leaveStreet()
  cancel();previous=null
  if(!readView()){mode=1;markers=true;go(0)}
  else{sync();draw()}
})
const offline=location.protocol==='file:'
function popup(photo,v){
  el('et').textContent=photo?'保存这一景':'分享这个角度'
  el('em').textContent=photo?'可下载原图，或长按图片保存。':offline?'把这段代码加在同一份离线文件的网址末尾，按回车即可恢复机位和光线。':'复制链接，与朋友分享当前的机位和光线。'
  el('photo').hidden=!photo;el('linkbox').hidden=photo;el('copy').hidden=photo
  el('download').hidden=!photo
  if(photo){
    el('photo').src=v;el('download').href=v
    el('download').download='聿初_'+(foot?'自由步行':street?'沿街看':overhead?'俯视':scenes[loc].name)+'_'+themes[mode].name+'.png'
  }else el('linkbox').value=v
  el('export').showModal()
  if(!photo)el('linkbox').select()
}
el('copy').onclick=async()=>{
  el('linkbox').select()
  try{await navigator.clipboard.writeText(el('linkbox').value)}
  catch{if(!document.execCommand('copy'))return}
  el('export').close();msg('已复制')
}
el('share').onclick=async()=>{
  pause()
  const code=shareCode(),url=location.href.split('#')[0]+code
  if(offline){popup(false,code);return}
  try{await navigator.clipboard.writeText(url);msg('已复制当前视角链接')}catch{popup(false,url)}
}
// Touch browsers may omit click during or just after joystick motion.
// Track the button finger independently. Never translate a swipe into a tap.
function walkButton(button){
  let tap=null
  button.addEventListener('touchstart',e=>{
    if(!foot)return
    if(e.cancelable)e.preventDefault()
    const t=e.changedTouches[0]
    const alone=[...e.touches].every(q=>q.identifier===t.identifier||el('stick').contains(q.target))
    tap=alone?{id:t.identifier,x:t.clientX,y:t.clientY,at:e.timeStamp,session:foot}:null
  },{passive:false})
  function change(e){
    if(!tap)return
    const t=[...e.changedTouches].find(q=>q.identifier===tap.id)
    if(!t)return
    if(e.type==='touchcancel'||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>=10)tap=null
    if(e.type!=='touchend'||!tap)return
    const valid=foot===tap.session&&e.timeStamp-tap.at<500
    tap=null
    if(e.cancelable)e.preventDefault()
    if(valid&&button.contains(document.elementFromPoint(t.clientX,t.clientY)))button.click()
  }
  button.addEventListener('touchmove',change,{passive:true})
  button.addEventListener('touchcancel',change,{passive:true})
  button.addEventListener('touchend',change,{passive:false})
}
for(const b of [el('locator'),el('save'),el('share'),el('footExit'),el('footReset'),...times])walkButton(b)
el('save').onclick=()=>{
  if(!g||el('export').open)return
  pause()
  const c=document.createElement('canvas')
  const small=innerWidth<901||innerHeight<=560
  if(foot){
    // The walking lens depends on aspect ratio. Keep its framing, with the
    // same pixel budget as the previous fixed-size desktop and mobile photos.
    const budget=small?2048*1280:2560*1600
    const scale=Math.min(2560/Math.max(innerWidth,innerHeight),Math.sqrt(budget/(innerWidth*innerHeight)))
    c.width=Math.max(1,Math.round(innerWidth*scale))
    c.height=Math.max(1,Math.round(innerHeight*scale))
  }else{
    c.width=overhead?1800:loc===0&&innerWidth>900?2560:2048
    c.height=overhead?2480:loc===7?Math.round(c.width*.75):Math.round(c.width*.625)
  }
  const {width:w,height:h}=c
  const {pixels}=viewer.render(g,o,w,h,mode,small,false,true)
  c.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0)
  popup(true,c.toDataURL('image/png'))
}
window.yh={
  state:()=>({loc,mode,foot:foot?walker.position():null,markers,dragPan,locked,street:street?.pos??null,district:g?.showDistrict!==false,tour,paused,top:overhead,compare,o:{...o},ready,frames,renderer:gpu?'WebGL2':'CPU',elapsed}),
  go,shareCode
}
function useCPU(){
  const other=land.cloneNode(false)
  land.replaceWith(other);land=other
  gpu=null;ctx=land.getContext('2d',{alpha:false})
  bindCanvas()
}
function decode64(data){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data)
  const bytes=atob(data),binary=new Uint8Array(bytes.length)
  for(let i=0;i<bytes.length;i++)binary[i]=bytes.charCodeAt(i)
  return binary
}
function prepareSource(model){
  // Reuse the model payload between the ZIP header and its central directory.
  const [before,after]=el('webSource').textContent.split('.').map(decode64)
  const archive=new Blob([before,model,after],{type:'application/zip'})
  el('webSource').remove()
  el('sourceZip').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(archive)
    link.download='yuchu-web-source.zip'
    el('info').appendChild(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }
}
function boot(){
  let binary=decode64(el('data').textContent.trim())
  el('data').remove()
  prepareSource(binary)
  g=viewer.model(binary.buffer)
  readView();sync()
  binary=null
  if(!new URLSearchParams(location.search).has('cpu')){
    try{gpu=createCampusGL(land,viewer,g)}
    catch(error){console.warn('WebGL2 不可用，改用软件光栅化。',error)}
  }
  if(gpu){
    bindCanvas()
    land.addEventListener('webglcontextlost',()=>{useCPU();draw()},{once:true})
  }else useCPU()
  draw()
  el('start').hidden=true;ready=true
  if(location.hash==='#license')showInfo()
}
try{boot()}catch(error){el('start').textContent='无法读取三维校园，请使用新版浏览器。';console.error(error)}

