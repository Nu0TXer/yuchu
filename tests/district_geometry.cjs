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
const lamp='Furniture - Street lighting'
const retained=Object.keys(base).filter(k=>k!==lamp&&!civil.includes(k)&&!k.startsWith('District - '))
for(const k of retained)assert(current[k]&&base[k].every((v,i)=>current[k][i].equals(v)),k)
// Allow only the buried ends of the six identified poles to move. Compare
// every other vertex of this group as well as its colours to the old model.
const [oldPoles,oldPaint]=base[lamp],[poles,paint]=current[lamp]
assert(oldPaint.equals(paint)&&oldPoles.length===poles.length)
const street=current['Stone - Streets and courts'][0]
const floor=new Float32Array(street.buffer,street.byteOffset,street.length/4)
function paving(x,z){
  let y=-Infinity
  for(let i=0;i<floor.length;i+=9){
    const ax=floor[i],az=floor[i+2],bx=floor[i+3]-ax,bz=floor[i+5]-az
    const cx=floor[i+6]-ax,cz=floor[i+8]-az,det=bx*cz-bz*cx
    if(det>=-1e-8)continue
    const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)
      y=Math.max(y,floor[i+1]+u*(floor[i+4]-floor[i+1])+v*(floor[i+7]-floor[i+1]))
  }
  return y
}
const lamps=[-22.4,24.7].flatMap(x=>[-57.26,-35.21,-19.1,-6.11,4.75,17.7,28.5,34.848]
  .map(z=>({x,z,points:0,oldGap:-Infinity,gap:-Infinity,adjusted:0})))
for(let i=0;i<poles.length;i+=12){
  const x=poles.readFloatLE(i),z=poles.readFloatLE(i+8)
  assert.equal(x,oldPoles.readFloatLE(i));assert.equal(z,oldPoles.readFloatLE(i+8))
  const a=oldPoles.readFloatLE(i+4),y=poles.readFloatLE(i+4)
  const post=lamps.find(q=>Math.hypot(x-q.x,z-q.z)<.062)
  if(!post||a>2){assert.equal(a,y);continue}
  const ground=paving(x,z)
  assert(Number.isFinite(ground)&&y<ground&&ground-y<.033,'灯杆底部未贴地 '+[x,z])
  post.points++
  post.gap=Math.max(post.gap,y-ground)
  post.oldGap=Math.max(post.oldGap,a-ground)
  if(a!==y){
    assert(a>ground&&Math.abs(a-1.663)<1e-5&&Math.abs(ground-y-.004)<.001)
    post.adjusted++
  }
}
assert(lamps.every(q=>q.points===36&&q.adjusted===(q.oldGap>0?q.points:0)))
assert.equal(lamps.filter(q=>q.adjusted).length,6)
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
const report={baseline:digest(previous),glb:info.sha256,retained,lamps,streetMeshes:civil,
  districtTriangles:blocks.reduce((a,g)=>a+g.triangles,0),
  towers:towers.map(({name,min,max})=>({name,min,max})),passed:true}
save(path.join(root,'inspection/district-geometry.json'),report)
console.log('PASS',retained.length,'unchanged meshes, four towers and road boundaries',report.districtTriangles)
