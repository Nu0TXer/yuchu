// Run from the project root after building the page and refreshing browser captures.
// Only source files and artifacts in this checkout are scanned. No dependencies.
const fs=require('node:fs')
const path=require('node:path')
const zlib=require('node:zlib')
const root=path.resolve(__dirname,'..')
const brand='聿初', school='汕头市聿怀初级中学'
const ignore=new Set(['.git','node_modules','.venv','__pycache__','.cache','.pytest_cache','.mypy_cache','.ruff_cache','.pnpm-store'])
const problems=[]
const count={files:0,text:0,blend:0,checks:0}
const read=name=>fs.readFileSync(path.join(root,name),'utf8')
function check(ok,message){
  if(ok) count.checks++
  else problems.push(message)
}

// Match each character separately, including mixed HTML, JS, CSS and URL escapes.
function spelling(point){
  const char=String.fromCodePoint(point),hex=point.toString(16)
  const utf8=encodeURIComponent(char).replaceAll('%','(?:%(?:25)?|\\\\+x)')
  return '(?:'+[char,utf8,'%u'+hex,'\\\\+u0*'+hex,'\\\\+u\\{0*'+hex+'\\}',
    '\\\\+0*'+hex+'\\s?','&#(?:x0*'+hex+'|0*'+point+');?'].join('|')+')'
}
const first=0x807f,last=[0x89c1,0x898b]
const oldName=new RegExp(spelling(first)+'(?:'+last.map(spelling).join('|')+')','i')
const bytes=last.flatMap(code=>{
  const word=String.fromCodePoint(first,code),utf16=Buffer.from(word,'utf16le')
  return [Buffer.from(word),utf16,Buffer.from(utf16).swap16(),Buffer.from(Buffer.from(word).toString('base64'))]
})

// PNG IDAT is a compressed pixel stream. A four-byte UTF-16 match in it is
// unrelated to the picture's text. Keep all metadata and also check the
// decoded text of compressed zTXt and international iTXt records.
function pngMetadata(data){
  if(!data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return data
  const fields=[]
  for(let at=8;at<data.length;){
    const end=at+12+data.readUInt32BE(at)
    if(end>data.length)throw Error('Truncated PNG chunk')
    const type=data.toString('ascii',at+4,at+8),body=data.subarray(at+8,end-4)
    if(type!=='IDAT')fields.push(data.subarray(at,end))
    if(type==='zTXt'||type==='iTXt'){
      const flag=body.indexOf(0)+1
      if(type==='zTXt')fields.push(zlib.inflateSync(body.subarray(flag+1)))
      else if(body[flag]===1){
        const languageEnd=body.indexOf(0,flag+2),titleEnd=body.indexOf(0,languageEnd+1)
        fields.push(zlib.inflateSync(body.subarray(titleEnd+1)))
      }
    }
    at=end
    if(type==='IEND'){fields.push(data.subarray(end));break}
  }
  return Buffer.concat(fields)
}

function scanData(name,data){
  if(name.endsWith('.png'))data=pngMetadata(data)
  if(name.endsWith('.blend')){
    if(data.readUInt32LE(0)===0xfd2fb528){
      if(!zlib.zstdDecompressSync){
        console.warn('未检查压缩内容，当前 Node 不支持 Zstandard',name)
        return
      }
      data=zlib.zstdDecompressSync(data)
    }else if(data.readUInt16LE(0)===0x8b1f) data=zlib.gunzipSync(data)
    count.blend++
  }
  // Raw bytes include UTF-8 and UTF-16 metadata. This is not OCR of screenshot pixels.
  const literal=bytes.some(b=>data.includes(b))
  if(literal) problems.push(name+' 含旧称')
  if(/\.(?:jpg|jpeg|png|webp)$/i.test(name)) return
  if(name.endsWith('.glb')) data=data.subarray(20,20+data.readUInt32LE(12))
  else if(!data.includes(0)) count.text++
  const text=data.toString(data.includes(0)?'latin1':'utf8')
  if(!literal&&oldName.test(text)) problems.push(name+' 含转义旧称')
  if(name==='dist/index.html'){
    const model=text.match(/<script id="data" type="text\/plain">([A-Za-z0-9+/=]+)<\/script>/)
    check(model,'网页缺少内嵌模型')
    if(model) scanData('dist/index.html#embedded.glb',Buffer.from(model[1],'base64'))
  }
}
function walk(folder=''){
  for(const item of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
    if(ignore.has(item.name)||/\.(?:py[co]|blend\d+|log)$/.test(item.name)) continue
    const name=folder?folder+'/'+item.name:item.name
    if(oldName.test(item.name)) problems.push(name+' 文件名含旧称')
    if(item.isDirectory()) walk(name)
    else if(item.isFile()){
      count.files++
      scanData(name,fs.readFileSync(path.join(root,name)))
    }
  }
}
walk()
for(const name of ['src/template.html','dist/index.html']){
  const html=read(name)
  check(html.includes('<title>'+brand+'｜'+school+'三维校园漫游</title>'),name+' 标题不符')
  check(html.includes('<h1>'+brand+'</h1>')&&html.includes('<p>'+school+'</p>'),name+' 校名或副标题不符')
}
for(const name of ['src/control.js','dist/index.html']){
  check(read(name).includes(".download='"+brand+"_'"),name+' 截图下载名前缀不符')
}
const report=JSON.parse(read('inspection/browser/report.json'))
const shots=report.profiles.filter(p=>p.export)
check(['desktop','portrait'].every(id=>shots.some(p=>p.id===id)),'缺少桌面或触控截图导出记录')
for(const p of shots) check(/^聿初_[^/\\]+_[^/\\]+\.png$/.test(p.export.filename),p.id+' 截图下载名不符')

const release=read('src/package_release.py'),guide=read('BUILD.md')
for(const name of ['LICENSE','LICENSES/CC-BY-NC-SA-4.0.txt','LICENSING.md','BUILD.md'])
  check(read('README.md').includes(']('+name+')')&&fs.existsSync(path.join(root,name)),'项目介绍缺少有效链接 '+name)
check(release.includes('RELEASE = ROOT.parent / "交付" / "自由步行版"')&&guide.includes('交付/自由步行版'),'打包目录不符')
for(const file of [brand+'_2019校园_离线版.html',brand+'_完整工程.zip',brand+'_高清图集.zip','yuhuai-pages.zip']){
  check(release.includes('"'+file+'"')&&guide.includes(file),'脚本与交付说明未同时列出 '+file)
}

console.log('扫描',count.files,'个文件，含',count.text,'份文本和',count.blend,'个 Blender 工程')
if(problems.length){
  console.error('FAIL',problems.length,'项问题\n'+problems.join('\n'))
  process.exitCode=1
}else console.log('PASS',count.checks,'项标题、截图与打包检查，未找到旧称')
