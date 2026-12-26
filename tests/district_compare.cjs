// node tests/district_compare.cjs          生成 inspection/neighborhood/
// node tests/district_compare.cjs --check  离线复核文件、机位与浏览器交互
const {fs,path,root,dir,save,assert,sharp,launch}=require('./util.cjs')
const {inspect,digest}=require('./model.cjs')
const {geometry,render,camera,views,map,r}=require('./frames.cjs')
const {pathToFileURL}=require('node:url')

const before='inspection/before-neighborhood/', out=path.join(root,'inspection/neighborhood')
const read=file=>fs.readFileSync(path.join(root,file))
const data=file=>fs.readFileSync(path.join(out,file))
const textHash=name=>digest(read(name).toString('utf8').replace(/\r\n?/g,'\n'))
const index=i=>String(i+1).padStart(2,'0')
const baseline='2beb45f089d27bdb5fd135a527ae5ac727c6085b'
const gap=12, scale=1.5, mode=1
const atlas=(id,year)=>[year+' 卫星影像','https://livingatlas.arcgis.com/wayback/#active='+id+'&mapCenter=116.7153%2C23.3933%2C19']
const old=atlas(4756,2018), recent=atlas(12718,2025)
const plan=['2019 新生示意图','https://5b0988e595225.cdn.sohucs.com/images/20190816/d31f0601702d4619beb958cbfdbc8e49.jpeg']
const tile=(name,id,y,x)=>[name,'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/'+id+'/19/'+y+'/'+x]
function ortho(x,y,z,a,e,w,h){
  return {x,y,z,a,e,w,h,projection:'orthographic'}
}
function perspective(eye,aim,w){
  const [x,y,z]=aim,[dx,dy,dz]=eye.map((q,i)=>q-aim[i])
  const d=Math.hypot(dx,dy,dz)
  return {x,y,z,a:Math.atan2(dx,dz),e:Math.asin(dy/d),w,h:w*.625,d,projection:'perspective'}
}
// 两版都用当前全景相机。其他相机固定在同一坐标系，禁止按包围盒分别缩放。
const shots=[
  ['全景',views[0],1600,1200,
   '沿天山北路看向校门。春江路从左侧街角伸向后楼，街对面补入树带和辅路。',
   '按两期卫星影像取街廓。树高、车辆与街坊立面为估算。',[old,recent]],
  ['全校俯视',map,1140,1740,
   '正门朝下。沿中轴从前坪向上，可依次辨认环形教学楼、运动区和后排折角。',
   '旧示意图确定方位，卫星片核对外轮廓。屋顶投影与墙脚有偏移。',[plan,recent]],
  ['正门街角',perspective([-39,31,70],[-6,5,33],82),1600,1000,
   '从路口上方斜看门柱、双塔与街角。两处横道分跨天山北路与春江路。',
   '参考高位画面重选机位。门前坡度按照片估算，沿用更名前门面。',[
     ['2024 路口高位照','https://media.nfnews.com/media-nfh/image/202407/10/ee3c8b7f3175433ba8445eff4e895696.jpeg'],
     ['2026 招生页配图，拍摄日未明','https://www.jjnz.com/zj/202607/12298.html']]],
  ['后楼折角',ortho(-2,4,-69,.42,.73,67,40),1600,1000,
   '食堂与综合楼靠篮球场的一段向前伸出。屋后隔着树带和横街，才是另一排楼。',
   '两期卫星片核对折角。屋面沿用早期灰色，楼层和内部用途分界未核实。',[
     tile('2023 后排屋面',16453,227085,432123),tile('2025 同一位置',12718,227085,432123)]],
  ['侧门廊棚',perspective([-34,20,-5],[-22,1.7,-16],39),1600,1000,
   '春江路沿场地西侧通过。从街边穿过侧门和廊棚，便到教学楼与运动区之间的硬地。',
   '侧门方位见新生图。树冠下的门扇、棚下净高和路缘坡度按通行空间估算。',[
     plan,tile('2018 沿街棚顶',4756,227086,432122),tile('2025 沿街棚顶',12718,227086,432122)]],
  ['东侧街坊',perspective([-18,42,11],[22,8,-25],86),1600,1000,
   '沿跑道东缘看向相邻住宅，比较校界、窄路和楼间树带的位置。',
   '按屋顶分布概括临校建筑。窗格、层高与楼间小路均为示意。',[old,recent]]
].map(([name,view,width,height,note,limits,sources])=>({view:{...view,name},width,height,note,limits,sources}))

const viewsSha256=textHash('views.json'), rendererSha256=textHash('src/renderer.js')
function shared(){
  const archive=textHash(before+'views.json')
  assert.equal(archive,'d45c67803d7f9b46da47fcefec385c37f738d9b2d7169a08b5ba254bedad8416')
  return {baseline,order:['上一版','本轮精修'],archivedViewsSha256:archive,viewsSha256,rendererSha256,textLineEndings:'LF',supersampling:scale,gapPx:gap}
}
function describe(i){
  const {view,note,limits,sources,width:widthEach,height}=shots[i]
  return {filename:index(i)+'_'+view.name+'.png',camera:camera(view,widthEach,height),widthEach,height,mode,
    lighting:r.themes[mode].name,note,limits,sources}
}
function models(current){
  const left=read(before+'yuhuai.glb'),right=current||read('yuhuai.glb')
  assert.equal(digest(left),'8aa93b135636ebed118193cb0ae68059651aace095ac2a27fd8d60ef80167dd8')
  assert.notEqual(digest(left),digest(right),'请先生成含街坊的新版 GLB。')
  return {left,right}
}

async function build(current){
  const {left,right}=models(current)
  const record={...shared(),left:inspect(left),right:inspect(right),shots:[]}
  const a=geometry(left),b=geometry(right),previews=[]
  assert(b.campusSize<b.size&&b.showDistrict,'新模型应包含可见的街坊')
  dir(out)
  for(const [i,{view,width,height}] of shots.entries()){
    const shot=describe(i)
    const lhs=await render(a,view,width,height,mode,scale)
    const rhs=await render(b,view,width,height,mode,scale)
    assert.deepEqual(lhs.meta.camera,rhs.meta.camera)
    assert.deepEqual(lhs.meta.camera,shot.camera)
    assert.notEqual(lhs.meta.sha256,rhs.meta.sha256,view.name+' 两版相同')
    const pair=await sharp({create:{width:width*2+gap,height,channels:3,background:'#fff'}})
      .composite([{input:lhs.png,left:0,top:0},{input:rhs.png,left:width+gap,top:0}])
      .removeAlpha().png({compressionLevel:8}).toBuffer()
    fs.writeFileSync(path.join(out,shot.filename),pair)
    const mean=lhs.small.reduce((sum,x,j)=>sum+Math.abs(x-rhs.small[j]),0)/lhs.small.length
    record.shots.push({...shot,meanDeltaRGB:+mean.toFixed(3),sha256:digest(pair)})
    const thumb=await sharp(rhs.png).resize(140,96,{fit:'contain',background:'#e3ece9'}).webp({quality:82}).toBuffer()
    previews.push('data:image/webp;base64,'+thumb.toString('base64'))
    console.log(index(i),view.name,width+'×'+height,'ΔRGB',mean.toFixed(2))
  }
  const sheet=await overview(record)
  fs.writeFileSync(path.join(out,'overview.jpg'),sheet)
  record.overviewSha256=digest(sheet)
  save(path.join(out,'cameras.json'),record)
  fs.writeFileSync(path.join(out,'index.html'),page(record,previews))
}


// 左列为全景和纵向总图，右列依次为四个局部。照片仅留外链。
async function overview(record){
  const width=1240,pad=26,label=62,bg='#f5f7f3',ink='#143e47',muted='#496970'
  const heights=record.shots.map(s=>Math.round(width*s.height/(s.widthEach*2+gap)))
  const units=hs=>hs.reduce((s,v)=>s+label+v+pad,0)
  const lead=units(heights.slice(2))-units(heights.slice(0,2))
  const total=pad+units(heights.slice(2))
  const tiles=[]
  function caption(left,top,height,lines){
    const svg=lines.map(([x,y,size,content,color=ink,weight=400])=>
      '<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'">'+content+'</text>').join('')
    const input=Buffer.from('<svg width="'+width+'" height="'+height+'" xmlns="http://www.w3.org/2000/svg">'+
      '<g font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif">'+svg+'</g></svg>')
    tiles.push({input,left,top})
  }
  caption(pad,pad,lead,[
    [4,57,48,'聿见   /   校园与街坊',ink,700],
    [5,111,28,'汕头市聿怀初级中学     ·     天山北路 18 号',muted],
    [5,166,23,'同一机位、光照与采样。两幅均为模型渲染，楼高与地面起伏为估算。',muted]])
  let top=pad+lead
  for(const [i,s] of record.shots.entries()){
    if(i===2)top=pad
    const left=i<2?pad:width+2*pad
    caption(left,top,label,[
      [3,41,26,index(i),'#a45029',700],[60,41,28,s.camera.name,ink,700],
      [width/2-113,42,22,record.order[0],muted],[width/2+44,42,22,record.order[1],ink,700]])
    const input=await sharp(data(s.filename)).resize(width,heights[i],{fit:'fill'}).png().toBuffer()
    tiles.push({input,left,top:top+label})
    top+=heights[i]+label+pad
  }
  return sharp({create:{width:2*width+3*pad,height:total,channels:3,background:bg}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()
}
function page(record,previews){
  const rows=record.shots.map(({camera:c,lighting,note,limits,sources,widthEach,height,filename},i)=>({
    title:c.name,note,limits,sources,widthEach,height,filename,ortho:c.projection==='orthographic',
    info:index(i)+' / '+index(shots.length-1)+'　'+lighting+' · '+(c.projection==='perspective'?
      '透视 '+c.horizontalFovDeg.toFixed(1)+'°':'正交俯瞰')
  }))
  const tabs=rows.map((row,i)=>`<button data-i="${i}" aria-pressed="false"><img src="${previews[i]}" alt=""><span>${index(i)}</span>${row.title}</button>`).join('\n')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f6f8f4">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="data:,">
<title>聿见 · 校园与街坊对照</title>
<style>
*{box-sizing:border-box}
:root{--ink:#123d48;--sea:#135764;--sub:#48656a;--rule:#cfdeda;--rust:#a24825;--mist:#e6eeeb;--serif:'Songti SC',STSong,SimSun,serif;--height:clamp(368px,calc(100svh - 306px),932px)}
body{margin:auto;max-width:1780px;background:#f6f8f4;color:var(--ink);padding:0 clamp(16px,3.8vw,60px);font:15px/1.55 'Microsoft YaHei','PingFang SC',sans-serif}
h1,h2,p,figure{margin:0}
header,header div,.tools,.headline,.arrows,.controls,.modes,nav button,#sources,footer{display:flex;align-items:center;gap:16px}
header,.tools,.controls,footer{justify-content:space-between}
header{height:68px;border-bottom:1px solid var(--rule)}
header strong{font:bold 30px/1 var(--serif);letter-spacing:.16em}
h1{font-size:16px;font-weight:500;padding-left:17px;border-left:1px solid #b7c6c5;letter-spacing:.08em}
a{color:var(--sea);text-decoration-thickness:1px;text-underline-offset:4px;font-size:13px}
a:hover{color:var(--rust)}
button{cursor:pointer;appearance:none;background:none;border:none;padding:0;font:inherit;color:inherit}
button:focus-visible,a:focus-visible{outline:3px solid #bd5326;outline-offset:2px}
main{display:grid;grid-template-columns:202px minmax(0,1fr);gap:clamp(18px,2.5vw,55px);margin:19px 0 16px}
nav{display:flex;flex-direction:column;gap:5px;padding:4px}
nav button{white-space:nowrap;font-size:14px;gap:10px;border-radius:6px;padding:8px}
nav img{display:block;width:65px;height:45px;border-radius:4px}
nav span{font:13px Arial,sans-serif;font-variant-numeric:tabular-nums;color:var(--sub)}
nav button:hover,.arrows button:hover,.modes button:hover{background:var(--mist)}
nav button[aria-pressed=true],.modes button[aria-pressed=true]{background:var(--sea);color:white}
nav button[aria-pressed=true] span{color:#cde7e4}
figure{min-width:0}
.tools{padding:3px 0 12px}
h2{font:700 29px/1.3 var(--serif);letter-spacing:.05em}
.meta{font-size:13px;color:var(--sub);font-variant-numeric:tabular-nums}
.arrows{gap:7px}
.arrows button{display:grid;place-items:center;width:39px;height:36px;border:1px solid #bbd0ca;border-radius:5px;font:21px/1 Arial,sans-serif}
.frame{height:var(--height);display:grid;place-items:center;background:#e2ece9;overflow:hidden;border-radius:9px}
.frame[data-ortho=true]{background:linear-gradient(#${r.themes[mode].top},#${r.themes[mode].bot})}
#view{position:relative;isolation:isolate;width:min(100%,calc(var(--height)*var(--r)));aspect-ratio:var(--r);overflow:hidden;user-select:none}
#view img{position:absolute;top:0;width:var(--span);height:100%;max-width:none;pointer-events:none}
#left{left:0}#right{right:0}
#clip{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#slider{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
#view:focus-within{outline:3px solid var(--sea);outline-offset:-3px}
.mark{position:absolute;top:0;bottom:0;left:var(--split);width:2px;transform:translateX(-50%);pointer-events:none;box-shadow:0 0 6px #182d3c88;background:white}
.mark svg{position:absolute;top:50%;left:1px;transform:translate(-50%,-50%);width:39px;height:39px;overflow:visible;filter:drop-shadow(0 3px 5px #19303240)}
#view[data-edge=true] .mark{display:none}
.controls{margin:12px 0 9px;white-space:nowrap}
.modes{border-radius:7px;background:#e4ece9;gap:1px;padding:3px}
.modes button{font-size:13px;padding:7px 13px;border-radius:5px}
#note{font-size:15px}
#limits,#sources{font-size:13px;color:var(--sub);margin-top:5px}
#sources{flex-wrap:wrap;gap:5px 16px;margin-top:8px}
#sources span{color:var(--rust)}
footer{color:var(--sub);font-size:13px;padding:13px 0 19px;border-top:1px solid var(--rule);flex-wrap:wrap}
@media(max-width:980px){
 :root{--height:clamp(280px,calc(100svh - 372px),792px)}
 header{height:61px}main{grid-template-columns:100%;gap:8px;margin:9px 0 13px}
 nav{flex-direction:row;overflow-x:auto;scrollbar-width:thin;padding:3px 2px 6px;gap:4px}
 nav button{padding:5px 8px;gap:7px}nav img{width:50px;height:34px}
 .tools{padding:0 0 9px}footer{gap:5px 12px}
}
@media(max-width:640px){
 :root{--height:min(60svh,125vw)}
 body{padding:0 13px}header{height:55px}header div{gap:8px}
 h1{font-size:13px;letter-spacing:.01em;padding-left:8px}header strong{font-size:22px;letter-spacing:.05em}
 header a{font-size:12px}.resource span{display:none}
 nav span{display:none}nav button{font-size:13px}
 .headline{flex-direction:column;align-items:start;gap:1px}.meta{font-size:11px}
 h2{font-size:24px}
 .frame{height:auto;min-height:40vw}
 .arrows button{width:41px;height:39px}
 .controls{margin:9px 0 8px;gap:5px}.modes button{padding:8px 9px}
 #note{font-size:14px}
 #sources{gap:6px 11px}#sources a,footer,.controls a{font-size:12px}
}
@media(max-width:360px){
 header div{gap:5px}.resource{gap:8px}.modes button{font-size:12px;padding:8px 6px}
}
@media(max-height:520px) and (orientation:landscape){
 :root{--height:max(160px,calc(100svh - 135px))}
 header,nav img,footer{display:none}
 main{grid-template-columns:100%;margin:4px 0;gap:4px}
 nav{flex-direction:row;overflow:auto;padding:3px;gap:3px}nav button{padding:5px 9px;font-size:12px}
 .tools{padding:0 0 4px}.headline{flex-direction:row;align-items:center;gap:10px}
 h2{font-size:21px}.frame{height:var(--height);min-height:0}.controls{margin-top:5px}
 .arrows button{height:30px}.modes button{padding:6px 12px}
}
</style>
</head>
<body>
<header>
 <div><strong>聿见</strong><h1>校园与街坊对照</h1></div>
 <div class="resource"><a href="overview.jpg" target="_blank" rel="noopener">总览图 ↗</a><a href="cameras.json" target="_blank" rel="noopener">机位<span>记录</span> ↗</a></div>
</header>
<main>
<nav aria-label="选择取景">${tabs}</nav>
<figure>
 <div class="tools">
  <div class="headline" aria-live="polite"><h2 id="title"></h2><span class="meta" id="info"></span></div>
  <div class="arrows"><button id="prev" aria-label="上一景">←</button><button id="next" aria-label="下一景">→</button></div>
 </div>
 <div class="frame">
  <div id="view">
   <img id="right" alt="本轮精修">
   <div id="clip"><img id="left" alt="上一版"></div>
   <div class="mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="white"/><path d="M16 14l-6 6 6 6m8-12 6 6-6 6" fill="none" stroke="#16465a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
   <input id="slider" type="range" min="0" max="100" value="50" aria-label="拖动分界线，对照两版模型">
  </div>
 </div>
 <figcaption>
  <div class="controls">
   <div class="modes" role="group" aria-label="选择显示版本">
    <button data-at="100">左 · 上一版</button><button data-at="50">对照</button><button data-at="0">右 · 本轮精修</button>
   </div>
   <a id="full" target="_blank" rel="noopener">并排原图 ↗</a>
  </div>
  <p id="note"></p>
  <p id="limits"></p>
  <div id="sources"></div>
 </figcaption>
</figure>
</main>
<footer><span>左右拖动分界线，或点选版本查看全幅。两幅均为同机位、同光照的模型渲染。</span><span>上一版 ${record.baseline.slice(0,7)}　·　还原 2019 年前后的校园</span></footer>
<script>
const rows=${JSON.stringify(rows)}
const el=id=>document.getElementById(id),scene=el('view'),slider=el('slider')
const tabs=[...document.querySelectorAll('nav button')],modes=[...document.querySelectorAll('[data-at]')]
let selected=0
function move(x){
 slider.value=x
 scene.style.setProperty('--split',x+'%')
 scene.dataset.edge=String(x===0||x===100)
 slider.setAttribute('aria-valuetext','左侧上一版 '+x+'%，右侧本轮精修 '+(100-x)+'%')
 for(const b of modes)b.setAttribute('aria-pressed',String(+b.dataset.at===(x>0&&x<100?50:x)))
}
function select(i){
 selected=(i+rows.length)%rows.length
 const row=rows[selected]
 for(const key of ['title','info','note','limits'])el(key).textContent=row[key]
 el('full').href=row.filename
 const lead=document.createElement('span')
 lead.textContent='联网查看依据'
 el('sources').replaceChildren(lead,...row.sources.map(([name,url])=>{
   const link=document.createElement('a')
   link.href=url
   link.target='_blank'
   link.rel='noopener noreferrer'
   link.textContent=name+' ↗'
   return link
 }))
 scene.parentElement.dataset.ortho=String(row.ortho)
 scene.style.setProperty('--r',row.widthEach/row.height)
 scene.style.setProperty('--span',(200+${record.gapPx}*100/row.widthEach)+'%')
 el('left').src=el('right').src=row.filename
 move(50)
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selected)))
 const tab=tabs[selected],nav=tab.parentElement,p=tab.getBoundingClientRect(),o=nav.getBoundingClientRect()
 if(p.left<o.left||p.right>o.right)nav.scrollLeft+=p.left-o.left+(p.width-o.width)/2
}
function go(i){
 const hash='#'+((i+rows.length)%rows.length+1)
 if(hash===location.hash)select(i)
 else location.hash=hash
}
function fromLink(){
 const n=Number(location.hash.slice(1))
 select(Number.isInteger(n)&&n>0&&n<=rows.length?n-1:0)
}
slider.oninput=()=>move(+slider.value)
tabs.forEach((b,i)=>b.onclick=()=>go(i))
modes.forEach(b=>b.onclick=()=>move(+b.dataset.at))
el('prev').onclick=()=>go(selected-1)
el('next').onclick=()=>go(selected+1)
window.addEventListener('hashchange',fromLink)
fromLink()
</script>
</body>
</html>
`
}


async function check(current){
  const {left,right}=models(current)
  const record=JSON.parse(data('cameras.json'))
  for(const [key,value] of Object.entries(shared()))assert.deepEqual(record[key],value,key)
  assert.deepEqual(record.left,inspect(left))
  assert.deepEqual(record.right,inspect(right))
  assert.equal(record.shots.length,shots.length)
  assert.equal(record.overviewSha256,digest(data('overview.jpg')))
  assert.equal((await sharp(data('overview.jpg')).metadata()).format,'jpeg')
  for(const [i,shot] of record.shots.entries()){
    const {sha256,meanDeltaRGB,...description}=shot
    assert.deepEqual(description,JSON.parse(JSON.stringify(describe(i))))
    assert(meanDeltaRGB>0)
    const bytes=data(shot.filename)
    assert.equal(sha256,digest(bytes))
    const image=await sharp(bytes).metadata()
    assert.deepEqual([image.width,image.height,image.format],[shot.widthEach*2+gap,shot.height,'png'])
  }
  const issues=[],browser=await launch()
  const pageURL=pathToFileURL(path.join(out,'index.html')).href
  try{
    for(const [width,height,touch] of [[1440,900,false],[390,844,true],[844,390,true],[320,640,true]]){
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true})
      await ctx.route(/^https?:/,request=>{issues.push(request.request().url());return request.abort()})
      const p=await ctx.newPage()
      p.setDefaultTimeout(6500)
      p.on('pageerror',e=>issues.push(e.message))
      p.on('requestfailed',request=>issues.push(request.url()))
      await p.goto(pageURL)
      const pick=selector=>touch?p.tap(selector):p.click(selector)
      const active=i=>p.locator('nav button[data-i="'+i+'"][aria-pressed=true]').waitFor()
      await active(0)
      await pick('#prev')
      await active(shots.length-1)
      for(const [i,shot] of record.shots.entries()){
        await pick('nav button[data-i="'+i+'"]')
        await active(i)
        await p.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())))
        const info=await p.evaluate(()=>{
          const el=id=>document.getElementById(id),box=el('view').getBoundingClientRect()
          return {title:el('title').textContent,note:el('note').textContent,limits:el('limits').textContent,
            full:el('full').getAttribute('href'),width:el('left').naturalWidth,height:el('right').naturalHeight,
            overflow:document.documentElement.scrollWidth-innerWidth,ratio:box.width/box.height,
            w:box.width,h:box.height,slider:el('slider').value,
            sources:[...document.querySelectorAll('#sources a')].map(a=>[a.textContent,a.getAttribute('href'),a.target])}
        })
        assert.deepEqual([info.title,info.note,info.limits],[shot.camera.name,shot.note,shot.limits])
        assert.equal(info.full,shot.filename)
        assert.deepEqual(info.sources,shot.sources.map(([label,url])=>[label+' ↗',url,'_blank']))
        assert(shot.sources.every(([,url])=>new URL(url).protocol==='https:'))
        assert.deepEqual([info.width,info.height,info.slider],[shot.widthEach*2+gap,shot.height,'50'])
        assert(Math.abs(info.ratio-shot.widthEach/shot.height)<.002)
        assert(info.w>130&&info.h>120&&info.overflow<2,JSON.stringify(info))
      }
      await pick('#next')
      await active(0)
      const slider=p.locator('#slider')
      for(const val of ['100','0','50']){
        await pick('[data-at="'+val+'"]')
        assert.equal(await slider.inputValue(),val)
        const state=await p.evaluate(()=>{
          const box=id=>document.getElementById(id).getBoundingClientRect()
          const view=box('view'),l=box('left'),r=box('right')
          return {left:l.left-view.left,right:r.right-view.right,
            split:document.querySelector('#view').style.getPropertyValue('--split'),
            selected:document.querySelector('.modes [aria-pressed=true]').dataset.at}
        })
        assert(Math.abs(state.left)<.05&&Math.abs(state.right)<.05)
        assert.equal(state.split,val+'%')
        assert.equal(state.selected,val)
      }
      await slider.scrollIntoViewIfNeeded()
      const rect=await slider.boundingBox(),x=f=>rect.x+f*rect.width,y=rect.y+rect.height/2
      if(touch){
        const cdp=await ctx.newCDPSession(p)
        const finger=(type,f)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:f?[{x:x(f),y}]:[]})
        await finger('touchStart',.5)
        for(const f of [.56,.66,.77,.86])await finger('touchMove',f)
        await finger('touchEnd')
      }else{
        await p.mouse.move(x(.5),y)
        await p.mouse.down()
        await p.mouse.move(x(.86),y,{steps:8})
        await p.mouse.up()
      }
      await p.waitForFunction(()=>+document.querySelector('#slider').value>75)
      await slider.press('Home')
      assert.equal(await slider.inputValue(),'0')
      await slider.press('End')
      assert.equal(await slider.inputValue(),'100')
      await p.goto(pageURL+'#3')
      await active(2)
      for(const href of await p.locator('header a, #full').evaluateAll(links=>links.map(a=>a.getAttribute('href'))))
        assert(fs.existsSync(path.join(out,href)),href)
      console.log('PASS',width+'×'+height,shots.length+' 组',touch?'触屏模拟':'鼠标','键盘、机位锚点与依据链接')
      await ctx.close()
    }
    assert.deepEqual(issues,[])
  }finally{await browser.close()}
}
if(require.main===module){
  const option=process.argv[2]
  assert(!option||option==='--check','使用 node tests/district_compare.cjs [--check]')
  const task=option?check:build
  task().catch(e=>{console.error(e);process.exitCode=1})
}
module.exports={shots,build,check}
