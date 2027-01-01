// Chrome/Chromium. Run from the project root. The server serves only dist/index.html.
const {assert,fs,path,os,root,save,dir,sharp,launch,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {geometry,r}=require('./frames.cjs')
const {pathToFileURL}=require('node:url')
const {createServer}=require('node:http')
const views=require('../views.json')
const quick=process.argv.includes('--quick')
const out=dir(process.env.QA_OUT||(quick?'inspection/smoke':'inspection/browser'))
const html=path.join(root,'dist/index.html'), bytes=fs.readFileSync(html)
const fileURL=pathToFileURL(html).href
const payload=bytes.toString('utf8').match(/<script[^>]+id="data"[^>]*>([\s\S]*?)<\/script>/)[1].trim()
const modelBytes=Buffer.from(payload,'base64')
const report={
  platform:os.platform()+' '+os.release(),cpu:os.cpus()[0].model,node:process.version,
  htmlSha256:digest(bytes),modelSha256:digest(modelBytes),htmlBytes:bytes.length,headless:true,started:new Date().toISOString(),
  profiles:[],errors:[],localRequests:[],quick
}
const server=createServer((req,res)=>{
  report.localRequests.push(req.url)
  if(['/yuhuai/','/yuchu/','/yuhuai/index.html','/yuchu/index.html'].includes(req.url)){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    res.end(bytes)
  } else {
    res.writeHead(req.url==='/favicon.ico'?204:404)
    res.end()
  }
})
const state=p=>p.evaluate(()=>window.yh.state())
const code=p=>p.evaluate(()=>window.yh.shareCode())
const ready=async p=>{
  await p.waitForFunction(()=>window.yh?.state().ready===true,null,{timeout:20000})
  const s=await state(p)
  assert(s.frames>0)
  return s
}
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
async function atView(p,i) {
  await p.waitForFunction(({i,v})=>{
    const s=window.yh.state()
    return s.loc===i&&!s.top&&s.o.projection===v.projection&&s.o.d===v.d&&
      ['x','y','z','w','h','a','e'].every(k=>Math.abs(s.o[k]-v[k])<.002)
  },{i,v:views[i]},{timeout:8000})
  await settle(p)
  if(i===0){
    const s=await state(p)
    assert(s.dragPan&&s.locked,'全景应默认平移，切到旋转时绕选定目标转动')
    assert(s.o.projection==='perspective'&&s.o.d>0)
  }
}
// Project equal lengths along the two screen axes and at two depths.
// This catches stretching as well as an accidental orthographic overview.
async function projectionTest(p,plan=false){
  const m=await p.evaluate(()=>{
    const c=cameraCSS(),[X,Y,Z]=c.b
    const line=(axis,depth)=>{
      const [a,b]=[-5,5].map(s=>ModelViewer.pt(c,c.t.map((v,i)=>v+s*axis[i]+depth*Z[i])))
      return Math.hypot(a[0]-b[0],a[1]-b[1])
    }
    const canvas=document.getElementById('land')
    const box=canvas.getBoundingClientRect()
    return {projection:yh.state().o.projection,d:c.d,
      canvasAspectRatio:(canvas.width/canvas.height)/(box.width/box.height),
      axisRatio:line(X,0)/line(Y,0),nearRatio:line(X,c.d?c.d*.2:10)/line(X,0)}
  })
  assert.equal(m.projection,plan?'orthographic':'perspective')
  assert(plan?m.d===0:m.d>0)
  assert(Math.abs(m.canvasAspectRatio-1)<.003,'画布与视口比例不一致')
  assert(Math.abs(m.axisRatio-1)<1e-6,'镜头在两个方向的放大率不一致')
  assert(Math.abs(m.nearRatio-(plan?1:1.25))<1e-6,'近远投影关系不符')
  return m
}
async function open(p,url) {
  const start=Date.now()
  await p.goto(url)
  const s=await ready(p)
  const ms=Date.now()-start
  assert.equal(await p.locator('.mark h1').textContent(),'聿初')
  assert.equal(await p.locator('.mark svg').count(),0)
  assert.equal(await p.title(),'聿初｜汕头市聿怀初级中学三维校园漫游')
  assert.equal(await p.locator('#locs button').count(),views.length)
  assert.equal(await p.locator('dialog[open]').count(),0)
  return {ms,s}
}
async function shot(p,log,name) {
  const file=log.id+'-'+name+'.jpg'
  const b=await p.screenshot({path:path.join(out,file),type:'jpeg',quality:91,scale:'css'})
  const reduced=await sharp(b).resize(200,128,{fit:'fill'}).png().toBuffer()
  assert((await sharp(reduced).stats()).entropy>3)
  log.screenshots.push(file)
  return digest(b)
}
async function newPage(browser,id,width,height,mobile,offline,disableGl=false) {
  const p=await browser.newPage({
    viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?3:1,
    reducedMotion:'reduce',offline,locale:'zh-CN'
  })
  p.setDefaultTimeout(6000)
  const log={id,width,height,dpr:mobile?3:1,touchEmulation:mobile,offline,disableGl,requests:[],screenshots:[]}
  report.profiles.push(log)
  p.on('pageerror',err=>{report.errors.push(String(err));console.warn(err)})
  p.on('console',msg=>{if(msg.type()==='error') report.errors.push(msg.text().slice(0,240))})
  p.on('request',r=>{
    const u=new URL(r.url())
    if(['blob:','data:'].includes(u.protocol))return
    log.requests.push(u.protocol==='file:'?'file:///…/index.html':u.pathname)
    if((offline&&u.protocol!=='file:')||(!offline&&u.origin!==report.origin)) report.errors.push('Unexpected resource '+u.origin)
  })
  if(disableGl) await p.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return String(type).includes('webgl')?null:orig.call(this,type,...args)
    }
  })
  // Keep browser automation out of the user's system clipboard. Record the exact value passed by #share.
  if(!offline) await p.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(value){window.capturedShare=value}}})
  })
  const {ms,s}=await open(p,offline?fileURL:report.origin+'/yuhuai/')
  Object.assign(log,{firstReadyMs:ms,renderer:s.renderer})
  console.log(id,log.renderer,'ready',ms+'ms')
  assert.equal(s.loc,0)
  assert.equal(s.mode,1)
  await atView(p,0)
  log.overview=await projectionTest(p)
  await shot(p,log,'start')
  return {p,log}
}
async function hiddenPins(p){
  if((await state(p)).markers) await p.click('#marks')
  assert.equal((await state(p)).markers,false)
  assert.equal(await p.locator('#pins button:visible').count(),0)
}
async function focusPin(p,log) {
  if(!(await state(p)).markers) await p.click('#marks')
  const pin=p.locator('#pins button:visible').first()
  await pin.waitFor()
  const title=(await pin.innerText()).trim()
  const target=views.findIndex(v=>v.name===title)
  assert(target>0,'无匹配地标 '+title)
  if(log.touchEmulation) await pin.tap()
  else await pin.click()
  await atView(p,target)
  log.pin=title
  await p.click('#home')
  await atView(p,0)
  await hiddenPins(p)
}
async function mapTest(p,log) {
  if(log.touchEmulation) await p.tap('#bird')
  else await p.keyboard.press('m')
  await p.waitForFunction(()=>window.yh.state().top)
  const s=await state(p)
  assert(Math.abs(s.o.e-Math.PI/2)<.001)
  assert(Math.abs(s.o.a)<.001)
  assert(s.dragPan&&!s.locked&&s.o.d===undefined)
  log.plan=await projectionTest(p,true)
  await p.click('#compare')
  await p.waitForFunction(()=>window.yh.state().compare)
  await p.waitForTimeout(350)
  await shot(p,log,'map')
  log.mapCode=await code(p)
  await p.goto(fileURL+log.mapCode)
  await p.reload()
  await ready(p)
  assert.equal(await code(p),log.mapCode)
  const restored=await state(p)
  assert(restored.compare&&restored.top)
  assert(restored.o.d===undefined&&!restored.locked)
  await projectionTest(p,true)
  await p.click('#compare')
  assert.equal((await state(p)).compare,false)
  await p.click('#home')
  await atView(p,0)
}
async function drag(p,x,y,dx,dy,shift=false) {
  if(shift) await p.keyboard.down('Shift')
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x+dx,y+dy,{steps:5});await p.mouse.up()
  if(shift) await p.keyboard.up('Shift')
  await settle(p)
}
async function benchmark(p,log,cdp=null) {
  // The default gesture pans. Explicitly select orbit before timing rotation.
  assert.equal(await p.getAttribute('#pan','aria-pressed'),'true')
  const startPose=(await state(p)).o
  if(cdp){
    const finger=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{id:1,x,y:Math.round(log.height*.46)}]:[]})
    const x=Math.round(log.width*.46)
    await finger('touchStart',x)
    for(let i=1;i<=4;i++)await finger('touchMove',x+8*i)
    await p.waitForTimeout(120) // Lift at rest so Chrome does not suppress the next tap as a fling stop.
    await finger('touchEnd')
  }else await drag(p,600,360,40,18)
  const moved=(await state(p)).o
  assert.equal(moved.a,startPose.a)
  assert(moved.x!==startPose.x||moved.z!==startPose.z)
  await p.click('#home');await atView(p,0)
  if(cdp)await p.tap('#rotate')
  else await p.click('#rotate')
  await p.waitForSelector('#rotate[aria-pressed=true]')
  // Chrome dispatches continuous mouse/touch events. Count app renders, not vsync callbacks.
  const [x,y]=[Math.round(log.width*.46),Math.round(log.height*.46)]
  const touch=(type,xy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:xy?[{id:1,x:xy[0],y:xy[1]}]:[]})
  if(cdp) await touch('touchStart',[x,y])
  else {await p.mouse.move(x,y);await p.mouse.down()}
  const before=await p.evaluate(()=>({time:performance.now(),frames:yh.state().frames,a:yh.state().o.a}))
  let n=0,start=Date.now()
  while(Date.now()-start<(quick?950:3100)){
    const to=[x+Math.round(Math.sin(++n*.105)*log.width*.18),y+Math.round(Math.sin(n*.067)*log.height*.065)]
    if(cdp) await touch('touchMove',to)
    else await p.mouse.move(...to)
  }
  const after=await p.evaluate(()=>({time:performance.now(),frames:yh.state().frames,a:yh.state().o.a}))
  if(cdp) await touch('touchEnd')
  else await p.mouse.up()
  const frames=after.frames-before.frames
  assert(frames>1)
  assert.notEqual(before.a,after.a)
  log.drag={events:n,frames,durationMs:Math.round(after.time-before.time),fps:+(frames*1000/(after.time-before.time)).toFixed(1)}
  console.log(log.id,'drag',log.drag)
  await p.waitForTimeout(320)
  await p.click('#home');await atView(p,0)
}
async function downloadTest(p,log){
  await p.click('#save')
  await p.locator('#photo').waitFor({timeout:15000})
  const src=await p.locator('#photo').getAttribute('src')
  assert(src.startsWith('data:image/png;base64,'))
  const png=Buffer.from(src.split(',')[1],'base64')
  const {width,height}=await sharp(png).metadata()
  assert(width>=1000&&height>=900)
  const download=p.waitForEvent('download')
  await p.click('#download')
  const d=await download
  assert(d.suggestedFilename().startsWith('聿初_'))
  assert(d.suggestedFilename().endsWith('.png'))
  assert.equal(digest(fs.readFileSync(await d.path())),digest(png))
  const s=await state(p)
  const raw=await sharp(png).ensureAlpha().raw().toBuffer()
  const clean=r.render(geometry(modelBytes),s.o,width,height,s.mode,log.width<901||log.height<=560,false,true)
  assert.equal(raw.length,clean.pixels.length)
  let error=0
  for(let i=0;i<raw.length;i++) error+=Math.abs(raw[i]-clean.pixels[i])
  const delta=error/raw.length
  assert(delta<.1,'导出图与纯模型渲染不符')
  log.export={width,height,filename:d.suggestedFilename(),sha256:digest(png),cleanMeanPixelError:+delta.toFixed(5)}
  await sharp(png).resize(980).jpeg({quality:94}).toFile(path.join(out,log.id+'-export.jpg'))
  await p.keyboard.press('Escape')
}
async function desktop(browser) {
  const {p,log}=await newPage(browser,'desktop',1440,900,false,true)
  await focusPin(p,log)
  await benchmark(p,log)
  await drag(p,600,360,80,35,true)
  const shifted=(await state(p)).o
  assert(shifted.x!==views[0].x || shifted.z!==views[0].z)
  await p.mouse.wheel(0,-120)
  await p.waitForFunction(w=>yh.state().o.w<w,shifted.w)
  await p.click('#home');await atView(p,0)
  const hashes=[]
  for(const i of [1,2,3,4,5,6,0,...views.slice(7).map((_,k)=>k+7)]){
    if(i<=6) await p.keyboard.press(String(i))
    else await p.locator('#locs button').nth(i).click()
    await atView(p,i)
    hashes.push(await shot(p,log,'view'+i))
  }
  assert.equal(new Set(hashes).size,views.length)
  for(const i of [6,1,5,2,7,8,9,3,4,0]) await p.keyboard.press(String(i))
  await atView(p,0)
  const times=[]
  for(const i of [0,1,2,3]){
    await p.locator('#time button').nth(i).click()
    assert.equal((await state(p)).mode,i)
    times.push(await shot(p,log,'light'+i))
  }
  assert.equal(new Set(times).size,4)
  await p.locator('#time button').nth(1).click()
  await mapTest(p,log)
  await p.locator('#locs button').nth(7).click();await atView(p,7)
  await downloadTest(p,log)
  await p.click('#share')
  log.offlineCode=await p.inputValue('#linkbox')
  assert.equal(log.offlineCode,await code(p))
  assert(log.offlineCode.startsWith('#yh/'))
  await p.keyboard.press('Escape')
  await p.goto(fileURL+log.offlineCode)
  await p.reload()
  await ready(p)
  assert.equal(await code(p),log.offlineCode)
  await p.close()
}
async function touchTests(browser,landscape) {
  const id=landscape?'landscape':'portrait'
  const {p,log}=await newPage(browser,id,landscape?844:390,landscape?390:844,true,true)
  const client=await p.context().newCDPSession(p)
  await focusPin(p,log)
  await benchmark(p,log,client)
  const [x,y]=[Math.round(log.width*.45),Math.round(log.height*.46)]
  const gesture=(type,d,move)=>client.send('Input.dispatchTouchEvent',{
    type,touchPoints:d?[{x:x+move-d,y,id:1},{x:x+move+d,y,id:2}]:[]
  })
  const before=(await state(p)).o
  await gesture('touchStart',36,0)
  for(let i=1;i<=6;i++) await gesture('touchMove',36+i*6,i*4)
  await gesture('touchEnd')
  await settle(p)
  const after=(await state(p)).o
  assert(after.w<before.w && (before.x!==after.x||before.z!==after.z))
  log.pinch={before:[before.x,before.z,before.w],after:[after.x,after.z,after.w]}
  await p.tap('#home');await atView(p,0)
  for (const i of [7,2,4,8,5]) {
    await p.locator('#locs button').nth(i).tap()
    await atView(p,i)
    await shot(p,log,'view'+i)
  }
  await mapTest(p,log)
  if(!landscape) await downloadTest(p,log)
  await p.tap('#tour')
  await p.waitForFunction(()=>yh.state().tour)
  await p.waitForTimeout(550)
  await gesture('touchStart',40,0)
  await gesture('touchMove',55,20)
  await gesture('touchEnd')
  const interrupted=await state(p)
  assert(!interrupted.tour&&!interrupted.paused)
  log.touchInterrupted=true
  await p.tap('#home')
  await atView(p,0)
  await p.close()
}
async function online(browser){
  const {p,log}=await newPage(browser,'subpath',1280,800,false,false)
  await hiddenPins(p)
  await p.locator('#locs button').nth(8).click();await atView(p,8)
  await p.locator('#time button').nth(2).click()
  await drag(p,520,350,25,12)
  await p.click('#share')
  const url=await p.evaluate(()=>window.capturedShare||document.querySelector('#linkbox')?.value)
  assert.equal(url,report.origin+'/yuhuai/'+await code(p))
  log.shared=url
  await p.goto(url)
  await p.reload()
  await ready(p)
  assert.equal(await code(p),new URL(url).hash)
  assert.equal((await state(p)).mode,2)
  assert.equal((await state(p)).loc,8)
  await shot(p,log,'restore')
  await p.goto(report.origin+'/yuhuai/#yh/1,2,0,9.6,35.9,0.001,0.02,42.6,20')
  await p.waitForFunction(()=>yh.state().loc===1&&yh.state().mode===2)
  log.legacyCode=await code(p)
  await p.goto(report.origin+'/yuhuai/#yh/999,3,Infinity,0,0,0,0,0,0')
  await p.waitForFunction(()=>yh.state().loc===0)
  await atView(p,0)
  assert((await state(p)).o.w>0)
  log.invalidHashRecovered=true
  // Saved orthographic overview links must keep their original camera.
  const old='#yh/0,1,-1.5,5,-12.5,-0.655,0.89,199,164,0,0,0,1'
  await p.goto(report.origin+'/yuchu/'+old)
  await ready(p)
  assert.equal(await code(p),old)
  const prior=await state(p)
  assert(!prior.top&&!prior.locked&&prior.o.projection==='orthographic')
  log.previousOverview=old
  await p.keyboard.press('0')
  await atView(p,0)
  const high='#yh/0,1,-4.24419,1.67,41.56214,-0.91856,0.38795,86.28025,48.57259,58.20232,0,0,0'
  await p.goto(report.origin+'/yuchu/'+high)
  await ready(p)
  await p.reload()
  await ready(p)
  assert.equal(await code(p),high)
  await p.click('#share')
  log.subpathShare=await p.evaluate(()=>window.capturedShare||document.querySelector('#linkbox')?.value)
  assert.equal(log.subpathShare,report.origin+'/yuchu/'+high)
  await shot(p,log,'crossroads')
  log.oblique=await code(p)
  await p.close()
}
async function tour(browser){
  const {p,log}=await newPage(browser,'tour',1280,800,false,true)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.reload();await ready(p)
  await p.click('#tour')
  await p.waitForFunction(()=>yh.state().tour)
  await p.waitForTimeout(1150)
  await p.click('#tour')
  const paused=await state(p)
  assert(paused.paused&&!paused.tour)
  await p.waitForTimeout(550)
  assert.deepEqual((await state(p)).o,paused.o)
  await p.click('#tour')
  await p.waitForFunction(()=>yh.state().tour)
  await p.waitForTimeout(620)
  const previous=(await state(p)).o.a
  await drag(p,490,340,96,20)
  const acquired=await state(p)
  assert(!acquired.tour && previous!==acquired.o.a)
  await p.waitForTimeout(500)
  assert.deepEqual((await state(p)).o,acquired.o)
  log.interrupted=true
  await p.click('#home')
  await atView(p,0)
  if(!quick){
    const start=Date.now()
    await p.click('#tour')
    await p.waitForFunction(()=>yh.state().tour)
    log.timeline=[]
    while(Date.now()-start<75000) {
      const s=await state(p)
      if(!s.tour) break
      if(s.loc===0)assert(s.o.projection==='perspective'&&s.o.d>0&&s.dragPan&&s.locked)
      if(log.timeline.at(-1)?.view!==s.loc){
        log.timeline.push({view:s.loc,name:views[s.loc].name,ms:Date.now()-start})
        console.log('tour',log.timeline.at(-1))
      }
      const point=log.timeline.at(-1)
      if(!point.sample && Date.now()-start-point.ms>2850){
        point.sample={elapsedMs:Math.round(s.elapsed),camera:s.o}
        await shot(p,log,'stop'+s.loc)
      }
      await p.waitForTimeout(420)
    }
    log.tourDurationMs=Date.now()-start
    assert(log.tourDurationMs>=50000&&log.tourDurationMs<72000)
    assert.deepEqual(log.timeline.map(t=>t.view),[7,2,4,8,3,9,5,6,0])
    await atView(p,0)
    assert.equal((await state(p)).tour,false)
    log.finalOverview=await projectionTest(p)
    assert.deepEqual(log.finalOverview,log.overview)
  }
  await p.close()
}
async function cpu(browser){
  const {p,log}=await newPage(browser,'cpu',1024,720,false,true,true)
  await hiddenPins(p)
  await p.locator('#locs button').nth(7).click();await atView(p,7)
  await shot(p,log,'gate')
  await p.locator('#locs button').nth(8).click();await atView(p,8)
  await shot(p,log,'atrium')
  await p.close()
}
async function main(){
  const browser=await launch()
  try {
    await new Promise(done=>server.listen(0,'127.0.0.1',done))
    report.origin='http://127.0.0.1:'+server.address().port
    report.chromium=browser.version()
    await desktop(browser)
    await touchTests(browser,false)
    await touchTests(browser,true)
    await online(browser)
    await cpu(browser)
    await tour(browser)
    assert.deepEqual(report.errors,[])
    assert(report.localRequests.filter(url=>url==='/yuhuai/').length>=2)
    assert(report.localRequests.filter(url=>url==='/yuchu/').length>=2)
    assert(report.localRequests.every(url=>['/yuhuai/','/yuchu/','/favicon.ico'].includes(url)))
    const images=report.profiles.flatMap(pr=>pr.screenshots).map(file=>path.join(out,file))
    await thumbnailSheet(images,path.join(out,'overview.jpg'),4,368,230)
    assert.equal(digest(fs.readFileSync(html)),report.htmlSha256,'测试期间网页被更新，需重新测试')
    console.log('PASS',report.profiles.length,'profiles,',images.length,'screenshots')
    report.passed=true
  } catch(e) {
    report.errors.push(String(e))
    for(const c of browser.contexts()) for (const p of c.pages()) if(!p.isClosed()){
      await p.screenshot({path:path.join(out,'failure.jpg')}).catch(()=>{})
      console.log(await state(p).catch(()=>null))
    }
    throw e
  } finally {
    report.completed=new Date().toISOString()
    save(path.join(out,'report.json'),report)
    server.close();await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
