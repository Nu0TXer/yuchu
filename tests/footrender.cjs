// Compare the moving camera's frustum culling against a full triangle pass,
// then cross-check the same optics, ground backdrop and close walls in WebGL2.
const {fs,path,root,assert,launch,sharp}=require('./util.cjs')
const {r,geometry,views}=require('./frames.cjs')
const glb=fs.readFileSync(path.join(root,'yuhuai.glb')),g=geometry(glb)
const poses=[
  ['street',0,2.586,48,0,-.15],
  ['portrait',0,2.586,48,0,-.15,360,780],
  ['gate',0,2.68,36,-1.2,-.05],
  ['globe',0,2.68,22,0,-.35,360,720],
  ['court',5,2.68,15,.14,-.37],
  ['side',-28,2.586,-12,-Math.PI/2,-.05],
  ['field',14,2.63,-28,Math.PI,-.13],
  ['curb',-25.9,2.586,-12,-1.4,1.18],
  ['sky',5,2.68,15,-1.8,-1.3],
  ['edge',-53,2.586,44,1.57,.22],
  ['rear',-28.6,2.677,-92,0,.15],
  ['dawn',-28.6,2.677,-92,-.35,-.1,360,780,0],
  ['east',57,2.677,46,-1.57,.05,640,360,2],
  ['south',1,2.677,65,Math.PI,-.13,640,360,3]
]
function shot([name,x,y,z,a,e,W=640,H=360,mode=1]){
  const d=10,n=r.basis(a,e)[2]
  const o={projection:'perspective',d,foot:true,w:13.5,h:13.5,a,e,
    x:x-d*n[0],y:y-d*n[1],z:z-d*n[2]}
  const c=r.cam(o,W,H,false,false,[30,16,W-75,H-48])
  assert.equal(c.cx,W/2);assert.equal(c.cy,H/2)
  c.eye.forEach((v,i)=>assert(Math.abs(v-[x,y,z][i])<1e-6))
  const point=t=>r.pt(c,c.eye.map((v,i)=>v-n[i]*t))
  assert(Number.isNaN(point(.99*r.NEAR)[0]))
  assert(Math.abs(point(1.01*r.NEAR)[0]-c.cx)<1e-6)
  const fov=Math.atan(W/(2*c.d*c.k))*360/Math.PI
  assert(fov>55&&fov<95)
  return {name,o,W,H,mode}
}
function reference({name,o,W,H,mode},fast){
  const c=r.cam(o,W,H)
  const full={...o,foot:false,w:W/c.k,h:H/c.k}
  // Full reference pass without the miniature plinth, using the same sun
  // map. Degenerate its triangles rather than sharing the culling logic.
  assert(g.plinth>0&&g.names[0]==='Stone - Street island')
  r.shadow(g,r.themes[mode],false)
  const plate=g.p.slice(0,3*g.plinth)
  g.p.fill(0,0,plate.length)
  try{r.render(g,full,W,H,mode,false,fast,true)}finally{g.p.set(plate)}
  const depth=g.frame.z.slice(),ids=g.frame.ids.slice(),before=g.frame.pixels.slice()
  const {pixels}=r.render(g,o,W,H,mode,false,fast,true)
  let streetEdges=0
  for(let i=0;i<depth.length;i++){
    if(depth[i]!==g.frame.z[i])throw Error(name+' incorrect depth at '+i)
    if(depth[i]<0){
      // Blank sky or a flat ground gradient cannot replace the street.
      if(i%W&&depth[i-1]<0&&Math.abs(pixels[4*i+1]-pixels[4*i-3])>25)streetEdges++
      continue
    }
    if(g.frame.ids[i]!==ids[i])throw Error(name+' hidden face at '+i)
    for(let k=i*4;k<i*4+3;k++)if(pixels[k]!==before[k])throw Error(name+' shading mismatch at '+i)
  }
  if(name==='rear'||name==='edge')assert(streetEdges>W*H*.004,'missing street at '+name)
  return Buffer.from(pixels)
}
async function main(){
  const shots=poses.map(shot)
  const cpu=shots.map(v=>{reference(v,true);return reference(v,false)})
  console.log('PASS',shots.length*2,'CPU passes with identical depth, face IDs and surface colours')
  const browser=await launch()
  try{
    const page=await browser.newPage({offline:true})
    // Exercise shader compilation and draw even on a software WebGL adapter.
    await page.route('http://localhost/**',route=>route.fulfill({contentType:'text/html',
      body:'<!doctype html><canvas id="scene"></canvas>'}))
    await page.goto('http://localhost/?forceGL')
    await page.addScriptTag({content:'const CampusViews='+JSON.stringify(views)})
    for(const name of ['outskirts.js','renderer.js','webgl.js'])await page.addScriptTag({path:path.join(root,'src',name)})
    const active=await page.evaluate(raw=>{
      const model=ModelViewer.model(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer)
      window.drawGL=createCampusGL(document.querySelector('canvas'),ModelViewer,model)
      return !!window.drawGL
    },glb.toString('base64'))
    if(!active){console.warn('SKIP WebGL2 context unavailable');return}
    for(const [i,params] of shots.entries()){
      const {name,W,H}=params
      const raw=await page.evaluate(({W,H,o,mode})=>{
        const canvas=document.querySelector('canvas')
        canvas.width=W;canvas.height=H
        window.drawGL(o,W,H,mode,false,false,[0,0,W,H])
        const gl=canvas.getContext('webgl2')
        if(gl.getError())throw Error('WebGL draw failed')
        return canvas.toDataURL().split(',')[1]
      },params)
      const compact=image=>image.resize(W/4,H/4).removeAlpha().raw().toBuffer()
      const software=await compact(sharp(cpu[i],{raw:{width:W,height:H,channels:4}}))
      const gpu=await compact(sharp(Buffer.from(raw,'base64')))
      let error=0,outliers=0
      for(let k=0;k<software.length;k++){
        const delta=Math.abs(gpu[k]-software[k]);error+=delta
        if(delta>45)outliers++
      }
      const mean=error/software.length,percent=100*outliers/software.length
      console.log(name,mean.toFixed(2),percent.toFixed(2)+'%')
      assert(mean<12&&percent<6,'GPU projection/shading mismatch at '+name)
    }
    console.log('PASS',shots.length,'WebGL2 comparisons')
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
