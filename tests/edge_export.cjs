// Binary pipe for edge_blender.py. The web renderer is the single source of
// the scenery, eye heights and lens. No geometry is written into the GLB.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const root=path.join(__dirname,'..')
const r=require('../src/renderer.js')
const createFooting=require('../src/footing.js')
const read=name=>fs.readFileSync(path.join(root,name))
const digest=b=>createHash('sha256').update(b).digest('hex')
const glb=read('yuhuai.glb')
const g=r.model(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength))
const town=r.outskirts(g),triangles=town.size/3
assert(Number.isInteger(triangles)&&triangles>0)
const groups=town.groups
let next=0
for(const {name,first,count} of groups){
  assert(name&&first===next&&Number.isInteger(count)&&count>0,'non-contiguous group '+name)
  next+=count
}
assert.equal(next,triangles)

const terrain=createFooting(g)
const cameras=[
  ['后街',-28.6,-92,0,.15],
  ['西侧街口',-53,44,Math.PI/2,.035],
  ['东侧街口',57,46,-Math.PI/2,.035],
  ['天山北路',1,65,Math.PI,-.13],
  ['校门外',0,45.5,0,-.22]
].map(([name,x,z,a,e])=>{
  const pos=terrain.locate(x,z)
  assert(pos,'unreachable camera '+name)
  const d=10,n=r.basis(a,e)[2]
  const cam=r.cam({projection:'perspective',foot:true,w:13.5,h:13.5,a,e,d,
    x:x-d*n[0],y:pos.y+terrain.eyeHeight-d*n[1],z:z-d*n[2]},1600,1000)
  return {name,eye:cam.eye,basis:cam.b,lens:36*cam.k*d/1600}
})
const header={triangles,groups,cameras,source:digest(read('src/outskirts.js')),glb:digest(glb)}
const arrays=[town.p,town.nm,town.col,town.light]
assert.equal(require('node:os').endianness(),'LE')
for(const [i,arr] of arrays.entries()){
  assert.equal(arr.byteLength,triangles*[36,12,3,1][i])
  if(i<2)assert(arr.every(Number.isFinite),'invalid position or normal')
}
assert(!process.stdout.isTTY,'Run tests/edge_blender.py in Blender')
process.stdout.write(JSON.stringify(header)+'\n')
for(const a of arrays)process.stdout.write(Buffer.from(a.buffer,a.byteOffset,a.byteLength))
