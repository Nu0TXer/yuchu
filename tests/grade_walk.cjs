// node tests/grade_walk.cjs [path to the original 606e5d1 src/footing.js]
// Use fixed increments to replay the same input against both solvers.
const {assert,root,fs,path,dir,save}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {geometry}=require('./frames.cjs')
const glb=fs.readFileSync(path.join(root,'yuhuai.glb')),g=geometry(glb)
const hash=file=>digest(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'))
const current=require('../src/footing.js')(g)
const reference='3d6a0f2ea1cee4cfc8b4ce68b333b01cfd6de34eecce1166bd47bb4cf20356ca'
const report={glb:digest(glb),solver:hash(path.join(root,'src/footing.js')),
  baseline:reference,ramp:[],replay:[],samples:0,passed:false}
let old
if(process.argv[2]){
  const file=path.resolve(process.argv[2])
  assert.equal(hash(file),reference)
  old=require(file)(g)
}
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' differs from '+b)
function check(p){
  assert(p)
  assert.deepEqual(current.locate(p.x,p.z),p,'Walking pose failed share restoration')
  report.samples++
}

// The eight lanes inside the handrails must each work in both directions.
for(let i=0;i<8;i++){
  const x=-2.55+.2*i
  const start=current.locate(x,-51.75)
  check(start)
  let p=start,peakStep=0,top
  for(const sign of [-1,1]){
    for(let j=0;j<135;j++){
      const q=current.move(p,0,sign*.04)
      check(q)
      near(q.x,x)
      near(q.z,p.z+sign*.04)
      const rise=Math.abs(q.y-p.y)
      assert(rise<.008,'Unexpected discontinuity on the ramp')
      peakStep=Math.max(peakStep,rise)
      if(q.z< -54.55&&q.z> -56.47)near(q.y,1.628+(-54.4-q.z)*.181/2.082,1e-5)
      p=q
    }
    if(sign<0){
      top=p
      near(top.y,1.8075)
      const atWall=current.move(top,0,-30)
      assert(atWall.z> -57.58&&atWall.z< -57.42,'Rear wall')
    }
  }
  near(p.z,start.z)
  near(p.y,start.y)
  report.ramp.push({x,start:start.z,turn:top.z,peakStep})
}

// Measured endpoints from the old solver. Optional original file verifies
// those measurements. Stop short of the support, never pass through its stem.
function replay(name,x,z,dx,dz,count,previous,expected,hit=false){
  function walk(solver){
    let p=solver.locate(x,z)
    assert(p)
    for(let j=0;j<count;j++){
      p=solver.move(p,dx,dz)
      if(solver===current)check(p)
    }
    return p
  }
  if(old){
    const b=walk(old)
    near(b.x,previous[0],.001)
    near(b.z,previous[1],.001)
  }
  const p=walk(current)
  near(p.x,expected[0],.001)
  near(p.z,expected[1],.001)
  if(hit)assert(Math.abs(p.x-x-count*dx)>.1,'Passed through support')
  report.replay.push({name,start:[x,z],increment:[dx,dz],count,previous,end:p})
}
replay('up',-2,-51.75,0,-.04,135,[-2,-54.19],[-2,-57.15])
replay('down',-2,-55.5,0,.04,100,[-2,-54.78],[-2,-51.5])
replay('basket 1',-7,-37.1,.04,0,100,[-4.5999,-37.1061],[-3.84,-37.1],true)
replay('basket 2',-7,-45.04,.04,0,100,[-4.6,-45.0363],[-3.84,-45.04],true)
replay('under canopy',-24.125,-25.5,-.04,0,65,[-24.3859,-26.0741],[-26.725,-25.5])
replay('beside trunk',-24.125,-26,-.04,0,70,[-24.4833,-26.4358],[-25.045,-26],true)
replay('back to fence',-26.7,-25.5,.04,0,75,[-25.58,-25.5],[-23.9,-25.5],true)
report.passed=true
save(path.join(dir('inspection/walkfix'),'grade.json'),report)
console.log('PASS',report.samples,'poses, 8 ramp round trips, 7 contact replays')
