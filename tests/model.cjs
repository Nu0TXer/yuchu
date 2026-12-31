// Independently verify the stricter GLB subset consumed by the inline viewer.
const {fs,assert,root,path}=require('./util.cjs')
const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex')
function inspect(bytes) {
  const magic=bytes.toString('ascii',0,4), version=bytes.readUInt32LE(4), jsonLen=bytes.readUInt32LE(12)
  assert.deepEqual([magic,version,bytes.readUInt32LE(8),bytes.toString('ascii',16,20)],['glTF',2,bytes.length,'JSON'])
  const data=JSON.parse(bytes.subarray(20,20+jsonLen)), start=28+jsonLen
  assert.equal(bytes.toString('ascii',start-4,start),'BIN\0')
  assert.equal(bytes.readUInt32LE(start-8),bytes.length-start)
  assert.equal(data.buffers.length,1)
  assert.equal(data.buffers[0].byteLength,bytes.length-start)
  assert.equal(data.nodes.length,data.meshes.length)
  assert.deepEqual(data.scenes[data.scene].nodes,data.nodes.map((_,i)=>i))
  assert.equal(new Set(data.meshes.map(m=>m.name)).size,data.meshes.length)
  let triangles=0
  const groups=[],palette=new Set()
  function array(ix,Type,channels) {
    const a=data.accessors[ix],view=data.bufferViews[a.bufferView],offset=view.byteOffset||0
    assert.equal(view.buffer,0)
    assert.equal(a.byteOffset||0,0)
    assert(!view.byteStride)
    assert(!a.sparse)
    assert.equal(view.byteLength,a.count*channels*Type.BYTES_PER_ELEMENT)
    assert(offset>=0&&start+offset+view.byteLength<=bytes.length)
    return new Type(bytes.buffer,bytes.byteOffset+start+offset,a.count*channels)
  }
  for (const [i,m] of data.meshes.entries()) {
    assert.equal(data.nodes[i].mesh,i)
    for(const f of ['scale','rotation','translation','matrix','children']) assert(!(f in data.nodes[i]))
    assert.equal(m.primitives.length,1)
    const p=m.primitives[0],ix=p.attributes.POSITION,jx=p.attributes.COLOR_0
    assert.equal(p.mode??4,4)
    assert(!('indices' in p))
    assert(data.materials[p.material].doubleSided)
    const v=data.accessors[ix],c=data.accessors[jx]
    assert.deepEqual([v.componentType,v.type,c.componentType,c.type,c.normalized],[5126,'VEC3',5121,'VEC4',true])
    assert(v.count>0&&v.count%3===0&&v.count===c.count)
    const pos=array(ix,Float32Array,3), rgba=array(jx,Uint8Array,4)
    const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
    for (let k=0;k<pos.length;k++) {
      const q=pos[k],axis=k%3
      assert(Number.isFinite(q)&&Math.abs(q)<1000)
      if(q<low[axis]) low[axis]=q
      if(q>high[axis]) high[axis]=q
    }
    low.forEach((x,j)=>{assert(Math.abs(x-v.min[j])<1e-5);assert(Math.abs(high[j]-v.max[j])<1e-5)})
    for (let k=0;k<pos.length;k+=9) {
      const a=pos[k+3]-pos[k],b=pos[k+4]-pos[k+1],c=pos[k+5]-pos[k+2]
      const d=pos[k+6]-pos[k],e=pos[k+7]-pos[k+1],f=pos[k+8]-pos[k+2]
      if (!(Math.hypot(b*f-e*c,c*d-a*f,a*e-b*d)>1e-10)) throw Error(m.name+' degenerate #'+(k/9))
    }
    for (let k=0;k<rgba.length;k+=12) {
      assert.equal(rgba[k+3],255)
      for(let j=k;j<k+4;j++) assert(rgba[j]===rgba[j+4]&&rgba[j]===rgba[j+8])
      palette.add((rgba[k]<<16)+(rgba[k+1]<<8)+rgba[k+2])
    }
    triangles+=v.count/3
    groups.push({name:m.name,triangles:v.count/3,min:low,max:high,material:data.materials[p.material].name})
  }
  return {sha256:digest(bytes),bytes:bytes.length,meshes:groups.length,triangles,colors:palette.size,groups}
}
function verifyMain() {
  const b=fs.readFileSync(path.join(root,'yuhuai.glb')), info=inspect(b)
  const expected=require('./expected.json')
  assert.equal(info.triangles,expected.triangles,'三角面数发生变化。确认是预期的模型修改后再更新 tests/expected.json')
  assert.equal(info.meshes,expected.meshes)
  assert(info.colors>100)
  for(const re of [/window/i,/lamp/i]) assert(info.groups.some(g=>re.test(g.name)),'缺少独立灯光组 '+re)
  const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8')
  assert(html.includes(b.toString('base64')),'请先运行 python src/build.py，将最终 GLB 写入离线网页')
  for (const file of ['scenes.js','outskirts.js','renderer.js','webgl.js','footing.js','foot.js','control.js']) {
    const source=fs.readFileSync(path.join(root,'src',file),'utf8').replaceAll('\r\n','\n')
    assert(html.includes(source.trim()),file+' 未同步至网页')
  }
  info.htmlBytes=Buffer.byteLength(html)
  info.htmlSha256=digest(html)
  return {b,info}
}
module.exports={inspect,verifyMain,digest}
if(require.main===module) console.log(inspect(fs.readFileSync(process.argv[2]||path.join(root,'yuhuai.glb'))))
