// Explore the connected component by walking to adjacent samples. Recheck
// restoration and clearance independently against both actual triangle sets.
const {assert,root,path,dir,save,fs}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {geometry,r}=require('./frames.cjs')
const {pathToFileURL}=require('node:url')
const createFooting=require('../src/footing.js')
const read=name=>fs.readFileSync(path.join(root,name))
async function run(){
  let three
  try{three=require('three')}catch{
    const dep=process.env.THREE_PATH||path.join(root,'../work/three')
    three=await import(pathToFileURL(path.join(dep,'build/three.core.js')).href)
  }
  const bytes=read('yuhuai.glb'),g=geometry(bytes),town=r.outskirts(g)
  const {spawn,move,eyeHeight,radius}=createFooting(g)
  const [cx,cz,rx,rz]=g.island,n=8,width=2*rx*n,height=2*rz*n
  const at=(x,z)=>Math.round((z-cz+rz)*n)*width+Math.round((x-cx+rx)*n)
  const grid=new Array(width*height),queue=[at(spawn.x,spawn.z)]
  grid[queue[0]]=spawn
  for(let j=0;j<queue.length;j++){
    const i=queue[j],a=grid[i]
    for(const d of [-1,1,-width,width]){
      if(grid[i+d])continue
      const dx=Math.abs(d)===1?d/n:0,dz=dx?0:d/(width*n)
      const b=move(a,dx,dz)
      if(Math.hypot(b.x-a.x-dx,b.z-a.z-dz)>1e-8)continue
      grid[i+d]={x:a.x+dx,y:b.y,z:a.z+dz}
      queue.push(i+d)
    }
  }
  assert(grid[at(57,65)]&&grid[at(-2,-55)]&&grid[at(-27.5,-78.375)])
  const {locate}=createFooting(g)
  for(const k of queue){
    const p=grid[k],q=locate(p.x,p.z)
    assert(q&&Math.abs(q.y-p.y)<1e-6,'Unrestorable position '+JSON.stringify(p))
  }
  const h=new three.Vector3(),v=new three.Vector3(),tri=new three.Triangle()
  const limit=.20
  let queries=0,near=Infinity,closest
  for(const scene of [g,town]){
    const {p}=scene
    for(let i=0;i<p.length;i+=9){
      const hi=Math.max(p[i+1],p[i+4],p[i+7]),lo=Math.min(p[i+1],p[i+4],p[i+7])
      if(hi<1.86||lo>3.24)continue
      const minX=Math.max(cx-rx+1,Math.ceil((Math.min(p[i],p[i+3],p[i+6])-limit)*n)/n)
      const minZ=Math.max(cz-rz+1,Math.ceil((Math.min(p[i+2],p[i+5],p[i+8])-limit)*n)/n)
      const maxX=Math.min(cx+rx-1,Math.max(p[i],p[i+3],p[i+6])+limit)
      const maxZ=Math.min(cz+rz-1,Math.max(p[i+2],p[i+5],p[i+8])+limit)
      tri.a.fromArray(p,i);tri.b.fromArray(p,i+3);tri.c.fromArray(p,i+6)
      for(let x=minX;x<=maxX;x+=1/n)for(let z=minZ;z<=maxZ;z+=1/n){
        const point=grid[at(x,z)]
        if(!point)continue
        for(const d of [.48,eyeHeight]){
          const y=point.y+d
          if(y-hi>limit||lo-y>limit)continue
          tri.closestPointToPoint(v.set(x,y,z),h)
          queries++
          const distance=h.distanceTo(v)
          if(distance<near){
            near=distance
            closest={point:v.toArray(),surface:h.toArray(),name:scene===g?g.names[g.part[i/9]]:'outer'}
          }
        }
      }
    }
  }
  assert(queue.length>850000&&queries>0&&near>=radius,JSON.stringify({near,closest}))
  const source=name=>digest(read(name).toString().replaceAll('\r\n','\n'))
  save(path.join(dir('inspection/walkfix'),'grid.json'),{passed:true,glb:digest(bytes),solver:source('src/footing.js'),
    source:source('src/outskirts.js'),spacing:1/n,restored:queue.length,queries,near,radius,closest})
  console.log('PASS',queue.length,'restored,',queries,'distance queries, closest',near,closest)
}
run().catch(err=>{console.error(err);process.exitCode=1})
