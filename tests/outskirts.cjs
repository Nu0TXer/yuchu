// Optional first argument points to an unmodified copy of b301e3c:dist/index.html.
// Without the old file the packaged reference captures remain available.
const {fs,path,root,assert,launch,sharp,dir,save,thumbnailSheet}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const {r,geometry}=require('./frames.cjs')
const {digest}=require('./model.cjs')
const dist=path.join(root,'dist/index.html'),out=dir('inspection/outskirts')
const source=fs.readFileSync(path.join(root,'src/outskirts.js'))
const oldSha='5e0844ad180a3f27cb3b4f1891f0c759b2ed405c3923435a4511efae7c25018f'
const glb=fs.readFileSync(path.join(root,'yuhuai.glb')),g=geometry(glb)
const terrain=require('../src/footing.js')(g)
const shotList=[
  ['factory','天山北路对街',0,55,1,3.14159,-.06],
  ['east','临街底商与高层',47,59,1,-1.27,-.26],
  ['corner','天山北路向春江路',-53,45,1,1.57,-.1],
  ['lane','春江路尽头的林荫巷',-28.6,-92,1,0,-.19],
  ['school','西侧横巷与场地',-48,-52,0,1.571,-.071],
  ['towers','东侧住区与陶瓦屋顶',56.8,-36,1,-1.69,-.6],
  ['dusk','过街处的晚霞',-19,54,2,2.85,0],
  ['night','后街窗灯',-28.6,-92,3,-.3,-.27]
].map(([id,title,x,z,t,a,e])=>({id,title,x,z,t,a,e,code:'#yh/f,'+[x,z,t,a,e].join(',')}))
const report={htmlSha256:digest(fs.readFileSync(dist)),source:digest(source),glb:digest(glb),oldSha,shots:shotList,errors:[],passed:false}
function geometryChecks(){
  const town=r.outskirts(g)
  assert.strictEqual(r.outskirts(g),town)
  const {blocks,trunks,roads,parking,groups}=town
  assert.equal(town.p.length,9*town.light.length)
  assert.equal(groups.reduce((n,q)=>n+q.count,0),town.size/3)
  assert(town.p.every(Number.isFinite)&&town.nm.every(Number.isFinite))
  for(let i=0;i<town.nm.length;i+=3){
    assert(Math.abs(Math.hypot(town.nm[i],town.nm[i+1],town.nm[i+2])-1)<1e-5)
    if(town.light[i/3]&&town.light[i/3]!==255)assert(town.surface[i/3]===1)
  }
  for(const [i,a] of blocks.entries()){
    assert(a.x+a.w/2<-55||a.x-a.w/2>59||a.z-a.d/2>70||a.z+a.d/2< -95,'inside the main model '+JSON.stringify(a))
    for(const b of blocks.slice(i+1)){
      assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.z-b.z)>=(a.d+b.d)/2,'overlapping masses')
    }
    for(const b of trunks)assert(Math.abs(a.x-b.x)>a.w/2+.1||Math.abs(a.z-b.z)>a.d/2+.1,'trunk in building')
  }
  for(const c of parking)for(const q of trunks){
    const x=q.x-c.x,z=q.z-c.z,k=Math.cos(c.angle),s=Math.sin(c.angle)
    assert(Math.abs(x*k+z*s)>1.35||Math.abs(z*k-x*s)>.69,'parking obstruction')
  }
  for(const [name,x,z] of [['Tianshan',-54,51],['Tianshan',58,51],['West lane',-54,-52],['Rear',-54,-83],['Rear',58,-83]]){
    assert(roads.some(q=>q.name===name&&q.x1<=x&&q.x2>=x&&q.z1<z&&q.z2>z&&Math.abs(q.y-1.606)<.001))
  }
  const factory=blocks.find(b=>b.type==='shed'&&b.w>100)
  assert(factory&&factory.z>90&&factory.z<99&&factory.h<6&&factory.floors===1)
  assert.equal(blocks.filter(b=>b.type==='tile'&&b.x>60&&b.floors>=22).length,8)
  const rear=[]
  for(const x of [-47,-38,-15,-5,6,22,33,45,54]){
    let roof=0
    for(let i=0;i<g.part.length;i++){
      if(g.names[g.part[i]]==='District - Far street'&&Math.abs(g.p[9*i]-x)<2.35)roof=Math.max(roof,g.p[9*i+1])
    }
    assert(roof>10&&((roof>24)===([-47,-38,22,33,45].includes(x))))
    rear.push({x,roof})
  }
  report.geometry={triangles:town.size/3,groups,blocks,roads,rear,trees:trunks.length,parking:parking.length}
}
async function main(){
  geometryChecks()
  const browser=await launch(),pairs=[]
  try{
    const before=process.argv[2]
    if(before)assert.equal(digest(fs.readFileSync(before)),oldSha)
    const p=await browser.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'})
    p.on('pageerror',e=>report.errors.push(e.message))
    for(const step of before?['old','now']:['now']){
      const url=pathToFileURL(step==='old'?path.resolve(before):dist).href
      for(const q of shotList){
        await p.goto(url+q.code)
        await p.waitForFunction(v=>window.yh?.state().ready&&yh.state().foot&&yh.shareCode()===v,q.code,{timeout:9000})
        const s=await p.evaluate(()=>yh.state())
        assert.deepEqual(s.foot,terrain.locate(q.x,q.z))
        if(step==='old')q.oldPose=s.o
        else{
          if(before){assert.deepEqual(s.o,q.oldPose);delete q.oldPose}
          q.renderer=s.renderer;q.eyeHeight=s.foot.y+terrain.eyeHeight
        }
        await p.waitForTimeout(270)
        await p.screenshot({path:path.join(out,q.id+'-'+step+'.jpg'),type:'jpeg',quality:94})
      }
    }
    for(const q of shotList){
      for(const step of ['old','now']){
        const f=path.join(out,q.id+'-'+step+'.jpg')
        const bytes=fs.readFileSync(f),m=await sharp(bytes).metadata()
        assert.deepEqual([m.width,m.height],[1440,900])
        pairs.push(f);q[step]=digest(bytes)
      }
      assert.notEqual(q.old,q.now)
    }
    const counts=await p.evaluate(()=>({frames:yh.state().frames,groups:g.outskirts.groups.length,faces:g.outskirts.size/3}))
    assert.equal(counts.faces,report.geometry.triangles)
    assert.equal(counts.groups,7)
    await p.keyboard.press('Escape')
    assert(!(await p.evaluate(()=>yh.state().foot)))
    await thumbnailSheet(pairs,path.join(out,'overview.jpg'),2,488,305)
    report.overview=digest(fs.readFileSync(path.join(out,'overview.jpg')))
    assert.deepEqual(report.errors,[])
    assert.equal(digest(fs.readFileSync(dist)),report.htmlSha256)
    report.passed=true
    console.log('PASS',counts,'8 matched street views, all lighting modes')
  }finally{await browser.close();save(path.join(out,'report.json'),report)}
}
main().catch(e=>{console.error(e);process.exitCode=1})
