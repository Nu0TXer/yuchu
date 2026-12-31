// Test the shipped single-file document with real keyboard and pointer input.
// The observer reads positions, it never places or moves the walker.
const {assert,fs,path,root,dir,save,launch,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const html=path.join(root,'dist/index.html'),url=pathToFileURL(html).href
const out=dir(process.env.QA_OUT||'inspection/foot')
const report={htmlSha256:digest(fs.readFileSync(html)),profiles:[],errors:[]}
const shots=[]
const state=p=>p.evaluate(()=>yh.state())
const code=p=>p.evaluate(()=>yh.shareCode())
const foot=async p=>(await state(p)).foot
const xyz=q=>[q.x,q.y,q.z]
const mapImage=async p=>digest(await p.locator('#localMap').evaluate(c=>c.toDataURL()))
const heading=p=>p.locator('#locator .arrow').evaluate(e=>getComputedStyle(e).transform)
const near=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,a+' ≠ '+b)
const ready=p=>p.waitForFunction(()=>window.yh?.state().ready)
const active=p=>p.waitForFunction(()=>!!yh.state().foot)
const inactive=p=>p.waitForFunction(()=>yh.state().foot===null)
const reach=(p,axis,target,dir)=>p.waitForFunction(([k,v,d])=>
  (yh.state().foot[k]-v)*d>=0,[axis,target,dir],{timeout:25000})
async function stable(p){
  const before=await foot(p)
  await p.waitForTimeout(360)
  const after=await foot(p)
  assert.deepEqual(xyz(after),xyz(before),'松手、取消或失焦后继续移动')
  return after
}
async function picture(p,log,suffix){
  await p.waitForTimeout(280)
  const file=log.id+'-'+suffix+'.jpg'
  const bytes=await p.screenshot({type:'jpeg',quality:93,scale:'css',path:path.join(out,file)})
  log.images.push({file,share:await code(p),sha256:digest(bytes)})
  shots.push(bytes)
}
async function start(browser,id,width,height,touch=false,cpu=false){
  const p=await browser.newPage({viewport:{width,height},offline:true,isMobile:touch,hasTouch:touch,
    deviceScaleFactor:touch?2:1,reducedMotion:cpu||touch?'reduce':'no-preference'})
  p.on('pageerror',err=>report.errors.push(String(err)))
  await p.goto(url+(cpu?'?cpu':''))
  await ready(p)
  const initial=await code(p)
  const log={id,width,height,touch,renderer:(await state(p)).renderer,images:[]}
  report.profiles.push(log)
  if(cpu)assert.equal(log.renderer,'CPU')
  assert.equal(await foot(p),null)
  if(touch)await p.tap('#foot')
  else if(cpu)await p.keyboard.press('f')
  else await p.click('#foot')
  await active(p)
  const s=await state(p)
  assert.equal(s.o.projection,'perspective')
  assert(s.district&&!s.compare&&!s.top&&!s.tour&&s.street===null)
  const q=s.foot
  assert(q.z>42&&q.z<50&&Math.abs(q.x)<.5,'起点应在校门前天山北路')
  near(s.o.a,0)
  const eye=await p.evaluate(()=>cameraCSS().eye)
  near(eye[0],q.x);near(eye[2],q.z)
  log.eyeHeight=eye[1]-q.y
  assert(log.eyeHeight>.45&&log.eyeHeight<1.9,'行人视高异常')
  log.start=xyz(q)
  log.spawnCode=await code(p)
  const issues=await p.evaluate(touch=>{
    const controls=[...document.querySelectorAll('button'+(touch?',#stick':''))].filter(b=>b.offsetWidth*b.offsetHeight)
    const issues=[]
    for(const b of controls){
      const r=b.getBoundingClientRect()
      if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)issues.push(b.id+' clipped')
      if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(b.id+' blocked')
    }
    return issues
  },touch)
  assert.deepEqual(issues,[])
  await picture(p,log,'street')
  log.mapBefore=await mapImage(p)
  log.headingBefore=await heading(p)
  return {p,log,initial}
}
async function checkGate(p,log){
  const q=await stable(p)
  log.campus=xyz(q)
  near(q.x,log.start[0],.04)
  assert(q.z>26&&q.z<34.1,'未穿过正门')
  const rise=q.y-log.start[1]
  assert(rise>.055&&rise<.12,'未沿地形走上校内铺地')
  const eye=await p.evaluate(()=>cameraCSS().eye)
  near(eye[0],q.x);near(eye[2],q.z)
  near(eye[1]-q.y,log.eyeHeight,.01)
  await picture(p,log,'campus')
  log.mapAfter=await mapImage(p)
  assert.notEqual(log.mapAfter,log.mapBefore,'位置图未跟随步行移动')
  const map=p.locator('#locator')
  const open=()=>log.touch?map.tap():map.click()
  const small=await map.boundingBox()
  await open()
  await p.waitForSelector('#locator[aria-expanded=true]')
  const full=await map.boundingBox()
  assert(full.height>small.height&&full.y>=0&&full.x>=0)
  if(log.id==='desktop'||log.id==='portrait')await picture(p,log,'map')
  await open()
  await p.waitForSelector('#locator[aria-expanded=false]')
}
async function share(p,log){
  log.headingAfter=await heading(p)
  assert.notEqual(log.headingAfter,log.headingBefore,'位置图箭头未随视线转动')
  const before=await code(p)
  assert(before.startsWith('#yh/f,'))
  await p.click('#share')
  await p.waitForSelector('#export[open]')
  assert.equal(await p.inputValue('#linkbox'),before)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#export[open]',{state:'hidden'})
  assert.equal(await code(p),before)
  log.link=before
}
async function finish(p,log,initial){
  const hit=selector=>log.touch?p.tap(selector):p.click(selector)
  await hit('#footReset')
  await p.waitForFunction(c=>yh.shareCode()===c,log.spawnCode)
  if(log.touch)await hit('#footExit')
  else await p.keyboard.press('Escape')
  await inactive(p)
  assert.equal(await code(p),initial)
  const base=p.url().split('#')[0]
  await p.goto(base+log.link)
  await active(p)
  assert.equal(await code(p),log.link,'页内链接未还原步行视角')
  await p.reload()
  await ready(p)
  assert.equal(await code(p),log.link,'直接访问分享链接未还原步行视角')
  await active(p)
  if(log.id==='desktop'){
    // Sealed tower and planter interiors, a gate pier, outside the model and malformed codes.
    const bad=['10.76,28.8,1,0,0','-10.76,28.8,1,0,0','2.3,20.2,1,0,0','-2.3,20.2,1,0,0',
      '-3.296,36,1,0,0','999,0,1,0,0','0,48,5,0,0','0,48,1,0,1.5',
      '0,48,1,NaN,0','0,,1,0,0','0,48,1,0,0,0']
    for(const values of bad){
      await p.goto(base+'#yh/f,'+values)
      await inactive(p)
      assert.equal(await code(p),initial,'非法步行分享码未拒绝 '+values)
    }
    log.invalidLinksRejected=bad.length
    await p.keyboard.press('b')
    await p.keyboard.press('m')
    await p.click('#compare')
    const plan=await code(p)
    assert((await state(p)).compare&&!(await state(p)).district)
    await p.keyboard.press('f')
    await active(p)
    assert((await state(p)).district)
    await p.keyboard.press('f')
    await inactive(p)
    assert.equal(await code(p),plan)
    assert(!(await state(p)).district)
    log.restoredCompare=true
  }
  await p.close()
  console.log('PASS',log.id,log.renderer,log.campus,log.link)
}
async function desktop(browser,cpu=false){
  const {p,log,initial}=await start(browser,cpu?'software':'desktop',cpu?960:1440,cpu?720:900,false,cpu)
  const kb=p.keyboard
  if(cpu)await kb.down('Shift')
  await kb.down('w')
  await reach(p,'z',32.8,-1)
  await kb.up('w')
  if(cpu)await kb.up('Shift')
  await checkGate(p,log)
  if(!cpu){
    // Walk back towards the gate off-centre. The same opening just traversed
    // must now be blocked by a solid pier or the metal gate leaf.
    await kb.down('a');await reach(p,'x',-3.18,-1);await kb.up('a')
    const left=await foot(p)
    assert(left.x> -4)
    await kb.down('s');await reach(p,'z',35,1)
    await p.waitForTimeout(750)
    const wall=await foot(p)
    assert(wall.z>=35&&wall.z<36,'后退穿过校门立柱')
    await p.waitForTimeout(500)
    near((await foot(p)).z,wall.z,.02)
    await kb.up('s')
    log.gateCollision=xyz(wall)
    await kb.down('w');await reach(p,'z',31,-1);await kb.up('w')
    await kb.down('d');await reach(p,'x',-.15,1)
    // Exercise the window blur handler while a movement key is still held.
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
    const afterBlur=await stable(p)
    assert(afterBlur.x>left.x+2)
    await kb.up('d')
    log.blurStop=xyz(afterBlur)
  }
  const before=await state(p)
  await kb.down('ArrowRight')
  await p.waitForFunction(a=>Math.abs(yh.state().o.a-a)>.03,before.o.a)
  await kb.up('ArrowRight')
  const yaw=(await state(p)).o.a
  await p.mouse.move(460,385);await p.mouse.down()
  await p.mouse.move(535,350,{steps:5});await p.mouse.up()
  const after=await state(p)
  assert(Math.abs(after.o.a-yaw)>.03&&Math.abs(after.o.e-before.o.e)>.02)
  assert.deepEqual(xyz(before.foot),xyz(after.foot))
  await share(p,log)
  await finish(p,log,initial)
}
async function mobile(browser,width,height){
  const {p,log,initial}=await start(browser,width<height?'portrait':'landscape',width,height,true)
  const cdp=await p.context().newCDPSession(p)
  const send=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:points.map(([x,y],i)=>({id:i+1,x,y}))})
  const box=await p.locator('#stick').boundingBox()
  assert(box&&box.width>=70&&box.height>=70,'摇杆触控区过小')
  const center=[box.x+box.width/2,box.y+box.height/2]
  const forward=[center[0],center[1]-box.height*.45]
  await send('touchStart',center)
  await send('touchMove',forward)
  await reach(p,'z',32.8,-1)
  await send('touchEnd')
  await checkGate(p,log)
  // One finger holds forward while the other pans and tilts on the canvas.
  const x=width*.73,y=height*.55
  assert(await p.evaluate(([x,y])=>document.elementFromPoint(x,y).id==='land',[x,y]))
  await send('touchStart',center)
  await send('touchMove',forward)
  await reach(p,'z',log.campus[2]-.3,-1)
  const before=await state(p)
  await send('touchStart',forward,[x,y])
  for(let i=1;i<=4;i++)await send('touchMove',forward,[x-12*i,y+5*i])
  await reach(p,'z',before.foot.z-.4,-1)
  await send('touchEnd')
  const turned=await state(p)
  assert(Math.abs(turned.o.a-before.o.a)>.03&&Math.abs(turned.o.e-before.o.e)>.02)
  assert(turned.foot.z<before.foot.z-.38,'转向时摇杆未保持前进')
  log.simultaneous={from:xyz(before.foot),to:xyz(turned.foot),yaw:turned.o.a,pitch:turned.o.e}
  await stable(p)
  const right=[center[0]+box.width*.43,center[1]]
  await send('touchStart',center)
  await send('touchMove',right)
  await reach(p,'x',turned.foot.x+.5,1)
  await send('touchCancel')
  log.cancelStop=xyz(await stable(p))
  await cdp.detach()
  await share(p,log)
  await finish(p,log,initial)
}
async function main(){
  const browser=await launch()
  try{
    report.browser=browser.version()
    await desktop(browser)
    await mobile(browser,390,844)
    await mobile(browser,844,390)
    await desktop(browser,true)
    assert.deepEqual(report.errors,[])
    assert.equal(report.htmlSha256,digest(fs.readFileSync(html)),'验收期间网页文件发生变更')
    await thumbnailSheet(shots,path.join(out,'overview.jpg'),2,490,310)
    report.passed=true
    console.log('PASS',report.profiles.length,'offline profiles',shots.length,'views')
  }catch(e){
    report.errors.push(String(e))
    throw e
  }finally{
    save(path.join(out,'report.json'),report)
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
