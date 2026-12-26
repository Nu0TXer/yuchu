// 同一个渲染器逐对渲染，机位、采样、光照锁定。初稿放左，修改版放右。
const {assert,fs,path,root,save,dir,sharp,thumbnailSheet}=require('./util.cjs')
const {views,map,render,geometry}=require('./frames.cjs')
const {inspect}=require('./model.cjs')
async function compare(round,initial,revised) {
  const out=dir(path.join(process.env.QA_OUT||'comparisons','round'+round))
  const left=fs.readFileSync(initial), right=fs.readFileSync(revised)
  const before=geometry(left),after=geometry(right)
  const details={round,order:['初稿',round===1?'体块':'精修'],left:inspect(left),right:inspect(right),shots:[]}
  assert.equal(details.left.triangles,91720)
  assert.notEqual(details.left.sha256,details.right.sha256)
  // Freeze the two original planning cameras independently of later layout edits.
  const top=round===1?{...map,x:0,z:-6,w:82,h:116}:map
  const front=round===1?{name:'正门',projection:'orthographic',x:0,y:9.99,z:35.9,a:.001,e:.02,w:56,h:22}:views[1]
  // One wider fixed camera over the rear strip keeps both the old (Z≈−39) and
  // revised (Z≈−70) buildings visible without translating either model.
  const rear={...views[6],x:0,y:7,z:-54,a:-.09,e:.79,w:70,h:43}
  const shots=round===1?[top,front]:[top,front,...views.slice(2).map(v=>v===views[6]?rear:v)]
  const frames=[]
  for(const [ix,o] of shots.entries()) {
    const w=o===top?880:1216,h=o===top?(round===1?1184:1408):o===views[7]?912:760
    const [a,b]=[await render(before,o,w,h),await render(after,o,w,h)]
    assert.notEqual(a.meta.sha256,b.meta.sha256,o.name+' 画面没有变化')
    const filename=String(ix+1).padStart(2,'0')+'_'+o.name+'.png'
    await sharp({create:{width:w*2+12,height:h,channels:3,background:'#ffffff'}})
      .composite([{input:a.png,top:0,left:0},{input:b.png,top:0,left:w+12}]).png().toFile(path.join(out,filename))
    const changes=a.small.reduce((sum,x,i)=>sum+Math.abs(x-b.small[i]),0)/a.small.length
    details.shots.push({filename,widthEach:w,height:h,mode:1,camera:a.meta.camera,meanDeltaRGB:+changes.toFixed(2)})
    frames.push(path.join(out,filename))
    console.log(round,filename,changes.toFixed(2))
  }
  await thumbnailSheet(frames,path.join(out,'overview.jpg'),round===1?1:2,round===1?1024:864,round===1?560:300)
  save(path.join(out,'cameras.json'),details)
}
async function run(){
  const base=process.argv[3]||path.join(root,'../聿见_聿怀初级中学建模工程/Yuhuai/yuhuai.glb')
  const target=process.argv[4]
  const selection=process.argv[2]||'both'
  assert(['1','2','both'].includes(selection),'使用 node tests/compare.cjs [1|2|both] [原版GLB] [本轮GLB]')
  if(selection!=='2') await compare(1,base,target||path.join(root,'inspection/mass.glb'))
  if(selection!=='1') await compare(2,base,target||path.join(root,'yuhuai.glb'))
}
run().catch(e=>{console.error(e);process.exitCode=1})
