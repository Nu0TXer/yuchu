// Exercise the generated offline page in Chromium with real mouse and CDP touch
// events. Reproject fixed points from model space to measure drift in CSS pixels.
const {assert,fs,path,root,save,dir,launch,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const html=path.join(root,'dist/index.html'),url=pathToFileURL(html).href
const out=dir(process.env.QA_OUT||'inspection/navigation')
const report={htmlSha256:digest(fs.readFileSync(html)),profiles:[],errors:[]}
const screenshots=[]
const state=p=>p.evaluate(()=>yh.state())
const code=p=>p.evaluate(()=>yh.shareCode())
const pose=async p=>(await state(p)).o
const project=(p,point)=>p.evaluate(point=>ModelViewer.pt(cameraCSS(),point).slice(0,2),point)
const camera=p=>p.evaluate(()=>cameraCSS())
const point=o=>[o.x,o.y,o.z]
const close=(actual,expected,tolerance=.001)=>assert(Math.abs(actual-expected)<tolerance,actual+' ≠ '+expected)
const error=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
// A perspective drag follows the surface actually under the pointer. A
// target behind a parapet or tree need not be at the visible surface depth.
async function anchor(p,x,y){
  const {hit,screen}=await p.evaluate(([x,y])=>{
    // Use one camera snapshot for both operations, even on slow CPU frames.
    const c=cameraCSS(),hit=pick(c,x,y)
    return {hit,screen:hit&&ModelViewer.pt(c,[hit.x,hit.y,hit.z]).slice(0,2)}
  },[x,y])
  assert(hit&&hit.depth>0,'手势起点未落在模型上')
  const world=point(hit)
  assert(error(screen,[x,y])<.01,'拾取点和投影不一致')
  return world
}
async function overview(p){
  const s=await state(p)
  assert.equal(s.loc,0)
  assert(!s.top&&s.dragPan&&s.locked,'全景应平移且可绕目标旋转')
  assert.equal(s.o.projection,'perspective')
  assert(s.o.d>0)
  const ratio=await p.evaluate(()=>{
    const c=cameraCSS()
    const span=d=>{
      const q=c.t.map((v,i)=>v+c.b[2][i]*d+c.b[0][i]*3)
      return ModelViewer.pt(c,q)[0]-c.cx
    }
    return span(c.d/2)/span(0)
  })
  close(ratio,2)
  return ratio
}
async function plan(p){
  const s=await state(p)
  assert(s.top&&s.dragPan&&!s.locked)
  assert.equal(s.o.projection,'orthographic')
  assert(!s.o.d)
  const c=await camera(p)
  assert.equal(c.d,0)
  close(s.o.e,Math.PI/2)
  close(s.o.a,0)
  const [base,east,south,above]=await Promise.all([[0,2,0],[10,2,0],[0,2,10],[0,20,0]].map(pt=>project(p,pt)))
  close(error(base,above),0)
  assert(east[0]>base[0]&&south[1]>base[1])
  const ratio=error(east,base)/error(south,base)
  close(ratio,1)
  return ratio
}
async function shot(p,file){
  await p.waitForTimeout(230)
  const dest=path.join(out,file+'.jpg')
  await p.screenshot({path:dest,scale:'css',quality:92})
  screenshots.push(dest)
}
async function open(browser,id,width,height,mobile=false,cpu=false){
  const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    offline:true,reducedMotion:'reduce',deviceScaleFactor:mobile?2:1})
  p.on('pageerror',e=>report.errors.push(String(e)))
  await p.goto(url+(cpu?'?cpu':''))
  await p.waitForFunction(()=>window.yh?.state().ready)
  const s=await state(p)
  assert(s.district)
  if(cpu)assert.equal(s.renderer,'CPU')
  const log={id,width,height,renderer:s.renderer,perspectiveRatio:await overview(p)}
  report.profiles.push(log)
  // Start a drag on top of a landmark. The pin must pass the gesture
  // through to navigation instead of jumping to a preset view.
  const box=await p.locator('#pins button:visible').first().boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  if(mobile){
    const cdp=await p.context().newCDPSession(p)
    const send=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dx===undefined?[]:[{id:1,x:x+dx,y}]})
    await send('touchStart',0);await send('touchMove',-32);await send('touchEnd')
  }else{
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-32,y,{steps:3});await p.mouse.up()
  }
  assert.equal((await state(p)).loc,0)
  assert(error(point(s.o),point(await pose(p)))>2)
  await p.click('#home')
  await p.click('#marks')
  return {p,log}
}
async function restore(p){
  const before=await state(p)
  const expected=await code(p)
  await p.goto(p.url().split('#')[0]+expected)
  await p.reload()
  await p.waitForFunction(()=>window.yh?.state().ready)
  assert.equal(await code(p),expected)
  const after=await state(p)
  for(const key of ['loc','top','dragPan','locked','compare','markers','mode'])assert.equal(after[key],before[key],key)
  assert.equal(after.o.projection,before.o.projection)
  return expected
}
async function drag(p,dx,dy,button='left'){
  const c=await camera(p),cx=Math.round(c.cx),cy=Math.round(c.cy)
  await p.mouse.move(cx,cy)
  await p.mouse.down({button})
  await p.mouse.move(cx+dx,cy+dy,{steps:6})
  await p.mouse.up({button})
}
async function district(p,log){
  const info=()=>p.evaluate(()=>({all:g.size,visible:g.visibleSize,campus:g.campusSize}))
  const start=await info()
  assert(start.all>start.campus,'缺少周边街区网格')
  const original=await pose(p)
  const region=async()=>digest(await p.screenshot({clip:{x:120,y:200,width:1040,height:496}}))
  const all=await region()
  await shot(p,log.id+'-all')
  await p.click('#district')
  assert(!(await state(p)).district)
  assert.equal((await info()).visible,start.campus)
  assert.deepEqual(await pose(p),original)
  await shot(p,log.id+'-campus')
  assert.notEqual(await region(),all)
  await p.keyboard.press('b')
  assert((await state(p)).district)
  assert.equal((await info()).visible,start.all)
  log.districtTriangles=(start.all-start.campus)/3
}
async function desktop(browser,cpu){
  const {p,log}=await open(browser,cpu?'cpu':'desktop',1280,820,false,cpu)
  await district(p,log)
  const start=await pose(p)
  const [x,y]=(await project(p,[-9,2,-38])).map(Math.round)
  const track=await anchor(p,x,y)
  await p.mouse.move(x,y)
  for(let i=0;i<4;i++)await p.mouse.wheel(0,-138)
  await p.waitForFunction(()=>!pending)
  await p.waitForTimeout(cpu?850:260)
  await p.waitForFunction(()=>!pending)
  const zoomed=await pose(p)
  assert(zoomed.w<start.w/2)
  log.zoomDriftPx=error(await project(p,track),[x,y])
  assert(log.zoomDriftPx<.8,'滚轮缩放时指针下的目标漂移')
  const c=await camera(p),cx0=Math.round(c.cx),cy0=Math.round(c.cy)
  const held=await anchor(p,cx0,cy0)
  await drag(p,98,71)
  const moved=await pose(p)
  close(moved.a,start.a);close(moved.e,start.e)
  close(moved.y,start.y)
  log.panDriftPx=error(await project(p,held),[cx0+98,cy0+71])
  assert(log.panDriftPx<1,'拖动与场景位移不符')
  await p.keyboard.press('r')
  await drag(p,54,13)
  const turned=await pose(p)
  assert.notEqual(turned.a,moved.a)
  assert.deepEqual(point(turned),point(moved))
  await drag(p,44,1,'right')
  close((await pose(p)).a,turned.a)
  assert(error(point(await pose(p)),point(turned))>1)
  await p.keyboard.press('p')
  const perspective=await pose(p)
  log.overviewCode=await restore(p)
  await overview(p)
  assert(error(point(await pose(p)),point(perspective))<.001)
  await p.keyboard.press('m')
  log.mapScaleRatio=await plan(p)
  const limits=await p.evaluate(()=>g.island)
  await drag(p,0,314)
  await drag(p,0,314)
  const north=await pose(p)
  close(north.z,limits[1]-limits[3])
  for(let n=0;n<3;n++)await drag(p,0,-314)
  const south=await pose(p)
  close(south.z,limits[1]+limits[3])
  log.mapRangeZ=[north.z,south.z]
  await p.keyboard.press('m')
  await overview(p)
  assert.equal(await code(p),log.overviewCode,'俯视返回时应恢复之前的透视全景')
  await p.click('#home')
  const back=(await project(p,[0,12,-68])).map(Math.round)
  const rear=await anchor(p,...back)
  assert(rear[2]<-55,'后楼测试点被前方遮挡')
  await p.mouse.dblclick(...back)
  const focused=await pose(p)
  assert(error(point(focused),rear)<.01)
  assert(focused.w<start.w)
  for(const key of ['d','a','e'])close(focused[key],start[key])
  log.focusCode=await restore(p)
  await overview(p)
  await p.click('#rotate')
  await drag(p,21,-26)
  const rotated=await pose(p)
  assert.notEqual(rotated.a,focused.a)
  assert(error(point(rotated),rear)<.01)
  await p.keyboard.press('m')
  await plan(p)
  await p.keyboard.press('m')
  assert.deepEqual(await pose(p),rotated)
  assert(!(await state(p)).dragPan&&(await state(p)).locked)
  await p.keyboard.press('m')
  const target=[14,0,19]
  await p.mouse.dblclick(...(await project(p,target)).map(Math.round))
  const selected=await pose(p)
  close(selected.x,target[0],.4);close(selected.z,target[2],.4)
  assert(selected.y>0&&selected.w<south.w)
  log.hit=point(selected)
  await p.click('#rotate')
  await drag(p,67,-52)
  assert.deepEqual(point(await pose(p)),point(selected))
  await restore(p)
  assert(!(await state(p)).dragPan)
  await shot(p,log.id+'-recentered')
  await p.keyboard.press('7')
  const eye=(await camera(p)).eye
  const {cx,cy}=await camera(p)
  await p.mouse.dblclick(cx+16,cy-22)
  assert((await state(p)).locked)
  assert(error((await camera(p)).eye,eye)<.001)
  await restore(p)
  const locked=await pose(p)
  await drag(p,35,10)
  assert.notEqual((await pose(p)).a,locked.a)
  assert.deepEqual(point(await pose(p)),point(locked))
  await p.click('#home')
  assert.deepEqual(await pose(p),start)
  await overview(p)
  const legacy='#yh/0,1,-1.5,5,-12.5,-0.655,0.89,199,164,0,0,0,0'
  await p.goto(p.url().split('#')[0]+legacy)
  await p.reload()
  await p.waitForFunction(()=>window.yh?.state().ready)
  assert.equal(await code(p),legacy)
  const old=await state(p)
  assert.equal(old.o.projection,'orthographic')
  assert(!old.locked&&old.dragPan)
  await p.keyboard.press('0')
  await overview(p)
  await p.close()
  console.log(log)
}
async function touch(browser){
  const {p,log}=await open(browser,'portrait',390,844,true)
  const client=await p.context().newCDPSession(p)
  const send=(type,points=[])=>client.send('Input.dispatchTouchEvent',{type,
    touchPoints:points.map(([x,y],i)=>({id:i+1,x,y}))})
  const start=await pose(p)
  const held=await anchor(p,142,388)
  await send('touchStart',[[142,388]])
  for(let i=1;i<=5;i++)await send('touchMove',[[142+i*11,388-i*5]])
  await send('touchEnd')
  const moved=await pose(p)
  assert(error(point(start),point(moved))>1)
  close(start.a,moved.a)
  close(start.y,moved.y)
  log.panDriftPx=error(await project(p,held),[197,363])
  assert(log.panDriftPx<1,'单指滑动偏离所选表面')
  await p.click('#home')
  const [x,y]=(await project(p,[-11,5,-31])).map(Math.round)
  const target=await anchor(p,x,y)
  const pair=i=>[[x-40-i*3,y+2*i],[x+40+i*9,y+2*i]]
  await send('touchStart',pair(0))
  for(let i=1;i<=6;i++)await send('touchMove',pair(i))
  await send('touchEnd')
  await p.waitForTimeout(270)
  const zoomed=await pose(p)
  close(zoomed.w/start.w,40/76,.01)
  log.pinchDriftPx=error(await project(p,target),[x+18,y+12])
  assert(log.pinchDriftPx<1.5,'双指手势未以中点为中心缩放平移')
  await shot(p,'pinch')
  await p.tap('#bird')
  await p.waitForFunction(()=>yh.state().top)
  log.mapScaleRatio=await plan(p)
  await p.tap('#bird')
  await overview(p)
  assert.deepEqual(await pose(p),zoomed)
  await p.tap('#bird')
  await plan(p)
  const [tx,ty]=(await project(p,[10,0,-34])).map(Math.round)
  for(let i=0;i<2;i++){
    await send('touchStart',[[tx,ty]])
    await send('touchEnd')
  }
  const focused=await pose(p)
  close(focused.x,10,.5);close(focused.z,-34,.5)
  assert(focused.w<100)
  await p.tap('#rotate')
  await p.waitForFunction(()=>!yh.state().dragPan)
  await send('touchStart',[[180,340]])
  await send('touchMove',[[234,280]])
  await send('touchEnd')
  assert.notEqual((await pose(p)).a,focused.a)
  assert.deepEqual(point(await pose(p)),point(focused))
  await shot(p,'touch-orbit')
  await p.close()
  console.log(log)
}
async function main(){
  const browser=await launch()
  try{
    report.browser=browser.version()
    await desktop(browser,false)
    await touch(browser)
    await desktop(browser,true)
    await thumbnailSheet(screenshots,path.join(out,'overview.jpg'),2,480,330)
    assert.deepEqual(report.errors,[])
    assert.equal(report.htmlSha256,digest(fs.readFileSync(html)))
    report.passed=true
    console.log('PASS',report.profiles.length,'navigation profiles')
  }catch(e){
    report.errors.push(String(e))
    throw e
  }finally{
    save(path.join(out,'report.json'),report)
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
