// Index actual Cycles frame metadata. Omit the machine's .blend file path
// from the portable PNGs while preserving all compressed pixel bytes.
const {fs,assert,path,root,save}=require('./util.cjs')
const {digest}=require('./model.cjs')
const file = name=>path.join(root,name)
const blend = require('../inspection/blender.json')
const views = require('../views.json')
assert.equal(blend.glb,digest(fs.readFileSync(file('yuhuai.glb'))))
assert.equal(blend.blend,digest(fs.readFileSync(file('yuhuai.blend'))))
const frames=views.map(({name},i)=>{
  const fn='cycles-'+String(i).padStart(2,'0')+'.png'
  const dest=file('renders/'+fn), src=fs.readFileSync(dest)
  assert.equal(src.toString('ascii',1,4),'PNG')
  const width=src.readUInt32BE(16),height=src.readUInt32BE(20)
  assert.equal(width,2048)
  assert.equal(height,i===7?1536:1280)
  const fields={},chunks=[src.subarray(0,8)],data=[]
  for(let at=8;at<src.length;){
    const type=src.toString('ascii',at+4,at+8)
    const end=at+12+src.readUInt32BE(at)
    assert(end<=src.length)
    const body=src.subarray(at+8,end-4)
    let keep=true
    if(type==='tEXt') {
      const [key,value]=body.toString('utf8').split('\0')
      if(key==='File') keep=false
      else fields[key]=value
    }
    if(type==='IDAT') data.push(body)
    if(keep)chunks.push(src.subarray(at,end))
    at=end
  }
  assert.equal(+fields.Frame,1+24*i)
  assert(fields.Camera.endsWith(name))
  assert.equal(+fields['cycles.ViewLayer.samples'],32)
  const clean=Buffer.concat(chunks)
  if(clean.length!==src.length)fs.writeFileSync(dest,clean)
  return {file:fn,width,height,name,frame:+fields.Frame,seconds:fields.RenderTime,
    samples:+fields['cycles.ViewLayer.samples'],sha256:digest(clean),idat:digest(Buffer.concat(data))}
})
save(file('renders/cycles.json'),{glb:blend.glb,blend:blend.blend,frames})
console.log('Verified Cycles PNG metadata, frames, samples and IDAT hashes:',frames.length)
