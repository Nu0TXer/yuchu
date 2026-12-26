// Follow the blue line from the street to the pitch, without setting the position.
// Playwright drives the frame clock in 80 ms increments to repeat the same turns.
const {fs,path,root,dir,save,assert,launch,thumbnailSheet}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const {digest}=require('./model.cjs')
const out=dir('inspection/foot')
const file=path.join(root,'dist/index.html')
const terrain=require('../inspection/foot/terrain.json')
const report={htmlSha256:digest(fs.readFileSync(file)),errors:[],waypoints:[],shots:[]}
async function main(){
  const b=await launch()
  try{
    const p=await b.newPage({viewport:{width:1280,height:800},offline:true})
    p.on('pageerror',e=>report.errors.push(e.message))
    await p.clock.install({time:Date.UTC(2025,0,1)})
    await p.clock.pauseAt(Date.UTC(2025,0,1,1))
    await p.goto(pathToFileURL(file).href)
    const position=()=>p.evaluate(()=>yh.state().foot)
    const code=()=>p.evaluate(()=>yh.shareCode())
    const initial=await code()
    await p.keyboard.press('f')
    const guide=await p.evaluate(()=>fieldPath)
    assert.deepEqual(guide,terrain.routes[0].path,'小地图指引和实测路线不同')
    const images=[]
    async function shot(name){
      await p.clock.runFor(300)
      const jpg=await p.screenshot({type:'jpeg',quality:93,path:path.join(out,name+'.jpg')})
      images.push(jpg)
      report.shots.push({file:name+'.jpg',sha256:digest(jpg),code:await code()})
    }
    await shot('start')
    let previous=guide[0]
    for(const [i,[x,z]] of guide.entries()){
      const dx=x-previous[0],dz=z-previous[1]
      assert(dx===0||dz===0)
      const key=dx>0?'d':dx<0?'a':dz<0?'w':'s'
      const ms=Math.round(Math.hypot(dx,dz)*400)
      if(ms){
        await p.keyboard.down(key)
        const n=Math.ceil(ms/80)
        for(let j=1;j<=n;j++)await p.clock.fastForward(Math.round(ms*j/n)-Math.round(ms*(j-1)/n))
        await p.keyboard.up(key)
        await p.clock.runFor(240)
      }
      const q=await position()
      assert(Math.hypot(q.x-x,q.z-z)<.065,JSON.stringify({i,q,x,z}))
      report.waypoints.push({key:ms?key:null,ms,...q})
      console.log(i,q)
      if(i===1)await shot('globe')
      if(i===4)await shot('courtyard')
      if(i===7)await shot('track')
      previous=[x,z]
    }
    await p.mouse.move(150,410);await p.mouse.down()
    await p.mouse.move(898,375);await p.mouse.up()
    await shot('pitch')
    await p.evaluate(()=>document.querySelectorAll('#time button')[2].click())
    await shot('sunset')
    assert.equal((await p.evaluate(()=>yh.state())).mode,2)
    report.photo=await p.evaluate(async()=>{
      document.getElementById('save').click()
      const photo=document.getElementById('photo')
      await photo.decode()
      return [photo.naturalWidth,photo.naturalHeight,document.getElementById('download').download]
    })
    assert.deepEqual(report.photo,[2560,1600,'聿初_自由步行_日落.png'])
    await p.keyboard.press('Escape')
    await p.evaluate(()=>document.querySelectorAll('#time button')[1].click())
    assert.deepEqual(await position(),{x:report.waypoints.at(-1).x,y:report.waypoints.at(-1).y,z:report.waypoints.at(-1).z})
    await p.keyboard.press('Escape')
    assert.equal(await code(),initial)
    assert.deepEqual(report.errors,[])
    await thumbnailSheet(images,path.join(out,'trail.jpg'),2,520,325)
    report.passed=true
    console.log('PASS gate to pitch with directional keys')
  }finally{
    save(path.join(out,'path.json'),report)
    await b.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
