/* First-person controls are independent of the orbit pivot and the guided rail.
 * Everything, including the locator and shared poses, uses GLB coordinates. */
// A tested suggestion on the locator, never an input constraint.
const fieldPath=[[0,45.5],[0,28],[5.2,28],[5.2,9.65],[3.4,9.65],[3.4,-3],[4.81,-3],[4.81,-38],[13,-38]]
function createWalker(model,viewer,redraw){
  'use strict'
  const terrain=createFooting(model)
  const get=id=>document.getElementById(id)
  const stick=get('stick'),thumb=get('thumb'),locator=get('locator'),place=get('place')
  const map=get('localMap'),arrow=locator.querySelector('.arrow')
  const keys=new Set(),unsampled=new Set(),keycaps=[...get('footKeys').querySelectorAll('kbd')]
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
  const camera={name:'自由步行',foot:true,projection:'perspective',d:10,w:13.5,h:13.5}
  let pos,level,active=false,look=null,pad=null,sx=0,sy=0
  let animation=0,last=0,settle=0,overview,expanded=false
  const held=key=>Number(keys.has(key))
  function zone(x,z){
    if(z>41)return '天山北路'
    if(z< -78)return '后街'
    if(x< -32)return z>17?'春江大厦旁':'西街坊'
    if(x< -23.5)return '春江路'
    if(x>26)return '东街坊'
    if(z>34)return Math.abs(x)<7?'正门':'校门外'
    if(z< -62||x<1&&z< -56)return '食堂与综合楼'
    if(z< -15)return x>1?'运动场':'球场'
    if(z< -6)return x< -17?'侧门':'场边广场'
    if(x< -11)return '西侧教学楼'
    if(x>11)return '东侧教学楼'
    if(z>23)return '门内前坪'
    if(z>15)return '地球仪旁'
    return '环形教学楼'
  }
  // Cache one orthographic image. Panning the inset never renders a second
  // 3D scene per frame. Its orientation is fixed, as in the main plan.
  function prepareMap(){
    if(overview)return
    const [x,z]=model.island
    const top={x,y:5,z,a:0,e:Math.PI/2,w:132,h:176,projection:'orthographic'}
    const {pixels}=viewer.render(model,top,396,528,1,true,true,true)
    overview=document.createElement('canvas')
    overview.width=396;overview.height=528
    const ink=overview.getContext('2d')
    ink.putImageData(new ImageData(pixels,396,528),0,0)
    ink.beginPath()
    for(const [u,v] of fieldPath)ink.lineTo(198+3*(u-x),264+3*(v-z))
    ink.lineCap=ink.lineJoin='round'
    ink.lineWidth=6;ink.strokeStyle='#fffdf2ef';ink.stroke()
    ink.lineWidth=3.2;ink.strokeStyle='#08627a';ink.stroke()
    const [fx,fz]=fieldPath.at(-1)
    ink.beginPath();ink.arc(198+3*(fx-x),264+3*(fz-z),6,0,2*Math.PI)
    ink.fillStyle='#fffdf2';ink.fill();ink.stroke()
  }
  function updateMap(){
    const [x,z]=model.island,u=198+3*(pos.x-x),v=264+3*(pos.z-z)
    const w=expanded?396:240,h=expanded?528:240
    if(map.width!==w){map.width=w;map.height=h}
    const c=map.getContext('2d')
    c.fillStyle='#dae8e6';c.fillRect(0,0,w,h)
    if(expanded)c.drawImage(overview,0,0)
    else c.drawImage(overview,u-58,v-58,116,116,0,0,w,h)
    arrow.style.left=expanded?100*u/w+'%':'50%'
    arrow.style.top=expanded?100*v/h+'%':'50%'
    arrow.style.transform='rotate('+(-camera.a)+'rad)'
    const name=zone(pos.x,pos.z)
    if(place.textContent!==name)place.textContent=name
  }
  function expand(show){
    expanded=show
    locator.setAttribute('aria-expanded',String(show))
    locator.title=show?'收起位置图':'展开位置图 · 蓝线通往运动场'
    locator.setAttribute('aria-label',locator.title)
    updateMap()
  }
  locator.onclick=()=>expand(!expanded)
  function aim(){
    const n=viewer.basis(camera.a,camera.e)[2]
    camera.x=pos.x-camera.d*n[0]
    camera.y=level+terrain.eyeHeight-camera.d*n[1]
    camera.z=pos.z-camera.d*n[2]
    updateMap()
  }
  function turn(dx,dy){
    const a=camera.a-dx
    camera.a=Math.atan2(Math.sin(a),Math.cos(a))
    camera.e=clamp(camera.e+dy,-1.35,1.35)
  }
  function advance(dt){
    unsampled.clear()
    const yaw=held('ArrowRight')-held('ArrowLeft'),pitch=held('ArrowDown')-held('ArrowUp')
    if(yaw||pitch)turn(yaw*1.87*dt,pitch*1.43*dt)
    const right=held('KeyD')-held('KeyA'),ahead=held('KeyW')-held('KeyS')
    const speed=(held('ShiftLeft')||held('ShiftRight')?4.5:2.5)/Math.max(1,Math.hypot(right,ahead))
    let u=right*speed+sx,v=ahead*speed+sy
    if(u||v){
      const scale=dt/Math.max(1,Math.hypot(u,v)/4.5)
      const s=Math.sin(camera.a),c=Math.cos(camera.a)
      pos=terrain.move(pos,(u*c-v*s)*scale,(-u*s-v*c)*scale)
    }
    // Follow slopes exactly. Damp the eye over short stair and curb edges
    // without introducing a walking bob or changing the physical foot height.
    const diff=pos.y-level
    level=Math.abs(diff)<.008?pos.y:pos.y-diff*Math.exp(-dt*25)
    aim()
    return yaw||pitch||u||v||level!==pos.y
  }
  function renderFrame(now){
    animation=0
    if(!active)return
    // Clamp dropped frames; the terrain solver subdivides every displacement.
    const moving=advance(clamp((now-last)/1000,0,.12))
    last=now
    redraw(true)
    if(moving)animation=requestAnimationFrame(renderFrame)
    else settle=setTimeout(()=>{if(active)redraw(false)},145)
  }
  function schedule(){
    if(animation||!active)return
    clearTimeout(settle)
    last=performance.now()
    animation=requestAnimationFrame(renderFrame)
  }
  function highlight(){
    for(const k of keycaps){
      const name=k.textContent
      k.classList.toggle('down',name==='Shift'?!!(held('ShiftLeft')||held('ShiftRight')):keys.has('Key'+name))
    }
  }
  function key(e,down){
    const code=e.code||(/^[wasd]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.key)
    if(!/^(Key[WASD]|Shift(Left|Right)|Arrow(Left|Right|Up|Down))$/.test(code))return
    e.preventDefault()
    if(down){
      if(e.repeat||keys.has(code))return
      keys.add(code);unsampled.add(code)
    }else{
      if(!keys.has(code))return
      // A tap shorter than one display frame must still move the camera.
      if(unsampled.has(code)&&!code.startsWith('Shift')){
        const now=performance.now()
        advance(clamp((now-last)/1000,.016,.12));last=now
      }
      keys.delete(code);unsampled.delete(code)
    }
    highlight();schedule()
  }
  function center(){
    pad=null;sx=sy=0
    thumb.style.transform='';stick.classList.remove('active')
  }
  stick.onpointerdown=e=>{
    if(!active||pad!==null||e.button!==0)return
    e.preventDefault();pad=e.pointerId
    stick.setPointerCapture(pad);stick.classList.add('active')
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(e.pointerId!==pad)return
    const b=stick.getBoundingClientRect()
    const dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
    const d=Math.hypot(dx,dy),limit=b.width*.31,f=Math.min(1,limit/(d||1))
    thumb.style.transform='translate('+dx*f+'px,'+dy*f+'px)'
    // A radial dead zone keeps a resting thumb still. Full tilt is a brisk walk.
    const speed=4.5*clamp((d/limit-.12)/.88,0,1)/(d||1)
    sx=dx*speed;sy=-dy*speed
    schedule()
  }
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(pad===e.pointerId)center()
  }
  stick.oncontextmenu=e=>e.preventDefault()
  function pointer(e){
    if(e.type==='pointerdown'){
      if(look)return
      look={id:e.pointerId,x:e.clientX,y:e.clientY}
      e.currentTarget.setPointerCapture(e.pointerId)
    }else if(look&&look.id===e.pointerId){
      if(e.type!=='pointermove'){look=null;return}
      const gain=e.pointerType==='touch'?.0058:.0042
      turn((e.clientX-look.x)*gain,(e.clientY-look.y)*gain)
      look.x=e.clientX;look.y=e.clientY
      schedule()
    }
  }
  function halt(){
    cancelAnimationFrame(animation);animation=0;clearTimeout(settle)
    keys.clear();unsampled.clear();highlight();center();look=null
    if(active){level=pos.y;aim()}
  }
  function start(p=terrain.spawn,a=0,e=-.22){
    halt();active=true;pos=p;level=p.y
    camera.a=a;camera.e=e
    prepareMap();expand(false);aim()
    return camera
  }
  function restore(raw){
    if(raw.length!==6||!raw.slice(1).every(v=>v.trim()&&Number.isFinite(+v)))return null
    const [x,z,t,a,e]=raw.slice(1).map(Number)
    if(!Number.isInteger(t)||!viewer.themes[t]||Math.abs(a)>3.142||Math.abs(e)>1.35)return null
    const p=terrain.locate(x,z)
    return p?{p,t,a,e}:null
  }
  return {start,restore,key,pointer,halt,
    stop(){halt();active=false},
    position:()=>({...pos}),
    code:mode=>'#yh/f,'+[pos.x,pos.z,mode,camera.a,camera.e].join(',')}
}
