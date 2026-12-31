// Exercise the self-contained nine-item comparison in desktop and touch layouts.
const {fs,path,root,assert,launch}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {pathToFileURL}=require('node:url')
const folder=path.join(root,'inspection/walkfix')
const report=JSON.parse(fs.readFileSync(path.join(folder,'report.json'),'utf8'))
const pageURL=pathToFileURL(path.join(folder,'index.html')).href
const campus=pathToFileURL(path.join(root,'dist/index.html')).href
const order=['service','avenue','ramp','moving','canopy','safe','lines','lamp','edge']
const details=['lines','curb','tactile']
function monitor(p,errors){
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
}
async function check(b,width,height,touch,errors){
  const page=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true})
  monitor(page,errors)
  const hit=selector=>touch?page.tap(selector):page.click(selector)
  await page.goto(pageURL+'#edge')
  assert.equal(await page.locator('nav button').count(),9)
  assert.equal(await page.locator('select option').count(),9)
  await hit('#next')
  assert.equal(page.url(),pageURL+'#service')
  await hit('#prev')
  assert.equal(page.url(),pageURL+'#edge')
  if(!touch){
    await page.keyboard.press('ArrowRight')
    assert.equal(page.url(),pageURL+'#service')
  }
  const slider=page.locator('input')
  for(const item of report.shots){
    const {id,code}=item
    const road=details.includes(id)
    const i=order.indexOf(road?'lines':id)
    assert(i>=0)
    if(touch)await page.selectOption('select',String(i))
    else await page.locator('nav button').nth(i).click()
    assert.equal(await page.isVisible('#more'),road)
    if(road)await hit('#more button:nth-child('+(details.indexOf(id)+1)+')')
    assert.equal(page.url(),pageURL+'#'+id)
    assert.equal(await page.locator('#walk').evaluate(a=>a.href),campus+code)
    for(const [selector,version] of [['#before','old'],['#after','now']]){
      const img=page.locator(selector)
      assert.equal(await img.getAttribute('src'),id+'-'+version+'.jpg')
      assert.deepEqual(await img.evaluate(async v=>{
        await v.decode()
        return [v.naturalWidth,v.naturalHeight]
      }),[item.width,item.height])
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await slider.scrollIntoViewIfNeeded()
    const box=await slider.boundingBox()
    assert(Math.abs(box.width/box.height-item.width/item.height)<.015,id+' distorted')
    const x=box.x+box.width*.78,y=box.y+box.height/2
    if(touch)await page.touchscreen.tap(x,y)
    else{
      await page.mouse.move(box.x+box.width/2,y)
      await page.mouse.down()
      await page.mouse.move(x,y,{steps:4})
      await page.mouse.up()
    }
    const v=Number(await slider.inputValue())
    assert(Math.abs(v-78)<=5,id+' drag '+v)
    assert.equal(await page.locator('#after').evaluate(img=>getComputedStyle(img).clipPath),'inset(0px 0px 0px '+v+'%)')
    for(const target of [100,0,50]){
      await hit('.switch button[value="'+target+'"]')
      assert.equal(await slider.inputValue(),String(target))
      assert.equal(await page.isVisible('figure i'),target===50)
    }
    await slider.press('ArrowLeft')
    assert.equal(await slider.inputValue(),'49')
    assert.equal(page.url(),pageURL+'#'+id)
  }
  await hit('#walk')
  await page.waitForFunction(code=>window.yh?.state().foot&&yh.shareCode()===code,report.shots.at(-1).code,{timeout:18000})
  await page.close()
  console.log('PASS',width,height,'9 items, 11 pairs, gestures, toggles and local walk entry')
}
async function main(){
  assert(report.passed&&report.shots.length===11)
  assert.equal(report.htmlSha256,digest(fs.readFileSync(path.join(root,'dist/index.html'))))
  assert.deepEqual(new Set(report.shots.map(s=>s.id)),new Set([...order,...details]))
  for(const shot of report.shots)for(const key of ['old','now']){
    assert.equal(shot[key],digest(fs.readFileSync(path.join(folder,shot.id+'-'+key+'.jpg'))))
  }
  const b=await launch(),errors=[]
  try{
    for(const [w,h] of [[1440,900],[390,844],[320,568],[812,240]])await check(b,w,h,w<=860,errors)
    assert.deepEqual(errors,[])
  }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
