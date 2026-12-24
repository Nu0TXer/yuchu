// Visible controls need an unobstructed tap point. Also check pairwise overlap and clipping.
const {assert,path,root,dir,save,launch,thumbnailSheet}=require('./util.cjs')
const {pathToFileURL}=require('node:url')
const out=dir(process.env.QA_OUT||'inspection/layout')
const sizes=[
  [320,568],[360,640],[375,812],[390,844],[430,932],
  [568,320],[667,375],[844,390],[915,412],[1024,768],[1366,768],[1920,1080]
]
async function main(){
  const browser=await launch()
  try{
    const p=await browser.newPage({offline:true,reducedMotion:'reduce',hasTouch:true,isMobile:true})
    await p.goto(pathToFileURL(path.join(root,'dist/index.html')).href)
    await p.waitForFunction(()=>window.yh?.state().ready)
    const results=[],images=[]
    for(const [width,height] of sizes) {
      await p.setViewportSize({width,height})
      await p.waitForTimeout(170)
      for(const view of ['overview','compare','perspective']){
        await p.evaluate(view=>{
          yh.go(view==='perspective'?7:0)
          if(view==='compare'){
            document.querySelector('#bird').click()
            document.querySelector('#compare').click()
          }
        },view)
        await p.waitForTimeout(85)
        const check=await p.evaluate(()=>{
          const buttons=[...document.querySelectorAll('button')].filter(b=>b.offsetWidth*b.offsetHeight>0)
          const name=b=>b.id||b.parentElement.id+'-'+b.textContent
          const issues=[]
          for(const [i,b] of buttons.entries()) {
            const a=b.getBoundingClientRect()
            if(a.left<-.5||a.right>innerWidth+.5||a.top<-.5||a.bottom>innerHeight+.5)issues.push(name(b)+' outside viewport')
            if(!b.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))) issues.push(name(b)+' center obstructed')
            for(let k=i+1;k<buttons.length;k++){
              const other=buttons[k],c=other.getBoundingClientRect()
              const dx=Math.min(a.right,c.right)-Math.max(a.left,c.left)
              const dy=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)
              if(dx>2&&dy>2) issues.push(name(b)+' overlaps '+name(other)+' by '+Math.round(dx)+'×'+Math.round(dy))
            }
          }
          return {buttons:buttons.length,issues}
        })
        results.push({width,height,view,...check})
        if(check.issues.length) console.log(width,height,view,check.issues)
        if(view==='compare'||check.issues.length){
          const png=await p.screenshot({type:'jpeg',quality:89})
          if(check.issues.length)require('node:fs').writeFileSync(path.join(out,'issue-'+width+'-'+view+'.jpg'),png)
          if(view==='compare')images.push(png)
        }
      }
    }
    save(path.join(out,'results.json'),results)
    await thumbnailSheet(images,path.join(out,'map-sizes.jpg'),4,350,325)
    const failed=results.filter(r=>r.issues.length)
    assert.equal(failed.length,0,'请检查按钮覆盖或视口裁切')
    console.log('PASS',results.length,'layout states')
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
