// Exercise touch targets with the locator expanded and compare actual downloaded
// PNGs with the browser viewport. Run "node tests/mobilefix.cjs [offline.html]".
const {assert,fs,path,root,dir,save,launch,sharp,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const html=path.resolve(root,process.argv[2]||'dist/index.html')
const url=pathToFileURL(html).href,out=dir(process.env.QA_OUT||'inspection/mobilefix')
const report={htmlSha256:digest(fs.readFileSync(html)),passed:false,layout:[],photos:[],shots:[],errors:[]}
const images=[]
function keep(file,bytes){
  fs.writeFileSync(path.join(out,file),bytes)
  report.shots.push({file,sha256:digest(bytes)})
  images.push(bytes)
}
const shot=page=>page.screenshot({type:'jpeg',quality:94,scale:'css'})
const pause=page=>page.waitForTimeout(320)
const state=p=>p.evaluate(()=>yh.state())

async function checkMap(p){
  await p.goto(url+'#yh/f,0,45.5,1,0,-0.22')
  await p.waitForFunction(()=>window.yh?.state().foot)
  await p.tap('#locator')
  await p.waitForSelector('#locator[aria-expanded=true]')
  for(const [width,height] of [[320,800],[360,920],[390,844],[390,1000],[568,320],
    [667,375],[844,390],[915,412],[1024,768],[344,922]]){
    await p.setViewportSize({width,height})
    await pause(p)
    const info=await p.evaluate(()=>{
      const stick=document.querySelector('#stick'),map=document.querySelector('#locator')
      const s=stick.getBoundingClientRect(),m=map.getBoundingClientRect()
      const covered=[]
      // Include the outside of the usable disc, not just its centre.
      for(let i=0;i<24;i++){
        const x=s.x+s.width*(.5+.45*Math.cos(i*Math.PI/12))
        const y=s.y+s.height*(.5+.45*Math.sin(i*Math.PI/12))
        if(!stick.contains(document.elementFromPoint(x,y)))covered.push(i)
      }
      return {stickWidth:s.width,mapWidth:m.width,mapHeight:m.height,gap:m.x-s.right,
        inFrame:m.top>=0&&m.right<=innerWidth&&m.bottom<=innerHeight,covered}
    })
    report.layout.push({width,height,...info})
    assert(info.inFrame&&info.stickWidth>=72&&info.mapWidth>=100,'控件超出视口或过小')
    assert(info.gap>=13.95,'展开位置图未给摇杆留出间距')
    assert.deepEqual(info.covered,[],'摇杆边缘被遮挡')
    if(width===320)keep('compact.jpg',await shot(p))
  }
  const cdp=await p.context().newCDPSession(p)
  // The exact coordinate that triggered map collapse instead of movement.
  const start=(await state(p)).foot
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:106,y:791}]})
  try{
    await p.waitForFunction(x=>yh.state().foot.x>x+.6,start.x,{timeout:5000})
    keep('push.jpg',await shot(p))
  }finally{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await cdp.detach()
  }
  const stop=(await state(p)).foot
  await pause(p)
  assert(stop.x>start.x+.6&&Math.abs(stop.z-start.z)<.15,'右推未按预期移动')
  assert.deepEqual((await state(p)).foot,stop,'松手后应停止移动')
  assert.equal(await p.getAttribute('#locator','aria-expanded'),'true','推摇杆时误触了位置图')
  report.touch={width:344,height:922,x:106,y:791,start,stop}
  await p.tap('#locator')
}

async function rapidPhotos(p){
  await p.setViewportSize({width:390,height:844})
  await p.goto(url+'#yh/f,0,32.4,1,0,-0.22')
  await p.waitForFunction(()=>window.yh?.state().foot?.z===32.4)
  await p.tap('#locator')
  await pause(p)
  const c=await p.context().newCDPSession(p)
  const stick=await p.locator('#stick').boundingBox()
  const button=await p.locator('#save').boundingBox()
  const send=(type,rect,offset=0)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:rect?[
    {id:1,x:rect.x+rect.width*.5,y:rect.y+rect.height*(.5-offset)}]:[]})
  await p.evaluate(()=>{
    window.shotsTaken=0
    document.querySelector('#save').addEventListener('click',()=>window.shotsTaken++)
  })
  for(const end of ['touchEnd','touchCancel']){
    await send('touchStart',button)
    if(end==='touchEnd')await send('touchMove',button,-2)
    await send(end)
    await pause(p)
    assert(!await p.isVisible('#photo'))
  }
  for(let i=0;i<8;i++){
    const {z}=(await state(p)).foot
    await send('touchStart',stick)
    await send('touchMove',stick,i%2?-.4:.4)
    await p.waitForFunction(z=>Math.abs(yh.state().foot.z-z)>.3,z,{timeout:5000})
    await send('touchEnd')
    await p.tap('#save')
    await p.waitForSelector('#photo:visible',{timeout:6000})
    await p.evaluate(()=>document.querySelector('#photo').decode())
    assert.equal(await p.evaluate(()=>window.shotsTaken),i+1)
    await p.keyboard.press('Escape')
    await pause(p)
  }
  assert.equal(await p.getAttribute('#locator','aria-expanded'),'true')
  report.quickTaps=await p.evaluate(()=>window.shotsTaken)
  await c.detach()
  await p.tap('#locator')
  console.log('PASS 8 quick shutter taps after stick release, no swipe or cancelled touch capture')
}

async function photo(p,id,width,height,touch){
  await p.setViewportSize({width,height})
  await p.goto(url+'#yh/f,0,29,1,0,-0.22')
  await p.waitForFunction(()=>window.yh?.state().foot?.z===29)
  await pause(p)
  const screen=await shot(p)
  const {o,renderer}=await state(p)
  const hit=selector=>touch?p.tap(selector):p.click(selector)
  await hit('#save')
  await p.waitForSelector('#photo:visible')
  const pending=p.waitForEvent('download')
  await hit('#download')
  const download=await pending
  const png=fs.readFileSync(await download.path())
  const {width:w,height:h,format}=await sharp(png).metadata()
  assert.equal(format,'png')
  assert.equal(download.suggestedFilename(),'聿初_自由步行_晴日.png')
  assert(Math.abs(w*height-h*width)<=(width+height)/2,'导出图宽高比与取景框不符')
  assert(Math.max(w,h)<=2560&&Math.min(w,h)>=800,'导出分辨率异常')
  assert(w*h<=(touch?2048*1280:2560*1600)+2560,'导出像素预算异常')
  if(!touch)assert.deepEqual([w,h],[2560,1600])
  await p.keyboard.press('Escape')
  assert.deepEqual((await state(p)).o,o,'截图改变了镜头')
  // Compare the central region visible between HUD controls. The portrait
  // sample includes the entire flag and the red letters formerly cropped.
  const top=Math.ceil(height*(height>width?.14:.17)),bottom=Math.floor(height*.68)
  const left=Math.ceil(width*.08),right=width-left
  const region=buf=>sharp(buf).resize(width,height,{fit:'fill'})
    .extract({left,top,width:right-left,height:bottom-top}).removeAlpha().raw().toBuffer()
  const a=await region(screen),b=await region(png)
  let sum=0
  for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
  const error=sum/a.length
  assert(error<15,'保存时构图变化过大 '+error)
  const info={id,width,height,renderer,w,h,meanAbsChannelError:+error.toFixed(3),pngSha256:digest(png)}
  if(height>width){
    // The first bright red pixels in the centre strip belong to the flag.
    function flag(bytes){
      for(let y=0;y<bottom-top;y++)for(let x=Math.floor(width*.47);x<width*.55;x++){
        const i=((right-left)*y+x-left)*3
        if(bytes[i]>128&&bytes[i]>bytes[i+1]*1.65&&bytes[i]>bytes[i+2]*1.5)return y+top
      }
      return -1
    }
    info.flagY=[flag(a),flag(b)]
    assert(info.flagY.every(y=>y>height*.145&&y<height*.195),'旗帜缺失')
    assert(Math.abs(info.flagY[0]-info.flagY[1])<=3,'旗帜在保存后发生位移')
  }
  report.photos.push(info)
  keep(id+'-screen.jpg',screen)
  keep(id+'-download.jpg',await sharp(png).resize({width:1120,height:1120,fit:'inside'}).jpeg({quality:94}).toBuffer())
  console.log(id,w,h,info.meanAbsChannelError,info.flagY||'')
}

async function main(){
  const browser=await launch()
  try{
    report.browser=browser.version()
    for(const touch of [true,false]){
      const p=await browser.newPage({offline:true,viewport:{width:344,height:922},hasTouch:touch,
        isMobile:touch,deviceScaleFactor:touch?2:1,reducedMotion:'reduce'})
      p.on('pageerror',e=>report.errors.push(String(e)))
      if(touch){
        await checkMap(p)
        await rapidPhotos(p)
        await photo(p,'portrait',390,844,true)
        await photo(p,'landscape',844,390,true)
      }else await photo(p,'desktop',1280,800,false)
      await p.close()
    }
    assert.deepEqual(report.errors,[])
    assert.equal(digest(fs.readFileSync(html)),report.htmlSha256)
    await thumbnailSheet(images,path.join(out,'overview.jpg'),2,488,410)
    report.passed=true
    console.log('PASS',report.layout.length,'expanded map layouts, right push,',report.photos.length,'downloads')
  }catch(e){
    report.errors.push(String(e))
    throw e
  }finally{
    save(path.join(out,'report.json'),report)
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
