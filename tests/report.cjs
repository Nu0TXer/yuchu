// Build a local inspection gallery only after the model, website and comparisons agree.
const {fs,path,root,assert}=require('./util.cjs')
const {digest}=require('./model.cjs')
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))
const hash=file=>digest(fs.readFileSync(path.join(root,file)))
const g=read('inspection/geometry.json'),b=read('inspection/browser/report.json')
const three=read('inspection/three/report.json'),parity=read('inspection/parity/results.json')
const layout=read('inspection/layout/results.json')
const orbit=read('inspection/orbit/record.json')
const walking=read('inspection/foot/report.json'),trail=read('inspection/foot/path.json')
for(const run of [walking,trail])assert(run.passed&&!run.errors.length&&run.htmlSha256===hash('dist/index.html'))
const gestures=read('inspection/navigation/report.json'),district=read('inspection/neighborhood/cameras.json')
assert(gestures.passed&&!gestures.errors.length&&gestures.htmlSha256===hash('dist/index.html'))
assert.equal(district.right.sha256,hash('yuhuai.glb'))
assert.equal(district.shots.length,6)
const rounds=[1,2].map(i=>read('comparisons/round'+i+'/cameras.json'))
assert(b.passed&&!b.quick&&!parity.skipped)
assert.equal(b.errors.length,0)
assert(layout.length>0&&layout.every(s=>!s.issues.length))
for(const value of [g.sha256,b.modelSha256,three.fileSha256,parity.meshSha256,rounds[1].right.sha256])
  assert.equal(value,hash('yuhuai.glb'),'检查记录不属于当前 GLB')
assert.equal(rounds[0].left.sha256,rounds[1].left.sha256)
assert.equal(rounds[0].right.sha256,hash('inspection/mass.glb'))
for(const value of [b.htmlSha256,g.htmlSha256,orbit.htmlSha256]) assert.equal(value,hash('dist/index.html'),'网页版本与检查不一致')
for(const f of g.frames) assert.equal(f.sha256,hash('previews/'+f.file))
const pairs=rounds.flatMap(r=>r.shots.map(s=>({...s,round:r.round,
 label:(r.round===1?'体块 · ':'')+s.camera.name,src:'../comparisons/round'+r.round+'/'+s.filename})))
const html=renderReport(g,b,three,parity,layout,pairs)
fs.writeFileSync(path.join(root,'inspection/index.html'),html,'utf8')
console.log('Built inspection/index.html',Buffer.byteLength(html),'bytes')

function renderReport(g,b,three,parity,layout,pairs) {
  const names={desktop:'电脑横屏',portrait:'手机竖屏模拟',landscape:'手机横屏模拟',tour:'完整导览',cpu:'禁用 WebGL',subpath:'本地子路径'}
  const number=n=>n.toLocaleString('en-US')
  const img=(src,name)=>`<a href="${src}"><img src="${src}" alt="${name}" loading="lazy"></a>`
  const tour=b.profiles.find(p=>p.id==='tour')
  const lights=g.lighting
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>聿初 · 本地验收图册</title>
<style>
*{box-sizing:border-box}html{background:#f7f7f1;color:#1a3e48;font:15px/1.72 'Microsoft YaHei','PingFang SC',sans-serif;scroll-behavior:smooth}
body{margin:0}a{color:#11677a;text-underline-offset:4px}header,main,footer{width:min(1170px,92vw);margin:auto}
header,nav,figcaption,.title,.tabs{display:flex;justify-content:space-between;align-items:center;gap:18px}
header{padding:24px 0;border-bottom:1px solid #bccbca}header strong{font:700 26px SimSun,serif;letter-spacing:.16em}
header a,nav a{text-decoration:none}header a:hover,nav a:hover{text-decoration:underline}
section{margin:38px 0 62px}h1,h2{font-family:SimSun,'Songti SC',serif;line-height:1.25;letter-spacing:.04em;margin:10px 0}
h1{font-size:clamp(25px,3.1vw,39px)}h2{font-size:28px}h3{font-size:16px}
p{margin:.6em 0}small,.muted,figcaption,footer{font-size:13px;color:#4a6971}
.kicker{font-size:12px;font-weight:700;letter-spacing:.12em;color:#99583f}
.mainlink{background:#194f60;color:white;padding:9px 18px;border-radius:7px;text-decoration:none}
.tabs{gap:5px;justify-content:flex-start;margin:18px 0;flex-wrap:wrap}
button{color:inherit;font:inherit;border:1px solid #cedcd8;background:transparent;padding:5px 13px;border-radius:5px;cursor:pointer}
button:hover{background:#e3eee9}button[aria-pressed=true]{background:#164d5d;color:white;border-color:transparent}
figure{margin:0}img{display:block;width:100%;height:auto}
.frame{width:100%;background:#e7efed;position:relative;border-radius:10px;overflow:hidden;display:flex;justify-content:center}
#scene{--split:50%;--height:490px;width:min(100%,var(--cap));aspect-ratio:var(--ratio);position:relative;overflow:hidden;user-select:none}
#scene img{position:absolute;top:0;height:100%;width:var(--span);max-width:none;pointer-events:none}
#rev{right:0}#old{left:0}
.clip{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#slider{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
#scene:focus-within{outline:3px solid #30899b;outline-offset:-3px}
.rule{position:absolute;left:var(--split);top:0;height:100%;width:2px;background:white;transform:translateX(-50%);box-shadow:0 0 6px #16353c44}
.rule:after{content:'↔';display:grid;place-items:center;color:#174453;position:absolute;top:50%;font-size:22px;font-weight:bold;width:38px;height:38px;background:white;box-shadow:0 1px 12px #17445340;border-radius:50%;transform:translate(-50%,-50%)}
.badge{position:absolute;top:10px;background:#133942da;color:white;padding:4px 13px;font-size:13px;border-radius:5px;pointer-events:none}
#left{left:12px}#right{right:12px}
figcaption{padding-top:10px;align-items:flex-start}figcaption a{white-space:nowrap}
.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:20px 15px;margin-top:20px}
.gallery img,.checks img{border-radius:6px;aspect-ratio:1.6;object-fit:contain;background:#e3ece9}
.gallery a:hover img,.checks a:hover img{outline:2px solid #367b82}
.scroll{overflow:auto;margin:20px 0}table{border-collapse:collapse;width:100%;text-align:left;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:14px}
th,td{padding:9px 14px;border-bottom:1px solid #cbd8d5}th{background:#e7eeeb}
.checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px}
.checks img{aspect-ratio:auto}
footer{border-top:1px solid #cbd8d5;padding:22px 0 50px;overflow-wrap:anywhere}
@media(max-width:750px){
  header,nav,.title{gap:10px;flex-wrap:wrap}nav{font-size:13px}header{padding:14px 0}
  section{margin:26px 0 40px}h2{font-size:24px}button{font-size:13px;padding:5px 9px}
  .gallery{grid-template-columns:repeat(2,1fr)}.checks{grid-template-columns:1fr}
  .gallery figcaption{display:block;padding:5px 0}.gallery figcaption span{display:block}
  .badge{font-size:11px;padding:2px 7px}th,td{padding:8px}
}
</style>
</head>
<body>
<header><strong>聿初</strong><nav><a href="#pairs">版本对照</a><a href="#gallery">渲染图</a><a href="#browser">浏览器</a><a href="#mesh">模型核对</a></nav></header>
<main>
<section id="pairs">
<div class="title"><div><span class="kicker">本地验收图册　/　校园艺术示意</span><h1>汕头市聿怀初级中学</h1></div><a class="mainlink" href="../dist/index.html">打开三维校园 ↗</a></div>
<p>拖动白线查看同一机位下的变化。第一轮核对总体布局，第二轮检查立面、遮挡和运动区。两侧都使用自制模型和相同光照。</p>
<div class="tabs" id="menu">${pairs.map((item,i)=>`<button type="button" data-ix="${i}" aria-pressed="false">${item.label}</button>`).join('')}</div>
<figure><div class="frame"><div id="scene">
<img id="rev" alt="修改版"><div class="clip"><img id="old" alt="初稿"></div><div class="rule"></div>
<span class="badge" id="left">初稿</span><span class="badge" id="right">精修</span>
<input id="slider" type="range" min="0" max="100" value="50" aria-label="拖动比较两个版本">
</div></div>
<figcaption><span id="camera"></span><a id="open" href="#">并排原图 ↗</a></figcaption></figure>
<p><a href="../dist/index.html${walking.profiles[0].spawnCode}">从校门外开始步行</a>　<a href="foot/trail.jpg">从正门到运动场</a>　<a href="foot/overview.jpg">键盘和摇杆实测</a>　<a href="foot/terrain.json">地形和碰撞检查</a></p>
<p><a href="walkfix/index.html">九项步行修复 · 道路、碰撞和触摸对照</a>　<a href="outskirts/index.html">街区远景 · 八组同机位对比</a>　<a href="mobilefix/overview.jpg">小地图、摇杆与竖屏保存</a>　<a href="repairs/overview.jpg">导览续播与路面近景</a>　<a href="repairs/rear.jpg">后街巷口</a></p>
<p><a href="neighborhood/index.html">校园与街坊六景</a>　<a href="../街坊实景复核.md">2025、2026 年复核依据</a>　<a href="street/overview.jpg">沿街看六站</a>　<a href="navigation/overview.jpg">自由平移与聚焦</a>　<a href="navigation/report.json">手势实测</a></p>
<p><a href="../comparisons/site/index.html#13">从较早版本查看 13 景与路口高位</a>　<a href="profiles.html">沿街与场地剖面</a>　<a href="../场地校核.md">校核依据</a></p>
<p class="muted">另见 <a href="baseline/original-previews.jpg">初稿十景</a>、<a href="../comparisons/round1/cameras.json">第一轮机位</a>、<a href="../comparisons/round2/cameras.json">第二轮机位</a> 和 <a href="../取景依据.md">取景依据</a>。</p>
</section>
<section id="gallery">
<span class="kicker">01　/　无界面预览</span><h2>校园的四种光线</h2>
<p>点击缩略图查看高清原图。全部 ${g.frames.length} 张图由同一份 GLB 渲染，先按目标边长的 1.75 倍采样，再缩小到输出尺寸。</p>
<div class="gallery">${g.frames.map(f=>`<figure>${img('../previews/'+f.file,f.file)}<figcaption><span>${f.file.replace(/\.png$/,'').replace('_','　')}</span><span>${f.width} × ${f.height}</span></figcaption></figure>`).join('')}</div>
</section>
<section id="browser">
<span class="kicker">02　/　交互验证</span><h2>在断网和本地子路径下打开</h2>
<p>无头 Chrome ${b.chromium}，${b.cpu}。首屏时间从页面导航开始计至模型可操作。帧率按连续拖动期间应用实际重绘次数计算，手机数据来自桌面浏览器触控模拟。</p>
<div class="scroll"><table>
<thead><tr><th>环境</th><th>视口</th><th>渲染</th><th>首屏</th><th>拖动采样</th><th>平均帧率</th><th>截图</th></tr></thead>
<tbody>${b.profiles.map(p=>`<tr><td>${names[p.id]}</td><td>${p.width} × ${p.height}</td><td>${p.renderer}</td><td>${p.firstReadyMs} ms</td><td>${p.drag? p.drag.frames+' 帧 / '+(p.drag.durationMs/1000).toFixed(2)+' 秒':'—'}</td><td>${p.drag?p.drag.fps+' fps':'—'}</td><td><a href="browser/${p.screenshots[0]}">查看</a></td></tr>`).join('')}</tbody></table></div>
<p>导览实测 ${(tour.tourDurationMs/1000).toFixed(1)} 秒，共 ${tour.timeline.length} 段。已检查暂停、继续、拖动接管和复位。离线分享码、本地 /yuchu/ 与 /yuhuai/ 链接和刷新后的视角均已验证。测试拦截复制动作以核对链接内容。</p>
<p>${layout.length} 组布局检查覆盖 ${new Set(layout.map(v=>v.width+'x'+v.height)).size} 个视口，检查按钮裁切、重叠与中心点击位置。</p>
<p>绕地球仪向左右移动时，镜头半径从 12.98 缩至 6.93。分别保存并重开两个侧面视角，再拖回正面，核对镜头位置和缩放。<a href="orbit/sides.jpg">查看侧面取景</a>　<a href="orbit/record.json">环绕记录</a>　<a href="orbit/sources.jpg">资料入口</a></p>
<p><a href="browser/overview.jpg">全部浏览器截图</a>　<a href="layout/map-sizes.jpg">各尺寸示意图</a>　<a href="browser/report.json">交互报告</a>　<a href="layout/results.json">布局报告</a></p>
</section>
<section id="mesh">
<span class="kicker">03　/　跨渲染器检查</span><h2>同一份几何与顶点色</h2>
<p>共 ${g.meshes} 组网格、${number(g.triangles)} 个三角面、${number(g.colors)} 种顶点色。模型 ${(g.bytes/1e6).toFixed(2)} MB，离线网页 ${(g.htmlBytes/1e6).toFixed(2)} MB。灯光检查识别出 ${number(lights.litWindowTriangles)} 个点亮窗面三角形和 ${number(lights.darkWindowTriangles)} 个未点亮窗面三角形。</p>
<div class="checks">
<div><h3>独立查看器 · Three.js r${three.revision}</h3><p>独立加载 GLB，逐网格核对顶点位置、颜色数据、三角面数与模型边界。查看器使用自己的材质光照。</p>
${img('three/overview.jpg','Three.js 独立预览')}<p><a href="three/report.json">查看逐组校验</a></p></div>
<div><h3>网页软件渲染与 WebGL2</h3><p>每组左侧为 CPU，右侧为 WebGL2。共 ${parity.shots.length} 组，缩小至四分之一边长后，各组平均通道误差最高 ${Math.max(...parity.shots.map(d=>d.delta)).toFixed(2)} / 255。</p>
${img('parity/cpu-left_gl-right.jpg','CPU 与 GPU 同视角比较')}<p><a href="parity/results.json">查看逐项偏差</a></p></div>
</div>
</section></main>
<footer><a href="geometry.json">几何与光照记录</a>　<a href="../yuhuai.glb">GLB</a>　<a href="../yuhuai.blend">Blender 工程</a>　<a href="../README.md">项目介绍</a>　<a href="../BUILD.md">构建指南</a>　<a href="../LICENSING.md">许可与署名</a>
<p>GLB　SHA-256　${g.sha256}<br>HTML　SHA-256　${g.htmlSha256}</p></footer>
<script>
const rows=${JSON.stringify(pairs)},get=id=>document.getElementById(id)
const buttons=Array.from(document.querySelectorAll('#menu button'))
function position(){get('scene').style.setProperty('--split',get('slider').value+'%')}
function choose(i){
 const row=rows[i],v=row.camera,w=row.widthEach,h=row.height,scene=get('scene')
 for(const k of ['rev','old'])get(k).src=row.src
 get('open').href=row.src
 get('right').textContent=row.round===1?'体块':'精修'
 get('camera').textContent=(row.round===1?'第一轮 · ':'第二轮 · ')+v.name+'　'+(v.projection==='perspective'?'透视，水平视场 '+v.horizontalFovDeg.toFixed(1)+'°':'正交，横向跨度 '+v.horizontalSpan.toFixed(1))
 scene.style.setProperty('--ratio',w+'/'+h)
 scene.style.setProperty('--cap',Math.round(Math.min(1150,635*w/h))+'px')
 scene.style.setProperty('--span',(200+1200/w)+'%')
 get('slider').value=50
 position()
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
}
get('slider').oninput=position
buttons.forEach((b,i)=>b.onclick=()=>choose(i))
choose(rows.findIndex(r=>r.camera.name==='校外平视'))
</script></body></html>`
}
