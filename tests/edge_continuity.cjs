// Compare actual mesh vertices on both sides of the foreground / scenery seam.
const {assert,fs,path,root,dir,save}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {geometry,r}=require('./frames.cjs')
const bytes=fs.readFileSync(path.join(root,'yuhuai.glb'))
const g=geometry(bytes),town=r.outskirts(g)
const report={glb:digest(bytes),source:digest(fs.readFileSync(path.join(root,'src/outskirts.js'))),
  triangles:town.size/3,trees:town.trunks.length,cars:town.parking.length,lamps:town.lamps.length,
  profiles:[],dashes:[],passed:false}
const key=(x,y,z)=>[x,y,z].map(v=>v.toFixed(4)).join(',')
function vertices(mesh){
  const marks=new Set()
  for(let i=0;i<mesh.p.length;i+=3){
    const x=mesh.p[i],y=mesh.p[i+1],z=mesh.p[i+2]
    if(y<1.60||y>1.82||Math.abs(x)<50||Math.abs(x)>63||Math.abs(mesh.nm[3*Math.floor(i/9)+1])<.1)continue
    marks.add(key(x,y,z))
  }
  return (x,y,z)=>assert(marks.has(key(x,y,z)),'Missing '+(mesh===g?'main':'edge')+' vertex '+key(x,y,z))
}
const main=vertices(g),outer=vertices(town)
for(const x of [-54,58]){
  const pairs=[[1.606,42],[1.606,60],[1.606,49.69],[1.812,49.88],[1.812,50],
    [1.812,52],[1.812,52.12],[1.606,52.31],[1.617,42.16],[1.617,42.235],
    [1.694,62.54],[1.635,63.9],[1.635,65.98],[1.694,67.17]]
  for(const z of [49.5,52.5,59.81])pairs.push([1.617,z-.0375],[1.617,z+.0375])
  if(x===58)pairs.push([1.701,38.8725],[1.701,39.1475],[1.7,41.8],[1.7,42])
  for(const [y,z] of pairs){main(x,y,z);outer(x,y,z)}
  report.profiles.push({x,pairs})
}
function dash(left,z,length,width,height,direction){
  const right=left+length
  for(const x of [left,right])for(const edge of [z-width/2,z+width/2]){
    main(x,height,edge)
    outer(x+direction*4,height,edge)
  }
  report.dashes.push({z,left,right,direction,gap:4-length})
}
for(const z of [43.925,45.85,47.775,54.225,56.15,58.075]){
  dash(-52.81,z,1.86,.078,1.618,-1)
  dash(56.24,z,1.82,.08,1.618,1)
}
dash(-53.58,-52,1.68,.064,1.617,-1)
dash(-53.635,-83,1.87,.069,1.617,-1)
dash(54.365,-83,1.87,.069,1.617,1)
for(const {x,z} of town.trunks)
  assert(x<=-54.5||x>=58.5||z<=-94.5||z>=69.5,'Background tree in foreground '+[x,z])
for(const {x,z,angle} of town.parking)for(const post of town.lamps){
  const c=Math.cos(angle),s=Math.sin(angle),u=post.x-x,v=post.z-z
  assert(Math.abs(u*c+v*s)>1.35||Math.abs(v*c-u*s)>.69,'Lamp in car '+[x,z])
}
assert(town.lamps.some(v=>v.x===72&&v.z===69.69))
assert(town.parking.some(v=>v.x===74&&v.z===69.495))
assert(town.trunks.length>600&&town.lamps.length>=22&&town.parking.length>=79)
report.passed=true
save(path.join(dir('inspection/walkfix'),'edge.json'),report)
console.log('PASS',report.profiles.reduce((n,p)=>n+p.pairs.length,0),'pairs,',report.dashes.length,
  'dash rows,',report.trees,'trees,',report.cars*report.lamps,'vehicle and light checks')
