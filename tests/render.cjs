const {fs,path,root,assert,dir,save,thumbnailSheet}=require('./util.cjs')
const {r,views,map,geometry,render}=require('./frames.cjs')
const {verifyMain}=require('./model.cjs')
const expected=require('./expected.json')
function projections() {
  assert.equal(r.tags.length,expected.tags)
  assert.equal(r.scenes.length,expected.views)
  assert.deepEqual(views,r.scenes)
  const src=fs.readFileSync(path.join(root,'src/scenes.js'),'utf8')
  assert.deepEqual(require('node:vm').runInNewContext(src+'\nJSON.stringify(CampusViews)'),JSON.stringify(views))
  for(const [i,v] of views.entries()) {
    assert(v.w>0&&v.h>0&&[v.x,v.y,v.z,v.a,v.e,v.w,v.h].every(Number.isFinite))
    assert(['orthographic','perspective'].includes(v.projection))
    assert.equal(v.projection,[0,4,7,8,9].includes(i)?'perspective':'orthographic')
    if(i===0)assert(v.d>0&&Number.isFinite(v.d))
    const cam=r.cam(v,1600,1000,false,true)
    const offset=(d)=>[v.x+Math.cos(v.a)+d*Math.sin(v.a)*Math.cos(v.e),
      v.y+d*Math.sin(v.e),v.z-Math.sin(v.a)+d*Math.cos(v.a)*Math.cos(v.e)]
    const x=r.pt(cam,[v.x,v.y,v.z])[0]
    const width=d=>r.pt(cam,offset(d))[0]-x
    assert(width(0)>0, v.name+' 左右镜像')
    const perspective=v.projection==='perspective'
    const mag=width(perspective?v.d/2:5)/width(0)
    assert(Math.abs(mag-(perspective?2:1))<.002,v.name+' 投影深度关系错误')
  }
  const plan=r.cam(map,880,1080,false,true)
  assert.equal(plan.d,0)
  assert.equal(map.projection,'orthographic')
  assert.equal(r.pt(plan,[4,9,-30])[0],r.pt(plan,[4,1,-30])[0])
  assert(r.pt(plan,[0,8,36])[1]>540 && r.pt(plan,[-33,2,0])[0]<440)
}
function lightChecks(g){
  const result={litWindowTriangles:0,darkWindowTriangles:0,litLampTriangles:0,shadows:[]}
  for(let i=0;i<g.light.length;i++) {
    const name=g.names[g.part[i]], intensity=g.light[i]
    if(/window/i.test(name)){
      if(!intensity) ++result.darkWindowTriangles
      else {
        assert(Math.abs(g.nm[i*3+1])<.15,'窗灯必须落在近竖直面')
        ++result.litWindowTriangles
      }
    } else if (/lamp/i.test(name)) {
      if(intensity) ++result.litLampTriangles
    } else assert.equal(intensity,0,'非灯具或窗玻璃组不得发光 '+name)
  }
  assert(result.litWindowTriangles>0 && result.darkWindowTriangles>0 && result.litLampTriangles>0)
  for(const theme of r.themes){
    const {ns,light}=r.shadow(g,theme,false)
    let margin=ns
    for(let k=0;k<g.p.length;k+=3) {
      const x=g.p[k]-light.t[0],y=g.p[k+1]-light.t[1],z=g.p[k+2]-light.t[2]
      for(let axis=0;axis<2;axis++) {
        const v=light.b[axis]
        margin=Math.min(margin,ns/2-Math.abs(x*v[0]+y*v[1]+z*v[2])*light.k)
      }
    }
    assert(margin>1,'部分几何超出阴影纹理')
    result.shadows.push({name:theme.name,resolution:ns,minMarginPx:+margin.toFixed(2)})
  }
  return result
}
async function main(){
  const {b,info}=verifyMain()
  projections()
  const g=geometry(b)
  assert.equal(g.size,info.triangles*3)
  // Check every GLB vertex against the preset, including the near corners.
  const c=r.cam(views[0],views[0].w,views[0].h,false,true)
  let margin=1,nearest=Infinity,farthest=0
  for(let i=0;i<g.p.length;i+=3){
    const [x,y,z]=r.pt(c,g.p.subarray(i,i+3))
    margin=Math.min(margin,x/views[0].w,1-x/views[0].w,y/views[0].h,1-y/views[0].h)
    nearest=Math.min(nearest,1/z);farthest=Math.max(farthest,1/z)
  }
  assert(margin>.02&&nearest>12&&farthest<512,'全景超出相机范围')
  info.overview={margin,nearest,farthest}
  info.lighting=lightChecks(g)
  const out=dir('previews'), logs=dir('inspection')
  const shots=[...views.slice(0,7).map(o=>[o,1]),[views[0],3,'全景夜色'],[views[1],2,'正门日落'],
    [views[3],0,'清晨天井'],[views[7],1],[views[8],1],[map,1],[views[2],3,'双塔夜灯'],...views.slice(9).map(o=>[o,1])]
  const files=[],frames=[],samples=[]
  for(const [i,[o,t,title=o.name]] of shots.entries()) {
    const w=o===map?1800:o===views[0]?2560:2048,h=o===map?2900:o===views[7]?1536:w*5/8
    const file=String(i+1).padStart(2,'0')+'_'+title+'.png'
    const {png,small,meta}=await render(g,o,w,h,t,1.75)
    samples.push(small)
    files.push(path.join(out,file))
    fs.writeFileSync(files.at(-1),png)
    frames.push({file,...meta})
    console.log(file,w,h,meta.lighting,meta.rgb)
  }
  assert.equal(new Set(frames.map(f=>f.sha256)).size,frames.length)
  for (const [i,j] of [[0,7],[1,8],[3,9],[2,13]]) {
    const delta=samples[i].reduce((s,x,k)=>s+Math.abs(x-samples[j][k]),0)/samples[i].length
    assert(delta>4,'切换光照后像素差异过小')
    if(frames[j].mode===3) assert(frames[i].rgb[1]>frames[j].rgb[1])
  }
  await thumbnailSheet(files,path.join(logs,'preview-sheet.jpg'),3,456,285)
  save(path.join(logs,'geometry.json'),{...info,renderer:'CPU supersampling 1.75×, Lanczos3',frames})
  console.log('PASS',info.meshes,'meshes',info.triangles,'triangles',info.colors,'colors',frames.length,'frames')
}
main().catch(e=>{console.error(e);process.exitCode=1})
