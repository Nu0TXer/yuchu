// Offline validation of inspection/profiles.html against the GLB section data.
// Run after tests/site_grade.cjs and tests/profiles.cjs.
'use strict'
const {launch,path,fs,assert,save,dir,root,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const out=dir(process.env.QA_OUT||'inspection/profiles-browser')
const pageFile=path.join(root,'inspection/profiles.html')
const grade=require('../inspection/site_grade.json')
const url=pathToFileURL(pageFile).href
const report={
  glb:digest(fs.readFileSync(path.join(root,'yuhuai.glb'))),
  htmlSha256:digest(fs.readFileSync(pageFile)),routes:grade.sections.length,
  lines:grade.lines,samples:grade.samples,offline:true,errors:[],checks:[],
  started:new Date().toISOString()
}

// All values under test come from the rendered DOM, not the reader's JS state.
function inspectPage(){
  const id=x=>document.getElementById(x),txt=x=>id(x).textContent
  const attr=(el,k)=>+id(el).getAttribute(k)
  window.getReadout=()=>({
    slider:+id('cursor').value,coord:+txt('coord'),alt:+txt('alt'),dist:+txt('dist'),
    x:attr('point','cx'),z:attr('point','cy'),cx:attr('dot','cx'),cy:attr('dot','cy'),
    guide:attr('guide','x1'),aria:id('cursor').getAttribute('aria-valuetext')
  })
  window.profileFields=()=>{
    const bounds=id('chart').getBoundingClientRect()
    const layout=[]
    const selector='button,select,input,header,main,footer,article,aside,.read,.stats,.read b,.stats b,#chart text,#chart,#plan,#pos,#count,#note'
    for(const el of document.querySelectorAll(selector)){
      const rect=el.getBoundingClientRect(),name=el.id||el.textContent.slice(0,14)
      if(!rect.width||!rect.height||rect.left<-.75||rect.right>innerWidth+.75)layout.push(name+' 超出视口')
      // Native selects can abbreviate their option. Check the full name in #note.
      if(el.tagName!=='SELECT'&&el.clientWidth&&el.scrollWidth-el.clientWidth>1)layout.push(name+' 裁切')
    }
    for(const sel of ['#chart text','.stats b','.read b','.actions > *','.tabs > *']){
      const els=Array.from(document.querySelectorAll(sel))
      for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
        const a=els[i].getBoundingClientRect(),b=els[j].getBoundingClientRect()
        const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left)
        const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
        if(dx>1&&dy>1)layout.push(sel+' '+i+' 与 '+j+' 重叠')
      }
    }
    return {
      route:+id('route').value,trace:+id('trace').value,label:id('route').selectedOptions[0].text,
      source:id('trace').selectedOptions[0].text,count:id('trace').options.length,
      readout:window.getReadout(),chartWidth:bounds.width,chartHeight:bounds.height,layout,
      overflow:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth,
      line:['x1','y1','x2','y2'].map(k=>attr('link',k)),slope:txt('slope'),rise:+txt('rise'),
      delta:+txt('delta'),dim:txt('dim'),countLabel:txt('count'),note:txt('note')
    }
  }
}

async function controls(p,mobile){
  const idx=()=>p.locator('#route').evaluate(el=>el.selectedIndex)
  await p.selectOption('#route','0')
  await p.click('#prev');assert.equal(await idx(),grade.sections.length-1,'上一组未回绕')
  await p.click('#next');assert.equal(await idx(),0,'下一组未回绕')
  await p.locator('#cursor').focus()
  await p.keyboard.press('Home');await p.keyboard.press('ArrowRight')
  assert.equal(await p.inputValue('#cursor'),'1','方向键微调')
  await p.keyboard.press('End');await p.keyboard.press('ArrowLeft')
  assert.equal(await p.inputValue('#cursor'),'9999','反向微调')
  await p.locator('#chart').scrollIntoViewIfNeeded()
  const chart=await p.locator('#chart').boundingBox()
  const target=[chart.x+53+(chart.width-70)*.627,chart.y+chart.height*.46]
  if(mobile)await p.touchscreen.tap(...target)
  else await p.mouse.move(...target)
  assert(Math.abs(+(await p.inputValue('#cursor'))-6270)<70,'图中移动读数点')
  await p.locator('#cursor').scrollIntoViewIfNeeded()
  const bounds=await p.locator('#cursor').boundingBox()
  const left=bounds.x+7,right=bounds.x+bounds.width-7,cy=bounds.y+bounds.height*.5
  await p.keyboard.press('Home')
  await p.mouse.move(left,cy);await p.mouse.down()
  await p.mouse.move(right,cy,{steps:5});await p.mouse.up()
  assert(+(await p.inputValue('#cursor'))>=9700,'拖动滑块')
}

async function lineTest(p,s,l,i,j,r){
  const key=(i+1)+'.'+(j+1)+' '+s.name
  const xy=v=>s.axis==='x'?[v,l.fixed]:[l.fixed,v]
  const check=(yes,...desc)=>{if(!yes)r.errors.push([key,...desc].join(' '))}
  await p.selectOption('#trace',String(j))
  const data=await p.evaluate(()=>window.profileFields())
  check(data.route===i&&data.trace===j&&data.count===s.lines.length,'路线或剖面不符')
  check(data.label.endsWith(s.name)&&data.source.endsWith(String(l.fixed))&&data.note.includes(s.name),'路线及描述文字')
  const initial=l.maxGrade?l.slopeAt:l.maxJump?l.jumpAt:.5*(s.from+s.to)
  check(Math.abs(data.readout.coord-initial)<.000501+Math.abs(s.to-s.from)*.0000501,'初始最大坡度或接缝位置')
  check(data.overflow<=0&&!data.layout.length,'页面溢出或内容遮挡',data.overflow,data.layout.join('/'))
  check(data.slope===(100*l.maxGrade).toFixed(2)+'%'&&Math.abs(data.rise-l.maxJump)<.0000051&&
    Math.abs(data.delta-(l.end-l.start))<.000051,'统计读数')
  check(data.dim===s.axis.toUpperCase()+' 坐标'&&data.countLabel.includes(l.samples.toLocaleString('zh-CN')),'轴或采样数')
  check(JSON.stringify(data.line)===JSON.stringify([...xy(s.from),...xy(s.to)]),'总图端点')
  await p.locator('#cursor').focus()
  await p.keyboard.press('Home');const start=await p.evaluate(()=>window.getReadout())
  await p.keyboard.press('End');const end=await p.evaluate(()=>window.getReadout())
  const mid=await p.evaluate(()=>{
    const q=document.getElementById('cursor')
    q.value='5000';q.dispatchEvent(new Event('input',{bubbles:true}))
    return window.getReadout()
  })
  for(const [reading,t] of [[start,0],[end,1],[mid,.5]]){
    const u=s.from*(1-t)+s.to*t,[x,z]=xy(u)
    check(reading.slider===10000*t&&Math.abs(reading.coord-u)<.000501&&
      Math.abs(reading.dist-Math.abs(s.to-s.from)*t)<.000501,'坐标或距离',t)
    check(Math.abs(reading.x-x)<.00001&&Math.abs(reading.z-z)<.00001,'总图游标',t)
    check(Math.abs(reading.cx-(53+t*(data.chartWidth-70)))<.01&&Math.abs(reading.cx-reading.guide)<.01&&
      reading.cy>=0&&reading.cy<=data.chartHeight,'剖面游标',t)
    check(Number.isFinite(reading.alt)&&reading.aria?.includes(reading.alt.toFixed(5)),'读数无障碍文本',t)
    if(t!==.5)check(Math.abs(reading.alt-(t?l.end:l.start))<.0000051,'端点高程',t,reading.alt)
    else{
      const q=l.profile.findIndex(([dist])=>s.from<s.to?dist>=u:dist<=u)
      const [s1,hA]=l.profile[q-1],[s2,hB]=l.profile[q]
      const expected=hA+(hB-hA)*(u-s1)/(s2-s1)
      check(Math.abs(reading.alt-expected)<.0000051,'中点高程',reading.alt,expected)
    }
  }
  r.lines++
  r.readings+=3
  r.maxOverflowPx=Math.max(r.maxOverflowPx,data.overflow)
}

async function checkSize(browser,width,height){
  const mobile=width<=768
  const p=await browser.newPage({offline:true,locale:'zh-CN',hasTouch:mobile,isMobile:mobile,
    viewport:{width,height},deviceScaleFactor:mobile?2:1})
  const r={width,height,touchEmulation:mobile,errors:[],lines:0,readings:0,maxOverflowPx:0,externalRequests:[]}
  report.checks.push(r)
  p.on('pageerror',e=>r.errors.push(String(e)))
  p.on('console',e=>{if(e.type()==='error')r.errors.push(e.text())})
  p.on('request',req=>{if(req.url()!==url)r.externalRequests.push(req.url())})
  await p.goto(url)
  await p.waitForSelector('#dot')
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(inspectPage)
  const info=await p.evaluate(()=>({
    width:innerWidth,hash:document.querySelector('#hash').textContent,
    options:document.querySelector('#route').options.length,offline:!navigator.onLine,
    blackShapes:[...document.querySelectorAll('#plan path')].filter(el=>
      getComputedStyle(el).fill==='rgb(0, 0, 0)'&&el.getBBox().height>5&&el.getBBox().width>5).length
  }))
  assert(info.width===width&&info.offline&&info.hash.includes(report.glb.slice(0,12))&&info.options===report.routes)
  assert.equal(info.blackShapes,0,'校园总图出现未指定填色的黑色区域')
  await controls(p,mobile)
  for(const [i,s] of grade.sections.entries()){
    await p.selectOption('#route',String(i))
    assert.equal(+(await p.inputValue('#trace')),Math.floor(s.lines.length/2),'默认平行剖面')
    for(const [j,l] of s.lines.entries())await lineTest(p,s,l,i,j,r)
  }
  // Capture the longest route name to review readability at small widths.
  const longest=grade.sections.reduce((a,b)=>a.name.length>b.name.length?a:b)
  await p.selectOption('#route',String(grade.sections.indexOf(longest)))
  await p.selectOption('#trace','0')
  await p.evaluate(()=>document.activeElement.blur())
  const shot=await p.screenshot({type:'jpeg',quality:90,fullPage:true,scale:'css'})
  await p.close()
  r.passed=r.lines===report.lines&&!r.errors.length&&!r.externalRequests.length
  console.log(width,r.passed?'PASS':'FAIL',r.lines,'lines',r.readings,'readings',r.errors.slice(0,3))
  return shot
}

async function main(){
  const browser=await launch()
  try{
    assert.equal(grade.glb,report.glb,'请先重新运行 tests/site_grade.cjs')
    assert.equal(grade.failures.length,0)
    report.chromium=browser.version()
    const shots=await Promise.all([[320,568],[390,844],[768,1024],[1366,768]].map(([w,h])=>checkSize(browser,w,h)))
    await thumbnailSheet(shots,path.join(out,'overview.jpg'),2,680,560)
    assert.equal(digest(fs.readFileSync(pageFile)),report.htmlSha256,'测试期间剖面页面有更新')
    assert(report.checks.every(r=>r.passed),'检查未通过，请查看 report.json')
    report.passed=true
  }catch(e){
    report.errors.push(String(e));throw e
  }finally{
    report.completed=new Date().toISOString()
    save(path.join(out,'report.json'),report)
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
