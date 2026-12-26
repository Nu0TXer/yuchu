// Optional last step after publishing. No account, cookies or external content.
const {fs,path,root,assert,launch,save,dir}=require('./util.cjs')
const {digest}=require('./model.cjs')
const overview=require('../views.json')[0]
const address='https://nu0txer.github.io/yuchu/'
const html=fs.readFileSync(path.join(root,'dist/index.html'))
const report={url:address,htmlSha256:digest(html),bytes:html.length,errors:[],views:[]}
async function test(){
  const browser=await launch()
  try{
    const out=dir('inspection/online')
    report.browser=browser.version()
    const tab=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
    tab.on('pageerror',e=>report.errors.push(e.message))
    await tab.route('**/*',route=>{
      const url=route.request().url().split('#')[0]
      if(url===address){
        // Route the unmodified GET response through Playwright so that the
        // 16 MB document is read before Chromium evicts it from its cache.
        return route.fetch({timeout:145000,maxRedirects:0}).then(async response=>{
          const bytes=await response.body()
          const encoded=bytes.toString('utf8').match(/<script id="data" type="text\/plain">([A-Za-z0-9+/=]+)<\/script>/)
          report.embeddedSha256=encoded&&digest(Buffer.from(encoded[1],'base64'))
          report.received=bytes.length
          report.receivedSha256=digest(bytes)
          await route.fulfill({response})
        }).catch(error=>{report.errors.push(error.message);return route.abort()})
      }
      if(url.startsWith('https:')||url.startsWith('http:'))report.errors.push('external request '+url)
      return route.abort()
    })
    const response=await tab.goto(address,{waitUntil:'domcontentloaded',timeout:150000})
    report.status=response.status()
    assert.equal(report.status,200)
    assert.equal(report.received,html.length)
    console.log(report.status,report.received,report.receivedSha256)
    assert.equal(report.receivedSha256,report.htmlSha256,'Published page differs from dist')
    const checkModel=async()=>{
      assert.equal(report.embeddedSha256,digest(fs.readFileSync(path.join(root,'yuhuai.glb'))))
      await tab.waitForFunction(()=>window.yh?.state().ready)
      assert.equal(await tab.evaluate(()=>g.size/3),require('./expected.json').triangles)
    }
    await checkModel()
    await tab.waitForFunction(()=>window.yh?.state().ready)
    const state=()=>tab.evaluate(()=>yh.state())
    const shake=async()=>{
      const {cx,cy}=await tab.evaluate(()=>cameraCSS())
      await tab.mouse.move(cx,cy);await tab.mouse.down()
      await tab.mouse.move(cx+92,cy-40,{steps:10});await tab.mouse.up()
      await tab.waitForTimeout(280)
    }
    const shot=async(file)=>{
      await tab.waitForTimeout(370)
      await tab.screenshot({type:'jpeg',quality:90,path:path.join(out,file)})
      const {o,mode,renderer,dragPan,locked,district}=await state()
      report.views.push({file,o,mode,renderer,dragPan,locked,district})
    }
    const initial=await state()
    assert(initial.dragPan&&initial.district&&initial.loc===0)
    assert(initial.locked&&initial.o.projection==='perspective'&&initial.o.d>0)
    for(const k of ['x','y','z','w','h','d','a','e'])assert.equal(initial.o[k],overview[k])
    assert.equal(await tab.title(),'聿初 · 汕头市聿怀初级中学')
    await shot('start.jpg')
    await tab.click('#street')
    await tab.waitForFunction(()=>yh.state().street===0)
    report.streetStops=[]
    for(let i=0;i<6;i++){
      const stop=tab.locator('#walkStops button').nth(i)
      await stop.click()
      await tab.waitForFunction(n=>yh.state().street===n,200*i)
      const code=await tab.evaluate(()=>yh.shareCode())
      assert(code.startsWith('#yh/j,'+200*i+','))
      report.streetStops.push({name:await stop.innerText(),code})
      if(i===2)await shot('chunjiang.jpg')
    }
    await tab.keyboard.press('Escape')
    assert.deepEqual((await state()).o,initial.o)
    await tab.click('#marks')
    await shake()
    const moved=await state()
    assert(Math.abs(moved.o.x-initial.o.x)+Math.abs(moved.o.z-initial.o.z)>1)
    assert.equal(moved.o.a,initial.o.a)
    await tab.keyboard.press('m')
    await tab.waitForFunction(()=>yh.state().top)
    const top=await state()
    assert(top.o.projection==='orthographic'&&!top.o.d&&!top.locked)
    await shot('plan.jpg')
    await tab.keyboard.press('m')
    await tab.waitForFunction(()=>!yh.state().top)
    const back=await state()
    assert.deepEqual(back.o,moved.o)
    assert(back.dragPan&&back.locked)
    report.restoredPerspective=true
    await tab.keyboard.press('m')
    await tab.waitForFunction(()=>yh.state().top)
    const [x,y]=await tab.evaluate(()=>ModelViewer.pt(cameraCSS(),[13.15,1.68,-38.78]))
    await tab.mouse.dblclick(x,y)
    await tab.waitForTimeout(240)
    const aim=(await state()).o
    assert(Math.abs(aim.x-13.15)<.5&&Math.abs(aim.z+38.78)<.5)
    await tab.click('#rotate')
    await shake()
    const rotated=(await state()).o
    assert.notEqual(aim.a,rotated.a)
    assert.deepEqual([aim.x,aim.y,aim.z],[rotated.x,rotated.y,rotated.z])
    await tab.click('#district')
    assert.equal((await state()).district,false)
    await shot('field.jpg')
    await tab.keyboard.press('b')
    await tab.keyboard.press('p')
    assert((await state()).district&&(await state()).dragPan)
    const hash=await tab.evaluate(()=>yh.shareCode())
    await tab.goto(address+hash)
    const reload=await tab.reload({waitUntil:'domcontentloaded',timeout:150000})
    assert.equal(reload.status(),200)
    assert.equal(report.receivedSha256,report.htmlSha256)
    await checkModel()
    await tab.waitForFunction(()=>window.yh?.state().ready)
    assert.equal(await tab.evaluate(()=>yh.shareCode()),hash)
    report.link=address+hash
    await shot('restored.jpg')
    const streetCode=report.streetStops[2].code
    await tab.goto(address+streetCode)
    await tab.waitForFunction(()=>yh.state().street===400)
    assert.equal(await tab.evaluate(()=>yh.shareCode()),streetCode)
    report.streetLink=address+streetCode
    await tab.keyboard.press('Escape')
    await tab.click('#foot')
    const entry=await state()
    assert(entry.o.foot&&entry.foot.z>42&&entry.foot.z<49)
    report.walkLink=address+await tab.evaluate(()=>yh.shareCode())
    await shot('walk.jpg')
    await tab.keyboard.down('w')
    await tab.waitForFunction(()=>yh.state().foot.z<33)
    await tab.keyboard.up('w')
    const inside=(await state()).foot
    assert.equal(inside.x,entry.foot.x)
    assert(inside.z>30&&inside.y-entry.foot.y>.055&&inside.y-entry.foot.y<.12)
    await shot('forecourt.jpg')
    const insideCode=await tab.evaluate(()=>yh.shareCode())
    await tab.keyboard.down('a')
    await tab.waitForFunction(()=>yh.state().foot.x< -3.17)
    await tab.keyboard.up('a')
    await tab.keyboard.down('s')
    await tab.waitForFunction(()=>yh.state().foot.z>35)
    await tab.waitForTimeout(950)
    await tab.keyboard.up('s')
    const pillar=(await state()).foot
    assert(pillar.z<36,'Passed through the gate pier')
    await tab.click('#footReset')
    assert.deepEqual((await state()).foot,entry.foot)
    await tab.click('#footExit')
    assert.deepEqual((await state()).o,initial.o)
    await tab.goto(address+insideCode)
    await tab.waitForFunction(()=>!!yh.state().foot)
    assert.deepEqual((await state()).foot,inside)
    report.walk={street:entry.foot,inside,pillar,link:address+insideCode}
    console.log('PASS first-person entrance, rise, collision, reset and share',report.walkLink)
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
      deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'})
    mobile.on('pageerror',e=>report.errors.push(e.message))
    const responseMobile=await mobile.goto(report.walkLink,{waitUntil:'domcontentloaded',timeout:150000})
    assert.equal(responseMobile.status(),200)
    await mobile.waitForFunction(()=>yh.state().ready&&yh.state().foot)
    const pos=()=>mobile.evaluate(()=>yh.state().foot)
    assert.deepEqual(await pos(),entry.foot)
    const stick=await mobile.locator('#stick').boundingBox()
    assert(stick.width>=70)
    const touch=await mobile.context().newCDPSession(mobile)
    const push=(type,offset)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:offset==null?[]:[
      {id:1,x:stick.x+stick.width/2,y:stick.y+stick.height*(.5-offset)}]})
    await push('touchStart',0)
    await push('touchMove',.42)
    await mobile.waitForFunction(()=>yh.state().foot.z<32.5)
    await push('touchEnd')
    const stopped=await pos()
    assert(stopped.z>29&&stopped.y>entry.foot.y+.055)
    await mobile.waitForTimeout(320)
    assert.deepEqual(await pos(),stopped)
    await mobile.screenshot({type:'jpeg',quality:92,path:path.join(out,'joystick.jpg')})
    await mobile.tap('#footExit')
    assert.equal(await pos(),null)
    report.walk.touch={width:390,height:844,stopped}
    console.log('PASS public walk link and emulated touch controls',stopped)
    assert.deepEqual(report.errors,[])
    report.completed=new Date().toISOString()
    report.passed=true
    save(path.join(out,'report.json'),report)
    console.log('PASS HTTPS, byte identity, perspective, orthographic, return, pan, focus, orbit, district and reload',report.link)
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
