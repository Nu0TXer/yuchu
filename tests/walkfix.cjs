// Replay the nine issues with a fixed clock for matching walks.
// Optional input: original 606e5d1 dist/index.html. Otherwise keep the old captures.
const {fs,path,root,dir,save,assert,launch,thumbnailSheet}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const {digest}=require('./model.cjs')
const out=dir('inspection/walkfix'),current=path.join(root,'dist/index.html')
const prior=process.argv[2]&&path.resolve(process.argv[2])
const hash=file=>digest(fs.readFileSync(file))
const shots=[
 ['service','50,65,1,-1.57,0.34'],
 ['avenue','-27.5,-75.5,1,0,-0.22'],
 ['ramp','-2,-51.75,1,0,0.3'],
 ['canopy','-24.125,-25.5,1,1.570796,-0.15'],
 ['lines','56,45.85,1,-1.57,0.4'],
 ['curb','56.97,49.19,1,-1.99,0.49'],
 ['tactile','56.7,39,1,-1.57,0.52'],
 ['lamp','57.15,67.2,1,-1.7,0.052'],
 ['moving','0,45.5,1,0,-0.22',390,844],
 ['safe','0,45.5,1,0,-0.22',812,240],
 ['edge','-28.6,-93.7,1,0,0',568,320]
].map(([id,pose,width=1440,height=900])=>({id,code:'#yh/f,'+pose,width,height}))
const report={htmlSha256:hash(current),baseline:'340a08f1c851c8d3e24bfb9c0020fe71431e62bd313d63e2e709deec4514927c',shots,errors:[],passed:false}
const photo=(q,v)=>path.join(out,q.id+'-'+v+'.jpg')
async function capture(browser,file,variant,mobile=false){
 const p=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:'reduce'})
 const c=await p.context().newCDPSession(p)
 p.on('pageerror',err=>report.errors.push(err.message))
 await p.clock.install({time:Date.UTC(2026,11,31)})
 await p.clock.pauseAt(Date.UTC(2026,11,31,1))
 const send=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const point=async(selector,id,v=.5)=>{
   const r=await p.locator(selector).boundingBox()
   return {id,x:r.x+r.width*.5,y:r.y+r.height*v}
 }
 const tick=async n=>{for(let i=0;i<n;i++)await p.clock.fastForward(80)}
 const state=()=>p.evaluate(()=>({foot:yh.state().foot,pose:yh.shareCode(),map:document.querySelector('#locator').getAttribute('aria-expanded')}))
 for(const q of shots){
   const {id,width,height,code}=q
   if((width<900)!==mobile)continue
   if(id==='safe')await p.goto('about:blank')
   const safe=id==='safe'?44:0
   await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:safe,right:safe,bottom:safe?21:0,top:0}})
   await p.setViewportSize({width,height})
   await p.goto(pathToFileURL(file).href+code)
   await p.clock.runFor(350)
   assert.equal((await state()).pose,code)
   if(id==='ramp'||id==='canopy'){
     await p.keyboard.down('w')
     await tick(26)
     await p.keyboard.up('w')
     await p.clock.runFor(300)
   }else if(id==='moving'){
     const pad=await point('#stick',1,.1),map=await point('#locator',2)
     await send('touchStart',await point('#stick',1))
     await send('touchMove',pad)
     await tick(4)
     await send('touchStart',pad,map)
     await tick(1);await send('touchEnd',map);await tick(3)
   }else if(id==='safe'||id==='edge'){
     await p.tap('#locator')
     await p.clock.runFor(350)
   }
   const s=await state()
   if(id==='moving')assert.equal(s.map,variant==='old'?'false':'true')
   if(id==='safe'||id==='edge')assert.equal(s.map,'true')
   if(id==='ramp')assert(variant==='old'?s.foot.z> -54.3:s.foot.z< -56.8&&s.foot.y>1.80)
   if(id==='canopy')assert(variant==='old'?s.foot.x> -25:Math.abs(s.foot.z+25.5)<.01&&s.foot.x< -28)
   q[variant+'State']=s
   await p.screenshot({type:'jpeg',quality:96,path:photo(q,variant),scale:'css'})
   if(id==='moving')await send('touchEnd')
   console.log(variant,id,s.foot.x.toFixed(3),s.foot.z.toFixed(3))
 }
 await p.close()
 if(!mobile)await capture(browser,file,variant,true)
}
async function main(){
 const b=await launch()
 try{
   if(prior){
     assert.equal(hash(prior),report.baseline)
     await capture(b,prior,'old')
   }
   await capture(b,current,'now')
   const pairs=[]
   for(const q of shots){
     for(const v of ['old','now']){
       q[v]=hash(photo(q,v));pairs.push(photo(q,v))
     }
     assert.notEqual(q.old,q.now,q.id)
   }
   await thumbnailSheet(pairs,path.join(out,'overview.jpg'),2,500,312)
   assert.equal(hash(current),report.htmlSha256)
   assert.deepEqual(report.errors,[])
   report.passed=true
   save(path.join(out,'report.json'),report)
   console.log('PASS 9 repairs, 11 matching views')
 }finally{await b.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
