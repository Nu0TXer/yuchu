// node tests/footing.cjs [report.json] — numerical checks against the actual GLB.
// Use a separate Three.js closest-point query for head and torso clearance.
'use strict'
const {assert,root,path,dir,save,fs}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {geometry}=require('./frames.cjs')
const {pathToFileURL}=require('node:url')
const createFooting=require('../src/footing.js')
const glb=fs.readFileSync(path.join(root,'yuhuai.glb')),g=geometry(glb)
const {spawn,move,locate,eyeHeight,radius}=createFooting(g)
const result={glb:digest(glb),solver:digest(fs.readFileSync(path.join(root,'src/footing.js'),'utf8').replaceAll('\r\n','\n')),spawn,eyeHeight,radius}
const near=(v,t,tol=1e-5)=>assert(Math.abs(v-t)<tol,v+' ≠ '+t)
const samples=[]
function record(q){
  const check=locate(q.x,q.z)
  assert(check,'未能还原步行点 '+JSON.stringify(q))
  near(check.y,q.y)
  samples.push(q)
  return q
}
function at(x,z){
  const pos=locate(x,z)
  assert(pos,'不可通行 '+[x,z])
  return record(pos)
}
function route(name,path){
  const start=samples.length
  let maxStep=0
  for(const pts of [path,[...path].reverse()]){
    let p=at(...pts[0])
    for(const [x,z] of pts.slice(1)){
      const count=Math.ceil(Math.hypot(x-p.x,z-p.z)/.04)
      for(let k=count;k>0;k--){
        const q=record(move(p,(x-p.x)/k,(z-p.z)/k))
        maxStep=Math.max(maxStep,Math.abs(q.y-p.y))
        near(Math.hypot(q.x-p.x,q.z-p.z),Math.hypot(x-p.x,z-p.z)/k)
        p=q
      }
      near(p.x,x);near(p.z,z)
    }
  }
  assert(maxStep<=.15)
  return {name,path,samples:samples.length-start,maxStep}
}
async function main(){
  near(spawn.x,0);near(spawn.z,45.5);near(spawn.y,1.606)
  const grade=[
    [0,42,1.606],[0,41.14,1.65],[0,36,1.698],
    [-25.56,-12.05,1.606],[-24.56,-12.05,1.63],[-20,-12.05,1.658],
    [0,9.65,1.805],[1,-5,2.0135],[1,-8.3,1.8825],[1,-12,1.654],
    [4.81,-16,1.628+.026/3],[13,-38,1.683]
  ]
  for(const [x,z,y] of grade)near(at(x,z).y,y)
  result.elevations=grade
  result.routes=[
    route('正门、地球仪东侧、天井、操场',[[0,45.5],[0,28],[5.2,28],[5.2,9.65],[3.4,9.65],[3.4,-3],[4.81,-3],[4.81,-38],[13,-38]]),
    route('春江路、侧门、雨棚、篮球场',[[-28.6,-12.05],[-20,-12.05],[-20,-33],[-12,-33],[-12,-37]]),
    route('主席台台阶',[[1,-12],[1,-5]]),
    route('过街横道、校外步道、正门',[[-18.2,64],[-18.2,39],[0,39],[0,31]]),
    route('春江路至后街',[[-28.6,36],[-28.6,-83],[35,-83]])
  ]
  // A single large move is intentional. Even a missing input frame may not
  // carry the walker through the thin side rails or the gate from either side.
  const stops=[
    ['地球仪花坛',0,45.5,0,-70,'z',21.42,21.57],
    ['校门里侧',-3.3,33,0,55,'z',35,35.15],['校门外侧',3.3,40,0,-90,'z',36.85,37],
    ['东侧楼梯',0,27,30,0,'x',8.9,9.1],['西侧楼梯',0,27,-30,0,'x',-9.1,-8.9],
    ['西侧围栏',-28.6,-20,40,0,'x',-23.94,-23.78],['大厅墙面',0,10,0,22,'z',17.5,17.61],
    ['球门',13.15,-38,0,36,'z',-24.69,-24.54],['分隔带',0,45.5,0,40,'z',49.4,49.51],
    ['东侧边界',0,-83,250,0,'x',57.7,57.81],['后街边界',-28.6,31,0,-228,'z',-93.81,-93.7]
  ]
  result.stops=stops.map(([name,x,z,dx,dz,key,min,max])=>{
    const hit=record(move(at(x,z),dx,dz))
    assert(hit[key]>=min&&hit[key]<=max,name+JSON.stringify(hit))
    return {name,from:[x,z],delta:[dx,dz],hit}
  })
  const slide=record(move(at(-28.6,-20),12,-8))
  assert(slide.x< -23.8&&slide.z< -27.9)
  const blocked=[[17,20],[-17,20],[-42.13,28.31],[-46.23,-66.87],[42.7,5.37],[42.12,-38.56],[42.43,-65.76],
    [10,-70],[0,18],[0,51],[-7,35.8],[-3.296,36],[0,-4.266],[0,20.1],[4,-300],[99,0],
    // A horizontal slice alone admitted these isolated pockets inside the
    // glass towers, low planters and the strips behind the rear buildings.
    [10.76,28.8],[-10.76,28.8],[2.3,20.2],[-2.3,20.2],[25.6,-93.7],[-10.2,-93.8]]
  for(const [x,z] of blocked)assert.equal(locate(x,z),null,'非法分享机位 '+[x,z])
  result.invalidPositions=blocked
  assert.equal(locate(NaN,0),null);assert.equal(locate(0,Infinity),null)
  // Simulate direct links on a fresh load. A legitimate link must preserve
  // the exact walking position even in a gap narrower than the search grid.
  const valid=[[10.76,30.2],[-10.76,30.2],[2.3,21.8],[-2.3,21.8],[-28.6,-92],
    [-46.09746692174889,37.725591630179395],[-2.9177910547137844,-76.31197956736918],
    [9.143689765693514,41.596806382300485],...result.routes.map(r=>r.path.at(-1))]
  for(const [x,z] of valid){
    const restored=createFooting(g).locate(x,z)
    assert(restored,'有效步行位置未能恢复 '+[x,z])
    assert.deepEqual([restored.x,restored.z],[x,z])
    record(restored)
  }
  result.restoredPositions=valid
  // Include oblique contacts on other parts of the site. Record the seed for
  // reproducibility, then check every position against raw triangles below.
  let seed=result.seed=246801
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  for(let i=0;i<5000;i++){
    const p=locate(-54+112*random(),-93+161*random())
    if(!p)continue
    record(p)
    const a=random()*2*Math.PI
    record(move(p,4*Math.cos(a),4*Math.sin(a)))
  }
  let three
  try{three=require('three')}catch{
    const dep=process.env.THREE_PATH||path.join(root,'../work/three')
    three=await import(pathToFileURL(path.join(dep,'build/three.core.js')).href)
  }
  const {Vector3,Triangle}=three
  const cells=new Map(),key=(x,z)=>x*1024+z
  for(const {x,y,z} of samples){
    const k=key(Math.floor(x),Math.floor(z))
    if(!cells.has(k))cells.set(k,[])
    for(const offset of [.48,eyeHeight])cells.get(k).push(new Vector3(x,y+offset,z))
  }
  // Search all triangle boxes within .25 units. Shortlist by world-space
  // bounds only, then evaluate the full three-dimensional point distance.
  const {p}=g,tri=new Triangle(),hit=new Vector3()
  let min=.25,nearest=null
  for(let i=0;i<p.length;i+=9){
    if(Math.min(p[i+1],p[i+4],p[i+7])>3.25||Math.max(p[i+1],p[i+4],p[i+7])<1.8)continue
    tri.a.fromArray(p,i);tri.b.fromArray(p,i+3);tri.c.fromArray(p,i+6)
    const x0=Math.floor(Math.min(p[i],p[i+3],p[i+6])-min),x1=Math.floor(Math.max(p[i],p[i+3],p[i+6])+min)
    const z0=Math.floor(Math.min(p[i+2],p[i+5],p[i+8])-min),z1=Math.floor(Math.max(p[i+2],p[i+5],p[i+8])+min)
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const points=cells.get(key(x,z))
      if(!points)continue
      for(const q of points){
        tri.closestPointToPoint(q,hit)
        const d=hit.distanceTo(q)
        if(d<min){min=d;nearest={group:g.names[g.part[i/9]],point:q.toArray(),surface:hit.toArray()}}
      }
    }
  }
  result.clearance={positions:samples.length,queries:samples.length*2,min,nearest}
  assert(min>=radius,JSON.stringify(result.clearance))
  result.passed=true
  save(process.argv[2]||path.join(dir('inspection/foot'),'terrain.json'),result)
  console.log('PASS',result.routes.length,'round trips,',stops.length,'stops,',samples.length,'positions, minimum 3D clearance',min)
}
main().catch(e=>{console.error(e);process.exitCode=1})
