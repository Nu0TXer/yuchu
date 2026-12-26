// Read the actual GLBs, not the Python constructor parameters.
const {fs,path,root,assert,save}=require('./util.cjs')
const {verifyMain,digest}=require('./model.cjs')
const {b,info}=verifyMain()
const previous=fs.readFileSync(path.join(root,'inspection/before-streets/yuhuai.glb'))
assert.equal(digest(previous),'1d0ac14e63990ec74dead18384f015d10d549b820a9e919465286ff664cc2514')
function attributes(bytes) {
  const n=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+n))
  return Object.fromEntries(doc.meshes.map(mesh=>[mesh.name,['POSITION','COLOR_0'].map(k=>{
    const a=doc.accessors[mesh.primitives[0].attributes[k]]
    const v=doc.bufferViews[a.bufferView],start=28+n+(v.byteOffset||0)
    return bytes.subarray(start,start+v.byteLength)
  })]))
}
const base=attributes(previous),current=attributes(b)
const civil=['Stone - Street island','Stone - Asphalt','Stone - Streets and courts',
  'Stone - Sidewalks','Stone - Street markings','Stone - Median','Foliage - Median hedges']
const retained=Object.keys(base).filter(k=>!civil.includes(k)&&!k.startsWith('District - '))
for(const k of retained)assert(current[k]&&base[k].every((v,i)=>current[k][i].equals(v)),k)
const group=key=>info.groups.find(m=>m.name==='District - '+key)
const towers=info.groups.filter(g=>g.name.startsWith('District - East highrise'))
assert.equal(towers.length,4)
for(const [i,m] of towers.entries()){
  const center=(m.min[2]+m.max[2])/2
  assert(Math.abs(center-[30.41,5.37,-38.56,-65.76][i])<.7)
  assert(m.min[0]>36.5&&m.max[0]<48.5)
  assert(m.max[1]>group('East wings').max[1]+7)
  if(i>1)assert(m.max[1]>towers[i-2].max[1]+4)
}
const west=group('West terraces'),corner=group('Chunjiang corner')
assert(west.max[0]<-33.84&&corner.max[0]<-33.84&&corner.max[1]>west.max[1]+8)
// No housing in the service lane, no garden or low shrubs protruding onto the back road.
for(const n of ['East wings','Street arcade'])assert(group(n).min[0]>=29.92,n)
assert(group('Stone gardens').min[2]>=-80)
assert(group('Far street').max[2]<=-86)
const blocks=info.groups.filter(g=>g.name.startsWith('District - '))
const report={baseline:digest(previous),glb:info.sha256,retained,streetMeshes:civil,
  districtTriangles:blocks.reduce((a,g)=>a+g.triangles,0),
  towers:towers.map(({name,min,max})=>({name,min,max})),passed:true}
save(path.join(root,'inspection/district-geometry.json'),report)
console.log('PASS',retained.length,'unchanged meshes, four towers and road boundaries',report.districtTriangles)
