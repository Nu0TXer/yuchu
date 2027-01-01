// Test the same offline page that is published to Pages. No external requests.
const {assert, fs, path, root, dir, launch} = require('./util.cjs')
const {pathToFileURL} = require('node:url')
const {execFileSync} = require('node:child_process')
const {digest} = require('./model.cjs')
const pageURL = pathToFileURL(path.join(root, 'dist/index.html')).href
const filename = 'yuchu-web-source.zip'
const screens = [[1440,900], [320,568], [390,844], [812,375], [568,320]]

// Compare every entry with the checkout before running the downloaded builder.
// The allowlist also stops unexpected paths from being extracted.
function verifyArchive(archive) {
  const verify = String.raw`
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import subprocess, sys

repo, archive = map(Path, sys.argv[1:])
expected = {
    'LICENSE', 'LICENSES/CC-BY-NC-SA-4.0.txt', 'LICENSING.md', 'SOURCE.md',
    'views.json', 'yuhuai.glb', 'src/build.py', 'src/template.html',
    'src/control.js', 'src/foot.js', 'src/footing.js', 'src/outskirts.js',
    'src/renderer.js', 'src/webgl.js'
}
with TemporaryDirectory(dir=archive.parent) as tmp, ZipFile(archive) as z:
    target = Path(tmp)
    if sorted(z.namelist()) != sorted(expected):
        raise ValueError(f'Unexpected source ZIP contents: {z.namelist()}')
    for name in sorted(expected):
        source = repo / name
        canonical = source.read_bytes() if name.endswith('.glb') else source.read_text('utf-8').encode('utf-8')
        if z.getinfo(name).file_size != len(canonical) or z.read(name) != canonical:
            raise ValueError(f'Downloaded file differs from original: {name}')
    z.extractall(target)
    subprocess.run([sys.executable, 'src/build.py'], cwd=target, check=True)
    if (target / 'dist/index.html').read_bytes() != (repo / 'dist/index.html').read_bytes():
        raise ValueError('Extracted sources did not reproduce the published page byte-for-byte')
    print('PASS', len(expected), 'source files and identical rebuilt page')
`
  execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
    ['-X', 'utf8', '-c', verify, root, archive], {stdio:'inherit'})
}

async function checkInfo(page) {
  const dialog = page.locator('#info[open]')
  await dialog.waitFor({state:'visible', timeout:8000})
  assert.match(await dialog.locator('h2').first().innerText(), /聿初|关于|许可/)
  const text = await dialog.innerText()
  assert.match(text, /GPL[\s-]*v?3(\.0)?/i)
  assert.match(text, /CC[\s-]+BY-NC-SA[\s-]+4\.0/i)
  assert(await dialog.locator('#sourceZip').isVisible(), 'Missing source download')
  const size = await dialog.evaluate(el => {
    const box = el.getBoundingClientRect()
    return {left:box.left, right:box.right, viewport:innerWidth,
      overflow:el.scrollWidth-el.clientWidth, page:document.documentElement.scrollWidth}
  })
  assert(size.left >= -1 && size.right <= size.viewport+1 && size.overflow <= 1 &&
    size.page <= size.viewport+1, 'Horizontal overflow: '+JSON.stringify(size))
}

async function inspect(browser, width, height, scratch, expectedHash) {
  const touch = width < 1000
  const page = await browser.newPage({viewport:{width,height}, hasTouch:touch, isMobile:touch,
    reducedMotion:'reduce', offline:true, acceptDownloads:true})
  const hit = selector => touch ? page.tap(selector) : page.click(selector)
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  try {
    await page.goto(pageURL)
    await page.waitForFunction(() => window.yh?.state().ready)
    assert.equal(await page.title(), '聿初｜汕头市聿怀初级中学三维校园漫游')
    const stamp = await page.isVisible('#stamp')
    assert(stamp, 'Missing about button')
    if (stamp) {
      await hit('#stamp')
      await checkInfo(page)
      await page.keyboard.press('Escape')
      await page.locator('#info').waitFor({state:'hidden'})
    }

    // Start from a new document to test direct links as well as the UI.
    await page.goto('about:blank')
    await page.goto(pageURL+'#license')
    await page.waitForFunction(() => window.yh?.state().ready)
    await checkInfo(page)
    const [download] = await Promise.all([page.waitForEvent('download'), hit('#sourceZip')])
    assert.equal(download.suggestedFilename(), filename)
    const hash = digest(fs.readFileSync(await download.path()))
    if (expectedHash) assert.equal(hash, expectedHash, 'Source ZIP differs across screens')
    else {
      const archive = path.join(scratch, filename)
      await download.saveAs(archive)
      verifyArchive(archive)
      fs.unlinkSync(archive)
    }
    await hit('#infoClose')
    await page.locator('#info').waitFor({state:'hidden'})
    assert.deepEqual(errors, [])
    console.log('PASS', width+'×'+height, stamp ? 'button and #license' : '#license', filename)
    return hash
  } finally { await page.close() }
}

async function main() {
  const browser = await launch()
  try {
    const scratch = fs.mkdtempSync(path.join(dir('../work/rights10'), 'license-test-'))
    let hash
    for (const [width,height] of screens) hash = await inspect(browser, width, height, scratch, hash)
    fs.rmdirSync(scratch)
    console.log('Source ZIP SHA-256', hash)
  } finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
