const {sharp,path,root,fs,assert}=require('./util.cjs')
const r=require('../src/renderer.js')
const {digest}=require('./model.cjs')
const views=require('../views.json')
const map={name:'俯视',projection:'orthographic',a:0,e:Math.PI/2,x:-1.5,y:5,z:-12.5,w:115,h:174}
function geometry(b){
  return r.model(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
}
function camera(o,w,h) {
  const {a,e,x,y,z,projection}=o
  const distance=projection==='perspective'?o.d:null
  const out=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)]
  const target=[x,y,z], width=Math.max(o.w,o.h*w/h)
  const extra=distance?{
    eye:target.map((q,i)=>q+out[i]*distance),
    horizontalFovDeg:Math.atan(width/(2*distance))*360/Math.PI,
    verticalFovDeg:Math.atan(width*h/(2*w*distance))*360/Math.PI
  }:{horizontalSpan:width,verticalSpan:width*h/w}
  return {name:o.name,projection,target,out,a,e,w:o.w,h:o.h,distance,...extra}
}
async function render(g,o,width,height,mode=1,supersample=1.5) {
  const w=Math.round(width*supersample),h=Math.round(height*supersample)
  const {pixels,camV}=r.render(g,o,w,h,mode,false,false,true)
  assert.equal(pixels.length,w*h*4)
  const [u,v]=r.pt(camV,[o.x,o.y,o.z])
  assert(Math.abs(u/w-.5)<.03 && Math.abs(v/h-.5)<.03,'取景目标应接近画心')
  const image=sharp(Buffer.from(pixels),{raw:{width:w,height:h,channels:4}}).removeAlpha().resize(width,height)
  const png=await image.png({compressionLevel:6}).toBuffer()
  const small=await sharp(png).resize(160,100,{fit:'fill'}).raw().toBuffer()
  const stats=await sharp(small,{raw:{width:160,height:100,channels:3}}).stats()
  assert(stats.channels.some(s=>s.stdev>=9),'画面缺少层次 '+o.name)
  assert(stats.entropy>3,'画面信息不足 '+o.name)
  return {png,small,meta:{camera:camera(o,width,height),width,height,mode,lighting:r.themes[mode].name,sha256:digest(png),
    rgb:stats.channels.map(c=>+c.mean.toFixed(2)),entropy:+stats.entropy.toFixed(3)}}
}
module.exports={geometry,render,camera,views,r,map}
