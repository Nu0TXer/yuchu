// 用法 node tests/baseline.cjs <原附件中包含 dist 和 previews 的工程目录>
const {fs,path,assert,root,dir,save,launch,thumbnailSheet}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
assert.ok(process.argv[2],'请提供原附件工程目录')
const orig=path.resolve(process.argv[2])
const out=dir('inspection/baseline')
const base=path.join(orig,'dist/index.html')
async function run() {
  assert.ok(fs.existsSync(base),'需要另备初稿目录')
  const images=fs.readdirSync(path.join(orig,'previews')).filter(n=>n.endsWith('.png')).sort().map(n=>path.join(orig,'previews',n))
  assert.equal(images.length,10)
  await thumbnailSheet(images,path.join(out,'original-previews.jpg'))
  const browser=await launch()
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    await page.goto(pathToFileURL(base).href)
    await page.locator('#start').waitFor({state:'hidden'})
    const report=await page.evaluate(()=>({school:document.title.split('·').at(-1).trim(),views:ModelViewer.scenes.length,triangles:g.size/3,mode}))
    assert.equal(report.views,7)
    assert.equal(report.triangles,91720)
    report.browser=browser.version()
    report.htmlBytes=fs.statSync(base).size
    report.shots=[]
    // 只隐藏旧版页眉，保留原始相机、场景及工具栏。原附件文件不变。
    await page.screenshot({path:path.join(out,'desktop.png'),style:'.mark{visibility:hidden!important}'})
    await page.click('#marks')
    for (const [key,id] of [['m','map'],['1','gate'],['0','campus']]){
      await page.keyboard.press(key)
      await page.waitForFunction(key=>key==='m'?o.e===Math.PI/2:loc===+key&&o.w===ModelViewer.scenes[loc].w,key)
      await page.click('#save')
      const png=await page.locator('#photo').getAttribute('src')
      fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(png.split(',')[1],'base64'))
      report.shots.push({id,...await page.evaluate(()=>({camera:o,hash:shareCode()}))})
      await page.keyboard.press('Escape')
    }
    const initial=await page.evaluate(()=>o.a)
    await page.mouse.move(570,410)
    await page.mouse.down()
    await page.mouse.move(735,405,{steps:5})
    await page.mouse.up()
    report.rotation=await page.evaluate(()=>o.a)
    assert.notEqual(initial,report.rotation)
    assert.deepEqual(errors,[])
    console.log(report)
    save(path.join(out,'record.json'),report)
  } finally { await browser.close() }
}
run().catch(e=>{console.error(e);process.exitCode=1})
