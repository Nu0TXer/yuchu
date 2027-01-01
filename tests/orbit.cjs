const {assert,fs,path,root,dir,save,launch,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('url')
const file=path.join(root,'dist/index.html')
;(async()=>{
 const browser=await launch(),out=dir('inspection/orbit')
 try {
   const url=pathToFileURL(file).href
   const p=await browser.newPage({offline:true,viewport:{width:1152,height:720}})
   const errors=[],frames=[],log={htmlSha256:digest(fs.readFileSync(file)),sides:[]}
   p.on('pageerror',err=>errors.push(String(err)))
   await p.goto(url)
   await p.waitForFunction(()=>yh.state().ready)
   await p.click('#stamp')
   await p.click('#references summary')
   await p.locator('#info .sources').scrollIntoViewIfNeeded()
   log.sources=await p.locator('#info .sources a').evaluateAll(links=>links.map(a=>({text:a.innerText,href:a.href})))
   assert.equal(log.sources.length,10)
   assert(log.sources.some(x=>x.href.includes('BV1FiZVBJEJi')))
   assert(log.sources.some(x=>x.href.includes('active=12718')))
   assert(log.sources.every(it=>it.href.startsWith('https:')))
   assert(log.sources.some(x=>x.href.includes('BV1Ap411f7se')))
   assert(log.sources.some(x=>x.href.includes('wayback')))
   await p.screenshot({path:path.join(out,'sources.jpg'),quality:88,type:'jpeg'})
   await p.keyboard.press('Escape')
   for(const side of [-1,1]){
     await p.keyboard.press('4')
     const base=await p.evaluate(()=>yh.state().o)
     const orbit=[0,48,97,144,187]
     let previous=base.d
     const checks=[]
     await p.mouse.move(530,350);await p.mouse.down()
     for(const dx of orbit){
       await p.mouse.move(530+side*dx,350,{steps:8})
       await p.waitForTimeout(235)
       const current=await p.evaluate(()=>yh.state().o)
       const eye=[current.x+current.d*Math.sin(current.a)*Math.cos(current.e),current.y+current.d*Math.sin(current.e),current.z+current.d*Math.cos(current.a)*Math.cos(current.e)]
       assert(current.d<=previous+.02)
       assert(eye[1]>1.9)
       previous=current.d
       checks.push({dx,eye,d:current.d,angle:current.a})
       const filename='side'+side+'-dx'+dx+'.jpg'
       frames.push(await p.screenshot({path:path.join(out,filename),type:'jpeg',quality:88}))
     }
     await p.mouse.up()
     const code=await p.evaluate(()=>yh.shareCode())
     await p.goto(url+code);await p.reload();await p.waitForFunction(()=>yh.state().ready)
     assert.equal(await p.evaluate(()=>yh.shareCode()),code)
     await p.mouse.move(530+side*187,350);await p.mouse.down();await p.mouse.move(530,350,{steps:20});await p.mouse.up()
     await p.waitForTimeout(250)
     const back=await p.evaluate(()=>yh.state().o)
     const max=Math.max(...['d','w','h','x','y','z','a','e'].map(k=>Math.abs(base[k]-back[k])))
     assert(max<.0003)
     log.sides.push({side,checks,code,maxRoundTripError:max})
     console.log('side',side,'radii',checks.map(s=>+s.d.toFixed(3)),'drift',max)
   }
   assert.deepEqual(errors,[])
   await thumbnailSheet(frames,path.join(out,'sides.jpg'),2,470,294)
   save(path.join(out,'record.json'),log)
   console.log('PASS',log.sources.length,'links and',frames.length,'orbit frames')
 } finally {await browser.close()}
})()
