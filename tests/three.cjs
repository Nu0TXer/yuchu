// Independent cross-check. Nothing from Three.js is copied into dist or the GLB.
const {assert,fs,path,root,save,dir,launch,sharp,thumbnailSheet}=require('./util.cjs')
const {inspect,digest}=require('./model.cjs')
const {createServer}=require('node:http')
const views=require('../views.json')
function threeRoot() {
  if(process.env.THREE_PATH) return path.resolve(process.env.THREE_PATH)
  try {return path.dirname(path.dirname(require.resolve('three')))}
  catch(err) {
    const local=path.resolve(root,'../work/three')
    if(!fs.existsSync(path.join(local,'build/three.module.js'))) throw err
    return local
  }
}
const modules=threeRoot()
const out=dir(process.env.QA_OUT||'inspection/three')
const file=process.argv[2]||path.join(root,'yuhuai.glb')
const bytes=fs.readFileSync(file)
const data=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
function attributeHash(ix) {
  const a=data.accessors[ix],v=data.bufferViews[a.bufferView],start=28+bytes.readUInt32LE(12)+(v.byteOffset||0)
  return digest(bytes.subarray(start,start+v.byteLength))
}
async function main(){
  const exact=inspect(bytes),errors=[]
  const routes=new Map([
    ['/',['text/html','<!doctype html><script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script><body></body>']],
    ['/yuhuai.glb',['model/gltf-binary',bytes]],['/favicon.ico',['image/x-icon','']]
  ])
  for(const url of ['/build/three.module.js','/build/three.core.js','/examples/jsm/loaders/GLTFLoader.js','/examples/jsm/utils/BufferGeometryUtils.js'])
    routes.set(url,['text/javascript',fs.readFileSync(path.join(modules,url))])
  const server=createServer((req,res)=>{
    const found=routes.get(req.url)
    if(!found) {res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':found[0],'Cache-Control':'no-store'})
    res.end(found[1])
  })
  const browser=await launch()
  try {
    await new Promise(done=>server.listen(0,'127.0.0.1',done))
    const origin='http://127.0.0.1:'+server.address().port
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.on('pageerror',err=>errors.push(String(err)))
    page.on('request',req=>{if(!req.url().startsWith(origin+'/')) errors.push('external dependency '+req.url().slice(0,100))})
    await page.goto(origin+'/')
    const report=await page.evaluate(async()=>{
      const T=await import('three')
      const {GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js')
      const model=await new GLTFLoader().loadAsync('./yuhuai.glb')
      const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      document.body.appendChild(renderer.domElement)
      scene.background=new T.Color(0xd8e9eb)
      scene.add(model.scene)
      const bounds=new T.Box3().setFromObject(model.scene)
      const meshes=[]
      const sha=async a=>{
        const check=await crypto.subtle.digest('SHA-256',new Uint8Array(a.buffer,a.byteOffset,a.byteLength))
        return Array.from(new Uint8Array(check),x=>x.toString(16).padStart(2,'0')).join('')
      }
      let triangles=0
      model.scene.traverse(obj=>{if(obj.isMesh) meshes.push(obj)})
      const details=[]
      for(const m of meshes){
        if(!m.material.vertexColors||!m.geometry.attributes.color.normalized) throw Error('Missing normalized vertex colors '+m.name)
        const {position,color}=m.geometry.attributes
        const count=(m.geometry.index||position).count/3
        triangles+=count
        details.push({name:m.name,material:m.material.name,triangles:count,
          positionSha256:await sha(position.array),colorSha256:await sha(color.array)})
      }
      const sky=new T.HemisphereLight(0xf5fbff,0xc9c0b0,1.75)
      const sun=new T.DirectionalLight(0xffefd9,2.2)
      sun.position.set(-42,78,54)
      scene.add(sky,sun)
      window.view=(v,w,h)=>{
        const span=Math.max(v.h,v.w*h/w),d=v.d||210
        const camera=v.projection==='perspective'?
          new T.PerspectiveCamera(360/Math.PI*Math.atan(span/(2*d)),w/h,v.d>=100?12:.05,512):
          new T.OrthographicCamera(-span*w/h/2,span*w/h/2,span/2,-span/2,.05,450)
        camera.position.set(v.x+d*Math.sin(v.a)*Math.cos(v.e),v.y+d*Math.sin(v.e),v.z+d*Math.cos(v.a)*Math.cos(v.e))
        camera.lookAt(v.x,v.y,v.z)
        renderer.setSize(w,h)
        renderer.render(scene,camera)
        return renderer.domElement.toDataURL('image/png').split(',')[1]
      }
      return {revision:T.REVISION,meshes:meshes.length,triangles,details,min:bounds.min.toArray(),max:bounds.max.toArray()}
    })
    assert.equal(report.meshes,exact.meshes)
    assert.equal(report.triangles,exact.triangles)
    for(const [i,m] of report.details.entries()) {
      const attrs=data.meshes[i].primitives[0].attributes
      assert.equal(m.triangles,exact.groups[i].triangles)
      assert.equal(m.positionSha256,attributeHash(attrs.POSITION))
      assert.equal(m.colorSha256,attributeHash(attrs.COLOR_0))
    }
    for(const [field,fn] of [['min',Math.min],['max',Math.max]]) {
      for(const dim of [0,1,2])
        assert(Math.abs(report[field][dim]-fn(...exact.groups.map(g=>g[field][dim])))<1e-4)
    }
    console.log('Three r'+report.revision,report.meshes,report.triangles,report.min,report.max)
    const files=[]
    for(const i of [0,7,4,8,5,9]){
      const image=await page.evaluate(([v,w,h])=>window.view(v,w,h),[views[i],1440,i===7?1080:900])
      const b=Buffer.from(image,'base64')
      const file=path.join(out,'three-'+i+'.jpg')
      await sharp(b).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(file)
      // Crop the outer background margin so an uncropped orthographic plan with more sky
      // is judged on the architecture instead of the flat scene background.
      const viewHeight=i===7?1080:900
      const reduced=await sharp(b).extract({left:216,top:Math.round(.15*viewHeight),width:1008,height:Math.round(.7*viewHeight)})
        .resize(320).removeAlpha().png().toBuffer()
      const stats=await sharp(reduced).stats()
      console.log(i,stats.entropy.toFixed(3),stats.channels.map(c=>Math.round(c.stdev)))
      assert(stats.entropy>3&&stats.channels.some(c=>c.stdev>12),'独立查看器画面不完整 '+views[i].name)
      files.push(file)
    }
    await thumbnailSheet(files,path.join(out,'overview.jpg'),2,600,380)
    assert.deepEqual(errors,[])
    save(path.join(out,'report.json'),{fileSha256:exact.sha256,chromium:browser.version(),...report})
  } finally {server.close();await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
