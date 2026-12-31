// Run with node tests/walk_touch.cjs [offline.html]. QA_OUT changes only the report folder.
const {fs,path,root,launch,assert,dir,save}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const {digest}=require('./model.cjs')
const file=path.resolve(root,process.argv[2]||'dist/index.html')
const url=pathToFileURL(file).href
const out=dir(process.env.QA_OUT||'inspection/walkfix')
const report={passed:false,htmlSha256:digest(fs.readFileSync(file)),buttons:[],layout:[],arrows:[],shots:[],errors:[]}
async function run(){
  const b=await launch()
  try{
    report.browser=b.version()
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,reducedMotion:'reduce',offline:true})
    const c=await p.context().newCDPSession(p)
    const delay=ms=>p.waitForTimeout(ms)
    const snap=async name=>{
      const file='touch-'+name+'.jpg'
      const data=await p.screenshot({path:path.join(out,file),type:'jpeg',quality:94,scale:'css'})
      report.shots.push({file,sha256:digest(data)})
    }
    const state=()=>p.evaluate(()=>({
      foot:yh.state().foot,mode:yh.state().mode,active:document.querySelector('#stick').classList.contains('active'),
      expanded:document.querySelector('#locator').getAttribute('aria-expanded')==='true',
      dialog:document.querySelector('dialog[open]')?.id
    }))
    const send=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
    async function point(selector,id,dy=0){
      const a=await p.locator(selector).boundingBox()
      return {id,x:a.x+a.width*.5,y:a.y+a.height*(.5+dy)}
    }
    const resize=async(width,height,side=0,bottom=0)=>{
      await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:side,right:side,bottom,top:0}})
      await p.setViewportSize({width,height})
      await delay(250)
    }
    p.on('pageerror',e=>report.errors.push(String(e)))
    await p.goto(url+'#yh/f,0,45.5,1,0,-0.22')
    await p.waitForFunction(()=>window.yh?.state().foot)
    const night='#time button:last-child'
    for(const button of ['#locator',night,'#save','#share','#footReset','#footExit']){
      await p.tap('#footReset')
      await delay(240)
      const thumb=await point('#stick',1,-.4),finger=await point(button,2)
      await p.evaluate(sel=>{
        window.tapCount=0
        document.querySelector(sel).addEventListener('click',()=>window.tapCount++)
      },button)
      await send('touchStart',await point('#stick',1))
      await send('touchMove',thumb)
      await p.waitForFunction(()=>yh.state().foot.z<45)
      const before=await state()
      await send('touchStart',thumb,finger)
      await delay(70)
      await send('touchEnd',finger)
      await delay(250)
      const after=await state()
      if(button==='#locator'||button===night){
        assert(after.active&&after.foot.z<before.foot.z)
        if(button===night)assert.equal(after.mode,3)
        else{assert(after.expanded);await snap('moving')}
      }else{
        assert(!after.active)
        if(button==='#footExit')assert.equal(after.foot,null)
        else if(button==='#footReset')assert.equal(after.foot.z,45.5)
        else{
          assert.equal(after.dialog,'export')
          assert(await p.isVisible(button==='#save'?'#photo':'#linkbox'))
        }
      }
      await send('touchEnd')
      await delay(220)
      assert.equal(await p.evaluate(()=>window.tapCount),1)
      assert(!(await state()).active)
      report.buttons.push({button,before,after})
      if(after.dialog)await p.keyboard.press('Escape')
    }
    await p.tap('#foot')
    await p.tap('#time button:nth-child(2)')
    await p.tap('#locator')
    await resize(812,240,44,21)
    await p.waitForSelector('#toast',{state:'hidden',timeout:6000})
    await snap('safe')
    for(const button of ['#save','#share',night]){
      const {x,y}=await point(button,1)
      const gap=await p.evaluate(sel=>document.querySelector('#locator').getBoundingClientRect().top-
          document.querySelector(sel).getBoundingClientRect().bottom,button)
      assert(gap>0)
      await p.touchscreen.tap(x,y)
      await delay(240)
      const s=await state()
      assert(s.expanded)
      if(button===night)assert.equal(s.mode,3)
      else{
        assert.equal(s.dialog,'export')
        assert(await p.isVisible(button==='#save'?'#photo':'#linkbox'))
        await p.keyboard.press('Escape')
      }
      report.layout.push({button,x,y,gap})
    }
    for(const [w,h] of [[568,320],[844,390],[320,568],[390,844]]){
      await resize(w,h)
      for(const [x,z,a] of [[-28.6,-93.7,0],[-53,-93.7,.785],[57,-93.7,-.785],[0,68.7,3.14159]]){
        await p.goto(url+'#yh/f,'+[x,z,1,a,0].join(','))
        await p.waitForFunction(([x,z])=>yh.state().foot?.x===x&&yh.state().foot.z===z,[x,z])
        await p.tap('#locator')
        await p.waitForSelector('#locator[aria-expanded=true]')
        const clearance=await p.evaluate(()=>{
          const box=document.querySelector('#locator').getBoundingClientRect()
          const m=document.querySelector('#locator .arrow path').getScreenCTM()
          return Math.min(...[[12,2],[21,21],[3,21]].map(([u,v])=>{
            const {x,y}=new DOMPoint(u,v).matrixTransform(m)
            // Distance to the inner side of the 3px rounded border.
            return 12-Math.hypot(Math.max(0,box.x+15-x,x-box.right+15),Math.max(0,box.y+15-y,y-box.bottom+15))
          }))
        })
        assert(clearance>1,'Clipped direction marker '+JSON.stringify({w,h,x,z,a,clearance}))
        report.arrows.push({w,h,x,z,a,clearance})
        if(w===568&&x===-28.6)await snap('edge')
      }
    }
    assert.deepEqual(report.errors,[])
    assert.equal(report.htmlSha256,digest(fs.readFileSync(file)))
    report.passed=true
    console.log('PASS',report.buttons.length,'held joystick taps,',report.layout.length,'safe-area controls,',report.arrows.length,'edge markers')
  }catch(e){report.errors.push(String(e));throw e}
  finally{save(path.join(out,'touch.json'),report);await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
