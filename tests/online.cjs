// Run with --local against src/serve.py before publishing, or anonymously on Pages.
const {fs,path,root,assert,launch,save,dir,sharp}=require('./util.cjs')
const {digest}=require('./model.cjs')
const overview=require('../views.json')[0]
const canonical='https://nu0txer.github.io/yuchu/'
const local=process.argv.includes('--local')
const address=local?'http://127.0.0.1:8080/yuchu/':canonical
const html=fs.readFileSync(path.join(root,'dist/index.html'))
const report={url:address,htmlSha256:digest(html),bytes:html.length,errors:[],views:[]}

async function preview(browser){
  // Parse just the start of the verified HTTP response as a crawler would.
  // The viewer and its embedded model must not be needed to discover the card.
  const page=await browser.newPage({javaScriptEnabled:false,serviceWorkers:'block'})
  try{
    const head=html.subarray(0,8192).toString('utf8').split('<style>')[0]
    await page.setContent(head+'</head><body></body></html>')
    const meta=key=>page.locator('meta['+(key.startsWith('og:')?'property':'name')+'="'+key+'"]').getAttribute('content',{timeout:2000})
    const title=await page.title(),description=await meta('description')
    const file='yuchu-social-preview.jpg',image=canonical+file,alt=await meta('og:image:alt')
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href',{timeout:2000}),canonical)
    assert.equal(await meta('og:url'),canonical)
    assert.equal(await meta('og:type'),'website')
    assert.equal(await meta('og:locale'),'zh_CN')
    assert.equal(await meta('twitter:card'),'summary_large_image')
    assert(description.includes('聿初') && alt.includes('校园'))
    for(const prefix of ['og','twitter']){
      assert.equal(await meta(prefix+':title'),title)
      assert.equal(await meta(prefix+':description'),description)
      assert.equal(await meta(prefix+':image'),image)
      assert.equal(await meta(prefix+':image:alt'),alt)
    }
    const result=await page.request.get(address+file,{maxRedirects:0,timeout:45000})
    assert.equal(result.status(),200)
    assert.equal(result.headers()['content-type'],await meta('og:image:type'))
    const bytes=await result.body()
    assert(bytes.equals(fs.readFileSync(path.join(root,'dist',file))))
    const {width,height,format}=await sharp(bytes).metadata()
    assert.deepEqual([width,height,format],[1280,640,'jpeg'])
    assert.equal(await meta('og:image:width'),String(width))
    assert.equal(await meta('og:image:height'),String(height))
    report.preview={title,description,image,alt,width,height,bytes:bytes.length,sha256:digest(bytes)}
    console.log('PASS static social preview',title,width,height,report.preview.sha256)
  }finally{await page.close()}
}

async function test(){
  const browser=await launch()
  try{
    const out=dir(local?'work/online-local':'inspection/online')
    report.browser=browser.version()
    const tab=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
    tab.on('pageerror',e=>report.errors.push(e.message))
    await tab.route('**/*',route=>{
      const url=route.request().url().split('#')[0]
      if(url===address){
        // Route the unmodified GET response through Playwright so that the
        // full document is read before Chromium evicts it from its cache.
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
    await preview(browser)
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
    assert.equal(await tab.title(),'聿初｜汕头市聿怀初级中学三维校园漫游')
    await shot('start.jpg')
    // Check what visitors receive, without relying on access to the private repo.
    await tab.goto(address+'#license')
    await tab.locator('#info[open]').waitFor()
    const terms=await tab.locator('#info').innerText()
    assert.match(terms,/GPL-3\.0-only/)
    assert.match(terms,/CC BY-NC-SA 4\.0/)
    await tab.screenshot({type:'jpeg',quality:91,path:path.join(out,'license.jpg')})
    const [bundle]=await Promise.all([tab.waitForEvent('download'),tab.click('#sourceZip')])
    assert.equal(bundle.suggestedFilename(),'yuchu-web-source.zip')
    const download=fs.readFileSync(await bundle.path())
    const [head,tail]=html.toString('utf8').match(/id="webSource" type="text\/plain">([^<]+)/)[1].split('.')
    const expected=Buffer.concat([Buffer.from(head,'base64'),fs.readFileSync(path.join(root,'yuhuai.glb')),Buffer.from(tail,'base64')])
    assert(download.equals(expected))
    report.webSource={file:bundle.suggestedFilename(),sha256:digest(download),bytes:download.length}
    await tab.click('#infoClose')
    assert.deepEqual((await state()).o,initial.o)
    console.log('PASS published source bundle',report.webSource.sha256)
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
    const mapButton=await mobile.locator('#locator').boundingBox()
    const pad={id:1,x:stick.x+stick.width*.5,y:stick.y+stick.height*.1}
    const tap={id:2,x:mapButton.x+mapButton.width*.5,y:mapButton.y+mapButton.height*.5}
    await push('touchStart',0)
    await push('touchMove',.4)
    await mobile.waitForFunction(z=>yh.state().foot.z<z-.2,stopped.z)
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pad,tap]})
    await mobile.waitForTimeout(70)
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[tap]})
    await mobile.waitForSelector('#locator[aria-expanded=true]')
    report.heldMap=await mobile.locator('#stick').evaluate(e=>e.classList.contains('active'))
    assert(report.heldMap)
    await push('touchEnd')
    await mobile.waitForTimeout(300)
    const map=await mobile.locator('#locator').boundingBox()
    report.walk.mapGap=map.x-stick.x-stick.width
    assert(report.walk.mapGap>=13.9)
    await mobile.screenshot({type:'jpeg',quality:94,path:path.join(out,'map.jpg')})
    const withMap=await pos()
    await push('touchStart',0)
    await push('touchMove',.4)
    await mobile.waitForFunction(z=>yh.state().foot.z<z-.3,withMap.z)
    await push('touchEnd')
    await mobile.waitForSelector('#stick:not(.active)')
    const afterPush=await pos()
    await touch.detach()
    await mobile.waitForTimeout(320)
    assert.deepEqual(await pos(),afterPush)
    assert.equal(await mobile.getAttribute('#locator','aria-expanded'),'true')
    await mobile.tap('#save')
    await mobile.waitForSelector('#photo:visible')
    const getPhoto=mobile.waitForEvent('download')
    await mobile.tap('#download')
    const photo=fs.readFileSync(await (await getPhoto).path())
    assert.equal(photo.toString('ascii',1,4),'PNG')
    report.walk.mobilePhoto=[photo.readUInt32BE(16),photo.readUInt32BE(20)]
    assert.deepEqual(report.walk.mobilePhoto,[1101,2382])
    await mobile.keyboard.press('Escape')
    await mobile.tap('#footExit')
    assert.equal(await pos(),null)
    report.walk.touch={width:390,height:844,stopped}
    console.log('PASS public walk link and emulated touch controls',stopped)
    report.rearLink=address+'#yh/f,-28.6,-92,1,0,0.15'
    await tab.goto(report.rearLink)
    await tab.waitForFunction(()=>yh.state().foot?.z===-92)
    assert.equal(address+await tab.evaluate(()=>yh.shareCode()),report.rearLink)
    await shot('rear.jpg')
    const reference=JSON.parse(fs.readFileSync(path.join(root,'inspection/outskirts/report.json'),'utf8'))
    assert(reference.passed && reference.htmlSha256===report.receivedSha256)
    report.outskirts=[]
    for(const id of ['factory','east']){
      const {code,x,z}=reference.shots.find(q=>q.id===id)
      await tab.goto(address+code)
      await tab.waitForFunction(c=>yh.state().foot&&yh.shareCode()===c,code)
      const scene=await tab.evaluate(()=>({triangles:g.outskirts.size/3,groups:g.outskirts.groups.length,foot:yh.state().foot}))
      assert.equal(scene.triangles,reference.geometry.triangles)
      assert.equal(scene.groups,reference.geometry.groups.length)
      assert.deepEqual([scene.foot.x,scene.foot.z],[x,z])
      await shot(id+'.jpg')
      report.outskirts.push({id,code,...scene})
    }
    console.log('PASS distant street geometry and two verified viewpoints')
    // Drive real controls through the five approaches in the walking audit.
    report.routes=[]
    for(const [id,x,z,a,e,axis,limit,sign] of [
      ['service',50,65,-Math.PI/2,.34,'x',56.5,1],
      ['avenue',-27.5,-75.5,0,-.22,'z',-81,-1],
      ['ramp',-2,-51.75,0,.30,'z',-57,-1],
      ['down',-2,-57.3,Math.PI,.49,'z',-52,1],
      ['canopy',-24.125,-25.5,Math.PI/2,-.15,'x',-26.5,-1]
    ]){
      const code='#yh/f,'+[x,z,1,a,e].join(',')
      await tab.goto(address+code)
      await tab.waitForFunction(c=>yh.state().foot&&yh.shareCode()===c,code)
      const start=(await state()).foot
      if(id!=='down'&&id!=='canopy')await shot(id+'.jpg')
      await tab.keyboard.down('w')
      try{
        await tab.waitForFunction(([k,d,s])=>(yh.state().foot[k]-d)*s>0,[axis,limit,sign],{timeout:12000})
      }finally{await tab.keyboard.up('w')}
      const end=(await state()).foot
      assert(Math.abs(axis==='x'?end.z-z:end.x-x)<.01)
      if(id==='ramp'||id==='down')assert((start.y-end.y)*sign>.13)
      report.routes.push({id,code,start,end})
    }
    console.log('PASS walking routes, both ramp directions and held-stick map')
    await tab.goto(address+'#yh/f,10.76,28.8,1,0,0')
    await tab.waitForFunction(()=>!yh.state().foot)
    assert.deepEqual((await state()).o,initial.o)
    await tab.click('#tour')
    await tab.waitForFunction(()=>yh.state().elapsed>800)
    await tab.click('#tour')
    const paused=await state()
    await tab.click('#foot')
    await tab.click('#footExit')
    const returnedTour=await state()
    assert(returnedTour.paused&&paused.paused&&!returnedTour.tour)
    assert.equal(returnedTour.elapsed,paused.elapsed)
    assert.deepEqual(returnedTour.o,paused.o)
    report.resumeMs=returnedTour.elapsed
    console.log('PASS map gap, portrait PNG, rear street, invalid link and paused tour',report.walk.mapGap,report.walk.mobilePhoto,report.resumeMs)
    assert.deepEqual(report.errors,[])
    report.completed=new Date().toISOString()
    report.passed=true
    save(path.join(out,'report.json'),report)
    console.log('PASS HTTPS, byte identity, perspective, orthographic, return, pan, focus, orbit, district and reload',report.link)
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
