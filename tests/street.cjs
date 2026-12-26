// Test the actual offline document. The rail is an elevated camera route,
// not a model of where a pedestrian can walk.
const {assert,fs,path,root,save,dir,launch,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const html=path.join(root,'dist/index.html'),url=pathToFileURL(html).href
const out=dir(process.env.QA_OUT||'inspection/street')
const report={htmlSha256:digest(fs.readFileSync(html)),profiles:[],errors:[]}
const shots=[]
const state=p=>p.evaluate(()=>yh.state())
const code=p=>p.evaluate(()=>yh.shareCode())
const eye=p=>p.evaluate(()=>cameraCSS().eye)

async function clearance(p){
  // The distance to a triangle's enclosing box never overstates clearance.
  // Check every possible slider tick, including those skipped by animations.
  const result=await p.evaluate(()=>{
    const eyes=Array.from({length:1001},(_,i)=>viewer.cam(streetView(i),960,700).eye)
    let min=Infinity,index,group,step=0
    for(let j=1;j<eyes.length;j++){
      const [x,y,z]=eyes[j],b=eyes[j-1]
      step=Math.max(step,Math.hypot(x-b[0],y-b[1],z-b[2]))
    }
    const p=g.p
    for(let i=0;i<p.length;i+=9){
      const l=Math.min(p[i],p[i+3],p[i+6]),r=Math.max(p[i],p[i+3],p[i+6])
      const b=Math.min(p[i+1],p[i+4],p[i+7]),t=Math.max(p[i+1],p[i+4],p[i+7])
      const n=Math.min(p[i+2],p[i+5],p[i+8]),f=Math.max(p[i+2],p[i+5],p[i+8])
      if(t<7.5-Math.sqrt(min)||b>13.9+Math.sqrt(min))continue
      for(let k=0;k<eyes.length;k++){
        const q=eyes[k]
        const dx=Math.max(0,l-q[0],q[0]-r),dz=Math.max(0,n-q[2],q[2]-f)
        if(dx*dx+dz*dz>=min)continue
        const dy=Math.max(0,b-q[1],q[1]-t),sq=dx*dx+dy*dy+dz*dz
        if(sq<min){min=sq;index=k;group=g.names[g.part[i/9]]}
      }
    }
    return {ticks:eyes.length,maxStep:step,near:viewer.NEAR,minBoxDistance:Math.sqrt(min),index,group}
  })
  assert(result.minBoxDistance>result.maxStep+result.near,'相机过近或进入模型')
  return result
}

async function drag(p,touch,x,y,X,Y){
  const session=touch&&await p.context().newCDPSession(p)
  const send=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:1}]})
  if(touch)await send('touchStart',x,y)
  else {await p.mouse.move(x,y);await p.mouse.down()}
  for(let i=1;i<=9;i++){
    const a=x+(X-x)*i/9,b=y+(Y-y)*i/9
    if(touch)await send('touchMove',a,b)
    else await p.mouse.move(a,b)
  }
  if(touch){await send('touchEnd');await session.detach()}
  else await p.mouse.up()
  await p.waitForTimeout(240)
}
async function profile(browser,id,width,height,touch=false,cpu=false){
  const src=url+(cpu?'?cpu':'')
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,isMobile:touch,
    reducedMotion:touch||cpu?'reduce':'no-preference',deviceScaleFactor:touch?2:1})
  p.on('pageerror',e=>report.errors.push(String(e)))
  const hit=q=>touch?q.tap():q.click()
  await p.goto(src)
  await p.waitForFunction(()=>window.yh?.state().ready)
  const log={id,width,height,touch,renderer:(await state(p)).renderer,stations:[]}
  report.profiles.push(log)
  if(id==='desktop')report.clearance=await clearance(p)
  const initial=await code(p)
  await hit(p.locator('#street'))
  await p.waitForFunction(()=>yh.state().street===0)
  assert.equal((await state(p)).street,0)
  assert(!await p.locator('#dock').isVisible())
  const stops=p.locator('#walkStops button')
  assert.equal(await stops.count(),6)
  for(let i=0;i<6;i++){
    const q=stops.nth(i),title=await q.textContent()
    if(i)await hit(q)
    if(i===1&&id==='desktop'&&log.renderer==='WebGL2')
      await p.waitForFunction(()=>yh.state().street>0&&yh.state().street<200)
    await p.waitForFunction(t=>yh.state().street===t,i*200)
    await p.waitForTimeout(95)
    assert.equal(await q.getAttribute('aria-current'),'true')
    const file=id+'-'+i+'.jpg'
    const bytes=await p.screenshot({type:'jpeg',quality:90,scale:'css',path:path.join(out,file)})
    shots.push(bytes)
    log.stations.push({title,file,eye:await eye(p),sha256:digest(bytes)})
  }
  assert.equal(new Set(log.stations.map(s=>s.sha256)).size,6)
  const box=await p.locator('#walkRange').boundingBox()
  const y=box.y+box.height/2
  await drag(p,touch,box.x+box.width-9,y,box.x+box.width*.43,y)
  const before=await state(p),center=await eye(p)
  log.dragTick=before.street
  assert(before.street>395&&before.street<465)
  await drag(p,touch,width*.45,height*.48,width*.61,height*.52)
  const after=await state(p),now=await eye(p)
  assert.equal(after.street,before.street)
  assert.notEqual(after.o.a,before.o.a)
  assert(now.every((v,i)=>Math.abs(v-center[i])<1e-6))
  // Avoid a synthesized touch click while Chromium settles the preceding
  // CDP drag. The entry, stop, slider and exit tests use native touch.
  await p.click('#share')
  await p.waitForSelector('#export[open]')
  const shared=await p.inputValue('#linkbox')
  assert.equal(shared,await code(p))
  assert(shared.startsWith('#yh/j,'))
  log.share=shared
  await p.keyboard.press('Escape')
  await p.waitForSelector('#export[open]',{state:'hidden'})
  if(touch)await hit(p.locator('#walkExit'))
  else await p.keyboard.press('Escape')
  await p.waitForFunction(()=>yh.state().street===null)
  assert.equal(await code(p),initial)
  await p.keyboard.press('b')
  await p.keyboard.press('m')
  await hit(p.locator('#compare'))
  await p.waitForFunction(()=>yh.state().compare)
  const plan=await code(p)
  await p.keyboard.press('j')
  assert((await state(p)).district)
  await p.keyboard.press('ArrowRight')
  assert.equal((await state(p)).street,5)
  await p.keyboard.press('j')
  assert.equal(await code(p),plan)
  assert.equal((await state(p)).district,false)
  await p.keyboard.press('m')
  assert.equal(await code(p),initial)
  await p.goto(src+shared)
  await p.reload()
  await p.waitForFunction(()=>window.yh?.state().ready)
  assert.equal(await code(p),shared)
  assert.equal((await state(p)).street,before.street)
  await p.keyboard.press('0')
  assert.equal(await code(p),initial)
  await p.goto(src+'#yh/j,1001,1,0,0,25')
  await p.waitForFunction(()=>yh.state().street===null)
  assert.equal(await code(p),initial)
  await p.close()
  console.log('PASS',id,log.renderer,log.dragTick,shared)
}
async function main(){
  const browser=await launch()
  try{
    report.browser=browser.version()
    await profile(browser,'desktop',1366,768)
    await profile(browser,'portrait',390,844,true)
    await profile(browser,'landscape',844,390,true)
    await profile(browser,'software',960,720,false,true)
    assert.deepEqual(report.errors,[])
    await thumbnailSheet(shots,path.join(out,'overview.jpg'),3,420,275)
    assert.equal(report.htmlSha256,digest(fs.readFileSync(html)))
    report.passed=true
    console.log('PASS',shots.length,'views',report.clearance)
  }finally{
    save(path.join(out,'report.json'),report)
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
