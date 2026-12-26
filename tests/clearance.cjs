// Sample the same camera path the live offline document uses. No interpolation
// across cuts. Orthographic views have parallel rays and no finite eye point.
const {assert, fs, path, root, launch, save} = require('./util.cjs')
const {verifyMain} = require('./model.cjs')
const {geometry} = require('./frames.cjs')
const {pathToFileURL} = require('node:url')

async function main() {
  const {b,info} = verifyMain()
  const model = geometry(b)
  let THREE
  try { THREE = require('three') }
  catch {
    const dir = process.env.THREE_PATH || path.resolve(root,'../work/three')
    THREE = await import(pathToFileURL(path.join(dir,'build/three.core.js')).href)
  }
  const browser = await launch()
  let shots
  try {
    const page = await browser.newPage({offline:true, reducedMotion:'no-preference'})
    await page.goto(pathToFileURL(path.join(root,'dist/index.html')).href)
    await page.waitForFunction(()=>window.yh?.state().ready)
    shots = await page.evaluate(()=>route.map((id,j)=>{
      const trajectory = []
      if(scenes[id].projection === 'perspective'){
        for (let i=0;i<=200;i++){
          frame(duration*(j+Math.min(i/200,1-1e-8)))
          const v=window.yh.state()
          if(v.loc!==id) throw Error('Wrong shot')
          const c=viewer.cam(v.o,1600,1000)
          if(!(c.d>viewer.NEAR)||!c.eye.every(Number.isFinite)) throw Error('Invalid perspective eye')
          if(id===0&&i===200){
            const preset=viewer.cam(scenes[0],1600,1000)
            if(c.eye.some((v,k)=>Math.abs(v-preset.eye[k])>1e-5)||
               Math.abs(c.k-preset.k)>1e-5) throw Error('Tour does not end at the overview')
          }
          trajectory.push(c.eye)
        }
      }
      // Test the overview against the largest near plane WebGL can use.
      return {id, name:scenes[id].name, trajectory, near:id===0?12:viewer.NEAR}
    }))
  } finally { await browser.close() }
  const {Vector3,Box3,Triangle} = THREE
  const results = []
  for(const {id,name,trajectory,near} of shots) {
    if(!trajectory.length) continue
    const eyes=trajectory.map(p=>new Vector3(...p))
    const box=new Box3().setFromPoints(eyes)
    const tri=new Triangle(), hit=new Vector3(), bounds=new Box3()
    let min=Infinity, closest, step=0, sample
    for(let i=1;i<eyes.length;i++) step=Math.max(step,eyes[i-1].distanceTo(eyes[i]))
    // The distance between disjoint axis projections is a lower bound.
    for(let i=0;i<model.p.length;i+=9) {
      tri.a.fromArray(model.p,i)
      tri.b.fromArray(model.p,i+3)
      tri.c.fromArray(model.p,i+6)
      bounds.setFromPoints([tri.a,tri.b,tri.c])
      if(['x','y','z'].some(k=>box.min[k]-bounds.max[k]>min || bounds.min[k]-box.max[k]>min)) continue
      for (let n=0;n<eyes.length;n++) {
        const p=eyes[n]
        if (bounds.distanceToPoint(p)>min) continue
        tri.closestPointToPoint(p,hit)
        const dist=hit.distanceTo(p)
        if(dist<min) {
          min=dist; closest=model.names[model.part[i/9]]; sample=n
        }
      }
    }
    assert(Number.isFinite(min) && min>step+near,name+' too close to geometry')
    results.push({id,name,eyes:eyes.length,minDistance:min,nearestGroup:closest,atSample:sample,
      maxStep:step,near,start:trajectory[0],end:trajectory.at(-1)})
  }
  assert.deepEqual(results.map(k=>k.id),[7,4,8,9,0])
  assert(results.every(k=>k.eyes===201))
  console.table(results.map(({name,eyes,minDistance,nearestGroup,maxStep})=>({name,eyes,minDistance,nearestGroup,maxStep})))
  save(path.join(root,'inspection/clearance.json'),{
    glb:info.sha256,html:info.htmlSha256,route:shots.map(s=>s.id),perspective:results
  })
}
main().catch(e=>{console.error(e);process.exitCode=1})
