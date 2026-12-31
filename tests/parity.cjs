// Compare the software and WebGL2 paths with identical camera framing.
// No remote resources. Chrome stays offline and receives only the project JS and GLB.
const {assert,fs,path,root,save,dir,launch,sharp,thumbnailSheet}=require('./util.cjs')
const {digest}=require('./model.cjs')
const {r,views,geometry}=require('./frames.cjs')
async function main() {
  const file=process.argv[2]||path.join(root,'yuhuai.glb')
  const out=dir(process.env.QA_OUT||'inspection/parity')
  const b=fs.readFileSync(file),glb=geometry(b)
  const browser=await launch(),report={browser:browser.version(),meshSha256:digest(b),shots:[]}
  try {
    const page=await browser.newPage({offline:true})
    await page.setContent('<!doctype html><html><body><canvas width="960" height="600" id="image"></canvas></body></html>')
    await page.addScriptTag({content:'const CampusViews='+JSON.stringify(views)})
    for(const file of ['outskirts.js','renderer.js','webgl.js']) await page.addScriptTag({path:path.join(root,'src',file)})
    report.adapter=await page.evaluate(data=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
      const g=ModelViewer.model(bytes.buffer),canvas=document.querySelector('canvas')
      window.renderGL=createCampusGL(canvas,ModelViewer,g)
      const gl=canvas.getContext('webgl2')
      const ext=gl?.getExtension('WEBGL_debug_renderer_info')
      return {
        renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',
        webgl2:!!gl,accelerated:!!window.renderGL
      }
    },b.toString('base64'))
    console.log(report.adapter)
    if(!report.adapter.accelerated){
      console.warn('WebGL2 acceleration unavailable. Skipping parity pass.')
      report.skipped=true; save(path.join(out,'results.json'),report);return
    }
    const images=[]
    for(const [i,mode] of [...views.map((_,i)=>[i,1]),[0,0],[1,2],[2,3],[7,3]]){
      const W=960,H=i===7?720:600
      const base64=await page.evaluate(({i,mode,W,H})=>{
        const canvas=document.getElementById('image')
        if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
        window.renderGL(CampusViews[i],W,H,mode,false,false,[0,0,W,H])
        const gl=canvas.getContext('webgl2')
        const err=gl.getError()
        if(err) throw Error('WebGL error '+err)
        return canvas.toDataURL('image/png').split(',')[1]
      },{i,mode,W,H})
      const png=Buffer.from(base64,'base64')
      const cpu=r.render(glb,views[i],W,H,mode,false,false,false).pixels
      const raw=sharp(Buffer.from(cpu),{raw:{width:W,height:H,channels:4}}).removeAlpha()
      // Low-pass before differencing because the GPU uses subpixel coverage and multisampling.
      const compact=im=>im.resize(W/4,H/4).removeAlpha().raw().toBuffer()
      const a=await compact(raw.clone()),d=await compact(sharp(png))
      let diff=0,large=0
      for(let k=0;k<a.length;k++) {
        const change=Math.abs(a[k]-d[k])
        diff+=change
        if(change>45) large++
      }
      const delta=+(diff/a.length).toFixed(2),outlierPercent=+(large*100/a.length).toFixed(2)
      report.shots.push({i,mode,name:views[i].name,delta,outlierPercent})
      images.push(await raw.png().toBuffer(),png)
      console.log(views[i].name,mode,delta,outlierPercent+'%')
    }
    await thumbnailSheet(images,path.join(out,'cpu-left_gl-right.jpg'),4,408,255)
    save(path.join(out,'results.json'),report)
    for(const shot of report.shots){
      assert(shot.delta<12 && shot.outlierPercent<6,'GPU 与 CPU 投影或着色差异较大 '+JSON.stringify(shot))
    }
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
