// Inspect the physical GLB, independent of the formulas in src/sitework.py.
// X and Z are model units. Positive Z points out through the main school gate.
// node tests/site_grade.cjs [model.glb] [report.json]
'use strict'
const {fs,path,root,save,dir,assert}=require('./util.cjs')
const {inspect}=require('./model.cjs')
const {geometry}=require('./frames.cjs')
const file=path.resolve(process.argv[2]||path.join(root,'yuhuai.glb'))
const target=path.resolve(process.argv[3]||path.join(dir('inspection'),'site_grade.json'))
const bytes=fs.readFileSync(file), info=inspect(bytes), {p,names,part,col}=geometry(bytes)
const Y=1.6, EPS=0.00001, pitch=.025, headroom=1.22
const round=v=>+v.toFixed(6)
const failures=[], sections=[]
const frame=names.indexOf('Stone - Street island')
const paint=names.indexOf('Stone - Street markings')
assert(frame>=0 && paint>=0,'需要含道路和斑马线的 GLB')
const triangles=[]
let courtPaint=0
for(let i=0;i<p.length;i+=9){
  const group=part[i/9]
  if(group===frame) continue // A hole must not be masked by the display base.
  const y0=Math.min(p[i+1],p[i+4],p[i+7])-Y,y1=Math.max(p[i+1],p[i+4],p[i+7])-Y
  if(y1<-.002 || y0>.5+headroom) continue
  // White court lines are separate quads above the actual playing surface.
  // Retain the track bevel, coloured flooring and all vertical geometry.
  if(/^Stone - (Athletics|Basketball)/.test(names[group]) && y0===y1 && y0<.135 &&
      col[i/3]>238 && col[i/3+1]>220 && col[i/3+2]>175){courtPaint++;continue}
  triangles.push({i,group,lo:[0,2].map(a=>Math.min(p[i+a],p[i+a+3],p[i+a+6])),
    hi:[0,2].map(a=>Math.max(p[i+a],p[i+a+3],p[i+a+6]))})
}

// Intersect triangles (including vertical walls) with a vertical section plane.
// Return the parametric line segments of the section, s = X or Z, h = Y - datum.
function slice(axis,fixed,lo,hi){
  const spans=[],cuts=[lo,hi],a=axis==='x'?0:1,b=1-a
  for(const tri of triangles){
    if(tri.hi[b]<fixed || tri.lo[b]>fixed || tri.hi[a]<lo || tri.lo[a]>hi) continue
    const {i,group}=tri,points=[]
    for(let j=0;j<3;j++){
      const k=i+j*3,l=i+((j+1)%3)*3
      const d=p[k+b*2]-fixed,e=p[l+b*2]-fixed
      if(d===0) points.push([p[k+2*a],p[k+1]-Y])
      if(d*e<0){
        const t=d/(d-e)
        points.push([p[k+2*a]+t*(p[l+2*a]-p[k+2*a]),p[k+1]-Y+t*(p[l+1]-p[k+1])])
      }
    }
    for(let j=0;j<points.length-1;j++)for(let k=j+1;k<points.length;k++){
      let [[s,u],[t,v]]=[points[j],points[k]].sort((c,d)=>c[0]-d[0])
      if(t<lo || s>hi) continue
      const m=t-s>EPS?(v-u)/(t-s):null
      const left=Math.max(lo,s),right=Math.min(hi,t)
      const y=x=>u+(x-s)*m
      spans.push({left,right,y,m,group,low:m===null?Math.min(u,v):Math.min(y(left),y(right)),
        high:m===null?Math.max(u,v):Math.max(y(left),y(right))})
      cuts.push(left,right)
    }
  }
  // Include crossings of overlapping ramps, e.g. at the rear porch steps.
  const floors=spans.filter(t=>t.m!==null && t.low<.5 && t.group!==paint)
  for(let i=0;i<floors.length;i++)for(let j=i+1;j<floors.length;j++){
    const c=floors[i],d=floors[j],u=Math.max(c.left,d.left),v=Math.min(c.right,d.right)
    if(u>=v || c.m===d.m)continue
    const s=u+(d.y(u)-c.y(u))/(c.m-d.m)
    if(s>u&&s<v)cuts.push(s)
  }
  cuts.sort((a,b)=>a-b)
  return {spans,cuts:cuts.filter((v,i)=>i===0||v-cuts[i-1]>EPS)}
}
function check(name,axis,lines,from,to,opt={}){
  const lo=Math.min(from,to),hi=Math.max(from,to)
  const {jump=.021,grade=.095,ceiling=.255,stairs=0,requireGroup,range,needRamp=false}=opt
  const section={name,axis,from,to,jumpLimit:jump,gradeLimit:grade,ceiling,expectedRisers:stairs||undefined,lines:[]}
  sections.push(section)
  for(const fixed of lines){
    const {spans,cuts}=slice(axis,fixed,lo,hi),seen=new Set(),errors=new Set(),steps=[]
    const result={fixed,profile:[],samples:0,min:Infinity,max:-Infinity,maxJump:0,maxGrade:0}
    section.lines.push(result)
    function fail(reason,s,details){
      if(errors.has(reason))return
      errors.add(reason)
      failures.push({name,reason,x:round(axis==='x'?s:fixed),z:round(axis==='z'?s:fixed),details})
    }
    if(opt.crossing){
      // Count white bars independently of the continuous substrate.
      result.markings=opt.crossing.map(([a,b,n])=>{
        const extent=h=>spans.filter(t=>t.group===paint && t.m===0 && Math.abs(t.low-h)<EPS && t.left<b && t.right>a)
          .sort((c,d)=>c.left-d.left).reduce((all,t)=>{
            if(all.length && t.left<=all.at(-1)[1]+EPS)all.at(-1)[1]=Math.max(t.right,all.at(-1)[1])
            else all.push([t.left,t.right])
            return all
          },[])
        const red=extent(.012),white=extent(.018)
        if(red.length!==1 || Math.abs(red[0][0]-a)>EPS || Math.abs(red[0][1]-b)>EPS ||
          white.length!==n || white.some(([l,r])=>l<a-EPS || r>b+EPS))
          fail('横道区域或白条数量',a,{base:red,bars:white.length,expected:n})
        return {from:a,to:b,bars:white.length}
      })
    }
    let prev=null
    const run=from<to?1:-1
    if(run<0)cuts.reverse()
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],mid=(a+b)*.5
      const layer=spans.filter(t=>t.left<=mid&&t.right>=mid&&t.m!==null)
      const floor=layer.filter(t=>t.group!==paint && t.y(mid)>=-.001 && t.y(mid)<=ceiling)
        .sort((s,t)=>t.y(mid)-s.y(mid))[0]
      if(!floor){fail('无铺面',mid,[round(a),round(b)]);prev=null;continue}
      const group=names[floor.group],y=floor.y
      // Keep both heights at a step. Merge adjacent coplanar cuts for the offline plot.
      const profile=result.profile, last=profile.at(-1)
      if(prev && last && Math.abs(last[0]-a)<EPS && Math.abs(last[1]-y(a))<.000001){
        if(Math.abs(prev.m-floor.m)<1e-7)profile.pop()
      }else profile.push([round(a),round(y(a))])
      profile.push([round(b),round(y(b))])
      seen.add(group)
      if(opt.asphalt && !layer.some(t=>names[t.group]==='Stone - Asphalt'&&Math.abs(t.y(mid)-.006)<.0001))
        fail('缺沥青面',mid,group)
      if(prev){
        const delta=y(a)-prev.y(a)
        if(Math.abs(delta)>result.maxJump){
          result.maxJump=Math.abs(delta);result.jumpAt=round(a)
        }
        if(Math.abs(delta)>.021+EPS)steps.push({at:round(a),rise:round(delta),group})
        if(Math.abs(delta)>jump+EPS)fail('接缝高差',a,{delta:round(delta),group})
      }else if(i===1)result.start=round(y(a))
      result.end=round(y(b))
      if(Math.abs(floor.m)>result.maxGrade){
        result.maxGrade=Math.abs(floor.m);result.slopeAt=round(mid)
      }
      if(Math.abs(floor.m)>grade+EPS)fail('坡度',mid,{grade:round(floor.m),group})
      const count=Math.ceil(Math.abs(b-a)/pitch)
      for(let k=0;k<=count;k++){
        const s=a+(b-a)*k/count,h=y(s)
        result.samples++
        result.min=Math.min(h,result.min);result.max=Math.max(h,result.max)
        if(range&&(h<range[0]-EPS||h>range[1]+EPS))fail('标高',s,{height:round(h),group})
      }
      for(const t of spans){
        if(t.right<Math.min(a,b)-EPS || t.left>Math.max(a,b)+EPS || t.group===paint)continue
        const l=Math.max(Math.min(a,b),t.left),r=Math.min(Math.max(a,b),t.right)
        const low=t.m===null?t.low-y(l):Math.min(t.y(l)-y(l),t.y(r)-y(r))
        const high=t.m===null?t.high-y(l):Math.max(t.y(l)-y(l),t.y(r)-y(r))
        if(low<headroom-EPS&&high>Math.max(.035,jump)+EPS)
          fail('通道障碍',l,{group:names[t.group],low:round(low),high:round(high)})
      }
      prev=floor
    }
    if(requireGroup&&!seen.has(requireGroup))fail('未检出指定铺面',from,requireGroup)
    if(needRamp && result.maxGrade<.01)fail('未检出坡面',from,result.maxGrade)
    if(stairs && (steps.length!==stairs || steps.some(t=>t.rise<=0)))fail('台阶数量或方向',from,steps)
    if(steps.length)result.levelChanges=steps
    for(const k of ['min','max','maxGrade','maxJump'])result[k]=round(result[k])
    result.groups=Array.from(seen)
  }
}
const trio=(x,d=.2)=>[round(x-d),x,round(x+d)]
const roadway={asphalt:true,grade:.0001,range:[.0059,.0061]}
check('天山北路双向八车道','x',[42.96,44.89,46.81,48.74,53.27,55.19,57.11,59.04],-53.88,50.88,roadway)
check('春江路双向及丁字口','z',[-30.02,-27.06],-85.8,47,roadway)
check('正门车道至校内前坪','z',[-1,-.52,0,.52,1],45,23.3,{needRamp:true,range:[.005,.113]})
check('正门外步道至路口','x',trio(38.99),0,-24.8,{range:[.088,.11]})
check('天山北路两端坡口及中分带','z',[-19.12,-18.5,-17.9,-17.28],39,62.3,{crossing:[[42,49.69,14],[52.31,60,14]],needRamp:true,range:[.005,.11]})
check('春江路两端坡口','x',[36.92,37.3,37.76,38.2,38.61],-33.76,-24.2,{crossing:[[-31.6,-25.56,12]],needRamp:true,range:[.005,.11]})
check('春江路人行道至侧门','z',trio(-24.23),39,-12.05)
check('春江路至侧门内','x',trio(-12.05,.77),-27,-6,{needRamp:true,range:[.005,.069]})
check('侧门内至西侧球场','z',trio(-6),-12.05,-26)
check('侧门内通往东西通道','x',trio(-12.05),-6,24.06)
check('西侧球场入口至场内','z',trio(-6),-26,-37,{jump:.036,requireGroup:'Stone - Basketball and badminton'})
check('运动区西侧通道','z',trio(-2.02),-12.05,-54.4)
check('两球场间横向通道','x',trio(-30.2),-6,1.9)
// This short, bevelled sports curb is part of the running track. Its
// transverse face has a 0.032 rise over 0.14 and is not a circulation ramp.
check('跑道外沿倒角至场内','x',trio(-30.2),1.9,11,{grade:.235,jump:.036,requireGroup:'Stone - Athletics'})
check('后楼西端门廊坡道','z',trio(-2.02),-54.4,-57.45,{needRamp:true,requireGroup:'Rear - West return'})
check('运动区东侧通道','z',trio(24.06,.14),-12.05,-64.8)
check('东通道绕球网至后楼长楼门廊','x',trio(-64.8,.18),24.06,15.21,{needRamp:true,requireGroup:'Rear - Long block'})
check('后场东西两段铺装斜接','x',[-55.75,-57.2,-58.73,-60.28,-62.9,-63.39],-.32,2.13,
  {grade:.055,jump:.01,needRamp:true,range:[.027,.074],requireGroup:'Stone - Streets and courts'})
// Count the final rise to the upper landing. Two treads have three risers.
check('后楼西端台阶','z',trio(-6),-55.5,-57.4,{jump:.09,stairs:3})
check('后楼长楼台阶','z',trio(9),-62.9,-64.95,{jump:.09,stairs:3})
check('运动场主席台台阶','z',trio(1.15),-10,-8,{ceiling:.45,jump:.11,stairs:5})
check('前坪分流至地球仪两侧','x',trio(23.3),-5.75,5.75)
check('前廊西侧至天井','z',trio(-5.1,.14),23.3,9.4,{jump:.105,stairs:1})
check('前廊东侧至天井','z',trio(5.1,.14),23.3,9.4,{jump:.105,stairs:1})
check('侧门沿春江路步道至后楼外墙','z',trio(-24.23),-12.05,-74)
check('后街东西向车道','x',[-84.45,-81.61],-53.95,50.94,roadway)
check('春江路西侧支路','x',[-53.41,-50.44],-53.95,-26,roadway)
check('西侧支路的两处坡口','z',trio(-33.21),-59,-45.9,{needRamp:true,range:[.005,.106]})
check('东墙外小路至街口','z',trio(28.83),-82,38.81,{needRamp:true,range:[.005,.106]})
check('盲道接坡口穿过中分带至对面树带','z',trio(-18.21),38.7,68.85,{needRamp:true,range:[.005,.106]})
check('看台下沿至侧门连廊','z',trio(-19.99,.09),-54.72,-9.15,{range:[.027,.094]})
check('后楼西端错台外侧','z',trio(-19.31),-73.21,-56.45,{range:[.048,.081]})
const lines=sections.flatMap(s=>s.lines),samples=lines.reduce((n,l)=>n+l.samples,0)
const report={glb:info.sha256,triangles:info.triangles,datum:Y,headroom,pitch,courtPaint,
  method:'沿固定 X 或 Z 剖切 GLB 三角面，分段读取最上层铺面，逐段检查接缝、坡度及上方障碍。相邻分段各计算本侧端点。排除展示底座与标线，单独核查斑马线覆盖和白条数量。',
  scope:'模型相对单位。坡度为沿行进方向的升高与水平长度之比。台阶计入上平台的最后一次抬高。阈值用于模型回归，仅覆盖列出的剖面。',
  sectionCount:sections.length,lines:lines.length,samples,sections,failures}
save(target,report)
for(const f of failures) console.error(f.name,f.reason,f.x,f.z,JSON.stringify(f.details))
console.log('sections',sections.length,'lines',lines.length,'samples',samples,'issues',failures.length)
if(failures.length)process.exitCode=1
