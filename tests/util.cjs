const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const dir = name => { const p=path.resolve(root,name); fs.mkdirSync(p,{recursive:true}); return p }
const save = (filename, data) => fs.writeFileSync(filename,JSON.stringify(data,null,2)+'\n','utf8')
const load = name => {
  try { return require(name) } catch(e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e
    const fallback = path.join(os.homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules',name)
    if(!fs.existsSync(fallback)) throw e
    return require(fallback)
  }
}
const sharp = load('sharp')
async function launch() {
  const chromium = load('playwright').chromium
  const options = {headless:true}
  if(process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
  else if(process.env.BROWSER_CHANNEL) options.channel=process.env.BROWSER_CHANNEL
  else if(!fs.existsSync(chromium.executablePath())) {
    if(fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')) options.channel = 'chrome'
    else if(fs.existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')) options.channel = 'msedge'
  }
  return chromium.launch(options)
}
async function thumbnailSheet(files,dest,cols=2,w=480,h=300) {
  const rows=Math.ceil(files.length/cols), gap=8
  const tiles = await Promise.all(files.map(async(file,i)=>({
    input:await sharp(file).resize(w,h,{fit:'contain',background:'#f7f8f4'}).png().toBuffer(),
    left:gap+(i%cols)*(w+gap),top:gap+Math.floor(i/cols)*(h+gap)
  })))
  await sharp({create:{width:cols*(w+gap)+gap,height:rows*(h+gap)+gap,channels:3,background:'#f7f8f4'}}).composite(tiles).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(dest)
}
module.exports = {fs,path,os,assert,root,dir,save,sharp,launch,thumbnailSheet}
