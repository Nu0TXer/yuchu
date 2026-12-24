// 固定模型坐标系下的取景，不按各自包围盒重新构图。
// node tests/site_compare.cjs       生成 comparisons/site/
// node tests/site_compare.cjs --check   离线验证图像、链接、拖动与触控
const {fs,path,root,dir,save,assert,sharp,launch}=require('./util.cjs')
const {inspect,digest}=require('./model.cjs')
const {geometry,render,r}=require('./frames.cjs')
const {pathToFileURL}=require('node:url')

const out=path.resolve(root,process.env.QA_OUT||'comparisons','site')
const baseline='927a7ba690bfd6b55e3bc06afcef7e3cd1df6ec5'
const read=name=>fs.readFileSync(path.join(root,name))
const rendererHash=()=>digest(read('src/renderer.js').toString('utf8').replace(/\r\n?/g,'\n'))
const data=name=>fs.readFileSync(path.join(out,name))
const index=i=>String(i+1).padStart(2,'0')
const archive=read('inspection/before-site/views.json')
assert.equal(digest(archive),'a79c3ef62f588cf988676abc3342323ab632e3cd132c40a09f25f5b272efea56')
const outside=JSON.parse(archive)[7]

// 由参考帧的手工标点估算，不把照片或外站文件带入成果。
const elevated={
  projection:'perspective',x:-4.24419486,y:1.67,z:41.56213887,
  a:-.918562047,e:.387946157,d:58.20231744,w:86.28025229,h:48.57258648
}
function fitReport(){
  const camera=r.cam(elevated,1080,608,false,true)
  const px=p=>r.pt(camera,p).slice(0,2)
  const round=x=>+x.toFixed(3)
  const rms=values=>round(Math.sqrt(values.reduce((s,x)=>s+x*x,0)/values.length))
  const points=[
    ['西翼前外角',-19.69248,16.392,31.38198,287,119,.93],
    ['西翼前内角',-13.4828,16.392,31.38198,345,111,.75],
    ['西翼外檐后端',-19.81005,16.654,9.39728,130,96,.73],
    ['西前塔顶',-10.76,18.759,26.08,321,77,.93],
    ['东前塔顶',10.76,18.759,26.08,509,57,.93],
    ['西后塔顶',-11.24,18.419,9.65,205,67,.45],
    ['东后塔顶',11.24,18.419,9.65,411,51,.45],
    ['东翼前外角',19.50759,16.4635,31.3212,593,80,.95],
    ['左外门柱顶',-7.61387,6.77,36.67,465,249,.65],
    ['左内门柱顶',-3.296,6.77,36.67,501,233,.9],
    ['右内门柱顶',3.296,6.77,36.67,545,216,.9],
    ['右外门柱顶',7.61387,6.77,36.67,574,207,.9],
    ['左内门柱脚',-3.296,1.646,36.67,501,285,.85],
    ['右内门柱脚',3.296,1.646,36.67,545,265,.85],
    ['右外门柱脚',7.61387,1.646,36.67,574,252,.75]
  ].map(([part,x,y,z,u,v,weight])=>{
    const [a,b]=px([x,y,z])
    return {part,assumedXYZ:[x,y,z],observedPx:[u,v],weight,projectedPx:[round(a),round(b)],offsetPx:round(Math.hypot(a-u,b-v))}
  })
  const lines=[
    ['z',42,[[14,581],[78,547],[431,367],[538,319],[585,291],[623,276],[737,221]]],
    ['z',52.31,[[418,504],[492,455],[361,541],[395,519],[598,385],[564,408]]],
    ['z',60,[[514,599],[584,544],[641,485],[677,448],[711,412]]],
    ['x',-31.6,[[100,397],[174,449]]],
    ['x',-25.56,[[157,342],[257,404]]],
    ['x',-18.2,[[550,415],[625,453]]]
  ].map(([axis,value,observedPx])=>{
    const [[u,v],[u1,v1]]=(axis==='z'?[[-17,1.606,value],[14,1.606,value]]:[[value,1.606,24],[value,1.606,51]]).map(px)
    const dx=u1-u,dy=v1-v
    const offsetPx=observedPx.map(([a,b])=>round(Math.abs((a-u)*dy-(b-v)*dx)/Math.hypot(dx,dy)))
    return {axis,value,assumedY:1.606,observedPx,weight:.4,offsetPx}
  })
  const distances=points.map(p=>p.offsetPx).sort((a,b)=>a-b)
  return {
    reference:'2024 年 7 月，汕头台《今日视线》校门外路口高位画面',
    sourcePixels:[1080,608],principalPointPx:[540,304],focalLengthPx:round(elevated.d*1080/elevated.w),
    method:'按原帧左上角为原点估读像素。固定画心、零横滚和等焦距，忽略镜头畸变。用 SciPy least_squares 拟合眼点、方位、俯角和像素焦距，损失函数 soft_l1，f_scale=7。对控制点的横纵偏差、道路采样点到对应投影直线的垂距分别乘权重，再参与拟合。',
    limitations:'单帧近似取景。三维控制点取自修订阶段模型的翼楼檐角、塔顶中心、门柱正面中线与道路边界，部分边缘被树木遮挡。像素偏差是拟合残差，不能代表模型与实景的尺寸精度。仅保存标点与相机数值。',
    pointRmsPx:rms(distances),pointMedianPx:distances[Math.floor(distances.length/2)],pointMaxPx:distances.at(-1),
    lineRmsPx:rms(lines.flatMap(l=>l.offsetPx)),points,lines
  }
}

function ortho(x,y,z,a,e,w,h){
  return {projection:'orthographic',x,y,z,a,e,w,h}
}
function perspective(eye,aim,w){
  const [x,y,z]=aim, [dx,dy,dz]=eye.map((q,i)=>q-aim[i])
  const d=Math.hypot(dx,dy,dz)
  return {projection:'perspective',x,y,z,a:Math.atan2(dx,dz),e:Math.asin(dy/d),w,h:w*5/8,d}
}
const shots=[
  ['全校俯视','把校门放在下方，沿校园纵轴查看教学楼、运动区与后楼的位置。',ortho(0,5,-10,0,Math.PI/2,96,158),1000,1600],
  ['楼群与场地','从春江路一侧俯看全校，比较楼间空地、建筑轮廓与沿街退距。',ortho(0,3.8,-10,-1.045,.745,175,110)],
  ['门前广场','以校门为中心，观察两侧树列、校门内外的铺装与天山北路。',ortho(-1,4,40,-.24,.78,63,37)],
  ['校外平视','沿用发布版的校外平视机位，检查道路、校名与门厅之间的视线。',outside,1440,1080],
  ['道路转角','从斜上方查看天山北路与春江路的交界，以及斑马线两端的落点。',ortho(-19,2.5,43,-.5,1.11,42,25)],
  ['门西步道','沿天山北路向正门望去，比较灯柱、树池与行人通道的相对位置。',perspective([-18,2.85,39],[-7.8,3.3,39],14.3)],
  ['春江路侧门','从春江路望向场边，检查侧门两端的围栏、路缘与门内空地。',ortho(-23,2.6,-12,-1.82,.48,24,15)],
  ['场边高差','从侧门方向观察教学楼前平台、场边空地和跑道的高低关系。',ortho(-2,2.1,-13,-2.35,.48,43,25)],
  ['弯道回望','从靠教学楼的一端回望，比较弯道护网、树列、广场和底层柱廊。',perspective([12,2.72,-24],[-7,2.4,-10],31)],
  ['运动区','从篮球场上空看球场、树列和跑道，观察运动区与前后两片楼群的间隔。',ortho(-1,5.5,-42,-.83,.79,90,56)],
  ['后楼转折','从运动区斜上方查看后楼的屋面、层高与平面转折。',ortho(-1,5,-68,.42,.54,56,32)],
  ['跑道尽头','沿球门方向望向后楼，查看树冠、底层开口和上部窗带。',perspective([14,2.8,-45],[2,5.7,-68],40)],
  ['路口高位','参照 2024 年 7 月《今日视线》画面，按校门、屋顶和路缘近似拟合视角。左右均为模型渲染。',elevated,1620,912]
].map(([name,note,camera,width=1440,height=900])=>({note,camera:{...camera,name},width,height}))
const light=1, scale=1.5, gap=12

async function build(){
  const left=read('inspection/before-site/yuhuai.glb'),right=read('yuhuai.glb')
  assert.equal(digest(left),'d86b4ea895ffa0adb981d16d7005edd4f5a924edb32fd5271983846db3cbfbde')
  assert.notEqual(digest(left),digest(right),'当前 GLB 与发布版相同，无需生成对照。')
  const record={baseline,order:['发布版','本轮精修'],left:inspect(left),right:inspect(right),
    archivedViewsSha256:digest(archive),rendererSha256:rendererHash(),rendererLineEndings:'LF',
    supersampling:scale,gapPx:gap,shots:[]}
  const before=geometry(left),after=geometry(right),previews=[]
  dir(out)
  for(const [i,{camera,note,width,height}] of shots.entries()){
    const a=await render(before,camera,width,height,light,scale)
    const b=await render(after,camera,width,height,light,scale)
    assert.deepEqual(a.meta.camera,b.meta.camera)
    assert.notEqual(a.meta.sha256,b.meta.sha256,camera.name+' 的两幅画面完全相同')
    const filename=index(i)+'_'+camera.name+'.png'
    const pair=await sharp({create:{width:width*2+gap,height,channels:3,background:'#ffffff'}})
      .composite([{input:a.png,left:0,top:0},{input:b.png,left:width+gap,top:0}])
      .removeAlpha().png({compressionLevel:8}).toBuffer()
    fs.writeFileSync(path.join(out,filename),pair)
    // ΔRGB 仅作回归诊断，以同帧 160×100 像素缩略图计算，不代表实景误差。
    const mean=a.small.reduce((total,x,k)=>total+Math.abs(x-b.small[k]),0)/a.small.length
    record.shots.push({filename,note,camera:a.meta.camera,...(i===12?{fit:fitReport()}:{}),widthEach:width,height,mode:light,lighting:a.meta.lighting,
      meanDeltaRGB:+mean.toFixed(3),sha256:digest(pair)})
    previews.push(await thumb(b.png))
    console.log(index(i),camera.name,width+'×'+height,'ΔRGB',mean.toFixed(2))
  }
  await overview(record)
  save(path.join(out,'cameras.json'),record)
  fs.writeFileSync(path.join(out,'index.html'),page(record,previews))
}
async function overview(record){
  // 首张纵向总图跨两行，其余按编号从左至右排布。
  const width=1060,height=359,pad=10,background='#f7f8f4'
  const tiles=[]
  for(const [i,s] of record.shots.entries()){
    const pos=i<2?i:i+1
    const h=i?height:height*2+pad
    const input=await sharp(data(s.filename)).resize(width,h,{fit:'contain',background}).png().toBuffer()
    tiles.push({input,left:pad+pos%2*(width+pad),top:pad+Math.floor(pos/2)*(height+pad)})
  }
  await sharp({create:{width:width*2+pad*3,height:7*(height+pad)+pad,channels:3,background}})
    .composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(path.join(out,'overview.jpg'))
}
async function thumb(png){
  const buf=await sharp(png).resize(144,90,{fit:'contain',background:'#edf3ef'}).webp({quality:78}).toBuffer()
  return 'data:image/webp;base64,'+buf.toString('base64')
}

function page(record,previews){
  const rows=record.shots.map(({camera,filename,widthEach,height,note,lighting,fit},i)=>({
    title:camera.name,filename,widthEach,height,note,
    fitNote:fit?'以 1080 × 608 为基准，用 '+fit.points.length+' 个校门与楼顶控制点、'+fit.lines.length+' 组道路约束拟合。控制点投影偏差的中位数为 '+fit.pointMedianPx.toFixed(1)+' 像素。位置与高度按模型估算，画面不含原照。':'',
    info:index(i)+' / '+record.shots.length+'　'+lighting+'　'+(camera.projection==='perspective'?
      '透视 · 水平视场 '+camera.horizontalFovDeg.toFixed(1)+'°':'正交 · 横向跨度 '+camera.horizontalSpan.toFixed(1))
  }))
  const nav=rows.map(({title},i)=>`<button type="button" data-i="${i}" aria-pressed="false"><img src="${previews[i]}" alt=""><small>${index(i)}</small>${title}</button>`).join('\n')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f7f8f4">
<link rel="icon" href="data:,">
<title>聿见 · 校园空间对照</title>
<style>
*{box-sizing:border-box}
:root{--ink:#113e54;--muted:#4c676c;--edge:#ccdad7;--sea:#144f60;--amber:#ad4b23;--paper:#f7f8f4;--height:clamp(385px,calc(100svh - 254px),810px);--serif:'Songti SC',STSong,SimSun,serif}
body{margin:auto;padding:0 clamp(16px,3vw,50px);max-width:1660px;background:var(--paper);font:15px/1.55 'Microsoft YaHei','PingFang SC',sans-serif;color:var(--ink)}
h1,h2,p,figure{margin:0}
header,footer,.line,.brand,.tools,.side,.controls,nav button,header div{display:flex;align-items:center;gap:14px}
header,footer,.line,.tools,.controls{justify-content:space-between}
header{height:74px;border-bottom:1px solid var(--edge)}
.brand{gap:8px;font:bold 27px var(--serif);letter-spacing:.13em}
.brand svg{width:39px;height:39px;fill:none;stroke:var(--sea);stroke-width:2.8}
h1{font-weight:500;font-size:16px;letter-spacing:.06em;border-left:1px solid #acc2bf;padding-left:15px}
a{color:var(--sea);text-decoration-thickness:1px;text-underline-offset:4px}
a,footer,.meta,.side{font-size:13px}
a:hover{color:var(--amber)}
button{border:0;background:none;font:inherit;color:inherit;cursor:pointer;margin:0;padding:0}
button:focus-visible,a:focus-visible{outline:3px solid #ce6528;outline-offset:2px}
main{display:grid;grid-template-columns:191px minmax(0,1fr);gap:clamp(16px,2.3vw,40px);margin:22px auto 18px}
nav{padding:2px 5px 2px 2px;display:flex;gap:3px;flex-direction:column;max-height:calc(var(--height) + 116px);overflow:auto;scrollbar-width:thin}
nav button{font-size:14px;gap:9px;white-space:nowrap;padding:7px;border-radius:6px;text-align:left}
nav small{font:12px/1 Arial,sans-serif;font-variant-numeric:tabular-nums;color:#617a80}
nav img{display:block;width:55px;height:35px;border-radius:3px}
nav button:hover,.side button:hover,.arrows button:hover{background:#e2ece8}
nav button[aria-pressed=true],.side button[aria-pressed=true]{background:var(--sea);color:#fff}
nav button[aria-pressed=true] small{color:#c9eaec}
figure{min-width:0}
.tools{min-height:55px;padding-bottom:12px}
h2{font:700 29px/1.2 var(--serif);letter-spacing:.055em}
.meta{color:var(--muted);font-variant-numeric:tabular-nums}
.arrows,.side{display:flex;align-items:center;gap:2px}
.arrows{gap:8px}
.arrows button{display:grid;place-items:center;height:33px;width:36px;border:1px solid var(--edge);border-radius:5px}
.arrows svg{fill:none;stroke:currentColor;stroke-width:1.8;width:17px;height:17px;stroke-linecap:round;stroke-linejoin:round}
.frame{background:#e3edea;display:grid;place-items:center;overflow:hidden;height:var(--height);border-radius:9px}
#view{--split:50%;position:relative;width:min(100%,calc(var(--height)*var(--r)));aspect-ratio:var(--r);overflow:hidden;user-select:none;isolation:isolate}
#view img{position:absolute;top:0;height:100%;width:var(--span);max-width:none;pointer-events:none}
#right{right:0}#left{left:0}
#clip{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#slider{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;cursor:ew-resize;touch-action:pan-y}
#view:focus-within{outline:3px solid var(--sea);outline-offset:-3px}
.mark{position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:white;box-shadow:0 0 5px #22434876;transform:translateX(-50%);pointer-events:none}
.mark svg{position:absolute;top:50%;left:1px;transform:translate(-50%,-50%);width:38px;height:38px;overflow:visible;filter:drop-shadow(0 3px 5px #1c343832)}
#view[data-edge=true] .mark{display:none}
.controls{padding-top:14px;white-space:nowrap}
.side{padding:3px;background:#e5ece9;border-radius:7px}
.side button{padding:6px 12px;border-radius:5px}
#note{color:var(--muted);font-size:14px;margin-top:10px;min-height:22px}
#fit{color:var(--muted);font-size:13px;margin-top:6px}
footer{border-top:1px solid var(--edge);padding:14px 0 20px;color:var(--muted);flex-wrap:wrap}
@media(max-width:1000px){
 :root{--height:clamp(320px,calc(100svh - 300px),740px)}
 header{height:62px}main{grid-template-columns:100%;gap:11px;margin:12px 0 16px}
 nav{flex-direction:row;overflow-y:hidden;max-height:none;padding:4px 3px 8px;scrollbar-width:thin}
 nav button{padding:5px 9px;gap:7px}nav img{width:44px;height:28px}
 .tools{min-height:44px;padding-bottom:10px}.controls{padding-top:10px}
}
@media(max-width:630px){
 :root{--height:min(57svh,116vw)}
 body{padding:0 13px}header{height:58px}header div{gap:8px}
 h1{font-size:13px;padding-left:8px;letter-spacing:0}.brand{font-size:21px;gap:4px}
 .brand svg{width:29px;height:29px}.resources a:first-child{display:none}
 main{margin-top:7px}.line{align-items:start;flex-direction:column;gap:3px}
 h2{font-size:25px}.meta{font-size:11px}
 nav button{font-size:13px}nav small{display:none}
 .arrows button{height:37px;width:39px}
 .frame{height:auto;min-height:40vw}
 #view{width:min(100%,calc(var(--height)*var(--r)))}
 .side button{padding:7px 9px}.controls a,footer{font-size:12px}
 #note{font-size:13px;min-height:40px}footer{gap:5px}
}
@media(max-width:365px){
 .side{font-size:12px}.side button{padding:7px 5px}.controls{gap:4px}
}
@media(max-height:520px) and (orientation:landscape){
 :root{--height:max(160px,calc(100svh - 133px))}
 header,footer,nav img{display:none}main{margin:5px 0;gap:4px}
 nav{padding:3px;gap:3px}nav button{font-size:12px;padding:6px 10px}
 .tools{min-height:37px;padding:0 0 5px}.line{flex-direction:row;align-items:center;gap:10px}h2{font-size:21px}.controls{padding-top:5px}
 .frame{height:var(--height);min-height:0}
 #note{margin:5px 0}.arrows button{height:30px}
}
</style>
</head>
<body>
<header>
<div><span class="brand"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="23" r="17"/><ellipse cx="32" cy="23" rx="8" ry="17"/><path d="M16 17q16 4 32 0M16 29q16-4 32 0M32 6v34M6 39q13-2 26 9 13-11 26-9v13Q45 50 32 59 19 50 6 52zM32 48v10M3 56q12-2 22 3m14 0q10-5 22-3"/><circle cx="48" cy="14" r="4" fill="#d58147" stroke="none"/></svg>聿见</span><h1>校园空间对照</h1></div>
<div class="resources"><a href="overview.jpg" target="_blank" rel="noopener">总览图 ↗</a><a href="cameras.json" target="_blank" rel="noopener">机位记录 ↗</a></div>
</header>
<main>
<nav aria-label="选择取景">${nav}</nav>
<figure>
<div class="tools">
 <div class="line" aria-live="polite"><h2 id="title"></h2><span id="info" class="meta"></span></div>
 <div class="arrows"><button type="button" aria-label="上一景" id="prev"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" aria-label="下一景" id="next"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
</div>
<div class="frame">
 <div id="view">
  <img id="right" alt="本轮精修">
  <div id="clip"><img id="left" alt="发布版"></div>
  <div class="mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#fff"/><path d="M16 14l-6 6 6 6m8-12 6 6-6 6" fill="none" stroke="#16465a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
  <input type="range" id="slider" min="0" max="100" value="50" step="1" aria-label="左右拖动比较发布版与本轮精修">
 </div>
</div>
<figcaption>
 <div class="controls">
  <div class="side" role="group" aria-label="显示版本"><button type="button" data-at="100">左 · 发布版</button><button type="button" data-at="50">对照</button><button type="button" data-at="0">右 · 本轮精修</button></div>
  <a id="full" href="#" target="_blank" rel="noopener">并排原图 ↗</a>
 </div>
 <p id="note"></p>
 <p id="fit" hidden></p>
</figcaption>
</figure>
</main>
<footer><span>左右拖动分界线，或点选版本查看全幅。两版共用相机、光照与采样。</span><span>发布版 ${record.baseline.slice(0,7)}　·　校园艺术示意，尺寸为估算</span></footer>
<script>
const rows=${JSON.stringify(rows)}
const el=id=>document.getElementById(id),scene=el('view'),slider=el('slider')
const tabs=[...document.querySelectorAll('nav button')],modes=[...document.querySelectorAll('[data-at]')]
let selected=0
function move(x){
  slider.value=x
  scene.style.setProperty('--split',x+'%')
  scene.dataset.edge=String(x===0||x===100)
  slider.setAttribute('aria-valuetext','左侧发布版 '+x+'%，右侧本轮精修 '+(100-x)+'%')
  for(const b of modes)b.setAttribute('aria-pressed',String(x>0&&x<100?+b.dataset.at===50:+b.dataset.at===x))
}
function select(i){
  selected=(i+rows.length)%rows.length
  const r=rows[selected]
  el('title').textContent=r.title
  el('info').textContent=r.info
  el('note').textContent=r.note
  el('fit').hidden=!r.fitNote
  el('fit').textContent=r.fitNote
  el('full').href=r.filename
  scene.style.setProperty('--r',r.widthEach/r.height)
  scene.style.setProperty('--span',(200+${record.gapPx}*100/r.widthEach)+'%')
  el('left').src=el('right').src=r.filename
  move(50)
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selected)))
  const nav=tabs[selected].parentElement,b=tabs[selected],o=nav.getBoundingClientRect(),p=b.getBoundingClientRect()
  if(p.left<o.left||p.right>o.right)nav.scrollLeft+=p.left-o.left+(p.width-o.width)*.5
  if(p.top<o.top||p.bottom>o.bottom)nav.scrollTop+=p.top-o.top+(p.height-o.height)*.5
}
slider.oninput=()=>move(+slider.value)
tabs.forEach((b,i)=>b.onclick=()=>select(i))
modes.forEach(b=>b.onclick=()=>move(+b.dataset.at))
el('prev').onclick=()=>select(selected-1)
el('next').onclick=()=>select(selected+1)
function fromLink(){
 const n=Number(location.hash.slice(1))
 select(Number.isInteger(n)&&n>0&&n<=rows.length?n-1:1)
}
window.addEventListener('hashchange',fromLink)
fromLink()
</script>
</body>
</html>
`
}

async function check(){
  const record=JSON.parse(data('cameras.json'))
  assert.equal(record.baseline,baseline)
  assert.equal(record.left.sha256,digest(read('inspection/before-site/yuhuai.glb')))
  assert.equal(record.right.sha256,digest(read('yuhuai.glb')))
  assert.equal(record.rendererSha256,rendererHash())
  assert.equal(record.shots.length,shots.length)
  assert.deepEqual(record.shots[12].fit,fitReport())
  for(const s of record.shots) {
    const bytes=data(s.filename),pic=await sharp(bytes).metadata()
    assert.equal(digest(bytes),s.sha256)
    assert.equal(pic.width,s.widthEach*2+record.gapPx)
    assert.equal(pic.height,s.height)
  }
  const browser=await launch(),issues=[]
  try{
    for(const [width,height,touch] of [[1440,900,false],[390,844,true],[844,390,true]]){
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true})
      await ctx.route(/^https?:/,r=>{issues.push(r.request().url());return r.abort()})
      const p=await ctx.newPage()
      p.on('pageerror',e=>issues.push(e.message))
      p.on('requestfailed',r=>issues.push(r.url()))
      await p.goto(pathToFileURL(path.join(out,'index.html')).href)
      const pick=async key=>{if(touch)await p.tap(key);else await p.click(key)}
      const selected=()=>p.locator('nav button[aria-pressed=true]').getAttribute('data-i')
      assert.equal(await selected(),'1')
      await pick('#prev')
      assert.equal(await selected(),'0')
      for(const [i,s] of record.shots.entries()){
        await pick('nav button[data-i="'+i+'"]')
        await p.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())))
        const info=await p.evaluate(()=>{
          const q=sel=>document.querySelector(sel),box=q('#view').getBoundingClientRect()
          return {title:q('h2').textContent,full:q('#full').getAttribute('href'),width:q('#left').naturalWidth,
            overflow:document.documentElement.scrollWidth-innerWidth,ratio:box.width/box.height,
            w:box.width,h:box.height,slider:q('#slider').value}
        })
        assert.equal(info.title,s.camera.name)
        assert.equal(info.full,s.filename)
        assert.equal(info.width,s.widthEach*2+record.gapPx)
        assert.equal(info.slider,'50')
        assert(Math.abs(info.ratio-s.widthEach/s.height)<.002)
        assert(info.w>130&&info.h>120&&info.overflow<2,JSON.stringify(info))
      }
      await pick('#next')
      assert.equal(await selected(),'0')
      await pick('#next')
      const slider=p.locator('#slider')
      for(const val of ['100','0','50']){
        await pick('[data-at="'+val+'"]')
        assert.equal(await slider.inputValue(),val)
        const state=await p.evaluate(()=>{
          const box=selector=>document.querySelector(selector).getBoundingClientRect()
          const view=box('#view'),left=box('#left'),right=box('#right')
          return {left:left.left-view.left,right:right.right-view.right,
            split:document.querySelector('#view').style.getPropertyValue('--split'),
            label:document.querySelector('.side [aria-pressed=true]').dataset.at}
        })
        assert(Math.abs(state.left)<.05&&Math.abs(state.right)<.05)
        assert.equal(state.split,val+'%')
        assert.equal(state.label,val)
      }
      await slider.scrollIntoViewIfNeeded()
      const rect=await slider.boundingBox(),x=f=>rect.x+f*rect.width,y=rect.y+rect.height*.5
      if(touch){
        const cdp=await ctx.newCDPSession(p)
        const dispatch=(type,f)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:f?[{x:x(f),y}]:[]})
        await dispatch('touchStart',.5)
        for(const f of [.56,.66,.77,.86])await dispatch('touchMove',f)
        await dispatch('touchEnd')
      }else{
        await p.mouse.move(x(.5),y)
        await p.mouse.down()
        await p.mouse.move(x(.86),y,{steps:8})
        await p.mouse.up()
      }
      await p.waitForFunction(()=>+document.querySelector('#slider').value>75,null,{timeout:3000})
      await slider.press('Home')
      assert.equal(await slider.inputValue(),'0')
      await slider.press('End')
      assert.equal(await slider.inputValue(),'100')
      await p.goto(pathToFileURL(path.join(out,'index.html')).href+'#13')
      await p.locator('#fit').waitFor({state:'visible'})
      assert.equal(await selected(),'12')
      for(const href of await p.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))))
        assert(fs.existsSync(path.join(out,href)),href)
      console.log('PASS',width+'×'+height,shots.length+' 组',touch?'触屏模拟':'鼠标','键盘')
      await ctx.close()
    }
    assert.deepEqual(issues,[])
  }finally{await browser.close()}
}
if(require.main===module){
  const command=process.argv[2]
  assert(!command||command==='--check','使用 node tests/site_compare.cjs [--check]')
  const task=command?check:build
  task().catch(e=>{console.error(e);process.exitCode=1})
}
module.exports={shots,thumb,page,check,fitReport,overview}
