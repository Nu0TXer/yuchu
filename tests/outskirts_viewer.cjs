const {path,root,assert,launch}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const {shots}=require('../inspection/outskirts/report.json')
const url=file=>pathToFileURL(path.join(root,file)).href
async function check(browser,width,height,isMobile){
  const page=await browser.newPage({viewport:{width,height},isMobile,hasTouch:isMobile,offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.goto(url('inspection/outskirts/index.html')+'#night')
  const selected=page.locator('nav [aria-current=true]')
  assert.equal(await selected.textContent(),shots.at(-1).title)
  await page.click('#next')
  assert.equal(await selected.textContent(),shots[0].title)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await selected.textContent(),shots.at(-1).title)
  for(const [i,shot] of shots.entries()){
    const button=page.locator('nav button').nth(i)
    if(isMobile)await button.tap()
    else await button.click()
    assert.equal(await selected.textContent(),shot.title)
    assert.equal(await page.textContent('h2'),shot.title)
    assert.equal(new URL(page.url()).hash,'#'+shot.id)
    assert.equal(await page.locator('#walk').evaluate(a=>a.href),url('dist/index.html')+shot.code)
    for(const [selector,phase] of [['#before','old'],['#after','now']]){
      const file=shot.id+'-'+phase+'.jpg'
      assert.equal(await page.getAttribute(selector,'src'),file)
      assert.deepEqual(await page.locator(selector).evaluate(async img=>{
        await img.decode()
        return [img.naturalWidth,img.naturalHeight]
      }),[1440,900])
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth))
    const slider=page.locator('input')
    const {x,y,width:w,height:h}=await slider.boundingBox()
    assert(Math.abs(w/h-1.6)<.01)
    if(isMobile){
      await page.touchscreen.tap(x+.8*w,y+.5*h)
    }else{
      await page.mouse.move(x+w*(Number(await slider.inputValue())/100),y+h/2)
      await page.mouse.down()
      await page.mouse.move(x+.2*w,y+h/2,{steps:5})
      await page.mouse.up()
    }
    const value=Number(await slider.inputValue())
    assert(Math.abs(value-(isMobile?80:20))<=3)
    assert.equal(await page.locator('#after').evaluate(img=>getComputedStyle(img).clipPath),'inset(0px 0px 0px '+value+'%)')
    await slider.press('Home')
    assert.equal(await slider.inputValue(),'0')
    await slider.press('ArrowRight')
    assert.equal(await slider.inputValue(),'1')
    assert.equal(await selected.textContent(),shot.title)
  }
  await page.click('#walk')
  await page.waitForFunction(code=>window.yh?.state().foot&&yh.shareCode()===code,shots.at(-1).code,{timeout:12000})
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS',width,height,shots.length,'offline comparisons and walk link')
}
async function main(){
  const browser=await launch()
  try{
    await check(browser,1440,900,false)
    await check(browser,375,812,true)
    await check(browser,320,568,true)
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
