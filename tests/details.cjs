// Extra calibrated studies using the production GLB and its CPU rasterizer.
// They do not change the 10 interactive presets stored in views.json.
const {fs,path,root,save,dir,thumbnailSheet}=require('./util.cjs')
const {geometry,render}=require('./frames.cjs')
const {digest}=require('./model.cjs')
const bytes=fs.readFileSync(path.join(root,'yuhuai.glb')),g=geometry(bytes)
const look=(name,x0,y0,z0,x,y,z,w,h)=>({name,projection:'perspective',x,y,z,w,h,d:Math.hypot(x-x0,y-y0,z-z0),a:Math.atan2(x0-x,z0-z),e:Math.atan2(y0-y,Math.hypot(x-x0,z-z0))})
const shots=[
  look('门厅书球',1.63,3.34,26.83,.12,3.53,20.1,9.78,6.4),
  look('篮球场反拍',-11.93,2.63,-51.24,-2,9.4,-3.66,60,33.75),
  look('前坪望东塔',-6.88,2.48,29.44,4,8.18,20,31.23,20.34),
  look('中轴高位',0,14.94,50.8,0,9.47,15.12,40.7,24.8),
  look('绿茵场回望',12.6,2.63,-37,0,7.96,-3,48,31)
]
async function main(){
  const where=dir('renders'),links=[],report={glb:digest(bytes),frames:[]}
  for(let [i,o] of shots.entries()){
    const file='study-'+(i+1)+'.png'
    const {png,meta}=await render(g,o,2048,1280,1,1.9)
    fs.writeFileSync(path.join(where,file),png)
    report.frames.push({file,...meta})
    links.push(path.join(where,file))
  }
  save(path.join(where,'studies.json'),report)
  const cycles=Array.from({length:10},(_,i)=>path.join(where,'cycles-0'+i+'.png'))
  if(cycles.every(f=>fs.existsSync(f))) await thumbnailSheet(cycles.concat(links),path.join(where,'overview.jpg'),3,488,322)
}
main().catch(e=>{console.error(e);process.exitCode=1})

