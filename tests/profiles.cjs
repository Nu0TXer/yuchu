// node tests/profiles.cjs  —  build the self-contained section reader.
'use strict'
const {fs,path,root,assert}=require('./util.cjs')
const {digest}=require('./model.cjs')
const data=require('../inspection/site_grade.json')
assert.equal(data.glb,digest(fs.readFileSync(path.join(root,'yuhuai.glb'))),'请重新运行 node tests/site_grade.cjs')
assert.equal(data.failures.length,0,'请先处理剖面检测问题')
for(const s of data.sections)for(const l of s.lines){
  assert(l.profile?.length>1,'请重新运行 node tests/site_grade.cjs')
  for(const [pt,u,h] of [[l.profile[0],s.from,l.start],[l.profile.at(-1),s.to,l.end]]){
    assert(Math.abs(pt[0]-u)<=.00001 && pt[1]===h)
    pt[0]=u
  }
}
const html=String.raw`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>聿见 · 校园地面剖面</title>
<style>
*{box-sizing:border-box}
:root{--ink:#173c3b;--muted:#56716e;--paper:#f6f6f0;--line:#dbe3da;--green:#007565;--sun:#d75c28}
body{margin:0;color:var(--ink);background:var(--paper);font:14px/1.55 "Microsoft YaHei",system-ui,sans-serif}
header{background:#143d3e;color:white}
header div,main,footer{max-width:1270px;margin:auto;padding:0 28px}
header div,.row,.tabs,.read,.actions{display:flex;align-items:center;gap:12px}
header div{height:78px}
h1,h2,p{margin:0}
h1{font-size:19px;letter-spacing:1px;font-weight:550}
h2{font-size:16px;font-weight:600}
.logo{font:700 24px serif;letter-spacing:4px;border-right:1px solid #ffffff52;padding-right:12px}
header small{margin-left:auto;color:#c1dbd5}
main{display:grid;grid-template-columns:clamp(275px,27%,325px) minmax(0,1fr);gap:20px;padding-top:22px}
aside,article{border-radius:16px;background:white;border:1px solid var(--line);padding:23px 25px;min-width:0}
aside{display:flex;flex-direction:column;background:#eef2ea;padding:20px}
.row{justify-content:space-between;flex-wrap:wrap}
small,footer,.sub,label{font-size:12px;color:var(--muted)}
footer{padding-top:16px;padding-bottom:16px}
#plan{height:450px;width:100%;flex:1;margin:8px auto}
.pin{fill:var(--sun);stroke:white;stroke-width:.6}
#plan text{font-size:3.15px;fill:#214c49;text-anchor:middle;paint-order:stroke;stroke:#eef2ea;stroke-width:.75;stroke-linejoin:round;letter-spacing:.25px}
#plan .side{font-size:3px}
#plan path,#plan line{stroke-linecap:round;stroke-linejoin:round}
button,select{font:inherit;color:inherit;background:white;border:1px solid #cddbd4;padding:8px 10px;border-radius:8px;cursor:pointer;min-height:39px}
button:hover,select:hover{border-color:var(--green);color:var(--green)}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #eb9f57}
button:active{background:#dbece9}
.actions{gap:7px}
.actions button{width:40px;font-size:20px;line-height:1}
#route{font-weight:650;font-size:17px;min-width:0;flex:1}
.tabs{margin-top:14px;padding-bottom:16px;border-bottom:1px solid var(--line);flex-wrap:wrap}
#trace{font-size:13px;min-height:34px;padding:5px 9px}
#count{margin-left:auto}
#chart{display:block;width:100%;height:clamp(240px,31vh,325px);touch-action:pan-y;cursor:crosshair;overflow:visible}
#chart text{font:11px ui-monospace,Consolas,monospace;fill:var(--muted)}
.scaleRow{margin-top:16px}
.read{justify-content:space-between;background:#e6f3ed;border-radius:10px;padding:13px 19px;gap:8px}
.read span,.stats span{display:block;font-size:12px;color:var(--muted)}
.read b,.stats b{display:block;font:600 21px/1.6 Consolas,monospace;letter-spacing:-.6px;white-space:nowrap}
.read b{color:#006754}
.read div:nth-child(2) b{color:#af461b}
input{width:100%;margin:0;accent-color:var(--sun);height:26px;cursor:ew-resize}
#sliderWrap{padding:0 10px 4px 49px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:18px 0}
.stats div+div{padding-left:18px;border-left:1px solid var(--line)}
.stats b{font-size:19px}
#note{border-top:1px solid var(--line);padding-top:13px;color:#46625d;font-size:13px}
.legend{display:flex;align-items:center;gap:6px;justify-content:center;flex-wrap:wrap}
.legend i{width:16px;height:3px;background:var(--green)}
.legend i:last-of-type{background:var(--sun);border-radius:50%;height:9px;width:9px;margin-left:12px}
@media(max-width:840px){
 header div,main,footer{padding-left:14px;padding-right:14px}
 main{grid-template-columns:215px minmax(0,1fr);gap:11px}
 article,aside{padding:15px}
 .read b{font-size:17px}
 .read{padding:10px}
 #count{width:100%}
}
@media(max-width:720px){
 header div{height:58px}
 header small{display:none}
 h1{font-size:16px}
 main{display:flex;flex-direction:column;padding-top:12px}
 aside{display:grid;grid-template-columns:48% 1fr;align-content:center;gap:7px;align-items:center}
 #plan{grid-row:1/4;grid-column:1;height:257px;width:100%;margin:0}
 #plan text{font-size:3.65px}
 #plan .side{font-size:3.3px}
 .mobile{display:block!important;font-size:12px;color:var(--muted)}
 aside .row{justify-content:start;gap:2px;flex-direction:column;align-items:start}
 .legend{justify-content:start}
 #route{font-size:14px;padding:7px 3px}
 .actions button{width:34px;padding:6px}
 .tabs{gap:7px;margin-top:8px;padding-bottom:8px}
 #chart{height:216px}
 .scaleRow{margin-top:8px}
 .stats b,.read b{font-size:clamp(14px,3.9vw,18px)}
 .stats div+div{padding-left:8px}
 .stats{gap:5px;padding:13px 0}
 .read{gap:5px}
 article{padding:13px}
}
</style>
<header><div><span class="logo">聿见</span><h1>校园地面剖面</h1><small id="sum"></small></div></header>
<main>
<aside>
<div class="row"><h2>校园总图</h2><small>正门朝下 · 示意</small><span class="mobile" style="display:none">左侧为春江路，下方为天山北路。<br>共 ${data.lines} 条检测剖面。</span></div>
<svg id="plan" viewBox="-57 -97 111 169" role="img" aria-label="按模型平面坐标绘制的校园及当前剖面">
<defs><pattern id="bars" width="3" height=".55" patternUnits="userSpaceOnUse"><rect width="3" height=".55" fill="#be9c89"/><rect width="3" height=".22" fill="white"/></pattern></defs>
<rect x="-55" y="-95" width="107" height="165" rx="2" fill="#e6dcca"/>
<rect x="-23.55" y="-76" width="49.3" height="112" rx=".7" fill="#fbf9f1" stroke="#9bb5aa" stroke-width=".4"/>
<path d="M-31.6 -80H-25.56V38.8Q-25.56 42 -22.36 42H51V60H-54V42H-31.6Z M-54 -86H51V-80H-54Z M-54 -55H-31.6V-49H-54Z M27.79 -80H29.92V36H27.79Z M-54 64H51V66H-54Z" fill="#b9c6c7"/>
<path d="M-28.58 -79V36M-53 46H50M-53 56H50M-53 -83H50" fill="none" stroke="#fff" stroke-width=".24" stroke-dasharray="1.5 1.2"/>
<path d="M-53 51H-21M-15.5 51H50" stroke="#91b69a" stroke-width="2.2"/>
<rect x="-19.65" y="42" width="2.9" height="18" fill="url(#bars)"/>
<rect x="36.86" y="25.56" width="1.8" height="6.04" transform="rotate(90)" fill="url(#bars)"/>
<g fill="#b3cbc8" stroke="#6f9797" stroke-width=".32">
<path d="M-16.32 -71.55H15.95V-65.5H-.65V-57.92H-18.85V-65.5H-16.32Z"/>
<rect x="-21" y="8" width="7" height="23"/><rect x="14" y="8" width="7" height="23"/>
<ellipse cy="9.65" rx="20.66" ry="11.28"/><ellipse cy="9.65" rx="13.5" ry="5.3" fill="#e7e6d2"/>
<rect x="-7.6" y="35" width="15.2" height="1.8"/><rect x="-24.2" y="-14.35" width="1.5" height="4.6"/>
</g>
<rect x="2.5" y="-61.9" width="21.3" height="46.2" rx="10.65" fill="#d29578"/>
<rect x="5.15" y="-59.25" width="16" height="40.9" rx="8" fill="#9fc39b"/>
<g fill="none" stroke="#fffaf0" stroke-width=".33">
<rect x="3.6" y="-60.8" width="19.1" height="44" rx="9.55"/><rect x="6.23" y="-53.22" width="13.84" height="28.88"/>
<circle cx="13.15" cy="-38.78" r="2.2"/><path d="M6.23 -38.78H20.07"/>
<rect x="-19.2" y="-49.3" width="16.55" height="16.47" fill="#a9c1ad"/>
<path d="M-19.2 -41.07H-2.65M-10.9 -49.3V-32.83"/>
<rect x="-18" y="-32" width="7.5" height="8.1" fill="#c1ccb8"/>
</g>
<path fill="none" d="M0 -54V-17M-21 -55V-8L-13.72 -4.88" stroke="#91b398" stroke-width="1.6" stroke-dasharray="1.3 1.6"/>
<g fill="#d3baa0"><circle cx="-42.13" cy="28.31" r="5.35"/><path d="M-53 31V25H-45V15H-39V31Z"/>
<path d="M-49 -67H-40M-49 -40H-40M-49 -27H-40M-49 -14H-40M-49 -1H-40M-49 -91H45" stroke="#d3baa0" stroke-linecap="square" stroke-width="7"/>
<path d="M34 -68V36M46 -68V36" stroke="#d3baa0" stroke-width="8" stroke-dasharray="7 7" stroke-dashoffset="3"/></g>
<circle cy="20.1" r="1.6" fill="#628d8a"/>
<g><text x="-3" y="-67.4">后楼</text><text x="-11" y="-39.9">球场</text><text x="13" y="-37.65">跑道</text>
<text x="-16.2" y="-10.65">侧门</text><text x="0" y="10.8">天井</text><text x="6" y="27">前坪</text>
<text x="5.5" y="33.8">正门</text><text x="7.4" y="52.1">天山北路</text>
<text class="side" transform="translate(-28.1,6) rotate(-90)">春 江 路</text><text x="0" y="2.55">教学楼</text></g>
<line id="halo" stroke="white" stroke-width="2.6"/><line id="link" stroke="#007565" stroke-width="1.35"/>
<circle id="point" class="pin" r="1.72"/>
</svg>
<div class="legend sub"><i></i>剖面线<i></i>读数点</div>
<p class="sub" id="pos"></p>
</aside>
<article>
<div class="actions"><button id="prev" aria-label="上一组">‹</button><select id="route" aria-label="选择路线"></select><button id="next" aria-label="下一组">›</button></div>
<div class="tabs"><label for="trace">平行剖面</label><select id="trace"></select><span class="sub" id="count"></span></div>
<div class="row scaleRow"><small>相对高度 ΔY</small><small id="scale"></small></div>
<svg id="chart" role="img" aria-label="沿选中路线的实际模型地面剖面"></svg>
<div id="sliderWrap"><input id="cursor" type="range" min="0" max="10000" step="1" value="1900" aria-label="移动剖面读数点"></div>
<div class="read"><div><span id="dim">坐标</span><b id="coord"></b></div><div><span>相对高度</span><b id="alt"></b></div><div><span>距起点</span><b id="dist"></b></div></div>
<div class="stats"><div><span>最大坡度</span><b id="slope"></b></div><div><span>最大接缝高差</span><b id="rise"></b></div><div><span>起终点高差</span><b id="delta"></b></div></div>
<p id="note"></p>
</article>
</main>
<footer>模型相对单位，ΔY = Y − 1.600。剖面取自 GLB 铺面三角形，纵向按图示比例放大。总图轮廓仅作定位，数值未经现场测量。<br>在剖面上移动指针或拖动滑块可读取高度。聚焦滑块后可用方向键微调。 <span id="hash"></span></footer>
<script>
const report=${JSON.stringify(data).replaceAll('<','\\u003c')};
const $=id=>document.getElementById(id),txt=(id,x)=>$(id).textContent=x
const sections=report.sections, route=$('route'),trace=$('trace'),cursor=$('cursor'),chart=$('chart')
const fmt=(n,d=4)=>Number(n).toFixed(d),pct=n=>fmt(n*100,2)+'%'
const attr=(el,props)=>{for(const k in props)el.setAttribute(k,props[k])}
const xy=(x,z)=>s.axis==='x'?[x,z]:[z,x]
let s,l,P,X,H,W,base,axis
txt('sum',sections.length+' 组路线　/　'+report.lines+' 条剖面　/　'+report.samples.toLocaleString('zh-CN')+' 次采样')
txt('hash','GLB · '+report.glb.slice(0,12))
sections.forEach((a,i)=>route.add(new Option(String(i+1).padStart(2,'0')+'　'+a.name,i)))
function selectRoute(i){
 route.selectedIndex=(i+sections.length)%sections.length
 s=sections[route.selectedIndex]
 axis=s.axis.toUpperCase()
 trace.replaceChildren()
 s.lines.forEach((q,j)=>trace.add(new Option((axis==='X'?'Z':'X')+' = '+q.fixed,j)))
 trace.selectedIndex=Math.floor(s.lines.length/2)
 selectLine()
}
function selectLine(){
 l=s.lines[trace.selectedIndex];P=l.profile
 const [x1,y1]=xy(s.from,l.fixed),[x2,y2]=xy(s.to,l.fixed)
 for(const id of ['link','halo'])attr($(id),{x1,y1,x2,y2})
 txt('count',l.samples.toLocaleString('zh-CN')+' 次采样　·　'+axis+' 从 '+s.from+' 到 '+s.to)
 txt('dim',axis+' 坐标');txt('slope',pct(l.maxGrade));txt('rise',fmt(l.maxJump,5))
 txt('delta',(l.end>l.start?'+':'')+fmt(l.end-l.start))
 const note=s.expectedRisers?'沿线有 '+s.expectedRisers+' 处抬高，计入最后上平台的高差。':
 l.markings?'横道白纹共 '+l.markings.reduce((n,v)=>n+v.bars,0)+' 道，剖面显示标线下方的铺面。':
 s.gradeLimit>.2?'此段含跑道边缘倒角，最大坡度出现在局部过渡面。':
 '起点高度 '+fmt(l.start)+'，终点高度 '+fmt(l.end)+'。'
 txt('note',s.name+'　'+note+' 坡度按行进方向计算，接缝高差取相邻铺面边缘的高度差。')
 cursor.value=Math.round(10000*((l.maxGrade?l.slopeAt:l.maxJump?l.jumpAt:(s.from+s.to)/2)-s.from)/(s.to-s.from))
 draw()
}
function draw(){
 const w=chart.clientWidth,h=chart.clientHeight
 W=w-70;base=h-31
 const span=Math.max(.026,l.max-l.min),mid=(l.max+l.min)/2,lo=mid-span*.61,hi=mid+span*.61
 X=v=>53+(v-s.from)/(s.to-s.from)*W
 H=v=>base-(v-lo)/(hi-lo)*(base-15)
 const path=P.map(([a,b])=>fmt(X(a),3)+','+fmt(H(b),3)).join(' L')
 let out='<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#7dcdb2" stop-opacity=".56"/><stop offset="1" stop-color="#b2dfc9" stop-opacity=".18"/></linearGradient></defs>'
 for(let i=0;i<=4;i++){
   const y=lo+i*(hi-lo)/4
   out+='<path d="M53 '+H(y)+'h'+W+'" stroke="#dce7de" stroke-dasharray="3 3"/><text text-anchor="end" x="45" y="'+(H(y)+4)+'">'+fmt(y,3)+'</text>'
 }
 const ticks=w<450?3:6
 for(let j=0;j<=ticks;j++){
   const v=s.from+(s.to-s.from)*j/ticks
   out+='<text x="'+X(v)+'" y="'+(h-10)+'" text-anchor="'+(j===ticks?'end':'middle')+'">'+Number(fmt(v,2))+'</text>'
 }
 out+='<path d="M'+path+' V'+base+'H53Z" fill="url(#area)"/><path d="M'+path+'" stroke="#007565" stroke-linejoin="round" stroke-width="2.25" fill="none"/><line id="guide" y1="10" y2="'+base+'" stroke="#d75c28" stroke-dasharray="4 3"/><circle class="pin" id="dot" r="5.5" style="stroke-width:2"/>'
 chart.innerHTML=out
 txt('scale',axis+' 轴剖面　·　纵向 ×'+fmt((base-15)*Math.abs(s.to-s.from)/((hi-lo)*W),1))
 read()
}
function read(){
 const ratio=cursor.value/10000,v=s.from+ratio*(s.to-s.from)
 let j=1
 while(j<P.length-1&&(P[j][0]-v)*(s.to-s.from)<=0)j++
 const [a,h]=P[j-1],[b,k]=P[j],value=a===b?k:h+(k-h)*(v-a)/(b-a)
 const [x,z]=xy(v,l.fixed)
 attr($('dot'),{cx:X(v),cy:H(value)});attr($('guide'),{x1:X(v),x2:X(v)})
 attr($('point'),{cx:x,cy:z})
 txt('coord',fmt(v,3));txt('alt',fmt(value,5));txt('dist',fmt(Math.abs(v-s.from),3))
 txt('pos','X '+fmt(x,3)+'　·　Z '+fmt(z,3))
 cursor.setAttribute('aria-valuetext',$('pos').textContent+'，相对高度 '+fmt(value,5))
}
function point(e){cursor.value=10000*(e.clientX-chart.getBoundingClientRect().left-53)/W;read()}
chart.onpointermove=point;chart.onpointerdown=point;cursor.oninput=read
route.onchange=()=>selectRoute(route.selectedIndex);trace.onchange=selectLine
$('prev').onclick=()=>selectRoute(route.selectedIndex-1);$('next').onclick=()=>selectRoute(route.selectedIndex+1)
selectRoute(2);new ResizeObserver(draw).observe(chart)
</script></html>`
const dest=path.join(root,'inspection','profiles.html')
fs.writeFileSync(dest,html)
console.log(dest,Buffer.byteLength(html),'bytes')
